// Recorded states for the cabin exhibit: real flights by the scripted pilots from test/pilots.js,
// taped thirty times a second and played back. Nothing here is typed in by hand.
import { Flight } from '../src/world/flight.js';
import { plus, unit } from '../src/world/near-star.js';
import { Events } from '../src/world/events.js';
import { Ship } from '../src/ship/ship.js';
import { arrive, dive, GOOD, GREEDY, pass, steer } from '../test/pilots.js';

const RATE = 30, SEED = 7;
const HEARD = { ship: ['creak', 'sag', 'charged', 'hurt', 'full', 'destroyed', 'scorched', 'warning', 'broke', 'scoop'], flight: ['arrived', 'departed', 'flareWarning', 'flare', 'clear', 'home'] };

/** Tapes a flight. Call `take()` once per pilot's tick. */
function tape(flight) {
  const { ship } = flight, frames = [], waiting = [];
  for (const [of, names] of Object.entries(HEARD)) for (const name of names) (of === 'ship' ? ship : flight).on(name, (detail) => waiting.push({ of, name, detail }));
  const take = () => frames.push({ readings: { ...ship.readings }, warnings: { ...ship.warnings }, controls: { ...ship.controls }, view: flight.view,
    phase: flight.phase, phaseT: flight.phaseT, offTarget: flight.offTarget, skim: { ...flight.skim }, system: flight.system, target: flight.target, reach: flight.reach(), events: waiting.splice(0) });
  const find = (name) => frames.findIndex((f) => f.events.some((e) => e.name === name));
  return { frames, take, find, cut: (middle, before, after) => frames.slice(Math.max(0, middle - before * RATE), middle + after * RATE) };
}

const been = (flight) => [{ name: 'Earth', ly: 0, note: 'home port' }, ...(flight.system.id === 'sun' ? [] : [{ name: flight.system.name, ly: flight.system.ly }])];

/** Plays a tape back as a ship and a flight that can be read but not flown. */
class Replay {
  constructor(frames, flight, log) {
    const heard = { ship: new Events(), flight: new Events() }, first = frames[0];
    Object.assign(this, { frames, heard, log, time: 0, at: -1 });
    this.ship = { readings: { ...first.readings }, warnings: { ...first.warnings }, controls: { ...first.controls }, parts: [], on: (name, fn) => heard.ship.on(name, fn) };
    const now = () => frames[Math.max(0, this.at)];
    this.flight = { systems: flight.systems, on: (name, fn) => heard.flight.on(name, fn), reach: () => now().reach, choose: () => false, pullLever: () => 'busy', goHome: () => 'busy',
      get system() { return now().system; }, get target() { return now().target; }, get phase() { return now().phase; }, get phaseT() { return now().phaseT; }, get offTarget() { return now().offTarget; }, get skim() { return now().skim; },
      view: first.view };
    this.step(0);
  }
  get seconds() { return this.frames.length / RATE; }
  step(dt) {
    const { frames, ship, flight } = this;
    this.time += dt;
    if (this.time * RATE >= frames.length - 1) { this.time = 0; this.at = -1; }
    const i = Math.floor(this.time * RATE), k = this.time * RATE - i, a = frames[i], b = frames[i + 1] ?? a;
    for (; this.at < i; ) for (const e of frames[++this.at].events) this.heard[e.of].emit(e.name, e.detail);
    const mix = (x, y) => x + (y - x) * k, each = (p, q) => p.map((v, n) => mix(v, q[n]));
    for (const key of Object.keys(a.readings)) ship.readings[key] = mix(a.readings[key], b.readings[key]);
    Object.assign(ship.warnings, a.warnings);
    Object.assign(ship.controls, a.controls, { throttle: mix(a.controls.throttle, b.controls.throttle) });
    const va = a.view, vb = b.view, turn = va.heading.reduce((s, v, n) => s + v * vb.heading[n], 0) < 0 ? vb.heading.map((v) => -v) : vb.heading;
    const heading = each(va.heading, turn), size = Math.hypot(...heading);
    flight.view = { ...va, origin: each(va.origin, vb.origin), heading: heading.map((v) => v / size), flare: mix(va.flare, vb.flare), speed: mix(va.speed, vb.speed),
      star: { ...va.star, direction: unit(each(va.star.direction, vb.star.direction)), distance: va.star.facts === vb.star.facts ? mix(va.star.distance, vb.star.distance) : va.star.distance } };
  }
}

function live(stars) {
  const flight = new Flight({ ship: new Ship({ seed: SEED }), stars, seed: SEED });
  return { ship: flight.ship, flight, log: been(flight), step: (dt) => flight.step(dt), live: true };
}

function replay(flight, frames, log) {
  const r = new Replay(frames, flight, log);
  return { ship: r.ship, flight: r.flight, log, step: (dt) => r.step(dt), seconds: r.seconds, live: false };
}

function charging(stars) {
  const flight = new Flight({ ship: new Ship({ seed: SEED }), stars, seed: SEED }), { ship } = flight, log = been(flight), t = tape(flight);
  pass(flight, (now) => now > 1.2, t.take);
  flight.choose('sirius');
  const way = unit(plus(flight.target.position, flight.system.position, -1));
  Object.assign(ship.controls, { cooling: true, charge: true });
  let ready = Infinity;
  pass(flight, (now) => now > ready + 3, (now) => { steer(flight, way); if (ready === Infinity && flight.offTarget < 1.5 && ship.readings.charge === 1) ready = now; t.take(); }, 40);
  return replay(flight, t.frames, log);
}

function deepDive(stars) {
  const flight = arrive(stars, 'sirius', { seed: SEED }), log = been(flight), t = tape(flight);
  dive(flight, { ...GOOD, watch: t.take });
  const closest = t.frames.reduce((best, f, i) => (f.view.star.distance < t.frames[best].view.star.distance ? i : best), 0);
  return replay(flight, t.cut(closest, 14, 12), log);
}

/** A good dive at Barnard's Star, but the drive is set charging while still down in it: more than the bus can carry. */
function powerSag(stars) {
  const flight = arrive(stars, 'barnards-star', { seed: SEED }), log = been(flight), t = tape(flight);
  let ticks = 0;
  dive(flight, { ...GOOD, leave: (r, now) => now > 16, watch: () => { if (++ticks > 30 * RATE) flight.ship.controls.charge = flight.phase === 'cruise'; t.take(); } });
  const sag = t.find('sag'), low = t.frames.reduce((best, f, i) => (f.readings.bus < t.frames[best].readings.bus ? i : best), 0);
  return replay(flight, t.cut(sag >= 0 ? sag : low, 7, 11), log);
}

function destroyed(stars) {
  const flight = arrive(stars, 'barnards-star', { seed: SEED }), log = been(flight), t = tape(flight);
  dive(flight, { ...GREEDY, watch: t.take });
  pass(flight, () => flight.phase === 'cruise', t.take); // and the quiet after
  const end = t.find('destroyed');
  return replay(flight, t.cut(end >= 0 ? end : t.frames.length - 1, 12, 4), log);
}

export const STATES = [
  { id: 'rest', title: 'At rest', make: live },
  { id: 'charging', title: 'Charging', make: charging },
  { id: 'dive', title: 'Deep in a dive', make: deepDive },
  { id: 'sag', title: 'Power sag', make: powerSag },
  { id: 'destroyed', title: 'Destroyed', make: destroyed },
];
