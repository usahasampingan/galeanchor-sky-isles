// Courier contracts: timed parcel runs between docks. The board always
// offers three routes at different ranges; cargo eats carrying capacity,
// so a fat contract means fewer loose materials on the same flight.

export function dispatchCourierContracts(world, day, rand) {
  const docks = world.isles.filter((i) => i.dock);
  const goods = ['telescope lenses', 'stormglass vials', 'guild mail', 'rotor blades', 'monk incense', 'frostfeather cloaks'];
  const contracts = [];
  for (let n = 0; n < 3; n++) {
    const from = docks[Math.floor(rand() * docks.length)];
    let to = docks[Math.floor(rand() * docks.length)];
    if (to.id === from.id) to = docks[(docks.indexOf(from) + 1 + n) % docks.length];
    const dist = Math.abs(to.x - from.x);
    contracts.push({
      id: `C${day}-${n + 1}`,
      from: from.id,
      to: to.id,
      fromName: from.name,
      toName: to.name,
      goods: goods[Math.floor(rand() * goods.length)],
      weight: 2 + n * 2,
      reward: Math.round(18 + dist / 90 + n * 14),
      // Seconds allowed: generous for a tether-and-glide route, tight on foot.
      limit: Math.round(70 + dist / 26),
      taken: false,
      done: false,
    });
  }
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
  const isle = world.isles[3 + Math.floor(rand() * 18)];
  return { isle: isle.id, name: isle.name, reward: 30, x: isle.x + 60, y: isle.y };
}
