// Wind-Skiff vehicle: the courier's wing-sailed sky boat, and the way
// the radial archipelago is actually crossed. On foot you walk the
// docks and work the bench; aboard the skiff you steer a heading, trim
// the wing-sails to the wind, burn windcell charge on boost, and ride
// thermals between rings. Cargo weight, weather and the angle between
// heading and wind all bite: a tailwind gale flies, a headwind ion
// storm crawls and shakes the rigging loose. Pure logic — the headless
// verifier sails it without a browser.

export const SKIFF_CRUISE_KNOTS = 34;
export const SKIFF_BOOST_KNOTS = 58;
export const SKIFF_TURN_DEG_PER_SEC = 46;

export function createWindSkiff(dockIsle) {
  return {
    // Chart position (mapX/mapZ) + side-view travel position (x/y).
    mapX: dockIsle ? dockIsle.mapX : 0,
    mapZ: dockIsle ? dockIsle.mapZ : 0,
    x: dockIsle ? dockIsle.x - 330 : 0,
    y: dockIsle ? dockIsle.y + 30 : 0,
    alt: dockIsle ? dockIsle.alt : 1200,
    headingDeg: 0, // chart heading, 0 = east, clockwise (mapZ south)
    speedKnots: 0,
    sailTrim: 0.6, // 0 furled .. 1 full wing
    boostCharge: 100, // windcell charge, refilled at docks / thermals
    boosting: false,
    aboard: false,
    mooredAt: dockIsle ? dockIsle.id : null,
    cargoWeight: 0,
    riggingStress: 0, // ion storms shake it; 100 = sail tears
    bankDeg: 0,
    wake: 0,
  };
}

// Board from the pier / step ashore. Boarding casts off the mooring
// lines; disembarking only works moored at a dock, so the courier
// always ends a voyage on foot at a market pier, parcel in hand.
export function boardWindSkiff(skiff) {
  if (skiff.aboard) return { ok: false, reason: 'already aboard' };
  skiff.aboard = true;
  const castOffFrom = skiff.mooredAt;
  skiff.mooredAt = null;
  skiff.sailTrim = Math.max(skiff.sailTrim, 0.6);
  return { ok: true, castOffFrom };
}

export function moorWindSkiff(skiff, dockIsle) {
  if (!dockIsle || !dockIsle.dock) return { ok: false, reason: 'no dock here' };
  skiff.mooredAt = dockIsle.id;
  skiff.speedKnots = 0;
  skiff.boosting = false;
  skiff.boostCharge = 100; // dock hands swap in fresh windcells
  skiff.riggingStress = Math.max(0, skiff.riggingStress - 60);
  skiff.mapX = dockIsle.mapX;
  skiff.mapZ = dockIsle.mapZ;
  return { ok: true, dock: dockIsle.name };
}

export function disembarkWindSkiff(skiff) {
  if (!skiff.aboard) return { ok: false, reason: 'not aboard' };
  if (skiff.mooredAt === null) return { ok: false, reason: 'moor at a dock first' };
  skiff.aboard = false;
  skiff.sailTrim = 0.25;
  return { ok: true, atDock: skiff.mooredAt };
}

// How well the wing-sails bite: best on a broad reach (wind across the
// stern quarter), worst dead into the wind, where the skiff must tack.
export function sailEfficiency(headingDeg, windDirectionDeg) {
  const rel = Math.abs(((headingDeg - windDirectionDeg) % 360 + 540) % 360 - 180);
  // rel 180 = running with the wind, rel 0 = straight into it.
  if (rel < 32) return 0.22; // in irons
  return 0.45 + 0.55 * Math.sin((rel / 180) * Math.PI * 0.82);
}

export function windHeadingDeg(wind) {
  // The wind field blows east (+1) in fair weather, west (-1) in gales.
  return wind && wind.direction < 0 ? 180 : 0;
}

// One sailing step. input: { steer -1..1, trim -1..1, boost, climb }
// wind: simulateWindField() output. weather: clear|thermal|gale|ion.
// contract: the active courier contract (its weight slows the boat,
// its deadline is why boost exists) or null.
export function sailWindSkiff(skiff, input, wind, weather, dt, contract = null) {
  if (!skiff.aboard) return skiff;
  skiff.cargoWeight = contract ? contract.weight : 0;

  // Steering: the rudder only bites with way on the boat.
  const steerAuthority = 0.35 + Math.min(1, skiff.speedKnots / SKIFF_CRUISE_KNOTS) * 0.65;
  skiff.headingDeg = ((skiff.headingDeg + (input.steer ?? 0) * SKIFF_TURN_DEG_PER_SEC * steerAuthority * dt) % 360 + 360) % 360;
  skiff.bankDeg += (((input.steer ?? 0) * -14) - skiff.bankDeg) * Math.min(1, dt * 3);

  // Sail trim chases the courier's hand on the sheet.
  skiff.sailTrim = Math.max(0.1, Math.min(1, skiff.sailTrim + (input.trim ?? 0) * dt * 0.9));

  // Boost burns windcell charge; thermals and docks refill it.
  skiff.boosting = Boolean(input.boost) && skiff.boostCharge > 0;
  if (skiff.boosting) skiff.boostCharge = Math.max(0, skiff.boostCharge - dt * 16);
  else if (weather === 'thermal') skiff.boostCharge = Math.min(100, skiff.boostCharge + dt * 7);

  const eff = sailEfficiency(skiff.headingDeg, windHeadingDeg(wind));
  const weatherFactor = { clear: 1, thermal: 1.12, gale: 1.28, ion: 0.72 }[weather] ?? 1;
  const cargoFactor = 1 - Math.min(0.34, skiff.cargoWeight * 0.045);
  const windFactor = 0.55 + (wind ? wind.knots : 10) / 42;
  let target = SKIFF_CRUISE_KNOTS * skiff.sailTrim * eff * weatherFactor * cargoFactor * windFactor;
  if (skiff.boosting) target = Math.max(target, SKIFF_BOOST_KNOTS * cargoFactor);
  // Ion storms shake the rigging; a torn sail halves drive until moored.
  if (weather === 'ion') skiff.riggingStress = Math.min(100, skiff.riggingStress + dt * 9);
  else skiff.riggingStress = Math.max(0, skiff.riggingStress - dt * 3);
  if (skiff.riggingStress >= 100) target *= 0.5;

  const accel = target > skiff.speedKnots ? 11 : 16;
  skiff.speedKnots += Math.max(-accel * dt, Math.min(accel * dt, target - skiff.speedKnots));

  // Integrate over the radial chart; climb trades speed for altitude.
  const pxPerSec = skiff.speedKnots * 15.5;
  const rad = (skiff.headingDeg * Math.PI) / 180;
  skiff.mapX += Math.cos(rad) * pxPerSec * dt;
  skiff.mapZ += Math.sin(rad) * pxPerSec * dt;
  const climb = (input.climb ?? 0) * 130 + (weather === 'thermal' ? 46 : 0) - (weather === 'ion' ? 30 : 0);
  skiff.alt = Math.max(420, Math.min(2600, skiff.alt + climb * dt));
  skiff.wake = Math.min(1, skiff.speedKnots / SKIFF_BOOST_KNOTS);
  return skiff;
}

// Side-view velocity the main loop flies the skiff (and courier) with:
// chart heading east/west becomes travel direction, knots become px/s.
export function skiffTravelVelocity(skiff) {
  const rad = (skiff.headingDeg * Math.PI) / 180;
  return {
    vx: Math.cos(rad) * skiff.speedKnots * 15.5,
    facing: Math.cos(rad) >= 0 ? 1 : -1,
    knots: Math.round(skiff.speedKnots),
  };
}

// Distance still to sail to a dock/beacon isle, in chart metres — the
// number the quest tracker counts down while under sail.
export function skiffDistanceMeters(skiff, isle) {
  return Math.round(Math.hypot(isle.mapX - skiff.mapX, isle.mapZ - skiff.mapZ) / 4);
}

// Can this contract be made under sail before its deadline? The board
// prices limits for the skiff; on foot and gliding alone it is a gamble.
export function contractSailable(skiff, contract, weather) {
  const cruise = weather === 'ion' ? 19 : weather === 'gale' ? 41 : 33;
  const etaSeconds = contract.routeMeters / (cruise * 3.9);
  return { etaSeconds: Math.round(etaSeconds), inTime: etaSeconds < contract.limit };
}
