// The pilot's hands: mouse, touch and keys, turned into the ship's controls.
//
//   On the glass   press and drag: the farther from where you pressed, the harder she turns. Up is nose up.
//   Keys           arrows steer (A and D too), W and S work the throttle, 0 shuts it, Q and E look left and right.
//   Wheel          the throttle, over the glass or its own slot.
// Everything else in the cabin is worked by pressing it, or by the key named in KEYS.
import { Control } from './controls/control.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const STEER = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', 1], ArrowDown: ['y', -1], a: ['x', -1], d: ['x', 1] };
const THROTTLE = { w: 1, s: -1 };
/** What the keys do, for the page's list of them. */
export const KEYS = [['Arrow keys', 'steer (A and D also turn)'], ['W, S', 'throttle up, down'], ['0', 'throttle shut'], ['Wheel', 'throttle, over the glass or its slot'], ['Q, E', 'look left, right: tap to stay, hold to glance'], ['T', 'choose the next lit star'],
  ['H', 'home'], ['C', 'charge the drive'], ['Space', 'pull the lever'], ['Z, X', 'cooling, stabiliser'], ['M', 'sound'], ['P', 'pause, and go on'], ['Esc', 'sit back, look forward']];

/** The glass itself, to steer by. It is behind everything: a press on any part of the cabin is for that part. */
export class Stick extends Control {
  constructor({ pilot, ...rest }) { super({ role: 'slider', cursor: 'grab', ...rest }); Object.assign(this, { pilot, backdrop: true }); }
  describe() { const { x, y } = this.pilot.stick; return Math.hypot(x, y) < 0.05 ? 'centred' : `${Math.round(Math.abs(x) * 100)} percent ${x < 0 ? 'left' : 'right'}, ${Math.round(Math.abs(y) * 100)} percent ${y < 0 ? 'down' : 'up'}`; }
  grab(p) {
    if (this.pilot.leaning()) { this.pilot.sitBack(); return; }
    this.from = { x: p.x, y: p.y };
    this.reach = clamp(Math.min(innerWidth, innerHeight) * 0.2, 60, 170);
  }
  drag(p) {
    if (!this.from) return;
    // A little slack in the middle, then gentle, then full.
    const dx = (p.x - this.from.x) / this.reach, dy = (this.from.y - p.y) / this.reach, far = Math.hypot(dx, dy), push = clamp((far - 0.04) / 0.96) ** 1.35;
    this.pilot.hand = far > 0 ? { x: (dx / far) * push, y: (dy / far) * push } : { x: 0, y: 0 };
  }
  release() { this.from = null; this.pilot.hand = { x: 0, y: 0 }; }
  wheel(steps) { this.pilot.nudge(steps * 0.08); }
}

export class Pilot {
  constructor({ ship, invert = false }) {
    Object.assign(this, { ship, invert, hand: { x: 0, y: 0 }, down: new Set(), stick: { x: 0, y: 0 }, gazeKey: null, glanced: 0 });
    this.cabin = null; // set once there is one to work
    this.onSound = () => {};
    this.off = [];
    const on = (type, fn, how) => { addEventListener(type, fn, how); this.off.push(() => removeEventListener(type, fn, how)); };
    on('keydown', (e) => this.#key(e, true), true);
    on('keyup', (e) => this.#key(e, false), true);
    on('blur', () => this.letGo());
  }

  attach(cabin, stage) { this.cabin = cabin; this.stage = stage; }
  letGo() { this.down.clear(); this.hand = { x: 0, y: 0 }; this.gazeKey = null; }
  /** Hands off for a pause. A glance ends here too, since the key that ends it may come up unseen. */
  rest() { if (this.gazeKey && this.glanced > 0.6) this.cabin?.gaze(this.gazeKey.back); this.letGo(); }
  leaning() { return !!this.stage?.leaningOn; }
  sitBack() { this.stage.lean(null); }
  nudge(by) { const c = this.ship.controls; c.throttle = clamp(c.throttle + by); }

  update(dt) {
    let x = this.hand.x, y = this.hand.y, open = 0;
    for (const k of this.down) {
      if (STEER[k]) { if (STEER[k][0] === 'x') x += STEER[k][1]; else y += STEER[k][1]; }
      open += THROTTLE[k] ?? 0;
    }
    if (this.invert) y = -y;
    // Keys come on and go off quickly but not at once, so that a tap is a nudge.
    const ease = 1 - Math.exp(-dt / 0.07);
    this.stick.x += (clamp(x, -1, 1) - this.stick.x) * ease;
    this.stick.y += (clamp(y, -1, 1) - this.stick.y) * ease;
    if (Math.abs(this.stick.x) < 0.004 && !x) this.stick.x = 0;
    if (Math.abs(this.stick.y) < 0.004 && !y) this.stick.y = 0;
    Object.assign(this.ship.controls, { yaw: this.stick.x, pitch: this.stick.y });
    if (open) this.nudge(Math.sign(open) * dt * 0.75);
    if (this.gazeKey) this.glanced += dt;
  }

  #key(e, down) {
    if (e.ctrlKey || e.metaKey || e.altKey) { if (!down) this.letGo(); return; }
    if (e.target.closest?.('.drawer, dialog, .strip')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, parts = this.cabin?.parts;
    if (!down) this.down.delete(k);
    if (!parts) return;
    // A control reached with Tab keeps its own keys; one merely clicked on does not.
    const holding = this.stage.hands.controls.find((c) => c.focused && !c.backdrop);
    if (holding && (k.startsWith('Arrow') || k === ' ' || k === 'Enter')) return;
    if (STEER[k] || THROTTLE[k]) { if (down) this.down.add(k); return this.#taken(e); }
    if (k === 'q' || k === 'e') {
      if (down && !e.repeat) {
        const way = k === 'q' ? 1 : -1, at = { left: 1, forward: 0, right: -1 }, now = at[this.cabin.looking], to = clamp(now + way, -1, 1);
        this.cabin.gaze(['right', 'forward', 'left'][to + 1]);
        this.gazeKey = { k, back: ['right', 'forward', 'left'][now + 1] };
        this.glanced = 0;
      } else if (!down && this.gazeKey?.k === k) {
        if (this.glanced > 0.6) this.cabin.gaze(this.gazeKey.back);
        this.gazeKey = null;
      }
      return this.#taken(e);
    }
    if (!down || e.repeat) { if (k === ' ') this.#taken(e); return; }
    const press = { ' ': () => parts.lever.press(), c: () => parts.charge.press(), h: () => parts.homeKey.press(), t: () => parts.chart.step(e.shiftKey ? -1 : 1),
      0: () => this.nudge(-1), z: () => parts.cooling.press(), x: () => parts.stabiliser.press(), m: () => this.onSound(), Escape: () => (this.leaning() ? this.sitBack() : this.cabin.gaze('forward')) }[k];
    if (press) { press(); this.#taken(e); }
  }
  #taken(e) { e.preventDefault(); e.stopPropagation(); }

  dispose() { for (const f of this.off) f(); this.letGo(); }
}
