// The film itself: a real picture of the ground below for every frame the recorders take, developed as she goes.
// Each is taken from where the ship is, straight down, of whatever is truly painted outside: nothing here is drawn twice.
// They are kept until the next pass begins, and not in a saved game: a film from before the page was closed has its frames, blank.
import * as THREE from 'three';
import { FRAMES } from '../world/flight.js';

const ACROSS = 4, SIZE = 160, FIELD = 62;

export class Film {
  /** @param sky what is outside, if it can be drawn through another eye */
  constructor(renderer, sky) {
    Object.assign(this, { renderer, sky });
    this.target = new THREE.WebGLRenderTarget(ACROSS * SIZE, Math.ceil(FRAMES / ACROSS) * SIZE, { depthBuffer: false });
    this.target.scissorTest = true;
    this.eye = new THREE.PerspectiveCamera(FIELD, 1, 0.1, 100);
    this.m = new THREE.Matrix4();
    this.v = [0, 1, 2].map(() => new THREE.Vector3());
    this.forget();
  }
  /** Starts a new one. `of` is the world's id. */
  forget(of = null) { this.of = of; this.good = Array(FRAMES).fill(0); this.taken = Array(FRAMES).fill(0); this.count = 0; this.wait = 0; this.was = []; this.last = null; }
  /** Where frame `i` is in the texture: [left, bottom, width], in shares of it. The first is at the top left. */
  static place(i) { return [(i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / Math.ceil(FRAMES / ACROSS), 1 / ACROSS]; }

  /** Keeps up with the recorders. True when there is something new to see. */
  update(dt, flight) {
    const { pass } = flight, frames = pass?.frames ?? [];
    this.wait -= dt;
    if (!frames.length) return false;
    if (pass.id !== this.of || frames.length < this.count) this.forget(pass.id);
    const news = frames.length !== this.count || frames.some((f, i) => Math.abs(f.good - this.good[i]) > 0.02);
    this.count = frames.length;
    frames.forEach((f, i) => { this.good[i] = f.good; });
    // The frame being taken, again whenever it has got plainly better, but never more than a few times a second.
    const world = flight.beside;
    if (world && this.sky.renderThrough && this.wait <= 0 && pass.taking > 0) {
      const i = this.current(frames);
      if (frames[i].good > (this.taken[i] ? this.taken[i] + 0.1 : 0.02)) { this.take(i, flight); this.taken[i] = frames[i].good; this.wait = 0.2; return true; }
    }
    return news;
  }
  /** The frame that was last getting better. */
  current(frames) {
    let best = -1, most = 0;
    frames.forEach((f, i) => { const by = f.good - (this.was[i] ?? 0); if (by > most) { most = by; best = i; } });
    this.was = frames.map((f) => f.good);
    return best < 0 ? this.last ?? frames.length - 1 : (this.last = best);
  }
  take(i, flight) {
    const [x, y, w] = Film.place(i), { target, eye, m } = this, [down, ahead, up] = this.v, to = flight.toWorld(flight.beside).direction;
    down.set(...to); ahead.set(...flight.velocity);
    if (Math.abs(ahead.clone().normalize().dot(down)) > 0.99 || !ahead.lengthSq()) ahead.set(...flight.beside.facts.pole);
    eye.quaternion.setFromRotationMatrix(m.lookAt(up.set(0, 0, 0), down, ahead)); // the way she is going is up
    eye.updateMatrixWorld();
    const box = [Math.round(x * target.width), Math.round(y * target.height), SIZE, SIZE];
    target.viewport.set(...box); target.scissor.set(...box);
    this.sky.renderThrough(this.renderer, eye, target, { size: 0.5, dust: false });
  }
  dispose() { this.target.dispose(); }
}
