// Space near a star, squeezed so that falling into it takes less than a minute, and so that a great star is great.
//
// TRUE    radius, temperature, mass and companions, from star-facts.js.
//         How big a star looks from where a jump lets go: that is 10 of the Sun's radii out at every star (`arriveAt`),
//         but for the smallest, which would be specks, and come 36 of their own radii out.
// BENT    1. Lengths are in radii of the main star, for the sums. One scale holds all the way in: nothing here slows
//            a ship down because it is near.
//         2. Speed. At the Sun she covers up to one radius a second, twice the speed of light; a real fall from where a
//            jump lets go would take days. At a greater star she is faster, but by less than it is greater
//            (`paceContrast`), so Sirius is slow and vast to go round and an ember quick and small.
//         3. A companion d true radii away is put at 1 + companionSpread x ln(d), plus its own
//            width for room to pass. Sirius B is really about 2,500 Sirius radii out; here it is
//            about 7. Its size stays true. Which side it is on is chance.
//         4. The gas you skim follows the real rule for how far a hot atmosphere spreads (temperature
//            x radius / mass), greatly exaggerated. So a hot star has a deep, thin-edged sea of gas, and a
//            red dwarf a skin of it. Light and gravity keep the inverse square, with the differences
//            between stars toned down.
//         5. The depth that kills is where that gas reaches one density, the same at every star. A real ship
//            would be gone long before.
import { tuning } from '../tuning.js';

const SUN_K = 5772, SUN_RADIUS_AU = 0.0046505;

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const size = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => times(a, 1 / (size(a) || 1));
/** Turns vector v by quaternion [x, y, z, w]. */
export function turned(v, q) {
  const t = times(cross(q, v), 2);
  return plus(plus(v, t, q[3]), cross(q, t));
}
/** The rotation a followed, in a's own frame, by b. */
export const spun = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** The shortest rotation taking unit vector a to unit vector b. */
export function swing(a, b) {
  const w = 1 + dot(a, b);
  const q = w < 1e-6 ? [...unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), 0] : [...cross(a, b), w];
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}

/** The bodies of a system placed for play, main star first, at [0, 0, 0]. `dice` picks the companions' sides. */
export function placeBodies({ facts, companions }, dice) {
  const main = { facts, at: [0, 0, 0], radius: 1, mass: 1 };
  return [main, ...companions.map((c) => {
    const trueRadii = c.apartAU / SUN_RADIUS_AU / facts.radius, around = dice.roll() * Math.PI * 2, up = dice.between(-0.35, 0.35);
    const flat = Math.sqrt(1 - up * up);
    return { facts: c.facts, radius: c.facts.radius / facts.radius, mass: c.facts.mass / facts.mass,
      at: times([Math.cos(around) * flat, up, Math.sin(around) * flat], 1 + tuning.flight.companionSpread * Math.log(trueRadii) + 2 * (c.facts.radius / facts.radius)) };
  })];
}

/** The height, in a star's own radii, over which its gas thins by e. */
export const gasDepth = ({ temperature, radius, mass }) => tuning.flight.gasDepth * (((temperature / SUN_K) * radius) / mass) ** tuning.flight.gasContrast;

/** Heights above a star, in its own radii: `top`, where there is first gas worth scooping, `good`, from where down it comes in fast, `full`, where the scoop has all it can take, and `kill`, below which no ship lasts. */
export function bands(facts) {
  const depth = gasDepth(facts), top = depth * Math.log(1 / tuning.flight.scoopGas), kill = depth * Math.log(1 / tuning.flight.killGas);
  return { top, good: top - (top - kill) * tuning.flight.goodDepth, full: top - (top - kill) * tuning.flight.fullDepth, kill };
}

/** How much quicker everything goes at this star, in its own radii, than at the Sun. Under 1 at a great star, over 1 at a small one. */
export const paceAt = ({ radius }) => radius ** (tuning.flight.paceContrast - 1);
/** How far from a star's middle a jump lets go, in its own radii: the same true distance at every star, unless that is absurd. */
export const arriveAt = ({ radius }) => Math.min(tuning.flight.arriveMost, Math.max(tuning.flight.arriveLeast, tuning.flight.arriveDistance / radius));
/** How fast she is falling at it then: slowly enough, at a great star, that there is time to look about. */
export const arriveSpeed = (facts) => Math.min(tuning.flight.arriveSpeed * paceAt(facts), (arriveAt(facts) - 1 - bands(facts).top) / tuning.flight.arriveSeconds);

/**
 * What it is like at `at`: { height above the nearest surface, nearest (that body), pull (vector), light, gas, gravity, tide, touching,
 * depth }. `depth` is 0 above the gas, 1 at the depth that kills and more below it.
 */
export function conditions(bodies, at) {
  const t = tuning.flight, main = bodies[0].facts;
  const surface = t.gravity * (main.mass / main.radius ** 2) ** t.gravityContrast * paceAt(main) ** 2; // quicker, along the same path
  const here = { height: Infinity, nearest: bodies[0], pull: [0, 0, 0], light: 0, gas: 0, depth: 0, tide: 0, gravity: 0, touching: false };
  for (const body of bodies) {
    const to = plus(body.at, at, -1), far = size(to), radii = far / body.radius, { temperature, radius, mass } = body.facts;
    const companion = body !== bodies[0];
    const height = far - body.radius;
    if (height < here.height) { here.height = height; here.nearest = body; }
    if (radii < 1.01) here.touching = true;
    here.light += (t.light * (temperature / SUN_K) ** t.lightContrast) / radii ** 2;
    const { top, kill } = bands(body.facts);
    here.gas += Math.exp(-Math.max(0, radii - 1) / gasDepth(body.facts));
    here.depth = Math.max(here.depth, (top - Math.max(0, radii - 1)) / (top - kill));
    const pull = (surface * body.mass * (companion ? t.companionPull : 1)) / (far * far + (companion ? 0.6 : 0)); // softened, or a pass by a white dwarf would be a shot from a gun
    here.pull = plus(here.pull, to, pull / (far || 1));
    if (companion) here.tide += (body.mass * t.tide) / (far ** 3 + 0.3);
  }
  here.gravity = size(here.pull);
  here.tide = Math.min(1, here.tide);
  here.gas = Math.min(1, here.gas);
  return here;
}
