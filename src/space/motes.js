// Sparks of gas whipping past the windows while the ship is down in a star's atmosphere, and a little dust
// everywhere else. They hang still in space and the ship moves through them, so they show its true speed, and
// that the way she is going is not always the way she points. The dust is painted: real dust is far too thin to see.
import * as THREE from 'three';

const COUNT = 2000, TONE = new THREE.Vector3();

const VERTEX = /* glsl */ `
uniform vec3 uOffset, uTrail;
uniform vec2 uFrame;
uniform float uShow, uDust;
attribute float lot;
varying vec2 vAxis;
varying float vLength, vRadius, vReach, vAlpha, vLot;
void main() {
  vec3 rel = (fract(position + uOffset) - .5) * 2.;
  float far = length(rel);
  float unit = uFrame.y / 720.;
  vec4 a = projectionMatrix * vec4(mat3(viewMatrix) * rel, 1.);
  vec4 b = projectionMatrix * vec4(mat3(viewMatrix) * (rel + uTrail), 1.);
  vec2 smear = a.w > .02 && b.w > .02 ? (b.xy / b.w - a.xy / a.w) * uFrame * .5 : vec2(0.);
  float len = min(length(smear), 260. * unit);
  vAxis = len > .01 ? normalize(smear) : vec2(1., 0.);
  vLength = len;
  vRadius = clamp((.6 + lot * 1.5) / max(far, .12), .7, 5.) * unit;
  vReach = vRadius + len * .5 + 2.;
  // Fade in from the far edge of their box, and out before they hit the glass.
  vAlpha = max(min(1., uShow * 1.8) * step(lot, uShow * 1.4), uDust * step(lot, .4)) * (1. - smoothstep(.7, 1., far)) * smoothstep(.03, .12, far);
  vLot = lot;
  gl_Position = a;
  gl_Position.xy += vAxis * len * .5 / (uFrame * .5) * a.w;
  gl_Position.z = gl_Position.w * .996;
  gl_PointSize = vReach * 2.;
  if (vAlpha <= .01 || a.w < .02) gl_Position = vec4(2., 2., 2., 1.);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uPale, uTone;
varying vec2 vAxis;
varying float vLength, vRadius, vReach, vAlpha, vLot;
void main() {
  vec2 p = (gl_PointCoord - .5) * vec2(2., -2.) * vReach;
  float along = dot(p, vAxis), across = dot(p, vec2(-vAxis.y, vAxis.x));
  // A head and a tail that thins to nothing.
  float t = clamp((along + vLength * .5) / max(vLength, .001), 0., 1.);
  float wide = vRadius * mix(1., .15, t);
  float d = length(vec2(max(abs(along) - vLength * .5, 0.), across)) - wide + vRadius * .0;
  float body = 1. - smoothstep(-.6, .6, d);
  if (body * vAlpha < .02) discard;
  gl_FragColor = vec4(mix(uPale, uTone, step(.5, vLot) * .7 + t * .3), body * vAlpha);
}`;

export class Motes {
  constructor(scene) {
    const position = new Float32Array(COUNT * 3), lot = new Float32Array(COUNT);
    // The same every time: where a spark is makes no difference to anything.
    let state = 12345;
    const roll = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < COUNT; i++) { position.set([roll(), roll(), roll()], i * 3); lot[i] = roll(); }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('lot', new THREE.BufferAttribute(lot, 1));
    const v3 = () => ({ value: new THREE.Vector3() });
    this.uniforms = { uOffset: v3(), uTrail: v3(), uPale: v3(), uTone: v3(), uFrame: { value: new THREE.Vector2(1, 1) }, uShow: { value: 0 }, uDust: { value: 0 } };
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    this.points.visible = false;
    scene.add(this.points);
    this.last = null;
  }

  /**
   * @param at     where the ship is, in star radii from the star
   * @param gas    0..1, how thick the gas is here
   * @param grain  how far apart the sparks are, in radii
   * @param dust   0..1, how plainly a few of them show where there is no gas
   */
  move(at, gas, grain, dust, dt, look) {
    const u = this.uniforms;
    if (this.last && dt > 0) {
      const step = at.clone().sub(this.last);
      // A jump or a new star is not movement through the gas.
      if (step.length() < grain * 4) {
        u.uOffset.value.addScaledVector(step, -1 / (2 * grain));
        u.uOffset.value.set(u.uOffset.value.x % 1, u.uOffset.value.y % 1, u.uOffset.value.z % 1);
        const trail = step.multiplyScalar((1 / grain) * (0.055 / dt));
        u.uTrail.value.lerp(trail, 1 - Math.exp(-dt / 0.08));
      } else u.uTrail.value.set(0, 0, 0);
    }
    this.last = (this.last ?? new THREE.Vector3()).copy(at);
    u.uShow.value = gas;
    u.uDust.value = dust;
    u.uPale.value.set(...look.hot).lerp(TONE.set(...look.limb), look.veil);
    // Against a star too bright to look at, sparks are seen dark.
    u.uTone.value.set(...look.body).lerp(TONE.set(...look.deep), look.veil);
    this.points.visible = gas > 0.02 || dust > 0.02;
  }

  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.points.removeFromParent();
  }
}
