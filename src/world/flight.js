// Where the ship is and how it moves: cruising near a star, jumping between stars, being towed home.
//
// Runs on a fixed step inside, so the same inputs give the same flight at any frame rate.
// Axes are those of src/sky/coords.js: +Y celestial north, +X right ascension 0, right ascension
// growing towards -Z. The ship looks along its own -Z with +Y up. pitch 1 is nose up, yaw 1 is nose right.
import { tuning } from '../tuning.js';
import { Events } from './events.js';
import { conditions, cross, dot, placeBodies, plus, size, spun, swing, times, turned, unit } from './near-star.js';
import { Dice, wander } from './random.js';
import { gatherSystems, HOME } from './systems.js';

export const STEP = 1 / 120;
const AHEAD = [0, 0, -1], DEG = 180 / Math.PI;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (t) => t * t * (3 - 2 * t);
const between = (a, b, t) => plus(times(a, 1 - t), b, t);

export class Flight {
  #events = new Events();
  #left = 0; // time not yet stepped
  #time = 0;

  constructor({ ship, stars, seed = 1 }) {
    this.ship = ship;
    this.seed = seed;
    this.dice = new Dice(seed);
    this.systems = gatherSystems(stars);
    this.phase = 'cruise';
    this.phaseT = 0;
    this.target = null;
    this.trip = null; // during a jump or tow: { from, to, along, seconds, rough }
    this.thrown = 0; // seconds left of being thrown clear
    this.visit = 0;
    this.flare = 0;
    this.heading = [0, 0, 0, 1];
    this.#enter(this.systems.get(HOME), [0, 0, 1], 0);
    ship.on('tripped', () => { this.thrown = tuning.flight.thrownSeconds; });
  }

  on(event, fn) { return this.#events.on(event, fn); }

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
    if (this.phase !== 'cruise' || this.thrown > 0) return 'busy';
    if (!this.target) return 'target';
    if (this.target.id === HOME) return this.goHome();
    return this.#jump(size(plus(this.target.position, this.system.position, -1)) * this.ship.fuelPerLy);
  }

  /** The one long jump home, from anywhere. Same answers, and 'home' if already there. Aims the needle at the Sun if it was elsewhere. */
  goHome() {
    if (this.phase !== 'cruise' || this.thrown > 0) return 'busy';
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
      else this.#travel(STEP);
    }
  }

  #cruise(dt) {
    const { ship } = this, t = tuning.flight, c = ship.controls;
    const here = conditions(this.bodies, this.at), up = unit(plus(this.at, here.nearest.at, -1));
    const gas = here.gas, closeBy = 1 / (1 + (here.height / 1.6) ** 4);

    // Turning is heavy: the stick asks for a rate and the ship comes round to it.
    const steer = this.thrown > 0 ? [0, 0] : [clamp(c.pitch, -1, 1), clamp(c.yaw, -1, 1)];
    const loose = gas * (1 - ship.steadiness * 0.85) * t.buffet, soft = 1 - Math.exp(-dt / (t.turnSeconds * ship.mass));
    this.turning = this.turning.map((w, i) => w + (steer[i] * t.turnRate + loose * 0.5 * wander(this.#time, this.seed, 5 + i) - w) * soft);
    this.heading = spun(this.heading, [this.turning[0] * dt * 0.5, -this.turning[1] * dt * 0.5, 0, 1]);

    // Thrust against drag, gravity, and gusts in the gas.
    let push = times(turned(AHEAD, this.heading), (t.thrust * ship.throttle) / ship.mass);
    push = plus(push, this.velocity, -t.drag);
    push = plus(push, here.pull);
    push = plus(push, [2, 3, 4].map((k) => wander(this.#time * 1.4, this.seed, k)), loose * t.thrust);
    this.velocity = plus(this.velocity, push, dt);
    if (this.thrown > 0) {
      this.thrown -= dt;
      this.velocity = times(up, t.thrownSpeed);
      this.heading = this.#eased(up, dt, 0.8);
    }
    const pace = size(this.velocity), cruising = (t.thrust / t.drag);

    // Speed is in heights per second (see near-star.js). Far out, space quietly runs out.
    const outward = dot(this.velocity, up) > 0 ? clamp((t.edge - size(this.at)) / 5) : 1;
    this.at = plus(this.at, this.velocity, (Math.max(0, here.height) + t.heightFloor) * outward * dt);
    // Down low the ship rides the horizon as it curves away, better with the stabiliser on.
    const upNow = unit(plus(this.at, here.nearest.at, -1));
    const ride = swing(up, unit(between(up, upNow, closeBy * (0.4 + 0.6 * ship.steadiness))));
    this.heading = unitQuaternion(spun(ride, this.heading));

    this.#flares(dt);
    const near = Math.exp(-here.height / t.flareReach), burst = clamp((this.flare - 0.3) / 0.7);
    ship.step(dt, { light: here.light, gas, surge: burst, flare: burst * near, speed: clamp(pace / cruising), gravity: here.gravity / t.thrust,
      tide: here.tide, turn: clamp(size([...this.turning, 0]) / t.turnRate), jolt: 0, homeLy: this.system.ly });
    this.speed = clamp(pace / cruising);
    if (here.touching && this.thrown <= 0) ship.trip('surface');
    if (ship.readings.fuel <= 0 && this.thrown <= 0) this.#leave('towed', this.systems.get(HOME), tuning.flight.towSeconds, 0);
  }

  /** Real flare stars flare hours apart; here, less than a minute. Every flare is warned of, and every warning is kept. */
  #flares(dt) {
    if (!this.bodies[0].facts.flares) return;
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
    this.turning = [0, 0];
    const strain = Math.sin(Math.PI * Math.min(1, this.phaseT * 1.15)) ** 0.7 || 0;
    this.speed = this.phase === 'jumping' ? 1 : 0.35;
    ship.controls.charge = false;
    ship.step(dt, { jolt: this.phase === 'jumping' ? strain * (0.25 + 0.75 * trip.rough) : 0.05, homeLy: trip.to.ly });
    if (this.phaseT >= 0.5 && !trip.bodies) {
      // Far enough across to see what is ahead.
      const distance = trip.to.id === HOME ? tuning.flight.homeDistance : tuning.flight.arriveDistance - 3 * trip.rough;
      trip.bodies = placeBodies(trip.to, this.dice);
      const aside = unit(cross(trip.way, [0.3, 1, 0.2]));
      trip.arriveAt = plus(times(trip.way, -distance), aside, distance * 0.05);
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
      this.#events.emit('home', { towed });
    }
  }

  #enter(system, way, rough, trip = null) {
    const t = tuning.flight;
    this.phase = 'cruise';
    this.phaseT = 0;
    this.trip = null;
    this.system = system;
    this.bodies = trip?.bodies ?? placeBodies(system, this.dice);
    this.at = trip?.arriveAt ?? times(way, -t.homeDistance);
    this.velocity = times(way, 0.06 + 0.1 * rough);
    this.turning = [this.dice.between(-0.5, 0.5) * rough, this.dice.between(-1, 1) * rough]; // a rough jump leaves it tumbling
    if (!trip) this.heading = swing(AHEAD, way);
    this.speed = 0;
    this.flare = 0;
    this.nextFlare = this.dice.between(20, 34) + t.flareWarningSeconds;
  }

  /** The heading, moved towards facing `way`. */
  #eased(way, dt, seconds) {
    const ahead = turned(AHEAD, this.heading), axis = cross(ahead, way), angle = Math.atan2(size(axis), dot(ahead, way));
    const about = size(axis) > 1e-6 ? unit(axis) : turned([1, 0, 0], this.heading); // dead ahead or dead astern
    const half = (angle * (1 - Math.exp(-dt / seconds))) / 2;
    return unitQuaternion(spun([...times(about, Math.sin(half)), Math.cos(half)], this.heading));
  }

  // --- For the renderer ---------------------------------------------------------------------------

  /**
   * A fresh set of plain numbers. Distances are in radii of the body in question, so its disc is
   * asin(1 / distance) across from middle to edge. `from` and `to` are places in light-years, and
   * null in cruise; home is [0, 0, 0]. Halfway through a trip `star` changes from the one behind
   * to the one ahead, when both are far too small to see. `flare`: up to 0.3 is the warning.
   * `seed` is new for every jump and lasts through the visit that follows.
   */
  get view() {
    const { trip } = this;
    let bodies = this.bodies, at = this.at, origin = this.system.position;
    if (trip) {
      const outrun = (t) => 0.02 * Math.expm1(15 * clamp(t)); // reaches some 65,000 radii
      if (trip.bodies) {
        bodies = trip.bodies;
        at = plus(trip.arriveAt, trip.way, -outrun(2 - 2 * this.phaseT));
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
    return { origin: [...origin], heading: [...this.heading], star, companions, speed: this.speed, flare: this.flare,
      phase: this.phase, phaseT: this.phaseT, from: trip ? [...trip.from.position] : null, to: trip ? [...trip.to.position] : null, seed: this.visit };
  }
}

function unitQuaternion(q) {
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}
