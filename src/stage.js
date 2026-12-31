// The seat: one renderer, one loop and the pilot's head. Cockpits are put in and taken out of it.
import * as THREE from 'three';
import { Inker } from './look/ink.js';
import { Hands } from './controls/hands.js';
import { Pointer } from './controls/pointer.js';
import { Spring } from './controls/motion.js';
import { Sound } from './sound.js';
import { tuning } from './tuning.js';

THREE.ColorManagement.enabled = false;
const MOST_PIXELS = 3.2e6; // a frame's budget, before keepUp() has seen how fast the machine is

export class Stage {
  /** @param {HTMLElement} holder gets the canvas; @param {object} stars from catalogue.js */
  constructor(holder, stars) {
    this.holder = holder;
    this.stars = stars;
    this.canvas = document.createElement('canvas');
    this.canvas.style.touchAction = 'none';
    this.shelf = document.createElement('div');
    this.shelf.className = 'hands';
    this.shelf.setAttribute('role', 'group');
    this.shelf.setAttribute('aria-label', 'Cabin controls');
    holder.append(this.canvas, this.shelf);
    this.brass = new Pointer(holder, this.canvas); // shown while the hand is free
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    this.inker = new Inker(r);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 60);
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.pointer = { x: 0, y: 0 };
    this.head = { x: new Spring(0, { speed: 5, ratio: 0.9 }), y: new Spring(0, { speed: 5, ratio: 0.9 }) };
    this.near = new Spring(0, { speed: 7, ratio: 0.95 });
    this.fingers = new Set(); // every finger or mouse button that is down, on anything
    this.rested = 0; // seconds since the mouse moved
    this.still = 0; // 1 while the head holds still for a hand that is aiming or pressing
    this.pressed = false; // it was pressing: catch up slowly
    this.gripped = this.freed = false; // see `held` and `free`
    this.paused = this.stale = false; // `stale`: the picture needs drawing again though nothing in it has moved
    Object.assign(this, { time: 0, quality: 1, slow: 0, settle: 0 });
    this.off = [];
    const on = (t, type, fn, how) => { t.addEventListener(type, fn, how); this.off.push(() => t.removeEventListener(type, fn, how)); };
    on(window, 'pointerdown', (e) => this.fingers.add(e.pointerId), true);
    for (const end of ['pointerup', 'pointercancel']) on(window, end, (e) => this.fingers.delete(e.pointerId), true);
    on(window, 'blur', () => this.fingers.clear());
    on(window, 'pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (e.isTrusted && !e.buttons) this.fingers.delete(e.pointerId); // let go outside the window
      if (this.flies) return;
      this.rested = 0;
      const { x, y } = this.freed ? this.brass : { x: e.clientX, y: e.clientY };
      this.pointer = { x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 };
    });
    on(window, 'keydown', (e) => { if (e.key === 'Escape') this.lean(null); });
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(holder);
    this.resize();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  /** Sits down in a cockpit, leaving the current one first. `make(stage)` returns it. */
  enter(make) {
    this.leave();
    this.hands = new Hands(this.canvas, this.camera, this.shelf);
    this.hands.onEmpty = () => this.lean(null);
    this.free(false);
    this.hands.mouseGone = this.held;
    this.sound = new Sound();
    if (this.paused) this.sound.hold('paused', true);
    this.stale = true;
    Object.assign(this, { time: 0, quality: 1, slow: 0, settle: 0 });
    this.inker.skyScale = 1;
    this.cockpit = make(this);
    this.finest = this.cockpit.skyScale ?? 1; // how finely this cockpit wants its outside painted
    this.inker.skyScale = this.finest;
    this.near.set(0);
    this.resize();
    this.renderer.shadowMap.needsUpdate = true;
    return this.cockpit;
  }

  leave() {
    if (!this.cockpit) return;
    this.lean(null);
    this.hands.dispose();
    this.sound.dispose();
    this.cockpit.dispose();
    this.cockpit = null;
    this.renderer.renderLists.dispose();
  }

  /** Leans in to read something, or sits back with null. */
  lean(page) {
    this.leaningOn = page;
    if (page) this.lastPage = page;
    this.near.target = page ? 1 : 0;
  }

  /** Whether the game holds the mouse. It begins by flying her: then it points at nothing, and the head rests in the middle. */
  get held() { return this.gripped; }
  set held(on) {
    this.free(false);
    this.gripped = on;
    if (on) { this.hands?.letGo(); this.pointer = { x: 0, y: 0 }; }
    if (this.hands) this.hands.mouseGone = on;
  }
  /** Whether what the mouse does goes to the ship. */
  get flies() { return this.gripped && !this.freed; }
  /** Takes the hand of a held mouse off the controls and gives it a pointer, which comes up `at` a place on the page; or puts it back. */
  free(on, at = null) {
    if (on === this.freed || (on && !this.gripped)) return;
    this.freed = on;
    this.hands?.letGo();
    if (on) this.brass.show(at); else { this.brass.hide(); this.pointer = { x: 0, y: 0 }; this.lean(null); }
    if (!this.hands) return;
    this.hands.pointer = on ? this.brass : null;
    if (on) this.hands.rest(this.brass);
  }

  /** Pauses everything, or goes on from exactly there. Every hand is taken off first, so nothing held comes back pressed. */
  pause(on) {
    if (on === this.paused) return;
    this.paused = on;
    this.hands?.letGo();
    this.sound?.hold('paused', on);
    this.cockpit?.paused?.(on);
    this.still = 1; this.pressed = true; // the mouse has been elsewhere meanwhile: the head goes after it gently
  }

  resize() {
    this.stale = true;
    const w = this.holder.clientWidth || 1, h = this.holder.clientHeight || 1;
    // Fine ink lines want a little more than one sample per pixel.
    const wanted = Math.max(1.5, Math.min(devicePixelRatio, h < 500 ? 2.5 : 2));
    const ratio = Math.min(wanted, Math.sqrt((this.cockpit?.mostPixels ?? MOST_PIXELS) / (w * h))) * this.quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.inker.setSize(this.canvas.width, this.canvas.height);
    this.aspect = w / h;
    this.short = h < 500;
  }

  placeCamera(dt) {
    const c = this.camera, view = this.cockpit.view(this);
    // Narrow windows see the whole width of the console rather than cropping its ends.
    const half = Math.tan((view.fov * Math.PI) / 360), needed = view.width / view.reach / 2 / this.aspect;
    c.fov = (Math.atan(Math.max(half, needed)) * 360) / Math.PI;
    c.aspect = this.aspect;
    c.updateProjectionMatrix();
    const sway = tuning.headMovement * (this.calm.matches ? 0.3 : 1);
    this.head.x.target = this.pointer.x * 0.42 * sway;
    this.head.y.target = this.pointer.y * 0.24 * sway;
    // While a hand is pressing, the head keeps still, or what it presses would slide away from under it. It
    // stops for a mouse that has come to rest on something, too, and catches up gently afterwards.
    if (this.fingers.size) { this.still = 1; this.pressed = true; }
    else { const wait = this.hands.resting && this.rested > 0 ? 1 : 0; this.still += (wait - this.still) * (1 - Math.exp(-dt / (wait ? 0.02 : this.pressed ? 1.4 : 0.45))); if (this.still < 0.1) this.pressed = false; }
    this.rested += dt;
    const x = this.head.x.update(dt * (1 - this.still)), y = this.head.y.update(dt * (1 - this.still));
    // A cockpit may turn the head with `view.yaw`; the head's own movement turns with it.
    const yaw = view.yaw ?? 0, across = x + (view.at?.[0] ?? 0), along = view.at?.[2] ?? 0;
    c.position.set(across * Math.cos(yaw) + along * Math.sin(yaw), y + (view.at?.[1] ?? 0), along * Math.cos(yaw) - across * Math.sin(yaw));
    // The eyes stay mostly on the middle of the window as the head moves.
    c.rotation.set(view.pitch - y * 0.035, x * 0.035 + yaw, view.roll ?? 0, 'YXZ');
    if (this.calm.matches) this.near.set(this.near.target);
    const n = this.near.update(dt);
    if (n > 0.001 && this.lastPage) {
      const p = this.lastPage, o = p.body;
      o.updateWorldMatrix(true, false);
      const face = o.getWorldQuaternion(new THREE.Quaternion());
      const from = new THREE.Vector3(0, 0, p.distance * Math.max(1, 1.5 / this.aspect)).applyQuaternion(face).add(o.getWorldPosition(new THREE.Vector3()));
      const roll = new THREE.Quaternion().slerpQuaternions(c.quaternion, face, n * 0.9);
      c.position.lerp(from, n);
      c.quaternion.copy(roll);
    }
    c.updateMatrixWorld();
  }

  frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - (this.then ?? now)) / 1000));
    this.then = now;
    if (!this.cockpit || this.frozen || (this.paused && !this.stale)) return;
    this.step(dt);
    this.keepUp(dt);
  }

  /** One frame of the world. Tests freeze the loop and call this with a fixed dt. */
  step(dt, draw = true) {
    if (this.paused) dt = 0;
    this.stale = false;
    this.time += dt;
    this.placeCamera(dt);
    const moving = this.hands.update(dt);
    const { look, sky } = this.cockpit;
    sky.follow(this.camera, ...this.inker.skySize);
    if (this.cockpit.update(dt, this.time) || moving || this.time < 0.5) this.shadowsOld = true;
    // Shadows are redrawn every other frame at most. Nobody has ever seen a shadow be a sixtieth of a second late.
    this.evenFrame = !this.evenFrame;
    if (this.shadowsOld && (this.evenFrame || this.time < 0.5)) { this.renderer.shadowMap.needsUpdate = true; this.shadowsOld = false; }
    sky.follow(this.camera, ...this.inker.skySize);
    if (draw) this.inker.render(look, sky, this.camera);
  }

  /** Drops resolution a little if the machine cannot hold a smooth rate. */
  keepUp(dt) {
    if (document.hidden || dt >= 0.1 || this.time < 1.5) return;
    this.slow = this.slow ? this.slow * 0.95 + dt * 0.05 : dt;
    this.settle += dt;
    if (this.slow > 1 / 50 && this.settle > 1 && this.cockpit.skyScale && this.inker.skyScale > this.finest * 0.75) {
      this.inker.setSkyScale(this.inker.skyScale * 0.86); // the outside gives way first
      this.settle = this.slow = 0;
    } else if (this.slow > 1 / 50 && this.quality > 0.5 && this.settle > 1) {
      this.quality = Math.max(0.5, this.quality * Math.max(0.7, Math.min(0.9, Math.sqrt(1 / 58 / this.slow))));
      this.settle = this.slow = 0;
      this.resize();
    }
  }

  dispose() {
    this.leave();
    this.renderer.setAnimationLoop(null);
    this.watch.disconnect();
    for (const off of this.off) off();
    this.inker.dispose();
    this.renderer.dispose();
    this.holder.replaceChildren();
  }
}
