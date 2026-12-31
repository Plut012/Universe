// What there is to show, and where it truly is. Everything is read from the project's own modules, so a star that is corrected or
// added there is corrected or added here: nothing in this file knows any star, planet or distance by name.
//
// One frame for all of it: light-years from the Sun, in the sky's axes (src/sky/coords.js).
//
// MEASURED   every system's place (src/world/systems.js); the catalogue's stars with a measured distance (src/sky/catalogue.js);
//            the Sun's worlds, where they are on the flight's own day, and the whole of each one's orbit (data/worlds.json, through
//            src/world/worlds.js); the arms of the galaxy where they have been measured (galaxy.js).
// ESTIMATED  worlds of other stars: the catalogues give how far out each goes round and seldom which way its orbit lies, so each is
//            a `claim` with a size and no place. The arms beyond the last measurement, and the bar.
// LEFT OUT   stars whose distance the catalogue does not have: they are in the window, and not in here.
import { AU_IN_LY } from '../sky/coords.js';
import { familiar, tint } from '../sky/catalogue.js';
import { HOME } from '../world/systems.js';
import { HOSTS, listed, placeOnOrbit } from '../world/worlds.js';
import { lookFor } from '../space/star-look.js';
import { ARMS, armPath, galacticAxes, middle } from './galaxy.js';

/** The Sun's radius in light-years: 695,700 km (IAU 2015 Resolution B3) over the astronomical unit. Near a star the flight counts in that star's radii. */
export const SUN_RADIUS_LY = (695700 / 149597870.7) * AU_IN_LY;
/** tools/bake_sky.py packs a star whose distance is not measured at 6000 light-years. */
const UNMEASURED_LY = 5990;
const ORBIT = ['axisAU', 'eccentricity', 'inclination', 'node', 'periapsis', 'longitude', 'days'];
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export function makeAtlas({ flight, stars }) {
  const axes = galacticAxes();
  const hostOf = (system) => HOSTS.find((h) => { const f = familiar(h); return f === system.name || f.replace(/ ?A$/, '') === system.name; }) ?? null;
  const systems = [...flight.systems.values()].map((s) => {
    const look = lookFor(s.facts);
    return { id: s.id, name: s.name, at: s.position, home: s.id === HOME, ly: s.ly, colour: look.body, fierce: look.fierce, restless: s.facts.flares ? 1 : 0, radius: s.facts.radius, companions: s.companions.length, host: hostOf(s) };
  });
  const byId = new Map(systems.map((s) => [s.id, s]));
  // Which star each listed world goes round, by the name a recording of it is kept under.
  const starOf = new Map();
  for (const s of systems) for (const p of s.host ? listed(s.host) : []) starOf.set(p.name.toLowerCase(), s.id);

  // The catalogue. Stars that are systems are drawn as those, and the rest only if anyone knows how far off they are.
  const n = stars.count, hidden = new Float32Array(n), tints = new Float32Array(n * 3), names = [];
  for (let i = 0; i < n; i++) {
    const far = Math.hypot(stars.position[i * 3], stars.position[i * 3 + 1], stars.position[i * 3 + 2]);
    if (far > UNMEASURED_LY || far < 1e-6) hidden[i] = 1;
    tints.set(tint(stars.colour[i]), i * 3);
  }
  for (const s of stars.named.values()) {
    if (s.system) hidden[s.index] = 1;
    else if (!hidden[s.index]) names.push({ id: `star:${s.name}`, name: s.name, index: s.index, at: [0, 1, 2].map((k) => stars.position[s.index * 3 + k]), absolute: stars.absolute[s.index] });
  }

  const kept = { system: null, day: null, worlds: null };
  return {
    axes, systems, starOf,
    system: (id) => byId.get(id),
    sky: { count: n, positions: stars.position, absolute: stars.absolute, tints, hidden },
    /** The catalogue's stars that have a name of their own and are not systems, brightest in themselves first. */
    named: names.sort((a, b) => a.absolute - b.absolute),
    arms: ARMS.map((arm) => ({ name: arm.name, width: arm.width, path: armPath(arm, 2, axes) })),
    middle: middle(axes),
    /**
     * The worlds listed round a system on `day`: { placed, claims }. `placed` have a whole orbit: { id, name, at, path }, in light-years from
     * the Sun. `claims` have only a size: { name, ly (the half-width of the orbit), disputed }.
     */
    worldsOf(system, day) {
      if (kept.system === system && kept.day === day) return kept.worlds; // worked out once for a star and a day: it is asked for every frame
      const placed = [], claims = [], k = AU_IN_LY;
      for (const p of system.host ? listed(system.host) : []) {
        if (ORBIT.every((key) => Number.isFinite(p[key])) && system.home) {
          const path = [];
          for (let i = 0; i <= 96; i++) path.push(plus(system.at, placeOnOrbit(p, day + (p.days * i) / 96), k));
          placed.push({ id: p.name.toLowerCase(), name: p.name, at: plus(system.at, placeOnOrbit(p, day), k), path, au: p.axisAU });
        } else if (Number.isFinite(p.axisAU)) claims.push({ id: `claim:${p.name}`, name: p.name, ly: p.axisAU * k, disputed: p.verdict !== 'confirmed' });
      }
      Object.assign(kept, { system, day, worlds: { placed, claims } });
      return kept.worlds;
    },
    /** Where the ship is, in light-years from the Sun: beside a star, or somewhere on the way between two. */
    here(view = flight.view) {
      if (flight.trip) return view.origin;
      return plus(flight.system.position, flight.fromStar, flight.system.facts.radius * SUN_RADIUS_LY);
    },
    /** Where the star she is at is, as that is drawn. */
    star() { return flight.trip ? null : flight.system.position; },
  };
}
