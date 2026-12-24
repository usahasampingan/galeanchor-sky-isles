// Thermal glide controller: the red cloak opens into a wing while falling.
// Gliding trades height for distance, thermals buy the height back, and
// frost air over the high peaks drains stamina twice as fast.

import { GRAVITY } from './wind_tether_swing_physics.js';

export function glideStep(player, dt, input, wind, lift, gear = {}) {
  const wing = gear.gliderCloth ? 0.72 : 1;
  const gliding = input.glide && player.vy > -340 && player.stamina > 0;
  if (gliding) {
    // The wing seeks its sink rate; a thermal column shifts that target
    // upward, so strong lift becomes a genuine climb (capped, not a rocket).
    const sink = 118 * wing;
    const targetVy = Math.max(-300, sink - lift * 0.62);
    player.vy += (targetVy - player.vy) * Math.min(1, dt * 2.6);
    const cruise = (input.move !== 0 ? input.move : player.facing) * 330;
    player.vx += (cruise - player.vx) * Math.min(1, dt * 1.6);
    const drain = (input.biome === 2 ? 13 : 6.5) * (gear.thermalBooster ? 0.55 : 1);
    player.stamina = Math.max(0, player.stamina - drain * dt);
    if (lift > 120) player.stamina = Math.min(100, player.stamina + 9 * dt);
  } else {
    player.vy += GRAVITY * dt;
  }
  player.vx += wind.push * dt * (gliding ? 1 : 0.35);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.gliding = gliding;
  return gliding;
}

export function groundStep(player, dt, input, onGround) {
  const speed = 265;
  if (onGround) {
    player.vx = input.move * speed;
    if (input.move !== 0) player.facing = input.move;
    player.stamina = Math.min(100, player.stamina + 26 * dt);
    if (input.jump) { player.vy = -560; player.grounded = false; }
  } else if (input.move !== 0) {
    player.vx += input.move * 620 * dt;
    player.facing = input.move;
  }
  player.vx = Math.max(-980, Math.min(980, player.vx));
  player.vy = Math.min(1050, player.vy);
  return player;
}

export function cloakPose(player) {
  // Pose numbers the renderer turns into the diving red-cloak silhouette.
  const speed = Math.hypot(player.vx, player.vy);
  return {
    tilt: Math.max(-0.9, Math.min(0.9, Math.atan2(player.vy, Math.abs(player.vx) + 60) * (player.facing >= 0 ? 1 : -1) * 0.8)),
    flare: player.gliding ? 1 : Math.min(0.75, speed / 900),
    speed: Math.round(speed),
  };
}
