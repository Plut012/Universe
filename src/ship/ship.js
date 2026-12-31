// One ship: heat, power, fuel and hull, and how each leans on the others. No graphics, no page.
//
// Heat   gas and starlight -> skin (seconds) -> frame (hidden, slower) -> core (slowest).
//        Leaving cools the skin at once, but the frame is still hotter than the core and goes on
//        filling it. So the core peaks after you pull away.
// Power  a battery on one bus. The bus sags as the battery empties and as more is switched on,
//        and cooling, stabiliser and drive charge all get weaker with it. A hot core also starves
//        the generator.
//        What is spare goes to one thing at a time, and the pilot says which (`controls.feed`): the engine, the cooling pumps,
//        or the film the recorders use. Fed, a thing works better; an engine that is not fed pushes less. It takes a second or so
//        to come over, so it is chosen before it is needed.
// Fuel   the thicker the gas and the faster she goes through it, the more comes in: closer is always more.
//        Fuel is weight: a full ship answers slowly.
// Hull   strained by gravity, rough gas, tides and hard turns, and above all by depth: a star's gas crushes. Hot metal
//        bears less. It creaks before it is hurt, and a hurt hull strains more easily and lets heat through to the core.
// Scoop  it opens to gas worth taking and shuts when she is full or out of it.
// Harm   the worst she has been through since she was last home: what the hull has lost, or how far the core has gone
//        past its amber line, whichever is more. Things break as it climbs, always in the same order: a lamp bursts,
//        something smoulders, wiring arcs, the glass cracks. None of it mends until she is in port, at Earth.
// The end comes when the core reaches its limit, the hull gives out, or she meets the star. Nothing steps in.
import { tuning } from '../tuning.js';
import { Events } from '../world/events.js';
import { Dice, wander } from '../world/random.js';
import { PARTS } from './parts.js';

/** What the spare power can go to, in the order the selector has them. */
export const FEEDS = ['engine', 'cooling', 'film'];

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const towards = (now, goal, dt, seconds) => goal + (now - goal) * Math.exp(-dt / seconds);
const LEVELS = ['ok', 'watch', 'bad'];
/** What breaks as harm climbs, in order, with the tuning.ship number that says when. */
export const BREAKS = [['lamp', 'lampBursts'], ['smoke', 'smokeFrom'], ['sparks', 'sparksFrom'], ['glass', 'glassCracks']];

/** What Flight tells the ship about its surroundings each step. All zero in empty space. */
export const STILL = {
  light: 0, // heat arriving from stars; 1 would bring the core to its limit
  gas: 0, // density, 1 at a star's surface
  depth: 0, // in a star's gas: 0 above it, 1 where it kills, more below
  surge: 0, // 0..1, extra gas thrown out by a flare
  flare: 0, // 0..1, a flare's heat and blow, here
  speed: 0, // 0..1
  gravity: 0, // in the units of tuning.flight.thrust
  tide: 0, // 0..1, strain from a companion star
  turn: 0, // 0..1, how hard the ship is turning
  jolt: 0, // 0..1, being shaken by a jump
  homeLy: 0, // light-years to home
  adrift: false, // in a jump or under tow, when the engine has no part in it
};

const NEW = { feed: { engine: 1, cooling: 0, film: 0 }, skin: 0.04, frame: 0.06, core: 0.08, fuel: 1, battery: 1, bus: 1, charge: 0, hull: 1, stress: 0, shake: 0, finGlow: 0, fuelFlow: 0,
  time: 0, creakIn: 0, hurtFrom: 1, destroyed: null, scorched: false, scoop: false, worn: 0, soot: 0, burn: 0, warm: 0, lit: false, sagging: false, warnings: { heat: 'ok', power: 'ok', fuel: 'ok', hull: 'ok' } };

export class Ship {
  #events = new Events();

  constructor({ parts = [], seed = 1 } = {}) {
    this.parts = [...parts];
    this.seed = seed;
    this.dice = new Dice(seed);
    this.state = structuredClone(NEW);
    this.controls = { throttle: 0, brake: 0, pitch: 0, yaw: 0, roll: 0, mark: null, cooling: false, stabiliser: false, charge: false, feed: 'engine' };
    this.readings = {};
    this.#read();
  }

  /** A tuning.ship number, as changed by the parts aboard. Read live, so the Tune drawer works. */
  number(key) {
    let value = tuning.ship[key];
    for (const id of this.parts) value *= PARTS[id].multiplies[key] ?? 1;
    return value;
  }

  on(event, fn) { return this.#events.on(event, fn); }
  get warnings() { return this.state.warnings; }

  // What Flight needs to know to move the ship.
  get mass() { return tuning.ship.dryMass + tuning.ship.fuelMass * this.state.fuel; }
  /** How much of the engine's push she has: all of it while it is fed. */
  get push() { return 1 - tuning.ship.unfedEngine * (1 - this.state.feed.engine); }
  /** How hard her jets and gyros can turn her, about each axis (pitch, yaw, roll), in radians a second squared: the more she weighs, the less. */
  get turnPush() { return ['pitchPush', 'yawPush', 'rollPush'].map((k) => (this.number(k) * Math.PI) / 180 / this.mass); }
  /** How much harder they can stop a turn than start one. */
  get checkPush() { return this.number('checkPush'); }
  get steadiness() { return this.controls.stabiliser ? clamp(this.state.bus * this.number('steadying')) : 0; }
  get throttle() { return this.state.fuel > 0 ? clamp(this.controls.throttle) : 0; }
  /** How hard the engine is truly burning, 0 to 1. Lit, it follows the throttle closely; from cold it takes a moment to come up. */
  get burn() { return this.state.fuel > 0 ? this.state.burn * this.state.warm : 0; }
  get brake() { return this.state.fuel > 0 ? clamp(this.controls.brake) : 0; }
  get fuelPerLy() { return tuning.ship.fuelForFullJump / this.number('maxJumpLy'); }
  get fuelPerLyHome() { return this.fuelPerLy * tuning.ship.homewardShare; }

  step(dt, surroundings = STILL) {
    const s = this.state, c = this.controls, t = tuning.ship, around = { ...STILL, ...surroundings };
    if (s.destroyed) return;
    s.time += dt;

    this.#light(dt, around.adrift ? 0 : this.throttle);
    for (const k of FEEDS) s.feed[k] = towards(s.feed[k], c.feed === k ? 1 : 0, dt, t.feedSeconds);

    // Power. What is drawn is what is switched on; what is delivered falls with the bus.
    const demand = this.#demand();
    const made = t.generator * (1 - t.hotGeneratorLoss * clamp((s.core - 0.5) / 0.5));
    s.battery = clamp(s.battery + ((made - demand * s.bus) / t.batterySeconds) * dt);
    s.bus = towards(s.bus, clamp(0.2 + 0.8 * Math.sqrt(s.battery) - demand * (0.08 + 0.3 * (1 - s.battery))), dt, 0.25);

    // Heat.
    const throttle = Math.max(this.burn, this.brake), rush = 0.4 + 0.6 * around.speed;
    const arriving = around.light + around.gas * rush * t.gasHeat + around.flare * t.flareHeat + throttle ** 2 * t.engineHeat;
    s.skin = towards(s.skin, arriving, dt, t.skinSeconds);
    const charging = c.charge && s.charge < 1;
    s.frame = towards(s.frame, s.skin, dt, t.frameSeconds) + (charging ? t.chargeHeat * s.bus * dt : 0);
    const leak = 1 + (1 - s.hull) * t.hurtHullLeak;
    const pumped = c.cooling ? this.number('coolingPower') * (1 + t.fedCooling * s.feed.cooling) * s.bus ** 2 * clamp(1 - t.hotFinLoss * s.skin, 0.1) : 0;
    s.frame = Math.max(0, s.frame - pumped * dt);
    s.core = Math.max(0, towards(s.core, s.frame, dt, t.coreSeconds / leak) - pumped * dt);
    // Fins glow with the heat they are throwing away: none to speak of while she is cold, whatever the pump is doing.
    s.finGlow = towards(s.finGlow, clamp(s.skin / t.skinLimit * 0.7 + (pumped / t.coolingPower) * 0.45 * clamp((Math.max(s.frame, s.core) - 0.12) * 4)), dt, 1.2);

    // Fuel.
    const flow = s.fuel > 0 ? (around.gas / tuning.flight.killGas) * (0.35 + 0.65 * around.speed) * (1 + around.surge * t.flareSurge) : 0, filled = s.fuel === 1;
    s.fuelFlow = towards(s.fuelFlow, clamp(flow), dt, 0.3);
    s.fuel = clamp(s.fuel + (flow * t.scoopPerSecond - throttle * t.burnPerSecond * (0.5 + 0.5 * throttle)) * dt);
    if (s.fuel === 1 && !filled && flow > 0.02) this.#events.emit('full');
    const open = s.fuel < (s.scoop ? 1 : 0.99) && around.gas > tuning.flight.scoopGas * (s.scoop ? 0.6 : 1);
    if (open !== s.scoop) { s.scoop = open; this.#events.emit('scoop', { open }); }

    // The jump charges only as well as the bus can feed it, and leaks away if let go.
    const before = s.charge;
    s.charge = clamp(s.charge + (c.charge ? s.bus / t.chargeSeconds : -1 / t.chargeFadeSeconds) * dt);
    if (before < 1 && s.charge === 1) this.#events.emit('charged');

    this.#strain(dt, around, rush);

    if (s.skin > t.skinLimit && !s.scorched) { s.scorched = true; s.soot = Math.min(4, s.soot + 0.6); this.#events.emit('scorched', { by: 'heat' }); }
    if (s.skin < t.skinLimit * 0.85) s.scorched = false;
    this.#wear();
    if (s.core >= 1 && !around.jolt) return this.destroy('heat');
    if (s.hull <= 0) return this.destroy('hull');
    this.#warn(around);
    this.#read();
  }

  /** The engine lights and dies, and says so: 'engine' { on, hard }, `hard` being how much it was giving as it died. */
  #light(dt, asked) {
    const s = this.state, t = tuning.ship, on = asked > 0;
    if (on !== s.lit) { s.lit = on; this.#events.emit('engine', { on, hard: on ? 0 : s.burn * s.warm }); }
    s.burn = towards(s.burn, asked, dt, t.engineFollow);
    if (!on && s.burn < 1e-3) s.burn = 0;
    s.warm = on ? towards(s.warm, 1, dt, t.engineUp) : s.burn && s.warm; // out, it is cold again
  }

  #demand() {
    const c = this.controls;
    return tuning.ship.idleDraw + (c.cooling ? this.number('coolingDraw') : 0) + (c.stabiliser ? this.number('stabiliserDraw') : 0) + (c.charge ? this.number('chargeDraw') : 0);
  }

  #strain(dt, around, rush) {
    const s = this.state, t = tuning.ship;
    const rough = around.gas * rush * (1 - t.steadyEases * this.steadiness) * (1 + around.surge);
    const press = around.depth ** t.pressPower * t.pressStrain;
    const pulls = press + around.gravity * this.mass * t.gravityStrain + rough * t.gasStrain + around.tide * t.tideStrain
      + around.turn ** 2 * (0.06 + t.hotTurnStrain * s.skin) + around.flare * t.flareStrain + around.jolt * t.jumpStrain;
    const gust = 1 + 0.22 * wander(s.time * 1.6, this.seed, 1) * clamp(rough * 4 + around.jolt);
    s.stress = towards(s.stress, (pulls * gust * (1 + t.hotHullStrain * s.core)) / (0.7 + 0.3 * s.hull), dt, 0.5);
    s.shake = towards(s.shake, clamp(rough * 1.3 + s.stress ** 2 * 0.45 + around.jolt * 0.8 + around.flare * 0.6), dt, 0.15);

    s.creakIn -= dt;
    if (s.stress > t.creakAt && s.creakIn <= 0) {
      s.creakIn = this.dice.between(1.2, 3.5) / (0.5 + s.stress);
      this.#events.emit('creak', { stress: clamp(s.stress) });
    }
    const strained = Math.max(0, s.stress - t.hurtAt) * t.strainDamage, burnt = Math.max(0, s.skin - t.skinLimit) * t.scorchDamage;
    // A jump takes its share of whatever hull is left, so a jump alone never takes the last of it.
    s.hull = Math.max(0, s.hull - (strained + burnt) * (around.jolt ? s.hull : 1) * dt);
    if (s.hurtFrom - s.hull > 0.04) {
      this.#events.emit('hurt', { lost: s.hurtFrom - s.hull, hull: s.hull, by: burnt > strained ? 'heat' : press > pulls / 2 ? 'depth' : 'strain' });
      s.hurtFrom = s.hull;
    }
  }

  /** Harm only climbs. As it passes each line something breaks, and says so once: 'broke' { what, by: 'heat' or 'hull' }. */
  #wear() {
    const s = this.state, t = tuning.ship, hull = 1 - s.hull, heat = clamp((s.core - t.heatWatch) / (1 - t.heatWatch)), harm = Math.max(hull, heat);
    if (harm <= s.worn) return;
    for (const [what, key] of BREAKS) if (s.worn < t[key] && harm >= t[key]) this.#events.emit('broke', { what, by: heat > hull ? 'heat' : 'hull' });
    s.worn = harm;
  }

  /** Something hit her and took `share` of a whole hull. `by` says what. */
  strike(share, by) {
    const s = this.state;
    if (s.destroyed || share <= 0) return;
    s.hull = Math.max(0, s.hull - share);
    s.shake = Math.min(1, s.shake + 0.3 + share * 2);
    s.stress = Math.max(s.stress, Math.min(1, share * 2));
    if (s.hull <= 0) return this.destroy(by);
    s.hurtFrom = s.hull;
    this.#read();
    this.#events.emit('hurt', { lost: share, hull: s.hull, by });
  }

  /** The end of her: `why` is 'heat', 'hull', 'surface' or 'ice'. Flight hears it. Everything aboard goes dead until refit(). */
  destroy(why) {
    const s = this.state;
    if (s.destroyed) return;
    Object.assign(s, { destroyed: why, hull: 0, battery: 0, bus: 0, charge: 0, fuelFlow: 0, stress: 1, shake: 1, scoop: false, burn: 0, warm: 0, lit: false });
    Object.assign(this.controls, { throttle: 0, brake: 0, charge: false });
    this.#read();
    this.#events.emit('destroyed', { why });
  }

  /** How rough a jump would be if the lever were pulled now, 0..1. */
  get roughness() {
    const s = this.state;
    return clamp(1.1 * Math.max(0, s.core - 0.3) + 0.3 * Math.max(0, s.skin - 0.2) + 0.7 * Math.max(0, 0.9 - s.bus) + 0.5 * s.stress + 0.35 * (1 - s.hull));
  }

  /**
   * How hot the core gets if she is left in the dark from now on: what is in the skin and the frame is
   * still on its way in. Skin, frame and core pass it on so nearly alike that one time does for both;
   * the cooling is left out, so it errs on the hot side.
   */
  get coreAhead() {
    const { skin, frame, core } = this.state, t = tuning.ship, coming = frame + (skin * t.skinSeconds) / t.frameSeconds;
    return coming > core ? coming * Math.exp(core / coming - 1) : core;
  }

  /** Flight: the drive has fired. */
  spendJump(fuel, rough) {
    const s = this.state, t = tuning.ship;
    s.fuel = clamp(s.fuel - fuel);
    s.charge = 0;
    this.controls.charge = false;
    this.controls.throttle = 0; // the drive takes the engine's power, and nobody should come out at a star flat out
    Object.assign(s, { burn: 0, warm: 0, lit: false });
    s.frame += t.jumpHeat * (1 + 2 * rough);
    s.battery = clamp(s.battery - 0.1);
    s.hull *= 1 - t.jumpDamage * rough ** 2;
    s.hurtFrom = Math.min(s.hurtFrom, s.hull);
    this.#read();
  }

  /** Flight: in port. She fills, mends and cools over a few seconds, all together, so that it can be watched. */
  mend(dt) {
    const s = this.state, t = tuning.port, up = dt / t.mendSeconds;
    if (s.destroyed) return;
    for (const k of ['hull', 'fuel', 'battery']) s[k] = Math.min(1, s[k] + up);
    for (const k of ['skin', 'frame', 'core']) if (s[k] > NEW[k]) s[k] = towards(s[k], NEW[k], dt, t.mendSeconds / 4);
    // Her marks go as she is mended, at the same pace and no faster than the harm itself is put right: the crack draws back, the soot is cleaned off.
    const harm = Math.max(1 - s.hull, clamp((s.core - tuning.ship.heatWatch) / (1 - tuning.ship.heatWatch)));
    s.worn = Math.max(harm, s.worn - up);
    s.soot = Math.max(0, s.soot - up * 4);
    s.hurtFrom = s.hull;
    this.#read();
  }

  /** Flight: woken after the end of her. As new, with every part still fitted. */
  refit() {
    Object.assign(this.state, structuredClone(NEW), { time: this.state.time, feed: this.state.feed });
    Object.assign(this.controls, { throttle: 0, brake: 0, charge: false });
    this.#read();
  }

  // Lamps come on early and go off late, so they never flicker.
  #level(name, value, watch, bad) {
    const now = LEVELS.indexOf(this.state.warnings[name]), ease = 0.04;
    const level = value > bad - (now === 2 ? ease : 0) ? 2 : value > watch - (now >= 1 ? ease : 0) ? 1 : 0;
    if (level === now) return;
    this.state.warnings[name] = LEVELS[level];
    if (level > now) this.#events.emit('warning', { name, level: LEVELS[level] });
  }

  #warn({ homeLy }) {
    const s = this.state, t = tuning.ship;
    // Heat already in the frame is on its way to the core, so the lamp counts some of it.
    this.#level('heat', Math.max(s.core + t.lampForesight * Math.max(0, s.frame - s.core), s.skin / t.skinLimit - 0.25), t.heatWatch, t.heatBad);
    this.#level('power', 1 - s.bus, 0.4, 0.62);
    this.#level('fuel', s.fuel < 0.06 ? 2 : homeLy * this.fuelPerLyHome > s.fuel ? 1 : 0, 0.5, 1.5);
    this.#level('hull', Math.max(1 - s.hull, s.stress - 0.25), 0.4, 0.7);
    const sagging = s.bus < (s.sagging ? 0.6 : 0.5);
    if (sagging && !s.sagging) this.#events.emit('sag', { bus: s.bus });
    s.sagging = sagging;
  }

  #read() {
    const s = this.state, t = tuning.ship;
    Object.assign(this.readings, {
      skin: clamp(s.skin / t.skinLimit), core: clamp(s.core), fuel: s.fuel, fuelFlow: s.fuelFlow, bus: s.bus,
      load: clamp(this.#demand() / (t.idleDraw + t.coolingDraw + t.stabiliserDraw + t.chargeDraw)), charge: s.charge,
      hull: s.hull, stress: clamp(s.stress), shake: s.shake, finGlow: s.finGlow, scoop: s.scoop, worn: s.worn, soot: s.soot,
      rangeLy: Math.min(this.number('maxJumpLy'), s.fuel / this.fuelPerLy), rangeHomeLy: s.fuel / this.fuelPerLyHome,
    });
  }

  save() {
    return structuredClone({ version: 1, parts: this.parts, seed: this.seed, dice: this.dice.state, state: this.state, controls: this.controls });
  }

  static load(data) {
    const { parts, seed, dice, state, controls } = structuredClone(data);
    if (!state || !controls || !Number.isInteger(dice)) throw new Error('The saved ship is not all there');
    const ship = new Ship({ parts, seed });
    ship.dice.state = dice;
    Object.assign(ship.state, state);
    Object.assign(ship.controls, controls);
    if (state.burn === undefined) Object.assign(ship.state, { burn: ship.throttle, warm: 1, lit: ship.throttle > 0 }); // saved before the engine took its time: it was burning as it was asked to
    ship.#read();
    return ship;
  }
}
