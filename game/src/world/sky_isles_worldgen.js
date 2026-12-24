// GALEANCHOR world generation: 24 floating isles in 4 biomes, fully seeded.
// The same seed always rebuilds the same sky, so routes, beacons and the
// courier map match between sessions and the headless verifier.

export const BIOMES = [
  { id: 'verdant', name: 'Verdant Mesas', grass: '#57b24a', rock: '#7a5b3d', dark: '#4c3823', accent: '#ffd94d', resource: 'silk' },
  { id: 'amber', name: 'Amber Spires', grass: '#d99a3c', rock: '#8a5636', dark: '#5c3620', accent: '#ff7a3c', resource: 'scrap' },
  { id: 'frost', name: 'Frost-Cloud Peaks', grass: '#bfe6f2', rock: '#6d7f96', dark: '#43536b', accent: '#7ce7ff', resource: 'frostfeather' },
  { id: 'storm', name: 'Stormheart Ruins', grass: '#6a5f8f', rock: '#463d5e', dark: '#2c2642', accent: '#c792ff', resource: 'stormglass' },
];

const ISLE_NAMES = [
  'Port Lumen', 'Kitefall Meadow', 'Beacon One — Verdant', 'Sister Mesa', 'Gullrest', 'Tetherpost Nine',
  'Cinder Dock', 'Windmill Crown', 'Beacon Two — Amber', 'Rotor Hollow', 'Ember Shelf', 'The Long Anvil',
  'Rime Harbor', 'Glasspine', 'Beacon Three — Frost', 'Hushfall', 'Pale Lantern', 'Shiver Dock',
  'Monk Steps', 'Iron Choir', 'Beacon Four — Storm', 'Manta Roost', 'Broken Halo', 'Beacon Five — Stormheart',
];

// Beacon isles sit at the heart of each biome stretch; the fifth waits in
// the ruins under the Stormheart itself.
export const BEACON_ISLES = [2, 8, 14, 20, 23];
export const DOCK_ISLES = [0, 6, 12, 17];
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
  for (let i = 0; i < 24; i++) {
    const biome = Math.min(3, Math.floor(i / 6));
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
      stable: i < 11,
      beacon: isBeacon ? BEACON_ISLES.indexOf(i) + 1 : 0,
      dock: isDock,
      houses: isDock ? 6 : Math.floor(rand() * 4),
      trees: 3 + Math.floor(rand() * 7),
      windmill: i % 3 === 1 || isBeacon,
      towerH: isBeacon ? 360 : 190 + rand() * 130,
      ruin: biome === 3 || i % 5 === 4,
      nest: i === 21 || i === 10 || i === 16,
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
    x += w / 2 + 430 + rand() * 260 + (i % 6 === 5 ? 260 : 0);
  }
  // One whole cluster is already tipping into the cloud sea (map shot).
  isles[19].tilt = -0.16; isles[19].stable = false;
  isles[20].tilt = 0.07;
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
  return {
    seed,
    isles,
    thermals,
    width: Math.round(x + 900),
    cloudSeaY: CLOUD_SEA_Y,
    stormheart: { x: isles[23].x + 1500, y: isles[23].y - 900 },
  };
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
