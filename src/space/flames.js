// Prominences: loops and tongues of fire standing on a star, as real ribbons in space, so they
// tower over a skimming ship and slide past each other as it moves. Illustration, not data.
import * as THREE from 'three';
import { NOISE } from '../look/noise.glsl.js';

const SEGMENTS = 22, MOST = 420;

const VERTEX = /* glsl */ `
attribute float along, side;
attribute vec3 footA, footB;
attribute vec4 shape; // height, width, kind (0 loop, 1 tongue), its own number
uniform vec3 uCentre;
uniform mat3 uOwn;
uniform float uTime, uFlare;
uniform vec3 uFlareAt;
varying vec3 vRel;
varying vec2 vAt;
varying vec2 vWhich;
varying float vShow;

vec3 curve(float u) {
  float n = shape.w * 40.;
  if (shape.z < .5) {
    vec3 a = uOwn * footA, b = uOwn * footB;
    vec3 base = normalize(mix(a, b, u));
    float lift = pow(max(sin(3.14159 * u), 0.), .7);
    vec3 aside = normalize(cross(b - a, base));
    float breathe = 1. + .1 * sin(uTime * .31 + n) + .5 * uFlare * smoothstep(.85, 1., dot(base, uFlareAt));
    return base * (1. + shape.x * lift * breathe) + aside * (sin(uTime * .23 + n * 1.7 + u * 2.5) * .22 * shape.x * lift);
  }
  vec3 a = uOwn * footA, lean = uOwn * footB;
  float flick = 1. + .25 * sin(uTime * 1.3 + n) + .15 * sin(uTime * 2.9 + n * 2.3);
  // A flame: it leans, and its tip wavers.
  float waver = sin(u * 5. - uTime * 2.6 + n) * .35 * u * u;
  return normalize(a + lean * (u * u * (1. + .5 * sin(uTime * .8 + n * 3.1)) + waver)) * (1. + shape.x * u * flick);
}

void main() {
  vec3 here = curve(along), tangent = curve(along + .02) - curve(along - .02);
  vec3 rel = uCentre + here;
  vec3 across = normalize(cross(tangent, rel));
  float wide = shape.z < .5 ? shape.y * (.5 + .5 * pow(max(sin(3.14159 * along), 0.), .5)) : shape.y * 2.4 * pow(along + .02, .45) * pow(1. - along, 1.3);
  rel += across * side * wide;
  vRel = rel;
  vAt = vec2(side, along);
  vWhich = vec2(shape.z, shape.w);
  // Tongues seen from straight above are only clutter on the star's face.
  vec3 foot = normalize(uOwn * footA);
  vShow = shape.z < .5 ? 1. : 1. - smoothstep(.55, .8, abs(dot(foot, normalize(uCentre + foot))));
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * rel, 1.);
  gl_Position.z = gl_Position.w * .997;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uCentre, uHot, uBody, uInk;
uniform float uTime, uShow, uInkStrength;
varying vec3 vRel;
varying vec2 vAt;
varying vec2 vWhich;
varying float vShow;
${NOISE}
void main() {
  // Hidden behind the star?
  float far = length(vRel);
  vec3 d = vRel / far;
  float tc = dot(uCentre, d), b = length(d * tc - uCentre);
  if (b < 1. && tc > 0. && tc - sqrt(1. - b * b) < far - .002) discard;
  float n = vWhich.y * 40.;
  float flow = vAt.y * (vWhich.x < .5 ? 9. : 3.) - uTime * (vWhich.x < .5 ? .5 : 1.4);
  float ragged = noise3(vec3(flow, vAt.x * 1.5 + n, n)) - .5;
  float e = abs(vAt.x) + ragged * .5;
  float w = fwidth(vAt.x);
  float body = 1. - smoothstep(1. - w, 1., e);
  float ink = smoothstep(1. - min(.42, w * 2.6) - w, 1. - min(.42, w * 2.6), e);
  float core = 1. - smoothstep(.38 - w, .38, e + .25 * step(.55, fract(flow * .35 + ragged)));
  vec3 colour = mix(mix(uBody, uHot, core), uInk, ink * uInkStrength);
  float a = body * vShow * uShow * smoothstep(.01, .05, far);
  if (a < .01) discard;
  gl_FragColor = vec4(colour, a);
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

export class Flames {
  constructor(scene) {
    const g = (this.geometry = new THREE.InstancedBufferGeometry()), s = strip();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(s.along.length * 3), 3));
    g.setAttribute('along', new THREE.Float32BufferAttribute(s.along, 1));
    g.setAttribute('side', new THREE.Float32BufferAttribute(s.side, 1));
    g.setIndex(s.index);
    this.footA = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    this.footB = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    g.setAttribute('footA', this.footA);
    g.setAttribute('footB', this.footB);
    g.setAttribute('shape', this.shape);
    g.instanceCount = 0;
    const v3 = () => ({ value: new THREE.Vector3() });
    this.uniforms = { uCentre: v3(), uHot: v3(), uBody: v3(), uInk: v3(), uFlareAt: v3(), uOwn: { value: new THREE.Matrix3() }, uTime: { value: 0 }, uShow: { value: 1 }, uFlare: { value: 0 }, uInkStrength: { value: 0.85 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Grows this star's flames. `roll(n)` gives the n-th number of its own repeatable chance. */
  grow(look, roll) {
    let n = 0, k = 0;
    const next = () => roll(k++);
    const anywhere = () => { const y = next() * 2 - 1, a = next() * 6.2832, f = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.cos(a) * f, y, Math.sin(a) * f); };
    const aside = (v) => new THREE.Vector3(next() - 0.5, next() - 0.5, next() - 0.5).cross(v).normalize();
    const put = (a, b, height, width, kind) => {
      if (n >= MOST) return;
      a.toArray(this.footA.array, n * 3);
      b.toArray(this.footB.array, n * 3);
      this.shape.array.set([height, width, kind, next()], n++ * 4);
    };
    for (let i = 0; i < look.loops; i++) {
      // Most are low; one in a few stands tall.
      const a = anywhere(), height = look.loopHeight * (0.3 + 1.2 * next() ** 3), span = height * (1.1 + 1.5 * next());
      const b = a.clone().applyAxisAngle(aside(a), span), wide = 0.004 + height * 0.035;
      put(a, b, height, wide, 0);
      // An arcade: thinner arches inside the first.
      put(a.clone().lerp(b, 0.14).normalize(), b.clone().lerp(a, 0.14).normalize(), height * 0.72, wide * 0.7, 0);
      if (next() > 0.4) put(a.clone().lerp(b, 0.3).normalize(), b.clone().lerp(a, 0.3).normalize(), height * 0.42, wide * 0.5, 0);
    }
    for (let i = 0; i < look.fringe; i++) {
      const a = anywhere(), height = look.fringeHeight * (0.4 + 1.8 * next() ** 2);
      put(a, aside(a).multiplyScalar(height * look.fringeLean * (0.2 + next())), height, 0.003 + height * 0.14, 1);
    }
    this.geometry.instanceCount = n;
    for (const attribute of [this.footA, this.footB, this.shape]) attribute.needsUpdate = true;
    const u = this.uniforms;
    u.uHot.value.set(...look.hot);
    u.uBody.value.set(...look.body);
    u.uInkStrength.value = look.flameInk;
    this.count = n;
  }

  dispose() {
    this.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
