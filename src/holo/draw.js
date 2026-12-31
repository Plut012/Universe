// What the hologram is drawn with: light, and nothing else. Points, lines, a floor, a bubble and names, all of them added on to
// whatever is behind, with the grain and the scan lines of the lamp that throws them. No facts here: src/holo/hologram.js says what goes where.
//
// Everything is given in the hologram's own lengths: 1 is its rim. Sizes in pixels are for a screen 720 high and grow with it.
import * as THREE from 'three';

/** One set of numbers for every part, so that the whole of it flickers, warms up and goes out together. */
export function sharedLight() {
  return {
    uLevel: { value: 0 }, uTime: { value: 0 }, uGrain: { value: 0.3 }, uUnit: { value: 1 }, uView: { value: new THREE.Vector2(1, 1) },
    uHere: { value: new THREE.Vector3() }, uSpan: { value: 10 }, uReveal: { value: 2 }, uBlur: { value: 0 }, uRef: { value: 9 }, uDepth: { value: 2.5 }, uSquash: { value: 1 },
  };
}

const LIGHT = /* glsl */ `
uniform float uLevel, uTime, uGrain;
float lampLight() {
  float lines = .86 + .14 * sin(gl_FragCoord.y * 2.1);
  float g = fract(sin(dot(floor(gl_FragCoord.xy / 2.) + mod(uTime, 7.) * 61., vec2(12.99, 78.23))) * 4375.5);
  return uLevel * lines * (1. - uGrain * g);
}`;
const PLACED = /* glsl */ `
uniform float uUnit, uReveal, uBlur, uRef, uDepth;
uniform vec2 uView;
/** How much nearer than the middle of it something is: over 1 nearer, under 1 farther. */
float nearness(float away) { return clamp(pow(uRef / max(away, .2), uDepth), .4, 2.6); }
/** Nothing is drawn past the rim, and while it warms up nothing past where the light has got to. */
float within(vec3 p) { float r = length(p); return (1. - smoothstep(.94, 1.02, r)) * (1. - smoothstep(uReveal - .12, uReveal, r)); }`;

const additive = (o) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, ...o });

// --- Points -----------------------------------------------------------------------------------------------------------------

/** What a point is drawn as. */
export const KIND = { speck: 0, star: 1, you: 2, home: 3, hoop: 4, foot: 5, lamp: 6, world: 7, centre: 8, mote: 9 };

const MOTE_VERTEX = /* glsl */ `
${PLACED}
attribute float aSize, aKind, aGlow, aSeed;
attribute vec3 aColour, aChar;
varying vec3 vColour, vChar;
varying float vKind, vGlow, vSeed, vPixels;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  float near = nearness(-mv.z), fixedSize = step(1.5, aKind) * (1. - step(4.5, aKind)); // you, home and the hoop keep their size
  float size = aSize * uUnit * mix(near, 1., fixedSize) * (1. + 2.5 * uBlur);
  vPixels = size;
  gl_PointSize = size + 2.;
  gl_Position = projectionMatrix * mv;
  vColour = aColour; vChar = aChar; vKind = aKind; vSeed = aSeed;
  vGlow = aGlow * mix(1., within(position), step(aChar.z, .5)) * mix(mix(.5, 1.15, smoothstep(.5, 1.6, near)), 1., fixedSize) / pow(1. + 2.5 * uBlur, 1.4);
  if (vGlow < .004 || mv.z > -.3) gl_Position = vec4(2., 2., 2., 1.);
}`;
const MOTE_FRAGMENT = /* glsl */ `
${LIGHT}
varying vec3 vColour, vChar;
varying float vKind, vGlow, vSeed, vPixels;
float ring(float d, float r, float w) { return 1. - smoothstep(w * .5, w * .5 + 1.2 / vPixels * 2., abs(d - r)); }
void main() {
  vec2 p = (gl_PointCoord - .5) * 2. * (vPixels + 2.) / vPixels; p.y = -p.y;
  float d = length(p), px = 2. / vPixels, a = 0.;
  vec3 colour = vColour;
  if (vKind < .5) { // a speck: somewhere she has not been
    a = (1. - smoothstep(.25, .95, d)) * .8 + (1. - smoothstep(.0, .4, d)) * .5;
  } else if (vKind < 1.5) { // a star she has been to: its own colour, and something of its temper
    float fierce = vChar.x, restless = vChar.y;
    float beat = 1. + restless * .22 * sin(uTime * (5. + 3. * vSeed) + vSeed * 40.) * sin(uTime * 1.7 + vSeed * 9.);
    float body = 1. - smoothstep(.3 * beat, .36 * beat + px, d);
    float halo = (1. - smoothstep(.3, 1., d)) * .5;
    float ang = atan(p.y, p.x), rays = pow(abs(cos(ang * 2.)), 90.) * (1. - smoothstep(.3, .98, d)) * fierce * .9;
    a = max(body, halo * halo + rays);
    colour = mix(vColour, vec3(1.), body * (.35 + .4 * fierce));
  } else if (vKind < 2.5) { // you: a small ship's mark in a ring
    float tri = max(abs(p.x) * 1.9 + p.y * .95 - .42, -p.y - .3 + abs(p.x) * .0);
    a = max(ring(d, .78, .09), 1. - smoothstep(0., px, max(tri, -(d - .0))));
    a = max(a, (1. - smoothstep(.0, .9, d)) * .25);
  } else if (vKind < 3.5) { // home: a little house
    float roof = max(abs(p.x) * .9 + (-p.y) * -1. - .62, -(p.y - .05));
    float walls = max(abs(p.x) - .42, max(p.y - .08, -p.y - .6));
    float house = min(roof, walls), door = max(abs(p.x) - .13, max(p.y + .15, -p.y - .6));
    a = (1. - smoothstep(0., px, house)) * smoothstep(0., px, door) + (1. - smoothstep(.2, 1., d)) * .22;
  } else if (vKind < 4.5) { // a hoop round whatever is meant; aChar.x: how much of it is drawn
    float ang = fract(atan(p.y, p.x) / 6.2831853 + uTime * .08);
    a = ring(d, .84, .08) * mix(step(.5, fract(ang * 8.)), 1., vChar.x) + ring(d, .98, .03) * .5;
  } else if (vKind < 5.5) { // where a stalk stands on the floor
    a = ring(abs(p.x) + abs(p.y), .7, .22);
  } else if (vKind < 6.5) { // a lamp round a star she can reach
    a = ring(d, .84, .1) * (.7 + .3 * sin(uTime * 2.4 + vSeed * 30.)) + (1. - smoothstep(.2, 1., d)) * .1;
  } else if (vKind < 7.5) { // a world not yet recorded: a place, and no more
    a = ring(d, .62, .2) + (1. - smoothstep(0., .22, d)) * .7;
  } else if (vKind < 8.5) { // the middle of the galaxy
    a = max(ring(d, .82, .07), ring(d, .5, .07)) + (1. - smoothstep(0., .26, d));
  } else { // dust in the beam
    a = (1. - smoothstep(0., 1., d)) * .6;
  }
  a *= vGlow * lampLight();
  if (a < .004) discard;
  gl_FragColor = vec4(colour * a, 1.);
}`;

/** Up to `most` points whose places and looks are set afresh whenever they change. */
export class Motes {
  constructor(shared, most, order = 14) {
    this.most = most;
    const g = (this.geometry = new THREE.BufferGeometry());
    const attr = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(most * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.at = attr('position', 3); this.size = attr('aSize', 1); this.kind = attr('aKind', 1); this.glow = attr('aGlow', 1); this.seed = attr('aSeed', 1); this.colour = attr('aColour', 3); this.char = attr('aChar', 3);
    this.points = new THREE.Points(g, additive({ uniforms: shared, vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT }));
    this.points.frustumCulled = false; this.points.renderOrder = order;
    this.n = 0;
  }
  begin() { this.n = 0; }
  /** `char`: for a star [fierce, restless, 0]; the third is 1 for what is drawn even past the rim. */
  add(at, kind, size, colour, glow = 1, char = [0, 0, 0], seed = 0) {
    const i = this.n; if (i >= this.most) return;
    this.at.setXYZ(i, at[0], at[1], at[2]); this.size.setX(i, size); this.kind.setX(i, kind); this.glow.setX(i, glow); this.seed.setX(i, seed);
    this.colour.setXYZ(i, colour[0], colour[1], colour[2]); this.char.setXYZ(i, char[0], char[1], char[2]);
    this.n++;
  }
  end() { for (const a of [this.at, this.size, this.kind, this.glow, this.seed, this.colour, this.char]) a.needsUpdate = true; this.geometry.setDrawRange(0, this.n); }
  dispose() { this.geometry.dispose(); this.points.material.dispose(); }
}

// --- The catalogue's stars, all at once: where each is, the graphics card works out ----------------------------------------------

const SKY_VERTEX = /* glsl */ `
${PLACED}
uniform vec3 uHere;
uniform float uSpan, uShown, uFaintest;
attribute float absolute, hidden;
attribute vec3 tint;
varying vec3 vColour;
varying float vGlow, vPixels;
void main() {
  vec3 from = position - uHere, p = from / uSpan;
  float ly = max(length(from), 1e-6), mag = absolute + 5. * log(ly / 32.6156) / log(10.);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float near = nearness(-mv.z);
  // As bright as it is in the window from here: what is plain out there is plain in here.
  float r = clamp(1.5 * pow(10., -.1 * (mag - 3.)), .9, 5.5);
  vPixels = r * 2. * uUnit * near * (1. + 2.5 * uBlur);
  gl_PointSize = vPixels + 2.;
  gl_Position = projectionMatrix * mv;
  vColour = tint;
  vGlow = uShown * within(p) * clamp((uFaintest - mag) / 1.5, 0., 1.) * mix(.45, 1.1, smoothstep(.5, 1.6, near)) * clamp(.35 + r / 4., 0., 1.) / pow(1. + 2.5 * uBlur, 1.4);
  if (vGlow < .004 || hidden > .5 || mv.z > -.3) gl_Position = vec4(2., 2., 2., 1.);
}`;
const SKY_FRAGMENT = /* glsl */ `
${LIGHT}
varying vec3 vColour;
varying float vGlow, vPixels;
void main() {
  float d = length(gl_PointCoord - .5) * 2. * (vPixels + 2.) / vPixels;
  float a = ((1. - smoothstep(.2, 1., d)) * .7 + (1. - smoothstep(0., .45, d)) * .5) * vGlow * lampLight();
  if (a < .004) discard;
  gl_FragColor = vec4(vColour * a, 1.);
}`;

/** Every star of the catalogue that has a measured distance. `positions` are light-years from the Sun; `hidden` marks those drawn some other way. */
export class SkyDust {
  constructor(shared, { positions, absolute, tints, hidden }, order = 13) {
    const g = (this.geometry = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3)); g.setAttribute('absolute', new THREE.BufferAttribute(absolute, 1));
    g.setAttribute('tint', new THREE.BufferAttribute(tints, 3)); g.setAttribute('hidden', new THREE.BufferAttribute(hidden, 1));
    this.uniforms = { ...shared, uShown: { value: 1 }, uFaintest: { value: 6 } };
    this.points = new THREE.Points(g, additive({ uniforms: this.uniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT }));
    this.points.frustumCulled = false; this.points.renderOrder = order;
  }
  dispose() { this.geometry.dispose(); this.points.material.dispose(); }
}

// --- Lines ------------------------------------------------------------------------------------------------------------------

const LINE_VERTEX = /* glsl */ `
${PLACED}
uniform vec3 uHere, uFloor;
uniform float uSpan, uShown;
attribute vec3 iA, iB;
attribute vec4 iColour, iHow; // how: width in pixels, dash and gap in pixels (0: none), 1 if it is drawn even past the rim
varying vec4 vColour;
varying vec3 vAt;
varying float vAlong, vAcross, vDash, vGap, vFree, vHalf;
vec3 placed(vec3 p) {
  #ifdef IN_LIGHT_YEARS
    return (p - uHere) / uSpan;
  #else
    return p;
  #endif
}
void main() {
  vec3 a = placed(iA), b = placed(iB);
  #ifdef STALKS
    b = a - uFloor * dot(uFloor, a); // straight down, or up, to the floor
  #endif
  vec4 va = modelViewMatrix * vec4(a, 1.), vb = modelViewMatrix * vec4(b, 1.);
  // What is behind the eye is cut off just in front of it.
  float nearZ = -.35;
  if (va.z > nearZ && vb.z > nearZ) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (va.z > nearZ) { float t = (nearZ - vb.z) / (va.z - vb.z); va = mix(vb, va, t); a = mix(b, a, t); }
  if (vb.z > nearZ) { float t = (nearZ - va.z) / (vb.z - va.z); vb = mix(va, vb, t); b = mix(a, b, t); }
  vec4 ca = projectionMatrix * va, cb = projectionMatrix * vb;
  vec2 sa = ca.xy / ca.w * uView * .5, sb = cb.xy / cb.w * uView * .5, along = sb - sa;
  float len = length(along);
  vec2 dir = len > 1e-4 ? along / len : vec2(1., 0.), side = vec2(-dir.y, dir.x);
  float t = position.x, near = nearness(-mix(va.z, vb.z, t)), wide = max(iHow.x * uUnit * mix(1., near, .5), 1.) + 1.5;
  vec4 c = mix(ca, cb, t);
  c.xy += side * position.y * wide * .5 / (uView * .5) * c.w;
  gl_Position = c;
  vAt = mix(a, b, t); vAlong = len * t; vAcross = position.y * wide * .5; vHalf = (wide - 1.5) * .5; vDash = iHow.y * uUnit; vGap = iHow.z * uUnit; vFree = iHow.w;
  vColour = iColour; vColour.a *= uShown * mix(.55, 1.1, smoothstep(.5, 1.6, near));
  #ifdef STALKS
    vColour.a *= mix(.55, 1., step(0., dot(uFloor, a))); if (dot(uFloor, a) < 0.) { vDash = 3. * uUnit; vGap = 3. * uUnit; } // under the floor it is dotted
  #endif
  if (vColour.a < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;
const LINE_FRAGMENT = /* glsl */ `
${LIGHT}
uniform float uReveal;
varying vec4 vColour;
varying vec3 vAt;
varying float vAlong, vAcross, vDash, vGap, vFree, vHalf;
void main() {
  float r = length(vAt), fade = mix((1. - smoothstep(.94, 1.02, r)) * (1. - smoothstep(uReveal - .12, uReveal, r)), 1., vFree);
  float body = 1. - smoothstep(vHalf - .75, vHalf + .75, abs(vAcross));
  float a = vColour.a * fade * body;
  if (vDash > 0.) a *= step(mod(vAlong, vDash + vGap), vDash);
  a *= lampLight();
  if (a < .004) discard;
  gl_FragColor = vec4(vColour.rgb * a, 1.);
}`;

/** Straight lines of light, each with its own colour, width and dashes. `space`: 'here' for the hologram's own lengths, 'sky' for light-years from the Sun; `stalks`: each is only a place, and stands on the floor. */
export class Lines {
  constructor(shared, most, { space = 'here', stalks = false, order = 12, fixed = false } = {}) {
    this.most = most;
    const g = (this.geometry = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n); if (!fixed) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.a = attr('iA', 3); this.b = attr('iB', 3); this.colour = attr('iColour', 4); this.how = attr('iHow', 4);
    this.uniforms = { ...shared, uShown: { value: 1 }, uFloor: { value: new THREE.Vector3(0, 1, 0) } };
    this.mesh = new THREE.Mesh(g, additive({ uniforms: this.uniforms, vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, side: THREE.DoubleSide,
      defines: { ...(space === 'sky' && { IN_LIGHT_YEARS: 1 }), ...(stalks && { STALKS: 1 }) } }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    this.n = 0; g.instanceCount = 0;
  }
  begin() { this.n = 0; }
  add(a, b, colour, alpha = 1, width = 1.2, dash = 0, gap = dash, free = 0) {
    const i = this.n; if (i >= this.most) return;
    this.a.setXYZ(i, a[0], a[1], a[2]); this.b.setXYZ(i, b[0], b[1], b[2]); this.colour.setXYZW(i, colour[0], colour[1], colour[2], alpha); this.how.setXYZW(i, width, dash, gap, free);
    this.n++;
  }
  /** A run of places joined up. */
  path(points, colour, alpha, width, dash = 0, gap = dash) { for (let i = 1; i < points.length; i++) this.add(points[i - 1], points[i], colour, alpha, width, dash, gap); }
  end() { for (const a of [this.a, this.b, this.colour, this.how]) a.needsUpdate = true; this.geometry.instanceCount = this.n; }
  dispose() { this.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- The floor: the plane of the Milky Way, ruled in tens ---------------------------------------------------------------------------

const FLOOR_FRAGMENT = /* glsl */ `
${LIGHT}
uniform float uSpan, uReveal, uShown, uTwist;
uniform vec3 uTint, uWarm;
varying vec2 vAt;
float rule(float v, float per) { float d = abs(fract(v + .5) - .5) / per; return 1. - smoothstep(.6, 1.6, d); }
/** Rings at 1, 10, 100... of a length, with fainter ones at 2 and 5. */
float rings(float r, float px) {
  float l = log(r) / log(10.), per = px / r / log(10.);
  return rule(l, per) + .32 * (rule(l - .30103, per) + rule(l - .69897, per));
}
void main() {
  float r = length(vAt), px = length(fwidth(vAt)) * .7071;
  if (r > 1. || r > uReveal) discard;
  // Light-years, and nearer in the distance from Earth to the Sun: each fades as the other takes over.
  float ly = r * uSpan, lyShare = smoothstep(.02, .3, uSpan), a = 0.;
  a += rings(ly, px * uSpan) * lyShare * .5;
  a += rings(ly * 63241.1, px * uSpan * 63241.1) * (1. - smoothstep(.05, .6, uSpan)) * .5;
  // Spokes every thirty degrees round the galaxy, and the one towards its middle plainer than the rest.
  float spokes = 0.;
  for (int i = 0; i < 6; i++) { float t = float(i) * .5235988; vec2 n = vec2(-sin(t), cos(t)); spokes = max(spokes, 1. - smoothstep(.6, 1.6, abs(dot(vAt, n)) / px)); }
  a += spokes * .16 * smoothstep(.1, .3, r);
  float inward = (1. - smoothstep(.8, 2.2, abs(vAt.y) / px)) * step(0., vAt.x) * smoothstep(.12, .3, r);
  // The rim: a line, a tick every ten degrees, and an arrowhead where the middle of the galaxy lies.
  float rim = 1. - smoothstep(.0, 2.5, abs(r - .985) / px);
  float head = (1. - smoothstep(0., px * 1.5, abs(vAt.y) - (1. - vAt.x) * .9)) * step(.86, vAt.x);
  vec3 colour = uTint * (a + rim * .7 + .05 + .06 * r * r) + uWarm * (inward * .55 + head * .9);
  float under = gl_FrontFacing ? 1. : .55;
  float edge = 1. - smoothstep(uReveal - .06, uReveal, r) * step(uReveal, 1.2), lead = smoothstep(uReveal - .05, uReveal, r) * step(uReveal, 1.2);
  gl_FragColor = vec4((colour * under * edge + uTint * lead * .7) * uShown * lampLight(), 1.);
}`;

/** A disc of radius 1 whose own +X is the way to the middle of the galaxy and +Z its north. */
export class Floor {
  constructor(shared, order = 10) {
    this.uniforms = { ...shared, uShown: { value: 1 }, uTwist: { value: 0 }, uTint: { value: new THREE.Color('#5fd8c6') }, uWarm: { value: new THREE.Color('#ffc86a') } };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96), additive({ uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FLOOR_FRAGMENT }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- The bubble: how far she can jump --------------------------------------------------------------------------------------

const BUBBLE_VERTEX = 'varying vec3 vN, vV, vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }';
const BUBBLE_FRAGMENT = /* glsl */ `
${LIGHT}
uniform float uShown;
uniform vec3 uTint;
varying vec3 vN, vV, vP;
void main() {
  float face = abs(dot(normalize(vN), normalize(vV))), edge = pow(1. - face, 5.);
  float bands = .75 + .25 * sin(vP.y * 34. + uTime * .7);
  float a = (edge * .3 * bands + .009) * uShown * lampLight();
  if (a < .003) discard;
  gl_FragColor = vec4(uTint * a, 1.);
}`;
export class Bubble {
  constructor(shared, order = 11) {
    this.uniforms = { ...shared, uShown: { value: 1 }, uTint: { value: new THREE.Color('#ffb545') } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 28), additive({ uniforms: this.uniforms, side: THREE.DoubleSide, vertexShader: BUBBLE_VERTEX, fragmentShader: BUBBLE_FRAGMENT }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- Things that face whoever is looking: the glass it stands in, and the dark behind it ------------------------------------------------

const FACING_VERTEX = 'varying vec2 vAt; void main(){ vAt = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); float s = length(modelMatrix[0].xyz); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }';
const GLASS_FRAGMENT = /* glsl */ `
${LIGHT}
uniform float uShown, uTwist, uHot, uSquash;
uniform vec3 uTint, uWarm;
varying vec2 vAt;
void main() {
  vec2 p = vAt / vec2(1., max(uSquash, .02));
  float r = length(p), px = length(fwidth(vAt));
  if (r > 1.12) discard;
  float ang = atan(p.y, p.x) + uTwist, turn = px / max(r, 1e-3);
  float rim = 1. - smoothstep(0., 1.8, abs(r - 1.) / px);
  // The ring it is focused with: fine teeth all round, a long one every fifth.
  float tooth = abs(fract(ang / .0872665 + .5) - .5) * .0872665 / turn, fifth = abs(fract(ang / .4363323 + .5) - .5) * .4363323 / turn;
  float teeth = (1. - smoothstep(.5, 1.5, tooth)) * step(1.025, r) * step(r, 1.055) + (1. - smoothstep(.7, 1.8, fifth)) * step(1.025, r) * step(r, 1.085);
  float sheen = pow(max(0., 1. - abs(r - .93) * 9.), 2.) * smoothstep(.2, .95, dot(normalize(p + 1e-4), vec2(-.55, .83))) * .22;
  float a = (rim * .6 + teeth * (.35 + .5 * uHot) + sheen) * uShown * lampLight();
  if (a < .003) discard;
  gl_FragColor = vec4(mix(uTint, uWarm, uHot * .7) * a, 1.);
}`;
const DARK_FRAGMENT = 'uniform float uShown, uSquash; varying vec2 vAt; void main(){ float r = length(vAt / vec2(1., max(uSquash, .02))); gl_FragColor = vec4(.012, .05, .065, (1. - smoothstep(.55, 1., r)) * uShown); }';

/** A ring that always faces the eye: the edge of the glass, with the teeth of the ring that focuses it. */
export class Glass {
  constructor(shared, order = 17) {
    this.uniforms = { ...shared, uShown: { value: 1 }, uTwist: { value: 0 }, uHot: { value: 0 }, uTint: { value: new THREE.Color('#8fe6d8') }, uWarm: { value: new THREE.Color('#ffd58a') } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), additive({ uniforms: this.uniforms, vertexShader: FACING_VERTEX, fragmentShader: GLASS_FRAGMENT }));
    this.dark = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, vertexShader: FACING_VERTEX, fragmentShader: DARK_FRAGMENT }));
    for (const m of [this.mesh, this.dark]) m.frustumCulled = false;
    this.mesh.renderOrder = order; this.dark.renderOrder = 8;
  }
  dispose() { for (const m of [this.mesh, this.dark]) { m.geometry.dispose(); m.material.dispose(); } }
}

// --- The beam from the lens ----------------------------------------------------------------------------------------------------

const BEAM_FRAGMENT = /* glsl */ `
${LIGHT}
uniform float uShown, uReach;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  float across = abs(vUv.x - .5) * 2., streaks = .55 + .45 * sin(vUv.x * 61. + sin(vUv.x * 17. + uTime * .9) * 2.) * sin(vUv.x * 23. - uTime * .6);
  float a = (1. - smoothstep(.5, 1., across)) * streaks * (1. - smoothstep(uReach - .25, uReach, vUv.y)) * mix(.5, .1, vUv.y) * uShown * lampLight();
  if (a < .003) discard;
  gl_FragColor = vec4(uTint * a, 1.);
}`;
/** A fan of light between two places, narrow at the first, as wide as asked at the second. */
export class Beam {
  constructor(shared, order = 9) {
    this.uniforms = { ...shared, uShown: { value: 1 }, uReach: { value: 1 }, uTint: { value: new THREE.Color('#7fe0d0') } };
    const g = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(12), 3); this.at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new THREE.Mesh(g, additive({ uniforms: this.uniforms, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: BEAM_FRAGMENT }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** From `from`, `narrow` wide, to `to`, `wide` wide, turned to face `eye`. */
  set(from, to, narrow, wide, eye) {
    const along = to.clone().sub(from), side = along.clone().cross(eye.clone().sub(from)).normalize();
    const p = [from.clone().addScaledVector(side, -narrow), from.clone().addScaledVector(side, narrow), to.clone().addScaledVector(side, wide), to.clone().addScaledVector(side, -wide)];
    p.forEach((v, i) => this.at.setXYZ(i, v.x, v.y, v.z)); this.at.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- Painted beads: the worlds she has recorded ----------------------------------------------------------------------------------

const BEAD_VERTEX = /* glsl */ `
${PLACED}
attribute float aSize, aFine, aKind, aGlow;
attribute vec3 aBody, aLimb, aDeep;
varying vec3 vBody, vLimb, vDeep;
varying float vFine, vKind, vGlow, vPixels;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vPixels = aSize * uUnit;
  gl_PointSize = vPixels + 2.;
  gl_Position = projectionMatrix * mv;
  vBody = aBody; vLimb = aLimb; vDeep = aDeep; vFine = aFine; vKind = aKind;
  vGlow = aGlow * (1. - smoothstep(uReveal - .12, uReveal, length(position)));
  if (vGlow < .01 || mv.z > -.3) gl_Position = vec4(2., 2., 2., 1.);
}`;
const BEAD_FRAGMENT = /* glsl */ `
uniform float uLevel;
varying vec3 vBody, vLimb, vDeep;
varying float vFine, vKind, vGlow, vPixels;
void main() {
  vec2 p = (gl_PointCoord - .5) * 2. * (vPixels + 2.) / vPixels; p.y = -p.y;
  float px = 2. / vPixels, ringed = step(.5, vKind) * step(vKind, 1.5), banded = step(.5, vKind);
  float R = mix(.86, .56, ringed), d = length(p) / R;
  // Ink first, then flat paint: lit from the upper left, as everything in the cabin is.
  float ink = 1. - smoothstep(1. + px * 1.2 / R, 1. + px * 2.4 / R, d);
  vec3 colour = vBody;
  float lit = dot(p / R, vec2(-.6, .65));
  // A better pass, a finer bead: first the shadowed side, then the bands or the lands, then the glint.
  colour = mix(colour, vLimb, step(.18, vFine) * smoothstep(.02, -.02, lit + .25));
  colour = mix(colour, vDeep, step(.18, vFine) * smoothstep(.02, -.02, lit + .72) * .8);
  float bands = step(.5, fract(p.y / R * 2.6 + .2)) * banded, lands = step(.62, fract(sin(dot(floor(p / R * 3.2), vec2(12.9, 78.2))) * 43758.5)) * (1. - banded);
  colour = mix(colour, mix(vLimb, vBody, .35), step(.45, vFine) * max(bands, lands) * .65);
  colour += step(.75, vFine) * (1. - smoothstep(.12, .16, length(p / R - vec2(-.38, .42)))) * .3;
  float a = ink;
  colour = mix(vec3(.09, .063, .06), colour, 1. - smoothstep(1. - px * 1.6 / R, 1. - px * .4 / R, d));
  // Saturn's ring, in front and behind.
  if (ringed > .5) {
    vec2 q = vec2(p.x, p.y * 2.9 + p.x * .5); float rr = length(q), on = step(.74, rr) * step(rr, .98), front = step(0., -(p.y * 2.9 + p.x * .5));
    float show = on * max(front, step(1., d));
    colour = mix(colour, mix(vBody, vec3(1.), .25), show); a = max(a, show);
  }
  if (a < .5) discard;
  gl_FragColor = vec4(colour * (.72 + .28 * uLevel), vGlow);
}`;
/** Small flat-painted discs with an ink line round them, like everything else aboard. `kind`: 0 a rocky world, 1 one with rings, 2 one with bands. */
export class Beads {
  constructor(shared, most, order = 15) {
    this.most = most;
    const g = (this.geometry = new THREE.BufferGeometry());
    const attr = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(most * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.at = attr('position', 3); this.size = attr('aSize', 1); this.fine = attr('aFine', 1); this.kind = attr('aKind', 1); this.glow = attr('aGlow', 1); this.body = attr('aBody', 3); this.limb = attr('aLimb', 3); this.deep = attr('aDeep', 3);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: shared, transparent: true, depthTest: false, depthWrite: false, vertexShader: BEAD_VERTEX, fragmentShader: BEAD_FRAGMENT }));
    this.points.frustumCulled = false; this.points.renderOrder = order;
    this.n = 0;
  }
  begin() { this.n = 0; }
  add(at, size, fine, kind, paint, glow = 1) {
    const i = this.n; if (i >= this.most) return;
    this.at.setXYZ(i, at[0], at[1], at[2]); this.size.setX(i, size); this.fine.setX(i, fine); this.kind.setX(i, kind); this.glow.setX(i, glow);
    this.body.setXYZ(i, ...paint.body); this.limb.setXYZ(i, ...paint.limb); this.deep.setXYZ(i, ...paint.deep);
    this.n++;
  }
  end() { for (const a of [this.at, this.size, this.fine, this.kind, this.glow, this.body, this.limb, this.deep]) a.needsUpdate = true; this.geometry.setDrawRange(0, this.n); }
  dispose() { this.geometry.dispose(); this.points.material.dispose(); }
}

// --- Names --------------------------------------------------------------------------------------------------------------------

const NAME_VERTEX = /* glsl */ `
uniform vec2 uView, uAt, uSize;
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4((uAt + position.xy * uSize) / (uView * .5) * vec2(1., -1.) + vec2(-1., 1.), 0., 1.); }`;
const NAME_FRAGMENT = /* glsl */ `
${LIGHT}
uniform sampler2D uMap;
uniform float uShown;
uniform vec3 uTint;
varying vec2 vUv;
void main() { float a = texture2D(uMap, vUv).a * uShown * lampLight(); if (a < .004) discard; gl_FragColor = vec4(uTint * a * 1.15, 1.); }`;

/**
 * Words of light, set where they are told to be on the page. Each different word is printed once and kept while it is wanted.
 * `font` is a canvas font without its size, such as '700 {px}px "Barlow Condensed"'.
 */
export class Names {
  constructor(shared, scene, { order = 16, most = 28 } = {}) {
    Object.assign(this, { shared, scene, order, most, printed: new Map(), sizes: new Map(), shown: [], pen: document.createElement('canvas').getContext('2d') });
    this.plane = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
    for (let i = 0; i < most; i++) {
      const m = new THREE.Mesh(this.plane, additive({ uniforms: { ...shared, uMap: { value: null }, uAt: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uShown: { value: 0 }, uTint: { value: new THREE.Color() } }, vertexShader: NAME_VERTEX, fragmentShader: NAME_FRAGMENT }));
      m.frustumCulled = false; m.renderOrder = order; m.visible = false;
      scene.add(m); this.shown.push(m);
    }
  }
  static font(px, big) { return big ? `600 ${px}px "Jost"` : `700 ${px}px "Barlow Condensed"`; }
  /** How wide and high a word is, in pixels of a screen 720 high. */
  measure(text, px = 13, big = false) {
    const key = `${text}|${px}|${big}`, had = this.sizes.get(key); if (had) return had;
    this.pen.font = Names.font(px * 4, big); this.pen.letterSpacing = `${px * (big ? 0.28 : 0.16)}px`;
    const size = { w: this.pen.measureText(text).width / 4 + 2, h: px * 1.15 };
    if (this.sizes.size > 600) this.sizes.clear();
    this.sizes.set(key, size);
    return size;
  }
  #print(text, px, big) {
    const key = `${text}|${px}|${big}`;
    let had = this.printed.get(key);
    if (had) { had.used = performance.now(); return had; }
    const { w, h } = this.measure(text, px, big), k = 3, canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * k) + 4; canvas.height = Math.ceil(h * k) + 4;
    const pen = canvas.getContext('2d');
    pen.font = Names.font(px * k, big); pen.letterSpacing = `${px * k * (big ? 0.07 : 0.04)}px`; pen.textBaseline = 'middle'; pen.fillStyle = '#fff';
    pen.fillText(text, 2, canvas.height / 2 + px * k * 0.04);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.NoColorSpace; texture.anisotropy = 4;
    had = { texture, w: canvas.width / k, h: canvas.height / k, used: performance.now() };
    this.printed.set(key, had);
    // Words not wanted for a while are forgotten, the oldest first.
    if (this.printed.size > 90) { const old = [...this.printed.entries()].sort((a, b) => a[1].used - b[1].used).slice(0, 30); for (const [k2, v] of old) { v.texture.dispose(); this.printed.delete(k2); } }
    return had;
  }
  /** `list`: [{ text, x, y (top left, in page pixels of the canvas), px, big, tint: [r, g, b], glow }]. `unit` is canvas pixels for one of a screen 720 high. */
  show(list, unit) {
    this.shown.forEach((m, i) => {
      const n = list[i];
      m.visible = !!n;
      if (!n) return;
      const print = this.#print(n.text, n.px ?? 13, !!n.big), u = m.material.uniforms;
      u.uMap.value = print.texture; u.uAt.value.set(n.x, n.y + print.h * unit); u.uSize.value.set(print.w * unit, -print.h * unit); u.uShown.value = n.glow ?? 1; u.uTint.value.setRGB(...n.tint);
    });
  }
  hide() { for (const m of this.shown) m.visible = false; }
  dispose() {
    for (const m of this.shown) { this.scene.remove(m); m.material.dispose(); }
    for (const p of this.printed.values()) p.texture.dispose();
    this.printed.clear(); this.plane.dispose();
  }
}
