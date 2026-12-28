// What every control shares: a name, a body that can be picked, and a way to be lit when touched.
//
// Subclasses answer some of: grab(ray), drag(ray), release(), wheel(steps), key(name, fine, down), press().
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
    this.pointed = this.focused = false;
    this.paints = [];
    body.traverse((o) => o.material?.uniforms?.uHot && this.paints.push(o.material));
  }
  /** Text for the value, e.g. "862 light-years". */
  describe() { return ''; }
  /** Moves the parts. Return true while anything is still moving. */
  move() { return false; }
  update(dt) {
    const want = this.focused ? 1 : this.pointed ? 0.6 : 0;
    this.hot += (want - this.hot) * Math.min(1, dt * 14);
    for (const p of this.paints) p.uniforms.uHot.value = this.hot;
    return this.move(dt);
  }
}
