// Where the ship is and how it moves: cruising near a star, jumping between stars, being towed home.
//
// Runs on a fixed step inside, so the same inputs give the same flight at any frame rate.
// Axes are those of src/sky/coords.js: +Y celestial north, +X right ascension 0, right ascension
// growing towards -Z. The ship looks along its own -Z with +Y up. pitch 1 is nose up, yaw 1 is nose right.
//
// HANDLING  Far from a star she goes where she points. Down low she rides the star as a hull rides
//           water, and three things happen, all of them fading in with nearness (`close`):
//             She rolls, slowly, until the star lies under her keel.
//             Her nose is carried round with the horizon, so that hands off is steady flight.
//             The drive leans against the star. Nose on the star's edge holds her height; under the
//             edge she sinks, faster the farther under; over it she climbs. So the edge of the star
//             stays in the forward glass for as long as she skims, and "put the nose where you want
//             to go" is true everywhere: on a star, on its edge, or on the dark.
//           Let go anywhere near her target and she settles on it, even from a little past it: she is
//           heavy and coasts, and nobody lets go on time. But a hand on the stick is always stronger, and
//           once it has turned her away from the target she stays away until it brings her back (#aim).
import { tuning } from '../tuning.js';
import { Events } from './events.js';
import { conditions, cross, dot, placeBodies, plus, size, spun, swing, times, turned, unit } from './near-star.js';
import { Dice, wander } from './random.js';
import { gatherSystems, HOME } from './systems.js';

export const STEP = 1 / 120;
const AHEAD = [0, 0, -1], DEG = 180 / Math.PI;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (t) => t * t * (3 - 2 * t);
const QUARTER = Math.PI / 2;
/** Turns vector v into the ship's own frame. */
const inShip = (v, [x, y, z, w]) => turned(v, [-x, -y, -z, w]);
/** A turn by `angle` about a unit axis. */
const about = (axis, angle) => [...times(axis, Math.sin(angle / 2)), Math.cos(angle / 2)];

/**
 * Which way the drive pushes, as an angle up from straight down at the star, when the nose is `nose`
 * up from there and the star's edge is at `edge`. `hold` is the climb that just carries her weight.
 */
export function drivenAngle(nose, edge, hold, close) {
  const over = nose - edge, most = tuning.flight.climbDegrees / DEG;
  const climb = over >= 0 ? hold + (QUARTER - hold) * Math.min(1, over / most) : (hold + QUARTER) * (nose / edge) - QUARTER;
  return nose + (QUARTER + climb - nose) * close;
}
/** What the hand on the stick is doing about the target: degrees off it when this push began (null: hands off), the nearest it has brought her, and whether it has turned her away. */
const IDLE = { from: null, nearest: null, away: false };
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
    this.riding = { close: 0, above: null, height: Infinity }; // see `skim`
    this.aiming = { ...IDLE };
    this.heading = [0, 0, 0, 1];
    this.#enter(this.systems.get(HOME), [0.39, 0.02, -0.92], 0); // the Sun ahead, and Orion to the left of it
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
    const here = conditions(this.bodies, this.at), gas = here.gas, keel = this.#keel();
    const { up, edge, close } = keel, down = times(up, -1);

    // Turning is heavy: the stick asks for a rate and the ship comes round to it.
    const held = this.thrown <= 0, steer = held ? [clamp(c.pitch, -1, 1), clamp(c.yaw, -1, 1)] : [0, 0];
    const loose = gas * (1 - ship.steadiness * 0.85) * t.buffet, lag = t.turnSeconds * ship.mass;
    const ahead = turned(AHEAD, this.heading), nose = Math.atan2(size(cross(down, ahead)), dot(down, ahead)), below = inShip(down, this.heading);
    const wanted = [0, 1].map((i) => steer[i] * t.turnRate + loose * 0.5 * wander(this.#time, this.seed, 5 + i)), idle = steer.map((v) => clamp(1 - Math.abs(v) * 8));
    // The keel finds the star: a slow roll, until it is underneath.
    const lean = Math.atan2(below[0], -below[1]);
    wanted.push(held ? clamp(lean, -t.rollRate, t.rollRate) * close * clamp(6 * (below[0] ** 2 + below[1] ** 2)) : 0); // straight down there is no telling which way is under
    // Hands off, she settles: on to the edge of the star when low, on to her target when far out. It
    // only takes up the last few degrees, and any touch on the stick is stronger.
    if (held) {
      const over = nose - edge, near = clamp(1 - Math.abs(over) / (t.edgeSettleDegrees / DEG)) * close * Math.max(0, Math.cos(lean));
      wanted[0] -= over * t.settle * Math.min(1, near * 2) * idle[0];
      const off = this.#aim(steer);
      if (off !== null && off < t.settleDegrees && !this.aiming.away) {
        const [x, y] = inShip(this.#way(this.target), this.heading), pull = t.settle * Math.min(1, (1 - off / t.settleDegrees) * 2) * (1 - close);
        // However gently the stick leans the other way, it has the last word.
        [y, x].forEach((to, i) => { wanted[i] += to * pull * (steer[i] * to < 0 ? clamp(1 - Math.abs(steer[i]) * 50) : idle[i]); });
      }
    }
    // Let go and she steadies sooner than she turned: heavy to start, not a chore to stop.
    this.turning = this.turning.map((w, i) => w + (wanted[i] - w) * (1 - Math.exp(-dt / (lag * (1 - 0.45 * (idle[i] ?? 0))))));
    this.heading = spun(this.heading, [this.turning[0] * dt * 0.5, -this.turning[1] * dt * 0.5, this.turning[2] * dt * 0.5, 1]);

    // Thrust against drag, gravity, and gusts in the gas. Far out she keeps her station by herself.
    const force = (t.thrust * ship.throttle) / ship.mass, weight = 1 / (1 + (here.height / 3) ** 8);
    const hold = Math.asin(Math.min(0.9, (here.gravity * weight) / Math.max(force, 1e-6)));
    let push = times(this.#driven(drivenAngle(nose, edge, hold, close), ahead, down), force);
    push = plus(push, this.velocity, -t.drag);
    push = plus(push, here.pull, weight);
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
    // The nose goes round with the horizon, and up or down with the edge as it swells or shrinks.
    // Her own drift is what keeps this from being perfect; the stabiliser takes most of it out.
    const now = this.#keel(), carry = close * (0.9 + 0.1 * ship.steadiness);
    const round = swing(up, unit(between(up, now.up, carry)));
    this.heading = spun(round, this.heading);
    this.velocity = turned(this.velocity, round); // or she would fly off the curve as fast as it falls away
    const sideways = cross(ahead, now.up);
    if (size(sideways) > 1e-3) this.heading = spun(about(unit(sideways), clamp((now.edge - edge) * carry, -dt, dt)), this.heading);
    this.heading = unitQuaternion(this.heading);
    this.riding = { close, above: (nose - edge) * DEG, height: here.height };

    this.#flares(dt);
    const near = Math.exp(-here.height / t.flareReach), burst = clamp((this.flare - 0.3) / 0.7);
    ship.step(dt, { light: here.light, gas, surge: burst, flare: burst * near, speed: clamp(pace / cruising), gravity: here.gravity / t.thrust,
      tide: here.tide, turn: clamp(size([...this.turning, 0]) / t.turnRate), jolt: 0, homeLy: this.system.ly });
    this.speed = clamp(pace / cruising);
    if (here.touching && this.thrown <= 0) ship.trip('surface');
    if (ship.readings.fuel <= 0 && this.thrown <= 0) this.#leave('towed', this.systems.get(HOME), tuning.flight.towSeconds, 0);
  }

  /** Keeps `aiming` up to date with the stick, and returns the degrees off the target, or null without one. */
  #aim(steer) {
    const off = this.offTarget, a = this.aiming;
    if (off === null) { this.aiming = { ...IDLE }; return null; }
    if (Math.max(...steer.map(Math.abs)) < 0.125) { a.from = a.nearest = null; return off; } // `away` stays as the hand left it
    a.from ??= off;
    a.nearest = Math.min(a.nearest ?? off, off);
    // A push that brought her nearer and ran on a little was meant for the target. One that only took her farther was not.
    a.away = off > a.nearest + (a.from - a.nearest > 1 ? tuning.flight.letGoDegrees : 0.2);
    return off;
  }

  /**
   * The star underneath, as the ship feels it: which way is up from it, how far from straight down its
   * edge is, and how near it is, 0 to 1. Between two stars it is a little of both, so nothing jumps.
   */
  #keel() {
    let up = [0, 0, 0], edge = 0, close = 0, sum = 0;
    for (const body of this.bodies) {
      if (body.radius < 0.3) continue; // a white dwarf is too small to ride
      const from = plus(this.at, body.at, -1), far = size(from), height = Math.max(0, far - body.radius), weight = 1 / (height + 0.05) ** 4;
      up = plus(up, from, weight / (far || 1));
      edge += Math.asin(Math.min(1, body.radius / far)) * weight;
      close = Math.max(close, 1 / (1 + (height / tuning.flight.keelHeight) ** 4));
      sum += weight;
    }
    return { up: unit(up), edge: edge / sum, close };
  }

  /** The way that is `angle` up from straight down, on the side the nose is. */
  #driven(angle, ahead, down) {
    let level = plus(ahead, down, -dot(ahead, down));
    if (size(level) < 1e-4) level = turned([0, 1, 0], this.heading);
    return plus(times(unit(level), Math.sin(angle)), down, Math.cos(angle));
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
    this.turning = [0, 0, 0];
    this.riding = { close: 0, above: null, height: Infinity };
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
    this.turning = [this.dice.between(-0.5, 0.5) * rough, this.dice.between(-1, 1) * rough, 0]; // a rough jump leaves it tumbling
    if (!trip) this.heading = swing(AHEAD, way);
    this.speed = 0;
    this.flare = 0;
    this.nextFlare = this.dice.between(20, 34) + t.flareWarningSeconds;
    this.riding = { close: 0, above: null, height: Infinity };
  }

  /** The heading, moved towards facing `way`. */
  #eased(way, dt, seconds) {
    const ahead = turned(AHEAD, this.heading), axis = cross(ahead, way), angle = Math.atan2(size(axis), dot(ahead, way));
    const pivot = size(axis) > 1e-6 ? unit(axis) : turned([1, 0, 0], this.heading); // dead ahead or dead astern
    return unitQuaternion(spun(about(pivot, angle * (1 - Math.exp(-dt / seconds))), this.heading));
  }

  /**
   * How she lies to the star: `close` 0 far off to 1 riding it, `above` the degrees from its edge up to
   * the nose (null under way), `height` above the surface in radii.
   */
  get skim() { return this.riding; }

  // --- Keeping ------------------------------------------------------------------------------------

  /** Everything needed to carry on from here, as plain data. The ship saves itself. */
  save() {
    const where = (list) => list?.map((b) => b.at) ?? null, t = this.trip;
    return structuredClone({ version: 1, seed: this.seed, dice: this.dice.state, left: this.#left, time: this.#time, phase: this.phase, phaseT: this.phaseT,
      system: this.system.id, target: this.target?.id ?? null, bodies: where(this.bodies), at: this.at, velocity: this.velocity, heading: this.heading, turning: this.turning,
      speed: this.speed, flare: this.flare, nextFlare: this.nextFlare, thrown: this.thrown, visit: this.visit, aiming: this.aiming, riding: { ...this.riding, height: Math.min(this.riding.height, 1e9) },
      trip: t && { from: t.from.id, to: t.to.id, way: t.way, leftFrom: t.leftFrom, seconds: t.seconds, rough: t.rough, bodies: where(t.bodies), arriveAt: t.arriveAt ?? null } });
  }

  /** A flight carrying on from saved data. Throws if it makes no sense, such as a system no longer in the catalogue. */
  static load(data, { ship, stars }) {
    const flight = new Flight({ ship, stars, seed: data.seed }), d = structuredClone(data);
    const place = (id) => { const system = flight.systems.get(id); if (!system) throw new Error(`Saved at an unknown system: ${id}`); return system; };
    const bodies = (system, list) => list && placeBodies(system, new Dice()).map((b, i) => ({ ...b, at: list[i] }));
    for (const key of ['phase', 'phaseT', 'at', 'velocity', 'heading', 'turning', 'speed', 'flare', 'nextFlare', 'thrown', 'visit', 'riding']) {
      if (d[key] === undefined) throw new Error(`The saved flight has no ${key}`);
      flight[key] = d[key];
    }
    flight.aiming = { ...IDLE, ...d.aiming }; // games saved before there was one simply have none
    flight.system = place(d.system);
    flight.target = d.target && place(d.target);
    flight.bodies = bodies(flight.system, d.bodies);
    if (d.trip) { const to = place(d.trip.to); flight.trip = { ...d.trip, from: place(d.trip.from), to, bodies: bodies(to, d.trip.bodies) }; }
    if (!flight.trip !== (d.phase === 'cruise')) throw new Error('The saved flight is neither here nor under way');
    flight.dice.state = d.dice;
    flight.#left = d.left;
    flight.#time = d.time;
    return flight;
  }

  // --- For the renderer ---------------------------------------------------------------------------

  /**
   * A fresh set of plain numbers. Distances are in radii of the body in question, so its disc is
   * asin(1 / distance) across from middle to edge. `from` and `to` are places in light-years, and
   * null in cruise; home is [0, 0, 0]. Halfway through a trip `star` changes from the one behind
   * to the one ahead, when both are far too small to see. `flare`: up to 0.3 is the warning.
   * `seed` is new for every jump and lasts through the visit that follows. `turning` is how fast she
   * comes round, [pitch, yaw, roll] in radians a second. `charge` is the drive's, and `aim` the way to the target, a unit vector or null: what strains before the lever is pulled.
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
      phase: this.phase, phaseT: this.phaseT, from: trip ? [...trip.from.position] : null, to: trip ? [...trip.to.position] : null, seed: this.visit,
      turning: [...this.turning], charge: this.ship.readings.charge, aim: this.target && !trip ? this.#way(this.target) : null };
  }
}

function unitQuaternion(q) {
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}
