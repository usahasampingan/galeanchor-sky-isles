// Courier contracts: timed parcel runs flown along the named sky-routes
// of the Sky Atlas. The board always offers three dock-to-dock routes at
// different ranges; cargo eats carrying capacity, so a fat contract
// means fewer loose materials on the same flight.

import { dockToDockRoutes } from '../world/sky_atlas_routes.js';

export function dispatchCourierContracts(world, day, rand) {
  const goods = ['telescope lenses', 'stormglass vials', 'guild mail', 'rotor blades', 'monk incense', 'frostfeather cloaks'];
  // Short, medium and long haul, drawn from the charted dock routes so
  // every contract names a line the player can see on the sky chart.
  const lanes = [...dockToDockRoutes(world.routes)].sort((a, b) => a.distanceMeters - b.distanceMeters);
  const third = Math.max(1, Math.floor(lanes.length / 3));
  const bands = [lanes.slice(0, third), lanes.slice(third, third * 2), lanes.slice(third * 2)];
  const contracts = bands.map((band, n) => {
    const route = band[Math.floor(rand() * band.length)] ?? lanes[n % lanes.length];
    const flip = rand() > 0.5;
    const from = world.isles[flip ? route.to : route.from];
    const to = world.isles[flip ? route.from : route.to];
    const dist = Math.abs(to.x - from.x);
    return {
      id: `C${day}-${n + 1}`,
      from: from.id,
      to: to.id,
      fromName: from.name,
      toName: to.name,
      routeName: route.name,
      routeKind: route.kind,
      routeMeters: route.distanceMeters,
      goods: goods[Math.floor(rand() * goods.length)],
      weight: 2 + n * 2,
      reward: Math.round(18 + dist / 90 + n * 14),
      // Seconds allowed: generous for a tether-and-glide route, tight on foot.
      limit: Math.round(70 + dist / 26),
      taken: false,
      done: false,
    };
  });
  return contracts;
}

export function fastestRouteSeconds(world, fromId, toId) {
  // Tether swings plus thermal glides average ~340 px/s across the sky.
  return Math.abs(world.isles[toId].x - world.isles[fromId].x) / 340;
}

export function completeContract(contract, secondsUsed) {
  if (secondsUsed > contract.limit) return { ok: false, reason: 'late', reward: Math.floor(contract.reward / 3) };
  contract.done = true;
  return { ok: true, reward: contract.reward, bonus: secondsUsed < contract.limit * 0.6 ? 10 : 0 };
}

export function rescueFallenCourier(world, rand) {
  const isle = world.isles[3 + Math.floor(rand() * 42)];
  return { isle: isle.id, name: isle.name, reward: 30, x: isle.x + 60, y: isle.y };
}
