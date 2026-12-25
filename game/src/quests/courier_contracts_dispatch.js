// Courier contracts: timed parcel runs sailed in the wind-skiff along
// the named sky-routes of the radial Sky Atlas — spoke runs inward,
// gate crossings between quadrants, the long haul across the vortex.
// The board always offers three dock-to-dock routes at different
// ranges; cargo weight slows the skiff, so a fat contract means
// trimming the wing-sails harder against the same deadline.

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
    const dist = route.distanceMeters;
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
      reward: Math.round(18 + dist / 22 + n * 14),
      // Seconds allowed: priced for a wind-skiff under full sail with
      // one boost burn; gliding it on the cloak alone is a gamble.
      limit: Math.round(55 + dist / 7),
      taken: false,
      done: false,
    };
  });
  return contracts;
}

export function fastestRouteSeconds(world, fromId, toId) {
  // A boosted wind-skiff on a tailwind covers chart distance fast;
  // the radial distance, not the unwrapped travel line, is the truth.
  const a = world.isles[fromId], b = world.isles[toId];
  return Math.hypot(b.mapX - a.mapX, b.mapZ - a.mapZ) / 900;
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
