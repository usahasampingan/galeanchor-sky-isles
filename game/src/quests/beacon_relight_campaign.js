// Beacon campaign: five Sky-Beacons chained across the biomes. Each lit
// beacon stabilises its whole isle cluster — the map visibly heals — and
// buys the archipelago another day against the Stormheart.

export const BEACON_COSTS = [
  { windcell: 2, silk: 1 },
  { windcell: 3, scrap: 2 },
  { windcell: 3, frostfeather: 2 },
  { windcell: 4, scrap: 2, stormglass: 1 },
  { windcell: 5, stormglass: 2, frostfeather: 1 },
];

export const BEACON_NAMES = ['Verdant Beacon', 'Amber Beacon', 'Frost Beacon', 'Storm Beacon', 'Stormheart Beacon'];

export function createBeaconCampaign() {
  return { lit: [false, false, false, false, false], next: 0 };
}

export function relightBeacon(campaign, inventory, beaconIndex) {
  if (beaconIndex !== campaign.next) return { ok: false, reason: 'out-of-order' };
  const cost = BEACON_COSTS[beaconIndex];
  for (const [k, v] of Object.entries(cost)) {
    if ((inventory[k] ?? 0) < v) return { ok: false, reason: `needs ${v} ${k}` };
  }
  for (const [k, v] of Object.entries(cost)) inventory[k] -= v;
  campaign.lit[beaconIndex] = true;
  campaign.next += 1;
  return { ok: true, litCount: campaign.lit.filter(Boolean).length };
}

// Each beacon anchors one stretch of the 48-isle sky: the first three
// hold a whole 12-isle biome each, the last two split the Stormheart
// Ruins between them.
export const BEACON_CLUSTERS = [[0, 12], [12, 24], [24, 36], [36, 44], [44, 48]];

export function stabiliseCluster(world, beaconIndex) {
  // Lighting a beacon levels the tilt of every isle in its cluster.
  const [from, to] = BEACON_CLUSTERS[beaconIndex];
  let healed = 0;
  for (let i = from; i < Math.min(world.isles.length, to); i++) {
    if (!world.isles[i].stable) healed++;
    world.isles[i].stable = true;
    world.isles[i].tilt = 0;
  }
  return healed;
}

export function stableIsleCount(world) {
  return world.isles.filter((i) => i.stable).length;
}

export function campaignEnding(litCount, day, contractsDone) {
  if (litCount >= 5) return { id: 'sky-held', title: 'THE SKY HELD', grade: gradeFor(litCount, day, contractsDone) };
  if (litCount >= 2) return { id: 'partial-fall', title: 'PARTIAL FALL', grade: gradeFor(litCount, day, contractsDone) };
  return { id: 'long-fall', title: 'THE LONG FALL', grade: gradeFor(litCount, day, contractsDone) };
}

export function gradeFor(litCount, day, contractsDone) {
  const score = litCount * 22 + contractsDone * 4 - Math.max(0, day - 3) * 6;
  if (score >= 118) return 'S';
  if (score >= 88) return 'A';
  if (score >= 50) return 'B';
  if (score >= 28) return 'C';
  return 'D';
}

export function questText(campaign, distanceMeters) {
  if (campaign.next >= 5) return 'All beacons lit — the sky holds';
  return `Relight Beacon #${campaign.next + 1} — ${distanceMeters}m`;
}
