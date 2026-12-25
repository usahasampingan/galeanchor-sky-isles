// HUD: compass, quest tracker, vitals and the radial radar chart.
// Under sail the HUD shrinks to three elements — quest pill, day/wind
// pill, radial radar — so the wind-skiff, the tether and the
// Stormheart own the frame. On foot at a dock the full vitals and
// inventory return. Numbers stay large and high-contrast: the whole
// open world has to read at thumbnail size.

import { formatClock, stormPressure } from '../world/atmosphere_cycle_weather.js';
import { compassHeading, altitudeMeters } from '../world/wind_field_simulation.js';
import { questText, stableIsleCount } from '../quests/beacon_relight_campaign.js';
import { RECIPES, recipeCostText, MATERIALS } from '../crafting/sky_workbench_recipes.js';
import { FACTIONS, reputationTier } from '../factions/sky_guild_reputation.js';
import { BIOMES } from '../world/sky_isles_worldgen.js';
import { nearestSkyRoute, ROUTE_KIND_COLORS, chartPoint } from '../world/sky_atlas_routes.js';

const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.save();
  ctx.fillStyle = `rgba(10,18,38,${alpha})`;
  ctx.strokeStyle = 'rgba(140,220,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function measuredWidth(ctx, str, size, weight = 800) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

function fitQuestLine(ctx, quest, routeName, maxW, size) {
  const words = routeName ? routeName.split(' ') : [];
  const shortRoute = words.length > 2 ? `${words[0]} ${words[words.length - 1]}` : routeName;
  const candidates = routeName
    ? [`◆ ${quest} · via ${routeName}`, `◆ ${quest} · ${routeName}`, `◆ ${quest} · ${shortRoute}`]
    : [`◆ ${quest}`];
  for (const str of candidates) {
    if (measuredWidth(ctx, str, size) <= maxW) return { str, size };
  }
  let str = candidates[candidates.length - 1];
  let fitted = Math.max(18, Math.floor(size * maxW / measuredWidth(ctx, str, size)));
  while (measuredWidth(ctx, str, fitted) > maxW && str.length > 12) {
    str = `${str.slice(0, -2).trimEnd()}…`;
  }
  return { str, size: fitted };
}

// Where the courier sits on the radial chart: the skiff's true chart
// position under sail, the nearest isle's position on foot.
export function playerChartPos(world, s) {
  if (s.skiff && (s.mode === 'skiff' || s.skiff.aboard)) {
    return { mapX: s.skiff.mapX, mapZ: s.skiff.mapZ };
  }
  let best = world.isles[0], bd = 1e12;
  for (const isle of world.isles) {
    const d = Math.abs(isle.x - s.player.x);
    if (d < bd) { bd = d; best = isle; }
  }
  return { mapX: best.mapX, mapZ: best.mapZ };
}

export function drawHudCompassQuestTracker(ctx, W, H, world, s) {
  const p = s.player;
  const sailing = s.mode === 'skiff';
  const dist = s.questDistOverride ?? questDistance(world, s);
  const near = nearestSkyRoute(world, p.x, p.y);
  const shortWeather = { clear: 'CLEAR', thermal: 'THERMAL', gale: 'GALE', ion: 'ION STORM' }[s.weather];

  if (sailing) {
    // ELEMENT 1 — quest + skiff pill, top-left.
    panel(ctx, 16, 14, 512, 100, 0.58);
    const quest = fitQuestLine(ctx, questText(s.campaign, dist), near?.route.name, 512 - 60, 26);
    text(ctx, quest.str, 34, 50, quest.size, '#ffd94d');
    const knots = s.skiff ? Math.round(s.skiff.speedKnots) : 0;
    text(ctx, `⛵ WIND-SKIFF ${knots}kt · HP ${Math.round(p.hp)} · BEACONS ${s.campaign.lit.filter(Boolean).length}/5`,
      34, 84, 23, '#bdf3ff');
    // Boost charge as a slim bar along the pill's bottom edge.
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(34, 94, 476, 8);
    ctx.fillStyle = '#57e6ff'; ctx.fillRect(34, 94, 476 * ((s.skiff?.boostCharge ?? 0) / 100), 8);
    // ELEMENT 2 — day / clock / weather / wind pill, top-right.
    panel(ctx, W - 396, 14, 380, 58, 0.58);
    const sailWeather = { clear: 'CLEAR', thermal: 'THERMAL', gale: 'GALE', ion: 'ION' }[s.weather];
    text(ctx, `DAY ${String(s.day).padStart(2, '0')} · ${formatClock(s.hour)} · ${sailWeather} ${s.wind.knots}kt`,
      W - 206, 53, 26, '#ffe6b0', 'center');
    // ELEMENT 3 — radial radar, bottom-right. Nothing else on screen.
    drawRadialRadar(ctx, W - 104, H - 104, 88, world, s);
    if (s.tether && s.weather === 'ion') {
      panel(ctx, W / 2 - 252, 122, 504, 52, 0.62);
      text(ctx, `⚡ TETHER OVERLOAD ${Math.round(s.tether.overload)}%`, W / 2, 159, 29, '#9be7ff', 'center');
    }
    if (s.message && s.msgT > 0) {
      panel(ctx, W / 2 - 340, H - 86, 680, 56, 0.72);
      text(ctx, s.message, W / 2, H - 48, 26, '#ffffff', 'center');
    }
    return;
  }

  // On foot: vitals, compass, day, quest — compact, top band only.
  panel(ctx, 16, 14, 404, 104);
  text(ctx, 'GALEANCHOR', 34, 48, 26, '#ffd94d');
  text(ctx, `WINDCELL ${s.inv.windcell}`, 402, 48, 26, '#57e6ff', 'right');
  text(ctx, `HP ${Math.round(p.hp)}/100 · STAMINA ${Math.round(p.stamina)}%`, 34, 90, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(34, 100, 368, 8);
  ctx.fillStyle = '#57e6a9'; ctx.fillRect(34, 100, 368 * (p.stamina / 100), 8);
  const heading = s.headingOverride ?? compassHeading(p.vx, p.vy);
  const alt = s.altOverride ?? altitudeMeters(p.y, world.cloudSeaY);
  if (s.benchOpen) {
    // At the workbench the top band clears: vitals + panel only, so
    // the dock, moored skiff and walking courier keep the frame.
    if (s.message && s.msgT > 0) {
      panel(ctx, W / 2 - 340, H - 86, 680, 56, 0.72);
      text(ctx, s.message, W / 2, H - 48, 26, '#ffffff', 'center');
    }
    return;
  }
  panel(ctx, 436, 14, 456, 58);
  text(ctx, `${heading.name} ${heading.deg}° · ALT ${alt.toLocaleString('en-US')}m · WIND ${s.wind.knots}kt`, 664, 54, 27, '#bdf3ff', 'center');
  panel(ctx, 908, 14, 356, 58);
  text(ctx, `DAY ${String(s.day).padStart(2, '0')} · ${formatClock(s.hour)} · ${shortWeather}`, 1086, 54, 26, '#ffe6b0', 'center');
  panel(ctx, 436, 82, 616, 52, 0.55);
  const quest = fitQuestLine(ctx, questText(s.campaign, dist), near?.route.name, 616 - 36, 25);
  text(ctx, quest.str, 744, 108 + quest.size * 0.36, quest.size, '#ffd94d', 'center');
  if (s.tether && s.weather === 'ion') {
    panel(ctx, W / 2 - 300, 146, 600, 54, 0.7);
    text(ctx, `ION STORM · TETHER OVERLOAD ${Math.round(s.tether.overload)}%`, W / 2, 184, 30, '#9be7ff', 'center');
  }
  if (!s.benchOpen) {
    drawRadialRadar(ctx, W - 104, H - 104, 88, world, s);
    panel(ctx, 16, H - 118, 520, 102, 0.55);
    text(ctx, `Scrap ${s.inv.scrap} · Silk ${s.inv.silk} · Frost ${s.inv.frostfeather} · Stormglass ${s.inv.stormglass}`, 34, H - 76, 24, '#e8f4ff');
    text(ctx, `Coins ${s.coins} · Pilot Rank ${s.pilot.rank} · Beacons ${s.campaign.lit.filter(Boolean).length}/5`, 34, H - 38, 24, '#ffe6b0');
  }
  if (s.message && s.msgT > 0) {
    panel(ctx, W / 2 - 340, H - 86, 680, 56, 0.72);
    text(ctx, s.message, W / 2, H - 48, 26, '#ffffff', 'center');
  }
}

export function questDistance(world, s) {
  if (s.campaign.next >= 5) return 0;
  const beaconIsle = world.isles.find((i) => i.beacon === s.campaign.next + 1);
  if (s.mode === 'skiff' && s.skiff) {
    return Math.round(Math.hypot(beaconIsle.mapX - s.skiff.mapX, beaconIsle.mapZ - s.skiff.mapZ) / 4);
  }
  return Math.round(Math.hypot(beaconIsle.x - s.player.x, beaconIsle.y - s.player.y) / 4);
}

// Radial radar: the archipelago as it truly is — four biome quadrants
// and three rings around the Stormheart vortex at the centre. Routes
// arc between isles, lit beacons burn gold, the courier is the red
// arrow (a sail triangle under way).
export function drawRadialRadar(ctx, cx, cy, r, world, s) {
  const scale = (r - 10) / world.chartRadius;
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,38,0.84)';
  ctx.strokeStyle = 'rgba(140,220,255,0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 7, 0, 6.29); ctx.clip();
  // Quadrant tints: SW verdant, NW amber, NE frost, SE storm.
  const quads = [
    { a0: Math.PI / 2, a1: Math.PI, c: 'rgba(87,178,74,0.20)' },
    { a0: Math.PI, a1: Math.PI * 1.5, c: 'rgba(217,154,60,0.20)' },
    { a0: Math.PI * 1.5, a1: Math.PI * 2, c: 'rgba(124,231,255,0.18)' },
    { a0: 0, a1: Math.PI / 2, c: 'rgba(199,146,255,0.22)' },
  ];
  for (const q of quads) {
    ctx.fillStyle = q.c;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, q.a0, q.a1); ctx.closePath(); ctx.fill();
  }
  // Ring guides.
  ctx.strokeStyle = 'rgba(180,220,255,0.35)'; ctx.lineWidth = 1.4;
  for (const ringR of [3900, 2900, 1900]) {
    ctx.beginPath(); ctx.arc(cx, cy, ringR * scale, 0, 6.29); ctx.stroke();
  }
  // Routes under the isle dots.
  ctx.lineWidth = 1.6;
  for (const route of world.routes) {
    const a = world.isles[route.from], b = world.isles[route.to];
    const pa = chartPoint(a, cx, cy, scale), pb = chartPoint(b, cx, cy, scale);
    ctx.strokeStyle = ROUTE_KIND_COLORS[route.kind] + 'a6';
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  for (const isle of world.isles) {
    const p = chartPoint(isle, cx, cy, scale);
    ctx.fillStyle = BIOMES[isle.biome].grass;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, isle.beacon ? 5.5 : 3.6, 2.6, 0, 0, 6.29); ctx.fill();
    if (isle.beacon) {
      ctx.fillStyle = s.campaign.lit[isle.beacon - 1] ? '#ffd94d' : '#ff5c5c';
      ctx.beginPath(); ctx.arc(p.x, p.y - 6, 3.6, 0, 6.29); ctx.fill();
    }
  }
  // Stormheart vortex at the centre: a violet spiral eye.
  ctx.strokeStyle = '#c792ff'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const f = i / 40, a = f * Math.PI * 4.4, rr = 2 + f * 13;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#e3ccff';
  ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, 6.29); ctx.fill();
  // Courier marker.
  const pos = playerChartPos(world, s);
  const px = cx + pos.mapX * scale, py = cy + pos.mapZ * scale;
  ctx.save();
  ctx.translate(px, py);
  const heading = s.mode === 'skiff' && s.skiff ? (s.skiff.headingDeg * Math.PI) / 180 : (s.player.facing >= 0 ? 0 : Math.PI);
  ctx.rotate(heading);
  ctx.fillStyle = '#ff4040';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', cx, cy - r + 17, 15, '#bdf3ff', 'center');
  text(ctx, `48 ISLES · STORM ${stormPressure(s.day, s.campaign.lit.filter(Boolean).length)}D`,
    cx, cy + r - 20, 13.5, '#ffe6b0', 'center');
}

// Back-compat name for older callers.
export function drawRadarMinimap(ctx, W, H, world, s) {
  drawRadialRadar(ctx, W - 104, H - 104, 88, world, s);
}

// Workbench panel: narrow (352px = 27.5% of frame width) with large
// type, so the dock, the moored skiff and the walking courier keep
// the other three quarters of the shot.
export function drawWorkbenchPanel(ctx, W, H, s) {
  const pw = 352, px = W - pw - 16, py = 150;
  panel(ctx, px, py, pw, 602, 0.88);
  text(ctx, 'SKY-WORKBENCH', px + 20, py + 42, 31, '#ffd94d');
  text(ctx, 'press 1–8 to craft · V board skiff', px + 20, py + 72, 19, '#bdf3ff', 'left', 600);
  RECIPES.forEach((r, i) => {
    const y = py + 108 + i * 37;
    const owned = s.gear[r.id];
    // Short material names so name + cost share the narrow panel
    // without ever touching: "3 Thermal Booster · 2 Cell+1 Silk".
    const shortCost = recipeCostText(r)
      .replaceAll('Windcell', 'Cell').replaceAll('Stormglass', 'Storm')
      .replaceAll('Frostfeather', 'Frost');
    text(ctx, `${i + 1} ${r.name}`, px + 20, y, 21, owned ? '#57e6a9' : '#ffffff');
    text(ctx, owned ? 'CRAFTED ✓' : shortCost, px + pw - 20, y, 17.5, owned ? '#57e6a9' : '#ffe6b0', 'right');
  });
  let y = py + 108 + 8 * 37 + 18;
  for (const f of FACTIONS) {
    const score = s.rep[f.id];
    text(ctx, `${f.name} ${score >= 0 ? '+' : ''}${score}`, px + 20, y, 23, f.color);
    text(ctx, reputationTier(score), px + pw - 20, y, 21, '#e8f4ff', 'right');
    y += 35;
  }
  const c = s.contracts[0];
  if (c) {
    text(ctx, `Contract → ${c.toName}`, px + 20, y + 10, 21, '#bdf3ff', 'left', 700);
    text(ctx, `${c.routeName} · ${c.routeMeters}m`, px + 20, y + 40, 20, '#ffe6b0', 'left', 700);
    text(ctx, `${c.reward} coins · ${c.limit}s · sail it!`, px + 20, y + 68, 20, '#bdf3ff', 'left', 700);
  }
}

export function drawWorldMapPanel(ctx, W, H, world, s) {
  panel(ctx, W - 430, 86, 414, 96, 0.84);
  const lit = s.campaign.lit.filter(Boolean).length;
  text(ctx, `BEACONS ${lit}/5 · STABLE ${stableIsleCount(world)}/${world.isles.length}`, W - 223, 128, 25, '#ffd94d', 'center');
  text(ctx, `${world.routes.length} ROUTES · STORM IN ${stormPressure(s.day, lit)} DAYS`, W - 223, 164, 24, '#ffb0b0', 'center');
}

export { MATERIALS, panel, text };
