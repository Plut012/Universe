// Planets as places: where they are, and what it is like close to one.
//
// TRUE    that they exist, how big and heavy they are, where they are today (their real orbits, from
//         data/worlds.json: within about a degree, seen from the Sun, for centuries), how they lean, which side of each is
//         turned to the Sun, where our own Moon is, and their rings (world-facts.js). Distances are true too.
// BENT    1. Near one, lengths are in its own mean radii and she covers up to one and a half of them a second, as near a star.
//         2. Pull follows its real gravity, toned down as between stars.
//         3. Air is spread far higher than it really stands (Saturn's thins by e in about 60 km, a thousandth of a radius), or
//            there would be nothing to skim. One rule for all, `airOf`: how thick it is at the bottom is true, and so is
//            which world's air is deep for its size and which is shallow, the differences between them toned down.
//         4. They stand still, and do not turn, while she flies among them.
//         5. High over one she can stand still too. True, a ship's thrusters could hold her against so weak a pull; bent, ours do it for
//            nothing and for ever, and the pull they beat is the toned-down one. In the ring over Earth's equator a ship needs none:
//            there, going round with Earth, it truly hangs still over it.
// CHANCE  where on their true orbits the other moons are: our source does not say on what day it saw them.
import { cross, dot, plus, size, times, unit } from './near-star.js';
import { Dice } from './random.js';
import { WORLD_FACTS, YARDSTICK } from './world-facts.js';
import { tuning } from '../tuning.js';

const RAD = Math.PI / 180, AU_KM = 149597870.7, SUN_KM = 695700, EARTH_KM = 6371, OBLIQUITY = 23.4392911 * RAD;
const baked = (await (await fetch(new URL('../../data/worlds.json', import.meta.url))).json()).systems;

/** What the catalogues list round a star, under the star's own name there, whether or not she can fly to them yet: orbits, and how sure anyone is. */
export const listed = (host) => baked[host] ?? [];
/** Every star the catalogues list something round. */
export const HOSTS = Object.keys(baked);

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

/** Turns right ascension and declination, in degrees, into the axes of src/sky/coords.js. */
const pointing = (ra, dec) => { const c = Math.cos(dec * RAD); return [c * Math.cos(ra * RAD), Math.sin(dec * RAD), -c * Math.sin(ra * RAD)]; };

/**
 * The way to the Moon from the middle of Earth on `day`: a unit vector. The Astronomical Almanac's short formula, good to
 * a third of a degree in our time, turned back to the equinox of 2000. Checked against astropy.
 */
export function moonward(day) {
  const T = day / 36525, s = (from, per) => Math.sin((from + per * T) * RAD);
  const along = 218.32 + 481267.881 * T + 6.29 * s(135, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03) - 1.397 * T;
  const up = 5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21);
  const c = Math.cos(up * RAD), ex = c * Math.cos(along * RAD), ey = c * Math.sin(along * RAD), ez = Math.sin(up * RAD);
  return [ex, ey * Math.sin(OBLIQUITY) + ez * Math.cos(OBLIQUITY), -(ey * Math.cos(OBLIQUITY) - ez * Math.sin(OBLIQUITY))];
}

/**
 * The worlds of a system that can be flown to, on `day`. `at` and `radius` are in radii of the star. `facts` lengths are in
 * the world's own mean radii. Only worlds we can show truly are here: those in WORLD_FACTS. `seed` is the chance in where moons are.
 */
export function gatherWorlds(system, day, seed) {
  if (system.id !== 'sun') return [];
  const known = baked.Sun.filter((p) => WORLD_FACTS[p.name]), first = known.findIndex((p) => p.name === YARDSTICK);
  return known.map((p, i) => {
    const own = WORLD_FACTS[p.name], km = own.mean, pole = pointing(own.pole.ra, own.pole.dec);
    const across = unit(cross(pole, [1, 0, 0])), along = cross(pole, across), dice = new Dice(seed + (i - first)); // Saturn's moons stay where older games have them
    // Longitude is counted from where the world's equator comes up through ours.
    const node = pointing(own.pole.ra + 90, 0), turned = ((own.spin.at + own.spin.perDay * day) % 360) * RAD;
    const facts = { name: p.name, kind: own.kind, pole, meridian: plus(times(node, Math.cos(turned)), cross(pole, node), Math.sin(turned)),
      equator: own.equator / km, poles: own.poles / km, gravity: p.massEarth / (km / EARTH_KM) ** 2, air: { deep: own.air.thins / km, bars: own.air.bars },
      rings: own.rings.map((r) => ({ ...r, from: r.from / km, to: r.to / km })),
      // Every moon here but Iapetus and Triton keeps within five degrees of its world's equator, and is put on it.
      moons: [...(p.moons ?? []).map((m) => ({ name: m.name, radius: m.radiusEarth * EARTH_KM, far: own.far?.[m.name] ?? m.axisAU * AU_KM })), ...(own.moons ?? [])].map((m) => {
        const turn = dice.roll() * 2 * Math.PI, far = m.far / km, lean = (own.leans?.[m.name] ?? 0) * RAD;
        const way = plus(times(across, Math.cos(turn)), plus(times(along, Math.cos(lean)), pole, Math.sin(lean)), Math.sin(turn));
        return { name: m.name, radius: m.radius / km, albedo: own.albedo[m.name], at: times(m.name === 'Moon' ? moonward(day) : way, far) };
      }) };
    return { id: p.name.toLowerCase(), name: p.name, at: times(placeOnOrbit(p, day), AU_KM / SUN_KM), radius: km / SUN_KM, facts };
  });
}

/** A world's air as it is flown in: the height, in its radii, over which it `thins` by e, and how thick it is at the bottom, where 1 is a bar or more. tuning.world.air is Saturn's. */
export function airOf({ air }) {
  const saturn = WORLD_FACTS[YARDSTICK];
  return { thins: tuning.world.air * (air.deep / (saturn.air.thins / saturn.mean)) ** tuning.world.airContrast, bars: Math.min(1, air.bars) };
}
/** Heights over a world, in its radii: `top`, where its air begins to be felt, `full`, where the scoop has all it can take, and `kill`, below which no ship lasts. Both nought where there is too little to feel. */
export function airBands(facts) {
  const { thins, bars } = airOf(facts), up = (least) => (bars > least ? thins * Math.log(bars / least) : 0);
  const top = up(tuning.flight.scoopGas), kill = up(tuning.flight.killGas);
  return { top, full: top - (top - kill) * tuning.flight.fullDepth, kill };
}
/** How thick the air is `height` radii up, 0 to 1. */
export function airAt(facts, height) { const { thins, bars } = airOf(facts); return bars && thins ? bars * Math.exp(-Math.max(0, height) / thins) : 0; }

/** Height over the clouds of a flattened world, near enough. */
export function heightOver({ pole, equator, poles }, at) {
  const a = dot(at, pole), flat = size(plus(at, pole, -a)), k = Math.hypot(flat / equator, a / poles);
  return size(at) * (1 - 1 / k);
}

/** What it is like at `at`, in the world's own radii from its middle. The same answers as `conditions` in near-star.js. */
export function conditionsNear({ facts }, at) {
  const height = heightOver(facts, at), { top, kill } = airBands(facts), far = size(at);
  const gravity = (tuning.world.gravity * facts.gravity ** tuning.flight.gravityContrast) / far ** 2;
  const moon = facts.moons.find((m) => size(plus(m.at, at, -1)) < m.radius * 1.02);
  return { height, nearest: { at: [0, 0, 0] }, pull: times(at, -gravity / far), gravity, light: 0, tide: 0, gas: airAt(facts, height),
    depth: top > 0 ? Math.max(0, (top - Math.max(0, height)) / (top - kill)) : 0, touching: height < 0.003 || !!moon };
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
