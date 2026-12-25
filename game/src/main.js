// GALEANCHOR — main loop. You are the last sky-courier: tether-swing and
// thermal-glide across 48 floating isles on 18 named sky-routes, relight
// 5 Sky-Beacons in order, run timed contracts between docks, and outfly
// the Stormheart before the whole archipelago falls into the cloud sea.
//
// Controls: A/D or arrows move · W/↑ jump · hold SPACE glide · CLICK or F
// fire/release the wind-tether · SHIFT winch · E relight beacon · C take /
// deliver contract · 1–8 craft at a dock workbench · M sky chart · B bench.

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
  message: 'A/D move · W jump · hold SPACE glide · CLICK/F tether · E relight · M sky chart',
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
    if (s.shot === 'storm') updateMantaFlock(s.mantas, p, dt, t, false);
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
  p.grounded = Boolean(standing) && p.vy >= -40 && !s.tether;
  if (p.grounded) {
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
  // Landing.
  const landed = groundIsleAt(p.x, p.y);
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
    const hero = world.isles[19]; // Windmill Crown, Amber Spires
    hero.w = 660; hero.towerH = 450; hero.houses = 3; hero.trees = 6;
    const anchor = { x: hero.x + hero.w * 0.34, y: hero.y - hero.towerH * 0.72 };
    s.campaign.lit = [true, true, false, false, false]; s.campaign.next = 2;
    stabiliseCluster(world, 0); stabiliseCluster(world, 1);
    s.day = 3; s.hour = 16.75; s.weather = 'gale';
    s.wind = { knots: 28, direction: -1, push: -32, thermalBoost: 1, turbulence: 0.6 };
    s.player = { ...s.player, hp: 84, stamina: 62, vx: 540, vy: 400, facing: 1, gliding: true, grounded: false };
    s.inv = { windcell: 3, scrap: 4, silk: 5, frostfeather: 2, stormglass: 1 };
    s.coins = 126; s.pilot = { rank: 5, points: 170 };
    s.headingOverride = { name: 'NW', deg: 312 };
    s.altOverride = 1420; s.questDistOverride = 420;
    shotBase = { x: anchor.x - 600, y: anchor.y + 168 };
    s.player.x = shotBase.x; s.player.y = shotBase.y;
    s.tether = { ax: anchor.x, ay: anchor.y, length: 624, kind: 'rotor', overload: 0 };
    cam.x = anchor.x - 292; cam.y = anchor.y + 72;
  } else if (name === 'worldmap') {
    s.campaign.lit = [true, true, false, false, false]; s.campaign.next = 2;
    stabiliseCluster(world, 0); stabiliseCluster(world, 1);
    s.day = 5; s.hour = 11; s.weather = 'thermal';
    s.player.x = world.isles[21].x; s.player.y = world.isles[21].y - 90;
    s.mapOpen = true;
    shotBase = { x: s.player.x, y: s.player.y };
  } else if (name === 'dock') {
    const dock = world.isles[0];
    s.day = 2; s.hour = 10.6; s.weather = 'thermal';
    s.wind = simulateWindField('thermal', 10.6, 2);
    s.player = { ...s.player, hp: 96, stamina: 88, vx: 0, vy: 0, facing: 1, grounded: true };
    s.inv = { windcell: 6, scrap: 5, silk: 7, frostfeather: 2, stormglass: 2 };
    s.coins = 148; s.pilot = { rank: 4, points: 128 };
    s.gear = { gliderCloth: true };
    s.benchOpen = true;
    s.questDistOverride = 437;
    shotBase = { x: dock.x - 232, y: dock.y - 42 };
    s.player.x = shotBase.x; s.player.y = shotBase.y;
    cam.x = dock.x - 175; cam.y = dock.y - 150;
  } else if (name === 'storm') {
    const last = world.isles[47];
    s.campaign.lit = [true, true, true, true, true]; s.campaign.next = 5;
    for (let b = 0; b < 5; b++) stabiliseCluster(world, b);
    s.day = 4; s.hour = 21.5; s.weather = 'ion';
    s.wind = { knots: 38, direction: -1, push: -44, thermalBoost: 0.55, turbulence: 1 };
    s.player = { ...s.player, hp: 71, stamina: 44, vx: 460, vy: 300, facing: 1, gliding: true, grounded: false };
    s.inv = { windcell: 2, scrap: 3, silk: 2, frostfeather: 1, stormglass: 3 };
    s.coins = 212; s.pilot = { rank: 8, points: 300 };
    s.gear = { stormLantern: true, winchReel: true };
    const anchor = { x: last.x + last.w * 0.18, y: last.y - last.towerH };
    shotBase = { x: anchor.x - 540, y: anchor.y + 205 };
    s.player.x = shotBase.x; s.player.y = shotBase.y;
    s.tether = { ax: anchor.x, ay: anchor.y, length: 578, kind: 'tower', overload: 87 };
    cam.x = anchor.x - 252; cam.y = anchor.y + 104;
    // Manta flock diving on the courier through the storm.
    s.mantas = spawnMantaFlock(last, 6).map((m, i) => ({
      ...m,
      homeX: shotBase.x - 120, homeY: shotBase.y - 170,
      x: shotBase.x - 390 + i * 128,
      y: shotBase.y - 300 + (i % 3) * 112,
      vx: 190, vy: 60, state: 'dive',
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
window.__gale = { state: s, world, cam, toggleTether, interact };
