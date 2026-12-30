// Pilots who fly the real controls and see only what a player sees: the needles, the star and the horizon.
import { Flight } from '../src/world/flight.js';
import { bands, conditions, cross, dot, plus, size, times, turned, unit } from '../src/world/near-star.js';
import { Ship } from '../src/ship/ship.js';
import { tuning } from '../src/tuning.js';

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const TICK = 1 / 30, RAD = Math.PI / 180;

/** Points the nose at a direction in the sky, as a hand on the stick would. */
export function steer(flight, way) {
  const [x, y, z, w] = flight.view.heading, local = turned(way, [-x, -y, -z, w]);
  const c = flight.ship.controls;
  c.yaw = local[2] > 0 ? Math.sign(local[0] || 1) : clamp(local[0] * 3, -1, 1);
  c.pitch = local[2] > 0 && Math.abs(local[1]) > 0.5 ? Math.sign(local[1]) : clamp(local[1] * 3, -1, 1);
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
 * A practised hand, who sees how high she is, which way she is really going, and where the star's edge lies.
 * Coming in: the nose is put beside the star, not on it. Down low: nose near the level, a little up and more engine to
 * rise, a little down and less to sink, brakes when she goes round too fast. Nothing in the ship does any of this.
 */
class Hands {
  constructor(flight) { this.flight = flight; }
  /** Comes in at `fastest`, then goes round at `pace`, `height` radii over the star. */
  ride(height, pace, fastest) {
    const { flight } = this, { view, ship, velocity } = flight, t = tuning.flight, c = ship.controls, up = times(view.star.direction, -1), now = flight.skim.height, off = height - now, far = now + 1;
    let level = plus(velocity, up, -dot(velocity, up));
    if (size(level) < 0.02) level = cross(up, [0.3, 1, 0.2]);
    level = unit(level);
    for (const b of view.companions) if (b.distance < 5) level = unit(plus(level, b.direction, -1.5 * Math.max(0, dot(level, b.direction)) - 1 / b.distance ** 2)); // another star in the way
    const speed = size(velocity), rise = dot(velocity, up), round = dot(velocity, level);
    if (off < -1.5) {
      const beside = Math.asin(Math.min(1, (1.3 * (1 + height)) / far)), way = plus(times(level, Math.sin(beside)), up, -Math.cos(beside));
      // Lean past it by as much as she still drifts the other way.
      steer(flight, unit(plus(way, plus(way, unit(velocity), -1), 1.5)));
      Object.assign(c, { throttle: clamp((fastest - speed) * 4 + size(cross(way, unit(velocity))) * 2, 0, 1), brake: clamp((speed - fastest) * 4, 0, 1) });
      return;
    }
    const force = t.thrust / ship.mass, climb = off < 0 ? -Math.min(0.45, Math.sqrt(0.14 * -off), -off) : Math.min(0.4, off);
    const lift = (climb - rise) * 1.6 + size(conditions(flight.bodies, flight.at).pull) - round ** 2 / far; // what it takes, up, to do that
    const nose = clamp((lift / force) * 1.3, -0.75, 0.94), way = plus(times(level, Math.sqrt(1 - nose ** 2)), up, nose), there = Math.max(0, dot(turned([0, 0, -1], view.heading), way));
    steer(flight, way);
    Object.assign(c, { throttle: clamp((Math.abs(lift) / force) * 1.1 + Math.max(0, pace - round) * 1.5, 0, 1) * there ** 2, brake: lift < 0.1 ? clamp((round - pace - 0.08) * 4, 0, 1) : 0 });
  }
  /** Nose to the dark and everything she has. */
  leave() { const up = times(this.flight.view.star.direction, -1); steer(this.flight, unit(plus(up, unit(this.flight.velocity), 0.25))); Object.assign(this.flight.ship.controls, { throttle: 1, brake: 0 }); }
}

/**
 * One dive, from where a jump lets go until high and cooling again. A pilot is:
 *   depth         how deep in the gas they mean to go: 1 is where it kills
 *   pace, dive    how fast they go round, and how fast they come in, radii a second
 *   leave(r, seconds in the gas, warnings, seconds in all, seconds below the line that kills)   when to pull away
 *   dodge         climb when a flare is warned of: until it has 'struck', or until it is all 'clear'
 */
export function dive(flight, { depth = 0.8, pace = 0.5, dive: fastest = 0.8, leave, dodge = null, stabiliser = true, cooling = true, watch = () => {} }) {
  const { ship } = flight, hands = new Hands(flight), r = ship.readings, { top, kill } = bands(flight.system.facts);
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
    hands.ride(up ? top * 1.3 : top - (top - kill) * depth, pace, fastest);
    note();
  });
  log.seconds = t;
  log.coreLeaving = log.peak = r.core;
  ship.controls.stabiliser = false;
  pass(flight, (now) => now > 30 || over(), (now) => {
    if (flight.skim.height < 6) hands.leave(); else Object.assign(ship.controls, { throttle: 0, brake: 0, pitch: 0, yaw: 0 });
    if (r.core > log.peak) { log.peak = r.core; log.peakAfter = now; }
    t = log.seconds + now;
    note();
  });
  off.forEach((f) => f());
  return Object.assign(log, { to: log.destroyed ? 0 : r.fuel, hull: r.hull });
}

export const TIMID = { depth: 0.3, dive: 0.6, leave: (r, t, w, all) => t > 9 || all > 60 };
export const GOOD = { depth: 0.82, dodge: 'struck', leave: (r) => r.fuel > 0.995 || r.core > 0.62 || r.hull < 0.6 };
/** The good pilot's hands, but does not believe in flares. */
export const DEAF = { ...GOOD, dodge: null };
/** Wants it all at once, and does not look at the hull. */
export const GREEDY = { depth: 1.25, dive: 1.1, leave: (r) => r.fuel > 0.995 };
/** Cuts through below the line that kills, fast, and out again at once. */
export const RECKLESS = { depth: 1.04, pace: 0.9, dive: 1, leave: (r, t, w, all, beyond) => beyond > 0.3 || r.fuel > 0.995 || r.hull < 0.75 };
/** Knows nothing but the lamps: goes until one comes on, then leaves. */
export const NOVICE = { depth: 0.6, dive: 0.65, dodge: 'clear', leave: (r, t, w) => r.fuel > 0.995 || w.heat !== 'ok' || w.hull !== 'ok' || w.power === 'bad' };

export function arrive(stars, id, { seed = 7, parts = [] } = {}) {
  const flight = new Flight({ ship: new Ship({ seed, parts }), stars, seed });
  if (id !== 'sun') jumpTo(flight, id);
  return flight;
}

/**
 * Does what the card says, to the letter, `late` seconds after it says so, and nothing else: no judgement,
 * no look at a needle, the throttle left wide open wherever the card does not say to shut it.
 * Returns every card shown, each with its time `t`, up to `done` or the limit.
 */
export function obey(flight, guide, { late = 0.5, under = 0, limit = 400, done = () => false } = {}) {
  const { ship } = flight, said = [], waiting = [];
  let doing = null;
  /** Puts the ring `above` degrees over the star's edge, on the side it is already. */
  const ring = (above) => {
    const down = flight.view.star.direction, up = times(down, -1), nose = Math.asin(1 / Math.max(1, flight.view.star.distance)) + above * RAD, ahead = turned([0, 0, -1], flight.heading);
    let level = plus(ahead, up, -dot(ahead, up));
    if (size(level) < 0.05) level = cross(up, [0.3, 1, 0.2]);
    steer(flight, plus(times(unit(level), Math.sin(nose)), down, Math.cos(nose)));
  };
  const seconds = pass(flight, done, (t) => {
    const card = guide.step(TICK), c = ship.controls;
    if (card.title !== said.at(-1)?.title) said.push({ ...card, t });
    waiting.push([t, card]);
    while (waiting.length && waiting[0][0] <= t - late) doing = waiting.shift()[1];
    Object.assign(c, { pitch: 0, yaw: 0 });
    if (!doing || flight.phase !== 'cruise') return;
    const { id, title, text } = doing;
    if (id === 'approach') { steer(flight, flight.view.star.direction); c.throttle = 1; }
    else if (id === 'edge') ring(title === 'LOWER' ? -5 : 0);
    else if (id === 'skim') ring(text.includes('under') ? -under : 0);
    else if (id === 'ease') ring(8);
    else if (['flare', 'leave', 'hot', 'full', 'out'].includes(id)) { steer(flight, times(flight.view.star.direction, -1)); c.throttle = 1; }
    else if (id === 'cool') c.throttle = 0;
    else if (id === 'home') flight.goHome();
    else if (id === 'turn' && flight.view.aim) steer(flight, flight.view.aim);
    else if (id === 'charge') c.charge = true;
    else if (id === 'pull') flight.pullLever();
    if (text.includes('gently')) { c.pitch *= 0.5; c.yaw *= 0.5; }
  }, limit);
  return { said, seconds };
}
