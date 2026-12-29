import { Control } from './control.js';
import { Spring } from './motion.js';

/**
 * A two-position lever with travel between. It rests at 0 or 1 and snaps to whichever side of the
 * middle it is let go on. `allow(to)` can refuse a throw; the lever then only gives a little.
 * `pose(p)` moves the parts. `grip` is an object at the handle, used to follow the hand.
 */
export class Lever extends Control {
  constructor({ grip, pose, start = 0, weight = 1, allow = () => true, onThrow, onRefuse, onLand, words = ['off', 'on'], ...rest }) {
    super({ role: 'switch', cursor: 'grab', ...rest });
    Object.assign(this, { grip, pose, allow, onThrow, onRefuse, onLand, words, weight, state: start, held: false });
    this.spring = new Spring(start);
    this.pose(start);
  }
  describe() { return this.words[this.state]; }
  get position() { return this.spring.value; }

  /** `project(object)` gives an object's place on screen in pixels. */
  grab(p) {
    const now = this.spring.value;
    this.pose(0); const a = p.project(this.grip);
    this.pose(1); const b = p.project(this.grip);
    this.pose(now);
    const dx = b.x - a.x, dy = b.y - a.y, l2 = Math.max(dx * dx + dy * dy, 900);
    this.track = { dx: dx / l2, dy: dy / l2, x: p.x, y: p.y, from: now };
    this.held = true;
    this.travelled = 0;
  }
  drag(p) {
    const t = this.track;
    let to = t.from + (p.x - t.x) * t.dx + (p.y - t.y) * t.dy;
    this.travelled = Math.max(this.travelled, Math.abs(to - t.from));
    const other = 1 - this.state;
    if (!this.allow(other)) {
      const give = this.state ? 1 - to : to;
      if (give > 0.3 && !this.refused) { this.refused = true; this.onRefuse?.(); }
      to = this.state ? 1 - Math.min(give, 0.14 + give * 0.05) : Math.min(to, 0.14 + to * 0.05);
    }
    this.spring.target = Math.min(1.03, Math.max(-0.03, to));
    if (this.spring.target > 0.7) this.throwTo(1); else if (this.spring.target < 0.3) this.throwTo(0);
  }
  release() {
    this.held = this.refused = false;
    if (this.travelled < 0.03) this.press(); // a tap throws it
    this.spring.target = this.state;
  }
  cancel() { this.held = this.refused = false; this.spring.target = this.state; }
  press() {
    const to = 1 - this.state;
    if (this.allow(to)) this.throwTo(to);
    else { this.onRefuse?.(); this.spring.velocity += to ? 3.5 : -3.5; }
    this.spring.target = this.state;
  }
  key(name, fine, down) {
    const to = { ArrowUp: 1, ArrowRight: 1, ArrowDown: 0, ArrowLeft: 0 }[name];
    if (to === undefined) return false;
    if (down && to !== this.state) this.press();
    return true;
  }
  throwTo(state) {
    if (state === this.state) return;
    this.state = state;
    this.onThrow?.(state);
  }
  move(dt) {
    this.spring.speed = (this.held ? 26 : 17) / Math.sqrt(this.weight);
    this.spring.ratio = this.held ? 0.8 : 0.5;
    const before = this.spring.value;
    this.spring.update(dt);
    if (!this.held && Math.abs(before - this.state) > 0.02 && Math.abs(this.spring.value - this.state) <= 0.02) this.onLand?.();
    if (this.spring.settled) this.spring.set(this.spring.target);
    this.pose(this.spring.value);
    return !this.spring.settled || this.held;
  }
}

/** A small snap-action switch: the same idea, light and quick. */
export class Switch extends Lever {
  constructor(o) { super({ weight: 0.35, cursor: 'pointer', ...o }); }
}
