// hud.js — the interface: top bar, discovery log, minimap and title screens.
// One clear job: tell the pilot what is happening and what it is worth.

import { FUEL_MAX, HULL_MAX, CARGO_MAX } from './world.js';
import { roundRect } from './render.js';

/** The top bar: fuel, hull, credits, cargo, artifacts and the mission clock. */
export function drawTopBar(ctx, state, w) {
  ctx.fillStyle = 'rgba(4, 10, 22, 0.82)';
  ctx.fillRect(0, 0, w, 52);
  ctx.strokeStyle = '#1d3a5c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.lineTo(w, 52);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText('VOIDLIGHT EXPEDITION', 16, 22);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#8fa3bd';
  ctx.fillText('SS KESTREL · THE REACH', 16, 40);

  bar(ctx, 300, 14, 150, 12, state.ship.fuel / FUEL_MAX, '#ffb347', `FUEL ${Math.ceil(state.ship.fuel)}`);
  bar(ctx, 300, 32, 150, 12, state.ship.hull / HULL_MAX, '#ff5a5a', `HULL ${Math.ceil(state.ship.hull)}`);

  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`◈ ${state.credits} cr`, 480, 22);
  ctx.fillStyle = '#9fe8a8';
  ctx.fillText(`CARGO ${state.cargo.length}/${CARGO_MAX}`, 480, 40);

  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`◆ ARTIFACTS ${state.artifacts}/3`, 660, 22);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText(`SCANNED ${state.scannedCount()}/8`, 660, 40);

  const t = Math.max(0, Math.ceil(state.timeLeft));
  const mm = Math.floor(t / 60);
  const ss = String(t % 60).padStart(2, '0');
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = t < 60 ? '#ff5a5a' : '#e8f2ff';
  ctx.textAlign = 'right';
  ctx.fillText(`⏱ ${mm}:${ss}`, w - 16, 26);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#8fa3bd';
  ctx.fillText('WINDOW CLOSES', w - 16, 42);
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = '#0a1626';
  ctx.strokeStyle = '#1d3a5c';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, frac)) * (w - 2);
  if (fw > 0) {
    roundRect(ctx, x + 1, y + 1, fw, h - 2, 2);
    ctx.fill();
  }
  ctx.font = '10px monospace';
  ctx.fillStyle = '#04060f';
  ctx.fillText(label, x + 6, y + h - 3);
}

/** The discovery log, bottom-left: what was found, when. */
export function drawLog(ctx, log, w, h) {
  const x = 16;
  const y = h - 16 - log.length * 20 - 8;
  ctx.fillStyle = 'rgba(4, 10, 22, 0.78)';
  roundRect(ctx, x - 8, y - 6, 430, log.length * 20 + 16, 8);
  ctx.fill();
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('— SHIP LOG —', x, y + 8);
  ctx.font = '12px monospace';
  log.slice(-6).forEach((entry, i) => {
    ctx.fillStyle = entry.color || '#c8d6e8';
    ctx.fillText(entry.text, x, y + 28 + i * 20);
  });
}

/** The minimap, bottom-right: the whole Reach at a glance. */
export function drawMinimap(ctx, state, w, h) {
  const mw = 210;
  const mh = 150;
  const x = w - mw - 16;
  const y = h - mh - 16;
  ctx.fillStyle = 'rgba(4, 10, 22, 0.78)';
  ctx.strokeStyle = '#1d3a5c';
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.fill();
  ctx.stroke();
  const sx = (px) => x + (px / state.worldW) * mw;
  const sy = (py) => y + (py / state.worldH) * mh;
  for (const p of state.planets) {
    ctx.fillStyle = p.collected ? '#5d6b7d' : p.color;
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.kind === 'station' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (!p.scanned) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '9px monospace';
      ctx.fillText('?', sx(p.x) + 6, sy(p.y) + 3);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '10px monospace';
  ctx.fillStyle = '#8fa3bd';
  ctx.fillText('CHART · THE REACH', x + 8, y + 14);
}

/** The hint line under the top bar: what to press right now. */
export function drawHint(ctx, state, w) {
  let hint = 'W thrust · A/D or mouse steer · E scan · F dock when slow & close · R restart';
  if (state.phase === 'docked') hint = 'Docked — collecting… hold steady.';
  if (state.nearPlanet && !state.ship.docking) {
    hint = state.nearPlanet.kind === 'station'
      ? 'At HAVEN RING — press F to refuel and sell cargo.'
      : `Near ${state.nearPlanet.name} — press E to scan, F to dock (slow down first).`;
  }
  if (state.ship.fuel <= 0) hint = 'FUEL EMPTY — drift to HAVEN RING or the mission is lost.';
  ctx.font = '13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8d6e8';
  ctx.fillText(hint, w / 2, 72);
  ctx.textAlign = 'left';
}

/** The title screen: the fiction, the goal and the controls. */
export function drawTitle(ctx, w, h) {
  ctx.fillStyle = 'rgba(2, 4, 10, 0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('VOIDLIGHT', w / 2, h / 2 - 120);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('E X P E D I T I O N', w / 2, h / 2 - 84);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '16px monospace';
  ctx.fillText('Chart eight worlds. Scan them, land on them, bring back what they hide.', w / 2, h / 2 - 36);
  ctx.fillText('Three artifacts wait in the far dark. Return to HAVEN RING with all three.', w / 2, h / 2 - 10);
  ctx.fillStyle = '#9fe8a8';
  ctx.font = '14px monospace';
  ctx.fillText('Fuel burns on every thrust. The window closes in 8:00. Choose your route.', w / 2, h / 2 + 24);
  ctx.fillStyle = '#c8d6e8';
  ctx.fillText('W thrust · A/D or mouse steer · E scan · F dock · P pause · R restart', w / 2, h / 2 + 66);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', w / 2, h / 2 + 116);
  ctx.textAlign = 'left';
}

/** The end screens: mission complete, window closed, stranded or hull lost. */
export function drawEnd(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(2, 4, 10, 0.78)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  const titles = {
    won: 'MISSION COMPLETE',
    timeout: 'WINDOW CLOSED',
    stranded: 'STRANDED',
    wrecked: 'HULL LOST',
  };
  const colors = { won: '#9fe8a8', timeout: '#ffd76a', stranded: '#ff5a5a', wrecked: '#ff5a5a' };
  ctx.fillStyle = colors[state.phase] || '#e8f2ff';
  ctx.font = 'bold 40px monospace';
  ctx.fillText(titles[state.phase] || 'MISSION OVER', w / 2, h / 2 - 60);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '17px monospace';
  ctx.fillText(state.endLine, w / 2, h / 2 - 16);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`FINAL SCORE  ◈ ${state.credits} cr  ·  ◆ ${state.artifacts}/3 artifacts  ·  ${state.scannedCount()}/8 scanned`, w / 2, h / 2 + 28);
  ctx.fillStyle = '#c8d6e8';
  ctx.font = '15px monospace';
  ctx.fillText('Press R to fly again.', w / 2, h / 2 + 70);
  ctx.textAlign = 'left';
}

/** Paused overlay. */
export function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(2, 4, 10, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 32px monospace';
  ctx.fillText('PAUSED', w / 2, h / 2);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#8fa3bd';
  ctx.fillText('Press P to resume.', w / 2, h / 2 + 32);
  ctx.textAlign = 'left';
}
