// Pilots who fly the real controls and see only what a player sees: the needles, the star and the horizon.
import { Flight, worth } from '../src/world/flight.js';
import { arriveAt, bands, conditions, cross, dot, plus, size, swing, times, turned, unit } from '../src/world/near-star.js';
import { airBands, conditionsNear } from '../src/world/worlds.js';
import { tuning } from '../src/tuning.js';
import { wander } from '../src/world/random.js';
import { Ship } from '../src/ship/ship.js';

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const TICK = 1 / 30, RAD = Math.PI / 180;

/** Points the nose at a direction in the sky, as a hand on the stick would. `early`: how many seconds of the way she is still turning they allow for, and so begin to check her. */
export function steer(flight, way, early = 0) {
  const [x, y, z, w] = flight.view.heading, local = turned(way, [-x, -y, -z, w]);
  const c = flight.ship.controls, [up, right] = flight.turning.map((w) => w * early);
  c.yaw = local[2] > 0 ? Math.sign(local[0] || 1) : clamp((local[0] - right) * 3, -1, 1);
  c.pitch = local[2] > 0 && Math.abs(local[1]) > 0.5 ? Math.sign(local[1]) : clamp((local[1] - up) * 3, -1, 1);
}

/** Lets time pass until `done`, calling `each` 30 times a second. Returns the seconds taken. */
export function pass(flight, done, each = () => {}, limit = 200) {
  let t = 0;
  for (; t < limit && !done(t); t += TICK) { each(t); flight.step(TICK); }
  return t;
}

/** Takes the ship to a star with a full trip's use of the controls: choose, turn, charge, pull. */
export function jumpTo(flight, id) {
  const { ship } = flight;
  Object.assign(ship.controls, { throttle: 0, cooling: true, stabiliser: false, charge: true });
  if (id !== 'sun' && !flight.choose(id)) throw new Error(`${id} is out of reach`);
  if (id === 'sun') flight.goHome();
  const way = unit(plus(flight.target.position, flight.system.position, -1));
  pass(flight, () => flight.offTarget < 1.5 && ship.readings.charge === 1, () => steer(flight, way), 60);
  Object.assign(ship.controls, { pitch: 0, yaw: 0 });
  const said = id === 'sun' ? flight.goHome() : flight.pullLever();
  if (said) throw new Error(`the lever says ${said}`);
  pass(flight, () => flight.phase === 'cruise');
}

/**
 * Where the nose goes, in degrees over the star's edge, to keep the winged dot, which is the way she is truly going, `above` degrees outside one of the lines the
 * sight draws round the star, 'top' (amber), 'full' (gold) or 'kill' (red); under it, above the level. The nose goes past the place by twice what the dot is short of it, but never into the red.
 */
export function forDot(flight, line, above) {
  const { view } = flight, high = bands(flight.system.facts), far = Math.max(1, view.star.distance), rim = (r) => Math.asin(Math.min(1, r / far)) / RAD;
  const want = rim(1 + high[line]) + above, now = Math.acos(clamp(dot(view.course ?? view.star.direction, view.star.direction), -1, 1)) / RAD;
  return clamp(want + 2 * (want - now), rim(1 + high.kill), 150) - rim(1);
}

/**
 * Where the nose goes, in degrees over the star's edge, for somebody who looks at nothing but the hologram: up while the path it draws goes under the middle of the gold band, and
 * down while it stays over it. `quick` is how fast the hand is, in degrees a second, `gain` how hard it goes at what is out, `slip` how far over the middle they aim, in bands, and `lead` how many seconds of that the nose is sent ahead.
 */
export function forBand(flight, { quick = 22, gain = 1.5, slip = 0, lead = 0.9 } = {}) {
  const { up, radius, height, good, full } = flight.quarry, far = radius + height, want = (good + full) / 2 + slip * (good - full), low = Math.min(...flight.foresee(21).slice(1).map((p) => p.height));
  // By as much as it looks to be out, seen from where she is: far off a star is small, and so are the moves.
  const seen = (high) => Math.asin(clamp((radius + high) / far, 0, 1)) / RAD, direction = times(up, -1);
  const nose = Math.acos(clamp(dot(turned([0, 0, -1], flight.heading), direction), -1, 1)) / RAD;
  // From where the nose is now, and not from where the star has got to: a hand that does nothing leaves the nose still among the stars.
  return clamp(nose - clamp((seen(low) - seen(want)) * gain, -quick, quick) * lead, 1, 130) - Math.asin(Math.min(1, radius / far)) / RAD;
}

/**
 * A practised hand, who looks at the star's edge and at how fast it is coming up. The nose goes just off the edge, and
 * stays there: thrown past by her own speed and pulled round by the engine, she swings round the star. A little nearer
 * the edge is deeper, a little farther is higher, and off into the dark is away. Nothing in the ship does any of this.
 */
export class Hands {
  constructor(flight) { this.flight = flight; this.trim = 0; }
  /** How the nose is brought round. A hand on a mouse (test/hand.js) does it its own way. */
  point(way) { steer(this.flight, way); }
  /** The nose `above` degrees over the star's edge, on the side she is going, with the star tilted down under it. */
  edge(above) {
    const { flight } = this, { view } = flight, down = view.star.direction, up = times(down, -1);
    let level = plus(flight.velocity, up, -dot(flight.velocity, up));
    if (size(level) < 0.02) level = cross(up, [0.3, 1, 0.2]);
    for (const b of view.companions) if (b.distance < 6) level = plus(level, b.direction, -1.5 * Math.max(0, dot(level, b.direction)) - 1 / b.distance ** 2); // another star in the way
    const nose = Math.asin(1 / Math.max(1, view.star.distance)) + above * RAD, [x, y, z, w] = view.heading, below = turned(down, [-x, -y, -z, w]);
    this.point(plus(times(unit(level), Math.sin(nose)), down, Math.cos(nose)));
    flight.ship.controls.roll = clamp(-Math.atan2(below[0], -below[1]), -1, 1) * clamp(6 * (below[0] ** 2 + below[1] ** 2), 0, 1);
  }
  /**
   * Flies by the edges drawn on the glass: in with the nose `aim` degrees off the edge of the depth they want, then holds that depth, higher by pulling up and lower
   * by letting her down. `ahead`: how many seconds ahead they think; `feel`: they ease off when she groans.
   */
  ride({ depth: meant, aim, throttle, ahead, feel }) {
    const { flight } = this, { skim, system, ship } = flight, depth = meant - (feel ? clamp((ship.readings.stress - 0.5) * 0.6, 0, 0.3) : 0), { top, kill } = bands(system.facts), span = top - kill;
    const far = Math.max(1, flight.view.star.distance), rim = (r) => Math.asin(Math.min(1, r / far)) / RAD, line = rim(1 + Math.max(0, top - depth * span)) - rim(1);
    const soon = (top - skim.height + skim.closing * ahead) / span;
    // Too high or too low for long, and they lean a little more.
    if (skim.depth > 0.3 || this.trim) this.trim = clamp(this.trim + clamp(soon - depth, -0.3, 0.3) * 12 * TICK, -20, 20);
    this.edge(skim.depth > 0 ? clamp(line + aim + this.trim + (soon - depth) * 40, -10, 90) : line + aim);
    ship.controls.throttle = throttle;
  }
  /** The winged dot `above` degrees outside a line: see `forDot`. */
  dot(line, above) { this.edge(forDot(this.flight, line, above)); }
  /** By the hologram alone: see `forBand`. */
  band(how) { this.edge(this.flight.quarry.main ? forBand(this.flight, how) : 12); } // bound for the other star, they come round to this one
  /** Nose to the dark and everything she has. */
  leave() {
    const up = times(this.flight.view.star.direction, -1); let way = plus(up, unit(this.flight.velocity), 0.25);
    for (const b of this.flight.view.companions) way = plus(way, b.direction, -2 * Math.max(0, dot(unit(way), b.direction)) / Math.max(1, b.distance / 4)); // round another star, not into it
    this.point(unit(way)); Object.assign(this.flight.ship.controls, { throttle: 1, brake: 0, roll: 0 });
  }
}

/**
 * One dive, from where a jump lets go until high and cooling again. A pilot is:
 *   aim           degrees off the star's edge they put the nose on the way in
 *   depth         how deep in the gas they mean to go: 1 is where it kills
 *   throttle      how far open they leave the engine
 *   ahead         how many seconds ahead they think
 *   feel          whether they ease off when she groans
 *   leave(r, seconds in the gas, warnings, seconds in all, seconds below the line that kills)   when to pull away
 *   dodge         climb when a flare is warned of: until it has 'struck', or until it is all 'clear'
 */
export function dive(flight, { hands = new Hands(flight), aim = 10, depth = 0.8, throttle = 0.8, ahead = 2.2, feel = true, leave, dodge = null, stabiliser = true, cooling = true, watch = () => {} }) {
  const { ship } = flight, r = ship.readings;
  const log = { from: r.fuel, destroyed: null, closest: 99, deepest: 0, leastBus: 1, leastHull: 1, peak: 0, creaks: 0, firstGas: null, inGas: 0, beyond: 0 };
  let danger = false, struck = 0, t = 0;
  const off = [ship.on('destroyed', (e) => { log.destroyed = e.why; }), ship.on('creak', () => log.creaks++),
    flight.on('flareWarning', () => { danger = true; struck = Infinity; }), flight.on('clear', () => (danger = false)), flight.on('flare', () => { log.flared = true; struck = t; })];
  Object.assign(ship.controls, { stabiliser, cooling });
  const over = () => log.destroyed || flight.phase !== 'cruise';
  const note = () => {
    if (over()) return;
    log.closest = Math.min(log.closest, flight.skim.height + 1);
    log.deepest = Math.max(log.deepest, flight.skim.depth);
    if (flight.skim.depth > 0) { log.firstGas ??= t; log.inGas += TICK; }
    if (flight.skim.depth > 1) log.beyond += TICK;
    log.leastBus = Math.min(log.leastBus, r.bus);
    log.leastHull = Math.min(log.leastHull, r.hull);
    log.fuelMost = Math.max(log.fuelMost ?? 0, r.fuel);
    watch(t, flight);
  };
  t = pass(flight, (now) => (t = now) > 150 || leave(r, log.inGas, ship.warnings, now, log.beyond) || over(), (now) => {
    const up = danger && (dodge === 'clear' || (dodge === 'struck' && now < struck + 3));
    hands.ride({ aim, ahead, feel, depth: up ? -0.3 : depth, throttle: up ? 1 : throttle });
    note();
  });
  log.seconds = t;
  log.coreLeaving = log.peak = r.core;
  ship.controls.stabiliser = false;
  pass(flight, (now) => now > 30 || over(), (now) => {
    if (flight.skim.height < 6) hands.leave(); else Object.assign(ship.controls, { throttle: 0, brake: 0, pitch: 0, yaw: 0, roll: 0 });
    if (r.core > log.peak) { log.peak = r.core; log.peakAfter = now; }
    t = log.seconds + now;
    note();
  });
  off.forEach((f) => f());
  return Object.assign(log, { to: log.destroyed ? 0 : r.fuel, hull: r.hull });
}

export const TIMID = { aim: 3, depth: 0.3, throttle: 0.6, leave: (r, t, w, all) => t > 9 || all > 60 };
export const GOOD = { aim: 4, depth: 0.9, throttle: 0.7, dodge: 'struck', leave: (r) => r.fuel > 0.995 || r.core > 0.55 || r.hull < 0.65 };
/** Wants it all at once: aims nearly at the star, and looks neither ahead nor at the hull. */
export const GREEDY = { aim: 3, depth: 1.25, throttle: 0.85, ahead: 1.5, feel: false, leave: (r) => r.fuel > 0.995 };
/** Cuts through below the line that kills, fast, and out again at once. */
export const RECKLESS = { aim: 2, depth: 1.05, throttle: 0.85, ahead: 2.2, feel: false, leave: (r, t, w, all, beyond) => beyond > 0.3 || r.fuel > 0.995 || r.hull < 0.75 };
/** Knows nothing but the lamps: goes until one comes on, then leaves. */
export const NOVICE = { aim: 5, depth: 0.6, throttle: 0.6, dodge: 'clear', leave: (r, t, w) => r.fuel > 0.995 || w.heat !== 'ok' || w.hull !== 'ok' || w.power === 'bad' };

/** Takes a ship at home away from Earth, and leaves her going round the Sun, 26 of its radii out, with nothing beside her. */
export function sunward(flight) {
  const way = unit([0.39, 0.02, -0.92]), at = times(way, -26);
  return Object.assign(flight, { beside: null, pass: null, port: false, at, heading: swing([0, 0, -1], way), velocity: times(unit(cross(times(way, -1), [0.3, 1, 0.2])), Math.sqrt(size(conditions(flight.bodies.slice(0, 1), at).pull) * 26)) });
}

/** A ship at a star, come there from beside the Sun, as every dive here was first tuned and proven. 'sun' is the star itself, not Earth. */
export function arrive(stars, id, { seed = 7, parts = [] } = {}) {
  const flight = new Flight({ ship: new Ship({ seed, parts }), stars, seed });
  sunward(flight);
  if (id !== 'sun') jumpTo(flight, id);
  return flight;
}

/**
 * Does what the tablet says, to the letter, `late` seconds after it says so, and nothing else: no judgement, no look at a
 * needle. `by` is what they fly by: the 'band' of the hologram, `off` bands over its middle, or the winged 'dot', `off` degrees above the gold line. Returns every card shown, each with its time `t`, up to `done` or the limit.
 */
export function obey(flight, guide, { late = 0.5, by = 'band', off = by === 'band' ? 0 : 8, limit = 400, done = () => false } = {}) {
  const { ship } = flight, said = [], waiting = [], hands = new Hands(flight);
  let doing = null;
  const seconds = pass(flight, done, (t) => {
    const card = guide.step(TICK), c = ship.controls;
    if (card.title !== said.at(-1)?.title) said.push({ ...card, t });
    waiting.push([t, card]);
    while (waiting.length && waiting[0][0] <= t - late) doing = waiting.shift()[1];
    Object.assign(c, { pitch: 0, yaw: 0, roll: 0, brake: 0 });
    if (!doing || flight.phase !== 'cruise') return;
    const { id, text } = doing;
    if (id === 'approach' || id === 'back') { if (by === 'band') hands.band({ slip: off }); else hands.dot('full', off); c.throttle = 0.6; }
    else if (id === 'skim') { if (by === 'band') hands.band({ slip: off + (text.includes('weak') ? 0.6 : 0) }); else hands.dot('full', text.includes('weak') ? off + 4 : off); c.throttle = 0.6; }
    else if (id === 'ease') { hands.dot('full', off + 20); c.throttle = 1; }
    else if (['flare', 'leave', 'hot', 'full', 'out'].includes(id)) hands.leave();
    else if (id === 'cool') c.throttle = 0;
    else if (id === 'home') flight.goHome();
    else if (id === 'turn' && flight.view.aim) steer(flight, flight.view.aim);
    else if (id === 'charge') c.charge = true;
    else if (id === 'pull') flight.pullLever();
    if (text.includes('gently')) { c.pitch *= 0.5; c.yaw *= 0.5; }
  }, limit);
  return { said, seconds };
}

/**
 * Crosses to a world as a player does: nose on it, wide open, then the throttle eased back so that it stays `hold` seconds
 * ahead, and lets go of the drive `drop` of its radii out. Returns the seconds taken, or null if she never got there.
 */
export function crossTo(flight, id, { hold = 5, drop = 14, limit = 150 } = {}) {
  const { ship } = flight, world = flight.worlds.find((w) => w.id === id);
  /** Straight at it, or, with the Sun in the way, past the Sun's edge first. */
  const way = () => {
    const from = flight.fromStar, { direction, distance } = flight.toWorld(world), along = -dot(from, direction), nearest = plus(from, direction, along);
    if (along < 0 || along > distance * world.radius || size(nearest) > 7) return direction;
    return unit(plus(times(size(nearest) > 1e-6 ? unit(nearest) : unit(cross(direction, [0, 1, 0])), 9), from, -1));
  };
  ship.controls.throttle = 0;
  // Falling towards the world she is beside, they do not wait to be lined up: as soon as the nose is away from it, she is driven off it.
  const falls = () => flight.beside && !flight.port && dot(flight.velocity, flight.at) < 0 && size(flight.at) < 13;
  const lined = pass(flight, () => dot(turned([0, 0, -1], flight.heading), way()) > 0.9999, () => { steer(flight, way()); ship.controls.throttle = falls() && dot(turned([0, 0, -1], flight.heading), unit(flight.at)) > 0.3 ? 1 : 0; }, 40);
  ship.controls.throttle = 0;
  // In orbit the world she is beside may be in the way: it goes by.
  let why = 'blocked';
  const waited = pass(flight, () => (why = flight.cross(true)) !== 'blocked', () => steer(flight, way()), 60);
  if (why) throw new Error(`the crossing drive says ${why}`);
  const over = () => flight.phase !== 'cruise' || flight.beside;
  const t = pass(flight, over, () => {
    const to = flight.toWorld(world);
    steer(flight, way());
    if (to.distance < drop) flight.cross(false);
    ship.controls.throttle = clamp(ship.controls.throttle + (to.seconds > hold ? 0.75 : -0.75) * TICK, 0, 1);
  }, limit);
  Object.assign(ship.controls, { yaw: 0, pitch: 0, roll: 0 });
  return flight.beside?.id === id ? lined + waited + t : null;
}

/**
 * One pass of the world she is beside, meaning to go round `height` radii over its clouds with the throttle at `throttle`, on the side away from
 * the plane of the rings if `clear`. Ends when she is `away` radii up and leaving, or after `limit` seconds.
 */
export function flyBy(flight, { height = 0.5, throttle = 0.5, ahead = 1.6, clear = true, away = 4, limit = 90, frames = 9, from = 2, sink = 0.5, watch = () => {} }) {
  const { ship, beside: { facts } } = flight, log = { destroyed: null, by: [], lowest: 99, share: 0, fastest: 0, ice: 0, peak: 0 };
  const off = [ship.on('destroyed', (e) => { log.destroyed = e.why; }), ship.on('hurt', (e) => log.by.push(e.by)), flight.on('ringPlane', (e) => { log.ice = Math.max(log.ice, e.thick); })];
  let low = false, leaving = false, first = null;
  log.seconds = pass(flight, () => flight.phase !== 'cruise' || (low && leaving && flight.pass.height > away), (t) => {
    const p = flight.pass, up = unit(flight.at), down = times(up, -1), pace = size(flight.velocity);
    if (p.height < 2.5) { low = true; first ??= t; }
    if (low && (p.frames.length >= frames || t - first > limit)) leaving = true;
    if (p.low) { log.lowest = Math.min(log.lowest, p.height); log.fastest = Math.max(log.fastest, pace); log.share = Math.max(log.share, worth(p)); }
    log.peak = Math.max(log.peak, ship.readings.core); log.hull = ship.readings.hull;
    ship.controls.throttle = leaving ? 1 : throttle;
    // They see the rings as anyone would: if she is about to go through ice, they pull back to the side she is on.
    const over_ = dot(flight.at, facts.pole), sinking = -dot(flight.velocity, facts.pole) * Math.sign(over_), soon = sinking > 0 ? Math.abs(over_) / sinking : 99;
    const meets = size(plus(plus(flight.at, flight.velocity, soon), facts.pole, 0)), thick = facts.rings.filter((r) => r.thick > 0.01), icy = soon < 3.5 && thick.length && meets > thick[0].from - 0.04 && meets < thick.at(-1).to + 0.1;
    if (icy) { ship.controls.throttle = 1; return steer(flight, unit(plus(times(facts.pole, Math.sign(over_)), up, 0.5))); }
    // Out on whichever side of the rings she is about to be, and well clear of them before anything else.
    if (leaving) return steer(flight, unit(plus(plus(up, unit(flight.velocity), 0.4), facts.pole, 2.5 * Math.sign(dot(plus(flight.at, flight.velocity, 1.2), facts.pole)))));
    // Which way round: over the poles keeps out of the rings altogether.
    let level = plus(flight.velocity, up, -dot(flight.velocity, up));
    if (clear && !low) { const pole = plus(facts.pole, up, -dot(facts.pole, up)); level = plus(level, pole, 3 * Math.sign(dot(flight.at, facts.pole) || 1) * Math.sign(dot(pole, facts.pole) || 1)); }
    if (size(level) < 0.05) level = cross(up, facts.pole);
    // They watch where she is truly going, and put the nose where it will bend that: heavy, so well beforehand.
    const cruise = Math.min(1.3, throttle * tuning.flight.topSpeed), far = size(flight.at), grip = tuning.flight.thrust / ship.mass;
    const past = Math.asin(Math.min(1, (1 + height) / far)); // how far off the middle the way past it lies
    const want = p.height > from ? plus(times(unit(level), Math.sin(past) * cruise), down, Math.cos(past) * cruise)
      : plus(times(unit(level), cruise), up, height > p.height ? Math.min(0.4, (height - p.height) / ahead) : -Math.min((p.height - height) / ahead * 2, Math.sqrt(sink * (p.height - height)))); // no faster down than she can be stopped
    const bend = low ? plus(times(plus(want, flight.velocity, -1), 1.6), up, -(pace * pace) / far + conditionsNear(flight.beside, flight.at).gravity) : times(plus(want, flight.velocity, -1), 1.5);
    // Far out her course comes round after her nose, so they point where they want to go. Low down it does not, and they fly her by her weight.
    const nose = p.height > tuning.flight.helpHeight + 1 ? times(unit(plus(unit(want), unit(flight.velocity), -0.35)), grip * 0.6) : plus(bend, flight.velocity, grip / tuning.flight.topSpeed);
    steer(flight, unit(nose), 0.25);
    const [qx, qy, qz, qw] = flight.heading, below = turned(down, [-qx, -qy, -qz, qw]);
    ship.controls.roll = clamp(-Math.atan2(below[0], -below[1]), -1, 1) * clamp(6 * (below[0] ** 2 + below[1] ** 2), 0, 1); // the world stays under them, where the glass shows it
    watch(flight);
    ship.controls.throttle = clamp(size(nose) / grip, 0.05, 1);
  }, 160);
  off.forEach((x) => x());
  return log;
}

/**
 * Brings her into port from beside Earth, by eye: past its edge, `past` radii from its middle, with the throttle about half; brakes on
 * once she is low, and off again, engine shut, once she is slow. The rest she does herself. Returns the seconds taken, or null.
 */
export function makePort(flight, { past = 2, brakeAt = 2.4, limit = 90 } = {}) {
  const { ship } = flight, c = ship.controls;
  const t = pass(flight, () => flight.port || flight.phase !== 'cruise', () => {
    const up = unit(flight.at), high = flight.pass.height, pace = size(flight.velocity);
    let level = plus(flight.velocity, up, -dot(flight.velocity, up));
    if (size(level) < 0.05) level = cross(up, [0.3, 1, 0.2]);
    if (high < brakeAt || flight.calling) { Object.assign(c, { throttle: 0, brake: pace > 0.5 ? 1 : 0, yaw: 0, pitch: 0 }); return; }
    steer(flight, unit(plus(times(up, -size(flight.at)), unit(level), past)));
    Object.assign(c, { throttle: 0.5, brake: 0 });
  }, limit);
  Object.assign(c, { throttle: 0, brake: 0, yaw: 0, pitch: 0 });
  return flight.port ? t : null;
}

/** Puts her beside a world as a crossing would leave her, `distance` of its radii out on the sunny side. True if she is there. */
export function dropBeside(flight, id, distance = 6) {
  const world = flight.worlds.find((w) => w.id === id), way = unit(world.at);
  Object.assign(flight, { beside: null, pass: null, port: false, at: times(way, size(world.at) - distance * world.radius), velocity: times(way, 1.5 * world.radius), heading: swing([0, 0, -1], way), turning: [0, 0, 0], skim: { height: 1e3, depth: 0, closing: 0 } });
  flight.cross(true); flight.cross(false);
  pass(flight, () => flight.beside?.id === id, () => {}, 10);
  return flight.beside?.id === id;
}

/** The rotation whose -Z is `ahead` and whose +Y is as near `up` as that allows, as a quaternion. */
function facing(ahead, up) {
  const r = unit(cross(ahead, up)), u = cross(r, ahead), m = [r[0], u[0], -ahead[0], r[1], u[1], -ahead[1], r[2], u[2], -ahead[2]], tr = m[0] + m[4] + m[8];
  if (tr > 0) { const k = 0.5 / Math.sqrt(tr + 1); return [(m[7] - m[5]) * k, (m[2] - m[6]) * k, (m[3] - m[1]) * k, 0.25 / k]; }
  if (m[0] > m[4] && m[0] > m[8]) { const k = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); return [0.25 * k, (m[1] + m[3]) / k, (m[2] + m[6]) / k, (m[7] - m[5]) / k]; }
  if (m[4] > m[8]) { const k = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); return [(m[1] + m[3]) / k, 0.25 * k, (m[5] + m[7]) / k, (m[2] - m[6]) / k]; }
  const k = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); return [(m[2] + m[6]) / k, (m[5] + m[7]) / k, 0.25 * k, (m[3] - m[1]) / k];
}

/**
 * Holds a ship going round the star she is at, or the world she is beside, at one depth, for as long as you like: for exhibits and for measuring, where a
 * real dive would not stay put. The place is given; everything it does to her is real, because the ship is stepped by the same
 * numbers a flight would hand it there. Returns `step(dt)`, to be called in place of flight.step, with these to change as it runs:
 *   depth   in the gas: 0 at its top, 1 where it kills. Below 0 she is above it: -1 is far out, where a jump lets go.
 *   speed   0..1, steady
 *   above   degrees the nose is held over the star's edge
 *   mend    keeps her whole and cool, to show a depth without its cost
 */
export function hover(flight, { depth = 0, speed = 0.8, above = 8, mend = false } = {}) {
  const { ship } = flight;
  let round = 0, time = 0, left = 0;
  const step = (dt) => {
    const t = tuning.flight, world = flight.beside, { top, kill } = world ? airBands(world.facts) : bands(flight.system.facts), d = step.depth;
    // Beside a world, far out is six of its radii up; and where there is no air to be deep in, she is kept just off the ground.
    const high = Math.max(top > 0 ? 0.004 : 0.03, d >= 0 ? top - d * (top - kill) : top + d * d * ((world ? 6 : arriveAt(flight.system.facts) - 1) - top));
    let far = 1 + high;
    left += dt;
    while (left >= 1 / 120 - 1e-9) {
      left -= 1 / 120; time += 1 / 120;
      const pace = step.speed * flight.most;
      round += (pace / far) / 120;
      // A world is not a ball: the height is found over what is truly below.
      if (world) for (let k = 0; k < 2; k++) far += high - conditionsNear(world, times([0, Math.cos(round), -Math.sin(round)], far)).height;
      const up = [0, Math.cos(round), -Math.sin(round)], along = [0, -Math.sin(round), -Math.cos(round)], nose = Math.asin(1 / far) + step.above * RAD;
      flight.at = times(up, far); flight.velocity = times(along, pace); flight.speed = step.speed; flight.turning = [0, 0, 0];
      flight.heading = facing(unit(plus(times(along, Math.sin(nose)), up, -Math.cos(nose))), up);
      const here = world ? conditionsNear(world, flight.at) : conditions(flight.bodies, flight.at);
      flight.skim = world ? { height: Infinity, depth: 0, closing: 0 } : { height: here.height, depth: here.depth, closing: 0 };
      flight.air = world ? here.depth : 0;
      if (world && flight.pass) Object.assign(flight.pass, { height: here.height, depth: here.depth, closing: 0 });
      flight.felt = [2, 3, 4].map((k) => wander(time * 1.4, flight.seed, k) * here.gas * t.buffet * t.gusts * 6);
      if (step.mend) Object.assign(ship.state, { hull: 1, hurtFrom: 1, core: Math.min(ship.state.core, 0.3), frame: Math.min(ship.state.frame, 0.3), worn: 0, soot: 0, fuel: Math.min(ship.state.fuel, 0.6) });
      ship.step(1 / 120, { light: here.light, gas: here.gas, depth: here.depth, speed: step.speed, gravity: here.gravity / (t.thrust * flight.quick ** 2), tide: here.tide, homeLy: flight.system.ly });
    }
  };
  return Object.assign(step, { depth, speed, above, mend });
}
