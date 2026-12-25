// Sky Atlas: the 18 named sky-routes the courier guild actually sails.
// On the radial archipelago the atlas is a branching web, not a line:
// spoke runs dive from the outer ring to the inner ring, gate crossings
// hop between biome quadrants, the beacon ring road links the towers,
// and the storm runs thread the last miles to the Stormheart vortex.
// Every distance is measured from the generated chart coordinates.
// The top-down chart, the radial radar, the HUD quest line and the
// courier contract board all read this one atlas.

export const SKY_ROUTE_DEFS = [
  { name: 'Lumen Mail Run', from: 0, to: 8, kind: 'dock-run' },
  { name: 'Verdant Relay', from: 0, to: 4, kind: 'beacon-relay' },
  { name: 'West Gate Crossing', from: 8, to: 13, kind: 'gate-crossing' },
  { name: 'Cinder Post Road', from: 13, to: 16, kind: 'beacon-relay' },
  { name: 'Amber Guild Run', from: 13, to: 20, kind: 'dock-run' },
  { name: 'Rotor Lane', from: 17, to: 19, kind: 'landmark-hop' },
  { name: 'North Gate Crossing', from: 20, to: 25, kind: 'gate-crossing' },
  { name: 'Frost Relay', from: 25, to: 28, kind: 'beacon-relay' },
  { name: 'Rime Mail Run', from: 25, to: 32, kind: 'dock-run' },
  { name: 'Aurora Lane', from: 32, to: 37, kind: 'gate-crossing' },
  { name: 'Iron Choir Relay', from: 37, to: 40, kind: 'beacon-relay' },
  { name: 'Last Lantern Run', from: 37, to: 44, kind: 'dock-run' },
  { name: 'Stormheart Approach', from: 44, to: 47, kind: 'storm-run' },
  { name: 'Sundered Crossing', from: 40, to: 44, kind: 'storm-run' },
  { name: 'Honeywind Survey Line', from: 9, to: 11, kind: 'survey-line' },
  { name: 'Pilgrim Road', from: 36, to: 40, kind: 'pilgrim-road' },
  { name: 'Beacon Ring Road', from: 4, to: 16, kind: 'ring-road' },
  { name: 'Tempest Long Haul', from: 20, to: 44, kind: 'storm-run' },
];

export const ROUTE_KIND_COLORS = {
  'dock-run': '#ffd94d',
  'beacon-relay': '#ffb347',
  'gate-crossing': '#7ce7ff',
  'landmark-hop': '#a8ffb0',
  'pilgrim-road': '#e8ddff',
  'storm-run': '#c792ff',
  'survey-line': '#ffffff',
  'ring-road': '#ff9ecb',
};

// Shape of a route on the radial chart: ring (same ring), spoke (same
// quadrant, diving inward), gate (crossing quadrants) or stormheart
// (the final approach to the vortex beacon).
export function routeShape(a, b) {
  if (a.id === 47 || b.id === 47) return 'stormheart';
  if (a.ring === b.ring) return 'ring';
  if (a.biome !== b.biome) return 'gate';
  return 'spoke';
}

// Measure every charted route against the generated isles. Distances
// use the chart scale 4 units = 1m; flight time assumes wind-skiff
// cruise, which is what the contract board is priced around.
export function chartSkyAtlasRoutes(world) {
  return SKY_ROUTE_DEFS.map((def, index) => {
    const a = world.isles[def.from];
    const b = world.isles[def.to];
    const span = Math.hypot(b.mapX - a.mapX, b.mapZ - a.mapZ);
    return {
      id: index,
      name: def.name,
      kind: def.kind,
      shape: routeShape(a, b),
      from: def.from,
      to: def.to,
      fromName: a.name,
      toName: b.name,
      fromDock: Boolean(a.dock),
      toDock: Boolean(b.dock),
      distanceMeters: Math.round(span / 4),
      flightSeconds: Math.round(span / 520),
      danger: Math.max(a.biome, b.biome),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
      midMapX: (a.mapX + b.mapX) / 2,
      midMapZ: (a.mapZ + b.mapZ) / 2,
    };
  });
}

export function routesTouchingIsle(routes, isleId) {
  return routes.filter((r) => r.from === isleId || r.to === isleId);
}

// How many charted lanes touch each isle — the branching factor of
// the atlas. Docks and beacons are hubs; nothing is a dead-end line.
export function routeDegrees(routes, isleCount = 48) {
  const deg = new Array(isleCount).fill(0);
  for (const r of routes) { deg[r.from]++; deg[r.to]++; }
  return deg;
}

// Routes a parcel can legally ride: dock at both ends, so the contract
// board can always be taken and delivered at a market pier.
export function dockToDockRoutes(routes) {
  return routes.filter((r) => r.fromDock && r.toDock);
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// The named route the courier is currently shadowing — the HUD quest
// line names it, so sailing the atlas is how you navigate the sky.
export function nearestSkyRoute(world, px, py) {
  let best = null, bestD = Infinity;
  for (const route of world.routes) {
    const a = world.isles[route.from], b = world.isles[route.to];
    const d = distanceToSegment(px, py, a.x, a.y - a.towerH * 0.6, b.x, b.y - b.towerH * 0.6);
    if (d < bestD) { bestD = d; best = route; }
  }
  return best ? { route: best, distanceMeters: Math.round(bestD / 4) } : null;
}

// ---- Radial chart layout (shared by the sky chart, the radar minimap
// and the headless verifier, so label collisions are checked, not hoped)
export function chartPoint(isle, cx, cy, scale) {
  return { x: cx + isle.mapX * scale, y: cy + isle.mapZ * scale };
}

// Beacon and dock labels sit radially OUTWARD from their isle, away
// from the vortex, with a short leader line — on a radial chart that
// direction is always the emptier sky, so labels never stack up the
// way they did on the old linear map. Beacon Five is the exception:
// it hugs the vortex, so its label steps sideways along its ring.
export function chartLabelPositions(world, cx, cy, scale) {
  const labels = [];
  for (const isle of world.isles) {
    if (!isle.beacon && !isle.dock) continue;
    const p = chartPoint(isle, cx, cy, scale);
    const len = Math.hypot(p.x - cx, p.y - cy) || 1;
    let ux = (p.x - cx) / len, uy = (p.y - cy) / len;
    if (isle.id === 47) { const tx = -uy, ty = ux; ux = tx; uy = ty; }
    // Outer-ring labels step inward instead: outward would fall off
    // the chart edge, inward is open sky between the rings.
    const push = isle.ring === 0 ? -54 : isle.beacon ? 58 : 50;
    const label = isle.beacon ? `BEACON #${isle.beacon}` : isle.name;
    labels.push({
      isle: isle.id,
      label,
      beacon: isle.beacon,
      x: p.x + ux * push,
      y: p.y + uy * push,
      anchorX: p.x,
      anchorY: p.y,
      // Conservative text box at chart font sizes (19px beacons,
      // 17px docks) so the verifier can prove zero overlaps.
      w: label.length * (isle.beacon ? 12.5 : 10.5),
      h: 24,
    });
  }
  // Deterministic relaxation: any two labels that would collide are
  // pushed apart along their separation axis until the chart is
  // clean. Leader lines keep each name tied to its isle, and the
  // verifier runs this exact layout to prove zero overlaps.
  for (let iter = 0; iter < 60; iter++) {
    let moved = false;
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i], b = labels[j];
        const overlapX = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
        const overlapY = (a.h + b.h) / 2 + 6 - Math.abs(a.y - b.y);
        if (overlapX > 0 && overlapY > 0) {
          moved = true;
          if (overlapY <= overlapX) {
            const push = (overlapY / 2 + 1) * (a.y <= b.y ? -1 : 1);
            a.y += push; b.y -= push;
          } else {
            const push = (overlapX / 2 + 1) * (a.x <= b.x ? -1 : 1);
            a.x += push; b.x -= push;
          }
        }
      }
    }
    if (!moved) break;
  }
  return labels;
}

export function labelOverlaps(labels) {
  let overlaps = 0;
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i], b = labels[j];
      if (Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h) overlaps++;
    }
  }
  return overlaps;
}
