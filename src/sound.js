// Sound made in the browser. Nothing is created until the cabin's sound switch is first thrown.
//
// Cockpits declare the voices they need up front, then set levels every frame whether or not
// sound is on, so no cockpit has to care.
export class Sound {
  constructor() { this.voices = []; this.coming = new Set(); this.on = false; this.held = new Set(); }

  setOn(on) {
    this.on = on;
    if (on && !this.context) this.start();
    if (!this.context) return;
    this.#sound(0.05);
  }

  /** Stops everything where it is, for as long as there is a reason to: 'paused', 'hidden'. Nothing is missed or caught up on. */
  hold(why, on) {
    if (on) this.held.add(why); else this.held.delete(why);
    if (!this.context) return;
    this.#sound(0.02);
    // Faded first, or stopping would click.
    if (on) setTimeout(() => { if (this.held.size) this.context?.suspend(); }, 90);
  }

  #sound(seconds) {
    const heard = this.on && !this.held.size, now = this.context.currentTime;
    if (heard) this.context.resume();
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(heard ? 0.8 : 0, now, seconds);
  }

  start(context = new AudioContext()) {
    this.context = context;
    const c = context, seconds = 3, data = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
    const d = data.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.hiss = data;
    // The same, with the top taken off: what a roar is made of. Filtered twice, so that nothing cut from it is shrill.
    const dull = c.createBuffer(1, d.length, c.sampleRate), o = dull.getChannelData(0), k = 1 - Math.exp((-2 * Math.PI * 500) / c.sampleRate);
    let a = 0, b = 0, most = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < d.length; i++) { a += (d[i] - a) * k; b += (a - b) * k; o[i] = b; if (pass) most = Math.max(most, Math.abs(b)); } // the first pass only runs the filter in, so the loop has no click at its seam
    for (let i = 0; i < o.length; i++) o[i] /= most;
    this.dull = dull;
    this.master = c.createGain();
    this.master.gain.value = 0;
    // A limiter and no more: the quiet far out and the roar at the bottom are meant to be far apart.
    const soften = c.createDynamicsCompressor();
    Object.assign(soften.threshold, { value: -9 }); Object.assign(soften.knee, { value: 8 }); Object.assign(soften.ratio, { value: 10 }); Object.assign(soften.attack, { value: 0.004 }); Object.assign(soften.release, { value: 0.3 });
    // Headroom: the loudest she ever is, with every fitting rattling at once, stays well under full level.
    const room = c.createGain();
    room.gain.value = 0.85;
    this.master.connect(room).connect(soften).connect(c.destination);
    for (const v of this.voices) v.build();
  }

  /**
   * A sound that is always running at some level.
   * `kind`: 'hiss', 'roar' (hiss with the top taken off) or an oscillator type. `parts`: frequency ratios that sound together.
   * `filter`: [type, frequency, q].
   */
  voice({ kind, pitch = 220, parts = [1], filter = null, tremble = null }) {
    const voice = { level: 0, pitch, cut: filter?.[1] };
    const set = (param, value, time) => param.setTargetAtTime(value, this.context.currentTime, time);
    voice.build = () => {
      const c = this.context;
      voice.gain = c.createGain();
      voice.gain.gain.value = 0;
      let into = voice.gain;
      if (filter) {
        voice.filter = c.createBiquadFilter();
        [voice.filter.type, voice.filter.frequency.value, voice.filter.Q.value] = filter;
        voice.filter.connect(voice.gain);
        into = voice.filter;
      }
      voice.sources = parts.map((ratio) => {
        if (kind === 'hiss' || kind === 'roar') {
          const s = c.createBufferSource();
          Object.assign(s, { buffer: kind === 'hiss' ? this.hiss : this.dull, loop: true });
          s.connect(into);
          s.start(0, Math.random() * 2);
          return s;
        }
        const s = c.createOscillator(), g = c.createGain();
        s.type = kind;
        s.frequency.value = voice.pitch * ratio;
        g.gain.value = 1 / parts.length;
        s.connect(g).connect(into);
        s.start();
        return s;
      });
      if (tremble) {
        const wobble = c.createOscillator(), depth = c.createGain();
        wobble.frequency.value = tremble[0];
        depth.gain.value = tremble[1];
        wobble.connect(depth);
        for (const s of voice.sources) depth.connect(s.detune);
        wobble.start();
      }
      voice.gain.connect(this.master);
    };
    /** Sets loudness, and optionally pitch or filter frequency. */
    voice.set = (level, { pitch: p, cut } = {}) => {
      if (!this.context) return;
      if (Math.abs(level - voice.level) > 1e-4) set(voice.gain.gain, (voice.level = level), 0.04);
      if (p && Math.abs(p - voice.pitch) > 0.01) {
        voice.pitch = p;
        voice.sources.forEach((s, i) => set(s.frequency, p * parts[i], 0.04));
      }
      if (cut && voice.filter && cut !== voice.cut) set(voice.filter.frequency, (voice.cut = cut), 0.04);
    };
    this.voices.push(voice);
    return voice;
  }

  /** A single knock, click or bell. `noise` 0..1 mixes tone with hiss. */
  hit({ pitch = 200, fall = 1, decay = 0.05, loud = 0.3, noise = 0, kind = 'sine', parts = [1], cut = 3000, after = 0 }) {
    if (!this.on || !this.context) return;
    const c = this.context, t = c.currentTime + after, due = (source) => { if (!after) return; const one = { source, t }; this.coming.add(one); source.onended = () => this.coming.delete(one); };
    const envelope = (peak, length) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.002);
      g.gain.exponentialRampToValueAtTime(1e-4, t + length);
      g.connect(this.master);
      return g;
    };
    if (noise < 1) parts.forEach((ratio, i) => {
      const length = decay / (1 + i * 0.6), o = c.createOscillator();
      o.type = kind;
      o.frequency.setValueAtTime(pitch * ratio, t);
      if (fall !== 1) o.frequency.exponentialRampToValueAtTime(pitch * ratio * fall, t + length);
      o.connect(envelope((loud * (1 - noise)) / (1 + i), length));
      o.start(t);
      o.stop(t + length + 0.02);
      due(o);
    });
    if (noise > 0) {
      const s = c.createBufferSource(), f = c.createBiquadFilter();
      s.buffer = cut < 1200 ? this.dull : this.hiss; // a low knock has no hiss in it
      f.type = 'bandpass';
      f.frequency.value = cut;
      f.Q.value = 0.8;
      s.connect(f).connect(envelope(loud * noise, decay));
      s.start(t, Math.random() * 2, decay + 0.05);
      due(s);
    }
  }

  /** Takes back every knock and bell that was still to come. What is sounding already dies away by itself. */
  cutShort() { for (const { source, t } of this.coming) if (t > this.context.currentTime) source.stop(); }

  dispose() {
    this.context?.close();
    this.context = null;
    this.coming.clear();
    this.voices = [];
    this.on = false;
  }
}
