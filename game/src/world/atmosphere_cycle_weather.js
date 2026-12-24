// Atmosphere: a full day cycle and four weathers with real flight effects.
// The Stormheart approaches one day at a time, so late-game skies darken,
// winds harden and Ion Storms roll in over the ruins.

export const WEATHERS = {
  clear: { id: 'clear', label: 'CLEAR DRAFT', storm: 0 },
  thermal: { id: 'thermal', label: 'GOLDEN THERMAL', storm: 0.1 },
  gale: { id: 'gale', label: 'GALE', storm: 0.45 },
  ion: { id: 'ion', label: 'ION STORM', storm: 1 },
};

export function weatherForDayHour(day, hour, biome = 0) {
  if (biome === 3 && (hour >= 19 || hour < 5)) return 'ion';
  if (day >= 3 && hour >= 15 && hour < 19) return 'gale';
  if (hour >= 10 && hour < 17) return 'thermal';
  if (day >= 2 && hour >= 18) return 'gale';
  return 'clear';
}

export function advanceAtmosphere(state, dtSeconds) {
  // One game day lasts four real minutes; the sky visibly turns while flying.
  state.hour += dtSeconds / 10;
  if (state.hour >= 24) { state.hour -= 24; state.day += 1; }
  return state;
}

export function formatClock(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function skyPalette(hour, weather) {
  if (weather === 'ion') return { top: '#141a38', mid: '#2b2a55', low: '#4a3a6b', cloud: '#3d4470', cloudLit: '#8f7fd6', sun: '#cfd8ff', dark: 0.85 };
  if (hour < 5.5 || hour >= 20) return { top: '#101735', mid: '#24305e', low: '#4a4478', cloud: '#39406e', cloudLit: '#7d86b8', sun: '#e8ecff', dark: 0.8 };
  if (hour < 8) return { top: '#3d6fb8', mid: '#e8a06a', low: '#ffd9a0', cloud: '#f7c98b', cloudLit: '#fff0d0', sun: '#ffe9b0', dark: 0.15 };
  if (hour < 16.5) return { top: '#2e7fd6', mid: '#7ec3ee', low: '#ffe3ae', cloud: '#ffffff', cloudLit: '#fff6dd', sun: '#fff3b0', dark: 0 };
  if (hour < 19.5) return { top: '#35539e', mid: '#e07a4a', low: '#ffc46b', cloud: '#f2a65e', cloudLit: '#ffe6b0', sun: '#ffb347', dark: 0.25 };
  return { top: '#1c2450', mid: '#5a4478', low: '#c96a5e', cloud: '#6b5570', cloudLit: '#e8a37c', sun: '#ff9a5c', dark: 0.6 };
}

export function stormPressure(day, beaconsLit) {
  // Days left before the Stormheart swallows the archipelago; each lit
  // beacon buys the sky another day.
  return Math.max(0, 5 + beaconsLit - day);
}

export function lightningStrikeChance(weather, tethered, hasRod) {
  if (weather !== 'ion' || !tethered) return 0;
  return hasRod ? 0.02 : 0.34;
}
