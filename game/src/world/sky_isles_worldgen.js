// GALEANCHOR world generation: 48 floating isles in 4 biomes (12 each),
// fully seeded. The same seed always rebuilds the same sky, so the 18
// named sky-routes, the beacons and the courier chart match between
// sessions and the headless verifier.

import { chartSkyAtlasRoutes } from './sky_atlas_routes.js';

export const BIOMES = [
  { id: 'verdant', name: 'Verdant Mesas', grass: '#57b24a', rock: '#7a5b3d', dark: '#4c3823', accent: '#ffd94d', resource: 'silk' },
  { id: 'amber', name: 'Amber Spires', grass: '#d99a3c', rock: '#8a5636', dark: '#5c3620', accent: '#ff7a3c', resource: 'scrap' },
  { id: 'frost', name: 'Frost-Cloud Peaks', grass: '#bfe6f2', rock: '#6d7f96', dark: '#43536b', accent: '#7ce7ff', resource: 'frostfeather' },
  { id: 'storm', name: 'Stormheart Ruins', grass: '#6a5f8f', rock: '#463d5e', dark: '#2c2642', accent: '#c792ff', resource: 'stormglass' },
];

// 48 named landmarks, 12 per biome: docks, beacons, nests and the
// in-between places a courier navigates by.
const ISLE_NAMES = [
  // Verdant Mesas
  'Port Lumen', 'Kitefall Meadow', 'Gullrest', 'Sister Mesa', 'Beacon One — Verdant', 'Tetherpost Nine',
  'Cloverstep Hollow', 'Larkspur Reach', 'Bramblewick Dock', 'Honeywind Terraces', 'Manta Perch', 'Verdant Gate',
  // Amber Spires
  'Cinder Steps', 'Cinder Dock', 'Rotor Hollow', 'The Long Anvil', 'Beacon Two — Amber', 'Copperveil Shelf',
  'Sunforge Terraces', 'Windmill Crown', 'Brasswing Dock', 'Ember Shelf', 'Manta Roost', 'Amber Gate',
  // Frost-Cloud Peaks
  'Rime Steps', 'Rime Harbor', 'Glasspine', 'Hushfall', 'Beacon Three — Frost', 'Pale Lantern',
  'Aurora Shelf', 'Frostfeather Roost', 'Shiver Dock', 'Icicle Choir', 'Whiteout Hollow', 'Frost Gate',
  // Stormheart Ruins
  'Monk Steps', 'Iron Choir', 'Broken Halo', 'Tempest Shrine', 'Beacon Four — Storm', 'Sundered Steps',
  'Stormglass Shelf', 'Roost of Teeth', 'Last Lantern Dock', 'Violet Ruins', 'Stormheart Approach', 'Beacon Five — Stormheart',
];

// Beacon isles sit at the heart of each biome stretch; the fifth waits in
// the ruins under the Stormheart itself.
export const BEACON_ISLES = [4, 16, 28, 40, 47];
export const DOCK_ISLES = [0, 8, 13, 20, 25, 32, 37, 44];
export const ISLES_PER_BIOME = 12;
export const CLOUD_SEA_Y = 980;

export function seededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSkyIslesWorld(seed = 7) {
  const rand = seededRandom(seed * 2654435761);
  const isles = [];
  let x = 420;
  for (let i = 0; i < 48; i++) {
    const biome = Math.min(3, Math.floor(i / ISLES_PER_BIOME));
    const isBeacon = BEACON_ISLES.includes(i);
    const isDock = DOCK_ISLES.includes(i);
    const w = isBeacon ? 560 : isDock ? 520 : 300 + rand() * 260;
    // A rising staircase of sky: later biomes float higher, so the route
    // east is also a climb toward the Stormheart pillar.
    const baseY = 240 - biome * 260;
    const y = baseY + Math.sin(i * 1.7 + seed) * 130 + (rand() - 0.5) * 120;
    const isle = {
      id: i,
      name: ISLE_NAMES[i],
      biome,
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      depth: Math.round(150 + rand() * 170),
      tilt: 0,
      stable: i < 18,
      beacon: isBeacon ? BEACON_ISLES.indexOf(i) + 1 : 0,
      dock: isDock,
      houses: isDock ? 6 : Math.floor(rand() * 4),
      trees: 3 + Math.floor(rand() * 7),
      windmill: i % 3 === 1 || isBeacon,
      towerH: isBeacon ? 360 : 190 + rand() * 130,
      ruin: biome === 3 || i % 5 === 4,
      nest: i === 10 || i === 22 || i === 34 || i === 43,
      decorSeed: Math.floor(rand() * 1e9),
      resource: BIOMES[biome].resource,
      anchors: [],
      nodes: [],
    };
    // Natural tether points: tower rotor, cliff lips and a lone pine spire.
    isle.anchors.push({ x: isle.x + w * 0.18, y: isle.y - isle.towerH, kind: 'tower' });
    isle.anchors.push({ x: isle.x - w / 2 + 24, y: isle.y - 26, kind: 'cliff' });
    isle.anchors.push({ x: isle.x + w / 2 - 24, y: isle.y - 40, kind: 'cliff' });
    if (isle.windmill) isle.anchors.push({ x: isle.x + w * 0.34, y: isle.y - isle.towerH * 0.72, kind: 'rotor' });
    const nodeCount = 2 + Math.floor(rand() * 3);
    for (let n = 0; n < nodeCount; n++) {
      isle.nodes.push({
        x: Math.round(isle.x - w / 2 + 50 + rand() * (w - 100)),
        kind: n === 0 ? 'windcell' : isle.resource,
        taken: false,
        bob: rand() * 6.28,
      });
    }
    isles.push(isle);
    x += w / 2 + 360 + rand() * 220 + (i % ISLES_PER_BIOME === ISLES_PER_BIOME - 1 ? 220 : 0);
  }
  // One whole cluster is already tipping into the cloud sea (map shot):
  // Sundered Steps hangs tilted beside the fourth beacon.
  isles[41].tilt = -0.16; isles[41].stable = false;
  isles[40].tilt = 0.07;
  const thermals = [];
  for (let i = 0; i < isles.length - 1; i++) {
    const a = isles[i], b = isles[i + 1];
    thermals.push({
      x: (a.x + b.x) / 2,
      y: Math.max(a.y, b.y) + 60,
      r: 130 + (i % 3) * 30,
      strength: a.biome === 1 || b.biome === 1 ? 1.5 : 1,
    });
  }
  const world = {
    seed,
    isles,
    thermals,
    width: Math.round(x + 900),
    cloudSeaY: CLOUD_SEA_Y,
    stormheart: { x: isles[47].x + 1500, y: isles[47].y - 900 },
    routes: [],
  };
  // The Sky Atlas is measured from the isles just generated, so every
  // route distance on the chart is a distance in this exact sky.
  world.routes = chartSkyAtlasRoutes(world);
  return world;
}

export function isleSurfaceAt(world, px, py, slack = 26) {
  for (const isle of world.isles) {
    if (px > isle.x - isle.w / 2 && px < isle.x + isle.w / 2 && Math.abs(py - isle.y) <= slack) return isle;
  }
  return null;
}

export function nearestAnchor(world, px, py, maxRange) {
  let best = null, bestD = maxRange;
  for (const isle of world.isles) {
    for (const a of isle.anchors) {
      const d = Math.hypot(a.x - px, a.y - py);
      if (d < bestD) { bestD = d; best = { ...a, isle: isle.id, dist: d }; }
    }
  }
  return best;
}

// Reachability solver: an isle-to-isle hop is possible when the gap fits
// inside tether range plus a glide across the height difference. Gear tiers
// widen both numbers, which is how later beacons unlock in sequence.
export function hopReach(tier) {
  return { tether: 460 + tier * 90, glide: 300 + tier * 170 };
}

export function reachableIsles(world, fromId, tier) {
  const { tether, glide } = hopReach(tier);
  const seen = new Set([fromId]);
  const queue = [fromId];
  while (queue.length) {
    const cur = world.isles[queue.shift()];
    for (const other of world.isles) {
      if (seen.has(other.id)) continue;
      const gapX = Math.abs(other.x - cur.x) - (cur.w + other.w) / 2;
      const rise = cur.y - other.y; // positive when the target floats higher
      const reach = tether + glide + Math.max(0, -rise) * 1.4;
      if (gapX < reach && rise < 620 + tier * 140) { seen.add(other.id); queue.push(other.id); }
    }
  }
  return seen;
}

export function biomeCounts(world) {
  const counts = [0, 0, 0, 0];
  for (const isle of world.isles) counts[isle.biome]++;
  return counts;
}
