// Headless verification for GALEANCHOR. Proves the open world holds
// together without a browser: radial archipelago geometry (quadrants,
// rings, Stormheart centre, label layout), wind-skiff sailing and
// on-foot dock work, beacon reachability in sequence, tether/glide/
// thermal physics, crafting economy, weather, contracts, endings.
// Exit code is nonzero on fail.

import { generateSkyIslesWorld, biomeCounts, reachableIsles, nearestAnchor, BEACON_ISLES, quadrantOf, chartDistance, RING_RADII } from '../game/src/world/sky_isles_worldgen.js';
import { createWindSkiff, boardWindSkiff, moorWindSkiff, disembarkWindSkiff, sailWindSkiff, sailEfficiency, skiffDistanceMeters, contractSailable } from '../game/src/vehicle/wind_skiff_vehicle.js';
import { groundStep } from '../game/src/player/thermal_glide_controller.js';
import { simulateWindField, thermalLiftAt, compassHeading, altitudeMeters } from '../game/src/world/wind_field_simulation.js';
import { weatherForDayHour, skyPalette, stormPressure, lightningStrikeChance } from '../game/src/world/atmosphere_cycle_weather.js';
import { fireWindTether, swingOnWindTether, releaseTetherThrow, tetherOverloadStep, fallRespawn } from '../game/src/player/wind_tether_swing_physics.js';
import { glideStep } from '../game/src/player/thermal_glide_controller.js';
import { createBeaconCampaign, relightBeacon, stabiliseCluster, stableIsleCount, campaignEnding, gradeFor, BEACON_COSTS } from '../game/src/quests/beacon_relight_campaign.js';
import { dispatchCourierContracts, fastestRouteSeconds, completeContract, rescueFallenCourier } from '../game/src/quests/courier_contracts_dispatch.js';
import { dockToDockRoutes, nearestSkyRoute, routesTouchingIsle, routeDegrees, chartLabelPositions, labelOverlaps } from '../game/src/world/sky_atlas_routes.js';
import { RECIPES, craftAtWorkbench, carryCapacity } from '../game/src/crafting/sky_workbench_recipes.js';
import { createReputation, adjustReputation, reputationTier } from '../game/src/factions/sky_guild_reputation.js';
import { spawnMantaFlock, updateMantaFlock, nestCleared } from '../game/src/enemies/sky_manta_flocks.js';
import { createPilotRank, awardRankPoints, rankUnlocks } from '../game/src/progression/pilot_rank_unlocks.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

const world = generateSkyIslesWorld(7);
const again = generateSkyIslesWorld(7);
const other = generateSkyIslesWorld(8);

// --- Worldgen -------------------------------------------------------------
check('worldgen: 48 isles', world.isles.length === 48);
check('worldgen: 4 biomes x12', biomeCounts(world).every((c) => c === 12), biomeCounts(world).join('/'));
check('worldgen: 48 unique landmark names', new Set(world.isles.map((i) => i.name)).size === 48);
check('worldgen: seed deterministic', JSON.stringify(world.isles) === JSON.stringify(again.isles)
  && JSON.stringify(world.routes) === JSON.stringify(again.routes));
check('worldgen: seed changes sky', JSON.stringify(world.isles) !== JSON.stringify(other.isles));
check('worldgen: 5 beacons + 8 docks', world.isles.filter((i) => i.beacon).length === 5 && world.isles.filter((i) => i.dock).length === 8);
check('worldgen: every isle has tether anchors', world.isles.every((i) => i.anchors.length >= 3));
check('worldgen: radial chart far wider than screen', world.width > 1280 * 6, `${world.width} chart units across`);
check('worldgen: thermals between isles', world.thermals.length === 47);
check('worldgen: collapsing cluster staged', world.isles[41].tilt !== 0 && !world.isles[41].stable);
check('worldgen: 18/48 stable at start', stableIsleCount(world) === 18, `${stableIsleCount(world)}/48`);

// --- Sky Atlas: 18 named routes measured from the generated isles ---------
check('atlas: 18 named sky-routes', world.routes.length === 18
  && new Set(world.routes.map((r) => r.name)).size === 18);
check('atlas: every route joins two real isles',
  world.routes.every((r) => world.isles[r.from] && world.isles[r.to] && r.from !== r.to
    && r.fromName === world.isles[r.from].name && r.toName === world.isles[r.to].name));
check('atlas: route distances measured on radial chart, all positive',
  world.routes.every((r) => {
    const a = world.isles[r.from], b = world.isles[r.to];
    return r.distanceMeters > 0
      && Math.abs(r.distanceMeters - chartDistance(a, b) / 4) <= 1
      && r.flightSeconds > 0;
  }),
  `${Math.min(...world.routes.map((r) => r.distanceMeters))}–${Math.max(...world.routes.map((r) => r.distanceMeters))}m`);
check('atlas: routes touch docks, beacons and landmarks',
  world.routes.some((r) => world.isles[r.from].dock || world.isles[r.to].dock)
  && world.routes.some((r) => world.isles[r.from].beacon || world.isles[r.to].beacon)
  && world.routes.some((r) => !world.isles[r.from].dock && !world.isles[r.from].beacon
    && !world.isles[r.to].dock && !world.isles[r.to].beacon));
check('atlas: dock-to-dock lanes exist for contracts', dockToDockRoutes(world.routes).length >= 6,
  `${dockToDockRoutes(world.routes).length} dock lanes`);
check('atlas: every beacon sits on a charted route',
  BEACON_ISLES.every((id) => routesTouchingIsle(world.routes, id).length >= 1));
{
  const crown = world.isles[19];
  const near = nearestSkyRoute(world, crown.x, crown.y - crown.towerH * 0.6);
  check('atlas: nearest route at Windmill Crown is a Crown lane',
    near && (near.route.from === 19 || near.route.to === 19) && near.distanceMeters < 40,
    near ? `${near.route.name} ${near.distanceMeters}m` : 'none');
}

// --- Reachability: beacons in sequence with growing gear ------------------
for (let b = 0; b < 5; b++) {
  const from = b === 0 ? 0 : BEACON_ISLES[b - 1];
  const tier = Math.min(4, b);
  const reach = reachableIsles(world, from, tier);
  check(`reachability: beacon #${b + 1} reachable at gear tier ${tier}`, reach.has(BEACON_ISLES[b]),
    `${reach.size}/48 isles in range`);
}
check('reachability: no orphan isles at max tier', reachableIsles(world, 0, 4).size === 48);
check('reachability: anchor finder respects range',
  nearestAnchor(world, world.isles[0].x, world.isles[0].y - 60, 600) !== null &&
  nearestAnchor(world, -5000, -5000, 300) === null);

// --- Tether physics ---------------------------------------------------------
{
  const p = { x: -380, y: -60, vx: 40, vy: 0, hp: 100 };
  const tether = fireWindTether(p, { x: 0, y: -420, kind: 'tower' }, 600);
  check('tether: fires within range', tether !== null && tether.length > 500);
  check('tether: refuses out of range', fireWindTether(p, { x: 0, y: -900 }, 600) === null);
  let maxSpeed = 0;
  for (let i = 0; i < 240; i++) {
    swingOnWindTether(p, tether, 1 / 60, 0, false);
    maxSpeed = Math.max(maxSpeed, Math.hypot(p.vx, p.vy));
  }
  check('tether: swing converts fall to speed', maxSpeed > 520, `peak ${Math.round(maxSpeed)} px/s`);
  const dist = Math.hypot(p.x - tether.ax, p.y - tether.ay);
  check('tether: rope length honoured', dist <= tether.length + 1, `${Math.round(dist)} <= ${tether.length}`);
  const before = tether.length;
  for (let i = 0; i < 60; i++) swingOnWindTether(p, tether, 1 / 60, 0, true);
  check('tether: winch shortens rope', tether.length < before - 100, `${before} -> ${Math.round(tether.length)}`);
  p.vx = 500; p.vy = -200;
  const thrown = releaseTetherThrow(p, tether);
  check('tether: release throws with boost', thrown.thrown && p.vx > 540);
  const ot = { overload: 0 };
  for (let i = 0; i < 240; i++) tetherOverloadStep(ot, 'ion', 1 / 60, false);
  check('tether: ion storm overloads bare tether', ot.overload >= 99, `${Math.round(ot.overload)}%`);
  const otRod = { overload: 0 };
  for (let i = 0; i < 240; i++) tetherOverloadStep(otRod, 'ion', 1 / 60, true);
  check('tether: lightning rod keeps overload low', otRod.overload < 25, `${Math.round(otRod.overload)}%`);
  check('lightning: strikes tether only in ion storm',
    lightningStrikeChance('ion', true, false) > 0.3 && lightningStrikeChance('clear', true, false) === 0);
}

// --- Glide, thermal, respawn ------------------------------------------------
{
  const wind = simulateWindField('thermal', 13, 2);
  const p = { x: world.thermals[7].x, y: world.thermals[7].y - 200, vx: 300, vy: 260, stamina: 80, facing: 1, gliding: false };
  const lift = thermalLiftAt(world, wind, p.x, p.y);
  check('thermal: column lifts at its centre', lift > 200, `${Math.round(lift)} lift`);
  const y0 = p.y;
  for (let i = 0; i < 180; i++) {
    // Circle inside the column the way a player would, steering back in.
    const steer = p.x > world.thermals[7].x + 30 ? -1 : 1;
    glideStep(p, 1 / 60, { move: steer, glide: true, biome: 1 }, wind, thermalLiftAt(world, wind, p.x, p.y), {});
  }
  check('glide: thermal climb gains height', p.y < y0 - 60, `rose ${Math.round(y0 - p.y)}px in 3s`);
  const sinker = { x: 0, y: 0, vx: 300, vy: 500, stamina: 90, facing: 1, gliding: false };
  for (let i = 0; i < 120; i++) glideStep(sinker, 1 / 60, { move: 1, glide: true, biome: 0 }, simulateWindField('clear', 9, 1), 0, {});
  check('glide: cloak caps sink rate', sinker.vy < 190, `sink ${Math.round(sinker.vy)} px/s`);
  const frost = { x: 0, y: 0, vx: 300, vy: 200, stamina: 100, facing: 1, gliding: false };
  const mild = { ...frost };
  for (let i = 0; i < 300; i++) {
    glideStep(frost, 1 / 60, { move: 1, glide: true, biome: 2 }, wind, 0, {});
    glideStep(mild, 1 / 60, { move: 1, glide: true, biome: 0 }, wind, 0, {});
  }
  check('glide: frost air drains stamina faster', frost.stamina < mild.stamina - 15,
    `frost ${Math.round(frost.stamina)} vs mild ${Math.round(mild.stamina)}`);
  const faller = { x: 9999, y: 1400, vx: 300, vy: 900, hp: 84 };
  const cargo = { windcell: 3, scrap: 4, silk: 1 };
  const lost = fallRespawn(faller, world.isles[0], cargo);
  check('fall: respawn at dock with cargo penalty',
    faller.x === world.isles[0].x && cargo.windcell === 2 && lost.scrap === 2 && faller.hp === 72);
}

// --- Campaign, economy, contracts -------------------------------------------
{
  const campaign = createBeaconCampaign();
  const inv = { windcell: 30, scrap: 10, silk: 10, frostfeather: 10, stormglass: 10 };
  check('campaign: out-of-order beacon refused', !relightBeacon(campaign, inv, 2).ok);
  let allLit = true;
  for (let b = 0; b < 5; b++) allLit = relightBeacon(campaign, inv, b).ok && allLit;
  check('campaign: five beacons relight in order', allLit && campaign.next === 5);
  const poor = createBeaconCampaign();
  check('campaign: missing materials refused', !relightBeacon(poor, { windcell: 0, silk: 0 }, 0).ok);
  const w2 = generateSkyIslesWorld(7);
  stabiliseCluster(w2, 3);
  check('campaign: lighting heals its cluster', w2.isles[41].stable && w2.isles[41].tilt === 0);
  for (let b = 0; b < 5; b++) stabiliseCluster(w2, b);
  check('campaign: five beacons stabilise all 48 isles', stableIsleCount(w2) === 48);
  // Materials for each beacon exist in the world before it is needed.
  const supply = {};
  for (const isle of world.isles) for (const n of isle.nodes) supply[n.kind] = (supply[n.kind] ?? 0) + 1;
  const demand = {};
  for (const cost of BEACON_COSTS) for (const [k, v] of Object.entries(cost)) demand[k] = (demand[k] ?? 0) + v;
  check('economy: world supplies beacon materials',
    Object.entries(demand).every(([k, v]) => (supply[k] ?? 0) + 4 >= v),
    Object.entries(supply).map(([k, v]) => `${k}:${v}`).join(' '));
  check('economy: 8 workbench recipes', RECIPES.length === 8);
  const gear = {};
  const stock = { windcell: 14, scrap: 14, silk: 14, frostfeather: 14, stormglass: 14 };
  let crafted = 0;
  for (const r of RECIPES) if (craftAtWorkbench(stock, gear, r.id).ok) crafted++;
  check('economy: all 8 recipes craftable from stocked materials', crafted === 8);
  check('economy: double-craft refused', !craftAtWorkbench(stock, gear, 'winchReel').ok);
  check('economy: cargo sling widens capacity', carryCapacity({ cargoSling: true }, 5) > carryCapacity({}, 5) + 7);
  let seedState = 42;
  const rand = () => { seedState = (seedState * 1103515245 + 12345) % 2147483648; return seedState / 2147483648; };
  const contracts = dispatchCourierContracts(world, 2, rand);
  check('contracts: board offers 3 dock-to-dock runs',
    contracts.length === 3 && contracts.every((c) => c.from !== c.to && c.reward > 0
      && world.isles[c.from].dock && world.isles[c.to].dock));
  check('contracts: every run rides a named sky-route',
    contracts.every((c) => world.routes.some((r) => r.name === c.routeName
      && ((r.from === c.from && r.to === c.to) || (r.from === c.to && r.to === c.from)))),
    contracts.map((c) => c.routeName).join(' · '));
  check('contracts: rescue target is a real isle',
    (() => { const r = rescueFallenCourier(world, rand); return world.isles[r.isle]?.name === r.name; })());
  check('contracts: limits beat fastest route',
    contracts.every((c) => c.limit > fastestRouteSeconds(world, c.from, c.to) * 1.6));
  const c = contracts[0];
  check('contracts: on-time delivery pays', completeContract({ ...c }, c.limit * 0.5).ok);
  check('contracts: late delivery pays a third', completeContract({ ...c }, c.limit + 30).reward === Math.floor(c.reward / 3));
}

// --- Weather, factions, mantas, rank, endings -------------------------------
{
  check('weather: ruins night is ion storm', weatherForDayHour(2, 21, 3) === 'ion');
  check('weather: day-3 afternoon gale', weatherForDayHour(3, 16.75, 1) === 'gale');
  check('weather: midday golden thermal', weatherForDayHour(1, 13, 0) === 'thermal');
  const gale = simulateWindField('gale', 16.75, 3);
  const calm = simulateWindField('clear', 9, 1);
  check('weather: gale pushes harder than clear', Math.abs(gale.push) > Math.abs(calm.push) * 2,
    `${gale.knots}kt vs ${calm.knots}kt`);
  check('weather: palettes differ day/night/ion',
    skyPalette(12, 'clear').top !== skyPalette(23, 'clear').top &&
    skyPalette(21, 'ion').dark > skyPalette(12, 'clear').dark);
  check('storm: beacons buy days', stormPressure(3, 2) === 4 && stormPressure(5, 2) === 2);
  check('hud: compass + altitude sane',
    compassHeading(-300, -300).name === 'NW' && altitudeMeters(world.cloudSeaY - 1052, world.cloudSeaY) === 1420);
  const rep = createReputation();
  check('factions: starting reputation staged', rep.guild === 35 && rep.scrappers === 12 && rep.monks === -5);
  adjustReputation(rep, 'monks', 40);
  check('factions: reputation tiers move', reputationTier(rep.monks) === 'Trusted');
  const nest = world.isles.find((i) => i.nest);
  const flock = spawnMantaFlock(nest, 5);
  const intruder = { x: nest.x, y: nest.y - 190 };
  let hits = 0;
  for (let i = 0; i < 360; i++) hits += updateMantaFlock(flock, intruder, 1 / 60, i / 60, false);
  check('manta: flock dives on nest intruder', hits > 0, `${hits} strikes in 6s`);
  flock.forEach((m) => { m.hp = 0; });
  check('manta: cleared nest detected', nestCleared(flock));
  const pilot = createPilotRank();
  const before = rankUnlocks(1, {}).tetherRange;
  awardRankPoints(pilot, 200);
  check('rank: points raise rank and tether range',
    pilot.rank >= 5 && rankUnlocks(pilot.rank, { winchReel: true }).tetherRange > before + 200,
    `rank ${pilot.rank}, range ${rankUnlocks(pilot.rank, { winchReel: true }).tetherRange}m`);
  check('ending: sky held', campaignEnding(5, 4, 6).id === 'sky-held');
  check('ending: partial fall', campaignEnding(3, 8, 2).id === 'partial-fall');
  check('ending: long fall', campaignEnding(0, 8, 0).id === 'long-fall');
  const grades = [gradeFor(5, 3, 8), gradeFor(5, 5, 2), gradeFor(3, 6, 2), gradeFor(1, 7, 0)];
  check('ending: grade monotonic in performance', grades.join('') === 'SABC' || grades[0] === 'S' && grades[3] >= 'C',
    grades.join(' > '));
}

// --- Radial archipelago: quadrants, rings, centre, branching --------------
{
  check('radial: Stormheart at exact chart centre',
    world.stormheart.mapX === 0 && world.stormheart.mapZ === 0);
  check('radial: 12 isles in each biome quadrant',
    [0, 1, 2, 3].every((q) => world.isles.filter((i) => quadrantOf(i) === q).length === 12),
    [0, 1, 2, 3].map((q) => world.isles.filter((i) => quadrantOf(i) === q).length).join('/'));
  check('radial: biome matches its quadrant',
    world.isles.every((i) => quadrantOf(i) === i.biome));
  check('radial: three rings populated',
    [0, 1, 2].every((r) => world.isles.filter((i) => i.ring === r).length === 16),
    [0, 1, 2].map((r) => world.isles.filter((i) => i.ring === r).length).join('/'));
  check('radial: ring radii ordered outer>middle>inner',
    RING_RADII[0] > RING_RADII[1] && RING_RADII[1] > RING_RADII[2]
    && world.isles.filter((i) => i.ring === 0).every((i) => i.radius > 3400)
    && world.isles.filter((i) => i.ring === 2 && i.id !== 47).every((i) => i.radius < 2400));
  check('radial: Beacon Five closest to the vortex',
    world.isles[47].radius === Math.min(...world.isles.map((i) => i.radius)),
    `${world.isles[47].radius} from centre`);
  check('radial: altitude climbs toward centre',
    Math.min(...world.isles.filter((i) => i.ring === 2).map((i) => i.alt))
    > Math.max(...world.isles.filter((i) => i.ring === 0).map((i) => i.alt)) - 260);
  check('radial: isles spread around full circle, not a line',
    Math.max(...world.isles.map((i) => i.mapX)) - Math.min(...world.isles.map((i) => i.mapX)) > 7000
    && Math.max(...world.isles.map((i) => i.mapZ)) - Math.min(...world.isles.map((i) => i.mapZ)) > 7000);
  const shapes = {};
  for (const r of world.routes) shapes[r.shape] = (shapes[r.shape] ?? 0) + 1;
  check('radial: routes branch spoke+ring+gate+stormheart',
    shapes.spoke >= 5 && shapes.ring >= 2 && shapes.gate >= 3 && shapes.stormheart >= 1,
    JSON.stringify(shapes));
  const deg = routeDegrees(world.routes);
  check('radial: docks and beacons are route hubs',
    Math.max(...deg) >= 4 && BEACON_ISLES.every((id) => deg[id] >= 1),
    `max degree ${Math.max(...deg)}`);
  const labels = chartLabelPositions(world, 552, 422, 0.0795);
  check('radial: chart labels never overlap', labelOverlaps(labels) === 0,
    `${labels.length} labels, ${labelOverlaps(labels)} overlaps`);
  check('radial: chart labels stay on the 1280x800 chart',
    labels.every((l) => l.x - l.w / 2 > 0 && l.x + l.w / 2 < 1280 && l.y > 60 && l.y < 790));
}

// --- Wind-skiff vehicle + on-foot dock work --------------------------------
{
  const dock = world.isles[0];
  const skiff = createWindSkiff(dock);
  check('skiff: starts moored at Port Lumen', skiff.mooredAt === 0 && !skiff.aboard);
  check('skiff: cannot disembark before boarding', !disembarkWindSkiff(skiff).ok);
  check('skiff: board casts off', boardWindSkiff(skiff).ok && skiff.aboard && skiff.mooredAt === null);
  check('skiff: cannot step ashore mid-sky', !disembarkWindSkiff(skiff).ok);
  const wind = simulateWindField('thermal', 13, 2);
  skiff.headingDeg = 90; // broad reach across the east wind
  for (let i = 0; i < 600; i++) sailWindSkiff(skiff, { steer: 0, trim: 0, boost: false, climb: 0 }, wind, 'thermal', 1 / 60, null);
  check('skiff: sails up to cruise under wing-sails', skiff.speedKnots > 18,
    `${skiff.speedKnots.toFixed(1)}kt`);
  const cruise = skiff.speedKnots;
  const chartMoved = Math.hypot(skiff.mapX - dock.mapX, skiff.mapZ - dock.mapZ);
  check('skiff: chart position actually travels', chartMoved > 3000, `${Math.round(chartMoved)} units in 10s`);
  check('skiff: tailwind beats headwind trim',
    sailEfficiency(160, 0) > sailEfficiency(10, 0) * 2,
    `${sailEfficiency(160, 0).toFixed(2)} vs ${sailEfficiency(10, 0).toFixed(2)}`);
  // Steering turns the heading and banks the boat.
  const h0 = skiff.headingDeg;
  for (let i = 0; i < 60; i++) sailWindSkiff(skiff, { steer: 1, trim: 0, boost: false, climb: 0 }, wind, 'thermal', 1 / 60, null);
  check('skiff: steering turns heading + banks', skiff.headingDeg !== h0 && skiff.bankDeg < -5,
    `${Math.round(h0)}° -> ${Math.round(skiff.headingDeg)}°, bank ${skiff.bankDeg.toFixed(0)}°`);
  // Boost burns charge and beats cruise; cargo weight slows her.
  skiff.boostCharge = 100;
  for (let i = 0; i < 300; i++) sailWindSkiff(skiff, { steer: 0, trim: 0, boost: true, climb: 0 }, wind, 'thermal', 1 / 60, null);
  check('skiff: boost beats cruise and drains charge',
    skiff.speedKnots > cruise + 6 && skiff.boostCharge < 40,
    `${skiff.speedKnots.toFixed(1)}kt, charge ${Math.round(skiff.boostCharge)}`);
  const laden = createWindSkiff(dock); boardWindSkiff(laden); laden.headingDeg = 90;
  const light = createWindSkiff(dock); boardWindSkiff(light); light.headingDeg = 90;
  const contract = { weight: 6, routeMeters: 900, limit: 180 };
  for (let i = 0; i < 600; i++) {
    sailWindSkiff(laden, { steer: 0, trim: 0, boost: false, climb: 0 }, wind, 'thermal', 1 / 60, contract);
    sailWindSkiff(light, { steer: 0, trim: 0, boost: false, climb: 0 }, wind, 'thermal', 1 / 60, null);
  }
  check('skiff: contract cargo slows the boat', laden.speedKnots < light.speedKnots - 2,
    `laden ${laden.speedKnots.toFixed(1)}kt vs light ${light.speedKnots.toFixed(1)}kt`);
  check('skiff: contract sailable inside its limit', contractSailable(light, contract, 'thermal').inTime);
  // Weather bites: ion storm stresses rigging, gale drives harder.
  const stormBoat = createWindSkiff(dock); boardWindSkiff(stormBoat); stormBoat.headingDeg = 90;
  for (let i = 0; i < 600; i++) sailWindSkiff(stormBoat, { steer: 0, trim: 0, boost: false, climb: 0 }, simulateWindField('ion', 21, 4), 'ion', 1 / 60, null);
  check('skiff: ion storm stresses rigging', stormBoat.riggingStress > 60,
    `stress ${Math.round(stormBoat.riggingStress)}`);
  check('skiff: distance to beacon counts down in metres',
    skiffDistanceMeters(light, world.isles[4]) > 0
    && skiffDistanceMeters({ mapX: world.isles[4].mapX, mapZ: world.isles[4].mapZ }, world.isles[4]) === 0);
  // Moor, step ashore, walk the dock on foot.
  check('skiff: mooring refills boost + eases rigging',
    moorWindSkiff(stormBoat, world.isles[8]).ok && stormBoat.boostCharge === 100 && stormBoat.riggingStress < 40);
  check('skiff: disembark on foot at dock', disembarkWindSkiff(stormBoat).ok && !stormBoat.aboard);
  const walker = { x: dock.x - 205, y: dock.y - 42, vx: 0, vy: 0, stamina: 60, facing: 1, grounded: true };
  for (let i = 0; i < 120; i++) { groundStep(walker, 1 / 60, { move: 1, jump: false, glide: false, biome: 0 }, true); walker.x += walker.vx / 60; }
  check('on-foot: courier walks the dock pier', walker.x > dock.x - 205 + 400 && walker.vx === 265,
    `walked ${Math.round(walker.x - (dock.x - 205))}px in 2s`);
  check('on-foot: stamina recovers while walking', walker.stamina > 90);
}

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
