// Repeatable chance: the same seed always gives the same run.

/** Numbers from 0 to 1. `state` is a plain integer, so it can be saved. */
export class Dice {
  constructor(seed = 1) { this.state = seed >>> 0; }
  roll() {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  between(low, high) { return low + (high - low) * this.roll(); }
}

/** Smooth wandering between about -1 and 1. `channel` keeps separate wanderings apart. */
export function wander(time, seed, channel) {
  const p = (seed % 1000) + channel * 17.3;
  return 0.5 * Math.sin(time * 1.31 + p) + 0.3 * Math.sin(time * 3.17 + p * 2.1) + 0.2 * Math.sin(time * 7.3 + p * 3.7);
}
