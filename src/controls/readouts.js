// Parts that show rather than take: needles, lamps and mechanical counters.
import * as THREE from 'three';
import { Spring } from './motion.js';
import { tuning } from '../tuning.js';

/** A needle that swings and settles. `body` turns about Z; value 0..1 runs from `from` to `to` (radians). */
export class Needle {
  constructor({ body, from, to, value = 0, speed = 9 }) {
    Object.assign(this, { body, from, to });
    this.spring = new Spring(value, { speed });
  }
  update(dt, value) {
    this.spring.target = Math.min(1.04, Math.max(-0.02, value));
    this.spring.ratio = tuning.needleDamping;
    const v = this.spring.update(dt);
    this.body.rotation.z = this.from + (this.to - this.from) * v;
    return v;
  }
}

/**
 * A lamp with a filament: quick to warm, slow to fade. Drives the paint's glow, a flat halo and
 * the light it throws on nearby parts.
 */
export class Lamp {
  constructor(look, { mesh, colour, reach = 2, strength = 1, halo = 0, warm = 0.12, fade = 0.4, dark = 0.0 }) {
    Object.assign(this, { mesh, strength, warm, fade, dark, level: 0, target: 0 });
    this.throw = reach ? look.lamp(mesh, colour, reach) : () => {};
    if (halo) {
      this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uColour: { value: new THREE.Color(colour) }, uLevel: { value: 0 } },
        vertexShader: `varying vec2 vAt; void main(){ vAt = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.);
          c.xy += position.xy * ${halo.toFixed(3)}; gl_Position = projectionMatrix * c; }`,
        fragmentShader: `varying vec2 vAt; uniform vec3 uColour; uniform float uLevel; void main(){ float r = length(vAt);
          float s = fract(sin(dot(floor(gl_FragCoord.xy / 2.), vec2(12.99, 78.23))) * 4375.5) - .5;
          float a = (1. - smoothstep(.5, .56, r + s * .1)) * .2 + (1. - smoothstep(.92, .98, r + s * .18)) * .13;
          gl_FragColor = vec4(uColour, a * uLevel); }`,
      }));
      look.halo.add(this.halo);
    }
  }
  update(dt, target = this.target) {
    this.target = target;
    const rate = target > this.level ? this.warm : this.fade;
    this.level += (target - this.level) * (1 - Math.exp(-dt / rate));
    this.mesh.material.uniforms.uGlow.value = this.dark + (1 - this.dark) * Math.min(1, this.level);
    this.throw(this.level * this.strength);
    if (this.halo) {
      this.mesh.getWorldPosition(this.halo.position);
      this.halo.material.uniforms.uLevel.value = this.level;
      this.halo.visible = this.level > 0.02;
    }
  }
}

/** Number drums, as in an odometer: each rolls over as the one to its right passes nine. */
export class Counter {
  /** @param {number} o.places how many drums; @param {number} o.scale what one step of the last drum is worth */
  constructor(look, { places, scale, radius, width, at, on, paint, dot = -1, gap = 0 }) {
    this.scale = scale;
    this.drums = [];
    const g = new THREE.CylinderGeometry(radius, radius, width * 0.94, 40, 1, true).rotateZ(Math.PI / 2);
    // Unwrap so digits stand upright facing the seat.
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / width + 0.5, uv.getX(i));
    let x = at[0] - ((places - 1) * width + gap) / 2;
    for (let i = 0; i < places; i++) {
      this.drums.push(look.mesh(i ? g.clone() : g, paint, { at: [x, at[1], at[2]], on, cast: false }));
      x += width + (i === dot ? gap : 0);
    }
  }
  show(value) {
    let v = Math.max(0, value) / this.scale;
    for (let i = this.drums.length - 1; i >= 0; i--) {
      this.drums[i].rotation.x = Counter.angleFor(v % 10);
      const digit = Math.floor(v), part = v - digit;
      // The next drum turns only while this one goes from nine to nought.
      const carry = digit % 10 === 9 ? part : 0;
      v = Math.floor(digit / 10) + carry;
    }
  }
}
Counter.angleFor = (digit) => (digit / 10) * Math.PI * 2;
