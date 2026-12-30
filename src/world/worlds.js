// Planets as places: where they are, and what it is like close to one.
//
// TRUE    that they exist, how big and heavy they are, where they are today (their real orbits, from
//         data/worlds.json), how they lean, and their rings (world-facts.js). Distances are true too.
// BENT    1. Near one, lengths are in its own mean radii and she covers up to one and a half of them a second, as near a star.
//         2. Pull follows its real gravity, toned down as between stars. Its air is spread far higher than it really stands
//            (Saturn's thins by e in about 60 km, a thousandth of a radius), or there would be nothing to skim.
// CHANCE  where on their true orbits the moons are: our source does not say on what day it saw them.
import { cross, dot, plus, size, times, unit } from './near-star.js';
import { WORLD_FACTS } from './world-facts.js';
import { tuning } from '../tuning.js';

const RAD = Math.PI / 180, AU_KM = 149597870.7, SUN_KM = 695700, EARTH_KM = 6371, OBLIQUITY = 23.4392911 * RAD;
const baked = (await (await fetch(new URL('../../data/worlds.json', import.meta.url))).json()).systems;

/** Where a planet is on `day` (counted from noon on 1 January 2000, which is what the orbits are given for), in astronomical units from its star, in the axes of src/sky/coords.js. */
export function placeOnOrbit({ axisAU: a, eccentricity: e, inclination, node, periapsis, longitude, days }, day) {
  const mean = (longitude + (360 * day) / days - periapsis) * RAD;
  let E = mean;
  for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), w = (periapsis - node) * RAD, n = node * RAD, i = inclination * RAD;
  const u = x * Math.cos(w) - y * Math.sin(w), v = x * Math.sin(w) + y * Math.cos(w);
  const ex = u * Math.cos(n) - v * Math.cos(i) * Math.sin(n), ey = u * Math.sin(n) + v * Math.cos(i) * Math.cos(n), ez = v * Math.sin(i);
  // From the ecliptic to the equator, then to +Y north and right ascension growing towards -Z.
  return [ex, ey * Math.sin(OBLIQUITY) + ez * Math.cos(OBLIQUITY), -(ey * Math.cos(OBLIQUITY) - ez * Math.sin(OBLIQUITY))];
}

/**
 * The worlds of a system that can be flown to, on `day`. `at` and `radius` are in radii of the star. `facts` lengths are in
 * the world's own mean radii. Only worlds we can show truly are here: those in WORLD_FACTS.
 */
export function gatherWorlds(system, day, dice) {
  if (system.id !== 'sun') return [];
  return baked.Sun.filter((p) => WORLD_FACTS[p.name]).map((p) => {
    const own = WORLD_FACTS[p.name], km = own.mean, { ra, dec } = own.pole, c = Math.cos(dec * RAD);
    const pole = [c * Math.cos(ra * RAD), Math.sin(dec * RAD), -c * Math.sin(ra * RAD)];
    const across = unit(cross(pole, [1, 0, 0])), along = cross(pole, across);
    const facts = { name: p.name, pole, equator: own.equator / km, poles: own.poles / km, gravity: p.massEarth / (km / EARTH_KM) ** 2,
      rings: own.rings.map((r) => ({ ...r, from: r.from / km, to: r.to / km })),
      // Every moon here but Iapetus keeps within two degrees of the plane of the rings.
      moons: (p.moons ?? []).map((m) => {
        const turn = dice.roll() * 2 * Math.PI, far = (m.axisAU * AU_KM) / km;
        return { name: m.name, radius: (m.radiusEarth * EARTH_KM) / km, albedo: own.albedo[m.name], at: plus(times(across, Math.cos(turn) * far), along, Math.sin(turn) * far) };
      }) };
    return { id: p.name.toLowerCase(), name: p.name, at: times(placeOnOrbit(p, day), AU_KM / SUN_KM), radius: km / SUN_KM, facts };
  });
}

/** Heights over a world, in its radii: `top`, where its air begins to be felt, and `kill`, below which no ship lasts. */
export const airBands = () => ({ top: tuning.world.air * Math.log(1 / tuning.flight.scoopGas), kill: tuning.world.air * Math.log(1 / tuning.flight.killGas) });

/** Height over the clouds of a flattened world, near enough. */
export function heightOver({ pole, equator, poles }, at) {
  const a = dot(at, pole), flat = size(plus(at, pole, -a)), k = Math.hypot(flat / equator, a / poles);
  return size(at) * (1 - 1 / k);
}

/** What it is like at `at`, in the world's own radii from its middle. The same answers as `conditions` in near-star.js. */
export function conditionsNear({ facts }, at) {
  const height = heightOver(facts, at), { top, kill } = airBands(), far = size(at);
  const gravity = (tuning.world.gravity * facts.gravity ** tuning.flight.gravityContrast) / far ** 2;
  const moon = facts.moons.find((m) => size(plus(m.at, at, -1)) < m.radius * 1.02);
  return { height, nearest: { at: [0, 0, 0] }, pull: times(at, -gravity / far), gravity, light: 0, tide: 0, gas: Math.min(1, Math.exp(-Math.max(0, height) / tuning.world.air)),
    depth: Math.max(0, (top - Math.max(0, height)) / (top - kill)), touching: height < 0.003 || !!moon };
}

/** How thick the ice is where a step from `a` to `b` goes through the plane of the rings: null if it does not, 0 in a gap. Slanting through meets more. */
export function ringCrossed({ pole, rings }, a, b) {
  const p = dot(a, pole), q = dot(b, pole);
  if (!rings.length || p === 0 || p * q > 0) return null;
  const step = plus(b, a, -1), meets = size(plus(a, step, p / (p - q))), ring = rings.find((r) => meets >= r.from && meets < r.to);
  if (meets < rings[0].from || meets > rings.at(-1).to) return null;
  return { ring: ring?.name ?? null, thick: ring ? ring.thick / Math.max(0.12, Math.abs(q - p) / (size(step) || 1)) : 0 };
}

/** The next ice in her way if nothing changes: { seconds, thick }, or null. Gaps and dust do not count. */
export function iceAhead({ pole, rings }, at, velocity) {
  const high = dot(at, pole), sinking = dot(velocity, pole), seconds = -high / sinking;
  if (!(seconds > 0) || !Number.isFinite(seconds)) return null;
  const meets = size(plus(at, velocity, seconds)), ring = rings.find((r) => meets >= r.from && meets < r.to);
  return ring && ring.thick > 0.01 ? { seconds, thick: ring.thick } : null;
}

// Patches of ground, all the same size, set round a world as seeds are in a sunflower.
const PATCHES = 64, SEEDS = Array.from({ length: PATCHES }, (_, i) => { const up = 1 - (2 * i + 1) / PATCHES, flat = Math.sqrt(1 - up * up), turn = i * Math.PI * (3 - Math.sqrt(5)); return [flat * Math.cos(turn), up, flat * Math.sin(turn)]; });
/** Which patch of a world is under `at`, as a number. */
export function patchBelow({ pole }, at) {
  const across = unit(cross(pole, [1, 0, 0])), along = cross(pole, across), up = [dot(at, across), dot(at, pole), dot(at, along)];
  let best = 0;
  for (let i = 1; i < PATCHES; i++) if (dot(SEEDS[i], up) > dot(SEEDS[best], up)) best = i;
  return best;
}
