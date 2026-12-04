// render.js — everything the eye sees: starfield, planets, ship and effects.
// One clear job: draw the world, nothing else.

import { WORLD_W, WORLD_H } from './world.js';

function planetGradient(ctx, p) {
  const g = ctx.createRadialGradient(
    p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1,
    p.x, p.y, p.radius,
  );
  g.addColorStop(0, lighten(p.color));
  g.addColorStop(0.55, p.color);
  g.addColorStop(1, darken(p.color));
  return g;
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}

function darken(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 60);
  const g = Math.max(0, ((n >> 8) & 255) - 60);
  const b = Math.max(0, (n & 255) - 60);
  return `rgb(${r},${g},${b})`;
}

/** The starfield, parallaxed by camera. */
export function drawStars(ctx, layers, cam, w, h, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);
  for (const layer of layers) {
    for (const s of layer.stars) {
      const sx = s.x - cam.x * layer.depth;
      const sy = s.y - cam.y * layer.depth;
      const px = ((sx % WORLD_W) + WORLD_W) % WORLD_W - cam.x * (1 - layer.depth) * 0;
      const py = ((sy % WORLD_H) + WORLD_H) % WORLD_H;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.twinkle);
      ctx.globalAlpha = tw * (0.35 + layer.depth * 0.5);
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(px, py, s.size, s.size);
    }
  }
  ctx.globalAlpha = 1;
  // A faint nebula wash so space is not flat black.
  const neb = ctx.createRadialGradient(w * 0.75, h * 0.2, 40, w * 0.75, h * 0.2, 420);
  neb.addColorStop(0, 'rgba(88, 60, 160, 0.14)');
  neb.addColorStop(1, 'rgba(88, 60, 160, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, w, h);
}

/** Every planet, with rings, scan marks and labels. vw/vh is the viewport in world units (for the pulled-back chart view). */
export function drawPlanets(ctx, planets, cam, time, vw = 1280, vh = 800) {
  ctx.textAlign = 'center';
  for (const p of planets) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -160 || sx > vw + 160 || sy < -160 || sy > vh + 160) continue;
    if (p.ring) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.35);
      ctx.strokeStyle = p.ring;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = planetGradient(ctx, { ...p, x: sx, y: sy });
    ctx.fill();
    // Surface detail: a few darker blotches so each world reads as a place.
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(sx - p.radius * 0.3, sy + p.radius * 0.2, p.radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx + p.radius * 0.35, sy - p.radius * 0.25, p.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Docking ring for the station.
    if (p.kind === 'station') {
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, p.radius + 14, time * 0.4, time * 0.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Unscanned worlds wear a question mark; scanned ones show their prize.
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p.name, sx, sy - p.radius - 12);
    ctx.font = '13px monospace';
    if (!p.scanned) {
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('?  UNSCANNED', sx, sy + p.radius + 20);
    } else if (p.collected) {
      ctx.fillStyle = '#8fa3bd';
      ctx.fillText('COLLECTED', sx, sy + p.radius + 20);
    } else if (p.resource) {
      ctx.fillStyle = '#9fe8a8';
      ctx.fillText(`${p.resource} · ${p.value} cr`, sx, sy + p.radius + 20);
    } else {
      ctx.fillStyle = '#7fd4ff';
      ctx.fillText('REFUEL · SELL CARGO', sx, sy + p.radius + 20);
    }
    if (p.artifact && !p.collected) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 3 + p.pulse);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('◆ ARTIFACT', sx, sy + p.radius + 38);
      ctx.globalAlpha = 1;
    }
  }
}

/** Drifting rocks. vw/vh is the viewport in world units. */
export function drawAsteroids(ctx, rocks, cam, vw = 1280, vh = 800) {
  ctx.fillStyle = '#8a7f74';
  ctx.strokeStyle = '#5d554d';
  ctx.lineWidth = 1.5;
  for (const r of rocks) {
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    if (sx < -60 || sx > vw + 60 || sy < -60 || sy > vh + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(r.rot);
    ctx.beginPath();
    ctx.moveTo(-r.radius, -r.radius * 0.4);
    ctx.lineTo(-r.radius * 0.3, -r.radius);
    ctx.lineTo(r.radius * 0.8, -r.radius * 0.5);
    ctx.lineTo(r.radius, r.radius * 0.4);
    ctx.lineTo(r.radius * 0.2, r.radius);
    ctx.lineTo(-r.radius * 0.7, r.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** The ship, its thrust flame and its fading trail. */
export function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  for (const t of ship.trail) {
    ctx.globalAlpha = Math.max(0, t.life) * 0.5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(t.x - cam.x, t.y - cam.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f2ff';
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff5a5a';
  ctx.beginPath();
  ctx.arc(4, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Expanding scan rings and the docking beam. */
export function drawEffects(ctx, effects, cam) {
  for (const e of effects) {
    const sx = e.x - cam.x;
    const sy = e.y - cam.y;
    if (e.type === 'scan') {
      ctx.strokeStyle = `rgba(127, 212, 255, ${Math.max(0, 1 - e.age / e.life)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 20 + (e.age / e.life) * 260, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.type === 'dock') {
      ctx.strokeStyle = 'rgba(159, 232, 168, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(e.tx - cam.x, e.ty - cam.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (e.type === 'burst') {
      ctx.globalAlpha = Math.max(0, 1 - e.age / e.life);
      ctx.fillStyle = '#ffd76a';
      for (const pt of e.parts) {
        ctx.beginPath();
        ctx.arc(pt.x - cam.x + pt.vx * e.age, pt.y - cam.y + pt.vy * e.age, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

/** A short-lived toast in the middle of the screen. */
export function drawToast(ctx, toast, w) {
  if (!toast) return;
  ctx.globalAlpha = Math.min(1, toast.life * 2);
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(toast.text).width + 36;
  ctx.fillStyle = 'rgba(4, 12, 24, 0.85)';
  ctx.strokeStyle = toast.color;
  ctx.lineWidth = 1.5;
  roundRect(ctx, w / 2 - tw / 2, 92, tw, 42, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = toast.color;
  ctx.fillText(toast.text, w / 2, 120);
  ctx.globalAlpha = 1;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
