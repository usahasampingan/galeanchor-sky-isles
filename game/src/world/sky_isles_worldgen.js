// GALEANCHOR world generation: a RADIAL archipelago. 48 floating isles
// in 4 biome quadrants (12 each) ring the Stormheart vortex at the
// centre of the sky — three rings per quadrant (outer, middle, inner),
// so the courier sails a spiral inward: Verdant SW -> Amber NW ->
// Frost NE -> Storm SE -> the fifth beacon beside the vortex itself.
// Every isle carries true chart coordinates (mapX/mapZ, angle, ring,
// altitude) for the top-down sky chart and radar, plus an unwrapped
// side-view travel coordinate (x/y) the tether, glide and wind-skiff
// physics fly along. Same seed, same sky, every session.

import { chartSkyAtlasRoutes } from './sky_atlas_routes.js';

export const BIOMES = [
  { id: 'verdant', name: 'Verdant Mesas', grass: '#57b24a', rock: '#7a5b3d', dark: '#4c3823', accent: '#ffd94d', resource: 'silk' },
  { id: 'amber', name: 'Amber Spires', grass: '#d99a3c', rock: '#8a5636', dark: '#5c3620', accent: '#ff7a3c', resource: 'scrap' },
  { id: 'frost', name: 'Frost-Cloud Peaks', grass: '#bfe6f2', rock: '#6d7f96', dark: '#43536b', accent: '#7ce7ff', resource: 'frostfeather' },
  { id: 'storm', name: 'Stormheart Ruins', grass: '#6a5f8f', rock: '#463d5e', dark: '#2c2642', accent: '#c792ff', resource: 'stormglass' },
];

// 48 named landmarks, 12 per biome quadrant: docks, beacons, nests and
// the in-between places a courier navigates by.
const ISLE_NAMES = [
  // Verdant Mesas (south-west quadrant)
  'Port Lumen', 'Kitefall Meadow', 'Gullrest', 'Sister Mesa', 'Beacon One — Verdant', 'Tetherpost Nine',
  'Cloverstep Hollow', 'Larkspur Reach', 'Bramblewick Dock', 'Honeywind Terraces', 'Manta Perch', 'Verdant Gate',
  // Amber Spires (north-west quadrant)
  'Cinder Steps', 'Cinder Dock', 'Rotor Hollow', 'The Long Anvil', 'Beacon Two — Amber', 'Copperveil Shelf',
  'Sunforge Terraces', 'Windmill Crown', 'Brasswing Dock', 'Ember Shelf', 'Manta Roost', 'Amber Gate',
  // Frost-Cloud Peaks (north-east quadrant)
  'Rime Steps', 'Rime Harbor', 'Glasspine', 'Hushfall', 'Beacon Three — Frost', 'Pale Lantern',
  'Aurora Shelf', 'Frostfeather Roost', 'Shiver Dock', 'Icicle Choir', 'Whiteout Hollow', 'Frost Gate',
  // Stormheart Ruins (south-east quadrant, around the vortex)
  'Monk Steps', 'Iron Choir', 'Broken Halo', 'Tempest Shrine', 'Beacon Four — Storm', 'Sundered Steps',
  'Stormglass Shelf', 'Roost of Teeth', 'Last Lantern Dock', 'Violet Ruins', 'Stormheart Approach', 'Beacon Five — Stormheart',
];

export const BEACON_ISLES = [4, 16, 28, 40, 47];
export const DOCK_ISLES = [0, 8, 13, 20, 25, 32, 37, 44];
export const ISLES_PER_BIOME = 12;
export const CLOUD_SEA_Y = 980;

// Quadrant start angles in chart space (mapX east, mapZ south, degrees
// clockwise from east on the chart). Each quadrant spans ~78 degrees,
// leaving a gate gap between biomes where the long-haul routes cross.
export const QUADRANT_START_DEG = [96, 186, 276, 6]; // SW, NW, NE, SE
export const RING_RADII = [3900, 2900, 1900]; // outer, middle, inner
// Slot layout inside a quadrant: slots 0-3 outer ring, 4-7 middle ring
// (the beacon sits at slot 4), 8-11 inner ring. Angle offsets stagger
// ring against ring so routes branch and fork instead of lining up.
const SLOT_ANGLE_OFFSET = [4, 24, 44, 64, 12, 32, 52, 70, 6, 28, 50, 68];
const SLOT_RING = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2];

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
  let travelX = 420; // unwrapped spiral: side-view distance sailed inward
  for (let i = 0; i < 48; i++) {
    const biome = Math.min(3, Math.floor(i / ISLES_PER_BIOME));
    const slot = i % ISLES_PER_BIOME;
    const isBeacon = BEACON_ISLES.includes(i);
    const isDock = DOCK_ISLES.includes(i);
    const w = isBeacon ? 560 : isDock ? 520 : 300 + rand() * 260;
    // Radial placement around the Stormheart at chart origin (0,0).
    // Beacon Five (isle 47) anchors the innermost ring, closest to the
    // vortex; every other isle keeps its ring radius with seeded jitter.
    const ring = SLOT_RING[slot];
    const radius = i === 47 ? 1080 : RING_RADII[ring] + (rand() - 0.5) * 340;
    const angleDeg = QUADRANT_START_DEG[biome] + SLOT_ANGLE_OFFSET[slot] + (rand() - 0.5) * 6;
    const angle = (angleDeg * Math.PI) / 180;
    const mapX = Math.round(Math.cos(angle) * radius);
    const mapZ = Math.round(Math.sin(angle) * radius);
    // Altitude climbs toward the centre: inner rings float higher, so
    // sailing the spiral inward is also a climb over the cloud sea.
    const alt = Math.round(980 + ring * 300 + biome * 90 + rand() * 140 + (i === 47 ? 420 : 0));
    // Side-view travel coordinate: the spiral unwrapped in campaign
    // order, height following altitude so later isles ride higher.
    const y = Math.round(300 - (alt - 980) * 0.42 + Math.sin(i * 1.7 + seed) * 70 + (rand() - 0.5) * 70);
    const isle = {
      id: i,
      name: ISLE_NAMES[i],
      biome,
      slot,
      ring,
      angleDeg: Math.round(angleDeg * 10) / 10,
      radius: Math.round(radius),
      mapX,
      mapZ,
      alt,
      x: Math.round(travelX),
      y,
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
    travelX += w / 2 + 360 + rand() * 220 + (slot === ISLES_PER_BIOME - 1 ? 220 : 0);
  }
  // One whole cluster is already tipping into the cloud sea (map shot):
  // Sundered Steps hangs tilted beside the fourth beacon, debris
  // spiralling down toward the vortex.
  isles[41].tilt = -0.16; isles[41].stable = false;
  isles[40].tilt = 0.07;
  // Thermal columns rise along the spiral between neighbouring isles.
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
    // Chart diameter of the radial archipelago (outer ring to outer ring).
    width: RING_RADII[0] * 2 + 900,
    chartRadius: RING_RADII[0] + 450,
    cloudSeaY: CLOUD_SEA_Y,
    // The Stormheart vortex sits at the exact centre of the chart;
    // x/y keep a side-view anchor for the horizon pillar renderer.
    stormheart: { mapX: 0, mapZ: 0, x: isles[47].x + 1500, y: isles[47].y - 900 },
    routes: [],
  };
  // The Sky Atlas is measured from the radial chart coordinates, so
  // every route distance is a distance across this exact archipelago.
  world.routes = chartSkyAtlasRoutes(world);
  return world;
}

// Chart-space distance between two isles (the sailing distance).
export function chartDistance(a, b) {
  return Math.hypot(b.mapX - a.mapX, b.mapZ - a.mapZ);
}

// Which quadrant (biome) a chart point falls in — used to prove the
// four biomes really occupy four different quarters of the sky.
export function quadrantOf(isle) {
  const deg = ((isle.angleDeg % 360) + 360) % 360;
  if (deg >= 90 && deg < 180) return 0; // SW verdant
  if (deg >= 180 && deg < 270) return 1; // NW amber
  if (deg >= 270 && deg < 360) return 2; // NE frost
  return 3; // SE storm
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

// Reachability solver over the radial chart: an isle-to-isle hop is
// possible when the chart gap fits inside tether range plus a glide,
// OR when a charted sky-route joins them (the wind-skiff sails those
// lanes at any tier — that is what the vehicle is for). Gear tiers
// widen the glide, which is how later beacons unlock in sequence.
export function hopReach(tier) {
  return { tether: 460 + tier * 90, glide: 300 + tier * 170 };
}

export function reachableIsles(world, fromId, tier) {
  const { tether, glide } = hopReach(tier);
  const routed = new Map();
  for (const r of world.routes) {
    if (!routed.has(r.from)) routed.set(r.from, []);
    if (!routed.has(r.to)) routed.set(r.to, []);
    routed.get(r.from).push(r.to);
    routed.get(r.to).push(r.from);
  }
  const seen = new Set([fromId]);
  const queue = [fromId];
  while (queue.length) {
    const cur = world.isles[queue.shift()];
    for (const other of world.isles) {
      if (seen.has(other.id)) continue;
      const gap = chartDistance(cur, other) - (cur.w + other.w) / 2;
      const rise = other.alt - cur.alt; // positive when target floats higher
      const reach = tether + glide + Math.max(0, -rise) * 0.9;
      const viaRoute = (routed.get(cur.id) ?? []).includes(other.id);
      if ((gap < reach && rise < 620 + tier * 140) || viaRoute) {
        seen.add(other.id); queue.push(other.id);
      }
    }
  }
  return seen;
}

export function biomeCounts(world) {
  const counts = [0, 0, 0, 0];
  for (const isle of world.isles) counts[isle.biome]++;
  return counts;
}
