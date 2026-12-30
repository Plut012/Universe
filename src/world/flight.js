// Where the ship is and how it moves: cruising near a star, jumping between stars, being towed home.
//
// Runs on a fixed step inside, so the same inputs give the same flight at any frame rate.
// Axes are those of src/sky/coords.js: +Y celestial north, +X right ascension 0, right ascension
// growing towards -Z. The ship looks along its own -Z with +Y up. pitch 1 is nose up, yaw 1 is nose right.
//
// HANDLING  She has momentum. She goes on the way she is going until her engine, her brakes or a star's
//           gravity changes it, and nothing else ever does:
//             Open, the engine works towards going the way the nose points, at that share of `topSpeed`. It
//             is heavy work: her course comes round seconds after her nose, and until then she drifts.
//             Below `gripFrom` it only gets weaker. Shut, she coasts, for ever. Near planets and far from stars it
//             also bends her course round after her nose (`sideGrip`), and never slows her by it; low over a world, or
//             anywhere on the fall to a star, it does not.
//             The brakes push against the way she is going, for as long as they are held.
//             Gravity grows with the inverse square. Low over a red dwarf it is stronger than the engine.
//             Gas shakes her about, more the thicker it is.
//           Nothing holds her off a star or steers her round it, and her nose turns only when it is told to
//           or shaken. There is one kindness, far out: let go anywhere near her target and she settles on it,
//           even from a little past it, because she is heavy and nobody lets go on time. A hand on the stick
//           is always stronger, and once it has turned her away from the target she stays away until it
//           brings her back (#aim). Near a star that help is gone.
//
// CROSSING  Planets are where they truly are, so between them she needs a drive of its own. `cross(true)` engages it:
//           no gravity, no drift to speed of, and the throttle picks a speed from a planet’s own scale to Saturn in under a minute.
//           Nothing slows her for a planet: too fast goes by it, or into it. `cross(false)` lets go, and in about a second she
//           is down to manoeuvring beside whatever is near. Near a world, `at` and `velocity` are in its radii (`beside` says
//           which); everywhere else they are in the star's.
// PASS      Close over a world the recorders run by themselves. `pass` is what they have.
import { tuning } from '../tuning.js';
import { Events } from './events.js';
import { bands, conditions, cross, dot, placeBodies, plus, size, spun, swing, times, turned, unit } from './near-star.js';
import { Dice, wander } from './random.js';
import { gatherSystems, HOME } from './systems.js';
import { airBands, conditionsNear, gatherWorlds, iceAhead, patchBelow, ringCrossed } from './worlds.js';

export const STEP = 1 / 120;
const AHEAD = [0, 0, -1], DEG = 180 / Math.PI;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (t) => t * t * (3 - 2 * t);
/** Turns vector v into the ship's own frame. */
const inShip = (v, [x, y, z, w]) => turned(v, [-x, -y, -z, w]);
/** A turn by `angle` about a unit axis. */
const about = (axis, angle) => [...times(axis, Math.sin(angle / 2)), Math.cos(angle / 2)];

/** What the hand on the stick is doing about the target: degrees off it when this push began (null: hands off), the nearest it has brought her, and whether it has turned her away. */
const IDLE = { from: null, nearest: null, away: false };
/** How she lies to the nearest star: `height` over its face in radii of the main star, `depth` in its gas (0 above it, 1 where it kills, more below) and `closing`, radii a second towards it. */
const CLEAR = { height: Infinity, depth: 0, closing: 0 };
/** How many frames there are on the recorders' film. */
export const FRAMES = 16;
/** A fresh film: `frames` are { patch, good }, one for each patch of ground she has been over, in the order she came to them; `good` is 0 to 1. `taking` is how well it is going now, and `low` whether she has been near enough to count. */
const film = (id) => ({ id, frames: [], taking: 0, low: false, height: Infinity, depth: 0, closing: 0 });
/** How much of a film is worth having, 0 to 1. */
export const worth = (pass) => (pass ? pass.frames.reduce((sum, f) => sum + f.good, 0) / FRAMES : 0);
const angle = (a, b) => Math.atan2(size(cross(a, b)), dot(a, b));
const between = (a, b, t) => plus(times(a, 1 - t), b, t);

export class Flight {
  #events = new Events();
  #left = 0; // time not yet stepped
  #time = 0;

  constructor({ ship, stars, seed = 1, day = 0 }) {
    this.ship = ship;
    this.seed = seed;
    this.day = day; // which day it is among the planets
    this.dice = new Dice(seed);
    this.systems = gatherSystems(stars);
    this.phase = 'cruise';
    this.phaseT = 0;
    this.target = null;
    this.trip = null; // during a jump or tow: { from, to, along, seconds, rough }
    this.visit = 0;
    this.flare = 0;
    this.skim = { ...CLEAR };
    this.felt = [0, 0, 0];
    this.aiming = { ...IDLE };
    this.heading = [0, 0, 0, 1];
    this.#enter(this.systems.get(HOME), [0.39, 0.02, -0.92], 0); // the Sun ahead, and Orion to the left of it
    ship.on('destroyed', () => { this.phase = 'destroyed'; this.phaseT = 0; this.target = null; });
  }

  on(event, fn) { return this.#events.on(event, fn); }

  // --- Among planets ------------------------------------------------------------------------------

  /** Where she is, in radii of the star, whatever she is beside. */
  get fromStar() { return this.beside ? plus(this.beside.at, this.at, this.beside.radius) : this.at; }

  /** Engages the crossing drive, or lets it go. Returns null, or why not: 'busy', 'nowhere' to cross to, or 'deep' beside a star. */
  cross(on) {
    if (this.phase !== 'cruise') return 'busy';
    if (!on) {
      if (this.crossing !== 'on') return null;
      const near = this.worlds.map((w) => [size(plus(w.at, this.at, -1)) / w.radius, w]).sort((a, b) => a[0] - b[0])[0];
      this.crossing = 'dropping';
      this.dropTo = near && near[0] < tuning.world.near ? near[1] : null;
      return null;
    }
    if (this.crossing) return this.crossing === 'on' ? null : 'busy';
    if (!this.worlds.length) return 'nowhere';
    if (!this.beside && this.skim.height < tuning.cross.clear) return 'deep';
    this.#toStar();
    this.crossing = 'on';
    this.#events.emit('crossing', { on: true });
    return null;
  }

  /** The world the sight points out: the one beside her, or else the nearest to the way she points. */
  get heeded() {
    if (this.phase !== 'cruise') return null;
    if (this.beside) return this.beside;
    const nose = turned(AHEAD, this.heading), off = (w) => angle(nose, plus(w.at, this.at, -1));
    return this.worlds.length ? this.worlds.reduce((a, b) => (off(b) < off(a) ? b : a)) : null;
  }

  /** The nearest thing there is to fall on: `up`, a unit vector away from it, `height` and `closing` in the lengths she flies by, and the heights where its gas begins (`top`) and kills (`kill`). Null between planets. */
  get under() {
    if (this.phase !== 'cruise' || this.crossing) return null;
    if (this.beside) return { up: unit(this.at), height: this.pass.height > 1e6 ? size(this.at) - 1 : this.pass.height, closing: this.pass.closing, ...airBands() };
    const near = this.bodies.map((b) => ({ b, to: plus(this.at, b.at, -1) })).sort((p, q) => size(p.to) - p.b.radius - size(q.to) + q.b.radius)[0], { top, kill } = bands(near.b.facts);
    return { up: unit(near.to), height: size(near.to) - near.b.radius, closing: this.skim.closing, top: top * near.b.radius, kill: kill * near.b.radius };
  }

  /** Ice she will go through if nothing changes: { seconds, thick }, or null. */
  get iceAhead() { return this.beside ? iceAhead(this.beside.facts, this.at, this.velocity) : null; }

  /** How she lies to a world: its direction, its distance in its own radii, and the seconds to it at this speed (Infinity if she is not nearing it). */
  toWorld(world) {
    const to = plus(world.at, this.fromStar, -1), far = size(to), closing = dot(this.velocity, to) / far * (this.beside?.radius ?? 1);
    return { direction: times(to, 1 / far), distance: far / world.radius, seconds: closing > 0 ? far / closing : Infinity };
  }

  /** Back to lengths in the star's radii. */
  #toStar() {
    if (!this.beside) return;
    this.#leavePass();
    [this.at, this.velocity, this.beside] = [this.fromStar, times(this.velocity, this.beside.radius), null];
  }

  #leavePass() {
    const { pass } = this;
    if (pass?.low) this.#events.emit('passed', { id: pass.id, share: worth(pass) });
    this.pass = null;
  }

  /** The crossing drive's share of a step. */
  #crossOver(dt) {
    const t = tuning.cross, star = this.bodies[0].radius, dropping = this.crossing === 'dropping', throttle = this.ship.throttle;
    const aim = dropping ? tuning.flight.topSpeed * (this.dropTo?.radius ?? 1) : t.slow * (t.fast / t.slow) ** throttle;
    const nose = turned(AHEAD, this.heading), pace = Math.max(t.slow / 20, size(this.velocity));
    // Speed is felt by ratios here, so it is by ratios that it changes.
    const next = Math.exp(Math.log(pace) + (Math.log(aim) - Math.log(pace)) * (1 - Math.exp(-dt / (dropping ? t.dropSeconds : t.seconds))));
    const way = unit(plus(unit(size(this.velocity) > 1e-9 ? this.velocity : nose), nose, dt / t.swingSeconds));
    const from = this.at;
    this.velocity = times(way, next);
    this.at = plus(from, this.velocity, dt);
    this.speed = clamp(Math.log(next / t.slow) / Math.log(t.fast / t.slow));
    this.felt = [0, 0, clamp(Math.log(next / pace) / dt / 4, -1, 1)].map((v) => -v * 0.5);
    // One step can be longer than a planet is wide, so what counts is how near its path came.
    const nearest = (at) => { const to = plus(at, from, -1), along = clamp(dot(to, way) / (next * dt)) * next * dt; return size(plus(to, way, -along)); };
    if (nearest([0, 0, 0]) < star || this.worlds.some((w) => nearest(w.at) < w.radius)) return this.ship.destroy('surface');
    if (!dropping && size(this.at) < 1 + t.clear * 0.8) { this.crossing = 'dropping'; this.dropTo = null; } // a star's gravity breaks the drive
    if (this.crossing !== 'dropping' || next > aim * 1.15) return;
    const to = this.dropTo;
    this.crossing = this.dropTo = null;
    this.ship.controls.throttle = tuning.cross.leave; // a lever set for crossing means nothing here, so it comes back to the middle
    if (to) {
      [this.at, this.velocity, this.beside] = [times(plus(this.at, to.at, -1), 1 / to.radius), times(this.velocity, 1 / to.radius), to];
      this.pass = film(to.id);
    }
    this.#events.emit('crossing', { on: false, beside: to?.id ?? null });
  }

  /** The recorders: they run by themselves low over a world. Each new patch of ground takes the next frame of the film; one she comes back to can only get better. */
  #record(dt, here, turn) {
    const t = tuning.world, { facts } = this.beside, { shake } = this.ship.readings;
    let { pass } = this;
    const under = here.height < t.recordFrom;
    if (!under && pass.low && here.height > t.recordFrom * 1.15) { this.#leavePass(); pass = this.pass = film(this.beside.id); }
    const { top } = airBands(), near = clamp((t.recordFrom - here.height) / (t.recordFrom - top)) ** 1.4;
    pass.taking = under ? near * clamp(1 - 0.9 * shake - 0.3 * turn) : 0;
    Object.assign(pass, { height: here.height, depth: here.depth, closing: -dot(this.velocity, unit(this.at)) });
    if (!under) return;
    pass.low = true;
    const patch = patchBelow(facts, this.at);
    let frame = pass.frames.find((f) => f.patch === patch);
    if (!frame && pass.frames.length < FRAMES && pass.taking > 0.01) pass.frames.push((frame = { patch, good: 0 }));
    // Slower is better only because a patch then lies below for longer.
    if (frame && pass.taking > frame.good) frame.good += (pass.taking - frame.good) * (1 - Math.exp(-dt * t.recordRate));
  }

  // --- Choosing -----------------------------------------------------------------------------------

  /** Every system in range. `ly` is from here. 'return': enough fuel to get home from there too. 'skim': not without skimming. */
  reach() {
    if (this.phase !== 'cruise') return [];
    const { rangeLy } = this.ship.readings, list = [];
    for (const { id, name, ly: fromHome, position } of this.systems.values()) {
      if (id === this.system.id) continue;
      const ly = size(plus(position, this.system.position, -1));
      // Home is one long jump, with its own, longer range.
      if (id === HOME) { if (this.#canGoHome()) list.push({ id, name, ly, there: 'return' }); continue; }
      if (ly > rangeLy) continue;
      const left = this.ship.readings.fuel - ly * this.ship.fuelPerLy;
      list.push({ id, name, ly, there: left >= fromHome * this.ship.fuelPerLyHome ? 'return' : 'skim' });
    }
    return list.sort((a, b) => a.ly - b.ly);
  }

  /** Sets the target. False, and nothing changes, if it is out of reach. null clears it. */
  choose(id) {
    this.aiming = { ...IDLE };
    if (id === null) { this.target = null; return true; }
    if (!this.reach().some((s) => s.id === id)) return false;
    this.target = this.systems.get(id);
    return true;
  }

  get offTarget() {
    if (!this.target || this.phase !== 'cruise') return null;
    const a = turned(AHEAD, this.heading), b = this.#way(this.target);
    return Math.atan2(size(cross(a, b)), dot(a, b)) * DEG;
  }

  /** Jumps and returns null, or returns why not: 'busy', 'target', 'fuel', 'align' or 'charge'. */
  pullLever() {
    if (this.phase !== 'cruise') return 'busy';
    if (!this.target) return 'target';
    if (this.target.id === HOME) return this.goHome();
    return this.#jump(size(plus(this.target.position, this.system.position, -1)) * this.ship.fuelPerLy);
  }

  /** The one long jump home, from anywhere. Same answers, and 'home' if already there. Aims the needle at the Sun if it was elsewhere. */
  goHome() {
    if (this.phase !== 'cruise') return 'busy';
    if (this.system.id === HOME) return 'home';
    if (!this.#canGoHome()) return 'fuel';
    this.target = this.systems.get(HOME);
    return this.#jump(this.system.ly * this.ship.fuelPerLyHome);
  }

  #canGoHome() { return this.ship.readings.rangeHomeLy >= this.system.ly; }
  #way(system) { return unit(plus(system.position, this.system.position, -1)); }

  #jump(fuel) {
    if (this.ship.readings.fuel < fuel) return 'fuel';
    if (this.offTarget > tuning.flight.alignedDegrees) return 'align';
    if (this.ship.readings.charge < 1) return 'charge';
    const rough = clamp(this.ship.roughness + (0.1 * this.offTarget) / tuning.flight.alignedDegrees);
    this.ship.spendJump(fuel, rough);
    const ly = size(plus(this.target.position, this.system.position, -1));
    this.#leave('jumping', this.target, tuning.flight.jumpSeconds + ly * 0.12 + this.dice.between(-0.4, 0.6), rough);
    this.#events.emit('departed', { from: this.trip.from, to: this.trip.to, rough });
    return null;
  }

  // --- Moving -------------------------------------------------------------------------------------

  step(dt) {
    this.#left += Math.min(dt, 0.25); // a tab left alone does not come back to a wreck
    while (this.#left >= STEP - 1e-9) {
      this.#left -= STEP;
      this.#time += STEP;
      if (this.phase === 'cruise') this.#cruise(STEP);
      else if (this.phase === 'destroyed') this.#lost(STEP);
      else this.#travel(STEP);
    }
  }

  #cruise(dt) {
    const { ship } = this, t = tuning.flight, c = ship.controls;
    const here = this.beside ? conditionsNear(this.beside, this.at) : conditions(this.bodies, this.at), steer = [c.pitch, c.yaw, c.roll].map((v) => clamp(v, -1, 1));

    // Turning is heavy: the stick asks for a rate and the ship comes round to it. Rough gas asks as well.
    const loose = here.gas * (1 - ship.steadiness * 0.85) * t.buffet, rates = [t.pitchRate, t.yawRate, t.rollRate];
    const wanted = steer.map((v, i) => v * rates[i] + loose * wander(this.#time, this.seed, 5 + i)), idle = steer.map((v) => clamp(1 - Math.abs(v) * 8));
    // Crossing, the same kindness holds her on a world, until it is near enough to be flown at by eye.
    const world = this.crossing === 'on' && !this.target ? this.heeded : null, far = world && this.toWorld(world);
    const goal = this.target ? this.#way(this.target) : far?.distance > tuning.world.near ? far.direction : null;
    const off = this.#aim(steer.slice(0, 2), goal), clear = clamp((here.height - t.helpHeight) / 2);
    if (off !== null && off < t.settleDegrees && !this.aiming.away && clear) {
      const [x, y] = inShip(goal, this.heading), pull = t.settle * Math.min(1, (1 - off / t.settleDegrees) * 2) * clear;
      // However gently the stick leans the other way, it has the last word.
      [y, x].forEach((to, i) => { wanted[i] += to * pull * (steer[i] * to < 0 ? clamp(1 - Math.abs(steer[i]) * 50) : idle[i]); });
    }
    // Let go and she steadies sooner than she turned: heavy to start, not a chore to stop.
    this.turning = this.turning.map((w, i) => w + (wanted[i] - w) * (1 - Math.exp(-dt / (t.turnSeconds * ship.mass * (1 - 0.45 * idle[i])))));
    this.heading = unitQuaternion(spun(this.heading, [this.turning[0] * dt * 0.5, -this.turning[1] * dt * 0.5, -this.turning[2] * dt * 0.5, 1]));

    const turn = clamp(size(this.turning.map((w, i) => w / rates[i])));
    if (this.crossing) {
      this.#crossOver(dt);
      this.skim = this.beside || this.phase !== 'cruise' ? { ...CLEAR } : { height: size(this.at) - 1, depth: 0, closing: 0 };
      if (this.phase === 'cruise') ship.step(dt, { light: here.light, turn, homeLy: this.system.ly });
      return this.#outOfFuel();
    }

    // Everything that pushes her: engine, brakes, gravity, gusts.
    const pace = size(this.velocity), grip = (t.thrust / ship.mass) * Math.min(1, ship.throttle / t.gripFrom);
    let push = plus(times(turned(AHEAD, this.heading), grip * Math.max(ship.throttle, t.gripFrom)), this.velocity, -grip / t.topSpeed);
    // Bent, not braked: the same speed, another way.
    // Not on the fall towards a star, which is flown by her weight from the moment a jump lets go.
    const open = this.beside ? clear : clamp((here.height - t.openHeight) / 4);
    if (pace > 0.02 && ship.throttle > 0 && open > 0) {
      const nose = turned(AHEAD, this.heading), way = times(this.velocity, 1 / pace), off = angle(way, nose);
      const most = t.sideGrip * grip * Math.max(ship.throttle, t.gripFrom) * open * dt / Math.max(pace, 0.3) * Math.sin(Math.min(off, Math.PI / 2));
      if (off > 1e-4 && off < 3.1) this.velocity = times(turned(way, about(unit(cross(way, nose)), Math.min(off, most))), pace);
    }
    if (pace > 0) push = plus(push, this.velocity, -Math.min((t.brakes * ship.brake) / ship.mass, pace / dt) / pace);
    push = plus(push, [2, 3, 4].map((k) => wander(this.#time * 1.4, this.seed, k)), loose * t.gusts);
    this.felt = inShip(push, this.heading);
    push = plus(push, here.pull); // falling is not felt
    this.velocity = plus(this.velocity, push, dt);
    const from = this.at;
    this.at = plus(this.at, this.velocity, dt);
    this.speed = clamp(pace / t.topSpeed);
    this.skim = this.beside ? { ...CLEAR } : { height: here.height, depth: here.depth, closing: -dot(this.velocity, unit(plus(this.at, here.nearest.at, -1))) };

    this.#flares(dt);
    const near = Math.exp(-here.height / t.flareReach), burst = clamp((this.flare - 0.3) / 0.7);
    ship.step(dt, { light: here.light, gas: here.gas, depth: here.depth, surge: burst, flare: burst * near, speed: this.speed, gravity: here.gravity / t.thrust,
      tide: here.tide, turn, jolt: 0, homeLy: this.system.ly });
    if (here.touching) ship.destroy('surface');
    if (this.beside && this.phase === 'cruise') {
      const ice = ringCrossed(this.beside.facts, from, this.at);
      if (ice) { this.#events.emit('ringPlane', ice); if (ice.thick > 0.001) ship.strike(1.1 * (1 - Math.exp(-tuning.world.ice * ice.thick)), 'ice'); }
      if (this.phase === 'cruise') this.#record(dt, here, turn);
    }
    this.#outOfFuel();
  }

  #outOfFuel() {
    if (this.phase === 'cruise' && this.ship.readings.fuel <= 0) this.#leave('towed', this.systems.get(HOME), tuning.flight.towSeconds, 0);
  }

  /** The end of her, and then home, whole again. She goes on falling, end over end, with nobody flying. */
  #lost(dt) {
    this.phaseT = Math.min(1, this.phaseT + dt / tuning.flight.lostSeconds);
    this.heading = unitQuaternion(spun(this.heading, [0.5 * dt, 0.2 * dt, 0.8 * dt, 1]));
    if (!(this.beside ? conditionsNear(this.beside, this.at) : conditions(this.bodies, this.at)).touching && !this.crossing) this.at = plus(this.at, this.velocity, dt);
    if (this.phaseT < 1) return;
    this.visit = Math.floor(this.dice.roll() * 1e9);
    this.#enter(this.systems.get(HOME), [0.39, 0.02, -0.92], 0);
    this.ship.refit();
    this.#events.emit('home', { towed: false, destroyed: true });
  }

  /** Keeps `aiming` up to date with the stick, and returns the degrees off the target, or null without one. */
  #aim(steer, goal) {
    const off = goal && angle(turned(AHEAD, this.heading), goal) * DEG, a = this.aiming;
    if (off === null) { this.aiming = { ...IDLE }; return null; }
    if (Math.max(...steer.map(Math.abs)) < 0.125) { a.from = a.nearest = null; return off; } // `away` stays as the hand left it
    a.from ??= off;
    a.nearest = Math.min(a.nearest ?? off, off);
    // A push that brought her nearer and ran on a little was meant for the target. One that only took her farther was not.
    a.away = off > a.nearest + (a.from - a.nearest > 1 ? tuning.flight.letGoDegrees : 0.2);
    return off;
  }

  /** Real flare stars flare hours apart; here, less than a minute. Every flare is warned of, and every warning is kept. */
  #flares(dt) {
    if (!this.bodies[0].facts.flares || this.beside) return;
    const t = tuning.flight, before = this.nextFlare;
    this.nextFlare -= dt;
    const after = -this.nextFlare, warned = t.flareWarningSeconds;
    if (before > warned && this.nextFlare <= warned) this.#events.emit('flareWarning', { seconds: warned });
    if (before > 0 && this.nextFlare <= 0) this.#events.emit('flare');
    // 0 to 0.3 while it gathers, to 1 as it strikes, then a slow fade.
    if (after < 0) this.flare = 0.3 * clamp(1 + after / warned) ** 2;
    else if (after < 0.4) this.flare = 0.3 + 0.7 * (after / 0.4);
    else if (after < t.flareSeconds) this.flare = 1;
    else this.flare = Math.exp(-(after - t.flareSeconds) / 3);
    if (after > t.flareSeconds + 9) {
      this.flare = 0;
      this.nextFlare = this.dice.between(28, 45) + warned;
      this.#events.emit('clear');
    }
  }

  #leave(phase, to, seconds, rough) {
    this.#toStar();
    this.crossing = this.dropTo = null;
    this.phase = phase;
    this.phaseT = 0;
    this.flare = 0;
    const way = to === this.system ? turned(AHEAD, this.heading) : this.#way(to);
    this.trip = { from: this.system, to, way, leftFrom: this.at, seconds, rough, bodies: null };
    this.visit = Math.floor(this.dice.roll() * 1e9); // each jump looks a little different
    this.target = null;
  }

  #travel(dt) {
    const { trip, ship } = this;
    this.phaseT = Math.min(1, this.phaseT + dt / trip.seconds);
    this.heading = this.#eased(trip.way, dt, this.phase === 'towed' ? 1.5 : 0.35);
    this.turning = [0, 0, 0];
    this.skim = { ...CLEAR };
    this.felt = [0, 0, 0];
    const strain = Math.sin(Math.PI * Math.min(1, this.phaseT * 1.15)) ** 0.7 || 0;
    this.speed = this.phase === 'jumping' ? 1 : 0.35;
    ship.controls.charge = false;
    ship.step(dt, { jolt: this.phase === 'jumping' ? strain * (0.25 + 0.75 * trip.rough) : 0.05, homeLy: trip.to.ly });
    if (this.phaseT >= 0.5 && !trip.bodies) {
      // Far enough across to see what is ahead.
      const distance = trip.to.id === HOME ? tuning.flight.homeDistance : tuning.flight.arriveDistance - 5 * trip.rough;
      trip.bodies = placeBodies(trip.to, this.dice);
      trip.arriveAt = plus(times(trip.way, -distance), unit(cross(trip.way, [0.3, 1, 0.2])), 0.5); // never dead centre, and never a miss
      // Never come out inside a companion, or facing it.
      for (const b of trip.bodies.slice(1)) if (size(plus(b.at, trip.arriveAt, -1)) < b.radius + 3 || dot(unit(b.at), trip.way) < -0.5) b.at = times(b.at, -1);
    }
    if (this.phaseT >= 1) this.#arrive();
  }

  #arrive() {
    const { trip } = this, towed = this.phase === 'towed';
    this.#enter(trip.to, trip.way, trip.rough, trip);
    if (!towed) this.#events.emit('arrived', { system: this.system, rough: trip.rough });
    if (this.system.id === HOME) {
      this.ship.refit();
      this.#events.emit('home', { towed, destroyed: false });
    }
  }

  #enter(system, way, rough, trip = null) {
    const t = tuning.flight;
    this.phase = 'cruise';
    this.phaseT = 0;
    this.trip = null;
    this.system = system;
    this.crossing = this.beside = this.dropTo = this.pass = null;
    this.worlds = gatherWorlds(system, this.day, new Dice(this.seed));
    this.bodies = trip?.bodies ?? placeBodies(system, this.dice);
    this.at = trip?.arriveAt ?? times(way, -t.homeDistance);
    if (system.id === HOME) this.#park();
    else this.velocity = times(way, t.arriveSpeed * (1 + 0.4 * rough)); // still going as she came out, and straight at it
    this.turning = [this.dice.between(-0.5, 0.5) * rough, this.dice.between(-1, 1) * rough, 0]; // a rough jump leaves it tumbling
    if (!trip) this.heading = swing(AHEAD, way);
    this.speed = 0;
    this.flare = 0;
    this.nextFlare = this.dice.between(20, 34) + t.flareWarningSeconds;
    this.skim = { ...CLEAR };
    this.felt = [0, 0, 0];
  }

  /** Leaves her going round the star at the height she is, where nobody has to do anything. */
  #park() {
    const up = unit(this.at), pull = size(conditions(this.bodies.slice(0, 1), this.at).pull);
    this.velocity = times(unit(cross(up, [0.3, 1, 0.2])), Math.sqrt(pull * size(this.at)));
  }

  /** The heading, moved towards facing `way`. */
  #eased(way, dt, seconds) {
    const ahead = turned(AHEAD, this.heading), axis = cross(ahead, way), angle = Math.atan2(size(axis), dot(ahead, way));
    const pivot = size(axis) > 1e-6 ? unit(axis) : turned([1, 0, 0], this.heading); // dead ahead or dead astern
    return unitQuaternion(spun(about(pivot, angle * (1 - Math.exp(-dt / seconds))), this.heading));
  }

  // --- Keeping ------------------------------------------------------------------------------------

  /** Everything needed to carry on from here, as plain data. The ship saves itself. */
  save() {
    const where = (list) => list?.map((b) => b.at) ?? null, t = this.trip;
    return structuredClone({ version: 2, day: this.day, crossing: this.crossing, beside: this.beside?.id ?? null, dropTo: this.dropTo?.id ?? null, pass: this.pass && { ...this.pass, height: Math.min(this.pass.height, 1e9) }, seed: this.seed, dice: this.dice.state, left: this.#left, time: this.#time, phase: this.phase, phaseT: this.phaseT,
      system: this.system.id, target: this.target?.id ?? null, bodies: where(this.bodies), at: this.at, velocity: this.velocity, heading: this.heading, turning: this.turning,
      speed: this.speed, flare: this.flare, nextFlare: this.nextFlare, visit: this.visit, aiming: this.aiming, skim: { ...this.skim, height: Math.min(this.skim.height, 1e9) }, felt: this.felt,
      trip: t && { from: t.from.id, to: t.to.id, way: t.way, leftFrom: t.leftFrom, seconds: t.seconds, rough: t.rough, bodies: where(t.bodies), arriveAt: t.arriveAt ?? null } });
  }

  /**
   * A flight carrying on from saved data. Throws if it makes no sense, such as a system no longer in the catalogue.
   * Version 1 is from when stars were smaller places and held a ship up: such a ship is left going round the star it was at, well out.
   */
  static load(data, { ship, stars, day = 0 }) {
    const flight = new Flight({ ship, stars, seed: data.seed, day: data.day ?? day }), d = structuredClone(data);
    const place = (id) => { const system = flight.systems.get(id); if (!system) throw new Error(`Saved at an unknown system: ${id}`); return system; };
    const bodies = (system, list) => list && placeBodies(system, new Dice()).map((b, i) => ({ ...b, at: list[i] }));
    for (const key of ['phase', 'phaseT', 'at', 'velocity', 'heading', 'turning', 'speed', 'flare', 'nextFlare', 'visit']) {
      if (d[key] === undefined) throw new Error(`The saved flight has no ${key}`);
      flight[key] = d[key];
    }
    flight.aiming = { ...IDLE, ...d.aiming }; // games saved before there was one simply have none
    flight.skim = { ...CLEAR, ...d.skim };
    flight.felt = d.felt ?? [0, 0, 0];
    flight.system = place(d.system);
    flight.target = d.target && place(d.target);
    // Which worlds there are follows from the system and the day. Games saved before there were any are simply not beside one.
    const world = (id) => { if (!id) return null; const w = flight.worlds.find((x) => x.id === id); if (!w) throw new Error(`Saved beside an unknown world: ${id}`); return w; };
    flight.worlds = gatherWorlds(flight.system, flight.day, new Dice(flight.seed));
    Object.assign(flight, { crossing: d.crossing ?? null, beside: world(d.beside), dropTo: world(d.dropTo), pass: d.pass ?? null });
    flight.bodies = bodies(flight.system, d.bodies);
    if (d.trip) { const to = place(d.trip.to); flight.trip = { ...d.trip, from: place(d.trip.from), to, bodies: bodies(to, d.trip.bodies) }; }
    if (!flight.trip !== ['cruise', 'destroyed'].includes(d.phase)) throw new Error('The saved flight is neither here nor under way');
    flight.dice.state = d.dice;
    flight.#left = d.left;
    flight.#time = d.time;
    if (d.version < 2) {
      if (flight.trip) Object.assign(flight.trip, { bodies: null, arriveAt: null });
      else { flight.at = times(unit(flight.at), tuning.flight.homeDistance); flight.#park(); }
    }
    return flight;
  }

  // --- For the renderer ---------------------------------------------------------------------------

  /**
   * A fresh set of plain numbers. Distances are in radii of the body in question, so its disc is
   * asin(1 / distance) across from middle to edge. `from` and `to` are places in light-years, and
   * null in cruise; home is [0, 0, 0]. Halfway through a trip `star` changes from the one behind
   * to the one ahead, when both are far too small to see. `flare`: up to 0.3 is the warning.
   * `seed` is new for every jump and lasts through the visit that follows. `turning` is how fast she
   * comes round, [pitch, yaw, roll] in radians a second: nose up, nose right, right side down. `charge` is the drive's, and `aim` the way to the target, a unit vector or null: what strains before the lever is pulled.
   * `course` is the way she is truly going, a unit vector, or null when she is all but still; `depth` and `closing` are those of `skim`. `felt` is what presses on whoever is aboard, in her own
   * frame, [right, up, back] in radii a second squared: engine, brakes and gusts, but not gravity.
   * `worlds` are the planets, with distances in their own radii; `beside`, the id of the one she is manoeuvring by. `crossing` is 0, or how
   * hard the crossing drive is running, up to 1. `at` is where she is and `pace` how fast, in whatever lengths she is flying by.
   */
  get view() {
    const { trip } = this;
    let bodies = this.bodies, at = this.fromStar, origin = this.system.position;
    if (trip) {
      const outrun = (t) => 0.02 * Math.expm1(15 * clamp(t)); // reaches some 65,000 radii
      if (trip.bodies) {
        bodies = trip.bodies;
        at = plus(trip.arriveAt, trip.way, -outrun(2 - 2 * this.phaseT) - (trip.to.id === HOME ? 0 : tuning.flight.arriveSpeed) * (1 - this.phaseT) * trip.seconds);
      } else {
        // Leaving swings round a star that is in the way, never nearer than where it began.
        at = plus(trip.leftFrom, trip.way, outrun(2 * this.phaseT));
        at = times(at, Math.max(1, size(trip.leftFrom) / size(at)));
      }
      origin = between(trip.from.position, trip.to.position, smooth(this.phaseT));
    }
    const [star, ...companions] = bodies.map((b) => {
      const to = plus(b.at, at, -1);
      return { direction: unit(to), distance: size(to) / b.radius, facts: b.facts };
    });
    const worlds = trip?.bodies ? [] : this.worlds.map((w) => { const to = plus(w.at, at, -1), far = size(to); return { id: w.id, name: w.name, direction: times(to, 1 / far), distance: far / w.radius, facts: w.facts, away: unit(times(w.at, -1)) }; });
    return { worlds, beside: this.beside?.id ?? null, crossing: this.crossing ? Math.max(0.02, this.speed) : 0, at: [...this.at], pace: size(this.velocity), pass: this.pass,
      origin: [...origin], heading: [...this.heading], star, companions, speed: this.speed, flare: this.flare,
      phase: this.phase, phaseT: this.phaseT, from: trip ? [...trip.from.position] : null, to: trip ? [...trip.to.position] : null, seed: this.visit,
      turning: [...this.turning], charge: this.ship.readings.charge, aim: this.target && !trip ? this.#way(this.target) : null,
      course: !trip && size(this.velocity) > 0.03 * (this.crossing ? 0.1 : 1) ? unit(this.velocity) : null, depth: this.skim.depth, closing: this.skim.closing, felt: [...this.felt] };
  }
}

function unitQuaternion(q) {
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}
