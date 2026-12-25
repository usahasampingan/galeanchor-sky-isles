// Sky-isles renderer: layered parallax over a sea of clouds — far isle
// silhouettes, the Stormheart pillar on the horizon, windmill towers,
// market docks, wind ribbons and the red-cloaked courier mid-swing.
// Everything is procedural canvas; landmarks stay readable at thumbnail size.

import { BIOMES, seededRandom } from '../world/sky_isles_worldgen.js';
import { skyPalette } from '../world/atmosphere_cycle_weather.js';
import { windRibbonPoints } from '../world/wind_field_simulation.js';
import { cloakPose } from '../player/thermal_glide_controller.js';
import { drawHudCompassQuestTracker, drawWorkbenchPanel, drawWorldMapPanel, panel, text } from '../ui/hud_compass_quest_tracker.js';
import { ROUTE_KIND_COLORS } from '../world/sky_atlas_routes.js';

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
  drawCourier(ctx, s.player.x - cam.x + W / 2, s.player.y - cam.y + H / 2, s, t);
  drawWindRibbons(ctx, W, H, s, cam, t);
  drawParticles(ctx, s, cam);
  drawCloudSea(ctx, W, H, cam, pal, t);
  drawForegroundCliffs(ctx, W, H, cam, pal);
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
  // The villain of the sky: a rotating storm column on the horizon that
  // looms larger every day the beacons stay dark.
  const px = Math.min(W * 0.9, Math.max(W * 0.7, W * 0.9 - (world.stormheart.x - cam.x) * 0.004));
  const baseY = H * 0.94;
  const topY = H * (0.30 - s.day * 0.035);
  const wHalf = 66 + s.day * 13;
  ctx.save();
  const g = ctx.createLinearGradient(px - wHalf, 0, px + wHalf, 0);
  g.addColorStop(0, 'rgba(58,52,96,0)');
  g.addColorStop(0.5, s.weather === 'ion' ? 'rgba(70,50,130,0.92)' : 'rgba(58,52,96,0.72)');
  g.addColorStop(1, 'rgba(58,52,96,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(px - wHalf * 0.45, topY);
  for (let i = 0; i <= 10; i++) {
    const yy = topY + (baseY - topY) * (i / 10);
    ctx.lineTo(px - wHalf * (0.45 + i * 0.075) + Math.sin(t * 1.6 + i * 1.4) * 15, yy);
  }
  for (let i = 10; i >= 0; i--) {
    const yy = topY + (baseY - topY) * (i / 10);
    ctx.lineTo(px + wHalf * (0.45 + i * 0.075) + Math.cos(t * 1.4 + i * 1.2) * 15, yy);
  }
  ctx.closePath(); ctx.fill();
  // Spiral bands + crackling core.
  ctx.strokeStyle = 'rgba(199,146,255,0.55)'; ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const yy = topY + 40 + i * ((baseY - topY) / 5.4);
    ctx.beginPath();
    ctx.ellipse(px + Math.sin(t * 2 + i * 2) * 12, yy, wHalf * (0.5 + i * 0.13), 17, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  if (Math.sin(t * 9) > 0.55) drawLightningBolt(ctx, px + Math.sin(t * 31) * 30, topY + 30, px - 24, baseY - 130, '#cfe9ff', 3.5);
  // Label rides the pillar top, but never slides under the HUD: the
  // quest panel ends at y=134 (the ion tether warning at y=200), so
  // the label baseline is clamped clear of both, on a dark pill so it
  // stays readable over isles. With the workbench open the panel owns
  // the right side, so the label steps aside instead of hiding behind it.
  if (!s.benchOpen) {
    const hudClearY = s.tether && s.weather === 'ion' ? 234 : 168;
    const labelY = Math.max(topY - 16, hudClearY);
    panel(ctx, px - 94, labelY - 31, 188, 42, 0.42);
    text(ctx, 'STORMHEART', px, labelY, 24, '#e3ccff', 'center');
  }
  ctx.restore();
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
  if (isle.dock) drawMarketDock(ctx, isle, t, pal);
  if (isle.nest) drawMantaNest(ctx, w * 0.32, -14, t);
  // Beacon / windmill tower — the landmark every route bends toward.
  drawBeaconTower(ctx, isle, w * 0.18, -8, s, t, pal);
  // Name banner for docks and beacons (landmarks pull the eye forward).
  if ((isle.dock || isle.beacon) && sx > 170 && sx < 1110) {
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

function drawMarketDock(ctx, isle, t, pal) {
  const w = isle.w;
  // Pier reaching off the cliff with a moored sky-skiff.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-w / 2 - 128, -6, 150, 12);
  for (let i = 0; i < 4; i++) ctx.fillRect(-w / 2 - 118 + i * 38, 4, 9, 52);
  ctx.save();
  ctx.translate(-w / 2 - 96, 44 + Math.sin(t * 1.3) * 7);
  ctx.fillStyle = '#8a4a2c';
  ctx.beginPath(); ctx.moveTo(-62, 0); ctx.quadraticCurveTo(0, 34, 66, -4); ctx.lineTo(48, -18); ctx.lineTo(-46, -16); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5c4028'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -92); ctx.stroke();
  ctx.fillStyle = '#f7ecd4';
  ctx.beginPath(); ctx.moveTo(3, -90); ctx.quadraticCurveTo(46, -58, 4, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63c2e';
  ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(34, -86 + Math.sin(t * 6) * 3); ctx.lineTo(0, -76); ctx.closePath(); ctx.fill();
  ctx.restore();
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
    const g = ctx.createLinearGradient(0, -h - 620, 0, -h);
    g.addColorStop(0, 'rgba(255,205,64,0)'); g.addColorStop(1, 'rgba(255,205,64,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-17, -h - 8); ctx.lineTo(-44, -h - 620); ctx.lineTo(44, -h - 620); ctx.lineTo(17, -h - 8);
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
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * 1.28, 1.28);
    ctx.fillStyle = m.state === 'dive' ? '#7a55c0' : '#8a6fd6';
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
  const px = s.player.x - cam.x + 640, py = s.player.y - cam.y + 400;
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
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((p.facing >= 0 ? 1 : -1) * 1.24, 1.24);
  ctx.rotate(pose.tilt * 0.55);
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
  // Legs trailing in the dive.
  ctx.strokeStyle = '#24344c'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  const kick = Math.sin(t * 7) * (p.grounded ? 8 : 4);
  ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(-16, 34 + kick); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(20, 36 - kick); ctx.stroke();
  ctx.fillStyle = '#5c4028';
  ctx.beginPath(); ctx.ellipse(-19, 38 + kick, 10, 6, 0.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(24, 40 - kick, 10, 6, 0.2, 0, 6.29); ctx.fill();
  // Arm reaching for the tether line.
  ctx.strokeStyle = '#e8483a'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(12, -40);
  ctx.lineTo(s.tether ? 44 : 34, s.tether ? -58 : -16 + Math.sin(t * 5) * 5);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(s.tether ? 46 : 36, s.tether ? -60 : -14, 8, 0, 6.29); ctx.fill();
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
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1c3a66'); g.addColorStop(0.6, '#3d6fb8'); g.addColorStop(1, '#e8a06a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Haze isles behind the chart so the atlas sky is never empty.
  drawFarIsles(ctx, W, H, world, { x: 2600, y: -140 }, null);
  text(ctx, `GALEANCHOR · SKY CHART — ${world.isles.length} ISLES · ${world.routes.length} SKY-ROUTES`, 34, 52, 33, '#ffd94d');
  const mx = (x) => 70 + (x / world.width) * (W - 140);
  const my = (y) => 455 + y * 0.27;
  // Cloud sea strip.
  for (let i = 0; i < 16; i++) cloudPuff(ctx, 60 + i * 82, H - 56 + (i % 3) * 16, 74, '#ffe6b0', 0.9);
  // The 18 named sky-routes of the atlas, arcing between their isles
  // and coloured by kind — the same lines the buoys mark in the sky.
  ctx.save();
  ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  for (const route of world.routes) {
    const a = world.isles[route.from], b = world.isles[route.to];
    ctx.strokeStyle = ROUTE_KIND_COLORS[route.kind] + 'd9';
    ctx.beginPath();
    ctx.moveTo(mx(a.x), my(a.y) - 16);
    ctx.quadraticCurveTo(mx(route.midX), my(route.midY) - 64, mx(b.x), my(b.y) - 16);
    ctx.stroke();
  }
  ctx.restore();
  world.isles.forEach((isle, idx) => {
    const x = mx(isle.x), y = my(isle.y), b = BIOMES[isle.biome];
    ctx.save(); ctx.translate(x, y); ctx.rotate(isle.tilt);
    // 48 isles share the chart width, so each glyph is drawn at atlas
    // scale — crown, trees, house and tower still read as an isle.
    ctx.scale(0.72, 0.82);
    if (isle.beacon && s.campaign.lit[isle.beacon - 1]) {
      const lg = ctx.createLinearGradient(0, -240, 0, 0);
      lg.addColorStop(0, 'rgba(255,205,64,0)'); lg.addColorStop(1, 'rgba(255,205,64,0.85)');
      ctx.fillStyle = lg; ctx.fillRect(-9, -240, 18, 240);
    }
    // Wide flat crown, short tapering underside — an isle, not a top.
    ctx.fillStyle = b.rock;
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.quadraticCurveTo(-38, 20, -10, 30);
    ctx.quadraticCurveTo(0, 36, 12, 29);
    ctx.quadraticCurveTo(38, 19, 44, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-34, 13); ctx.quadraticCurveTo(0, 22, 34, 13); ctx.stroke();
    ctx.fillStyle = b.grass;
    ctx.beginPath(); ctx.ellipse(0, -3, 45, 12, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.ellipse(-12, -7, 24, 6, 0, 0, 6.29); ctx.fill();
    // Mini trees on every isle, a mini house on every third.
    ctx.fillStyle = '#2e7d3a';
    ctx.beginPath(); ctx.arc(-26, -16, 9, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(28, -14, 7.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5c4028'; ctx.fillRect(-28, -12, 4, 9); ctx.fillRect(26.4, -11, 3.4, 8);
    if (idx % 3 === 1) {
      ctx.fillStyle = '#f2e2c4'; ctx.fillRect(12, -22, 17, 15);
      ctx.fillStyle = '#b84a32';
      ctx.beginPath(); ctx.moveTo(9, -21); ctx.lineTo(20.5, -32); ctx.lineTo(32, -21); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd94d'; ctx.fillRect(18, -17, 5, 6);
    }
    ctx.fillStyle = '#c9bfa8'; ctx.fillRect(-4, -40, 8, 38);
    ctx.fillStyle = isle.beacon ? (s.campaign.lit[isle.beacon - 1] ? '#ffd94d' : '#ff5c5c') : '#ffffff';
    ctx.beginPath(); ctx.arc(0, -46, isle.beacon ? 8 : 4.5, 0, 6.29); ctx.fill();
    ctx.restore();
  });
  // Route name tags on the short-named lanes, sitting above their arcs.
  for (const route of world.routes) {
    if (!['Rotor Lane', 'Aurora Lane', 'Pilgrim Road'].includes(route.name)) continue;
    text(ctx, route.name, mx(route.midX), my(route.midY) - 66, 17, ROUTE_KIND_COLORS[route.kind], 'center');
  }
  // Labels last so no isle paints over a neighbour's name. Beacon names
  // ride above their towers in gold; dock names stagger over two rows
  // below, so the thirteen labels never share a line with a rival.
  let dockRow = 0;
  for (const isle of world.isles) {
    if (isle.beacon) {
      text(ctx, `BEACON #${isle.beacon}`, mx(isle.x), my(isle.y) - 52, 18, '#ffd94d', 'center');
    } else if (isle.dock) {
      const dy = 46 + (dockRow % 2) * 28;
      dockRow++;
      text(ctx, isle.name, mx(isle.x), my(isle.y) + dy, 17, '#ffffff', 'center');
    }
  }
  // Biome labels along the top, clear of the stats panel.
  const biomeX = [0.13, 0.38, 0.62, 0.86];
  BIOMES.forEach((b, i) => text(ctx, b.name.toUpperCase(), W * biomeX[i], 82, 23, '#ffffff', 'center'));
  // Collapsing cluster callout, under its tilted isle.
  const falling = world.isles.find((i) => i.tilt < -0.1) ?? world.isles[41];
  text(ctx, '⚠ CLUSTER FALLING', mx(falling.x), my(falling.y) + 104, 21, '#ffb0b0', 'center');
  // Player marker.
  const px = mx(s.player.x), py = my(s.player.y);
  ctx.fillStyle = '#ff4040';
  ctx.beginPath(); ctx.arc(px, py - 14, 10, 0, 6.29); ctx.fill();
  text(ctx, 'YOU', px, py - 34, 20, '#ff8080', 'center');
  drawWorldMapPanel(ctx, W, H, world, s);
  panel(ctx, 30, H - 118, 700, 88, 0.66);
  text(ctx, `${world.routes.length} named sky-routes · gold dock runs · cyan thermal lanes`, 50, H - 76, 23, '#ffe6b0');
  text(ctx, 'M closes chart · tether the towers, glide the thermals', 50, H - 42, 21, '#bdf3ff', 'left', 600);
}
