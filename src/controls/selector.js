import { Control } from './control.js';
import { Spring } from './motion.js';

/** A heavy switch that turns between a few stops. A press goes on to the next, and round again. `pose(v)` turns it, v counting stops. */
export class Selector extends Control {
  constructor({ stops, start = 0, pose, onTurn, ...rest }) {
    super({ role: 'switch', ...rest });
    Object.assign(this, { stops, pose, onTurn, state: start, spring: new Spring(start, { speed: 22, ratio: 0.6 }) });
    this.pose(start);
  }
  describe() { return this.stops[this.state]; }
  to(state) { this.state = this.spring.target = (state + this.stops.length) % this.stops.length; }
  grab() { this.press(); }
  drag() {}
  release() {}
  cancel() {}
  press() { this.to(this.state + 1); this.onTurn?.(this.state); }
  wheel(steps) { const to = Math.min(this.stops.length - 1, Math.max(0, this.state + Math.sign(steps))); if (to !== this.state) { this.to(to); this.onTurn?.(to); } }
  move(dt) {
    this.spring.update(dt);
    if (this.spring.settled) this.spring.set(this.spring.target);
    this.pose(this.spring.value);
    return !this.spring.settled;
  }
}
