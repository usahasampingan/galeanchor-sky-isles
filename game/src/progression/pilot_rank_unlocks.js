// Pilot Rank 1–10: beacons, contracts and cleared nests earn rank, and
// rank stretches the tether, steadies the wing and widens the cargo sling.

export function createPilotRank() {
  return { rank: 1, points: 0 };
}

export function awardRankPoints(pilot, points) {
  pilot.points += points;
  const before = pilot.rank;
  pilot.rank = Math.min(10, 1 + Math.floor(pilot.points / 40));
  return { rankedUp: pilot.rank > before, rank: pilot.rank };
}

export function rankUnlocks(rank, gear = {}) {
  return {
    tetherRange: 460 + (rank - 1) * 45 + (gear.winchReel ? 90 : 0) + (gear.tetherSplitter ? 60 : 0),
    tier: Math.min(4, Math.floor((rank - 1) / 2)),
    blueprints: rank >= 3 ? 'tier-2 gear' : 'tier-1 gear',
    fastDock: rank >= 4,
  };
}

export const RANK_TITLES = [
  'Deckhand', 'Kite Runner', 'Thermal Rider', 'Tetherhand', 'Gale Courier',
  'Beacon Keeper', 'Storm Pilot', 'Sky Warden', 'Anchor Saint', 'Last Courier',
];
