// Turns mouse, touch and keyboard into hands on controls.
//
// Each control also gets a real, visually hidden page element, so Tab, arrow keys and screen
// readers work without a second set of rules.
//
// While the game holds the mouse, the browser says only how far it moved. Then either it is flying her and points at nothing here,
// or the hand is free and `pointer` (pointer.js) says where it is.
import * as THREE from 'three';

export class Hands {
  constructor(canvas, camera, shelf) {
    Object.assign(this, { canvas, camera, shelf, controls: [], held: new Map(), listeners: [], hover: null });
    this.ray = new THREE.Raycaster();
    this.byKeyboard = false;
    this.mouseGone = false; // the game holds the mouse: where the browser says it is means nothing
    this.pointer = null; // the ship's own, while the game holds the mouse and the hand is free
    this.cursors = null; // { rest, over } in place of the system's, for a mouse the browser points with
    this.onEmpty = null; // called when a press lands on nothing
    this.onGlass = null; // called when the ship's own pointer presses the open glass
    this.onWheel = null; // called with steps of the wheel that nothing under the ship's own pointer wanted
    const on = (target, type, fn, how) => {
      target.addEventListener(type, fn, how);
      this.listeners.push(() => target.removeEventListener(type, fn, how));
    };
    on(canvas, 'pointerdown', (e) => this.down(e));
    on(canvas, 'pointermove', (e) => this.moved(e));
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) on(canvas, end, (e) => this.up(e));
    on(canvas, 'pointerleave', () => { this.hover = null; this.point(null); });
    on(canvas, 'wheel', (e) => this.wheel(e), { passive: false });
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(window, 'keydown', () => (this.byKeyboard = true), true);
    on(window, 'pointerdown', () => (this.byKeyboard = false), true);
  }

  add(control) {
    const el = document.createElement('button');
    el.type = 'button';
    el.setAttribute('role', control.role);
    el.setAttribute('aria-label', control.name);
    el.addEventListener('keydown', (e) => {
      if (control.key?.(e.key, e.shiftKey, true)) e.preventDefault();
      else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); control.press?.(); }
    });
    el.addEventListener('keyup', (e) => {
      if (control.key?.(e.key, e.shiftKey, false) || e.key === ' ') e.preventDefault();
    });
    el.addEventListener('focus', () => (control.focused = this.byKeyboard));
    el.addEventListener('blur', () => { control.focused = false; if (control.rotor) control.rotor.drive = 0; });
    el.addEventListener('click', (e) => { if (e.detail === 0) control.press?.(); }); // assistive tech
    control.element = el;
    this.shelf.append(el);
    this.controls.push(control);
    return control;
  }

  /** For keys alone: on to the next control that is in view, and after the last to none. */
  step() {
    const box = this.canvas.getBoundingClientRect(), v = new THREE.Vector3();
    const list = this.controls.filter((c) => {
      if (c.backdrop || c.away) return false;
      c.body.updateWorldMatrix(true, false);
      const { x, y } = this.project(c.body), ahead = v.setFromMatrixPosition(c.body.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse).z < 0;
      return ahead && x > box.left && x < box.right && y > box.top && y < box.bottom;
    });
    const now = list.findIndex((c) => c.element === document.activeElement), next = list[now + 1];
    this.byKeyboard = true;
    if (next) next.element.focus({ preventScroll: true }); else list[now]?.element.blur();
  }

  /** Where an object sits on the canvas, in CSS pixels. */
  project = (object) => {
    object.updateWorldMatrix(true, false);
    const v = new THREE.Vector3().setFromMatrixPosition(object.matrixWorld).project(this.camera);
    const box = this.canvas.getBoundingClientRect();
    return { x: box.left + ((v.x + 1) / 2) * box.width, y: box.top + ((1 - v.y) / 2) * box.height };
  };

  pick(x, y, reach = 0) {
    return this.pickFrom(this.controls.filter((c) => !c.backdrop), x, y, reach) ?? this.pickFrom(this.controls.filter((c) => c.backdrop), x, y);
  }

  pickFrom(controls, x, y, reach = 0) {
    if (!controls.length) return null;
    const box = this.canvas.getBoundingClientRect(), targets = controls.map((c) => c.hit);
    const tries = [[0, 0]];
    if (reach) for (let i = 0; i < 8; i++) tries.push([Math.cos(i * 0.785) * reach, Math.sin(i * 0.785) * reach]);
    for (const [ox, oy] of tries) {
      const at = new THREE.Vector2(((x + ox - box.left) / box.width) * 2 - 1, 1 - ((y + oy - box.top) / box.height) * 2);
      this.ray.setFromCamera(at, this.camera);
      const found = this.ray.intersectObjects(targets, true)[0];
      if (!found) continue;
      for (let o = found.object; o; o = o.parent) {
        const c = controls.find((k) => k.hit === o);
        if (c) return c;
      }
    }
    return null;
  }

  /** Measured once as a hand closes, so dragging stays cheap and steady while the head moves. */
  measure(control) {
    const c = this.project(control.body), box = new THREE.Box3().setFromObject(control.hit);
    const size = box.getSize(new THREE.Vector3());
    const away = this.camera.position.distanceTo(control.body.getWorldPosition(new THREE.Vector3()));
    const perUnit = this.canvas.clientHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360) / away;
    return { cx: c.x, cy: c.y, size: (Math.max(size.x, size.y) / 2) * perUnit, project: this.project };
  }

  down(e) {
    const at = this.#at(e);
    if (e.button || !at) return;
    const control = this.#meant(e, at) ?? this.pick(at.x, at.y, e.pointerType === 'mouse' ? 5 : 16);
    if (control?.backdrop && at === this.pointer) return this.onGlass?.();
    if (!control) this.onEmpty?.();
    if (!control || [...this.held.values()].includes(control)) return;
    if (!this.mouseGone) this.canvas.setPointerCapture(e.pointerId); // a mouse the game holds goes nowhere else
    this.held.set(e.pointerId, control);
    control.element.focus({ preventScroll: true });
    control.pointed = true;
    this.#cursor(control, control.cursor === 'grab' ? 'grabbing' : control.cursor);
    control.at = this.measure(control);
    control.grab?.({ ...control.at, x: at.x, y: at.y, touch: e.pointerType !== 'mouse' });
    e.preventDefault();
  }
  /** Where a hand is on the page; null for a mouse that is flying her. */
  #at(e) { return this.mouseGone && e.pointerType === 'mouse' ? this.pointer : { x: e.clientX, y: e.clientY }; }
  #cursor(control, usual) { this.canvas.style.cursor = this.cursors ? this.cursors[control && !control.backdrop ? 'over' : 'rest'] : usual; }
  /** The control a resting mouse has lit, if it is still all but under the pointer: the view may have drifted since, but that is the one that was aimed at. */
  #meant(e, at) {
    const h = this.hover;
    if (e.pointerType !== 'mouse' || !h?.control || h.control.backdrop || Math.hypot(at.x - h.x, at.y - h.y) > 2) return null;
    return this.pickFrom([h.control], at.x, at.y, 10);
  }
  moved(e) {
    const at = this.#at(e), control = this.held.get(e.pointerId);
    if (!at) return;
    if (control && at === this.pointer) control.drag?.({ ...control.at, x: at.x, y: at.y });
    else if (control) {
      for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) control.drag?.({ ...control.at, x: m.clientX, y: m.clientY });
    } else if (e.pointerType === 'mouse') {
      this.rest(at);
    }
  }
  /** A mouse has come to a place on the page. */
  rest({ x, y }) { this.hover = { x, y, control: this.pick(x, y) }; this.point(this.hover.control); }
  up(e) {
    const control = this.held.get(e.pointerId);
    if (!control) return;
    this.held.delete(e.pointerId);
    control.release?.();
    if (e.pointerType !== 'mouse') control.pointed = false;
    this.#cursor(control, control.cursor);
  }
  /** Takes every hand off, as if it had never pressed. */
  letGo() {
    for (const [id, control] of this.held) {
      control.cancel();
      control.pointed = false;
      if (this.canvas.hasPointerCapture?.(id)) this.canvas.releasePointerCapture(id);
    }
    this.held.clear();
    this.hover = null;
    this.point(null);
  }
  /** Whether a mouse is resting on something that can be worked. */
  get resting() { return !!this.hover?.control && !this.hover.control.backdrop; }
  point(control) {
    for (const c of this.controls) if (![...this.held.values()].includes(c)) c.pointed = c === control;
    if (!this.held.size) this.#cursor(control, control ? control.cursor : 'default');
  }
  wheel(e) {
    const at = this.mouseGone ? this.pointer : { x: e.clientX, y: e.clientY };
    if (!at) return;
    const control = this.pick(at.x, at.y), steps = -Math.max(-3, Math.min(3, e.deltaY / 100));
    if (!control?.wheel && !(this.pointer && this.onWheel)) return;
    e.preventDefault();
    if (control?.wheel) control.wheel(steps, e.shiftKey); else this.onWheel(steps);
  }

  /** Moves every control. True while any is in motion. */
  update(dt) {
    let moving = false;
    this.pointer?.is(this.held.size > 0 || this.resting, this.held.size > 0);
    for (const c of this.controls) {
      if (c.update(dt)) moving = true;
      if (c.role === 'slider') c.element.setAttribute('aria-valuetext', c.describe());
      else if (c.role === 'switch') c.element.setAttribute('aria-checked', String(!!c.state));
      else if (c.describe()) c.element.setAttribute('aria-description', c.describe());
    }
    return moving;
  }

  dispose() {
    for (const off of this.listeners) off();
    for (const c of this.controls) c.element.remove();
    this.controls = [];
    this.held.clear();
    this.canvas.style.cursor = 'default';
  }
}
