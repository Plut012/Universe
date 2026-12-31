// The pilot's hands: mouse, touch and keys, turned into the ship's controls.
//
//   Mouse   held by the game (src/aboard.js) it is a joystick: moving it pushes the stick, and the stick stays where
//           it is put, so a turn holds with the hand still. Near the middle it catches and centres itself, and
//           the left button centres it from anywhere: she stops turning. The sight shows where it stands.
//           One habit (`stickReturns`) makes it spring back instead: she turns while the hand moves.
//           Pull towards you, down, and the nose comes up. The wheel is the throttle. With the right button down it turns your head instead, and she flies on.
//   Glass   for a finger, or a mouse the browser would not let the game hold: press and drag, and the farther
//           from where you pressed, the harder she turns.
//   Keys    see KEYS. Everything in the cabin that can be worked has one.
//   Tablet  while it is raised (T), the hand that steers is on it: the mouse moves its mark instead of the
//           stick, which eases back to the middle, and a press sets her course. Lowered, the stick starts from the middle,
//           a third of a second later, so that the hand coming away from the chart does not twitch her.
// docs/research/flight-controls.md says where this layout comes from.
import { Control } from './controls/control.js';
import { tuning } from './tuning.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** What a held key asks for: x turns right, y pulls the stick back, z tilts right. */
const STEER = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], a: ['z', -1], d: ['z', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] };
const THROTTLE = { w: 1, s: -1 }, WAYS = { 1: 'left', 2: 'forward', 3: 'right', q: 'left', e: 'right' };
/** What the keys do, for the page's list of them. */
export const KEYS = [['Mouse', 'the stick: pull back and the nose comes up. It stays where you put it'], ['Left button', 'centres the stick: she stops turning'], ['A, D', 'tilt left, right'], ['Q, E', 'look left, right: tap to stay, hold to glance'], ['Arrow keys', 'the stick, without a mouse'], ['W, S', 'throttle up, down'], ['S, held', 'brakes, once the throttle is shut'], ['Wheel', 'throttle, and a touch of brake below shut'], ['0', 'throttle shut'], ['F', 'the crossing drive, for flying to a planet: on, and off beside it'],
  ['Right button', 'hold to look round'], ['T', 'the tablet: raise it, move the mouse to a lit star, click (or arrow keys and Enter)'], ['C', 'charge the drive'], ['Space', 'pull the lever'], ['H', 'home'], ['Z, X', 'cooling, stabiliser'], ['V', 'spare power: to the engine, to cooling, to the film'], ['M', 'sound'], ['P', 'pause, and go on'], ['Esc', 'let go of the mouse, and pause']];
/** What a player may set, and how it starts. */
export const HABITS = { sound: true, flipMouse: false, flipKeys: false, mouseRolls: false, stickReturns: false };

/** The glass itself, to steer by. It is behind everything: a press on any part of the cabin is for that part. */
export class Stick extends Control {
  constructor({ pilot, ...rest }) { super({ role: 'slider', cursor: 'grab', ...rest }); Object.assign(this, { pilot, backdrop: true }); }
  describe() { const { yaw, pitch } = this.pilot.ship.controls; return Math.hypot(yaw, pitch) < 0.05 ? 'centred' : `${Math.round(Math.abs(yaw) * 100)} percent ${yaw < 0 ? 'left' : 'right'}, ${Math.round(Math.abs(pitch) * 100)} percent ${pitch < 0 ? 'down' : 'up'}`; }
  grab(p) {
    if (this.pilot.leaning()) { this.pilot.sitBack(); return; }
    this.from = { x: p.x, y: p.y };
    this.reach = clamp(Math.min(innerWidth, innerHeight) * 0.2, 60, 170);
    this.pilot.finger = p.touch;
  }
  drag(p) { if (this.from) this.pilot.hand = within({ x: (p.x - this.from.x) / this.reach, y: (p.y - this.from.y) / this.reach }); }
  release() { this.from = null; this.pilot.hand = { x: 0, y: 0 }; }
  wheel(steps) { this.pilot.notch(steps); }
}

/** A stick goes only so far, whichever way it is pushed. */
function within({ x, y }) { const far = Math.max(1, Math.hypot(x, y)); return { x: x / far, y: y / far }; }
/** A little slack in the middle, so a resting hand does nothing; then gentle, then full. */
function answer({ x, y }) { const far = Math.hypot(x, y), slack = tuning.flight.stickSlack, push = clamp((far - slack) / (1 - slack)) ** 1.35; return far ? { x: (x / far) * push, y: (y / far) * push } : { x: 0, y: 0 }; }

export class Pilot {
  /** @param habits { flipMouse, flipKeys, mouseRolls, stickReturns }, read as they are at the moment, so a menu can change them */
  constructor({ ship, habits = HABITS }) {
    Object.assign(this, { ship, habits, hand: { x: 0, y: 0 }, finger: false, down: new Set(), stick: { x: 0, y: 0, z: 0 }, gazeKey: null, glanced: 0, braking: 0, shutFor: 0, settling: 0, quiet: 0 });
    /** How far the head is turned by the right mouse button, in radians: left and up. */
    this.look = { yaw: 0, pitch: 0, on: false };
    this.cabin = null; // set once there is one to work
    this.onSound = () => {};
    this.off = [];
    const on = (type, fn, how) => { addEventListener(type, fn, how); this.off.push(() => removeEventListener(type, fn, how)); };
    on('keydown', (e) => this.#key(e, true), true);
    on('keyup', (e) => this.#key(e, false), true);
    on('pointerdown', (e) => this.#button(e), true);
    on('pointermove', (e) => this.#mouse(e), true);
    on('pointerup', (e) => { if (e.pointerType === 'mouse' && !(e.buttons & 2)) this.look.on = false; }, true);
    on('wheel', (e) => { if (this.stage?.held) { this.notch(clamp(-e.deltaY / 100, -3, 3)); this.#taken(e); } }, { capture: true, passive: false });
    on('blur', () => this.letGo());
  }

  /** Pixels of mouse for the whole way over: the same share of any screen. */
  get reach() { return tuning.flight.stickReach * clamp(innerHeight / 1080, 0.55, 2); }
  /** Whether what the hand is doing now is worth showing: a held stick that stays. */
  get holding() { return !!this.stage?.held && !this.habits.stickReturns; }
  attach(cabin, stage) { this.cabin = cabin; this.stage = stage; }
  letGo() { this.down.clear(); this.hand = { x: 0, y: 0 }; this.gazeKey = null; this.look.on = false; this.braking = 0; }
  /** Hands off for a pause. A glance ends here too, since the key that ends it may come up unseen. */
  rest() { if (this.gazeKey && this.glanced > 0.6) this.cabin?.gaze(this.gazeKey.back); this.letGo(); }
  leaning() { return !!this.stage?.leaningOn; }
  sitBack() { this.stage.lean(null); }
  nudge(by) { const c = this.ship.controls; c.throttle = clamp(c.throttle + by); }
  /** The wheel, by `steps`. Below shut it is a touch of the brakes. */
  notch(steps) { if (steps < 0 && this.ship.controls.throttle === 0) this.braking = Math.min(1, Math.max(0, this.braking) - steps * 0.35); else { this.braking = 0; this.nudge(steps * (this.crossing ? 0.04 : 0.08)); } }
  /** Between planets the same lever goes by ratios, so the hand on it is given finer steps. */
  get crossing() { return !!this.cabin?.flight?.crossing; }

  update(dt) {
    const { habits, stage, ship } = this, touched = this.finger && !stage?.held, hand = answer(this.hand), keys = { x: 0, y: 0, z: 0 };
    let open = 0;
    for (const k of this.down) { if (STEER[k]) keys[STEER[k][0]] += STEER[k][1]; open += THROTTLE[k] ?? 0; }
    if (habits.flipKeys) keys.y = -keys.y;
    if (touched ? habits.flipKeys : habits.flipMouse) hand.y = -hand.y;
    const rolls = habits.mouseRolls && !touched;
    if (rolls) { keys.x += keys.z; keys.z = 0; } // with tilt on the mouse, A and D turn her
    const goal = { x: keys.x + (rolls ? 0 : hand.x), y: keys.y + hand.y, z: keys.z + (rolls ? hand.x : 0) };
    // Keys come on and go off quickly but not at once, so that a tap is a nudge.
    const ease = 1 - Math.exp(-dt / 0.07);
    for (const k of ['x', 'y', 'z']) {
      this.stick[k] += (clamp(goal[k], -1, 1) - this.stick[k]) * ease;
      if (Math.abs(this.stick[k]) < 0.004 && !goal[k]) this.stick[k] = 0;
    }
    // The mouse's stick stays where it was put, unless it was left all but centred: then it finds the middle.
    // With that hand on the tablet, it goes back at once: she steadies instead of lurching.
    if (stage?.held) {
      this.quiet += dt;
      const far = Math.hypot(this.hand.x, this.hand.y), caught = far < tuning.flight.stickCatch && this.quiet > 0.2;
      const seconds = this.cabin?.tablet?.up ? 0.12 : habits.stickReturns ? tuning.flight.stickRest : caught ? 0.07 : Infinity, back = Math.exp(-dt / seconds);
      this.hand = far * back < 0.002 ? { x: 0, y: 0 } : { x: this.hand.x * back, y: this.hand.y * back };
    }

    // For a moment after the tablet falls the stick stays in the middle: the hand is still coming back from the chart.
    this.settling = this.cabin?.tablet?.up ? 0.3 : Math.max(0, this.settling - dt);

    const c = ship.controls;
    if (open) this.nudge(Math.sign(open) * dt * (this.crossing ? 0.4 : 0.75));
    // The brakes come on a moment after the throttle is shut, so that shutting it is only that.
    this.shutFor = open < 0 && c.throttle === 0 ? this.shutFor + dt : 0;
    this.braking = Math.max(0, this.braking - dt);
    const brake = this.shutFor > 0.2 || this.braking > 0 || this.cabin?.parts.throttle.under ? 1 : 0;
    Object.assign(c, { yaw: this.stick.x, pitch: this.stick.y, roll: this.stick.z, brake: c.brake + (brake - c.brake) * ease });
    if (c.brake < 0.004) c.brake = 0;
    if (this.gazeKey) this.glanced += dt;
    if (!this.look.on) { const back = Math.exp(-dt / 0.16); this.look.yaw *= back; this.look.pitch *= back; }
  }

  #button(e) {
    if (e.pointerType !== 'mouse' || !this.stage) return;
    if (e.button === 2 && (this.stage.held || e.target === this.stage.canvas)) this.look.on = true;
    // A held mouse points at nothing, so its button is the tablet's while that is raised.
    else if (e.button === 0 && this.stage.held && !this.cabin?.tablet?.up) this.hand = { x: 0, y: 0 };
    else if (e.button === 0 && this.stage.held) { if (!this.cabin.tablet.set()) this.cabin.tablet.raise(false); }
  }
  #mouse(e) {
    if (e.pointerType !== 'mouse' || !this.stage) return;
    if (this.look.on && !(e.buttons & 2)) this.look.on = false;
    // Some browsers now and then report one wild leap; no hand moves that far between two frames.
    const x = clamp(e.movementX, -200, 200), y = clamp(e.movementY, -200, 200);
    if (this.look.on) {
      this.look.yaw = clamp(this.look.yaw - x * 0.0035, -1.9, 1.9);
      this.look.pitch = clamp(this.look.pitch - y * 0.0035, -0.7, 0.8);
    } else if (this.stage.held && this.cabin?.tablet?.up) this.cabin.tablet.move(x, y);
    else if (this.stage.held && this.settling > 0) return; // the tail of the hand's movement to the chart is not for the stick
    else if (this.stage.held) { const { reach } = this; this.quiet = 0; this.hand = within({ x: this.hand.x + x / reach, y: this.hand.y + y / reach }); }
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
    const tablet = this.cabin.tablet;
    if (tablet?.up && (k.startsWith('Arrow') || k === 'Enter')) {
      if (down && k === 'Enter') { if (!e.repeat && !tablet.set()) tablet.raise(false); } else if (down) tablet.step(k === 'ArrowRight' || k === 'ArrowUp' ? 1 : -1);
      return this.#taken(e);
    }
    if (STEER[k] || THROTTLE[k]) { if (down) this.down.add(k); return this.#taken(e); }
    if (WAYS[k]) {
      if (down && !e.repeat) {
        const now = this.cabin.looking, to = WAYS[k];
        this.cabin.gaze(now === to ? 'forward' : to); // the same key again comes back
        this.gazeKey = { k, back: now };
        this.glanced = 0;
      } else if (!down && this.gazeKey?.k === k) {
        if (this.glanced > 0.6) this.cabin.gaze(this.gazeKey.back);
        this.gazeKey = null;
      }
      return this.#taken(e);
    }
    if (!down || e.repeat) { if (k === ' ') this.#taken(e); return; }
    const press = { ' ': () => parts.lever.press(), c: () => parts.charge.press(), h: () => this.cabin.home(), t: () => { for (const a of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) this.down.delete(a); tablet?.toggle(); },
      f: () => parts.crossing.press(), 0: () => this.nudge(-1), v: () => parts.feed.press(), z: () => parts.cooling.press(), x: () => parts.stabiliser.press(), m: () => this.onSound() }[k];
    if (press) { press(); this.#taken(e); }
  }
  #taken(e) { e.preventDefault(); e.stopPropagation(); }

  dispose() { for (const f of this.off) f(); this.letGo(); }
}
