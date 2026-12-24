// Wind-tether physics: fire a glowing anchor line at a tower or cliff,
// swing on it like a pendulum with real momentum, release at the top of
// the arc and the swing becomes a throw. Winching shortens the rope.

export const GRAVITY = 980;

export function fireWindTether(player, anchor, maxRange) {
  const dist = Math.hypot(anchor.x - player.x, anchor.y - player.y);
  if (dist > maxRange) return null;
  return { ax: anchor.x, ay: anchor.y, length: Math.max(90, dist), kind: anchor.kind ?? 'cliff', overload: 0 };
}

export function swingOnWindTether(player, tether, dt, windPush = 0, winching = false) {
  player.vy += GRAVITY * dt;
  player.vx += windPush * dt;
  if (winching) tether.length = Math.max(80, tether.length - 240 * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Rope constraint: keep the courier on the circle, kill the radial part
  // of velocity so gravity converts fall into swing speed (momentum kept).
  let dx = player.x - tether.ax;
  let dy = player.y - tether.ay;
  const d = Math.hypot(dx, dy) || 1;
  if (d > tether.length) {
    dx /= d; dy /= d;
    player.x = tether.ax + dx * tether.length;
    player.y = tether.ay + dy * tether.length;
    const radial = player.vx * dx + player.vy * dy;
    if (radial > 0) { player.vx -= radial * dx; player.vy -= radial * dy; }
  }
  return player;
}

export function releaseTetherThrow(player, tether) {
  // Releasing at speed throws the courier: a small boost along travel makes
  // well-timed releases feel earned without breaking the physics.
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 40) {
    player.vx *= 1.12;
    player.vy *= 1.12;
  }
  return { thrown: speed > 260, speed: Math.round(speed) };
}

export function tetherOverloadStep(tether, weather, dt, hasRod) {
  if (!tether) return 0;
  if (weather === 'ion') tether.overload = Math.min(100, tether.overload + dt * (hasRod ? 4 : 26));
  else tether.overload = Math.max(0, tether.overload - dt * 18);
  return tether.overload;
}

export function fallRespawn(player, dockIsle, cargo) {
  // Falling into the cloud sea: wake at the last dock, half the loose
  // cargo scattered to the winds, a bruise for the lesson.
  const lost = {};
  for (const k of Object.keys(cargo)) {
    lost[k] = Math.floor(cargo[k] / 2);
    cargo[k] -= lost[k];
  }
  player.x = dockIsle.x;
  player.y = dockIsle.y - 30;
  player.vx = 0; player.vy = 0;
  player.hp = Math.max(20, player.hp - 12);
  return lost;
}
