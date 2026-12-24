// Sky-Manta flocks: broad-winged sky rays nesting on three isles. They
// circle their roost, dive at couriers who cross the nest, and scatter
// from a lit Storm Lantern. Clearing a nest pays out in silk and rank.

export function spawnMantaFlock(isle, count = 5) {
  const flock = [];
  for (let i = 0; i < count; i++) {
    flock.push({
      homeX: isle.x, homeY: isle.y - 190,
      x: isle.x + Math.cos(i * 1.26) * 210,
      y: isle.y - 190 + Math.sin(i * 1.26) * 70,
      vx: 0, vy: 0,
      phase: i * 1.26,
      hp: 2,
      state: 'circle',
    });
  }
  return flock;
}

export function updateMantaFlock(flock, player, dt, t, lanternLit) {
  let hits = 0;
  for (const m of flock) {
    if (m.hp <= 0) continue;
    const dx = player.x - m.x, dy = player.y - m.y;
    const dist = Math.hypot(dx, dy);
    const aggro = dist < 430 && !lanternLit;
    m.state = aggro ? 'dive' : 'circle';
    if (aggro) {
      m.vx += (dx / (dist || 1)) * 340 * dt;
      m.vy += (dy / (dist || 1)) * 340 * dt;
    } else {
      const orbitX = m.homeX + Math.cos(t * 0.5 + m.phase) * 230;
      const orbitY = m.homeY + Math.sin(t * 0.5 + m.phase) * 76;
      m.vx += (orbitX - m.x) * 1.6 * dt;
      m.vy += (orbitY - m.y) * 1.6 * dt;
    }
    m.vx *= 0.985; m.vy *= 0.985;
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (dist < 46) { hits++; m.vx = -m.vx * 1.4; m.vy = -220; }
  }
  return hits;
}

export function nestCleared(flock) {
  return flock.every((m) => m.hp <= 0);
}
