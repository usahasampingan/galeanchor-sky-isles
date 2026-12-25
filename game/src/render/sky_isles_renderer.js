// Sky-isles renderer: a 2.5D perspective vista over a sea of clouds —
// the radial archipelago curving around the Stormheart vortex, far
// isles in depth layers, a falling tilted isle shedding debris, lit
// beacon pillars, and the wing-sailed wind-skiff in the foreground
// with the red-cloaked courier at the helm, tether flying. On foot
// the courier walks the market docks beside the moored skiff. The
// sky chart is top-down radial: four quadrants, three rings, one
// vortex. Everything is procedural canvas; the skiff, tether and
// storm stay readable at thumbnail size.

import { BIOMES, seededRandom } from '../world/sky_isles_worldgen.js';
import { skyPalette } from '../world/atmosphere_cycle_weather.js';
import { windRibbonPoints } from '../world/wind_field_simulation.js';
import { cloakPose } from '../player/thermal_glide_controller.js';
import { drawHudCompassQuestTracker, drawWorkbenchPanel, drawWorldMapPanel, panel, text } from '../ui/hud_compass_quest_tracker.js';
import { ROUTE_KIND_COLORS, chartPoint, chartLabelPositions } from '../world/sky_atlas_routes.js';

export function renderSkyIslesWorld(ctx, W, H, world, s, cam, t) {
  if (s.mapOpen) { drawWorldMap(ctx, W, H, world, s, t); return; }
  const pal = skyPalette(s.hour, s.weather);
  drawSky(ctx, W, H, pal, s, cam, t);
  drawStormheartPillar(ctx, W, H, world, s, cam, t, pal);
  drawFarIsles(ctx, W, H, world, cam, pal);
  drawSkyRouteBuoys(ctx, W, H, world, cam, t);
  drawCloudLayer(ctx, W, H, cam, 0.42, H * 0.62, pal.cloud, 0.5, t);
  // Thermals as rising white ribbons between isles.
  for (const th of world.thermals) {
    const sx = th.x - cam.x + W / 2;
    if (sx < -260 || sx > W + 260) continue;
    drawThermalColumn(ctx, sx, th.y - cam.y + H / 2, th, t);
  }
  for (const isle of world.isles) {
    const sx = isle.x - cam.x + W / 2, sy = isle.y - cam.y + H / 2;
    if (sx < -620 || sx > W + 620 || sy < -700 || sy > H + 500) continue;
    drawFloatingIsle(ctx, isle, sx, sy, s, t, pal);
  }
  drawNpcs(ctx, world, s, cam, t);
  drawResourceNodes(ctx, world, cam, t);
  drawMantaFlocks(ctx, s, cam, t);
  if (s.tether) drawWindTether(ctx, s, cam, t);
  if (s.mode === 'skiff') {
    // The hero of the frame: wing-sailed wind-skiff, courier at helm.
    const sx = s.player.x - cam.x + W / 2, sy = s.player.y - cam.y + H / 2;
    drawWindSkiff(ctx, sx, sy, s.skiffScale ?? 1, s, t, { courier: true });
  } else {
    drawCourier(ctx, s.player.x - cam.x + W / 2, s.player.y - cam.y + H / 2, s, t);
  }
  drawWindRibbons(ctx, W, H, s, cam, t);
  drawParticles(ctx, s, cam);
  drawCloudSea(ctx, W, H, cam, pal, t);
  if (s.vista === 'canyon') drawStormCanyonFrame(ctx, W, H, t, pal);
  else drawForegroundCliffs(ctx, W, H, cam, pal);
  if (s.vista === 'cover') {
    // Stormheart label drawn late, over the falling isle, beside the
    // vortex crown — never buried behind tower or isle silhouettes.
    panel(ctx, W * 0.635 - 316, 96, 208, 44, 0.62);
    text(ctx, '⚡ STORMHEART', W * 0.635 - 212, 128, 25, '#e3ccff', 'center');
  }
  if (s.weather === 'ion' || s.weather === 'gale') drawStormRain(ctx, W, H, t, s.weather);
  if (s.benchOpen) drawWorkbenchPanel(ctx, W, H, s);
  drawHudCompassQuestTracker(ctx, W, H, world, s);
  if (s.ending) drawEndingBanner(ctx, W, H, s);
}

function drawSky(ctx, W, H, pal, s, cam, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal.top); g.addColorStop(0.55, pal.mid); g.addColorStop(1, pal.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun or moon riding the day cycle.
  const sunA = ((s.hour - 6) / 12) * Math.PI;
  const sunX = W * 0.5 + Math.cos(sunA) * W * 0.42 - (cam.x * 0.01 % 60);
  const sunY = H * 0.72 - Math.sin(Math.max(0, Math.min(Math.PI, sunA))) * H * 0.58;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, pal.sun); glow.addColorStop(0.25, pal.sun + '66'); glow.addColorStop(1, pal.sun + '00');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, s.hour > 19.5 || s.hour < 5.5 ? 30 : 44, 0, 6.29); ctx.fill();
  if (pal.dark > 0.4) {
    const rand = seededRandom(99);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const x = (rand() * W * 1.4 - cam.x * 0.05) % W;
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.fillRect((x + W) % W, rand() * H * 0.62, 2.4, 2.4);
    }
    ctx.globalAlpha = 1;
  }
  // Distant birds.
  ctx.strokeStyle = 'rgba(20,30,60,0.65)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 263 + t * 26 - cam.x * 0.12) % (W + 160)) - 80;
    const by = 120 + (i % 4) * 54 + Math.sin(t * 2 + i) * 8;
    const flap = Math.sin(t * 7 + i * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx, by - 6, bx + 2, by);
    ctx.quadraticCurveTo(bx + 8, by - 6, bx + 15, by + flap);
    ctx.stroke();
  }
}

function drawStormheartPillar(ctx, W, H, world, s, cam, t, pal) {
  // The villain of the sky, at vista scale: a rotating vortex column
  // that fills the horizon, wider at the cloud sea, crowned by a
  // spiral storm disc. Under sail toward it (cover) and inside its
  // canyon (storm shot) it dominates the frame; from the outer rings
  // it looms smaller but never disappears — the centre of the world.
  let px, topY, wHalf;
  if (s.vista === 'canyon') { px = W * 0.5; topY = -30; wHalf = 238; }
  else if (s.vista === 'cover') { px = W * 0.635; topY = 26; wHalf = 196; }
  else {
    px = Math.min(W * 0.88, Math.max(W * 0.68, W * 0.88 - (world.stormheart.x - cam.x) * 0.004));
    topY = H * (0.3 - s.day * 0.028);
    wHalf = 58 + s.day * 9;
  }
  const baseY = H * 1.0;
  drawStormheartVortex(ctx, px, topY, baseY, wHalf, t, s.weather === 'ion');
  // A tilted isle is already falling into the vortex, shedding rock
  // debris in a spiral — the stakes, visible without a word of text.
  if (s.vista === 'cover') drawFallingIsleDebris(ctx, W * 0.47, 196, 0.62, t);
  if (s.vista === 'canyon') drawFallingIsleDebris(ctx, W * 0.76, 150, 0.5, t);
  if (!s.benchOpen && !s.vista) {
    const labelY = Math.max(topY + 34, 128);
    panel(ctx, px - 104, labelY - 32, 208, 44, 0.45);
    text(ctx, '⚡ STORMHEART', px, labelY, 25, '#e3ccff', 'center');
  }
}

// The vortex itself: layered translucent funnel, rotating spiral
// bands, a glowing core, orbiting rock shards and crackling arcs.
function drawStormheartVortex(ctx, px, topY, baseY, wHalf, t, ion) {
  ctx.save();
  // Crown disc: the storm seen from below-side, spiralling inward.
  const crownY = topY + 46;
  for (let i = 4; i >= 1; i--) {
    ctx.fillStyle = `rgba(${ion ? '52,40,104' : '66,58,112'},${0.34 + (4 - i) * 0.13})`;
    ctx.beginPath();
    ctx.ellipse(px, crownY, wHalf * (0.62 + i * 0.26), 26 + i * 11, 0, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(199,146,255,0.65)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const f = i / 60, a = f * Math.PI * 5.2 + t * 0.9;
    const rx = wHalf * 1.5 * (1 - f * 0.86), ry = rx * 0.21;
    const x = px + Math.cos(a) * rx, y = crownY + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Funnel body, three nested layers for depth.
  for (const [scale, alpha] of [[1, 0.5], [0.74, 0.62], [0.48, 0.78]]) {
    const g = ctx.createLinearGradient(px - wHalf * scale, 0, px + wHalf * scale, 0);
    g.addColorStop(0, 'rgba(58,52,96,0)');
    g.addColorStop(0.5, ion ? `rgba(74,52,138,${alpha + 0.14})` : `rgba(66,58,112,${alpha})`);
    g.addColorStop(1, 'rgba(58,52,96,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(px - wHalf * 0.42 * scale, crownY);
    for (let i = 0; i <= 12; i++) {
      const yy = crownY + (baseY - crownY) * (i / 12);
      ctx.lineTo(px - wHalf * scale * (0.42 + i * 0.062) + Math.sin(t * 1.7 + i * 1.35) * 17, yy);
    }
    for (let i = 12; i >= 0; i--) {
      const yy = crownY + (baseY - crownY) * (i / 12);
      ctx.lineTo(px + wHalf * scale * (0.42 + i * 0.062) + Math.cos(t * 1.5 + i * 1.2) * 17, yy);
    }
    ctx.closePath(); ctx.fill();
  }
  // Rotating spiral bands wrapping the funnel.
  for (let i = 0; i < 7; i++) {
    const f = i / 7;
    const yy = crownY + 54 + f * (baseY - crownY - 90);
    const rx = wHalf * (0.5 + f * 0.62);
    ctx.strokeStyle = `rgba(199,146,255,${0.62 - f * 0.3})`;
    ctx.lineWidth = 7 - f * 2.5;
    const phase = (t * 1.9 + i * 1.9) % (Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(px + Math.sin(t * 2 + i * 2) * 13, yy, rx, 21 + f * 13, 0, phase, phase + Math.PI * 1.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,230,255,0.4)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, yy + 12, rx * 0.94, 18 + f * 11, 0, phase + 2.6, phase + 4.4);
    ctx.stroke();
  }
  // Glowing core line.
  const core = ctx.createLinearGradient(0, crownY, 0, baseY);
  core.addColorStop(0, 'rgba(227,204,255,0.9)');
  core.addColorStop(1, 'rgba(150,110,255,0.12)');
  ctx.strokeStyle = core; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.shadowColor = '#c792ff'; ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.moveTo(px, crownY + 6);
  for (let i = 1; i <= 8; i++) {
    ctx.lineTo(px + Math.sin(t * 3 + i * 1.8) * 20, crownY + (baseY - crownY) * (i / 8));
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Rock shards orbiting the funnel, dragged around the centre.
  const rand = seededRandom(31337);
  for (let i = 0; i < 26; i++) {
    const f = rand();
    const a = t * (0.7 + f * 0.9) + rand() * 6.28;
    const rx = wHalf * (0.62 + f * 0.95);
    const x = px + Math.cos(a) * rx;
    const y = crownY + 60 + f * (baseY - crownY - 140) + Math.sin(a) * 24;
    const r = 4 + rand() * 11 * (0.6 + f);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + t);
    ctx.fillStyle = i % 3 ? 'rgba(70,61,94,0.92)' : 'rgba(106,95,143,0.95)';
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r, -r * 0.2); ctx.lineTo(r * 0.4, r * 0.8); ctx.lineTo(-r * 0.5, r * 0.6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (Math.sin(t * 9) > 0.35) {
    drawLightningBolt(ctx, px + Math.sin(t * 31) * 44, crownY + 40, px - 36, baseY - 170, '#cfe9ff', 4);
  }
  if (ion && Math.sin(t * 13 + 2) > 0.5) {
    drawLightningBolt(ctx, px - wHalf * 0.7, crownY + 120, px + 30, baseY - 260, '#bdf3ff', 3.4);
  }
  ctx.restore();
}

// A small isle tipping over and breaking apart as the vortex takes
// it: tilted crown, snapped tower, debris trail spiralling down.
function drawFallingIsleDebris(ctx, x, y, scale, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 0.8) * 7);
  ctx.rotate(-0.34 + Math.sin(t * 0.6) * 0.03);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#463d5e';
  ctx.beginPath();
  ctx.moveTo(-150, 0);
  ctx.quadraticCurveTo(-110, 78, -24, 128);
  ctx.quadraticCurveTo(6, 142, 34, 112);
  ctx.quadraticCurveTo(112, 62, 150, 0);
  ctx.quadraticCurveTo(0, -34, -150, 0);
  ctx.fill();
  ctx.fillStyle = '#6a5f8f';
  ctx.beginPath(); ctx.ellipse(0, -6, 150, 27, 0, 0, 6.29); ctx.fill();
  // Snapped tower leaning with the fall.
  ctx.save(); ctx.translate(38, -14); ctx.rotate(0.3);
  ctx.fillStyle = '#c9bfa8';
  ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-15, -128); ctx.lineTo(15, -128); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff8a5c';
  ctx.shadowColor = '#ff8a5c'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(0, -140, 13, 0, 6.29); ctx.fill();
  ctx.restore();
  // Dead trees and a broken arch.
  ctx.strokeStyle = '#2c2642'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const tx of [-96, -58, 96]) {
    ctx.beginPath(); ctx.moveTo(tx, -16); ctx.lineTo(tx - 12, -72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - 8, -52); ctx.lineTo(tx - 34, -84); ctx.stroke();
  }
  ctx.restore();
  // Debris trail: rocks and planks spiralling down toward the vortex.
  const rand = seededRandom(777);
  for (let i = 0; i < 20; i++) {
    const f = i / 20;
    const dx = x + 40 + f * 230 + Math.sin(t * 2 + i * 2.1) * 26;
    const dy = y + 44 + f * 250 + Math.cos(t * 1.7 + i) * 16;
    const r = (1 - f * 0.55) * (5 + rand() * 10);
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(t * (1 + f) + i);
    ctx.fillStyle = i % 4 ? 'rgba(70,61,94,0.9)' : 'rgba(138,106,68,0.92)';
    ctx.fillRect(-r, -r * 0.55, r * 2, r * 1.1);
    ctx.restore();
  }
}

export function drawLightningBolt(ctx, x1, y1, x2, y2, color, width) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.shadowColor = '#7ce7ff'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  const seg = 7;
  for (let i = 1; i < seg; i++) {
    const f = i / seg;
    ctx.lineTo(x1 + (x2 - x1) * f + Math.sin(i * 12.9898) * 26 * (1 - f), y1 + (y2 - y1) * f);
  }
  ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

function drawFarIsles(ctx, W, H, world, cam, pal) {
  // Distant floating isles in three haze layers: the archipelago must
  // feel like 48 isles deep, not a stage flat. Flat grassy crown, rock
  // underside tapering to a point with strata bands, tiny trees or a
  // mini tower on top — never bowl silhouettes.
  ctx.save();
  for (let layer = 0; layer < 3; layer++) {
    const par = [0.09, 0.17, 0.27][layer];
    const rand = seededRandom(400 + layer * 77);
    const a = [0.22, 0.36, 0.5][layer]; // haze: far layer paler
    const count = [12, 10, 9][layer];
    for (let i = 0; i < count; i++) {
      const span = W + 560;
      let x = (rand() * span * 2 - cam.x * par) % span; if (x < -300) x += span;
      const y = 130 + rand() * H * 0.46 - cam.y * par * 0.35;
      const w = [62, 88, 115][layer] + rand() * [72, 96, 125][layer];
      const d = w * (0.34 + rand() * 0.14); // underside depth
      const tipX = x + (rand() - 0.5) * w * 0.16;
      // Rock underside: near-vertical shoulders curving to a root point.
      ctx.fillStyle = `rgba(86,102,140,${a})`;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x - w * 0.44, y + d * 0.52, tipX - w * 0.05, y + d * 0.9);
      ctx.quadraticCurveTo(tipX, y + d * 1.06, tipX + w * 0.06, y + d * 0.88);
      ctx.quadraticCurveTo(x + w * 0.44, y + d * 0.5, x + w / 2, y);
      ctx.closePath(); ctx.fill();
      // Strata bands narrowing toward the tip.
      ctx.strokeStyle = `rgba(52,66,98,${a * 0.85})`;
      ctx.lineWidth = 3;
      for (let bIdx = 1; bIdx <= 2; bIdx++) {
        const f = bIdx / 3, half = w * 0.5 * (1 - f * 0.72);
        ctx.beginPath();
        ctx.moveTo(x - half, y + d * f * 0.82);
        ctx.quadraticCurveTo(x, y + d * f * 0.82 + d * 0.14, x + half, y + d * f * 0.82);
        ctx.stroke();
      }
      // Flat grassy crown (muted by haze) with a lit top edge.
      ctx.fillStyle = `rgba(96,148,110,${a + 0.1})`;
      ctx.beginPath(); ctx.ellipse(x, y - 2, w / 2, Math.max(7, w * 0.075), 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = `rgba(190,220,180,${a * 0.7})`;
      ctx.beginPath(); ctx.ellipse(x - w * 0.1, y - w * 0.045, w * 0.3, Math.max(4, w * 0.04), 0, 0, 6.29); ctx.fill();
      // Tiny trees, and sometimes a mini tower, so scale reads instantly.
      const trees = 1 + Math.floor(rand() * 3);
      for (let tr = 0; tr < trees; tr++) {
        const tx = x - w * 0.34 + rand() * w * 0.68;
        const th = 15 + rand() * 17;
        ctx.fillStyle = `rgba(70,54,38,${a + 0.15})`;
        ctx.fillRect(tx - 1.6, y - th * 0.45, 3.2, th * 0.45);
        ctx.fillStyle = `rgba(52,110,66,${a + 0.18})`;
        ctx.beginPath(); ctx.arc(tx, y - th * 0.72, th * 0.34, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(tx + th * 0.22, y - th * 0.52, th * 0.24, 0, 6.29); ctx.fill();
      }
      if (rand() > 0.62) {
        const tx = x + (rand() - 0.5) * w * 0.4, th = 30 + rand() * 26;
        ctx.fillStyle = `rgba(150,142,128,${a + 0.2})`;
        ctx.beginPath();
        ctx.moveTo(tx - 7, y - 2); ctx.lineTo(tx - 4.5, y - th); ctx.lineTo(tx + 4.5, y - th); ctx.lineTo(tx + 7, y - 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = `rgba(150,74,54,${a + 0.2})`;
        ctx.beginPath(); ctx.moveTo(tx - 9, y - th); ctx.lineTo(tx, y - th - 12); ctx.lineTo(tx + 9, y - th); ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawSkyRouteBuoys(ctx, W, H, world, cam, t) {
  // The 18 charted routes are marked in the sky itself: a faint dashed
  // lane between tower tops with floating lantern buoys, so a courier
  // can follow the atlas without opening the chart.
  ctx.save();
  for (const route of world.routes) {
    const a = world.isles[route.from], b = world.isles[route.to];
    const ax = a.x - cam.x + W / 2, ay = a.y - a.towerH * 0.6 - cam.y + H / 2;
    const bx = b.x - cam.x + W / 2, by = b.y - b.towerH * 0.6 - cam.y + H / 2;
    if (Math.max(ax, bx) < -80 || Math.min(ax, bx) > W + 80) continue;
    if (Math.max(ay, by) < -160 || Math.min(ay, by) > H + 80) continue;
    const color = ROUTE_KIND_COLORS[route.kind];
    ctx.strokeStyle = color + '59';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 70, bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    // Lantern buoys strung along the lane, bobbing on the wind.
    const span = Math.hypot(bx - ax, by - ay);
    const buoys = Math.max(1, Math.floor(span / 430));
    for (let i = 1; i <= buoys; i++) {
      const f = i / (buoys + 1);
      const qx = (1 - f) * (1 - f) * ax + 2 * (1 - f) * f * ((ax + bx) / 2) + f * f * bx;
      const qy = (1 - f) * (1 - f) * ay + 2 * (1 - f) * f * (Math.min(ay, by) - 70) + f * f * by
        + Math.sin(t * 1.8 + i * 1.7 + route.id) * 7;
      if (qx < -40 || qx > W + 40) continue;
      ctx.fillStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = 13;
      ctx.beginPath();
      ctx.moveTo(qx, qy - 13); ctx.lineTo(qx + 9, qy); ctx.lineTo(qx, qy + 13); ctx.lineTo(qx - 9, qy);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(40,30,20,0.65)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(qx, qy + 13); ctx.lineTo(qx, qy + 30); ctx.stroke();
    }
  }
  ctx.restore();
}

function cloudPuff(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  for (const [dx, dy, rr] of [[-0.8, 0.12, 0.62], [-0.3, -0.22, 0.85], [0.25, -0.3, 1], [0.8, 0.05, 0.7], [0, 0.18, 0.9]]) {
    ctx.beginPath(); ctx.ellipse(x + dx * r, y + dy * r * 0.5, rr * r, rr * r * 0.46, 0, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawCloudLayer(ctx, W, H, cam, par, baseY, color, alpha, t) {
  const rand = seededRandom(1234);
  for (let i = 0; i < 14; i++) {
    const span = W + 620;
    let x = (rand() * span * 2.2 - cam.x * par + t * 7) % span; if (x < -320) x += span;
    const y = baseY + rand() * 190 - cam.y * par * 0.35;
    cloudPuff(ctx, x, y, 90 + rand() * 130, color, alpha);
  }
}

function drawCloudSea(ctx, W, H, cam, pal, t) {
  // The golden ocean of cloud the isles float on — falling means this.
  const seaScreenY = H * 0.9 - (cam.y - 200) * 0.12;
  const g = ctx.createLinearGradient(0, seaScreenY - 90, 0, H);
  g.addColorStop(0, pal.cloudLit); g.addColorStop(1, pal.cloud);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 32) {
    ctx.lineTo(x, seaScreenY + Math.sin(x * 0.011 + cam.x * 0.004 + t * 0.35) * 17);
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  const rand = seededRandom(555);
  for (let i = 0; i < 18; i++) {
    const span = W + 520;
    let x = (rand() * span * 2 - cam.x * 0.66 + t * 11) % span; if (x < -260) x += span;
    cloudPuff(ctx, x, seaScreenY + 8 + rand() * 66, 80 + rand() * 120, i % 2 ? pal.cloudLit : pal.cloud, 0.92);
  }
  // Second, lower puff bank in deeper shade + lit crests on top, so the
  // golden sea reads as layered depth instead of one flat band.
  const rand2 = seededRandom(777);
  for (let i = 0; i < 13; i++) {
    const span = W + 560;
    let x = (rand2() * span * 2 - cam.x * 0.82 + t * 15) % span; if (x < -300) x += span;
    const y = seaScreenY + 62 + rand2() * 58, r = 95 + rand2() * 135;
    cloudPuff(ctx, x, y + 16, r, pal.cloud, 0.55);
    cloudPuff(ctx, x, y, r, pal.cloudLit, 0.95);
    cloudPuff(ctx, x - r * 0.18, y - r * 0.22, r * 0.55, '#fff3d6', 0.5);
  }
}

function drawForegroundCliffs(ctx, W, H, cam, pal) {
  // Near silhouettes framing the shot: depth layer three.
  ctx.save();
  ctx.fillStyle = 'rgba(24,34,52,0.82)';
  const sway = Math.sin(cam.x * 0.0016) * 26;
  for (const baseX of [-190 + sway, W - 150 - sway]) {
    ctx.beginPath();
    ctx.moveTo(baseX, H);
    ctx.lineTo(baseX + 40, H - 190);
    ctx.quadraticCurveTo(baseX + 150, H - 252, baseX + 268, H - 196);
    ctx.lineTo(baseX + 330, H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(46,94,58,0.9)';
    ctx.beginPath(); ctx.ellipse(baseX + 152, H - 216, 118, 30, -0.06, 0, 6.29); ctx.fill();
    // Moss patches + strata seams down the cliff face.
    ctx.fillStyle = 'rgba(70,130,74,0.75)';
    for (const [mx, my, mr] of [[96, -196, 34], [196, -178, 27], [140, -132, 22], [236, -120, 18]]) {
      ctx.beginPath(); ctx.ellipse(baseX + mx, H + my, mr, mr * 0.34, -0.15, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,150,180,0.28)'; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(baseX + 52 + i * 14, H - 150 + i * 44);
      ctx.quadraticCurveTo(baseX + 170, H - 128 + i * 44, baseX + 292 - i * 16, H - 146 + i * 44);
      ctx.stroke();
    }
    // Hanging vines off the lip.
    ctx.strokeStyle = 'rgba(52,110,62,0.85)'; ctx.lineWidth = 3.4;
    for (let i = 0; i < 5; i++) {
      const vx = baseX + 84 + i * 46;
      ctx.beginPath(); ctx.moveTo(vx, H - 202);
      ctx.quadraticCurveTo(vx + 9, H - 158, vx - 4, H - 118 - (i % 3) * 18); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(24,34,52,0.88)';
    // Pine silhouettes on the lip, two depths.
    for (let i = 0; i < 4; i++) {
      const tx = baseX + 70 + i * 56, ty = H - 228 + (i % 2) * 14;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 74); ctx.lineTo(tx - 19, ty); ctx.lineTo(tx + 19, ty); ctx.closePath(); ctx.fill();
      ctx.fillRect(tx - 3, ty, 6, 16);
    }
    ctx.fillStyle = 'rgba(34,58,44,0.95)';
    for (let i = 0; i < 3; i++) {
      const tx = baseX + 104 + i * 64, ty = H - 212 + (i % 2) * 10;
      ctx.beginPath(); ctx.arc(tx, ty - 30, 21, 0, 6.29); ctx.fill();
      ctx.fillRect(tx - 3.4, ty - 18, 6.8, 20);
    }
  }
  ctx.restore();
}

function drawThermalColumn(ctx, x, y, th, t) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const pts = windRibbonPoints(x - 170, y - 60 - i * 120, t + i * 2.1, 340, 60);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 - i * 0.11})`;
    ctx.lineWidth = 7 - i * 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, j) => (j === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.restore();
}

function drawWindRibbons(ctx, W, H, s, cam, t) {
  ctx.save();
  const dir = s.wind.direction;
  for (let i = 0; i < 6; i++) {
    const span = W + 700;
    let x = ((i * 419 + t * (90 + s.wind.knots * 4) * dir - cam.x * 0.85) % span);
    if (x < -380) x += span;
    const y = 170 + i * 96 + Math.sin(t * 1.7 + i * 2.4) * 22;
    const pts = windRibbonPoints(x, y, t + i * 1.7, 330 * dir, 40);
    ctx.strokeStyle = `rgba(255,255,255,${0.34 + (i % 3) * 0.12})`;
    ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, j) => (j === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloatingIsle(ctx, isle, sx, sy, s, t, pal) {
  const b = BIOMES[isle.biome];
  const rand = seededRandom(isle.decorSeed);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(isle.tilt);
  const w = isle.w, d = isle.depth;
  // Cliff body tapering to a root point, with strata bands.
  const rock = ctx.createLinearGradient(0, 0, 0, d);
  rock.addColorStop(0, b.rock); rock.addColorStop(1, b.dark);
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.quadraticCurveTo(-w * 0.4, d * 0.5, -w * 0.13, d * 0.86);
  ctx.quadraticCurveTo(0, d * 1.04, w * 0.12, d * 0.84);
  ctx.quadraticCurveTo(w * 0.4, d * 0.48, w / 2, 0);
  ctx.quadraticCurveTo(0, -30, -w / 2, 0);
  ctx.fill();
  // Filled strata bands clipped to the cliff, plus seam lines, so the
  // underside reads as layered rock rather than a plain cone.
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,235,200,0.13)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    const y0 = d * (0.14 + i * 0.21);
    ctx.moveTo(-w / 2, y0);
    ctx.quadraticCurveTo(0, y0 + 30, w / 2, y0);
    ctx.lineTo(w / 2, y0 + d * 0.13);
    ctx.quadraticCurveTo(0, y0 + d * 0.13 + 30, -w / 2, y0 + d * 0.13);
    ctx.closePath(); ctx.fill();
  }
  // Moss creeping over the rim onto the upper cliff.
  ctx.fillStyle = 'rgba(64,140,70,0.55)';
  for (let i = 0; i < 7; i++) {
    const mx = -w * 0.44 + rand() * w * 0.88;
    ctx.beginPath(); ctx.ellipse(mx, 12 + rand() * 30, 26 + rand() * 34, 10 + rand() * 8, 0, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 5;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + i * w * 0.09, d * i * 0.22);
    ctx.quadraticCurveTo(0, d * i * 0.22 + 26, w / 2 - i * w * 0.09, d * i * 0.22);
    ctx.stroke();
  }
  // Grassy crown.
  ctx.fillStyle = b.grass;
  ctx.beginPath(); ctx.ellipse(0, -4, w / 2, 30, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.ellipse(-w * 0.14, -14, w * 0.3, 15, -0.05, 0, 6.29); ctx.fill();
  // Dirt path from the houses to the tower door, with stepping stones.
  ctx.strokeStyle = 'rgba(201,168,106,0.9)'; ctx.lineCap = 'round';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, 2);
  ctx.quadraticCurveTo(-w * 0.05, 13, w * 0.17, 0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150,128,96,0.95)';
  for (let i = 0; i < 7; i++) {
    const f = i / 6, px = -w * 0.34 + f * w * 0.5, py = 4 + Math.sin(f * Math.PI) * 7;
    ctx.beginPath(); ctx.ellipse(px, py, 11, 4.6, 0, 0, 6.29); ctx.fill();
  }
  // Grass tufts and wildflowers across the crown.
  ctx.strokeStyle = 'rgba(30,110,44,0.85)'; ctx.lineWidth = 2.6;
  for (let i = 0; i < 30; i++) {
    const gx = -w * 0.46 + rand() * w * 0.92, gy = -16 + rand() * 30;
    ctx.beginPath();
    ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 11 - rand() * 7);
    ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 7, gy - 9 - rand() * 8);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = ['#ffd94d', '#ff9ecb', '#ffffff'][i % 3];
    ctx.beginPath(); ctx.arc(-w * 0.44 + rand() * w * 0.88, -14 + rand() * 26, 3.4, 0, 6.29); ctx.fill();
  }
  // Bushes filling the gaps between houses and trees.
  for (let i = 0; i < 6; i++) {
    const bx = -w * 0.44 + rand() * w * 0.88;
    if (Math.abs(bx - w * 0.18) < 62) continue;
    ctx.fillStyle = i % 2 ? '#2e7d3a' : '#3f9e4d';
    ctx.beginPath(); ctx.arc(bx, -14, 15 + rand() * 8, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 15, -9, 11 + rand() * 6, 0, 6.29); ctx.fill();
  }
  // Wooden fence along the front rim, two runs flanking the path.
  ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 4;
  for (const [fx0, fx1] of [[-w * 0.46, -w * 0.16], [w * 0.3, w * 0.46]]) {
    ctx.beginPath(); ctx.moveTo(fx0, 4); ctx.lineTo(fx1, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx0, 14); ctx.lineTo(fx1, 14); ctx.stroke();
    for (let fx = fx0; fx <= fx1; fx += 34) {
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(fx - 3, -6, 6, 26);
    }
  }
  // Lantern posts lighting the path to the tower.
  for (const lx of [-w * 0.3, -w * 0.08, w * 0.1]) {
    ctx.fillStyle = '#5c4028'; ctx.fillRect(lx - 3, -52, 6, 52);
    ctx.fillRect(lx - 3, -58, 20, 5);
    ctx.fillStyle = '#ffd94d';
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = pal.dark > 0.3 ? 18 : 8;
    ctx.beginPath(); ctx.arc(lx + 15, -44, 7.5, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Mini pier with crates on isles without a full market dock.
  if (!isle.dock) {
    ctx.fillStyle = '#7a5a38';
    ctx.fillRect(-w / 2 - 74, 2, 86, 10);
    for (let i = 0; i < 3; i++) ctx.fillRect(-w / 2 - 64 + i * 30, 10, 8, 40);
    ctx.fillStyle = '#a87c4c'; ctx.fillRect(-w / 2 - 58, -24, 26, 26);
    ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2 - 58, -24, 26, 26);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(-w / 2 - 30, -16, 19, 18);
  }
  // Hanging roots and vines sell the floating.
  ctx.strokeStyle = b.dark; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const rx = (rand() - 0.5) * w * 0.62;
    ctx.beginPath(); ctx.moveTo(rx, d * 0.6);
    ctx.quadraticCurveTo(rx + 14, d * 0.88, rx + Math.sin(t + i) * 9, d * 1.02 + rand() * 34); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(52,110,62,0.8)'; ctx.lineWidth = 3.2;
  for (let i = 0; i < 6; i++) {
    const vx = -w * 0.42 + rand() * w * 0.84;
    ctx.beginPath(); ctx.moveTo(vx, 8);
    ctx.quadraticCurveTo(vx + 10, d * 0.3, vx - 5, d * (0.42 + rand() * 0.2)); ctx.stroke();
  }
  // Trees.
  for (let i = 0; i < isle.trees; i++) {
    const tx = -w / 2 + 44 + rand() * (w - 88);
    if (Math.abs(tx - w * 0.18) < 58) continue;
    drawTree(ctx, tx, -12, 0.8 + rand() * 0.7, isle.biome, t + i);
  }
  // Houses with lit windows.
  for (let i = 0; i < isle.houses; i++) {
    const hx = -w / 2 + 70 + (i + 0.5) * ((w - 190) / Math.max(1, isle.houses)) + rand() * 22;
    if (Math.abs(hx - w * 0.18) < 74) continue;
    drawHouse(ctx, hx, -10, 0.85 + rand() * 0.5, pal.dark > 0.35, i);
  }
  if (isle.ruin) drawRuinArches(ctx, -w * 0.3, -10, b);
  if (isle.dock) drawMarketDock(ctx, isle, s, t, pal);
  if (isle.nest) drawMantaNest(ctx, w * 0.32, -14, t);
  // Beacon / windmill tower — the landmark every route bends toward.
  drawBeaconTower(ctx, isle, w * 0.18, -8, s, t, pal);
  // Name banner for docks and beacons (landmarks pull the eye forward).
  if ((isle.dock || isle.beacon) && sx > 170 && sx < 1110 && !s.vista) {
    const label = isle.beacon ? `BEACON #${isle.beacon} · ${isle.name.split('—')[1]?.trim() ?? ''}` : isle.name.toUpperCase();
    // With the workbench panel open (right side), dock labels shift left
    // and up so the panel never clips the port name.
    const lx = isle.dock && s.benchOpen ? -215 : 0;
    const ly = -isle.towerH - 66 - (isle.dock && s.benchOpen ? 26 : 0);
    text(ctx, label, lx, ly, isle.beacon ? 27 : 23, isle.beacon ? '#ffd94d' : '#ffffff', 'center');
  }
  ctx.restore();
}

function drawTree(ctx, x, y, scale, biome, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = '#5c4028'; ctx.fillRect(-4, -34, 8, 36);
  if (biome === 2) {
    ctx.fillStyle = '#dff4fb';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -96 + i * 24); ctx.lineTo(-24 + i * 4, -38 + i * 18); ctx.lineTo(24 - i * 4, -38 + i * 18);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const cols = biome === 1 ? ['#e07a2e', '#f2a03c', '#c95f24'] : biome === 3 ? ['#7a68b8', '#9585cc', '#5f4f96'] : ['#2e8b3a', '#46b04e', '#6fce62'];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(Math.sin(t * 1.4 + i) * 3 + (i - 1) * 17, -58 - (i === 1 ? 16 : 0), 27 - i * 3, 0, 6.29);
      ctx.fill();
    });
  }
  ctx.restore();
}

function drawHouse(ctx, x, y, scale, night, i) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const walls = ['#f2e2c4', '#e8cfa8', '#f7ecd4', '#dfc39a'][i % 4];
  const roofs = ['#b84a32', '#8a5aa0', '#3c7a8c', '#c96a2e'][i % 4];
  ctx.fillStyle = walls; ctx.fillRect(-30, -46, 60, 46);
  ctx.fillStyle = roofs;
  ctx.beginPath(); ctx.moveTo(-40, -44); ctx.lineTo(0, -78); ctx.lineTo(40, -44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2c'; ctx.fillRect(-8, -30, 16, 30);
  ctx.fillStyle = night ? '#ffd94d' : '#9fd8ef';
  ctx.fillRect(-24, -36, 12, 13); ctx.fillRect(13, -36, 12, 13);
  if (night) { ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 12; ctx.fillRect(-24, -36, 12, 13); ctx.shadowBlur = 0; }
  ctx.restore();
}

function drawRuinArches(ctx, x, y, b) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = b.dark;
  for (const [dx, h] of [[-56, 92], [0, 128], [56, 78]]) {
    ctx.fillRect(dx - 11, -h, 22, h);
    ctx.fillRect(dx - 17, -h - 12, 34, 14);
  }
  ctx.fillRect(-72, -140, 144, 15);
  ctx.fillStyle = 'rgba(199,146,255,0.8)';
  ctx.beginPath(); ctx.arc(0, -96, 9, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawMarketDock(ctx, isle, s, t, pal) {
  const w = isle.w;
  // Long pier reaching off the cliff, wind-skiff moored alongside it
  // with wings folded — board with V, step ashore and walk the dock.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-w / 2 - 196, -6, 218, 13);
  ctx.fillStyle = '#8a6a44';
  for (let i = 0; i < 7; i++) ctx.fillRect(-w / 2 - 188 + i * 30, -9, 22, 5);
  ctx.fillStyle = '#6b4a2c';
  for (let i = 0; i < 5; i++) ctx.fillRect(-w / 2 - 182 + i * 44, 5, 10, 62);
  // Mooring posts + rope to the skiff bow.
  ctx.fillStyle = '#5c4028';
  ctx.fillRect(-w / 2 - 192, -34, 11, 34);
  ctx.fillRect(-w / 2 - 66, -34, 11, 34);
  drawWindSkiff(ctx, -w / 2 - 168, 40, 0.74, s, t, { moored: true });
  ctx.strokeStyle = 'rgba(60,40,20,0.85)'; ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 187, -30);
  ctx.quadraticCurveTo(-w / 2 - 120, 6, -w / 2 - 44, 34 + Math.sin(t * 1.6) * 6);
  ctx.stroke();
  // Market stalls with striped awnings and crates.
  const awnings = ['#d63c2e', '#2e8b8b', '#e8a03c', '#7a5aa0'];
  for (let i = 0; i < 4; i++) {
    const x = -w * 0.4 + i * w * 0.185;
    if (Math.abs(x - w * 0.18) < 80) continue;
    // Big readable stalls: counter, posts, striped awning, goods, crates.
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(x - 52, -112, 7, 112); ctx.fillRect(x + 45, -112, 7, 112);
    ctx.fillStyle = '#6b4a2c'; ctx.fillRect(x - 50, -48, 100, 48);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(x - 54, -54, 108, 9);
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      ctx.fillStyle = sIdx % 2 ? '#fff6e0' : awnings[i];
      ctx.beginPath();
      ctx.moveTo(x - 64 + sIdx * 22, -120); ctx.lineTo(x - 42 + sIdx * 22, -120);
      ctx.lineTo(x - 34 + sIdx * 22, -80); ctx.lineTo(x - 56 + sIdx * 22, -80);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd94d';
    for (let j = 0; j < 5; j++) { ctx.beginPath(); ctx.arc(x - 34 + j * 17, -60, 7.5, 0, 6.29); ctx.fill(); }
    ctx.fillStyle = '#e8483a';
    for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(x - 26 + j * 17, -70, 6, 0, 6.29); ctx.fill(); }
    ctx.fillStyle = '#a87c4c'; ctx.fillRect(x + 56, -26, 26, 26);
    ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 3; ctx.strokeRect(x + 56, -26, 26, 26);
  }
  // Lantern string across the market.
  ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-w * 0.4, -118); ctx.quadraticCurveTo(0, -78, w * 0.42, -122); ctx.stroke();
  for (let i = 0; i <= 9; i++) {
    const f = i / 9;
    const lx = -w * 0.4 + f * w * 0.82;
    const ly = -118 + Math.sin(f * Math.PI) * 34 + 8;
    ctx.fillStyle = i % 2 ? '#ffd94d' : '#ff9a5c';
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = pal.dark > 0.3 ? 15 : 5;
    ctx.beginPath(); ctx.arc(lx, ly, 6.5, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawMantaNest(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -8, 58 - i * 6, 17 - i * 1.6, (i - 3) * 0.07, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8ddff';
  for (const dx of [-22, 4, 28]) { ctx.beginPath(); ctx.ellipse(dx, -18, 13, 17, 0.2, 0, 6.29); ctx.fill(); }
  ctx.restore();
}

function drawBeaconTower(ctx, isle, x, y, s, t, pal) {
  const h = isle.towerH;
  const lit = isle.beacon > 0 && s.campaign.lit[isle.beacon - 1];
  ctx.save(); ctx.translate(x, y);
  if (lit) {
    // A lit beacon is a pillar of gold light spearing the sky —
    // wide, bright and flared, readable against storm or sunset.
    const g = ctx.createLinearGradient(0, -h - 720, 0, -h);
    g.addColorStop(0, 'rgba(255,205,64,0)'); g.addColorStop(0.55, 'rgba(255,205,64,0.42)'); g.addColorStop(1, 'rgba(255,224,120,0.95)');
    ctx.fillStyle = g;
    ctx.shadowColor = '#ffd94d'; ctx.shadowBlur = 34;
    ctx.beginPath();
    ctx.moveTo(-24, -h - 8); ctx.lineTo(-62, -h - 720); ctx.lineTo(62, -h - 720); ctx.lineTo(24, -h - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,200,0.9)';
    ctx.beginPath();
    ctx.moveTo(-9, -h - 8); ctx.lineTo(-20, -h - 720); ctx.lineTo(20, -h - 720); ctx.lineTo(9, -h - 8);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    // Lens flare ring at the crystal.
    ctx.strokeStyle = 'rgba(255,217,77,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, -h - 52, 74, 15, 0, 0, 6.29); ctx.stroke();
  } else if (isle.beacon) {
    // A dark beacon smoulders red — the task, visible from afar.
    const g = ctx.createLinearGradient(0, -h - 300, 0, -h);
    g.addColorStop(0, 'rgba(255,92,92,0)'); g.addColorStop(1, 'rgba(255,92,92,0.4)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-13, -h - 8); ctx.lineTo(-30, -h - 300); ctx.lineTo(30, -h - 300); ctx.lineTo(13, -h - 8);
    ctx.closePath(); ctx.fill();
  }
  // Tapered stone tower with banded rings and a gallery.
  const stone = ctx.createLinearGradient(-46, 0, 46, 0);
  stone.addColorStop(0, '#8d8578'); stone.addColorStop(0.5, '#c9bfa8'); stone.addColorStop(1, '#776e5e');
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(-52, 0); ctx.lineTo(-30, -h); ctx.lineTo(30, -h); ctx.lineTo(52, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,60,45,0.5)'; ctx.lineWidth = 4;
  for (let i = 1; i < 5; i++) {
    const yy = -h * i / 5, half = 52 - i * 4.4;
    ctx.beginPath(); ctx.moveTo(-half, yy); ctx.lineTo(half, yy); ctx.stroke();
  }
  ctx.fillStyle = '#5c4a34'; ctx.fillRect(-44, -h - 16, 88, 17);
  // Windows climbing the tower.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = pal.dark > 0.3 || lit ? '#ffd94d' : '#7ec3ee';
    ctx.fillRect(-8, -h + 42 + i * (h / 4.6), 16, 24);
  }
  // Beacon crystal / lamp room.
  ctx.fillStyle = '#3c4a63'; ctx.fillRect(-24, -h - 62, 48, 48);
  const crystal = lit ? '#ffd94d' : isle.beacon ? '#ff8a5c' : '#9fd8ef';
  ctx.fillStyle = crystal;
  ctx.shadowColor = crystal; ctx.shadowBlur = lit ? 34 : 13;
  ctx.beginPath();
  ctx.moveTo(0, -h - 84); ctx.lineTo(17, -h - 40); ctx.lineTo(0, -h - 22); ctx.lineTo(-17, -h - 40);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#b84a32';
  ctx.beginPath(); ctx.moveTo(-34, -h - 60); ctx.lineTo(0, -h - 102); ctx.lineTo(34, -h - 60); ctx.closePath(); ctx.fill();
  // Windmill rotor beside the lamp — the tether target of the cover shot.
  if (isle.windmill) {
    const rx = isle.w * 0.16, ry = -h * 0.72;
    ctx.strokeStyle = '#5c4a34'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(24, ry + 60); ctx.lineTo(rx, ry); ctx.stroke();
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(t * (0.7 + s.wind.knots / 26));
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = 'rgba(247,236,212,0.96)';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(17, -26); ctx.lineTo(15, -104); ctx.lineTo(-4, -96);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.fillStyle = '#d63c2e';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawNpcs(ctx, world, s, cam, t) {
  for (const npc of s.npcs) {
    const x = npc.x + Math.sin(t * 0.45 + npc.phase) * 42 - cam.x + 640;
    const y = npc.y - cam.y + 400;
    if (x < -60 || x > 1340) continue;
    const bob = Math.abs(Math.sin(t * 5 + npc.phase)) * 4;
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(1.55, 1.55);
    ctx.fillStyle = `hsl(${npc.hue} 55% 46%)`;
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-7, -34); ctx.lineTo(7, -34); ctx.lineTo(11, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(0, -43, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = `hsl(${npc.hue} 60% 32%)`;
    ctx.beginPath(); ctx.arc(0, -47, 11, Math.PI, 6.29); ctx.fill();
    ctx.restore();
  }
}

function drawResourceNodes(ctx, world, cam, t) {
  const colors = { windcell: '#57e6ff', scrap: '#ffb347', silk: '#ffffff', frostfeather: '#bdf3ff', stormglass: '#c792ff' };
  for (const isle of world.isles) {
    for (const node of isle.nodes) {
      if (node.taken) continue;
      const x = node.x - cam.x + 640;
      const y = isle.y - 56 + Math.sin(t * 2.2 + node.bob) * 9 - cam.y + 400;
      if (x < -50 || x > 1330) continue;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = colors[node.kind];
      ctx.shadowColor = colors[node.kind]; ctx.shadowBlur = 17;
      ctx.beginPath();
      ctx.moveTo(0, -17); ctx.lineTo(12, 0); ctx.lineTo(0, 17); ctx.lineTo(-12, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}

function drawMantaFlocks(ctx, s, cam, t) {
  for (const m of s.mantas) {
    if (m.hp <= 0) continue;
    const x = m.x - cam.x + 640, y = m.y - cam.y + 400;
    if (x < -160 || x > 1440) continue;
    const flap = Math.sin(t * 6 + m.phase) * 0.5;
    const dir = m.vx >= 0 ? 1 : -1;
    const mScale = s.vista === 'canyon' ? 1.5 : 1.28;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * mScale, mScale);
    ctx.fillStyle = s.vista === 'canyon' ? '#35265e' : m.state === 'dive' ? '#7a55c0' : '#8a6fd6';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 52, -26 - flap * 34, side * 96, 6 - flap * 52);
      ctx.quadraticCurveTo(side * 48, 16, 0, 13);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(230,220,255,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
    }
    ctx.fillStyle = '#54388c';
    ctx.beginPath(); ctx.ellipse(6, 2, 32, 14, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#46306e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-24, 4);
    ctx.quadraticCurveTo(-62, 16 + Math.sin(t * 5 + m.phase) * 10, -92, 30);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(24, -3, 4.5, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

function drawWindTether(ctx, s, cam, t) {
  const ax = s.tether.ax - cam.x + 640, ay = s.tether.ay - cam.y + 400;
  // Under sail the line flies from the courier's raised hand at the
  // helm; in the air it flies from the courier's own grip.
  const helm = s.mode === 'skiff';
  const px = s.player.x - cam.x + 640 + (helm ? 172 * (s.player.facing >= 0 ? 1 : -1) * (s.skiffScale ?? 1) : 0);
  const py = s.player.y - cam.y + 400 + (helm ? -128 * (s.skiffScale ?? 1) : 0);
  ctx.save();
  ctx.strokeStyle = 'rgba(87,230,255,0.35)'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ax, ay); ctx.stroke();
  ctx.strokeStyle = '#57e6ff'; ctx.lineWidth = 5.5;
  ctx.shadowColor = '#57e6ff'; ctx.shadowBlur = 15;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ax, ay); ctx.stroke();
  ctx.shadowBlur = 0;
  // Anchor spark + ring at the tower.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ax, ay, 8, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#bdf3ff'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(ax, ay, 17 + Math.sin(t * 8) * 3, 0, 6.29); ctx.stroke();
  if (s.weather === 'ion') {
    drawLightningBolt(ctx, ax, ay, (ax + px) / 2 + Math.sin(t * 40) * 22, (ay + py) / 2, '#bdf3ff', 4);
    drawLightningBolt(ctx, (ax + px) / 2, (ay + py) / 2, px, py, '#7ce7ff', 3.4);
  }
  ctx.restore();
}

function drawCourier(ctx, x, y, s, t) {
  const p = s.player;
  const pose = cloakPose(p);
  const walking = p.grounded && Math.abs(p.vx) > 20;
  const stride = walking ? Math.sin(t * 10.5) : 0;
  ctx.save();
  ctx.translate(x, y + (walking ? Math.abs(Math.cos(t * 10.5)) * -5 : 0));
  const cScale = p.grounded ? 1.5 : 1.24;
  ctx.scale((p.facing >= 0 ? 1 : -1) * cScale, cScale);
  ctx.rotate(p.grounded ? stride * 0.045 : pose.tilt * 0.55);
  // Glider wing when the cloak is open.
  if (p.gliding) {
    ctx.fillStyle = 'rgba(214,60,46,0.94)';
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.quadraticCurveTo(-88, -74 - Math.sin(t * 6) * 6, -128, -30);
    ctx.quadraticCurveTo(-62, -18, -6, -8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -36);
    ctx.quadraticCurveTo(66, -70, 104, -34);
    ctx.quadraticCurveTo(52, -16, 12, -10);
    ctx.closePath(); ctx.fill();
  }
  // Flowing red cloak — the silhouette the whole cover hangs on.
  const wave = Math.sin(t * 9) * 7 * pose.flare;
  const cloak = ctx.createLinearGradient(0, -52, -70, 44);
  cloak.addColorStop(0, '#e8483a'); cloak.addColorStop(1, '#9c1f16');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(6, -50);
  ctx.quadraticCurveTo(-44 - pose.flare * 34, -34 + wave, -72 - pose.flare * 42, 6 + wave);
  ctx.quadraticCurveTo(-46, 16, -58 - pose.flare * 26, 40 - wave);
  ctx.quadraticCurveTo(-22, 30, -6, 42);
  ctx.quadraticCurveTo(10, 8, 12, -26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,10,6,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Body, belt, satchel of parcels.
  ctx.fillStyle = '#2e4a6b';
  ctx.beginPath(); ctx.moveTo(-8, -48); ctx.lineTo(16, -48); ctx.lineTo(13, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(-7, -14, 21, 7);
  ctx.fillStyle = '#c98d4b'; ctx.fillRect(-24, -8, 22, 19);
  ctx.strokeStyle = '#8a5f2c'; ctx.lineWidth = 2.5; ctx.strokeRect(-24, -8, 22, 19);
  // Legs: scissoring stride on foot along the pier, trailing in a dive.
  ctx.strokeStyle = '#24344c'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  if (p.grounded) {
    const liftA = Math.max(0, Math.sin(t * 10.5)) * 13;
    const liftB = Math.max(0, -Math.sin(t * 10.5)) * 13;
    ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(-4 + stride * 24, 30 - liftA); ctx.lineTo(-6 + stride * 32, 44 - liftA); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(12 - stride * 24, 30 - liftB); ctx.lineTo(14 - stride * 32, 44 - liftB); ctx.stroke();
    ctx.fillStyle = '#5c4028';
    ctx.beginPath(); ctx.ellipse(-2 + stride * 34, 47 - liftA, 11, 6, 0.15, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18 - stride * 34, 47 - liftB, 11, 6, 0.15, 0, 6.29); ctx.fill();
  } else {
    const kick = Math.sin(t * 7) * 4;
    ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(-16, 34 + kick); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(20, 36 - kick); ctx.stroke();
    ctx.fillStyle = '#5c4028';
    ctx.beginPath(); ctx.ellipse(-19, 38 + kick, 10, 6, 0.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, 40 - kick, 10, 6, 0.2, 0, 6.29); ctx.fill();
  }
  // Arms: carrying a parcel on foot, reaching for the tether in the air.
  ctx.strokeStyle = '#e8483a'; ctx.lineWidth = 11;
  if (p.grounded) {
    ctx.beginPath(); ctx.moveTo(12, -40); ctx.lineTo(30, -18 + stride * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -36); ctx.lineTo(24, -10 - stride * 4); ctx.stroke();
    ctx.fillStyle = '#c98d4b'; ctx.fillRect(20, -30, 34, 27);
    ctx.strokeStyle = '#8a5f2c'; ctx.lineWidth = 3; ctx.strokeRect(20, -30, 34, 27);
    ctx.beginPath(); ctx.moveTo(37, -30); ctx.lineTo(37, -3); ctx.stroke();
    ctx.fillStyle = '#fff6e0'; ctx.fillRect(42, -25, 10, 8);
    ctx.fillStyle = '#d63c2e'; ctx.fillRect(42, -25, 10, 3);
  } else {
    ctx.beginPath(); ctx.moveTo(12, -40);
    ctx.lineTo(s.tether ? 44 : 34, s.tether ? -58 : -16 + Math.sin(t * 5) * 5);
    ctx.stroke();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(s.tether ? 46 : 36, s.tether ? -60 : -14, 8, 0, 6.29); ctx.fill();
  }
  // Hooded head with goggles and scarf.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(12, -62, 17, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c22e20';
  ctx.beginPath(); ctx.arc(6, -66, 19, Math.PI * 0.72, Math.PI * 1.98); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12, -80); ctx.quadraticCurveTo(16, -96, 30, -72); ctx.quadraticCurveTo(8, -78, -12, -66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#20304a'; ctx.fillRect(8, -70, 22, 9);
  ctx.fillStyle = '#7ce7ff'; ctx.fillRect(20, -68, 8, 6);
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(2, -48);
  ctx.quadraticCurveTo(-24, -44 + wave, -42 - pose.flare * 16, -34 + wave * 1.4);
  ctx.stroke();
  ctx.restore();
}

// The wind-skiff: a wing-sailed sky boat big enough to own the
// foreground — curved wooden hull, two cream wing-sails with red
// tips, mast and rigging, parcel cargo, lanterns, a rudder fin
// below and wind streaming off the sails. Moored, the wings fold;
// under way they spread and the courier stands at the helm wheel.
function drawWindSkiff(ctx, x, y, scale, s, t, opts = {}) {
  const facing = s.player.facing >= 0 ? 1 : -1;
  const bank = ((s.skiff?.bankDeg ?? 0) * Math.PI) / 180;
  const bob = Math.sin(t * 1.6) * 8;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(facing * scale, scale);
  ctx.rotate(bank + Math.sin(t * 1.3) * 0.02);
  const spread = opts.moored ? 0.42 : 1;
  const flap = Math.sin(t * 3.4) * 9;
  // Wake ribbons streaming astern.
  if (!opts.moored) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 6 - i * 1.4;
      ctx.beginPath();
      ctx.moveTo(-168, 26 + i * 20);
      ctx.quadraticCurveTo(-268, 8 + i * 26 + Math.sin(t * 5 + i * 2) * 12, -368, 34 + i * 22);
      ctx.stroke();
    }
  }
  // Far wing-sail (behind mast, shaded).
  ctx.fillStyle = '#e8d9b8';
  ctx.beginPath();
  ctx.moveTo(6, -196);
  ctx.quadraticCurveTo(-120 * spread, -268 - flap, -212 * spread, -196);
  ctx.quadraticCurveTo(-118 * spread, -148, 2, -128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(122,90,56,0.8)'; ctx.lineWidth = 4; ctx.stroke();
  // Mast + rigging.
  ctx.strokeStyle = '#5c4028'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(4, -228); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,20,0.75)'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(4, -224); ctx.lineTo(178, -26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -224); ctx.lineTo(-178, -18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -160); ctx.lineTo(150, -30); ctx.stroke();
  // Near wing-sail: the big cream wing with a red tip and guild stripe.
  const sail = ctx.createLinearGradient(0, -240, 190, -60);
  sail.addColorStop(0, '#fff6e0'); sail.addColorStop(1, '#f2d9a0');
  ctx.fillStyle = sail;
  ctx.beginPath();
  ctx.moveTo(10, -222);
  ctx.quadraticCurveTo(128 * spread, -282 + flap, 226 * spread, -188);
  ctx.quadraticCurveTo(132 * spread, -118, 14, -104);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.fillStyle = '#d63c2e';
  ctx.beginPath();
  ctx.moveTo(226 * spread, -188);
  ctx.quadraticCurveTo(178 * spread, -228 + flap * 0.6, 150 * spread, -196);
  ctx.quadraticCurveTo(182 * spread, -158, 206 * spread, -164);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(214,60,46,0.75)'; ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(18, -168);
  ctx.quadraticCurveTo(110 * spread, -196, 196 * spread, -182);
  ctx.stroke();
  // Sail ribs.
  ctx.strokeStyle = 'rgba(138,106,68,0.55)'; ctx.lineWidth = 3;
  for (const f of [0.32, 0.58, 0.82]) {
    ctx.beginPath();
    ctx.moveTo(12, -214 + f * 96);
    ctx.quadraticCurveTo(120 * spread, -238 + f * 108, 218 * spread, -190 + f * 14);
    ctx.stroke();
  }
  // Red pennant on the masthead.
  ctx.fillStyle = '#d63c2e';
  ctx.beginPath();
  ctx.moveTo(4, -232);
  ctx.quadraticCurveTo(-38, -240 + Math.sin(t * 7) * 6, -72, -224 + Math.sin(t * 7 + 1) * 8);
  ctx.quadraticCurveTo(-36, -216, 4, -212);
  ctx.closePath(); ctx.fill();
  // Hull: deep curved boat with a raised bow and stern castle.
  const hull = ctx.createLinearGradient(0, -40, 0, 92);
  hull.addColorStop(0, '#a85f36'); hull.addColorStop(0.55, '#8a4a2c'); hull.addColorStop(1, '#5c2e1a');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-196, -34);
  ctx.quadraticCurveTo(-150, 58, -42, 82);
  ctx.quadraticCurveTo(80, 96, 168, 34);
  ctx.quadraticCurveTo(196, 10, 204, -44);
  ctx.lineTo(158, -30);
  ctx.quadraticCurveTo(60, -6, -60, -8);
  ctx.quadraticCurveTo(-150, -10, -196, -34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3c2012'; ctx.lineWidth = 5; ctx.stroke();
  // Hull planking + gold trim stripe.
  ctx.strokeStyle = 'rgba(60,32,18,0.55)'; ctx.lineWidth = 3.4;
  for (const yy of [14, 38, 60]) {
    ctx.beginPath();
    ctx.moveTo(-168 + yy * 0.7, yy - 14);
    ctx.quadraticCurveTo(0, yy + 22, 168 - yy * 0.8, yy - 22);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-192, -30);
  ctx.quadraticCurveTo(0, 4, 200, -40);
  ctx.stroke();
  // Deck, stern castle and bow lantern.
  ctx.fillStyle = '#c98d4b';
  ctx.beginPath();
  ctx.moveTo(-168, -26); ctx.quadraticCurveTo(0, 0, 172, -32); ctx.lineTo(150, -14);
  ctx.quadraticCurveTo(0, 14, -146, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a2c'; ctx.fillRect(-196, -78, 62, 48);
  ctx.fillStyle = '#b84a32';
  ctx.beginPath(); ctx.moveTo(-204, -76); ctx.lineTo(-165, -104); ctx.lineTo(-126, -76); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(196, -58, 11, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(-196, -92, 8, 0, 6.29); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#5c4028'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(188, -34); ctx.lineTo(196, -50); ctx.stroke();
  // Parcel cargo lashed amidships — this boat works for a living.
  for (const [cx, cy, w, h, c] of [[-96, -52, 52, 40, '#a87c4c'], [-40, -58, 46, 46, '#c98d4b'], [-70, -92, 42, 38, '#8a6a44'], [66, -50, 44, 36, '#a87c4c']]) {
    ctx.fillStyle = c; ctx.fillRect(cx, cy, w, h);
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.4; ctx.strokeRect(cx, cy, w, h);
    ctx.beginPath(); ctx.moveTo(cx + w / 2, cy); ctx.lineTo(cx + w / 2, cy + h); ctx.stroke();
  }
  ctx.fillStyle = '#fff6e0'; ctx.fillRect(-62, -84, 24, 16);
  ctx.fillStyle = '#d63c2e'; ctx.fillRect(-62, -84, 24, 5);
  // Rudder fin below the hull, steering the sky.
  ctx.fillStyle = '#6b3a22';
  ctx.beginPath();
  ctx.moveTo(-30, 84); ctx.lineTo(36, 88); ctx.lineTo(6, 152); ctx.lineTo(-44, 138);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-38, 132); ctx.lineTo(2, 146); ctx.stroke();
  // Helm wheel + courier standing to it.
  if (opts.courier) drawHelmCourier(ctx, 118, -18, s, t);
  ctx.restore();
}

function drawHelmCourier(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  const wave = Math.sin(t * 9) * 8;
  // Flowing red cloak behind the helm.
  const cloak = ctx.createLinearGradient(0, -96, -80, 0);
  cloak.addColorStop(0, '#e8483a'); cloak.addColorStop(1, '#9c1f16');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(4, -94);
  ctx.quadraticCurveTo(-58, -88 + wave, -96, -52 + wave);
  ctx.quadraticCurveTo(-60, -40, -74, -8 - wave);
  ctx.quadraticCurveTo(-30, -18, -4, -6);
  ctx.quadraticCurveTo(8, -48, 10, -78);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,10,6,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Legs braced on deck, body, belt, satchel.
  ctx.strokeStyle = '#24344c'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -34); ctx.lineTo(-14, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -34); ctx.lineTo(22, 2); ctx.stroke();
  ctx.fillStyle = '#5c4028';
  ctx.beginPath(); ctx.ellipse(-17, 5, 11, 6, 0.2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(26, 5, 11, 6, 0.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2e4a6b';
  ctx.beginPath(); ctx.moveTo(-12, -92); ctx.lineTo(18, -92); ctx.lineTo(15, -30); ctx.lineTo(-9, -30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(-10, -52, 27, 8);
  ctx.fillStyle = '#c98d4b'; ctx.fillRect(-30, -46, 24, 21);
  ctx.strokeStyle = '#8a5f2c'; ctx.lineWidth = 2.5; ctx.strokeRect(-30, -46, 24, 21);
  // Arms forward to the wheel (tether hand raised when the line is out).
  ctx.strokeStyle = '#e8483a'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(14, -82); ctx.lineTo(48, -64); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -76);
  ctx.lineTo(s.tether ? 52 : 44, s.tether ? -108 : -46);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(50, -63, 8.5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(s.tether ? 54 : 46, s.tether ? -110 : -45, 8.5, 0, 6.29); ctx.fill();
  // Helm wheel.
  ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(58, -58, 27, 0, 6.29); ctx.stroke();
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4 + Math.sin(t * 1.2) * 0.14;
    ctx.beginPath();
    ctx.moveTo(58 - Math.cos(a) * 34, -58 - Math.sin(a) * 34);
    ctx.lineTo(58 + Math.cos(a) * 34, -58 + Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(58, -58, 7, 0, 6.29); ctx.fill();
  // Hooded head, goggles, gold scarf streaming.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(10, -108, 19, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c22e20';
  ctx.beginPath(); ctx.arc(3, -112, 21, Math.PI * 0.72, Math.PI * 1.98); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-16, -128); ctx.quadraticCurveTo(14, -146, 32, -118); ctx.quadraticCurveTo(6, -126, -16, -112); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#20304a'; ctx.fillRect(7, -118, 24, 10);
  ctx.fillStyle = '#7ce7ff'; ctx.fillRect(21, -116, 8, 6);
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(0, -92);
  ctx.quadraticCurveTo(-34, -88 + wave, -58, -74 + wave * 1.5);
  ctx.stroke();
  ctx.restore();
}

// Stormheart canyon frame (shot 4): two huge tilted ruin cliffs lean
// in from the edges, broken arches and hanging rock framing the
// vortex — a composition nothing like the open cover vista.
function drawStormCanyonFrame(ctx, W, H, t, pal) {
  ctx.save();
  for (const side of [-1, 1]) {
    const baseX = side < 0 ? 0 : W;
    ctx.save();
    ctx.translate(baseX, 0);
    ctx.scale(-side, 1); // cliff body always reaches into the frame
    const rock = ctx.createLinearGradient(0, 0, 330, 0);
    rock.addColorStop(0, '#241d3d'); rock.addColorStop(0.7, '#3c3358'); rock.addColorStop(1, 'rgba(70,61,94,0.25)');
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(150, -20);
    ctx.quadraticCurveTo(210, 180, 168, 360);
    ctx.quadraticCurveTo(240, 540, 196, H + 20);
    ctx.lineTo(0, H + 20);
    ctx.closePath(); ctx.fill();
    // Strata seams + violet crystal veins.
    ctx.strokeStyle = 'rgba(160,140,220,0.4)'; ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(8, 90 + i * 118);
      ctx.quadraticCurveTo(110, 120 + i * 118, 196 - (i % 2) * 34, 96 + i * 118);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(199,146,255,0.85)';
    ctx.shadowColor = '#c792ff'; ctx.shadowBlur = 14;
    for (const [cx, cy, r] of [[70, 210, 13], [128, 430, 17], [58, 620, 11], [150, 150, 9]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.7); ctx.lineTo(cx + r * 0.7, cy); ctx.lineTo(cx, cy + r * 1.7); ctx.lineTo(cx - r * 0.7, cy);
      ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // Broken ruin arch jutting from the cliff face.
    ctx.fillStyle = '#2c2642';
    ctx.fillRect(96, 250, 30, 190);
    ctx.fillRect(96, 250, 128, 28);
    ctx.save(); ctx.translate(224, 264); ctx.rotate(0.5);
    ctx.fillRect(-14, 0, 28, 96);
    ctx.restore();
    // Hanging chains with rock anchors, swaying in the storm.
    ctx.strokeStyle = 'rgba(20,16,36,0.9)'; ctx.lineWidth = 5;
    for (const [hx, len] of [[176, 210], [132, 150]]) {
      const sway = Math.sin(t * 1.8 + hx) * 14;
      ctx.beginPath(); ctx.moveTo(hx, 0);
      ctx.quadraticCurveTo(hx + sway * 0.5, len * 0.6, hx + sway, len);
      ctx.stroke();
      ctx.fillStyle = '#463d5e';
      ctx.beginPath();
      ctx.moveTo(hx + sway - 22, len); ctx.lineTo(hx + sway + 22, len); ctx.lineTo(hx + sway, len + 44);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawParticles(ctx, s, cam) {
  for (const pt of s.particles) {
    const x = pt.x - cam.x + 640, y = pt.y - cam.y + 400;
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(x, y, pt.r, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

function drawStormRain(ctx, W, H, t, weather) {
  ctx.save();
  ctx.strokeStyle = weather === 'ion' ? 'rgba(160,200,255,0.5)' : 'rgba(220,235,255,0.22)';
  ctx.lineWidth = 2.4;
  const slant = weather === 'ion' ? -26 : -40;
  for (let i = 0; i < (weather === 'ion' ? 90 : 38); i++) {
    const x = ((i * 173 + t * 620) % (W + 120)) - 60;
    const y = ((i * 257 + t * 980) % (H + 80)) - 40;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + slant * 0.4, y + 30); ctx.stroke();
  }
  if (weather === 'ion' && Math.sin(t * 7.3) > 0.86) {
    ctx.fillStyle = 'rgba(190,220,255,0.16)'; ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawEndingBanner(ctx, W, H, s) {
  panel(ctx, W / 2 - 380, H / 2 - 130, 760, 250, 0.86);
  text(ctx, s.ending.title, W / 2, H / 2 - 40, 58, '#ffd94d', 'center');
  text(ctx, `Grade ${s.ending.grade} · Beacons ${s.campaign.lit.filter(Boolean).length}/5 · Contracts ${s.contractsDone}`, W / 2, H / 2 + 22, 30, '#ffffff', 'center');
  text(ctx, 'Press R to keep flying the free sky', W / 2, H / 2 + 74, 24, '#bdf3ff', 'center', 600);
}

export function drawWorldMap(ctx, W, H, world, s, t) {
  // Top-down radial sky chart: the Stormheart vortex at the centre,
  // 48 isles in four biome quadrants and three rings around it, the
  // 18 routes branching spoke, ring and gate across the disc.
  const g = ctx.createRadialGradient(W * 0.43, H * 0.52, 60, W * 0.43, H * 0.52, 720);
  g.addColorStop(0, '#3a2f63'); g.addColorStop(0.45, '#27497e'); g.addColorStop(1, '#16294d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const cx = 552, cy = 422, scale = 0.0795;
  // Quadrant wedges tinted by biome, ring guides over them.
  const quads = [
    { a0: Math.PI / 2, a1: Math.PI, c: 'rgba(87,178,74,0.16)' },
    { a0: Math.PI, a1: Math.PI * 1.5, c: 'rgba(217,154,60,0.16)' },
    { a0: Math.PI * 1.5, a1: Math.PI * 2, c: 'rgba(124,231,255,0.13)' },
    { a0: 0, a1: Math.PI / 2, c: 'rgba(199,146,255,0.18)' },
  ];
  for (const q of quads) {
    ctx.fillStyle = q.c;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 352, q.a0, q.a1); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(180,220,255,0.4)'; ctx.lineWidth = 2;
  for (const ringR of [3900, 2900, 1900]) {
    ctx.setLineDash([7, 9]);
    ctx.beginPath(); ctx.arc(cx, cy, ringR * scale, 0, 6.29); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(180,220,255,0.55)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, 352, 0, 6.29); ctx.stroke();
  text(ctx, `GALEANCHOR · SKY CHART — ${world.isles.length} ISLES · ${world.routes.length} SKY-ROUTES`, 34, 52, 33, '#ffd94d');
  text(ctx, 'sail the spiral inward · relight 5 beacons before the Stormheart', 36, 86, 21, '#bdf3ff', 'left', 600);
  // Routes arcing between isles, bowed away from the vortex so the
  // web reads as branching lanes around the centre, never through it.
  ctx.save();
  ctx.lineWidth = 3.2; ctx.setLineDash([11, 8]);
  for (const route of world.routes) {
    const a = world.isles[route.from], b = world.isles[route.to];
    const pa = chartPoint(a, cx, cy, scale), pb = chartPoint(b, cx, cy, scale);
    const mxp = (pa.x + pb.x) / 2, myp = (pa.y + pb.y) / 2;
    const dx = mxp - cx, dy = myp - cy, dl = Math.hypot(dx, dy) || 1;
    const bow = route.shape === 'ring' ? 34 : 16;
    ctx.strokeStyle = ROUTE_KIND_COLORS[route.kind] + 'e0';
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.quadraticCurveTo(mxp + (dx / dl) * bow, myp + (dy / dl) * bow, pb.x, pb.y);
    ctx.stroke();
  }
  ctx.restore();
  // The Stormheart vortex at the exact centre of the chart.
  drawStormheartVortex(ctx, cx, cy - 128, cy + 150, 74, t, true);
  text(ctx, '⚡ STORMHEART', cx, cy + 8, 25, '#f0e6ff', 'center');
  world.isles.forEach((isle, idx) => {
    const p = chartPoint(isle, cx, cy, scale);
    const b = BIOMES[isle.biome];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(isle.tilt);
    // Top-down atlas disc: rock rim, grass crown seen from above,
    // tree canopies, rooftops and the tower at the centre. Inner
    // rings draw larger — higher isles, closer to the chart reader.
    const gs = isle.ring === 2 ? 0.82 : isle.ring === 1 ? 0.72 : 0.64;
    ctx.scale(gs, gs);
    if (isle.beacon && s.campaign.lit[isle.beacon - 1]) {
      const lg = ctx.createRadialGradient(0, 0, 4, 0, 0, 86);
      lg.addColorStop(0, 'rgba(255,217,77,0.9)'); lg.addColorStop(1, 'rgba(255,217,77,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(0, 0, 86, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(4, 9, 42, 36, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = b.rock;
    ctx.beginPath(); ctx.arc(0, 0, 41, 0, 6.29); ctx.fill();
    ctx.fillStyle = b.grass;
    ctx.beginPath(); ctx.arc(0, -2, 35, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath(); ctx.ellipse(-11, -14, 20, 12, -0.5, 0, 6.29); ctx.fill();
    // Dirt path across the crown.
    ctx.strokeStyle = 'rgba(201,168,106,0.9)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, 14); ctx.quadraticCurveTo(0, 2, 28, -10); ctx.stroke();
    // Tree canopies from above.
    for (const [tx, ty, tr] of [[-22, -16, 11], [24, 12, 9], [-8, 22, 8]]) {
      ctx.fillStyle = isle.biome === 2 ? '#dff4fb' : '#2e7d3a';
      ctx.beginPath(); ctx.arc(tx, ty, tr, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(tx - 3, ty - 3, tr * 0.45, 0, 6.29); ctx.fill();
    }
    // Rooftops on docks and every third isle.
    if (isle.dock || idx % 3 === 1) {
      ctx.fillStyle = '#b84a32';
      ctx.save(); ctx.translate(14, -18); ctx.rotate(0.4); ctx.fillRect(-11, -8, 22, 16); ctx.restore();
      ctx.fillStyle = '#8a5aa0';
      ctx.save(); ctx.translate(-18, 8); ctx.rotate(-0.3); ctx.fillRect(-9, -7, 18, 14); ctx.restore();
    }
    // Tower at the centre; beacon crystal gold lit, red dark.
    ctx.fillStyle = '#c9bfa8';
    ctx.beginPath(); ctx.arc(2, -2, 10, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(70,60,45,0.6)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(2, -2, 10, 0, 6.29); ctx.stroke();
    ctx.fillStyle = isle.beacon ? (s.campaign.lit[isle.beacon - 1] ? '#ffd94d' : '#ff5c5c') : '#ffffff';
    if (isle.beacon) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14; }
    ctx.beginPath();
    ctx.moveTo(2, -13); ctx.lineTo(9, -2); ctx.lineTo(2, 9); ctx.lineTo(-5, -2);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    if (isle.tilt !== 0) {
      ctx.strokeStyle = 'rgba(255,92,92,0.9)'; ctx.lineWidth = 3.4; ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.arc(0, 0, 47, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  });
  // Route name tags on three signature lanes, offset off their arcs.
  for (const route of world.routes) {
    if (!['Rotor Lane', 'Aurora Lane'].includes(route.name)) continue;
    const a = world.isles[route.from], b = world.isles[route.to];
    const pa = chartPoint(a, cx, cy, scale), pb = chartPoint(b, cx, cy, scale);
    text(ctx, route.name, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 20, 17, ROUTE_KIND_COLORS[route.kind], 'center');
  }
  // Labels last, placed radially by the shared atlas layout (the
  // verifier proves zero overlaps at this exact centre and scale),
  // each with a leader line back to its isle.
  for (const lab of chartLabelPositions(world, cx, cy, scale)) {
    ctx.strokeStyle = 'rgba(220,240,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lab.anchorX, lab.anchorY); ctx.lineTo(lab.x, lab.y + 6); ctx.stroke();
    text(ctx, lab.label, lab.x, lab.y + 7, lab.beacon ? 19 : 17,
      lab.beacon ? '#ffd94d' : '#ffffff', 'center');
  }
  // Biome quadrant names in their own quarters of the disc.
  const quadLabels = [
    { name: 'VERDANT MESAS', x: 252, y: 668, c: '#a8ffb0' },
    { name: 'AMBER SPIRES', x: 252, y: 158, c: '#ffcf8a' },
    { name: 'FROST-CLOUD PEAKS', x: 1062, y: 228, c: '#bdf3ff' },
    { name: 'STORMHEART RUINS', x: cx + 252, y: cy + 242, c: '#e3ccff' },
  ];
  for (const q of quadLabels) text(ctx, q.name, q.x, q.y, 22, q.c, 'center');
  // Collapsing cluster callout beside its tilted isle.
  const falling = world.isles.find((i) => i.tilt < -0.1) ?? world.isles[41];
  const fp = chartPoint(falling, cx, cy, scale);
  text(ctx, '⚠ CLUSTER FALLING', fp.x + 96, fp.y + 58, 20, '#ffb0b0', 'center');
  // Courier + wind-skiff marker at its true chart position.
  const pos = s.skiff && (s.mode === 'skiff' || s.skiff.aboard)
    ? { mapX: s.skiff.mapX, mapZ: s.skiff.mapZ }
    : (() => { const n = world.isles.reduce((best, i) => Math.abs(i.x - s.player.x) < Math.abs(best.x - s.player.x) ? i : best, world.isles[0]); return { mapX: n.mapX, mapZ: n.mapZ }; })();
  const px = cx + pos.mapX * scale, py = cy + pos.mapZ * scale;
  ctx.save(); ctx.translate(px, py);
  ctx.fillStyle = '#ff4040'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, '⛵ YOU', px, py - 24, 20, '#ff9a9a', 'center');
  drawWorldMapPanel(ctx, W, H, world, s);
  // Legend, bottom-right in open sky, clear of the disc.
  panel(ctx, W - 384, H - 132, 356, 104, 0.66);
  text(ctx, '— gold dock runs · cyan gates', W - 364, H - 92, 21, '#ffe6b0');
  text(ctx, '— pink beacon ring · violet storm', W - 364, H - 60, 21, '#e3ccff');
  text(ctx, 'M closes chart · V boards the skiff', W - 364, H - 30, 19, '#bdf3ff', 'left', 600);
}
