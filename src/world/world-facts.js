// What a planet is like beyond what data/worlds.json holds: its shape, how it leans, its rings.
// Kilometres, and the sheet each number was read from. Nothing here is a guess unless it says so.
const SHEET = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/', READ = 'read 2026-12-30';

export const WORLD_FACTS = {
  Saturn: {
    equator: 60268, poles: 54364, mean: 58232, pole: { ra: 40.589, dec: 83.537 }, source: `${SHEET}saturnfact.html, ${READ}`,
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
};
