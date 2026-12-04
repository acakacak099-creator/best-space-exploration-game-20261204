// main.js — VOIDLIGHT EXPEDITION: the game loop, input and the mission itself.
// One clear job: run the game — states, rules, scoring and the clock.

import { buildSystem, buildAsteroids, buildStars, dist, nearestPlanet, WORLD_W, WORLD_H, MISSION_SECONDS, FUEL_MAX, CARGO_MAX, ARTIFACT_CREDIT } from './world.js';
import { createShip, stepShip, shipSpeed, canDock } from './ship.js';
import { drawStars, drawPlanets, drawAsteroids, drawShip, drawEffects, drawToast } from './render.js';
import { drawTopBar, drawLog, drawMinimap, drawHint, drawTitle, drawEnd, drawPaused } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

// Page errors, so the screenshot run can fail loudly instead of silently.
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));

const SCAN_RANGE = 420;
const DOCK_RANGE = 90;

/** Fresh mission state. */
function newState() {
  const { planets } = buildSystem();
  return {
    phase: 'title', // title | flying | docked | paused | won | timeout | stranded | wrecked
    prevPhase: 'flying',
    ship: createShip(),
    planets,
    asteroids: buildAsteroids(),
    stars: buildStars(),
    effects: [],
    log: [],
    credits: 0,
    cargo: [],
    artifacts: 0,
    timeLeft: MISSION_SECONDS,
    time: 0,
    toast: null,
    endLine: '',
    cam: { x: 0, y: 0 },
    nearPlanet: null,
    worldW: WORLD_W,
    worldH: WORLD_H,
    scannedCount() { return this.planets.filter((p) => p.scanned).length; },
  };
}

let state = newState();
const input = { thrust: false, left: false, right: false, mouseAim: false, mouseX: 0, mouseY: 0 };

function log(state, text, color) {
  const t = Math.max(0, Math.floor(MISSION_SECONDS - state.timeLeft));
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  state.log.push({ text: `[${mm}:${ss}] ${text}`, color: color || '#c8d6e8' });
  if (state.log.length > 30) state.log.shift();
}

function toast(state, text, color) {
  state.toast = { text, color: color || '#ffd76a', life: 3 };
}

/** Scan the nearest planet in range: reveal its resource and log it. */
function doScan(state) {
  const p = nearestPlanet(state.planets, state.ship.x, state.ship.y, SCAN_RANGE);
  if (!p) { toast(state, 'Nothing in scan range — fly closer.', '#8fa3bd'); return; }
  if (p.scanned) { toast(state, `${p.name} already charted.`, '#8fa3bd'); return; }
  p.scanned = true;
  state.effects.push({ type: 'scan', x: p.x, y: p.y, age: 0, life: 1.2 });
  if (p.resource) {
    log(state, `SCAN ${p.name}: ${p.resource} · ${p.value} cr`, '#9fe8a8');
    toast(state, `${p.name}: ${p.resource} found — ${p.value} cr`, '#9fe8a8');
  } else {
    log(state, `SCAN ${p.name}: home station, refuel here.`, '#7fd4ff');
    toast(state, 'HAVEN RING — refuel and sell cargo here.', '#7fd4ff');
  }
}

/** Start docking with the nearest planet: slow, close, cargo room. */
function doDock(state) {
  const p = nearestPlanet(state.planets, state.ship.x, state.ship.y, DOCK_RANGE);
  if (!p) { toast(state, 'No world close enough to dock.', '#8fa3bd'); return; }
  if (!canDock(state.ship)) { toast(state, 'Too fast to dock — kill your drift first.', '#ff5a5a'); return; }
  if (p.kind === 'station') {
    const sold = state.cargo.reduce((n, c) => n + c.value, 0);
    state.credits += sold;
    const count = state.cargo.length;
    state.cargo = [];
    state.ship.fuel = FUEL_MAX;
    log(state, `DOCKED HAVEN RING: refuelled, sold ${count} cargo for ${sold} cr.`, '#7fd4ff');
    toast(state, `Refuelled · sold ${count} cargo for ${sold} cr`, '#7fd4ff');
    if (state.artifacts >= 3) endMission(state, 'won', 'All three artifacts home. The Reach is charted — the Kestrel flies again.');
    return;
  }
  if (p.collected) { toast(state, `${p.name} already harvested.`, '#8fa3bd'); return; }
  if (!p.scanned) { toast(state, `Scan ${p.name} first — press E.`, '#ffd76a'); return; }
  if (state.cargo.length >= CARGO_MAX) { toast(state, 'Cargo full — sell at HAVEN RING.', '#ff5a5a'); return; }
  state.ship.docking = p;
  state.ship.dockTimer = 2;
  state.phase = 'docked';
  state.effects.push({ type: 'dock', x: state.ship.x, y: state.ship.y, tx: p.x, ty: p.y, age: 0, life: 2 });
  log(state, `DOCKING ${p.name}…`, '#c8d6e8');
}

/** Finish a dock: take the resource, maybe an artifact. */
function finishDock(state) {
  const p = state.ship.docking;
  state.ship.docking = null;
  state.phase = 'flying';
  if (!p || p.collected) return;
  p.collected = true;
  state.cargo.push({ name: p.resource, value: p.value });
  state.effects.push({ type: 'burst', x: p.x, y: p.y, age: 0, life: 1, parts: burstParts(p) });
  if (p.artifact) {
    state.artifacts++;
    state.credits += ARTIFACT_CREDIT;
    log(state, `◆ ARTIFACT ${p.artifact} secured! +${ARTIFACT_CREDIT} cr`, '#ffd76a');
    toast(state, `◆ ARTIFACT: ${p.artifact} secured!`, '#ffd76a');
  } else {
    log(state, `COLLECTED ${p.resource} from ${p.name} (+${p.value} cr on sale)`, '#9fe8a8');
    toast(state, `${p.resource} collected — sell at HAVEN RING.`, '#9fe8a8');
  }
  if (state.artifacts >= 3) {
    log(state, 'All artifacts aboard — return to HAVEN RING to complete the mission.', '#ffd76a');
  }
}

function burstParts(p) {
  const parts = [];
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * (40 + Math.random() * 90), vy: Math.sin(a) * (40 + Math.random() * 90) });
  }
  return parts;
}

function endMission(state, phase, line) {
  state.phase = phase;
  state.endLine = line;
  log(state, line, '#ffd76a');
}

/** Collisions with rocks: hull damage and a bounce. */
function collideRocks(state) {
  for (const r of state.asteroids) {
    const d = dist(state.ship.x, state.ship.y, r.x, r.y);
    if (d < r.radius + 14) {
      const push = (r.radius + 14 - d) || 1;
      const nx = (state.ship.x - r.x) / (d || 1);
      const ny = (state.ship.y - r.y) / (d || 1);
      state.ship.x += nx * push;
      state.ship.y += ny * push;
      state.ship.vx = nx * 60 + r.vx;
      state.ship.vy = ny * 60 + r.vy;
      state.ship.hull -= 12;
      state.effects.push({ type: 'burst', x: state.ship.x, y: state.ship.y, age: 0, life: 0.8, parts: burstParts({ x: state.ship.x, y: state.ship.y }) });
      log(state, `HULL HIT — asteroid strike, hull ${Math.max(0, Math.ceil(state.ship.hull))}.`, '#ff5a5a');
      if (state.ship.hull <= 0) endMission(state, 'wrecked', 'The Kestrel broke apart on the rocks. The Reach keeps its secrets.');
      break;
    }
  }
}

/** One frame of the mission. */
function update(state, dt) {
  state.time += dt;
  if (state.toast) {
    state.toast.life -= dt;
    if (state.toast.life <= 0) state.toast = null;
  }
  for (const e of state.effects) e.age += dt;
  state.effects = state.effects.filter((e) => e.age < e.life);
  for (const r of state.asteroids) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.rot += r.spin * dt;
    if (r.x < 0) r.x += WORLD_W;
    if (r.x > WORLD_W) r.x -= WORLD_W;
    if (r.y < 0) r.y += WORLD_H;
    if (r.y > WORLD_H) r.y -= WORLD_H;
  }
  if (state.phase === 'docked') {
    state.ship.dockTimer -= dt;
    if (state.ship.dockTimer <= 0) finishDock(state);
    return;
  }
  if (state.phase !== 'flying') return;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endMission(state, 'timeout', `The window closed with ${state.artifacts}/3 artifacts and ${state.credits} cr banked.`);
    return;
  }
  stepShip(state.ship, input, dt);
  collideRocks(state);
  state.nearPlanet = nearestPlanet(state.planets, state.ship.x, state.ship.y, DOCK_RANGE + 60);
  if (state.ship.fuel <= 0 && state.ship.x > 1200) {
    // Out of fuel far from home: drift is the end.
    if (shipSpeed(state.ship) < 5) endMission(state, 'stranded', 'Fuel gone, drifting in the dark. No rescue reaches this far.');
  }
  // Camera follows the ship, clamped to the world.
  state.cam.x = Math.max(0, Math.min(WORLD_W - W, state.ship.x - W / 2));
  state.cam.y = Math.max(0, Math.min(WORLD_H - H, state.ship.y - H / 2));
}

/** Draw one frame. */
function render(state) {
  if (state.zoomOut) {
    // The pulled-back chart: the whole Reach on one screen.
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    const scale = Math.min(W / WORLD_W, H / WORLD_H);
    const ox = (W - WORLD_W * scale) / 2;
    const oy = (H - WORLD_H * scale) / 2;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    drawStars(ctx, state.stars, { x: 0, y: 0 }, WORLD_W, WORLD_H, state.time);
    drawPlanets(ctx, state.planets, { x: 0, y: 0 }, state.time, WORLD_W, WORLD_H);
    drawAsteroids(ctx, state.asteroids, { x: 0, y: 0 }, WORLD_W, WORLD_H);
    drawShip(ctx, state.ship, { x: 0, y: 0 });
    drawEffects(ctx, state.effects, { x: 0, y: 0 });
    ctx.restore();
  } else {
    drawStars(ctx, state.stars, state.cam, W, H, state.time);
    drawPlanets(ctx, state.planets, state.cam, state.time);
    drawAsteroids(ctx, state.asteroids, state.cam);
    drawShip(ctx, state.ship, state.cam);
    drawEffects(ctx, state.effects, state.cam);
  }
  if (state.phase === 'title') { drawTitle(ctx, W, H); return; }
  drawTopBar(ctx, state, W);
  drawHint(ctx, state, W);
  drawLog(ctx, state.log, W, H);
  drawMinimap(ctx, state, W, H);
  drawToast(ctx, state.toast, W);
  if (state.phase === 'paused') drawPaused(ctx, W, H);
  if (state.phase === 'won' || state.phase === 'timeout' || state.phase === 'stranded' || state.phase === 'wrecked') {
    drawEnd(ctx, state, W, H);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(state, dt);
  render(state);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- input

window.addEventListener('keydown', (e) => {
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.thrust = true;
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.left = true;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.right = true;
  if (e.key === 'e' || e.key === 'E') { if (state.phase === 'flying') doScan(state); }
  if (e.key === 'f' || e.key === 'F') { if (state.phase === 'flying') doDock(state); }
  if (e.key === 'p' || e.key === 'P') {
    if (state.phase === 'flying') { state.prevPhase = 'flying'; state.phase = 'paused'; }
    else if (state.phase === 'paused') state.phase = state.prevPhase;
  }
  if (e.key === 'r' || e.key === 'R') { state = newState(); applyShot(); }
  if (e.key === 'Enter') { if (state.phase === 'title') state.phase = 'flying'; }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.thrust = false;
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.left = false;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.right = false;
});
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  input.mouseX = ((e.clientX - rect.left) / rect.width) * W + state.cam.x;
  input.mouseY = ((e.clientY - rect.top) / rect.height) * H + state.cam.y;
  input.mouseAim = true;
});
canvas.addEventListener('mousedown', (e) => {
  if (state.phase === 'title') { state.phase = 'flying'; return; }
  if (state.phase === 'flying') {
    // Click a planet to scan it, otherwise thrust toward the click.
    const p = nearestPlanet(state.planets, input.mouseX, input.mouseY, 160);
    if (p) { doScan(state); }
    else input.thrust = true;
  }
});
canvas.addEventListener('mouseup', () => { input.thrust = false; });

// ---------------------------------------------------------------- screenshot states
// ?shot=N puts the game in a real, playable state for its screenshots:
// 1 cover — mid-flight by Cinder, scan ring out, cargo aboard, log full.
// 2 docked at Thalassa, collecting Water Ice.
// 3 the whole Reach pulled back — every world on one chart.
// 4 the far dark — The Monolith, artifact in hand, log full.

function applyShot() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (!shot) return;
  state.phase = 'flying';
  if (shot === '1') {
    state.ship.x = 2180; state.ship.y = 1050; state.ship.vx = 40; state.ship.vy = -20;
    state.ship.angle = 0.5; state.ship.fuel = 61; state.ship.thrusting = true;
    const cinder = state.planets.find((p) => p.id === 'cinder');
    cinder.scanned = true;
    state.planets.find((p) => p.id === 'vesta').scanned = true;
    state.planets.find((p) => p.id === 'thalassa').scanned = true;
    state.cargo = [{ name: 'Titanium', value: 120 }, { name: 'Water Ice', value: 90 }];
    state.credits = 210;
    state.effects.push({ type: 'scan', x: cinder.x, y: cinder.y, age: 0.2, life: 1.2 });
    log(state, 'SCAN VESTA PRIME: Titanium · 120 cr', '#9fe8a8');
    log(state, 'COLLECTED Titanium from VESTA PRIME', '#9fe8a8');
    log(state, 'SCAN THALASSA: Water Ice · 90 cr', '#9fe8a8');
    log(state, 'SCAN CINDER: Helium-3 · 210 cr', '#9fe8a8');
    toast(state, 'CINDER: Helium-3 found — 210 cr', '#9fe8a8');
  } else if (shot === '2') {
    const th = state.planets.find((p) => p.id === 'thalassa');
    th.scanned = true;
    state.ship.x = th.x; state.ship.y = th.y - th.radius - 22; state.ship.vx = 0; state.ship.vy = 0;
    state.ship.angle = Math.PI / 2; state.ship.fuel = 74;
    state.planets.find((p) => p.id === 'vesta').scanned = true;
    state.cargo = [{ name: 'Titanium', value: 120 }];
    state.credits = 120;
    state.ship.docking = th;
    state.ship.dockTimer = 1.2;
    state.phase = 'docked';
    state.effects.push({ type: 'dock', x: state.ship.x, y: state.ship.y, tx: th.x, ty: th.y, age: 0, life: 2 });
    log(state, 'SCAN THALASSA: Water Ice · 90 cr', '#9fe8a8');
    log(state, 'DOCKING THALASSA…', '#c8d6e8');
    toast(state, 'Docking — collecting Water Ice…', '#9fe8a8');
  } else if (shot === '3') {
    // Pull the camera back: draw the whole system by zooming the canvas out.
    state.zoomOut = true;
    state.ship.x = 2100; state.ship.y = 1500; state.ship.vx = 0; state.ship.vy = 0;
    for (const p of state.planets) p.scanned = true;
    state.cargo = [{ name: 'Titanium', value: 120 }, { name: 'Helium-3', value: 210 }];
    state.credits = 330;
    state.artifacts = 1;
    log(state, 'SCAN THE SHROUD: Ancient Alloy · 260 cr', '#9fe8a8');
    log(state, '◆ ARTIFACT Ring Relic secured! +500 cr', '#ffd76a');
    log(state, 'All worlds charted — the far dark waits.', '#c8d6e8');
    toast(state, '◆ ARTIFACT: Ring Relic secured!', '#ffd76a');
  } else if (shot === '4') {
    const mo = state.planets.find((p) => p.id === 'monolith');
    mo.scanned = true;
    state.ship.x = mo.x - 260; state.ship.y = mo.y - 120; state.ship.vx = 30; state.ship.vy = 10;
    state.ship.angle = 0.3; state.ship.fuel = 38; state.ship.thrusting = true;
    for (const p of state.planets) p.scanned = true;
    state.cargo = [{ name: 'Ancient Alloy', value: 260 }, { name: 'Star Chart', value: 300 }];
    state.credits = 1060;
    state.artifacts = 2;
    state.effects.push({ type: 'scan', x: mo.x, y: mo.y, age: 0.1, life: 1.2 });
    log(state, '◆ ARTIFACT Ring Relic secured! +500 cr', '#ffd76a');
    log(state, '◆ ARTIFACT Gate Signal secured! +500 cr', '#ffd76a');
    log(state, 'SCAN THE MONOLITH: Star Chart · 300 cr', '#9fe8a8');
    log(state, 'The slab hums. One artifact left in the Reach.', '#ffd76a');
    toast(state, 'THE MONOLITH: Star Chart found — 300 cr', '#9fe8a8');
  }
  state.cam.x = Math.max(0, Math.min(WORLD_W - W, state.ship.x - W / 2));
  state.cam.y = Math.max(0, Math.min(WORLD_H - H, state.ship.y - H / 2));
  window.__shotReady = true;
}

applyShot();
if (!new URLSearchParams(location.search).get('shot')) {
  // Normal play: the game is ready once the first frame draws.
  window.__shotReady = true;
}
requestAnimationFrame(frame);
