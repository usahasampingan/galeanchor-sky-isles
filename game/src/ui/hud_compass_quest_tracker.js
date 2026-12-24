// HUD: compass, quest tracker, vitals and the radar minimap. Numbers are
// set large and high-contrast on purpose — the whole open world has to
// read at thumbnail size: health, wind, altitude, day and quest distance.

import { formatClock, WEATHERS, stormPressure } from '../world/atmosphere_cycle_weather.js';
import { compassHeading, altitudeMeters } from '../world/wind_field_simulation.js';
import { questText, stableIsleCount } from '../quests/beacon_relight_campaign.js';
import { RECIPES, recipeCostText, MATERIALS } from '../crafting/sky_workbench_recipes.js';
import { FACTIONS, reputationTier } from '../factions/sky_guild_reputation.js';
import { BIOMES } from '../world/sky_isles_worldgen.js';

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

export function drawHudCompassQuestTracker(ctx, W, H, world, s) {
  const p = s.player;
  // Vitals, top-left.
  panel(ctx, 16, 14, 404, 104);
  text(ctx, 'GALEANCHOR', 34, 48, 26, '#ffd94d');
  text(ctx, `WINDCELL ${s.inv.windcell}`, 402, 48, 26, '#57e6ff', 'right');
  text(ctx, `HP ${Math.round(p.hp)}/100 · STAMINA ${Math.round(p.stamina)}%`, 34, 90, 28);
  // Stamina bar under the numbers.
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(34, 100, 368, 8);
  ctx.fillStyle = '#57e6a9'; ctx.fillRect(34, 100, 368 * (p.stamina / 100), 8);
  // Compass + altitude + wind, top-centre.
  const heading = s.headingOverride ?? compassHeading(p.vx, p.vy);
  const alt = s.altOverride ?? altitudeMeters(p.y, world.cloudSeaY);
  panel(ctx, 436, 14, 456, 58);
  text(ctx, `${heading.name} ${heading.deg}° · ALT ${alt.toLocaleString('en-US')}m · WIND ${s.wind.knots}kt`, 664, 54, 27, '#bdf3ff', 'center');
  // Day / clock / weather, top-right (short weather names fit the panel).
  const shortWeather = { clear: 'CLEAR', thermal: 'THERMAL', gale: 'GALE', ion: 'ION STORM' }[s.weather];
  panel(ctx, 908, 14, 356, 58);
  text(ctx, `DAY ${String(s.day).padStart(2, '0')} · ${formatClock(s.hour)} · ${shortWeather}`, 1086, 54, 26, '#ffe6b0', 'center');
  // Quest tracker under the compass.
  const dist = s.questDistOverride ?? questDistance(world, s);
  panel(ctx, 436, 82, 456, 52, 0.55);
  text(ctx, `◆ ${questText(s.campaign, dist)}`, 664, 118, 27, '#ffd94d', 'center');
  if (s.tether && s.weather === 'ion') {
    panel(ctx, W / 2 - 300, 146, 600, 54, 0.7);
    text(ctx, `ION STORM · TETHER OVERLOAD ${Math.round(s.tether.overload)}%`, W / 2, 184, 30, '#9be7ff', 'center');
  }
  if (!s.benchOpen) drawRadarMinimap(ctx, W, H, world, s);
  // Inventory + coins, bottom-left.
  panel(ctx, 16, H - 118, 520, 102, 0.55);
  text(ctx, `Scrap ${s.inv.scrap} · Silk ${s.inv.silk} · Frost ${s.inv.frostfeather} · Stormglass ${s.inv.stormglass}`, 34, H - 76, 24, '#e8f4ff');
  text(ctx, `Coins ${s.coins} · Pilot Rank ${s.pilot.rank} · Beacons ${s.campaign.lit.filter(Boolean).length}/5`, 34, H - 38, 24, '#ffe6b0');
  if (s.message && s.msgT > 0) {
    panel(ctx, W / 2 - 340, H - 86, 680, 56, 0.72);
    text(ctx, s.message, W / 2, H - 48, 26, '#ffffff', 'center');
  }
}

export function questDistance(world, s) {
  if (s.campaign.next >= 5) return 0;
  const beaconIsle = world.isles.find((i) => i.beacon === s.campaign.next + 1);
  return Math.round(Math.hypot(beaconIsle.x - s.player.x, beaconIsle.y - s.player.y) / 4);
}

export function drawRadarMinimap(ctx, W, H, world, s) {
  const mw = 330, mh = 196, mx = W - mw - 16, my = H - mh - 16;
  panel(ctx, mx, my, mw, mh, 0.84);
  text(ctx, 'SKY CHART', mx + 16, my + 30, 20, '#bdf3ff');
  const sx = (x) => mx + 18 + (x / world.width) * (mw - 36);
  const sy = (y) => my + 52 + ((y + 1500) / 2600) * (mh - 76);
  // Courier route across the beacons.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,217,77,0.9)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  const route = world.isles.filter((i) => i.dock || i.beacon);
  route.forEach((isle, i) => { if (i === 0) ctx.moveTo(sx(isle.x), sy(isle.y)); else ctx.lineTo(sx(isle.x), sy(isle.y)); });
  ctx.stroke();
  ctx.restore();
  for (const isle of world.isles) {
    ctx.fillStyle = BIOMES[isle.biome].grass;
    ctx.beginPath(); ctx.ellipse(sx(isle.x), sy(isle.y), isle.beacon ? 8 : 5.5, 3.6, 0, 0, 6.29); ctx.fill();
    if (isle.beacon) {
      const lit = s.campaign.lit[isle.beacon - 1];
      ctx.fillStyle = lit ? '#ffd94d' : '#ff5c5c';
      ctx.beginPath(); ctx.arc(sx(isle.x), sy(isle.y) - 9, 4.5, 0, 6.29); ctx.fill();
    }
  }
  // Player arrow.
  const px = sx(s.player.x), py = sy(s.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(s.player.facing >= 0 ? 0.5 : -2.6);
  ctx.fillStyle = '#ff4040';
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, `STORM IN ${stormPressure(s.day, s.campaign.lit.filter(Boolean).length)} DAYS`, mx + mw - 16, my + 30, 19, '#ffb0b0', 'right');
}

export function drawWorkbenchPanel(ctx, W, H, s) {
  const pw = 418, px = W - pw - 16, py = 150;
  panel(ctx, px, py, pw, 566, 0.86);
  text(ctx, 'SKY-WORKBENCH', px + 22, py + 40, 30, '#ffd94d');
  text(ctx, 'press 1–8 to craft at a dock', px + 22, py + 68, 19, '#bdf3ff', 'left', 600);
  RECIPES.forEach((r, i) => {
    const y = py + 104 + i * 36;
    const owned = s.gear[r.id];
    text(ctx, `${i + 1} ${r.name}`, px + 22, y, 20, owned ? '#57e6a9' : '#ffffff');
    text(ctx, owned ? 'CRAFTED ✓' : recipeCostText(r), px + pw - 22, y, 18, owned ? '#57e6a9' : '#ffe6b0', 'right');
  });
  let y = py + 104 + 8 * 36 + 16;
  for (const f of FACTIONS) {
    const score = s.rep[f.id];
    text(ctx, `${f.name} ${score >= 0 ? '+' : ''}${score}`, px + 22, y, 23, f.color);
    text(ctx, reputationTier(score), px + pw - 22, y, 21, '#e8f4ff', 'right');
    y += 34;
  }
  const c = s.contracts[0];
  if (c) {
    text(ctx, `Contract: ${c.goods}`, px + 22, y + 8, 21, '#bdf3ff', 'left', 700);
    text(ctx, `→ ${c.toName} · ${c.reward} coins · ${c.limit}s`, px + 22, y + 38, 21, '#ffe6b0', 'left', 700);
  }
}

export function drawWorldMapPanel(ctx, W, H, world, s) {
  panel(ctx, W - 480, 96, 464, 104, 0.84);
  const lit = s.campaign.lit.filter(Boolean).length;
  text(ctx, `BEACONS ${lit}/5 · ISLES STABLE ${stableIsleCount(world)}/24`, W - 248, 140, 26, '#ffd94d', 'center');
  text(ctx, `STORM IN ${stormPressure(s.day, lit)} DAYS · DAY ${String(s.day).padStart(2, '0')}`, W - 248, 180, 25, '#ffb0b0', 'center');
}

export { MATERIALS, panel, text };
