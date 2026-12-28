// The physics under every control. Small fixed steps, so feel does not depend on frame rate.
const STEP = 1 / 240;

/** A value on a damped spring. `ratio` under 1 overshoots. */
export class Spring {
  constructor(value = 0, { speed = 14, ratio = 0.6 } = {}) {
    Object.assign(this, { value, target: value, velocity: 0, speed, ratio });
  }
  update(dt) {
    for (let left = Math.min(dt, 0.1); left > 0; left -= STEP) {
      const h = Math.min(STEP, left), w = this.speed;
      this.velocity += (w * w * (this.target - this.value) - 2 * this.ratio * w * this.velocity) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
  set(value) { this.value = this.target = value; this.velocity = 0; }
  get settled() { return Math.abs(this.velocity) < 1e-3 && Math.abs(this.target - this.value) < 1e-4; }
}

/**
 * Something heavy on a shaft. While held, a stiff spring joins it to the hand; let go, it runs on
 * and slows. `pull(angle)` returns the torque of any detents, in radians of hand travel.
 */
export class Rotor {
  constructor({ angle = 0, min = -Infinity, max = Infinity, weight = 1, run = 0.5, pull = null }) {
    Object.assign(this, { angle, min, max, weight, run, pull, velocity: 0, held: false, hand: angle, drive: 0, bumped: 0 });
  }
  update(dt) {
    this.bumped = 0;
    for (let left = Math.min(dt, 0.1); left > 0; left -= STEP) {
      const h = Math.min(STEP, left), grip = 30 / Math.sqrt(this.weight);
      let force = this.pull ? this.pull(this.angle) * 300 / this.weight : 0;
      if (this.held) force += grip * grip * (this.hand - this.angle) - 2 * 0.62 * grip * this.velocity;
      else if (this.drive) force += (this.drive - this.velocity) * 18 / this.weight;
      else {
        force -= this.velocity / (this.run * this.weight);
        const rub = 0.35 / this.weight; // dry friction, so it really stops
        if (Math.abs(this.velocity) < rub * h * 2 && Math.abs(force) < rub) { this.velocity = 0; continue; }
        force -= Math.sign(this.velocity) * rub;
      }
      this.velocity += force * h;
      this.angle += this.velocity * h;
      if (this.angle < this.min || this.angle > this.max) {
        this.angle = Math.min(this.max, Math.max(this.min, this.angle));
        if (Math.abs(this.velocity) > 0.8) this.bumped = Math.abs(this.velocity);
        this.velocity *= -0.22;
      }
    }
    return this.angle;
  }
  jump(angle) { this.angle = this.hand = angle; this.velocity = 0; }
}
