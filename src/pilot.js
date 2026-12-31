// The pilot's hands: mouse, touch and keys, turned into the ship's controls.
//
//   Mouse   held by the game (src/aboard.js) it has one of three habits (`habits.mouse`):
//             follow   it moves a mark on the sky, and she brings her nose round to it, heavy, and stops there. The mark can only lead
//                      her so far. Caught, it is gone; the next movement starts from the nose. There is no middle to find.
//             stays    a joystick that stays where it is put, so a turn holds with the hand still. Near the middle it catches.
//             returns  a joystick that springs back: she turns while the hand moves.
//           In all of them down is towards you, and the nose comes up; the left button steadies her; the wheel is the throttle; and with
//           the right button down it turns your head instead, and she flies on.
//   Hand    Tab takes that hand off the controls: she steadies and flies on, and the ship's own pointer works the cabin (src/controls/
//   free    pointer.js, hands.js). Tab again, or a press on the open glass, and it is flying her. Held, Tab frees it only while it is held.
//           For a third of a second after, what the mouse does is not for her: the hand is still coming back.
//   Tablet  raising it (T) frees the hand too, with the pointer on the chart. Setting a star, or putting the tablet away, gives the hand back.
//   Glass   for a finger, or a mouse the browser would not let the game hold: press and drag, and the farther
//           from where you pressed, the harder she turns.
//   Keys    see KEYS. Everything in the cabin that can be worked has one, and Shift with Tab goes from control to control.
// docs/research/flight-controls.md says where this layout comes from.
import { Control } from './controls/control.js';
import { tuning } from './tuning.js';
import { turned } from './world/near-star.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** What a held key asks for: x turns right, y pulls the stick back, z tilts right. */
const STEER = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], a: ['z', -1], d: ['z', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] };
/** Seconds: Tab down for longer than HOLD was held, not tapped; and for BACK after the hand comes back, the mouse does nothing. */
const HOLD = 0.35, BACK = 0.3;
const THROTTLE = { w: 1, s: -1 }, WAYS = { 1: 'left', 2: 'forward', 3: 'right', q: 'left', e: 'right' };
/** What the keys do, for the page's list of them. */
export const KEYS = [['Mouse', 'where you want the nose. Pull back for up'], ['Tab', 'frees the mouse for the switches, and gives it back. Held, only while held'], ['Left button', 'steadies her. With the mouse free, it works things, or on the glass gives it back'], ['A, D', 'tilt left, right'], ['Q, E', 'look left, right: tap to stay, hold to glance'], ['Arrow keys', 'a stick, without a mouse'], ['W, S', 'throttle up, down'], ['S, held', 'brakes, once the throttle is shut'], ['Wheel', 'throttle, and a touch of brake below shut'], ['0', 'throttle shut'], ['F', 'the crossing drive, for flying to a planet: on, and off beside it'],
  ['Right button', 'hold to look round'], ['T', 'the tablet: raise it, move the mouse to a lit star, click (or arrow keys and Enter)'], ['C', 'charge the drive'], ['Space', 'pull the lever'], ['H', 'home'], ['Z, X', 'cooling, stabiliser'], ['V', 'spare power: to the engine, to cooling, to the film'], ['M', 'sound'], ['Shift with Tab', 'by keys alone: the next control in view. Arrows, Enter and Space work it, Tab lets go'], ['P', 'pause, and go on'], ['Esc', 'let go of the mouse, and pause']];
/** What a player may set, and how it starts. */
export const HABITS = { sound: true, mouse: 'follow', flipMouse: false, flipKeys: false, mouseRolls: false };
/** What the mouse can be. */
export const MOUSE = ['follow', 'stays', 'returns'];
/** The habits that were kept with a game, as they are now. Whoever had asked for roll on the mouse had chosen a stick, and keeps it. */
export function habitsFrom(kept = {}) {
  const now = Object.fromEntries(Object.entries(HABITS).map(([k, v]) => [k, kept?.[k] ?? v]));
  if (!MOUSE.includes(kept?.mouse)) now.mouse = kept?.stickReturns ? 'returns' : now.mouseRolls ? 'stays' : HABITS.mouse;
  return now;
}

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

const RAD = Math.PI / 180;

export class Pilot {
  /** @param habits see HABITS, read as they are at the moment, so a menu can change them; @param flight for the mark: without it the mouse is only a stick */
  constructor({ ship, flight = null, habits = HABITS }) {
    Object.assign(this, { ship, flight, habits, hand: { x: 0, y: 0 }, string: { x: 0, y: 0 }, finger: false, down: new Set(), stick: { x: 0, y: 0, z: 0 }, gazeKey: null, tab: null, glanced: 0, braking: 0, shutFor: 0, settling: 0, quiet: 0 });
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
    on('wheel', (e) => { if (this.stage?.flies) { this.notch(clamp(-e.deltaY / 100, -3, 3)); this.#taken(e); } }, { capture: true, passive: false });
    on('blur', () => this.letGo());
  }

  /** How much of a screen 1080 high this one is: the hand goes the same share of any. */
  get screen() { return clamp(innerHeight / 1080, 0.55, 2); }
  /** Pixels of mouse for a stick the whole way over. */
  get reach() { return tuning.flight.stickReach * this.screen; }
  /** Whether the mouse moves a mark, and is not a stick. */
  get follows() { return this.habits.mouse === 'follow' && !!this.flight; }
  /** Whether where the hand has put the stick is worth showing: a held one that stays. */
  get holding() { return !!this.stage?.flies && this.habits.mouse === 'stays'; }
  attach(cabin, stage) {
    Object.assign(this, { cabin, stage });
    if (!stage.hands) return;
    stage.hands.onGlass = () => { if (this.leaning()) this.sitBack(); else this.fly(); };
    stage.hands.onWheel = (steps) => this.notch(steps);
  }
  letGo() {
    const { stage } = this;
    if (this.tab?.t > HOLD && stage?.freed) this.fly(); // it will come up unseen
    this.down.clear(); this.steady(); this.tab = this.gazeKey = null; this.look.on = false; this.braking = 0;
  }
  /** Takes the hand off the stick and the mark away: she stops turning. */
  steady() { this.hand = { x: 0, y: 0 }; this.string = { x: 0, y: 0 }; this.ship.controls.mark = null; }
  /** Hands off for a pause. A glance ends here too, since the key that ends it may come up unseen. */
  rest() { if (this.gazeKey && this.glanced > 0.6) this.cabin?.gaze(this.gazeKey.back); this.letGo(); }
  leaning() { return !!this.stage?.leaningOn; }
  sitBack() { this.stage.lean(null); }
  /** Takes the hand off the controls, with the pointer `at` a place on the page. */
  free(at = null) { this.steady(); this.stage.free(true, at); }
  /** Puts the hand back on them. The tablet is no use without it, so that falls. */
  fly() { this.steady(); this.settling = BACK; this.cabin?.tablet?.raise(false); this.stage.free(false); }
  nudge(by) { const c = this.ship.controls; c.throttle = clamp(c.throttle + by); }
  /** The wheel, by `steps`. Below shut it is a touch of the brakes. */
  notch(steps) { if (steps < 0 && this.ship.controls.throttle === 0) this.braking = Math.min(1, Math.max(0, this.braking) - steps * 0.35); else { this.braking = 0; this.nudge(steps * (this.crossing ? 0.04 : 0.08)); } }
  /** Between planets the same lever goes by ratios, so the hand on it is given finer steps. */
  get crossing() { return !!this.cabin?.flight?.crossing; }

  /** The tablet and the hand go together: up, the hand is on it; set or put away, the hand is where it was before. */
  #chart() {
    const { stage } = this, tablet = this.cabin?.tablet;
    if (tablet?.up) { if (stage.flies) { this.free(tablet.middle()); this.lent = true; } this.charted = true; return; }
    if (this.charted && stage?.freed && (this.lent || tablet.chose)) this.fly();
    this.charted = this.lent = false;
  }

  update(dt) {
    this.#chart();
    const { habits, stage, ship } = this, c = ship.controls, flies = !!stage?.flies, touched = this.finger && !stage?.held, hand = answer(this.hand), keys = { x: 0, y: 0, z: 0 };
    let open = 0;
    for (const k of this.down) { if (STEER[k]) keys[STEER[k][0]] += STEER[k][1]; open += THROTTLE[k] ?? 0; }
    if (habits.flipKeys) keys.y = -keys.y;
    if (touched ? habits.flipKeys : habits.flipMouse) hand.y = -hand.y;
    const rolls = habits.mouseRolls && !touched && !this.follows;
    if (rolls) { keys.x += keys.z; keys.z = 0; } // with tilt on the mouse, A and D turn her
    const goal = { x: keys.x + (rolls ? 0 : hand.x), y: keys.y + hand.y, z: keys.z + (rolls ? hand.x : 0) };
    // Keys come on and go off quickly but not at once, so that a tap is a nudge.
    const ease = 1 - Math.exp(-dt / 0.07);
    for (const k of ['x', 'y', 'z']) {
      this.stick[k] += (clamp(goal[k], -1, 1) - this.stick[k]) * ease;
      if (Math.abs(this.stick[k]) < 0.004 && !goal[k]) this.stick[k] = 0;
    }
    // A stick stays where it was put, unless it was left all but centred: then it finds the middle.
    this.quiet += dt;
    if (flies) {
      const far = Math.hypot(this.hand.x, this.hand.y), caught = far < tuning.flight.stickCatch && this.quiet > 0.2;
      const seconds = habits.mouse === 'returns' ? tuning.flight.stickRest : caught ? 0.07 : Infinity, back = Math.exp(-dt / seconds);
      this.hand = far * back < 0.002 ? { x: 0, y: 0 } : { x: this.hand.x * back, y: this.hand.y * back };
    }
    // The mark goes when she has caught it, and when some other hand steers her.
    const slack = Math.exp(-dt / 0.4);
    this.string.x *= slack; this.string.y *= slack;
    if (c.mark && (!flies || !this.follows || keys.x || keys.y || this.flight.phase !== 'cruise' || (this.quiet > 0.12 && this.#caught()))) c.mark = null;

    this.settling = Math.max(0, this.settling - dt);
    if (this.tab) this.tab.t += dt;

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

  /** How far the mark leads the nose, in degrees: { x right, y up }. */
  get lead() {
    const { mark } = this.ship.controls;
    if (!mark) return { x: 0, y: 0 };
    const [a, b, c, w] = this.flight.heading, [x, y, z] = turned(mark, [-a, -b, -c, w]), flat = Math.hypot(x, y), k = flat > 1e-9 ? Math.atan2(flat, -z) / flat / RAD : 0;
    return { x: x * k, y: y * k };
  }
  /** Whether she is on the mark and at rest. What the gas does to her is not counted: that never rests. */
  #caught() {
    const { x, y } = this.lead, { turning, tossed } = this.flight;
    return Math.hypot(x, y) < 0.15 && Math.hypot(turning[0] - tossed[0], turning[1] - tossed[1]) < 0.5 * RAD;
  }
  /** Moves the mark by so many pixels of mouse. It is drawn along on a short string, so that a hand that only trembles moves nothing. */
  #draw(dx, dy) {
    const t = tuning.flight, s = this.string, { flight } = this;
    if (flight.phase !== 'cruise') return;
    s.x += dx; s.y += dy;
    const far = Math.hypot(s.x, s.y);
    if (far <= t.markSlack) return;
    const pull = 1 - t.markSlack / far, by = { x: s.x * pull, y: s.y * pull }, now = this.lead, px = t.markPixels * this.screen;
    s.x -= by.x; s.y -= by.y;
    this.quiet = 0;
    const x = now.x + by.x / px, y = now.y + (this.habits.flipMouse ? -by.y : by.y) / px, wide = Math.hypot(x, y), lead = Math.min(wide, t.markLead) * RAD, k = wide ? Math.sin(lead) / wide : 0;
    this.ship.controls.mark = turned([x * k, y * k, -Math.cos(lead)], flight.heading);
  }

  #button(e) {
    if (e.pointerType !== 'mouse' || !this.stage) return;
    if (e.button === 2 && (this.stage.held || e.target === this.stage.canvas)) this.look.on = true;
    else if (e.button === 0 && this.stage.flies) this.steady();
  }
  #mouse(e) {
    if (e.pointerType !== 'mouse' || !this.stage) return;
    if (this.look.on && !(e.buttons & 2)) this.look.on = false;
    // Some browsers now and then report one wild leap; no hand moves that far between two frames.
    const x = clamp(e.movementX, -200, 200), y = clamp(e.movementY, -200, 200);
    if (this.look.on) {
      this.look.yaw = clamp(this.look.yaw - x * 0.0035, -1.9, 1.9);
      this.look.pitch = clamp(this.look.pitch - y * 0.0035, -0.7, 0.8);
    } else if (this.stage.freed) this.stage.brass.by(x, y);
    else if (!this.stage.flies || this.settling > 0) return; // the tail of the hand's way back is not for her
    else if (this.follows) this.#draw(x, y);
    else { const { reach } = this; this.quiet = 0; this.hand = within({ x: this.hand.x + x / reach, y: this.hand.y + y / reach }); }
  }

  /** Tab. A mouse the game does not hold points already, so there it is the browser's, as on any page. */
  #tabbed(e, down) {
    const { stage, tab } = this;
    if (!stage.held) return;
    if (!down) { this.tab = null; if (tab?.t > HOLD && stage.freed) this.fly(); return this.#taken(e); }
    this.#taken(e);
    if (e.shiftKey) return stage.hands.step();
    if (e.repeat) return;
    const on = this.#focused();
    if (on) { on.element.blur(); if (stage.freed) this.fly(); return; }
    if (stage.freed) this.fly(); else { this.free(); this.tab = { t: 0 }; }
  }
  /** The control the keyboard has been taken to, if any. */
  #focused() { return this.stage.hands.controls.find((c) => c.focused && !c.backdrop); }

  #key(e, down) {
    if (e.ctrlKey || e.metaKey || e.altKey) { if (!down) this.letGo(); return; }
    if (e.target.closest?.('.drawer, dialog, .strip')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, parts = this.cabin?.parts;
    if (!down) this.down.delete(k);
    if (!parts) return;
    if (k === 'Tab') return this.#tabbed(e, down);
    // A control reached by keyboard keeps its own keys; one merely clicked on does not.
    const holding = this.#focused();
    if (holding && (k.startsWith('Arrow') || k === ' ' || k === 'Enter')) return;
    const tablet = this.cabin.tablet;
    if (tablet?.up && tablet.key?.(k, down, e.shiftKey)) { this.#chart(); return this.#taken(e); } // whatever is raised may have keys of its own
    if (tablet?.up && (k.startsWith('Arrow') || k === 'Enter')) {
      if (down && k === 'Enter') { if (!e.repeat && !tablet.set()) tablet.raise(false); this.#chart(); } else if (down) tablet.step(k === 'ArrowRight' || k === 'ArrowUp' ? 1 : -1);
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
    const press = { ' ': () => parts.lever.press(), c: () => parts.charge.press(), h: () => this.cabin.home(), t: () => { for (const a of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) this.down.delete(a); tablet?.toggle(); this.#chart(); },
      f: () => parts.crossing.press(), 0: () => this.nudge(-1), v: () => parts.feed.press(), z: () => parts.cooling.press(), x: () => parts.stabiliser.press(), m: () => this.onSound() }[k];
    if (press) { press(); this.#taken(e); }
  }
  #taken(e) { e.preventDefault(); e.stopPropagation(); }

  dispose() { for (const f of this.off) f(); this.letGo(); }
}
