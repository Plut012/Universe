import { Control } from './control.js';
import { Spring } from './motion.js';

const CATCH = 0.06; // how near an end counts as the end, for a hand

/**
 * A handle that slides along a track and stays where it is left, such as a throttle.
 * `pose(v)` moves the parts, v from 0 to 1. `grip` is an object at the handle, used to follow the hand.
 * `head`, if given, is what the hand sees and takes hold of. Then a press anywhere else along the track
 * brings the handle there. The two ends take hold softly: near enough is all the way.
 * `under` is true while a hand holds the handle hard down below its lowest end.
 */
export class Slide extends Control {
  constructor({ grip, pose, head = null, value = 0, weight = 1, onMove, describe = null, ...rest }) {
    super({ role: 'slider', cursor: 'grab', ...rest });
    Object.assign(this, { grip, head, pose, onMove, weight, held: false, under: false });
    if (describe) this.describe = describe;
    this.spring = new Spring(value, { speed: 16 / Math.sqrt(weight), ratio: 0.85 });
    this.pose(value);
  }
  get value() { return this.spring.target; }
  describe() { return `${Math.round(this.value * 100)} percent`; }
  /** Puts the handle where something other than a hand wants it. */
  follow(value) { if (!this.held) this.spring.target = Math.min(1, Math.max(0, value)); }
  to(value) {
    const v = Math.min(1, Math.max(0, value));
    if (v === this.spring.target) return;
    this.spring.target = v;
    this.onMove?.(v);
  }
  grab(p) {
    const now = this.spring.value;
    this.pose(0); const a = p.project(this.grip);
    this.pose(1); const b = p.project(this.grip);
    this.pose(now);
    const dx = b.x - a.x, dy = b.y - a.y, l2 = Math.max(dx * dx + dy * dy, 900);
    this.track = { dx: dx / l2, dy: dy / l2, x: p.x, y: p.y, from: this.spring.target };
    this.held = true;
    if (!this.head) return;
    const along = (q) => ((q.x - a.x) * dx + (q.y - a.y) * dy) / l2, at = along(p), head = along(p.project(this.head));
    if (Math.abs(at - now) < 0.1 || Math.abs(at - head) < 0.13) return; // the handle itself: it does not jump in the hand
    this.track.from = Math.min(1, Math.max(0, at));
    this.drag(p);
  }
  drag(p) {
    const t = this.track, v = t.from + (p.x - t.x) * t.dx + (p.y - t.y) * t.dy;
    this.under = v < -0.15;
    this.to(v < CATCH ? 0 : v > 1 - CATCH ? 1 : v);
  }
  release() { this.held = this.under = false; }
  wheel(steps, fine) { this.to(this.value + steps * (fine ? 0.02 : 0.08)); }
  key(name, fine, down) {
    const way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 4, PageDown: -4, Home: -99, End: 99 }[name];
    if (!way) return false;
    if (down) this.to(this.value + way * (fine ? 0.02 : 0.1));
    return true;
  }
  move(dt) {
    this.spring.update(dt);
    if (this.spring.settled) this.spring.set(this.spring.target);
    this.pose(this.spring.value);
    return !this.spring.settled || this.held;
  }
}
