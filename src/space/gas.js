// What a star's gas does to a ship that is down in it, as seen from her seat: the fuel she is drawing in, and the
// fire that stands on her bow. Both are fixed to the ship and not to the sky, and both are painted: no ship has
// been there. They show only what `flight.view` says: `flow`, `depth`, `speed` and `course`.
//
//   Streams  ribbons of gas gathered out of the way she is going and drawn down into the scoop under her nose.
//            More of them, thicker and quicker, the more is coming in; none while the scoop is shut. They turn
//            from the star's colour to the amber of the fuel glass as they come.
//            Beside a world it is that world's air, in that world's colours.
//   Sheath   the gas she is ramming, glowing: tongues of it stream back from under the nose and up the glass,
//            higher the deeper and faster she goes. At the depth that kills they are most of the window.
import * as THREE from 'three';

const STREAMS = 14, SEGMENTS = 24;
/** Where the scoop is, in the cabin's own frame: under the nose, below the foot of the glass. */
export const MOUTH = [0, -5.0, -12.4];
/** The point of the bow, as a direction from the seat. The sheath is widest there. */
export const BOW = new THREE.Vector3(0, -0.5, -1).normalize();

/** How high the fire stands, 0 to 1 and a little over: nothing in thin gas, and all of the glass where it kills. */
export const fireAt = (depth, speed) => Math.min(1.25, Math.max(0, depth - 0.12) / 0.88) ** 1.7 * (0.45 + 0.55 * Math.min(1, speed));

const STREAM_VERTEX = /* glsl */ `
attribute float along, side;
attribute vec4 lot;
uniform mat3 uShip;
uniform vec3 uWind, uMouth;
uniform float uFlow, uTime;
varying vec2 vAt;
varying vec3 vLot;
varying float vShow;
vec3 curve(float u) {
  // A whirlpool with the scoop at the bottom of it: wide where it reaches out along the way she is going,
  // winding in as it comes, and turning all the while.
  vec3 axis = normalize(uWind + vec3(0., .42, 0.)), a = normalize(cross(axis, vec3(.31, .2, .9))), b = cross(axis, a);
  float s = 1. - u, far = pow(s, 1.25);
  float turn = lot.x * 6.2832 + far * (.9 + .9 * lot.y) - uTime * (.12 + .3 * uFlow);
  float out_ = .25 + (6. + 5. * lot.w) * pow(s, .7); // an eye stays open in the middle of it, where the nose is
  return uMouth + axis * (2. + 26. * lot.y + 6.) * far + (a * cos(turn) + b * sin(turn)) * out_;
}
void main() {
  vec3 here = curve(along), tangent = curve(min(1., along + .03)) - curve(max(0., along - .03));
  vec3 across = normalize(cross(tangent, here));
  // A wisp where it is gathered from, full as it comes in over the nose, drawn thin again at the mouth.
  float wide = (.1 + .2 * lot.w) * (.72 + .6 * uFlow) * smoothstep(0., .5, along) * (1. - .6 * smoothstep(.8, 1., along));
  here += across * side * wide;
  vAt = vec2(side, along);
  vLot = lot.xyz;
  // The first few come with the first of the gas, and the rest as it thickens.
  vShow = smoothstep(lot.z * .62 - .14, lot.z * .62 - .08, uFlow - .012); // three with the first of it, all of them by two thirds
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (uShip * here), 1.);
  gl_Position.z = gl_Position.w * .985; // in front of the fire
  if (vShow <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`;

const STREAM_FRAGMENT = /* glsl */ `
uniform vec3 uHot, uFuel, uInk;
uniform float uFlow, uTime;
varying vec2 vAt;
varying vec3 vLot;
varying float vShow;
void main() {
  // Gouts of it run down each ribbon, quicker the more she is taking; between them it is a thread.
  float run = fract(vAt.y * (1.2 + 1.6 * vLot.x) - uTime * (.35 + 1.5 * uFlow) * (.7 + .6 * vLot.y) + vLot.z * 7.);
  float gout = smoothstep(0., .3, run) * (1. - smoothstep(.62, .7, run));
  float fat = mix(.22, 1., gout), edge = abs(vAt.x) / fat, w = fwidth(vAt.x) / fat;
  float body = 1. - smoothstep(1. - w, 1., edge);
  float ink = smoothstep(.6 - w, .6 + w, edge);
  float core = 1. - smoothstep(.28 - w, .28 + w, edge);
  vec3 colour = mix(uHot, uFuel, smoothstep(.25, .7, vAt.y));
  colour = mix(colour, vec3(1., .95, .8), core * .55 * gout);
  colour = mix(colour, uInk, ink * .9);
  float a = body * vShow * smoothstep(0., .12, vAt.y) * mix(.55, 1., gout);
  if (a < .02) discard;
  gl_FragColor = vec4(colour, a);
}`;

// The fire is solid, and is painted before the star and the sky: whatever of them it covers is then never worked out
// at all. That pays for it, down where the star fills the glass and is the costliest thing in the picture.
const SHEATH_VERTEX = /* glsl */ `
varying vec3 vRay;
void main() {
  vRay = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vRay, 1.);
  gl_Position.z = gl_Position.w * .99;
}`;

const SHEATH_FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform mat3 uShipBack;
uniform vec3 uBow, uHot, uBody, uLimb, uInk;
uniform float uLevel, uTime, uPixel, uAir;
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
}
void main() {
  vec3 d = uShipBack * normalize(vRay);
  float c = dot(d, uBow);
  // Nothing of it is ever seen far from the bow, so most of the sky costs one comparison.
  float reach = radians(10. + 34. * uLevel);
  if (c < cos(min(3.1, reach * 1.45))) discard;
  float off = acos(clamp(c, -1., 1.));
  vec3 flat_ = d - uBow * c;
  float round_ = atan(flat_.x, flat_.y);
  // Tongues: long, standing round the bow and streaming back from it all the time, with smaller ones licking between.
  float tongue = noise2(vec2(round_ * 13. + sin(uTime * .6) * .7, off * 1.8 - uTime * 2.2));
  float stand = .36 + .95 * tongue * tongue;
  if (off > reach * (stand + .2)) discard;
  float lick = noise2(vec2(round_ * 37. - uTime * .9, off * 6. - uTime * 6.));
  float h = off / (reach * (stand + .2 * lick));
  if (h > 1.) discard;
  float w = uPixel / reach * 2.5 + .012;
  // Flat bands, hottest against the hull, each with its edge inked.
  vec3 colour = mix(mix(mix(uHot, vec3(1.), .6), uBody, uAir), mix(uBody, uLimb, uAir * .6), smoothstep(.4 - w, .4 + w, h));
  colour = mix(colour, mix(uLimb, uInk, uAir * .35), smoothstep(.7 - w, .7 + w, h));
  float line = max(max(1. - abs(h - .4) / (w * 1.6), 1. - abs(h - .7) / (w * 1.6)), 1. - (1. - h) / (w * 2.2));
  colour = mix(colour, uInk, clamp(line, 0., 1.) * .75);
  gl_FragColor = vec4(colour, 1.);
}`;

function strip() {
  const along = [], side = [], index = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    along.push(i / SEGMENTS, i / SEGMENTS);
    side.push(-1, 1);
    if (i < SEGMENTS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  return { along, side, index };
}

export class Gas {
  constructor(scene) {
    const g = (this.geometry = new THREE.InstancedBufferGeometry()), s = strip(), lot = new Float32Array(STREAMS * 4);
    // The same every time: which ribbon is where makes no difference to anything.
    let state = 2468;
    const roll = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < STREAMS; i++) lot.set([roll(), roll(), i / STREAMS, roll()], i * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(s.along.length * 3), 3));
    g.setAttribute('along', new THREE.Float32BufferAttribute(s.along, 1));
    g.setAttribute('side', new THREE.Float32BufferAttribute(s.side, 1));
    g.setAttribute('lot', new THREE.InstancedBufferAttribute(lot, 4));
    g.setIndex(s.index);
    g.instanceCount = STREAMS;
    const v3 = (...v) => ({ value: new THREE.Vector3(...v) }), m3 = () => ({ value: new THREE.Matrix3() });
    this.streams = { uShip: m3(), uWind: v3(0, 0, -1), uMouth: v3(...MOUTH), uFlow: { value: 0 }, uTime: { value: 0 }, uHot: v3(), uFuel: v3(1, 0.71, 0.27), uInk: v3() };
    this.ribbons = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.streams, vertexShader: STREAM_VERTEX, fragmentShader: STREAM_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.sheath = { uShipBack: m3(), uBow: { value: BOW }, uHot: v3(), uBody: v3(), uLimb: v3(), uInk: v3(), uLevel: { value: 0 }, uTime: { value: 0 }, uPixel: { value: 0.001 }, uAir: { value: 0 } };
    this.fire = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.ShaderMaterial({ uniforms: this.sheath, vertexShader: SHEATH_VERTEX, fragmentShader: SHEATH_FRAGMENT, side: THREE.BackSide }));
    for (const [m, order] of [[this.ribbons, 24], [this.fire, -10]]) { m.frustumCulled = false; m.visible = false; m.renderOrder = order; scene.add(m); }
    this.turn = new THREE.Matrix4();
    this.wind = new THREE.Vector3(0, 0, -1);
    this.level = this.flow = 0;
  }

  /**
   * @param heading  the cabin's, as a quaternion in the sky's frame
   * @param course   the way she is going in the sky's frame, a unit vector or null
   * @param flow     0..1, the gas going into the scoop
   * @param fire     0 to a little over 1, from `fireAt`
   * @param look     the paints of the star, or of the world whose air it is
   * @param air      true beside a world: air torn past, in its own colours, with no white heat in it
   */
  show({ heading, course, flow, fire, look, air = false, time, pixel, dt }) {
    const s = this.streams, f = this.sheath;
    this.turn.makeRotationFromQuaternion(heading);
    s.uShip.value.setFromMatrix4(this.turn);
    f.uShipBack.value.copy(s.uShip.value).transpose();
    if (course) this.wind.copy(course).applyMatrix3(f.uShipBack.value);
    // Gas comes from the way she is going, but never from behind her head: there is no glass there.
    if (!Number.isFinite(this.wind.lengthSq()) || this.wind.lengthSq() < 1e-6) this.wind.set(0, 0, -1); // a frame with no course in it must not be remembered
    this.wind.z = Math.min(this.wind.z, -0.35); this.wind.normalize();
    s.uWind.value.lerp(this.wind, 1 - Math.exp(-dt / 0.4)).normalize();
    if (!Number.isFinite(s.uWind.value.lengthSq()) || s.uWind.value.lengthSq() < 0.5) s.uWind.value.copy(this.wind);
    // The scoop takes a moment to draw, and what is in the pipe keeps coming for a moment after.
    this.flow += (flow - this.flow) * (1 - Math.exp(-dt / (flow > this.flow ? 0.25 : 0.5)));
    this.level += (fire - this.level) * (1 - Math.exp(-dt / 0.2));
    s.uFlow.value = this.flow; s.uTime.value = f.uTime.value = time;
    f.uLevel.value = this.level; f.uPixel.value = pixel;
    f.uAir.value = air ? 1 : 0;
    s.uHot.value.set(...look.hot).lerp(f.uLimb.value.set(...(look.glow ?? look.limb)), 0.5);
    s.uInk.value.set(...look.deep).multiplyScalar(0.45);
    f.uHot.value.set(...look.hot); f.uBody.value.set(...look.body); f.uLimb.value.set(...look.limb);
    f.uInk.value.set(...look.deep).multiplyScalar(0.6);
    this.ribbons.visible = this.flow > 0.004;
    this.fire.visible = this.level > 0.004;
  }

  /** Takes both out of the picture, for an eye that is not the pilot's. Returns what puts them back. */
  hide() {
    const was = [this.ribbons.visible, this.fire.visible];
    this.ribbons.visible = this.fire.visible = false;
    return () => { [this.ribbons.visible, this.fire.visible] = was; };
  }

  dispose() {
    this.geometry.dispose();
    this.fire.geometry.dispose();
    for (const m of [this.ribbons, this.fire]) { m.material.dispose(); m.removeFromParent(); }
  }
}
