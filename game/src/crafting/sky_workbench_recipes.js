// Sky-Workbench: eight pieces of courier gear from five sky materials.
// Every recipe answers a named hazard — lightning, frost, cargo weight —
// so crafting is route planning, not a numbers treadmill.

export const MATERIALS = {
  windcell: 'Windcell',
  scrap: 'Copper Scrap',
  silk: 'Cloud-Silk',
  frostfeather: 'Frostfeather',
  stormglass: 'Stormglass',
};

export const RECIPES = [
  { id: 'winchReel', name: 'Winch Reel', cost: { scrap: 2, windcell: 1 }, effect: 'Winch up tethers, +90m range' },
  { id: 'gliderCloth', name: 'Glider Cloth', cost: { silk: 3 }, effect: 'Cloak sinks 28% slower' },
  { id: 'thermalBooster', name: 'Thermal Booster', cost: { windcell: 2, silk: 1 }, effect: 'Thermals restore stamina' },
  { id: 'lightningRod', name: 'Lightning Rod', cost: { scrap: 2, stormglass: 1 }, effect: 'Ion storms spare your tether' },
  { id: 'cargoSling', name: 'Cargo Sling', cost: { silk: 2, scrap: 1 }, effect: '+8 carrying capacity' },
  { id: 'tetherSplitter', name: 'Tether Splitter', cost: { scrap: 3, windcell: 1 }, effect: 'Second anchor, wider swings' },
  { id: 'stormLantern', name: 'Storm Lantern', cost: { stormglass: 1, windcell: 1 }, effect: 'Light + manta deterrent' },
  { id: 'anchorBoots', name: 'Anchor Boots', cost: { scrap: 2, frostfeather: 1 }, effect: 'No frost slip, firm landings' },
];

export function craftAtWorkbench(inventory, gear, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'unknown recipe' };
  if (gear[recipeId]) return { ok: false, reason: 'already crafted' };
  for (const [k, v] of Object.entries(recipe.cost)) {
    if ((inventory[k] ?? 0) < v) return { ok: false, reason: `needs ${v} ${MATERIALS[k]}` };
  }
  for (const [k, v] of Object.entries(recipe.cost)) inventory[k] -= v;
  gear[recipeId] = true;
  return { ok: true, recipe };
}

export function carryCapacity(gear, rank) {
  return 14 + rank * 2 + (gear.cargoSling ? 8 : 0);
}

export function carriedWeight(inventory, contractWeight = 0) {
  let w = contractWeight;
  for (const v of Object.values(inventory)) w += v;
  return w;
}

const SHORT_NAMES = { windcell: 'Windcell', scrap: 'Scrap', silk: 'Silk', frostfeather: 'Frost', stormglass: 'Stormglass' };

export function recipeCostText(recipe) {
  return Object.entries(recipe.cost).map(([k, v]) => `${v} ${SHORT_NAMES[k]}`).join('+');
}
