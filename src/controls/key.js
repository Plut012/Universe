import { Control } from './control.js';
import { Spring } from './motion.js';

/** A push key. `pose(p)` moves it: 0 up, 1 fully down. It fires near the bottom. `face` is lit while latched. */
export class Key extends Control {
  constructor({ pose, onPress, stay = 0, allow = () => true, face = null, ...rest }) {
    super(rest);
    Object.assign(this, { pose, onPress, stay, allow, face });
    this.light = 0;
    this.latched = false;
    this.down = false;
    this.fired = false;
    this.spring = new Spring(0, { speed: 38, ratio: 0.55 });
    this.pose(0);
  }
  grab() { this.down = true; this.fired = false; }
  drag() {}
  release() { this.down = false; }
  press() { this.grab(); this.tap = 0.09; }
  move(dt) {
    if (this.face) { // a bank's keys are lit from behind when chosen
      this.light += ((this.latched ? 1 : 0) - this.light) * Math.min(1, dt * 9);
      this.face.uniforms.uColour.value.setScalar(0.78 + 0.22 * this.light);
      this.face.uniforms.uGlow.value = this.light * 0.6;
    }
    if (this.tap > 0 && (this.tap -= dt) <= 0) this.down = false;
    this.spring.target = this.down ? 1 : this.latched ? this.stay : 0;
    this.spring.update(dt);
    if (this.down && !this.fired && this.spring.value > 0.8) {
      this.fired = true;
      if (this.allow()) this.onPress?.();
    }
    const still = this.spring.settled;
    if (still) this.spring.set(this.spring.target);
    this.pose(this.spring.value);
    return !still;
  }
}

/** Keys where pressing one pops the others up, like the wavebands on an old radio. */
export class KeyBank {
  constructor(keys, start, onChoose) {
    this.keys = keys;
    keys.forEach((k, i) => {
      k.onPress = () => { if (this.chosen !== i) { this.choose(i); onChoose(i); } };
      k.describe = () => (this.chosen === i ? 'selected' : '');
    });
    this.choose(start);
  }
  choose(i) {
    this.chosen = i;
    this.keys.forEach((k, j) => (k.latched = i === j));
  }
}

/** Something to read. Choosing it leans the head in; choosing it again sits back. */
export class Page extends Control {
  constructor({ stage, distance = 3.6, describe, ...rest }) {
    super({ cursor: 'zoom-in', ...rest });
    Object.assign(this, { stage, distance, describe: describe ?? (() => '') });
  }
  grab() {}
  drag() {}
  release() { this.press(); }
  cancel() {}
  press() { this.stage.lean(this.stage.leaningOn === this ? null : this); }
}
