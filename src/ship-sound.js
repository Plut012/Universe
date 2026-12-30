// What the ship sounds like. Every level and pitch is read off the ship and the flight; nothing plays
// because a script says so, and there is no alarm that goes on ringing.
//
//   hum      the power bus: it sinks in pitch as the bus sags, and is there whenever she is alive
//   drive    a rising strain while the drive charges, dragged flat by a weak bus
//   engine   the throttle; gas: what rushes over the hull; groan: the frame under load
//   crossing the crossing drive: a wind that climbs with her speed; and the recorders' small clicks, one a frame
//   and single sounds: creaks, relays, one soft gong when a lamp first comes on, the crackle
//   before a flare, the thump of a jump, and hot metal ticking as it cools in the quiet afterwards.
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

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
    this.gas = sound.voice({ kind: 'hiss', filter: ['lowpass', 260, 0.7] });
    this.groan = sound.voice({ kind: 'sawtooth', pitch: 41, parts: [1, 1.034], tremble: [0.7, 30], filter: ['lowpass', 120, 1.2] });
    this.rush = sound.voice({ kind: 'hiss', filter: ['lowpass', 150, 0.9] });
    this.frames = 0;
    this.hush = 0; // 1 just after a jump: everything drops away, then comes back
    this.wait = { gong: 0, tick: 0, crackle: 0 };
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
      ship.on('destroyed', () => { hit({ pitch: 46, fall: 0.35, decay: 1.6, loud: 0.62, noise: 0.5, cut: 200 }); this.hush = 1; }), // and then nothing at all
      flight.on('departed', ({ rough }) => { hit({ pitch: 74, fall: 0.35, decay: 1.5, loud: 0.62, noise: 0.35, cut: 160 }); if (rough > 0.4) hit({ pitch: 110, fall: 0.5, decay: 0.8, loud: 0.3, noise: 0.5, cut: 300, after: 0.25 }); }),
      flight.on('arrived', ({ rough }) => { hit({ pitch: 48, fall: 0.6, decay: 1.8, loud: 0.5 + 0.12 * rough, noise: 0.25, cut: 140 }); this.hush = 1; }),
      flight.on('crossing', ({ on }) => { if (on) { hit({ pitch: 62, fall: 1.7, decay: 0.9, loud: 0.3, noise: 0.2, cut: 240 }); return; } hit({ pitch: 58, fall: 0.45, decay: 1.1, loud: 0.5, noise: 0.3, cut: 200 }); this.hush = Math.max(this.hush, 0.7); }),
      flight.on('ringPlane', ({ thick }) => { for (let i = 0; i < Math.min(26, thick * 40); i++) hit({ pitch: 500 + Math.random() * 1500, fall: 0.7, decay: 0.02 + Math.random() * 0.05, loud: 0.05 + 0.16 * Math.random(), noise: 0.8, cut: 2600, after: Math.random() * 0.4 }); }),
      flight.on('passed', ({ share }) => { hit({ pitch: 262, decay: 1.2, loud: 0.06 + 0.06 * share, parts: [1, 1.5] }); if (share > 0.25) hit({ pitch: 393, decay: 1.6, loud: 0.1, parts: [1, 2], after: 0.16 }); if (share > 0.5) hit({ pitch: 524, decay: 2.4, loud: 0.12, parts: [1, 1.5, 2], after: 0.34 }); }),
      flight.on('flare', () => hit({ pitch: 44, fall: 0.6, decay: 2.2, loud: 0.45, noise: 0.6, cut: 210 })),
      flight.on('home', () => hit({ pitch: 196, decay: 2.6, loud: 0.12, parts: [1, 1.5, 2, 3.01], after: 1.2 })),
    ];
  }

  #positions() {
    const p = this.parts, at = {};
    for (const k of ['charge', 'crossing', 'cooling', 'stabiliser', 'lever', 'sound']) if (p[k]) at[k] = p[k].state;
    if (p.tablet) at.tablet = p.tablet.tablet.up ? 1 : 0;
    at.target = this.flight.target?.id ?? '';
    at.feed = this.ship.controls.feed;
    return at;
  }

  #relay(loud = 0.22, after = 0) { this.sound.hit({ pitch: 210 + Math.random() * 60, fall: 0.6, decay: 0.045, loud, noise: 0.6, cut: 1500, after }); }

  update(dt) {
    const { ship, flight, wait } = this, r = ship.readings, view = flight.view, c = ship.controls, jumping = flight.phase === 'jumping';
    for (const k of Object.keys(wait)) wait[k] = Math.max(0, wait[k] - dt);
    this.hush *= Math.exp(-dt / 2.6);
    const gone = flight.phase === 'destroyed', open = gone ? 0 : 1 - 0.85 * this.hush, bus = clamp(r.bus, 0.05, 1), sag = 0.6 + 0.4 * bus;

    // What moved in the cabin since last time.
    const now = this.#positions();
    for (const k of Object.keys(now)) {
      if (now[k] === this.was[k]) continue;
      if (k === 'lever' || k === 'feed') this.sound.hit({ pitch: 92, fall: 0.5, decay: 0.24, loud: 0.42, noise: 0.35, cut: 420 });
      else if (k !== 'target' || now[k]) this.#relay();
    }
    this.was = now;

    this.hum.set((0.09 + 0.05 * r.load) * (0.35 + 0.65 * bus) * open, { pitch: 52 * sag });
    this.under.set(0.05 * open, { pitch: 38 * sag });
    const charging = c.charge ? 1 : 0;
    this.drive.set(Math.max(clamp(r.charge * 1.4) * (0.035 + 0.05 * charging), over0(flight) * 0.05) * open, { pitch: (78 + 118 * Math.max(r.charge ** 1.3, 0.9 * over0(flight))) * sag, cut: 260 + 420 * r.charge });
    const push = Math.max(ship.throttle, ship.brake);
    this.engine.set(push * 0.34 * open, { cut: 70 + 190 * push });
    const rushing = clamp(r.fuelFlow * 1.6 + r.shake * 0.45 * clamp(flight.skim.depth)) * (0.4 + 0.6 * view.speed);
    this.gas.set(jumping ? 0 : rushing * 1.05 * open, { cut: 240 + 380 * clamp(r.fuelFlow * 1.2) });
    this.groan.set(clamp((r.stress - 0.35) * 1.6) * 0.1 * open, { pitch: 38 + 9 * r.stress });
    const go = jumping ? Math.sin(Math.PI * clamp(flight.phaseT * 1.02)) ** 0.5 : 0;
    const over = flight.crossing ? 0.25 + 0.75 * flight.speed : 0;
    this.rush.set(Math.max(go * 0.7, over * 0.42 * open), { cut: 110 + 460 * Math.max(go, over ** 1.5) });

    // The recorders: one dry click for each new frame.
    const have = flight.pass?.frames.length ?? 0;
    if (have > this.frames) this.sound.hit({ pitch: 880, fall: 0.75, decay: 0.03, loud: 0.09, noise: 0.5, cut: 2400 });
    this.frames = have;

    if (gone) { this.skin = r.skin; return; }
    // Before a flare, the wireless crackles.
    if (flight.flare > 0 && flight.flare < 0.3 && wait.crackle <= 0) {
      const near = Math.sqrt(flight.flare / 0.3);
      wait.crackle = (0.03 + Math.random() * 0.3) * (1.3 - near);
      this.sound.hit({ pitch: 300, decay: 0.02 + Math.random() * 0.03, loud: 0.07 + 0.12 * near, noise: 1, cut: 900 + Math.random() * 900 });
    }
    // Hot metal, shrinking.
    const cooling = dt > 0 ? clamp((this.skin - r.skin) / dt * 12) : 0;
    this.skin = r.skin;
    if (!jumping && cooling > 0.02 && wait.tick <= 0) {
      wait.tick = (0.12 + Math.random() * 0.9) / (0.3 + cooling);
      this.sound.hit({ pitch: 700 + Math.random() * 500, fall: 0.9, decay: 0.03, loud: 0.035 + 0.05 * cooling, noise: 0.35, cut: 1700 });
    }
  }

  dispose() { for (const f of this.off) f(); }
}
