// What a planet is like beyond what data/worlds.json holds: its shape, how it leans and turns, its air, its rings.
// Kilometres, and the sheet each number was read from. Nothing here is a guess unless it says so.
//
//   pole     where its north pole points, right ascension and declination in degrees.
//   spin     where its line of longitude 0 was at noon on 1 January 2000, and how far it turns in a day, in degrees:
//            `W` in the IAU's report on how planets turn (Archinal and others 2018, doi 10.1007/s10569-017-9805-5).
//   air      `thins`: how many kilometres up it takes to thin by e. `bars`: how thick it is at height nought, which is
//            the ground, or the level of one bar where there is no ground or none that can be reached.
const SHEET = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/', READ = 'read 2026-12-30';
/** The world whose air tuning.world.air is written for; the others follow from it by one rule (airOf in worlds.js). */
export const YARDSTICK = 'Saturn';

export const WORLD_FACTS = {
  Mercury: {
    kind: 'bare', equator: 2440.5, poles: 2438.3, mean: 2439.7, pole: { ra: 281.01, dec: 61.414 }, spin: { at: 329.5988, perDay: 6.1385108 }, air: { thins: 0, bars: 0 }, rings: [], albedo: {}, source: `${SHEET}mercuryfact.html, ${READ}`,
  },
  Venus: {
    // 92 bars at the ground. What is seen from outside, and what a ship meets first, is cloud, so its height is counted from one bar, as at the giants.
    kind: 'cloud', equator: 6051.8, poles: 6051.8, mean: 6051.8, pole: { ra: 272.76, dec: 67.16 }, spin: { at: 160.2, perDay: -1.4813688 }, air: { thins: 15.9, bars: 1 }, rings: [], albedo: {}, source: `${SHEET}venusfact.html, ${READ}`,
  },
  Earth: {
    // The IAU's later reports leave Earth to others; this is from the one for 2009, and agrees with sidereal time.
    kind: 'earth', equator: 6378.137, poles: 6356.752, mean: 6371, pole: { ra: 0, dec: 90 }, spin: { at: 190.147, perDay: 360.9856235 }, air: { thins: 8.5, bars: 1.014 }, rings: [], albedo: { Moon: 0.12 },
    source: `${SHEET}earthfact.html, ${READ}`, moonSource: `${SHEET}moonfact.html, ${READ}`,
  },
  Mars: {
    // Its turning is from the report for 2009, which has it about the same pole as the sheet.
    kind: 'mars', equator: 3396.2, poles: 3376.2, mean: 3389.5, pole: { ra: 317.681, dec: 52.887 }, spin: { at: 176.63, perDay: 350.89198226 }, air: { thins: 11, bars: 0.00636 }, rings: [],
    // Its two moons are not in data/worlds.json. The middle one of each one's three half-widths.
    moons: [{ name: 'Phobos', radius: 11.4, far: 9378 }, { name: 'Deimos', radius: 6, far: 23459 }], albedo: { Phobos: 0.07, Deimos: 0.08 }, source: `${SHEET}marsfact.html, ${READ}`, moonSource: `${SHEET}marsfact.html, ${READ}`,
  },
  Jupiter: {
    kind: 'jupiter', equator: 71492, poles: 66854, mean: 69911, pole: { ra: 268.057, dec: 64.495 }, spin: { at: 284.95, perDay: 870.536 }, air: { thins: 27, bars: 1 }, source: `${SHEET}jupiterfact.html, ${READ}`,
    // All of it dust, too thin to feel.
    rings: [
      { name: 'Halo', from: 89400, to: 123000, thick: 3e-6 },
      { name: 'Main', from: 123000, to: 128940, thick: 5e-6 },
      { name: 'Amalthea', from: 128940, to: 181350, thick: 1e-7 },
      { name: 'Thebe', from: 181350, to: 221900, thick: 1e-7 },
    ],
    ringSource: `${SHEET}jupringfact.html, ${READ}`, albedo: { Io: 0.62, Europa: 0.68, Ganymede: 0.44, Callisto: 0.19 }, moonSource: `${SHEET}joviansatfact.html, ${READ}`,
  },
  Saturn: {
    kind: 'saturn', equator: 60268, poles: 54364, mean: 58232, pole: { ra: 40.589, dec: 83.537 }, spin: { at: 38.9, perDay: 810.7939024 }, air: { thins: 59.5, bars: 1 }, source: `${SHEET}saturnfact.html, ${READ}`,
    // `thick` is optical depth: 1 stops all but a third of the light going straight through. Where the sheet gives
    // a range its middle is used. A ship meets the same ice the light does.
    rings: [
      { name: 'D', from: 66900, to: 74510, thick: 1e-5 },
      { name: 'C', from: 74658, to: 91975, thick: 0.2 },
      { name: 'B', from: 91975, to: 117507, thick: 1.45 },
      { name: 'Cassini Division', from: 117507, to: 122340, thick: 0.05 },
      { name: 'A', from: 122340, to: 133410, thick: 0.7 },
      // The sheet gives only where the Encke gap begins. The moon Pan (133,583 km) keeps it open from its middle, so it ends as far beyond Pan.
      { name: 'Encke gap', from: 133410, to: 133756, thick: 0, estimated: true },
      { name: 'A', from: 133756, to: 136780, thick: 0.7 },
    ],
    ringSource: `${SHEET}satringfact.html, ${READ}`,
    // How much light each gives back (geometric albedo). Iapetus is 0.05 on one side and 0.5 on the other.
    albedo: { Mimas: 0.6, Enceladus: 1, Tethys: 0.8, Dione: 0.7, Rhea: 0.7, Titan: 0.22, Iapetus: 0.3 },
    moonSource: `${SHEET}saturniansatfact.html, ${READ}`,
  },
  Uranus: {
    kind: 'uranus', equator: 25559, poles: 24973, mean: 25362, pole: { ra: 257.311, dec: -15.175 }, spin: { at: 203.81, perDay: -501.1600928 }, air: { thins: 27.7, bars: 1 }, source: `${SHEET}uranusfact.html, ${READ}`,
    // Threads: each is a few kilometres wide, round the radius the sheet gives. Epsilon is the only one worth the name of a ring.
    rings: [['6', 41837, 1.5, 0.3], ['5', 42234, 2, 0.5], ['4', 42571, 2, 0.3], ['Alpha', 44718, 7, 0.4], ['Beta', 45661, 8, 0.3], ['Eta', 47176, 1.6, 0.4], ['Gamma', 47627, 2.5, 0.3], ['Delta', 48300, 5, 0.5], ['Lambda', 50024, 2, 0.1], ['Epsilon', 51149, 58, 1.4]]
      .map(([name, at, wide, thick]) => ({ name, from: at - wide / 2, to: at + wide / 2, thick })),
    ringSource: `${SHEET}uranringfact.html, ${READ}`, albedo: { Miranda: 0.32, Ariel: 0.39, Umbriel: 0.21, Titania: 0.27, Oberon: 0.23 }, moonSource: `${SHEET}uraniansatfact.html, ${READ}`,
  },
  Neptune: {
    // The sheet has the pole swaying by half a degree over centuries; this is where it is in the 2020s. Its air is given as 19.1 to 20.3 km.
    kind: 'neptune', equator: 24764, poles: 24341, mean: 24622, pole: { ra: 299.5, dec: 42.96 }, spin: { at: 249.978, perDay: 541.1397757 }, air: { thins: 19.7, bars: 1 }, source: `${SHEET}neptunefact.html, ${READ}`,
    // Of Le Verrier the sheet says under 100 km wide. The five brighter arcs in Adams are part of it, and drawn as the rest of it.
    rings: [['Galle', 41900, 2000, 1e-4], ['Le Verrier', 53200, 100, 0.01], ['Lassell', 55250, 3900, 1e-4], ['Adams', 62933, 15, 0.05]].map(([name, at, wide, thick]) => ({ name, from: at - wide / 2, to: at + wide / 2, thick })),
    ringSource: `${SHEET}nepringfact.html, ${READ}`, albedo: { Triton: 0.72 }, leans: { Triton: 157.345 }, moonSource: `${SHEET}neptuniansatfact.html, ${READ}`,
  },
  Pluto: {
    // Not a planet since 2006, and not called one here. A trace of air: thirteen millionths of ours.
    kind: 'pluto', equator: 1188, poles: 1188, mean: 1188, pole: { ra: 132.99, dec: -6.16 }, spin: { at: 302.695, perDay: 56.3625225 }, air: { thins: 18, bars: 1.3e-5 }, rings: [], albedo: { Charon: 0.42 },
    // data/worlds.json has Charon's distance from the point both go round; this is from Pluto itself.
    far: { Charon: 19596 }, source: `${SHEET}plutofact.html, ${READ}`, moonSource: `${SHEET}plutofact.html, ${READ}`,
  },
};
