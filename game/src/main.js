// GALEANCHOR — main loop. You are the last sky-courier: sail a
// wing-sailed wind-skiff around the radial archipelago of 48 falling
// sky-isles, walk the market docks on foot, tether-swing and
// thermal-glide the gaps, relight 5 Sky-Beacons in order, run timed
// contracts between docks, and outfly the Stormheart vortex at the
// centre of the sky before the whole archipelago falls.
//
// Controls: A/D or arrows walk / steer · W/↑ jump / climb · S descend ·
// hold SPACE glide · CLICK or F fire/release the wind-tether · SHIFT
// winch / skiff boost · V board or moor the wind-skiff · E relight
// beacon · C take / deliver contract · 1–8 craft · M chart · B bench.

import { generateSkyIslesWorld, nearestAnchor, seededRandom } from './world/sky_isles_worldgen.js';
import { simulateWindField, thermalLiftAt } from './world/wind_field_simulation.js';
import { weatherForDayHour, advanceAtmosphere, lightningStrikeChance } from './world/atmosphere_cycle_weather.js';
import { fireWindTether, swingOnWindTether, releaseTetherThrow, tetherOverloadStep, fallRespawn } from './player/wind_tether_swing_physics.js';
import { glideStep, groundStep } from './player/thermal_glide_controller.js';
import { createBeaconCampaign, relightBeacon, stabiliseCluster, campaignEnding } from './quests/beacon_relight_campaign.js';
import { dispatchCourierContracts, completeContract } from './quests/courier_contracts_dispatch.js';
import { craftAtWorkbench, RECIPES } from './crafting/sky_workbench_recipes.js';
import { createReputation, adjustReputation, dockNpcs, npcLine } from './factions/sky_guild_reputation.js';
import { spawnMantaFlock, updateMantaFlock } from './enemies/sky_manta_flocks.js';
import { createPilotRank, awardRankPoints, rankUnlocks } from './progression/pilot_rank_unlocks.js';
import { renderSkyIslesWorld } from './render/sky_isles_renderer.js';
import { createWindSkiff, boardWindSkiff, moorWindSkiff, disembarkWindSkiff, sailWindSkiff, skiffTravelVelocity } from './vehicle/wind_skiff_vehicle.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = 1280, H = 800;
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

const world = generateSkyIslesWorld(seed);
const rand = seededRandom(seed * 7919 + 13);
const startDock = world.isles[0];

const s = {
  player: { x: startDock.x - 120, y: startDock.y - 42, vx: 0, vy: 0, hp: 100, stamina: 100, facing: 1, gliding: false, grounded: true },
  inv: { windcell: 1, scrap: 1, silk: 2, frostfeather: 0, stormglass: 0 },
  gear: {},
  campaign: createBeaconCampaign(),
  rep: createReputation(),
  pilot: createPilotRank(),
  contracts: dispatchCourierContracts(world, 1, rand),
  activeContract: null, contractTimer: 0, contractsDone: 0,
  coins: 40,
  day: 1, hour: 8.2, weather: 'clear',
  wind: simulateWindField('clear', 8.2, 1),
  tether: null,
  // Travel modes: 'foot' walks the docks, 'skiff' sails the radial
  // archipelago. The wind-skiff starts moored at Port Lumen pier.
  mode: 'foot',
  skiff: createWindSkiff(startDock),
  skiffScale: 1,
  vista: null,
  message: 'A/D walk · V board the wind-skiff · F tether · E relight · M sky chart',
  msgT: 9,
  mapOpen: false, benchOpen: false,
  mantas: world.isles.filter((i) => i.nest).flatMap((i) => spawnMantaFlock(i, 5)),
  npcs: world.isles.filter((i) => i.dock).flatMap((isle) =>
    dockNpcs(isle, rand).map((n) => ({ ...n, y: isle.y - 4 }))),
  particles: [],
  lastDock: startDock,
  ending: null,
  shot: shot ?? null,
  headingOverride: null, altOverride: null, questDistOverride: null,
  hurtCooldown: 0,
};
const cam = { x: s.player.x + 160, y: s.player.y - 60 };
const keys = new Set();
let mouse = { x: W / 2, y: H / 2 };
let shotBase = null;

function say(msg, seconds = 4) { s.message = msg; s.msgT = seconds; }

function burst(x, y, color, n = 22) {
  for (let i = 0; i < n; i++) {
    s.particles.push({
      x, y,
      vx: (rand() - 0.5) * 380, vy: (rand() - 0.7) * 380,
      r: 2.5 + rand() * 4, life: 0.9 + rand() * 0.6, color,
    });
  }
}

function nearestBiome() {
  let best = world.isles[0], bd = 1e12;
  for (const isle of world.isles) {
    const d = Math.abs(isle.x - s.player.x);
    if (d < bd) { bd = d; best = isle; }
  }
  return best.biome;
}

function groundIsleAt(px, py) {
  for (const isle of world.isles) {
    if (px > isle.x - isle.w / 2 + 8 && px < isle.x + isle.w / 2 - 8 && Math.abs(py + 42 - isle.y) < 30) return isle;
  }
  return null;
}

function toggleTether() {
  if (s.tether) {
    const thrown = releaseTetherThrow(s.player, s.tether);
    s.tether = null;
    if (thrown.thrown) say(`Thrown at ${thrown.speed} px/s — hold SPACE to glide!`, 2.5);
    return;
  }
  const range = rankUnlocks(s.pilot.rank, s.gear).tetherRange;
  const anchor = nearestAnchor(world, s.player.x, s.player.y, range);
  if (!anchor) { say('No anchor in tether range — glide closer to a tower or cliff', 2.5); return; }
  s.tether = fireWindTether(s.player, anchor, range);
  s.player.grounded = false;
  burst(anchor.x, anchor.y, '#57e6ff', 10);
}

function interact() {
  const p = s.player;
  const beaconIsle = world.isles.find((i) => i.beacon === s.campaign.next + 1);
  if (beaconIsle && Math.hypot(beaconIsle.x + beaconIsle.w * 0.18 - p.x, beaconIsle.y - p.y) < 340) {
    const res = relightBeacon(s.campaign, s.inv, beaconIsle.beacon - 1);
    if (res.ok) {
      const healed = stabiliseCluster(world, beaconIsle.beacon - 1);
      awardRankPoints(s.pilot, 40);
      adjustReputation(s.rep, 'guild', 8);
      burst(beaconIsle.x + beaconIsle.w * 0.18, beaconIsle.y - beaconIsle.towerH, '#ffd94d', 46);
      say(`BEACON #${beaconIsle.beacon} LIT — ${healed} isles stabilised, storm pushed back a day!`, 6);
      if (s.campaign.next >= 5) s.ending = campaignEnding(5, s.day, s.contractsDone);
    } else {
      say(`Beacon #${beaconIsle.beacon} ${res.reason} — gather materials, craft at a dock`, 4);
    }
    return;
  }
  const npc = s.npcs.find((n) => Math.abs(n.x - p.x) < 90 && Math.abs(n.y - p.y) < 90);
  if (npc) say(npcLine(npc, s.weather, s.campaign.next + 1), 4);
}

// Board the wind-skiff at a pier, or moor and step ashore on foot.
// Contracts, crafting and beacon work all happen on foot at docks;
// the long radial crossings happen under sail.
function toggleSkiff() {
  const p = s.player;
  if (s.mode === 'skiff') {
    const dock = world.isles.find((i) => i.dock && Math.abs(i.x - p.x) < i.w / 2 + 240 && Math.abs(i.y - p.y) < 320);
    if (!dock) { say('Sail to a market dock to moor the wind-skiff', 3); return; }
    moorWindSkiff(s.skiff, dock);
    disembarkWindSkiff(s.skiff);
    s.mode = 'foot';
    s.lastDock = dock;
    p.x = dock.x - 205; p.y = dock.y - 42; p.vx = 0; p.vy = 0; p.grounded = true;
    s.tether = null;
    say(`Moored at ${dock.name} — on foot: C contract · B workbench · V sail again`, 4.5);
    return;
  }
  const dock = world.isles.find((i) => i.dock && Math.abs(i.x - p.x) < i.w / 2 + 160);
  if (!dock) { say('The wind-skiff is moored at a dock pier — walk to one', 3); return; }
  boardWindSkiff(s.skiff);
  s.mode = 'skiff';
  s.skiff.mapX = dock.mapX; s.skiff.mapZ = dock.mapZ;
  s.skiff.headingDeg = 0; s.skiff.speedKnots = 14; s.skiff.sailTrim = 0.9;
  p.x = dock.x - 330; p.y = dock.y + 26; p.vx = 220; p.vy = 0;
  p.grounded = false; p.gliding = false; p.facing = 1;
  s.benchOpen = false;
  say('Under sail! A/D steer · W/S climb/dive · SHIFT boost · F tether · V moor', 5);
}

function contractKey() {
  const dock = world.isles.find((i) => i.dock && Math.abs(i.x - s.player.x) < i.w / 2 && s.player.grounded);
  if (!dock) { say('Contracts are taken and delivered at docks', 3); return; }
  if (s.activeContract && s.activeContract.to === dock.id) {
    const res = completeContract(s.activeContract, s.contractTimer);
    s.coins += res.reward + (res.bonus ?? 0);
    s.contractsDone++;
    adjustReputation(s.rep, 'guild', 5);
    awardRankPoints(s.pilot, 14);
    say(res.ok ? `Delivered! +${res.reward + (res.bonus ?? 0)} coins` : `Late delivery, +${res.reward} coins`, 4.5);
    s.activeContract = null;
    s.contracts = dispatchCourierContracts(world, s.day, rand);
    return;
  }
  const offer = s.contracts.find((c) => c.from === dock.id) ?? s.contracts[0];
  s.activeContract = offer;
  s.contractTimer = 0;
  say(`Contract: ${offer.goods} → ${offer.toName} via ${offer.routeName}, ${offer.limit}s, ${offer.reward}c`, 5);
}

function craftKey(index) {
  if (!s.benchOpen) return;
  const res = craftAtWorkbench(s.inv, s.gear, RECIPES[index].id);
  say(res.ok ? `Crafted ${res.recipe.name} — ${res.recipe.effect}` : `${RECIPES[index].name}: ${res.reason}`, 4);
  if (res.ok) burst(s.player.x, s.player.y - 40, '#57e6a9', 18);
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (keys.has(k)) return;
  keys.add(k);
  if (k === 'f') toggleTether();
  if (k === 'v') toggleSkiff();
  if (k === 'e') interact();
  if (k === 'c') contractKey();
  if (k === 'm') s.mapOpen = !s.mapOpen;
  if (k === 'b') s.benchOpen = !s.benchOpen;
  if (k === 'r' && s.ending) s.ending = null;
  if (k >= '1' && k <= '8') craftKey(Number(k) - 1);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
});
canvas.addEventListener('mousedown', () => toggleTether());

function update(dt, t) {
  const p = s.player;
  if (s.msgT > 0) s.msgT -= dt;
  if (s.hurtCooldown > 0) s.hurtCooldown -= dt;
  for (const pt of s.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt * 0.8;
  }
  s.particles = s.particles.filter((pt) => pt.life > 0);
  if (shotBase) {
    // Screenshot staging: composition locked, world still alive (rotors,
    // ribbons, mantas, lanterns all animate around the held pose).
    p.x = shotBase.x + Math.sin(t * 1.4) * 7;
    p.y = shotBase.y + Math.cos(t * 1.9) * 9;
    return;
  }
  advanceAtmosphere(s, dt);
  s.weather = weatherForDayHour(s.day, s.hour, nearestBiome());
  s.wind = simulateWindField(s.weather, s.hour, s.day);
  if (s.activeContract) s.contractTimer += dt;

  const move = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  const input = {
    move,
    jump: keys.has('w') || keys.has('arrowup') || (keys.has(' ') && p.grounded),
    glide: keys.has(' '),
    biome: nearestBiome(),
  };
  const standing = groundIsleAt(p.x, p.y);
  p.grounded = s.mode !== 'skiff' && Boolean(standing) && p.vy >= -40 && !s.tether;
  if (s.mode === 'skiff') {
    // Under sail: steer a chart heading, trim to the wind, boost on
    // windcell charge. Contract cargo weight slows the boat; ion
    // storms shake the rigging and ride the tether with lightning.
    const climb = (keys.has('w') || keys.has('arrowup') ? 1 : 0)
      - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    sailWindSkiff(s.skiff, {
      steer: move, trim: 0, boost: keys.has('shift'), climb,
    }, s.wind, s.weather, dt, s.activeContract);
    const vel = skiffTravelVelocity(s.skiff);
    p.vx = vel.vx; p.facing = vel.facing;
    const lift = thermalLiftAt(world, s.wind, p.x, p.y);
    p.vy = -climb * 185 - lift * 0.22 + Math.sin(t * 1.6) * 16;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.grounded = false; p.gliding = false;
    s.skiff.x = p.x; s.skiff.y = p.y;
    if (s.tether) {
      const overload = tetherOverloadStep(s.tether, s.weather, dt, s.gear.lightningRod);
      if (overload >= 100 && rand() < lightningStrikeChance(s.weather, true, s.gear.lightningRod) + 0.4) {
        p.hp -= 15; s.tether = null;
        burst(p.x, p.y, '#bdf3ff', 30);
        say('Lightning rode your tether! Craft a Lightning Rod at a dock', 4.5);
      }
    }
    if (s.skiff.boosting && rand() < dt * 22) burst(p.x - p.facing * 190, p.y + 40, '#57e6ff', 2);
  } else if (p.grounded) {
    groundStep(p, dt, input, true);
    p.x += p.vx * dt;
    if (!input.jump) { p.y = standing.y - 42; p.vy = 0; }
    if (standing.dock) { s.lastDock = standing; if (!s.benchOpen && Math.abs(p.x - standing.x) < 200) s.benchOpen = true; }
    else if (s.benchOpen && !standing.dock) s.benchOpen = false;
  } else if (s.tether) {
    groundStep(p, dt, input, false);
    swingOnWindTether(p, s.tether, dt, s.wind.push, keys.has('shift'));
    const overload = tetherOverloadStep(s.tether, s.weather, dt, s.gear.lightningRod);
    if (overload >= 100 && rand() < lightningStrikeChance(s.weather, true, s.gear.lightningRod) + 0.4) {
      p.hp -= 15; s.tether = null;
      burst(p.x, p.y, '#bdf3ff', 30);
      say('Lightning rode your tether! Craft a Lightning Rod at a dock', 4.5);
    }
  } else {
    groundStep(p, dt, input, false);
    const lift = thermalLiftAt(world, s.wind, p.x, p.y);
    glideStep(p, dt, input, s.wind, lift, s.gear);
    if (lift > 150 && p.gliding && rand() < dt * 6) burst(p.x, p.y + 30, '#ffffff', 2);
  }
  // Landing (never under sail — the skiff moors, it does not land).
  const landed = s.mode === 'skiff' ? null : groundIsleAt(p.x, p.y);
  if (landed && p.vy > 0 && p.y + 42 >= landed.y - 26) {
    if (p.vy > 780 && !s.gear.anchorBoots) { p.hp -= 8; say('Hard landing — Anchor Boots would help', 3); }
    p.y = landed.y - 42; p.vy = 0; p.grounded = true;
    if (s.tether) s.tether = null;
  }
  // Resource pickup.
  for (const isle of world.isles) {
    for (const node of isle.nodes) {
      if (!node.taken && Math.hypot(node.x - p.x, isle.y - 56 - p.y) < 74) {
        node.taken = true;
        s.inv[node.kind] = (s.inv[node.kind] ?? 0) + 1;
        burst(node.x, isle.y - 56, '#ffd94d', 12);
        say(`+1 ${node.kind} (${s.inv[node.kind]} carried)`, 2.2);
      }
    }
  }
  // Mantas.
  const hits = updateMantaFlock(s.mantas, p, dt, t, s.gear.stormLantern);
  if (hits > 0 && s.hurtCooldown <= 0) {
    p.hp -= 8; s.hurtCooldown = 1.1;
    p.vx += (p.x > cam.x ? 1 : -1) * 240; p.vy = -260;
    say('Sky-Manta strike! A Storm Lantern scatters them', 3.5);
  }
  // The cloud sea.
  if (p.y > world.cloudSeaY + 60) {
    const lost = fallRespawn(p, s.lastDock, s.inv);
    s.tether = null;
    if (s.mode === 'skiff') { moorWindSkiff(s.skiff, s.lastDock); disembarkWindSkiff(s.skiff); s.mode = 'foot'; }
    const lostText = Object.entries(lost).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(', ');
    say(`Fell into the cloud sea — woke at ${s.lastDock.name}${lostText ? `, lost ${lostText}` : ''}`, 5);
    cam.x = p.x + 160; cam.y = p.y - 60;
  }
  if (p.hp <= 0) {
    p.hp = 55;
    fallRespawn(p, s.lastDock, s.inv);
    say(`Patched up at ${s.lastDock.name} — the sky still needs you`, 5);
  }
  if (!s.ending && s.day > 5 + s.campaign.lit.filter(Boolean).length) {
    s.ending = campaignEnding(s.campaign.lit.filter(Boolean).length, s.day, s.contractsDone);
  }
  // Camera leads the courier toward travel.
  const lookX = p.x + p.vx * 0.32 + p.facing * 90;
  const lookY = p.y + p.vy * 0.14 - 40;
  cam.x += (lookX - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (lookY - cam.y) * Math.min(1, dt * 3.2);
}

// ---- Screenshot staging (?shot=cover|worldmap|dock|storm&seed=7) --------
function stageShot(name) {
  s.msgT = 0;
  if (name === 'cover') {
    // COVER VISTA: wind-skiff hero left under full wing-sail, courier
    // at the helm, tether flying to the lit Beacon #2 tower right,
    // Stormheart vortex + falling isle centre, radial isles in depth.
    const hero = world.isles[16]; // Beacon Two — Amber
    hero.w = 600; hero.towerH = 430; hero.houses = 3; hero.trees = 6;
    const anchor = { x: hero.x + hero.w * 0.34, y: hero.y - hero.towerH * 0.72 };
    s.campaign.lit = [true, true, false, false, false]; s.campaign.next = 2;
    stabiliseCluster(world, 0); stabiliseCluster(world, 1);
    s.day = 3; s.hour = 16.75; s.weather = 'gale';
    s.wind = { knots: 28, direction: -1, push: -32, thermalBoost: 1, turbulence: 0.6 };
    s.mode = 'skiff'; s.vista = 'cover'; s.skiffScale = 1;
    s.skiff = {
      ...createWindSkiff(hero), aboard: true, mooredAt: null,
      mapX: hero.mapX + 420, mapZ: hero.mapZ + 260,
      headingDeg: 38, speedKnots: 31, sailTrim: 0.95, boostCharge: 72, bankDeg: -6,
    };
    s.player = { ...s.player, hp: 84, stamina: 62, vx: 480, vy: 0, facing: 1, gliding: false, grounded: false };
    s.inv = { windcell: 3, scrap: 4, silk: 5, frostfeather: 2, stormglass: 1 };
    s.coins = 126; s.pilot = { rank: 5, points: 170 };
    s.questDistOverride = 420;
    cam.x = hero.x - 116; cam.y = hero.y - 210;
    shotBase = { x: cam.x - 290, y: cam.y + 105 };
    s.player.x = shotBase.x; s.player.y = shotBase.y;
    s.skiff.x = shotBase.x; s.skiff.y = shotBase.y;
    s.tether = { ax: anchor.x, ay: anchor.y, length: 643, kind: 'rotor', overload: 0 };
  } else if (name === 'worldmap') {
    s.campaign.lit = [true, true, false, false, false]; s.campaign.next = 2;
    stabiliseCluster(world, 0); stabiliseCluster(world, 1);
    s.day = 5; s.hour = 11; s.weather = 'thermal';
    s.mode = 'skiff';
    const at = world.isles[20]; // Brasswing Dock, inner Amber ring
    s.skiff = {
      ...createWindSkiff(at), aboard: true, mooredAt: null,
      mapX: at.mapX + 520, mapZ: at.mapZ - 240,
      headingDeg: 318, speedKnots: 29, sailTrim: 0.9, boostCharge: 84,
    };
    s.player.x = at.x; s.player.y = at.y - 90;
    s.mapOpen = true;
    shotBase = { x: s.player.x, y: s.player.y };
  } else if (name === 'dock') {
    // ON-FOOT DOCK: courier walking the pier with a parcel, wind-skiff
    // moored alongside with wings folded, market + workbench right.
    const dock = world.isles[0];
    s.day = 2; s.hour = 10.6; s.weather = 'thermal';
    s.wind = simulateWindField('thermal', 10.6, 2);
    s.mode = 'foot'; s.vista = null;
    s.skiff = createWindSkiff(dock);
    s.player = { ...s.player, hp: 96, stamina: 88, vx: 195, vy: 0, facing: 1, grounded: true, gliding: false };
    s.inv = { windcell: 6, scrap: 5, silk: 7, frostfeather: 2, stormglass: 2 };
    s.coins = 148; s.pilot = { rank: 4, points: 128 };
    s.gear = { gliderCloth: true };
    s.benchOpen = true;
    s.questDistOverride = 437;
    shotBase = { x: dock.x - 205, y: dock.y - 42 };
    s.player.x = shotBase.x; s.player.y = shotBase.y;
    cam.x = dock.x - 150; cam.y = dock.y - 170;
  } else if (name === 'storm') {
    // STORMHEART CANYON: a new composition, not a cover repeat — ruin
    // cliffs frame the vortex, mantas dive huge through lightning,
    // the skiff sails centre-frame toward dark Beacon #5, tether
    // crackling with overload.
    const last = world.isles[47];
    last.w = 560; last.towerH = 400;
    s.campaign.lit = [true, true, true, true, false]; s.campaign.next = 4;
    for (let b = 0; b < 4; b++) stabiliseCluster(world, b);
    s.day = 4; s.hour = 21.5; s.weather = 'ion';
    s.wind = { knots: 38, direction: -1, push: -44, thermalBoost: 0.55, turbulence: 1 };
    s.mode = 'skiff'; s.vista = 'canyon'; s.skiffScale = 0.94;
    s.skiff = {
      ...createWindSkiff(last), aboard: true, mooredAt: null,
      mapX: last.mapX - 380, mapZ: last.mapZ - 300,
      headingDeg: 24, speedKnots: 26, sailTrim: 0.82, boostCharge: 38, riggingStress: 64, bankDeg: 8,
    };
    s.player = { ...s.player, hp: 71, stamina: 44, vx: 400, vy: 0, facing: 1, gliding: false, grounded: false };
    s.inv = { windcell: 2, scrap: 3, silk: 2, frostfeather: 1, stormglass: 3 };
    s.coins = 212; s.pilot = { rank: 8, points: 300 };
    s.gear = { stormLantern: true, winchReel: true };
    s.questDistOverride = 180;
    const anchor = { x: last.x + last.w * 0.18, y: last.y - last.towerH };
    cam.x = last.x - 210; cam.y = last.y - 260;
    shotBase = { x: cam.x, y: cam.y + 185 };
    s.player.x = shotBase.x; s.player.y = shotBase.y;
    s.skiff.x = shotBase.x; s.skiff.y = shotBase.y;
    s.tether = { ax: anchor.x, ay: anchor.y, length: 430, kind: 'tower', overload: 87 };
    // Manta flock diving across the canyon, silhouetted on the vortex.
    s.mantas = spawnMantaFlock(last, 6).map((m, i) => ({
      ...m,
      homeX: shotBase.x, homeY: shotBase.y - 260,
      x: shotBase.x - 380 + i * 145,
      y: shotBase.y - 470 + (i % 3) * 105,
      vx: 210, vy: 70, state: 'dive',
    }));
  }
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  renderSkyIslesWorld(ctx, W, H, world, s, cam, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtest / screenshot harness hooks.
window.__gale = { state: s, world, cam, toggleTether, toggleSkiff, interact };
