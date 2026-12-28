import { Control } from './control.js';
import { Rotor } from './motion.js';

/**
 * A knob, flywheel or crank. The hand turns it by going round it; pulling away in a straight line
 * carries on turning it the same way. `body` spins about its own Z axis; clockwise is positive.
 */
export class Knob extends Control {
  constructor({ rotor = {}, step = 0.1, tick = 0, onTick = null, onBump = null, onTurn = null, describe = null, ...rest }) {
    super({ role: 'slider', cursor: 'grab', ...rest });
    this.rotor = rotor instanceof Rotor ? rotor : new Rotor(rotor);
    Object.assign(this, { step, tick, onTick, onBump, onTurn });
    if (describe) this.describe = describe;
    this.lastTick = Math.floor(this.rotor.angle / (tick || 1));
  }
  get angle() { return this.rotor.angle; }

  grab(p) {
    this.last = { x: p.x, y: p.y };
    this.straight = null;
    this.turnedBy = 0;
    this.rotor.held = true;
    this.rotor.hand = this.rotor.angle;
  }
  /** `p` holds x, y and this control's centre cx, cy and size, all in pixels. */
  drag(p) {
    const dx = p.x - this.last.x, dy = p.y - this.last.y;
    this.last = { x: p.x, y: p.y };
    const rx = p.x - dx / 2 - p.cx, ry = p.y - dy / 2 - p.cy, r = Math.hypot(rx, ry);
    let by;
    if (r > p.size * 1.9 && !this.straight) {
      const l = Math.hypot(dx, dy) || 1;
      this.straight = { x: dx / l, y: dy / l, sign: Math.sign(this.turnedBy) || 1 };
    } else if (r < p.size * 1.3) this.straight = null;
    if (this.straight) by = ((dx * this.straight.x + dy * this.straight.y) / p.size) * this.straight.sign * 0.8;
    else {
      const arm = Math.max(r, p.size * 0.45);
      by = (rx * dy - ry * dx) / (arm * arm);
    }
    this.turnedBy += by;
    const limit = this.rotor;
    limit.hand = Math.min(limit.max + 0.25, Math.max(limit.min - 0.25, limit.hand + by));
  }
  release() { this.rotor.held = false; }
  wheel(steps, fine) { this.rotor.velocity += (steps * this.step * (fine ? 0.5 : 3)) / Math.sqrt(this.rotor.weight); }
  /** `step` is a tenth of the speed, in radians a second, that a held arrow key turns it. Shift is slow. */
  key(name, fine, down) {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6 }[name];
    if (!way) return false;
    this.rotor.drive = down ? way * this.step * (fine ? 1 : 10) : 0;
    if (down && !this.rotor.velocity) this.rotor.velocity = way * this.step * (fine ? 0.6 : 3);
    return true;
  }
  move(dt) {
    const before = this.rotor.angle, angle = this.rotor.update(dt);
    this.body.rotation.z = -angle;
    if (this.tick) {
      const now = Math.floor(angle / this.tick);
      if (now !== this.lastTick) this.onTick?.(Math.min(1, Math.abs(this.rotor.velocity) / 8));
      this.lastTick = now;
    }
    if (this.rotor.bumped) this.onBump?.(this.rotor.bumped);
    if (angle !== before) this.onTurn?.(angle);
    return angle !== before || this.rotor.held;
  }
}

/** Torque of evenly or unevenly spaced detents, for Rotor's `pull`. */
export const detents = (angles, width, strength) => (angle) => {
  let near = Infinity;
  for (const a of angles()) if (Math.abs(a - angle) < Math.abs(near)) near = a - angle;
  return Math.abs(near) < width ? near * strength() * (1 - Math.abs(near) / width) : 0;
};
