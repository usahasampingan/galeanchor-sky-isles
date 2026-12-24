// Factions of the falling sky: Sky-Guild navigators, Turbine Scrappers
// and the Tempest Monks. Reputation opens discounts, blueprints and safe
// routes; dock NPCs gossip about weather and whichever beacon is next.

export const FACTIONS = [
  { id: 'guild', name: 'Sky-Guild', color: '#ffd94d', perk: 'fast-dock routes' },
  { id: 'scrappers', name: 'Scrappers', color: '#ff9a5c', perk: 'workbench discount' },
  { id: 'monks', name: 'Tempest Monks', color: '#c792ff', perk: 'storm shelter' },
];

export function createReputation() {
  return { guild: 35, scrappers: 12, monks: -5 };
}

export function adjustReputation(rep, factionId, delta) {
  rep[factionId] = Math.max(-50, Math.min(100, (rep[factionId] ?? 0) + delta));
  return rep[factionId];
}

export function reputationTier(score) {
  if (score >= 60) return 'Honoured';
  if (score >= 25) return 'Trusted';
  if (score >= 0) return 'Known';
  if (score >= -25) return 'Doubted';
  return 'Shunned';
}

const NPC_NAMES = ['Mira the rigger', 'Old Fen', 'Sister Vale', 'Piotr', 'Junie', 'Brother Ash', 'Captain Rho', 'Tamsin'];

export function dockNpcs(isle, rand) {
  const npcs = [];
  const count = isle.dock ? 7 : 2;
  for (let i = 0; i < count; i++) {
    npcs.push({
      name: NPC_NAMES[Math.floor(rand() * NPC_NAMES.length)],
      faction: FACTIONS[i % 3].id,
      x: isle.x - isle.w / 2 + 70 + rand() * (isle.w - 140),
      phase: rand() * 6.28,
      hue: Math.floor(rand() * 360),
    });
  }
  return npcs;
}

export function npcLine(npc, weather, nextBeacon) {
  if (weather === 'ion') return `${npc.name}: "Rod up or rope down, courier!"`;
  if (weather === 'gale') return `${npc.name}: "Gale's up — ride it east!"`;
  if (nextBeacon > 0) return `${npc.name}: "Beacon #${nextBeacon} still dark..."`;
  return `${npc.name}: "Sky's holding. Thanks to you."`;
}
