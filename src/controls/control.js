// What every control shares: a name, a body that can be picked, and a way to be lit when touched.
//
// `backdrop: true` marks something large behind the rest, taken only when a press lands on nothing else.
// Subclasses answer some of: grab(ray), drag(ray), release(), cancel(), wheel(steps), key(name, fine, down), press().
export class Control {
  /**
   * @param {object} o
   * @param {string} o.name           said by screen readers and used by tests
   * @param {THREE.Object3D} o.body   what gets picked and brightened
   * @param {THREE.Object3D} [o.hit]  a simpler, larger shape to pick instead
   * @param {'slider'|'button'|'switch'} [o.role]
   */
  constructor({ name, body, hit = null, role = 'button', cursor = 'pointer' }) {
    Object.assign(this, { name, body, hit: hit ?? body, role, cursor });
    this.hot = 0;
    this.hint = 0; // set above 0 to draw the eye here: it glows and fades, slowly
    this.beat = 0;
    this.pointed = this.focused = false;
    this.paints = [];
    body.traverse((o) => o.material?.uniforms?.uHot && this.paints.push(o.material));
  }
  /** Whether there is nothing of it to be worked just now, so that the keyboard passes it by. */
  get away() { return false; }
  /** Text for the value, e.g. "862 light-years". */
  describe() { return ''; }
  /** The hand is taken away without having meant anything by it, as when the game is paused. */
  cancel() { this.release?.(); }
  /** Moves the parts. Return true while anything is still moving. */
  move() { return false; }
  update(dt) {
    this.beat = this.hint ? this.beat + dt : 0;
    const want = Math.max(this.focused ? 1 : this.pointed ? 0.75 : 0, this.hint * 0.7 * (0.5 - 0.5 * Math.cos(this.beat * 4)));
    this.hot += (want - this.hot) * Math.min(1, dt * 14);
    for (const p of this.paints) p.uniforms.uHot.value = this.hot;
    return this.move(dt);
  }
}
