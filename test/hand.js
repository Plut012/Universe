// A hand on a mouse, with a person's faults: it acts on what was on the glass a fifth of a second ago, moves in strokes that land about a
// seventh long or short, trembles, and has to be lifted when it runs out of desk. It drives the real src/pilot.js with real pointer events, so the three habits
// of the mouse can be given the same things to do and compared.
//
// It is a script and not a person. What it is good for is telling habits apart that ask different things of the same hand.
import { Pilot } from '../src/pilot.js';
import { cross, dot, plus, size, times, turned, unit } from '../src/world/near-star.js';
import { Dice } from '../src/world/random.js';
import { tuning } from '../src/tuning.js';
import { Hands } from './pilots.js';

const RAD = Math.PI / 180, TICK = 1 / 60, SEES = 0.2;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

/** Where a way in the sky lies from the nose, in degrees: right and up. */
export function offNose(flight, way) {
  const [a, b, c, w] = flight.heading, [x, y, z] = turned(way, [-a, -b, -c, w]), flat = Math.hypot(x, y) || 1e-9, wide = Math.atan2(flat, -z) / RAD;
  return { x: (x / flat) * wide, y: (y / flat) * wide, wide };
}

/** Two people: one who has never flown her, and one who has got the feel of her. */
export const NEW = {}, USED = { ahead: 0.5, gain: 50, chase: 0.9, click: true };

export class MouseHand {
  /**
   * @param habit 'follow', 'stays' or 'returns'
   * @param ahead for how many seconds of her turning they allow: 0.25 is somebody new to her
   * @param gain degrees off at which they have the stick all but over: a beginner leans on it for longer
   * @param chase for how many seconds of a moving thing's way they allow, putting a mark down ahead of it
   * @param click whether they know that the left button steadies her
   * @param desk pixels of mouse from one side of the mat to the other
   * @param cabin a whole game to do it in, moved on by `tick`; without one, the pilot and the flight alone
   */
  constructor(flight, habit, { seed = 1, ahead = 0.25, click = false, gain = 32, chase = 0.45, desk = 900, tremble = 1.3, coarse = 0.14, cabin = null, tick = null } = {}) {
    Object.assign(this, { flight, habit, ahead, click, gain, chase, tick, desk, tremble, coarse, dice: new Dice(seed), seen: [], t: 0, travel: 0, lifts: 0, at: { x: 0, y: 0 }, stroke: null, rest: 0, lifted: 0, carry: { x: 0, y: 0 } });
    if (cabin) { this.pilot = cabin.pilot; this.pilot.habits.mouse = habit; this.target = cabin.pilot.stage.canvas; return; }
    this.target = window;
    this.stage = { held: true, flies: true, freed: false, canvas: null, hands: null, leaningOn: null };
    this.pilot = new Pilot({ ship: flight.ship, flight, habits: { mouse: habit, flipMouse: false, flipKeys: false, mouseRolls: false } });
    this.pilot.attach(null, this.stage);
  }
  dispose() { if (!this.tick) this.pilot.dispose(); }

  /** How far the hand wants to go, in pixels, for what it sees: the way to the star, where the mark or the stick is, and how fast she is turning. */
  #wants({ goal, lead, stick, spin }, drift) {
    const { pilot } = this;
    if (this.habit === 'follow') {
      // Put the mark on the star. One stroke of the wrist goes only so far.
      const px = tuning.flight.markPixels * pilot.screen, x = (goal.x + drift.x * this.chase - lead.x) * px, y = (goal.y + drift.y * this.chase - lead.y) * px, far = Math.hypot(x, y), k = far > 420 ? 420 / far : 1;
      return goal.wide < 0.7 && !lead.wide && Math.hypot(drift.x, drift.y) < 1 ? { x: 0, y: 0 } : { x: x * k, y: y * k };
    }
    // Lean the stick towards the star, less as it nears, allowing for how she runs on; and back to the middle when it is there, or to where it keeps up with something that moves.
    const x = goal.x - (spin.x - drift.x) * this.ahead, y = goal.y - (spin.y - drift.y) * this.ahead, far = Math.hypot(x, y), near = goal.wide < 2.5 && far < 2.5;
    const over = near ? 0 : clamp(0.12 + far / this.gain, 0, 0.9), { stickSlack: slack, yawRate, pitchRate } = tuning.flight, dx = drift.x * RAD / yawRate, dy = drift.y * RAD / pitchRate, pace = Math.min(1, Math.hypot(dx, dy)), hold = pace > 0.03 ? (slack + (1 - slack) * pace ** (1 / 1.35)) / pace : 0;
    const want = { x: (x / (far || 1)) * over + dx * hold, y: (y / (far || 1)) * over + dy * hold }, wide = Math.max(1, Math.hypot(want.x, want.y));
    // A stick that springs back has to be pushed on, for as long as it is wanted over.
    const again = this.habit === 'returns' ? 0.3 / tuning.flight.stickRest : 0;
    return { x: (want.x / wide - stick.x + want.x * again) * pilot.reach, y: (want.y / wide - stick.y + want.y * again) * pilot.reach, centre: near && !hold && Math.hypot(stick.x, stick.y) > 0.01 };
  }

  /** One frame. `goal` is the way the nose is wanted. */
  step(goal) {
    const { pilot, flight, dice } = this;
    this.t += TICK;
    const lead = pilot.lead;
    this.seen.push({ t: this.t, goal: offNose(flight, goal), lead: { ...lead, wide: Math.hypot(lead.x, lead.y) }, stick: { ...pilot.hand }, spin: { x: flight.turning[1] / RAD, y: flight.turning[0] / RAD } });
    // How fast the thing itself moves among the stars, as the eye makes it out over the last third of a second: four fifths of it, late.
    const now = this.seen.at(-1), then = this.seen.find((s) => s.t > now.t - 0.3), gap = now.t - then.t;
    now.goalAt = unit(goal);
    this.drift = { x: 0, y: 0 };
    if (gap > 0.15) { const a = offNose(flight, then.goalAt), b = offNose(flight, now.goalAt); if (Math.hypot(b.x - a.x, b.y - a.y) / gap < 60) this.drift = { x: ((b.x - a.x) / gap) * 0.8, y: ((b.y - a.y) / gap) * 0.8 }; }
    while (this.seen.length > 1 && this.seen[1].t <= this.t - SEES) this.seen.shift();
    if (this.lifted > 0) this.lifted -= TICK;
    else if (this.stroke) this.#go();
    else if ((this.rest -= TICK) <= 0) {
      const want = this.#wants(this.seen[0], this.drift), far = Math.hypot(want.x, want.y);
      if (want.centre && this.click) { this.#event('pointerdown'); this.#event('pointerup'); this.rest = SEES; }
      else if (far > 3) {
        if (Math.hypot(this.at.x + want.x, this.at.y + want.y) > this.desk / 2) { this.lifted = 0.3; this.lifts++; this.at = { x: -want.x * 0.4, y: -want.y * 0.4 }; } // out of desk: up, back and down again
        const slip = () => 1 + (dice.roll() + dice.roll() - 1) * this.coarse * 2, k = slip(), aside = (slip() - 1) * 0.5;
        this.stroke = { x: want.x * k - want.y * aside, y: want.y * k + want.x * aside, t: 0, seconds: 0.16 + 0.05 * Math.log2(1 + far / 10) };
      }
    }
    // It is never quite still.
    this.#move((dice.roll() - 0.5) * this.tremble, (dice.roll() - 0.5) * this.tremble);
    if (this.tick) return this.tick();
    pilot.update(TICK);
    flight.step(TICK);
  }
  #go() {
    const s = this.stroke, shape = (k) => k * k * k * (10 - 15 * k + 6 * k * k), from = shape(clamp(s.t / s.seconds, 0, 1));
    s.t += TICK;
    const by = shape(clamp(s.t / s.seconds, 0, 1)) - from;
    this.#move(s.x * by, s.y * by);
    if (s.t < s.seconds) return;
    this.stroke = null;
    // On a stick the eye is on the star the whole time; a mark is put down, and looked at, unless it is being kept on something that moves.
    this.rest = this.habit !== 'follow' ? 0.1 : Math.hypot(this.drift.x, this.drift.y) < 5 ? SEES : 0.05;
  }
  #move(x, y) {
    const c = this.carry; c.x += x; c.y += y;
    const dx = Math.round(c.x), dy = Math.round(c.y);
    if (!dx && !dy) return;
    c.x -= dx; c.y -= dy;
    this.at.x += dx; this.at.y += dy; this.travel += Math.hypot(dx, dy);
    this.#event('pointermove', { movementX: dx, movementY: dy });
  }
  #event(type, more = {}) { this.target.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', pointerId: 1, button: 0, bubbles: true, ...more })); }
}

/** Turns to a star `degrees` off, `round` from straight right, and stops with it in the ring. Seconds until it is there for good, how far she ran past, and the hand's travel. */
export function turnTo(flight, habit, degrees, round, how = {}) {
  const hand = new MouseHand(flight, habit, how), a = degrees * RAD, r = round * RAD, goal = turned([Math.sin(a) * Math.cos(r), Math.sin(a) * Math.sin(r), -Math.cos(a)], flight.heading), ring = tuning.flight.alignedDegrees;
  let inside = null, past = 0, reached = false, t = 0;
  // Past it is measured along the way she came: how far beyond the star the nose went.
  const start = turned([0, 0, -1], flight.heading), axis = unit(cross(start, goal)), beyond = () => { const n = turned([0, 0, -1], flight.heading); return Math.atan2(dot(cross(goal, n), axis), dot(goal, n)) / RAD; };
  for (; t < 40; t += TICK) {
    hand.step(goal);
    const { wide } = offNose(flight, goal), still = Math.hypot(flight.turning[0], flight.turning[1]) / RAD < 2;
    if (wide < 20) reached = true;
    if (reached) past = Math.max(past, beyond());
    if (wide < ring && still) { inside ??= t; if (t - inside > 0.8) break; } else inside = null;
  }
  hand.dispose();
  return { seconds: inside ?? t, past, travel: hand.travel, lifts: hand.lifts, off: offNose(flight, goal).wide, done: inside !== null };
}

/** Keeps the nose on something that moves, for so many seconds. `goal(flight)` is the way to it now. How far off the nose was, as a rule and at worst, after the first two seconds. */
export function keepOn(flight, habit, seconds, goal, how = {}) {
  const hand = new MouseHand(flight, habit, how), off = [];
  for (let t = 0; t < seconds && flight.phase === 'cruise'; t += TICK) { const g = goal(flight, t); hand.step(g); if (t > 2) off.push(offNose(flight, g).wide); }
  hand.dispose(); off.sort((a, b) => a - b);
  return { mean: off.reduce((s, v) => s + v, 0) / off.length, worst: off[Math.floor(off.length * 0.95)], travel: hand.travel / seconds, lifts: hand.lifts, lived: flight.phase === 'cruise' };
}

/** A diver whose nose is brought round by a mouse: for `dive` in pilots.js, which moves time on itself. */
export class MouseDiver extends Hands {
  constructor(flight, habit, how) {
    super(flight);
    this.hand = new MouseHand(flight, habit, how);
    this.goal = turned([0, 0, -1], flight.heading);
    this.off = []; // how far the nose was from where the diver wanted it, in every frame
    // `dive` steps the flight thirty times a second; the hand works in every frame of it.
    this.real = flight.step;
    flight.step = (dt) => { flight.step = this.real; const { roll } = flight.ship.controls, d = this.hand.pilot.down; d.clear(); if (roll > 0.25) d.add('d'); if (roll < -0.25) d.add('a'); for (let t = 0; t < dt - 1e-6; t += TICK) { this.hand.step(this.goal); this.off.push(offNose(flight, this.goal).wide); } flight.step = this.wrapped; };
    this.wrapped = flight.step;
  }
  point(way) { this.goal = unit(way); }
  dispose() { this.hand.dispose(); this.flight.step = this.real; }
}

/** The way to a place just off the edge of the world she is beside, on the side she is going. */
export function byTheEdge(flight, above = 5) {
  const up = unit(flight.at), level = plus(flight.velocity, up, -dot(flight.velocity, up)), nose = Math.asin(Math.min(1, 1 / size(flight.at))) + above * RAD;
  return unit(plus(times(unit(level), Math.sin(nose)), up, -Math.cos(nose)));
}
