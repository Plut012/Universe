// A planet with rings, and its moons, painted along lines of sight as the stars are.
//
// TRUE     shape, lean, the edges of the rings and how thick each is, where the Sun stands, every shadow, which side of
//          the rings is lit, and how much light the moons give back.
// PAINTED  the colours of the bands and their wavering edges, and the fine ringlets: the true rings have thousands, but
//          our source lists only the great ones.
import * as THREE from 'three';
import { NOISE } from '../look/noise.glsl.js';
import { RAY_VERTEX } from './cells.js';

const MOONS = 8, ACROSS = 2048;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** What the cabin and the sparks need to know of its colours: the names of src/space/star-look.js. */
export const PAINTS = { Saturn: { hot: [1, 0.97, 0.88], body: [0.93, 0.8, 0.56], limb: [0.72, 0.5, 0.3], deep: [0.3, 0.2, 0.2], cast: [0.78, 0.6, 0.38], veil: 0 } };
export const ICE = { hot: [1, 1, 1], body: [0.86, 0.9, 0.96], limb: [0.6, 0.68, 0.8], deep: [0.3, 0.36, 0.5], veil: 0 };

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vRay;
uniform vec3 uCentre, uPole, uSun, uAcross;
uniform vec4 uMoon[${MOONS}];
uniform float uEquator, uPoles, uPixel, uInner, uOuter, uAlbedo[${MOONS}];
uniform sampler2D uRings;
${NOISE}
vec3 squash(vec3 v) { float a = dot(v, uPole); return (v - uPole * a) / uEquator + uPole * a / uPoles; }
/** Optical depth of the rings at r radii out. */
float ice(float r, float blur) { return r < uInner || r > uOuter ? 0. : textureLod(uRings, vec2((r - uInner) / (uOuter - uInner), .5), blur).r * 3.; }
float stipple() { return fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 4375.5) - .5; }

vec3 face(vec3 at, vec3 n, float grazing) {
  float up = dot(at, uPole) / uPoles;
  vec3 flat_ = normalize(at - uPole * dot(at, uPole) + 1e-5);
  float turn = atan(dot(flat_, cross(uPole, uAcross)), dot(flat_, uAcross));
  // Bands waver a little along their length, and finer from close to.
  vec3 q = vec3(cos(turn), sin(turn), 0.) * 2.4 + vec3(0., 0., up * 9.);
  float wave = fbm3(q) - .5, fine = fbm3(q * vec3(5., 5., 4.)) - .5;
  float lat = asin(clamp(up, -1., 1.)) * 57.3 + wave * 2.6 + fine * 1.2;
  vec3 pale = vec3(.985, .93, .76), cream = vec3(.94, .83, .6), sand = vec3(.87, .71, .46), rust = vec3(.75, .56, .36), slate = vec3(.62, .6, .5);
  float a = abs(lat);
  vec3 c = a < 7. ? pale : a < 11. ? cream : a < 19. ? sand : a < 24. ? rust : a < 31. ? cream : a < 38. ? sand : a < 47. ? cream : a < 53. ? rust : a < 62. ? sand : a < 74. ? slate : slate * .82;
  // Thin threads of cloud between them.
  float thread = abs(fract(lat * .21 + fine * .5) - .5);
  c = mix(c, c * .86, step(thread, .055 + .05 * wave));
  c = mix(c, pale, .55 * step(.27, fine + .1 * wave) * step(a, 60.));
  return c;
}

void main() {
  vec3 d = normalize(vRay), c = uCentre;
  float far = length(c), pixel = uPixel;
  vec3 dd = squash(d), cc = squash(c);
  float k = dot(dd, dd), mid = dot(dd, cc) / k;
  vec3 off = cc - dd * mid;
  float miss = length(off), wide = pixel * max(mid, .02) * sqrt(k);
  float cover = mid > 0. || dot(cc, cc) < 1. ? clamp((1. - miss) / wide + .5, 0., 1.) : 0.;
  float hit = mid - sqrt(max(0., 1. - miss * miss) / k);
  vec3 colour = vec3(0.);
  float alpha = 0.;

  if (cover > 0.) {
    vec3 at = d * hit - c;
    float a = dot(at, uPole);
    vec3 n = normalize((at - uPole * a) / (uEquator * uEquator) + uPole * a / (uPoles * uPoles));
    float light = dot(n, uSun), s = stipple();
    vec3 day = face(at, n, -dot(n, d));
    // Day, the soft edge of night in two flat steps, and night: lit a little by the rings.
    float lit = smoothstep(-.02, .02, light - .22 + s * .16) * .34 + smoothstep(-.02, .02, light - .04 + s * .09) * .66;
    // The shadow of the rings, as thick as the ice the sunlight came through.
    float to = -a / dot(uSun, uPole);
    if (to > 0. && light > 0.) lit *= mix(1., exp(-ice(length(at + uSun * to), 1.) / max(.06, abs(dot(uSun, uPole)))), .88);
    vec3 night = vec3(.055, .06, .13) + day * .05;
    colour = mix(night, day, lit);
    // Its edge: hazier by day, inked as everything here is.
    float rim = 1. - clamp(-dot(n, d), 0., 1.);
    colour = mix(colour, colour * vec3(.86, .74, .62), smoothstep(.7, .95, rim) * .7);
    float ink = 1. - smoothstep(1.2, 2.4, (1. - miss) / wide);
    colour = mix(colour, vec3(.07, .04, .05), ink * .85 * step(6. * pixel, 1. / far));
    alpha = cover;
  }

  // Moons: small, and each as bright as it truly is.
  for (int i = 0; i < ${MOONS}; i++) {
    vec4 m = uMoon[i];
    if (m.w <= 0.) continue;
    float along = dot(m.xyz, d);
    if (along <= 0. || (alpha > 0. && along > hit)) continue;
    float least = pixel * along * 1.1, r = max(m.w, least), gap = length(m.xyz - d * along), in_ = clamp((r - gap) / (pixel * along) + .5, 0., 1.);
    if (in_ <= 0.) continue;
    vec3 n = normalize(d * along - m.xyz - d * sqrt(max(0., r * r - gap * gap)));
    float lit = m.w < least * 2. ? .85 : mix(.08, 1., step(.05, dot(n, uSun) + stipple() * .1));
    vec3 tone = i == 5 ? vec3(.95, .68, .3) : vec3(.93, .93, .9);
    colour = mix(colour, tone * lit * mix(.45, 1., sqrt(uAlbedo[i])), in_);
    alpha = max(alpha, in_);
  }

  // The rings, before or behind.
  float slant = dot(d, uPole), t = dot(c, uPole) / (abs(slant) < 1e-6 ? 1e-6 : slant);
  if (t > 0. && (cover < .5 || t < hit)) {
    vec3 at = d * t - c;
    float r = length(at), blur = log2(max(1., pixel * t / max(.02, abs(slant)) * ${ACROSS}. / (uOuter - uInner)));
    float thick = ice(r, blur);
    if (thick > .004) {
      float through = max(.05, abs(slant)), solid = 1. - exp(-thick / through), sun = abs(dot(uSun, uPole));
      // Seen from the side the Sun is on, thick ice is brightest. From the other, only what is thin enough lets light by.
      bool sunny = dot(uSun, uPole) * -dot(c, uPole) > 0.;
      float shine = sunny ? .42 + .58 * smoothstep(.05, 1.3, thick) : .12 + .75 * exp(-thick / max(.12, sun) * .22) * smoothstep(.0, .12, thick);
      vec3 tone = mix(vec3(.62, .55, .5), vec3(.98, .9, .74), smoothstep(.1, 1.2, thick));
      // The planet's own shadow lies across them.
      vec3 q = squash(at), w = squash(uSun);
      float b = dot(q, w), near = length(q - w * b / dot(w, w));
      float dark = b < 0. ? smoothstep(1.004, .996, near) : 0.;
      vec3 seen = mix(tone * shine, vec3(.05, .05, .1), dark * .93);
      // From close by, the sheet breaks up into ice.
      float grain = noise3(at * 260.) * .5 + noise3(at * 90.) * .5, close = smoothstep(.5, .05, t);
      seen *= 1. + (grain - .5) * .9 * close;
      solid = mix(solid, solid * smoothstep(.3, .62, grain + solid * .45), close);
      colour = mix(colour * alpha, seen, solid) / max(.001, mix(alpha, 1., solid));
      alpha = mix(alpha, 1., solid);
    }
  }
  if (alpha < .004) discard;
  gl_FragColor = vec4(colour, alpha);
}`;

/** The rings from the inner edge out: optical depth over 3 in the red, with ringlets painted in. */
function ringTexture({ rings }) {
  const from = rings[0].from, to = rings.at(-1).to, data = new Uint8Array(ACROSS * 4);
  let state = 77, slow = 0, quick = 0;
  const roll = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296) - 0.5;
  for (let i = 0; i < ACROSS; i++) {
    const r = from + ((i + 0.5) / ACROSS) * (to - from), ring = rings.find((x) => r >= x.from && r < x.to);
    slow += (roll() * 3 - slow) * 0.03; quick += (roll() * 2 - quick) * 0.35;
    // The outer edge of C and the inner of B run into one another, as they do in every picture.
    const thick = ring ? ring.thick * clamp(1 + slow * 1.1 + quick * 0.5, 0.25, 1.75) : 0;
    data.set([Math.round(clamp(thick / 3) * 255), 0, 0, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, ACROSS, 1, THREE.RGBAFormat);
  Object.assign(map, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  return map;
}

export class Planet {
  constructor(facts, scene) {
    const v3 = (v) => ({ value: new THREE.Vector3(...(v ?? [0, 0, 0])) }), pole = new THREE.Vector3(...facts.pole);
    this.facts = facts;
    this.look = PAINTS[facts.name];
    this.rings = ringTexture(facts);
    this.reach = Math.max(facts.equator, facts.rings.at(-1)?.to ?? 0);
    this.uniforms = { uCentre: v3(), uSun: v3(), uPole: v3(facts.pole), uAcross: { value: new THREE.Vector3(1, 0, 0).cross(pole).normalize() },
      uEquator: { value: facts.equator }, uPoles: { value: facts.poles }, uPixel: { value: 0.001 }, uInner: { value: facts.rings[0].from }, uOuter: { value: facts.rings.at(-1).to }, uRings: { value: this.rings },
      uMoon: { value: Array.from({ length: MOONS }, () => new THREE.Vector4()) }, uAlbedo: { value: Array.from({ length: MOONS }, (_, i) => facts.moons[i]?.albedo ?? 0) } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: RAY_VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material); // far off
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), this.material); // among its moons
    for (const m of [this.card, this.dome]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  }

  /** Places it for this frame. `pixel` is the angle one pixel covers; `order` when it is painted. */
  place({ direction, distance, away }, { pixel, order }) {
    const u = this.uniforms, near = distance < 60;
    // Never smaller than can be seen: from the Sun it would be a hundredth of a pixel, and in truth it is a bright point.
    const far = Math.min(distance, 1 / (pixel * 2.2));
    u.uCentre.value.set(...direction).multiplyScalar(far);
    u.uSun.value.set(...away);
    u.uPixel.value = pixel;
    this.facts.moons.forEach((m, i) => { if (i < MOONS) u.uMoon.value[i].set(m.at[0], m.at[1], m.at[2], near ? m.radius : 0).add(new THREE.Vector4(...u.uCentre.value.toArray(), 0)); });
    this.card.visible = !near;
    this.dome.visible = near;
    this.card.renderOrder = this.dome.renderOrder = order;
    if (!near) {
      this.card.position.set(...direction).multiplyScalar(10);
      this.card.lookAt(0, 0, 0);
      this.card.scale.setScalar(10 * Math.tan(Math.asin(Math.min(0.9, (this.reach * 1.1) / far))) * 1.05);
    }
  }

  hide() { this.card.visible = this.dome.visible = false; }
  dispose() { for (const m of [this.card, this.dome]) { m.geometry.dispose(); m.removeFromParent(); } this.material.dispose(); this.rings.dispose(); }
}
