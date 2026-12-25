// Sky Atlas: the 18 named sky-routes the courier guild actually flies.
// Every route joins two real isles (dock, beacon or landmark) and its
// distance is measured from the generated world, never typed in by hand.
// The chart, the radar minimap, the HUD quest line and the courier
// contract board all read this one atlas, so the number on the cover
// is the number in the sky.

// from/to are isle ids in the 48-isle world (12 per biome). Kinds drive
// the line colour on the chart and the flavour of contract offered.
export const SKY_ROUTE_DEFS = [
  { name: 'Lumen Mail Run', from: 0, to: 8, kind: 'dock-run' },
  { name: 'Verdant Relay', from: 0, to: 4, kind: 'beacon-relay' },
  { name: 'Bramblewick Thermal Lane', from: 8, to: 13, kind: 'thermal-lane' },
  { name: 'Cinder Post Road', from: 13, to: 16, kind: 'beacon-relay' },
  { name: 'Rotor Lane', from: 19, to: 20, kind: 'landmark-hop' },
  { name: 'Amber Guild Run', from: 13, to: 20, kind: 'dock-run' },
  { name: 'Brasswing Thermal Lane', from: 20, to: 25, kind: 'thermal-lane' },
  { name: 'Frost Relay', from: 25, to: 28, kind: 'beacon-relay' },
  { name: 'Shiver Post Road', from: 28, to: 32, kind: 'beacon-relay' },
  { name: 'Rime Mail Run', from: 25, to: 32, kind: 'dock-run' },
  { name: 'Aurora Lane', from: 32, to: 37, kind: 'thermal-lane' },
  { name: 'Pilgrim Road', from: 36, to: 40, kind: 'pilgrim-road' },
  { name: 'Iron Choir Relay', from: 37, to: 40, kind: 'beacon-relay' },
  { name: 'Sundered Crossing', from: 40, to: 44, kind: 'storm-run' },
  { name: 'Last Lantern Run', from: 37, to: 44, kind: 'dock-run' },
  { name: 'Stormheart Approach', from: 44, to: 47, kind: 'storm-run' },
  { name: 'Honeywind Survey Line', from: 9, to: 19, kind: 'survey-line' },
  { name: 'Tempest Long Haul', from: 20, to: 44, kind: 'storm-run' },
];

export const ROUTE_KIND_COLORS = {
  'dock-run': '#ffd94d',
  'beacon-relay': '#ffb347',
  'thermal-lane': '#7ce7ff',
  'landmark-hop': '#a8ffb0',
  'pilgrim-road': '#e8ddff',
  'storm-run': '#c792ff',
  'survey-line': '#ffffff',
};

// Measure every charted route against the generated isles. Distances use
// the same 4px = 1m scale as the quest tracker, and flight time assumes
// the tether-and-glide cruise the contract board is priced around.
export function chartSkyAtlasRoutes(world) {
  return SKY_ROUTE_DEFS.map((def, index) => {
    const a = world.isles[def.from];
    const b = world.isles[def.to];
    const spanPx = Math.hypot(b.x - a.x, b.y - a.y);
    return {
      id: index,
      name: def.name,
      kind: def.kind,
      from: def.from,
      to: def.to,
      fromName: a.name,
      toName: b.name,
      fromDock: Boolean(a.dock),
      toDock: Boolean(b.dock),
      distanceMeters: Math.round(spanPx / 4),
      flightSeconds: Math.round(spanPx / 340),
      // Danger follows the worse end of the line: storm routes bite.
      danger: Math.max(a.biome, b.biome),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
  });
}

export function routesTouchingIsle(routes, isleId) {
  return routes.filter((r) => r.from === isleId || r.to === isleId);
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
// line names it, so flying the atlas is how you navigate the sky.
export function nearestSkyRoute(world, px, py) {
  let best = null, bestD = Infinity;
  for (const route of world.routes) {
    const a = world.isles[route.from], b = world.isles[route.to];
    const d = distanceToSegment(px, py, a.x, a.y - a.towerH * 0.6, b.x, b.y - b.towerH * 0.6);
    if (d < bestD) { bestD = d; best = route; }
  }
  return best ? { route: best, distanceMeters: Math.round(bestD / 4) } : null;
}
