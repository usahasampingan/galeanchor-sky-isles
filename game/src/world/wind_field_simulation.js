// Wind field: global shear from weather and hour, plus rising thermal
// columns between isles. Gliding and tether swings both read this field,
// so a Golden Thermal afternoon genuinely flies differently from a gale.

export function simulateWindField(weather, hour, day) {
  const diurnal = Math.sin(((hour - 6) / 24) * Math.PI * 2);
  const base = { clear: 9, thermal: 13, gale: 28, ion: 34 }[weather] ?? 10;
  const knots = Math.max(2, Math.round(base + diurnal * 5 + day * 1.5));
  const direction = weather === 'gale' || weather === 'ion' ? -1 : 1;
  return {
    knots,
    direction,
    // Horizontal push in px/s^2 applied to airborne bodies.
    push: direction * knots * 1.15,
    thermalBoost: weather === 'thermal' ? 1.7 : weather === 'ion' ? 0.55 : 1,
    turbulence: weather === 'ion' ? 1 : weather === 'gale' ? 0.6 : 0.15,
  };
}

export function thermalLiftAt(world, wind, px, py) {
  let lift = 0;
  for (const t of world.thermals) {
    const dx = Math.abs(px - t.x);
    if (dx < t.r && py > t.y - 760 && py < t.y + 240) {
      const falloff = 1 - dx / t.r;
      lift = Math.max(lift, falloff * 330 * t.strength * wind.thermalBoost);
    }
  }
  return lift;
}

export function windRibbonPoints(x, y, t, length = 340, curl = 46) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const s = i / 24;
    pts.push({
      x: x + s * length,
      y: y - Math.sin(s * Math.PI) * curl + Math.sin(s * 9 - t * 3.2) * 9 * s,
    });
  }
  return pts;
}

export function compassHeading(vx, vy) {
  const deg = ((Math.atan2(vx, -vy) * 180) / Math.PI + 360) % 360;
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return { deg: Math.round(deg), name: names[Math.round(deg / 45) % 8] };
}

export function altitudeMeters(py, cloudSeaY) {
  return Math.max(0, Math.round((cloudSeaY - py) * 1.35));
}
