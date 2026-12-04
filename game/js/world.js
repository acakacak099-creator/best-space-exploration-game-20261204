// world.js — the star system: planets, the home station, resources and hazards.
// One clear job: define what exists in space and what each place is worth.

export const WORLD_W = 4200;
export const WORLD_H = 3000;
export const MISSION_SECONDS = 480;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const CARGO_MAX = 6;
export const ARTIFACT_CREDIT = 500;

/** A place worth reaching: its orbit, look, resource and story. */
export function buildSystem() {
  const planets = [
    {
      id: 'haven', name: 'HAVEN RING', kind: 'station', x: 600, y: 1500, radius: 64,
      color: '#7fd4ff', ring: '#3a7ca5', resource: null, value: 0,
      blurb: 'Home station. Dock to refuel and sell cargo.',
    },
    {
      id: 'vesta', name: 'VESTA PRIME', kind: 'rock', x: 1250, y: 950, radius: 58,
      color: '#c98f5f', ring: null, resource: 'Titanium', value: 120,
      blurb: 'Rust-red highlands. Titanium veins run under the dust.',
    },
    {
      id: 'thalassa', name: 'THALASSA', kind: 'ocean', x: 1750, y: 2050, radius: 72,
      color: '#3f8fd2', ring: null, resource: 'Water Ice', value: 90,
      blurb: 'A blue marble. Frozen seas hide clean water ice.',
    },
    {
      id: 'cinder', name: 'CINDER', kind: 'volcanic', x: 2350, y: 800, radius: 54,
      color: '#e0643a', ring: null, resource: 'Helium-3', value: 210,
      blurb: 'Volcanoes vent Helium-3 into the thin sky.',
    },
    {
      id: 'verdant', name: 'VERDANT', kind: 'jungle', x: 2900, y: 1900, radius: 66,
      color: '#58b368', ring: null, resource: 'Bio-lumen', value: 180,
      blurb: 'Glow-moss forests. Bio-lumen sells to every lab in the Reach.',
    },
    {
      id: 'shroud', name: 'THE SHROUD', kind: 'ice', x: 3450, y: 1000, radius: 80,
      color: '#a9c6e8', ring: '#7fa3c8', resource: 'Ancient Alloy', value: 260,
      blurb: 'A ringed ice giant. Something old sleeps in its rings.',
      artifact: 'Ring Relic',
    },
    {
      id: 'monolith', name: 'THE MONOLITH', kind: 'artifact', x: 3850, y: 2250, radius: 46,
      color: '#d8c56a', ring: null, resource: 'Star Chart', value: 300,
      blurb: 'A black slab older than the Reach. It hums when scanned.',
      artifact: 'Star Chart',
    },
    {
      id: 'pale', name: 'PALE GATE', kind: 'ice', x: 3300, y: 2600, radius: 52,
      color: '#cfd8e6', ring: null, resource: 'Ancient Alloy', value: 240,
      blurb: 'A frozen gate-world. Its core holds an old signal.',
      artifact: 'Gate Signal',
    },
  ];
  for (const p of planets) {
    p.scanned = false;
    p.collected = false;
    p.pulse = Math.random() * Math.PI * 2;
  }
  return { planets };
}

/** Drifting rocks that punish careless flying. */
export function buildAsteroids() {
  const rocks = [];
  const fields = [
    { cx: 1500, cy: 1500, n: 9, r: 260 },
    { cx: 2700, cy: 1300, n: 10, r: 300 },
    { cx: 3600, cy: 1700, n: 9, r: 280 },
  ];
  for (const f of fields) {
    for (let i = 0; i < f.n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * f.r;
      rocks.push({
        x: f.cx + Math.cos(a) * d,
        y: f.cy + Math.sin(a) * d,
        radius: 10 + Math.random() * 16,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.6,
      });
    }
  }
  return rocks;
}

/** Stars for the parallax background, in three depth layers. */
export function buildStars() {
  const layers = [];
  for (let depth = 0; depth < 3; depth++) {
    const stars = [];
    const count = [90, 60, 36][depth];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        size: 0.6 + Math.random() * (depth === 0 ? 1.0 : 1.8),
        twinkle: Math.random() * Math.PI * 2,
      });
    }
    layers.push({ depth: 0.25 + depth * 0.25, stars });
  }
  return layers;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest planet within `range` of a point, or null. */
export function nearestPlanet(planets, x, y, range) {
  let best = null;
  let bestD = range;
  for (const p of planets) {
    const d = dist(x, y, p.x, p.y) - p.radius;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
