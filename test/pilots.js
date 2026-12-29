// Pilots who fly the real controls and see only what a player sees: the needles, the star and the horizon.
import { Flight } from '../src/world/flight.js';
import { cross, dot, plus, size, times, turned, unit } from '../src/world/near-star.js';
import { Ship } from '../src/ship/ship.js';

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
 * Holds a climb rate (log height a second) as a player does: nose on the star's edge to hold her there,
 * under it to go down, over it to climb, and never so far that the edge leaves the glass until it is time to go. Far out, straight at the star or straight away from it.
 */
class Hands {
  constructor(flight) { this.flight = flight; this.trim = 0; this.climb = 0; this.last = null; }
  height() { return this.flight.view.star.distance - 1; }
  fly(climb, throttle, away = false) {
    const { view, ship } = this.flight, up = times(view.star.direction, -1), height = this.height(), now = Math.log(height + 0.1);
    if (this.last !== null) this.climb += ((now - this.last) / TICK - this.climb) * 0.2;
    this.last = now;
    this.trim = clamp(this.trim + (climb - this.climb) * 0.35 * TICK, -0.12, 0.12);
    const edge = Math.asin(1 / Math.max(1, view.star.distance)), want = clamp((climb + this.trim) / 0.3, -1, 1), low = clamp((5 - height) / 3, 0, 1);
    const near = edge + clamp(want * 24, -11, away ? 24 : 12) * RAD, far = want > 0 ? Math.PI / 2 + Math.asin(want) * 0.98 : 0;
    const nose = far + (near - far) * low;
    const ahead = turned([0, 0, -1], view.heading);
    let level = plus(ahead, up, -dot(ahead, up));
    if (size(level) < 0.05) level = cross(up, [0.3, 1, 0.2]);
    let way = plus(times(unit(level), Math.sin(nose)), up, -Math.cos(nose));
    for (const c of view.companions) if (c.distance < 4) way = plus(way, c.direction, -1.5 * Math.max(0, dot(way, c.direction)) - 4 / c.distance ** 3); // another star in the way
    steer(this.flight, unit(way));
    ship.controls.throttle = throttle;
  }
}

/**
 * One dive, from arrival until high and cooling again. A pilot is:
 *   skin, stress  how far up those needles they are willing to hold the ship
 *   height        or hold this height instead
 *   leave(r, t, warnings)   when to pull away
 *   dodge         back off when a flare is warned of: until it has 'struck', or until it is all 'clear'
 */
export function dive(flight, { skin = 0.6, stress = 0.6, height = null, throttle = 0.75, leave, dodge = null, stabiliser = true, cooling = true, watch = () => {} }) {
  const { ship } = flight, hands = new Hands(flight), r = ship.readings;
  const log = { from: r.fuel, trips: [], closest: 99, leastBus: 1, leastHull: 1, peak: 0, creaks: 0 };
  let danger = false, struck = 0, before = [r.skin, r.stress], seen = -1, t = 0;
  const off = [ship.on('tripped', (e) => { log.trips.push(e.why); log.coreLeaving = log.peak = r.core; }), ship.on('creak', () => log.creaks++),
    flight.on('flareWarning', () => { danger = true; struck = Infinity; }), flight.on('clear', () => (danger = false)), flight.on('flare', () => { log.flared = true; struck = t; })];
  Object.assign(ship.controls, { stabiliser, cooling });
  const note = () => {
    log.closest = Math.min(log.closest, hands.height() + 1);
    log.leastBus = Math.min(log.leastBus, r.bus);
    log.leastHull = Math.min(log.leastHull, r.hull);
    watch(t, flight);
  };
  t = pass(flight, (now) => (t = now) > 150 || leave(r, now, ship.warnings) || log.trips.length > 0 || flight.phase !== 'cruise', (now) => {
    // Needles still climbing will settle higher: read them a little ahead.
    const hot = r.skin + ((r.skin - before[0]) / TICK) * 3, strained = r.stress + ((r.stress - before[1]) / TICK) * 0.6;
    before = [r.skin, r.stress];
    seen += (Math.max(hot - skin, strained - stress) - seen) * 0.12;
    let climb;
    if (danger && (dodge === 'clear' || (dodge === 'struck' && now < struck + 3))) climb = 0.25;
    else if (height !== null) climb = clamp(0.9 * Math.log((height + 0.1) / (hands.height() + 0.1)), -0.28, 0.28);
    else climb = clamp(0.4 * seen, -0.27, 0.2);
    // Not climbing as asked: open the throttle.
    hands.fly(climb, clamp(throttle + (climb - hands.climb) * 2, throttle, 1));
    note();
  });
  log.seconds = t;
  if (!log.trips.length) log.coreLeaving = log.peak = r.core;
  ship.controls.stabiliser = false;
  pass(flight, (now) => now > 30 || log.trips.length > 0 && now > 5 || flight.phase !== 'cruise', (now) => {
    if (hands.height() < 6) hands.fly(0.31, 1, true); else Object.assign(ship.controls, { throttle: 0, pitch: 0, yaw: 0 });
    if (r.core > log.peak) { log.peak = r.core; log.peakAfter = now; }
    if (now < 12) log.fuelAway = r.fuel;
    note();
  });
  off.forEach((f) => f());
  return Object.assign(log, { to: r.fuel, hull: r.hull });
}

export const TIMID = { skin: 0.3, stress: 0.35, leave: (r, t) => t > 45 || r.core > 0.35 };
export const GOOD = { skin: 0.66, stress: 0.66, dodge: 'struck', leave: (r) => r.fuel > 0.995 || r.core > 0.68 };
/** The good pilot's hands, but does not believe in flares. */
export const DEAF = { ...GOOD, dodge: null };
export const GREEDY = { skin: 0.95, stress: 0.95, throttle: 1, leave: (r) => r.core > 0.97 };
/** Knows nothing but the lamps: goes until one comes on, then leaves. */
export const NOVICE = { skin: 0.6, stress: 0.55, dodge: 'clear', leave: (r, t, w) => r.fuel > 0.995 || w.heat !== 'ok' || w.power === 'bad' };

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
