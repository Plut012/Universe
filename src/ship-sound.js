// What the ship sounds like. Every level and pitch is read off the ship and the flight; nothing plays
// because a script says so, and there is no alarm that goes on ringing.
//
//   hum      the power bus: it sinks in pitch as the bus sags, and is there whenever she is alive
//   drive    a rising strain while the drive charges, dragged flat by a weak bus
//   engine   how hard it truly burns: it lights and dies with a thud, and takes a moment to come up
//   jets     a dull thump through the hull as a real turn starts, and a softer one as she is stopped again; louder for harder. A
//            small correction is the gyros', and makes none
//   gyros    a faint whine that rises with how fast she turns herself. At rest there is nothing of it
//   side     the jets that bring her course round after her nose: a hiss, for as long as they are at it
//   thrust   her small thrusters, holding her high over a world: a breath, that comes harder the more the pull takes of them, and
//            stops when it has beaten them
//   crossing the crossing drive: a wind that climbs with her speed; and the recorders' small clicks, one a frame
//
// A star is heard in layers, and so is the air of a world that has any, without the star's own rumble under it. Each layer comes in
// deeper than the last so that how deep she is can be told with eyes shut:
//   rumble   first, from far above the gas: low enough to feel. Deeper and heavier at a small dense ember.
//   scoop    from the first gas worth taking: a rush that rises in pitch and weight with what is coming in,
//            between the clunk of the scoop opening and the heavier one that says full
//   roar     with depth: gas tearing over the hull, brighter at a hot star. A flare star crackles in it.
//   rattle   fittings, once she is shaken: more of them and louder the more she is
//   groan    the frame under load, and a long one each time the hull gives a little
//   howl     near the depth that kills: a note that climbs, and beats against itself
// and single sounds: creaks, relays, a lamp bursting, a cable arcing, glass cracking, one soft gong when a
// lamp first comes on, the crackle before a flare, the thump of a jump and the slam of coming out of one at a
// star. Climbing out of the gas, everything drops away, hum and all, and comes back slowly: hot metal ticks in
// the quiet. The end is one crack and then nothing.
import { lookFor } from './space/star-look.js';
import { tuning } from './tuning.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/** A world's air, to the ear: neither ember nor blaze, and it does not flare. */
const WIND = { fierce: 0.6, flares: false };

/** How hard the crossing drive is running, 0 to 1. */
const over0 = (flight) => (flight.crossing ? flight.speed : 0);

export class ShipSound {
  /** @param sound from src/sound.js; @param parts the cabin's controls, for the noise they make when they move */
  constructor(sound, { ship, flight, parts = {} }) {
    Object.assign(this, { sound, ship, flight, parts });
    this.hum = sound.voice({ kind: 'triangle', pitch: 52, parts: [1, 1.5, 2.007], tremble: [0.23, 6], filter: ['lowpass', 260, 0.4] });
    this.under = sound.voice({ kind: 'sine', pitch: 38, parts: [1, 1.01] });
    this.drive = sound.voice({ kind: 'triangle', pitch: 80, parts: [1, 1.498, 2.01], tremble: [5.2, 9], filter: ['lowpass', 620, 0.5] });
    this.engine = sound.voice({ kind: 'hiss', filter: ['lowpass', 90, 0.5] });
    this.gyros = sound.voice({ kind: 'triangle', pitch: 180, parts: [1, 2.01], tremble: [3.1, 5], filter: ['lowpass', 700, 0.5] });
    this.side = sound.voice({ kind: 'hiss', filter: ['bandpass', 560, 0.9] });
    this.thrust = sound.voice({ kind: 'hiss', filter: ['bandpass', 420, 0.7] });
    this.rumble = sound.voice({ kind: 'hiss', filter: ['lowpass', 60, 1.4] });
    this.weight = sound.voice({ kind: 'triangle', pitch: 43, parts: [1, 1.5, 2.02, 3.01], tremble: [0.37, 22], filter: ['lowpass', 210, 0.6] });
    this.roar = sound.voice({ kind: 'roar', filter: ['bandpass', 300, 0.8] });
    this.gas = sound.voice({ kind: 'roar', filter: ['bandpass', 300, 1.8] });
    this.gulp = sound.voice({ kind: 'triangle', pitch: 58, parts: [1, 2.01, 2.99], tremble: [4, 40], filter: ['lowpass', 260, 0.7] });
    this.groan = sound.voice({ kind: 'sawtooth', pitch: 41, parts: [1, 1.034], tremble: [0.7, 30], filter: ['lowpass', 120, 1.2] });
    this.howl = sound.voice({ kind: 'sawtooth', pitch: 96, parts: [1, 1.493, 2.03], tremble: [9.5, 28], filter: ['lowpass', 760, 0.8] });
    this.rush = sound.voice({ kind: 'hiss', filter: ['lowpass', 150, 0.9] });
    this.frames = 0;
    this.hush = 0; // 1 just after a jump: everything drops away, then comes back
    this.wait = { gong: 0, tick: 0, crackle: 0, rattle: 0, spit: 0, thud: 0 };
    this.deepest = 0; this.arced = 0; this.split = ship.readings.worn;
    this.skin = ship.readings.skin;
    this.was = this.#positions();
    const hit = (how) => sound.hit(how);
    this.off = [
      ship.on('creak', ({ stress }) => {
        const pitch = 70 + Math.random() * 60, loud = 0.1 + 0.2 * stress;
        hit({ pitch, fall: 0.62, decay: 0.55 + Math.random() * 0.5, loud, noise: 0.25, kind: 'triangle', parts: [1, 1.37, 2.21], cut: 260 });
        hit({ pitch: pitch * 1.7, fall: 0.8, decay: 0.2, loud: loud * 0.4, noise: 0.5, kind: 'triangle', cut: 420, after: 0.09 + Math.random() * 0.12 });
      }),
      ship.on('charged', () => { hit({ pitch: 120, fall: 0.5, decay: 0.2, loud: 0.34, noise: 0.35, cut: 500 }); hit({ pitch: 294, decay: 1.4, loud: 0.1, parts: [1, 1.5, 2.01], after: 0.1 }); }),
      ship.on('sag', () => hit({ pitch: 66, fall: 0.5, decay: 0.7, loud: 0.28, noise: 0.2, cut: 220 })),
      ship.on('warning', ({ level }) => { if (this.wait.gong > 0) return; this.wait.gong = 5; hit({ pitch: level === 'bad' ? 233 : 311, decay: 1.8, loud: level === 'bad' ? 0.2 : 0.12, parts: [1, 2.0, 2.76] }); }),
      ship.on('destroyed', () => { sound.cutShort(); hit({ pitch: 150, fall: 0.3, decay: 0.09, loud: 0.5, noise: 0.7, cut: 650 }); this.hush = 1; }), // one crack, and then nothing at all: not the splinters of a lamp that burst just before
      ship.on('engine', ({ on, hard }) => {
        const k = tuning.cabin.pushFelt * (1 - 0.6 * this.hush);
        if (flight.phase !== 'cruise' || this.wait.thud > 0 || k <= 0) return; // a jump takes the engine out with a blow of its own
        this.wait.thud = 0.3;
        if (on) { hit({ pitch: 56, fall: 0.5, decay: 0.42, loud: 0.22 * k, noise: 0.35, cut: 210 }); hit({ pitch: 38, fall: 1.25, decay: 0.7, loud: 0.08 * k, kind: 'triangle', after: 0.06 }); }
        else hit({ pitch: 47, fall: 0.6, decay: 0.3, loud: (0.1 + 0.16 * hard) * k, noise: 0.3, cut: 170 });
      }),
      flight.on('jets', ({ check, hard }) => {
        const k = tuning.cabin.turnFelt * (1 - 0.6 * this.hush), loud = (0.07 + 0.38 * hard ** 1.3) * (check ? 0.55 : 1) * k;
        if (k <= 0) return;
        hit({ pitch: check ? 48 : 58, fall: 0.55, decay: check ? 0.34 : 0.26, loud, noise: 0.35, cut: check ? 190 : 250 });
        if (!check) hit({ pitch: 124, fall: 0.6, decay: 0.05, loud: loud * 0.3, noise: 0.5, cut: 520 }); // the valve
      }),
      ship.on('scoop', ({ open }) => {
        if (!open) return hit({ pitch: 72, fall: 0.6, decay: 0.13, loud: 0.22, noise: 0.4, cut: 420 });
        hit({ pitch: 86, fall: 0.5, decay: 0.17, loud: 0.4, noise: 0.4, cut: 520 });
        hit({ pitch: 190, fall: 0.7, decay: 0.05, loud: 0.2, noise: 0.7, cut: 1300, after: 0.08 });
        hit({ pitch: 120, fall: 2.1, decay: 0.4, loud: 0.06, kind: 'sawtooth', after: 0.1 }); // the doors run open
      }),
      ship.on('full', () => {
        hit({ pitch: 60, fall: 0.5, decay: 0.32, loud: 0.5, noise: 0.3, cut: 300 });
        hit({ pitch: 122, decay: 0.7, loud: 0.11, parts: [1, 2.41] });
        hit({ pitch: 170, fall: 0.7, decay: 0.05, loud: 0.2, noise: 0.7, cut: 1200, after: 0.07 });
      }),
      ship.on('hurt', ({ lost }) => hit({ pitch: 50 + Math.random() * 8, fall: 0.7, decay: 1.1, loud: Math.min(0.34, 0.2 + lost * 2), noise: 0.3, kind: 'sawtooth', parts: [1, 1.51], cut: 190 })),
      ship.on('broke', ({ what }) => {
        if (what === 'lamp') {
          hit({ pitch: 300, decay: 0.06, loud: 0.5, noise: 1, cut: 1150 });
          hit({ pitch: 118, fall: 0.5, decay: 0.12, loud: 0.24 });
          for (let i = 0; i < 5; i++) hit({ pitch: 1050 + Math.random() * 650, decay: 0.07 + Math.random() * 0.14, loud: 0.045, kind: 'triangle', after: 0.12 + Math.random() * 0.7 });
        } else if (what === 'smoke') hit({ pitch: 200, decay: 0.6, loud: 0.2, noise: 1, cut: 650 });
        else if (what === 'glass') this.#crack(0.42);
      }),
      flight.on('departed', ({ rough }) => { hit({ pitch: 74, fall: 0.35, decay: 1.5, loud: 0.62, noise: 0.35, cut: 160 }); if (rough > 0.4) hit({ pitch: 110, fall: 0.5, decay: 0.8, loud: 0.3, noise: 0.5, cut: 300, after: 0.25 }); }),
      // Out of the jump the star is suddenly there, and is heard to be: a blow, and its own note under it, heavier for a fierce one.
      flight.on('arrived', ({ rough, system }) => {
        const fierce = lookFor(system.facts).fierce;
        hit({ pitch: 48, fall: 0.6, decay: 1.8, loud: 0.42 + 0.1 * rough, noise: 0.25, cut: 140 });
        hit({ pitch: 200, decay: 0.5 + 0.5 * fierce, loud: 0.16 + 0.16 * fierce, noise: 1, cut: 260 + 500 * fierce });
        hit({ pitch: 62 + 40 * fierce, fall: 0.8, decay: 2.4, loud: 0.07 + 0.1 * fierce, kind: 'triangle', parts: [1, 1.5, 2.01], after: 0.05 });
        this.hush = 1;
      }),
      flight.on('crossing', ({ on }) => { if (on) { hit({ pitch: 62, fall: 1.7, decay: 0.9, loud: 0.3, noise: 0.2, cut: 240 }); return; } hit({ pitch: 58, fall: 0.45, decay: 1.1, loud: 0.5, noise: 0.3, cut: 200 }); this.hush = Math.max(this.hush, 0.7); }),
      flight.on('ringPlane', ({ thick }) => { for (let i = 0; i < Math.min(26, thick * 40); i++) hit({ pitch: 500 + Math.random() * 1500, fall: 0.7, decay: 0.02 + Math.random() * 0.05, loud: 0.05 + 0.16 * Math.random(), noise: 0.8, cut: 2600, after: Math.random() * 0.4 }); }),
      flight.on('passed', ({ share }) => { hit({ pitch: 262, decay: 1.2, loud: 0.06 + 0.06 * share, parts: [1, 1.5] }); if (share > 0.25) hit({ pitch: 393, decay: 1.6, loud: 0.1, parts: [1, 2], after: 0.16 }); if (share > 0.5) hit({ pitch: 524, decay: 2.4, loud: 0.12, parts: [1, 1.5, 2], after: 0.34 }); }),
      flight.on('flare', () => hit({ pitch: 44, fall: 0.6, decay: 2.2, loud: 0.45, noise: 0.6, cut: 210 })),
      flight.on('home', () => hit({ pitch: 196, decay: 2.6, loud: 0.12, parts: [1, 1.5, 2, 3.01], after: 1.2 })),
    ];
  }

  /** What kind of star she is at, as far as the ear is concerned: `fierce` 0 for an ember to 1 for Sirius, and whether it flares. */
  #star() {
    const facts = this.flight.system.facts;
    if (this.facts !== facts) { this.facts = facts; this.voice = { fierce: lookFor(facts).fierce, flares: !!facts.flares }; }
    return this.voice;
  }

  #positions() {
    const p = this.parts, at = {};
    for (const k of ['charge', 'crossing', 'cooling', 'stabiliser', 'lever', 'sound']) if (p[k]) at[k] = p[k].state;
    if (p.tablet) at.tablet = p.tablet.tablet.up ? 1 : 0;
    at.target = this.flight.target?.id ?? '';
    at.feed = this.ship.controls.feed;
    return at;
  }

  /** Glass letting go: a hard snap, and the splinters of it. */
  #crack(loud) {
    this.sound.hit({ pitch: 300, decay: 0.035, loud: loud * 1.2, noise: 1, cut: 1150 });
    this.sound.hit({ pitch: 880, fall: 0.5, decay: 0.12, loud: loud * 0.35, kind: 'triangle' });
    for (let i = 0; i < 3; i++) this.sound.hit({ pitch: 1000 + Math.random() * 500, decay: 0.03, loud: loud * 0.25, noise: 0.7, cut: 1150, after: 0.05 + Math.random() * 0.3 });
  }

  #relay(loud = 0.22, after = 0) { this.sound.hit({ pitch: 210 + Math.random() * 60, fall: 0.6, decay: 0.045, loud, noise: 0.6, cut: 1500, after }); }

  update(dt) {
    const { ship, flight, wait } = this, r = ship.readings, view = flight.view, c = ship.controls, jumping = flight.phase === 'jumping';
    for (const k of Object.keys(wait)) wait[k] = Math.max(0, wait[k] - dt);
    this.hush *= Math.exp(-dt / 3.2);
    const gone = flight.phase === 'destroyed', open = gone ? 0 : 1 - 0.85 * this.hush, bus = clamp(r.bus, 0.05, 1), sag = 0.6 + 0.4 * bus;

    // What moved in the cabin since last time.
    const now = this.#positions();
    for (const k of Object.keys(now)) {
      if (now[k] === this.was[k]) continue;
      if (k === 'lever' || k === 'feed') this.sound.hit({ pitch: 92, fall: 0.5, decay: 0.24, loud: 0.42, noise: 0.35, cut: 420 });
      else if (k !== 'target' || now[k]) this.#relay();
    }
    this.was = now;

    this.hum.set((0.07 + 0.04 * r.load) * (0.35 + 0.65 * bus) * open, { pitch: 52 * sag });
    this.under.set(0.04 * open, { pitch: 38 * sag });
    const charging = c.charge ? 1 : 0;
    this.drive.set(Math.max(clamp(r.charge * 1.4) * (0.035 + 0.05 * charging), over0(flight) * 0.05) * open, { pitch: (78 + 118 * Math.max(r.charge ** 1.3, 0.9 * over0(flight))) * sag, cut: 260 + 420 * r.charge });
    const push = Math.max(ship.burn, ship.brake);
    this.engine.set(push * 0.34 * open, { cut: 70 + 190 * push });
    this.thrust.set(flight.phase === 'cruise' && !flight.crossing ? 0.16 * flight.holding ** 1.5 * open : 0, { cut: 380 + 260 * flight.holding });

    // Her own turning, and not what the gas does to her; and the jets that bend her course.
    const flown = flight.phase === 'cruise', { turning, tossed } = flight, { pitchRate, yawRate, rollRate } = tuning.flight;
    const turn = flown ? clamp(Math.hypot(...[pitchRate, yawRate, rollRate].map((most, i) => (turning[i] - tossed[i]) / most))) : 0;
    this.gyros.set(turn > 0.015 ? 0.026 * turn ** 0.7 * tuning.cabin.turnFelt * (0.3 + 0.7 * bus) * open : 0, { pitch: 180 + 240 * turn });
    this.side.set(flown && !flight.crossing && flight.bending > 0.01 ? 0.15 * flight.bending ** 0.8 * open : 0, { cut: 430 + 260 * flight.bending });

    // The star. `near` is its presence before there is any gas: nothing a few radii out, and all of it at the surface.
    // Beside a world it is the world's air and not the star: a wind, with no rumble of a star under it. Crossing, or where there is no air, nothing.
    const cruising = flight.phase === 'cruise' && !flight.crossing, skim = flight.skim, world = cruising && !!flight.beside;
    const depth = !cruising ? 0 : world ? clamp(flight.air ?? 0, 0, 1.3) : clamp(skim.depth, 0, 1.3), deep = clamp(depth);
    const star = world ? WIND : this.#star(), near = cruising && !world && Number.isFinite(skim.height) ? clamp(1 - skim.height / 9) ** 2 : 0, pace = 0.45 + 0.55 * view.speed;
    const ember = 1 - star.fierce, out = open * 0.7, low = world ? 0.3 : 1; // all of it together, set so that the limiter is only reached at the very bottom
    this.rumble.set((2.2 * near ** 1.3 + 1.1 * deep ** 1.4) * (0.8 + 0.5 * ember) * low * out, { cut: 46 + 22 * star.fierce + 14 * deep });
    this.weight.set((0.07 * near ** 1.6 + 0.12 * deep ** 1.6) * (0.75 + 0.5 * ember) * low * out, { pitch: (36 + 12 * star.fierce + 7 * deep) * (1 + 0.03 * r.stress) });
    this.roar.set(0.95 * deep ** 2 * (1 + 0.5 * clamp(depth - 1, 0, 0.3) / 0.3) * pace * (0.75 + 0.4 * star.fierce) * out, { cut: 140 + (170 + 190 * star.fierce) * deep + (world ? 50 : 0) });
    // The scoop: what is coming in. Shut, there is nothing of it at all.
    const flow = r.scoop && cruising ? clamp(r.fuelFlow) : 0;
    this.gas.set(Math.sqrt(flow) * 1.9 * out, { cut: 210 + (world ? 390 : 480) * flow });
    this.gulp.set(flow ** 0.7 * 0.24 * out, { pitch: 50 + 34 * flow });
    this.groan.set(clamp((r.stress - 0.3) * 1.6) * 0.12 * out, { pitch: 38 + 9 * r.stress });
    this.howl.set(clamp((depth - 0.72) / 0.33) ** 2 * 0.24 * out, { pitch: 92 + 70 * clamp((depth - 0.72) / 0.5), cut: 380 + 280 * clamp((depth - 0.72) / 0.4) });
    const go = jumping ? Math.sin(Math.PI * clamp(flight.phaseT * 1.02)) ** 0.5 : 0;
    const over = flight.crossing ? 0.25 + 0.75 * flight.speed : 0;
    this.rush.set(Math.max(go * 0.7, over * 0.42 * open), { cut: 110 + 460 * Math.max(go, over ** 1.5) });

    // The recorders: one dry click for each new frame.
    const have = flight.pass?.frames.length ?? 0;
    if (have > this.frames) this.sound.hit({ pitch: 880, fall: 0.75, decay: 0.03, loud: 0.09, noise: 0.5, cut: 2400 });
    this.frames = have;

    // Climbing out of the gas is climbing into quiet: the deeper she has been, the deeper the hush.
    if (depth > 0) this.deepest = Math.max(this.deepest, deep);
    else if (this.deepest > 0) { if (cruising) this.hush = Math.max(this.hush, Math.min(1, this.deepest * 1.15)); this.deepest = 0; }

    if (gone) { this.skin = r.skin; return; }
    // Before a flare, the wireless crackles.
    if (flight.flare > 0 && flight.flare < 0.3 && wait.crackle <= 0) {
      const near = Math.sqrt(flight.flare / 0.3);
      wait.crackle = (0.03 + Math.random() * 0.3) * (1.3 - near);
      this.sound.hit({ pitch: 300, decay: 0.02 + Math.random() * 0.03, loud: 0.07 + 0.12 * near, noise: 1, cut: 900 + Math.random() * 900 });
    }
    // Fittings, shaken; and at a flare star, the gas itself spits.
    if (r.shake > 0.12 && wait.rattle <= 0) {
      const k = clamp(r.shake);
      wait.rattle = (0.03 + Math.random() * 0.22) / (0.25 + k);
      this.sound.hit({ pitch: 240 + Math.random() * 500, fall: 0.8, decay: 0.018 + Math.random() * 0.03, loud: 0.02 + 0.06 * k * Math.random(), noise: 0.7, cut: 450 + Math.random() * 650 });
    }
    if (star.flares && deep > 0.15 && wait.spit <= 0) {
      wait.spit = (0.05 + Math.random() * 0.5) / (0.3 + deep);
      this.sound.hit({ pitch: 300, decay: 0.012 + Math.random() * 0.03, loud: 0.05 + 0.1 * deep * Math.random(), noise: 1, cut: 700 + Math.random() * 900 });
    }
    // The cable arcing, and the crack running on across the glass.
    const arcing = this.parts.harm?.arcing ?? 0;
    if (arcing > 0.5 && this.arced <= 0.5) for (let i = 0; i < 3; i++) this.sound.hit({ pitch: 300, decay: 0.012 + Math.random() * 0.025, loud: 0.12 + Math.random() * 0.12, noise: 1, cut: 850 + Math.random() * 330, after: i * 0.035 * Math.random() });
    this.arced = arcing;
    const from = tuning.ship.glassCracks;
    if (r.worn > from && Math.floor(((r.worn - from) / (1 - from)) * 16) > Math.floor(((Math.max(from, this.split) - from) / (1 - from)) * 16)) this.#crack(0.2);
    this.split = r.worn;
    // Hot metal, shrinking.
    const cooling = dt > 0 ? clamp((this.skin - r.skin) / dt * 12) : 0;
    this.skin = r.skin;
    if (!jumping && cooling > 0.02 && wait.tick <= 0) {
      wait.tick = (0.12 + Math.random() * 0.9) / (0.3 + cooling);
      this.sound.hit({ pitch: 700 + Math.random() * 500, fall: 0.9, decay: 0.03, loud: (0.035 + 0.05 * cooling) * (1 + this.hush), noise: 0.35, cut: 1700 });
    }
  }

  dispose() { for (const f of this.off) f(); }
}
