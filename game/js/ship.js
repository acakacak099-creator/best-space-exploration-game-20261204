// ship.js — the SS Kestrel: thrust, drift, fuel and hull.
// One clear job: how the ship moves and what flying costs.

import { WORLD_W, WORLD_H, FUEL_MAX, HULL_MAX } from './world.js';

export function createShip() {
  return {
    x: 600, y: 1380, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: FUEL_MAX, hull: HULL_MAX,
    thrusting: false, docking: null, dockTimer: 0,
    trail: [],
  };
}

const THRUST = 260;
const TURN = 3.4;
const DRAG = 0.12;
const FUEL_BURN = 3.2;

/**
 * Step the ship one frame. `input` carries thrust/turn booleans and a target
 * angle from the mouse. Returns nothing; the ship's fields move in place.
 */
export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  if (input.left) ship.angle -= TURN * dt;
  if (input.right) ship.angle += TURN * dt;
  if (input.mouseAim) {
    const want = Math.atan2(input.mouseY - ship.y, input.mouseX - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-TURN * dt, Math.min(TURN * dt, diff));
  }
  if (input.thrust && ship.fuel > 0 && !ship.docking) {
    ship.vx += Math.cos(ship.angle) * THRUST * dt;
    ship.vy += Math.sin(ship.angle) * THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
    ship.thrusting = true;
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
  }
  // Drift: space keeps what speed you gave it, minus a whisper of drag.
  const drag = Math.exp(-DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft walls at the edge of the charted Reach.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }
  for (const t of ship.trail) t.life -= dt;
  ship.trail = ship.trail.filter((t) => t.life > 0).slice(-40);
}

/** Speed in units per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Slow enough to dock: under 45 u/s. */
export function canDock(ship) {
  return shipSpeed(ship) < 45;
}
