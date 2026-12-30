// The sky as painted: a deep ground with the Milky Way on its true plane, the catalogue stars
// at their true places, and (when the ship is parked beside it) one star as a disc.
import * as THREE from 'three';
import { NOISE } from '../look/noise.glsl.js';
import { GALACTIC_CENTRE, GALACTIC_POLE, SUN_ABSOLUTE_MAGNITUDE, facing } from './coords.js';
import { tint } from './catalogue.js';

const STAR_VERTEX = /* glsl */ `
uniform vec3 uShip, uStreak;
uniform vec2 uFrame;
uniform float uSunHidden, uSize, uFaintest, uNear, uLongest;
attribute float absolute;
attribute vec3 tint;
varying vec3 vTint;
varying vec2 vAxis;
varying float vLength, vRadius, vReach, vAlpha, vBright;
void main() {
  vec3 to = position - uShip;
  float ly = max(length(to), 1e-9);
  float mag = absolute + 5. * log2(ly / 32.6156) / log2(10.);
  float unit = uFrame.y / 720. * uSize;
  float r = clamp(.8 * pow(10., -.148 * (mag - 5.)), .35, 9.);
  vAlpha = clamp((uFaintest - mag) / 1.3, 0., 1.) * mix(1., clamp(r / .8, .55, 1.), .8);
  r = max(r, .8) * unit;
  vec4 a = projectionMatrix * vec4(mat3(viewMatrix) * (to / ly), 1.);
  vec3 past = to + uStreak;
  vec4 b = projectionMatrix * vec4(mat3(viewMatrix) * normalize(past), 1.);
  vec2 smear = b.w > .05 && a.w > .05 ? (b.xy / b.w - a.xy / a.w) * uFrame * .5 : vec2(0.);
  float len = min(length(smear), uLongest * unit);
  vAxis = len > .01 ? normalize(smear) : vec2(1., 0.);
  vLength = len; vRadius = r; vTint = tint;
  vBright = mag < 1.8 ? 1. : 0.;
  float spikes = mix(1., 2.8, vBright);
  vReach = r * spikes + len * .5 + 2.;
  gl_Position = a;
  gl_Position.xy += vAxis * len * .5 / (uFrame * .5) * a.w;
  gl_Position.z = a.w * .9995; // behind everything else out there, so that whatever is solid hides them
  gl_PointSize = vReach * 2.;
  bool sun = absolute == ${SUN_ABSOLUTE_MAGNITUDE.toFixed(2)} && dot(position, position) == 0.;
  if (vAlpha <= 0. || a.w < 0. || ly < uNear && !sun || sun && uSunHidden > .5) gl_Position = vec4(2., 2., 2., 1.);
}`;

const STAR_FRAGMENT = /* glsl */ `
uniform float uStyle;
varying vec3 vTint;
varying vec2 vAxis;
varying float vLength, vRadius, vReach, vAlpha, vBright;
void main() {
  vec2 p = (gl_PointCoord - .5) * vec2(2., -2.) * vReach;
  float along = dot(p, vAxis), across = dot(p, vec2(-vAxis.y, vAxis.x));
  float d = length(vec2(max(abs(along) - vLength * .5, 0.), across));
  float body = 1. - smoothstep(vRadius - .7, vRadius + .5, d);
  float core = 1. - smoothstep(vRadius * .35, vRadius * .75, d);
  // Bright stars get a drawn mark: a thin ring (0), a fine cross (1) or a four-point spark (2).
  float mark = 0.;
  if (vLength < 1. && vBright > .5) {
    vec2 q = abs(p);
    if (uStyle < .5) mark = (1. - smoothstep(vRadius * 1.7, vRadius * 1.7 + 1.2, d)) * .2;
    else if (uStyle < 1.5) mark = (1. - smoothstep(.5, 1.1, min(q.x, q.y))) * (1. - smoothstep(vRadius * 1.6, vRadius * 2.5, max(q.x, q.y))) * .7;
    else mark = 1. - smoothstep(0., .22, sqrt(q.x / vRadius) + sqrt(q.y / vRadius) - 1.55);
  }
  float a = max(body, mark) * vAlpha;
  if (a < .01) discard;
  gl_FragColor = vec4(mix(vTint, vec3(1.), core * .75), a);
}`;

const RAY_VERTEX = `varying vec3 vRay; void main(){ vRay = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .999; }`;

// The slow part, baked once into a cube: r = brightness of the Milky Way, g = depth of the ground colour.
const CLOUD_FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform vec3 uPole, uCentre;
${NOISE}
void main() {
  vec3 d = normalize(vRay);
  float b = asin(clamp(dot(d, uPole), -1., 1.));
  float towards = dot(d, uCentre);
  float n = fbm3(d * 5.) - .47, fine = fbm3(d * 17. + 4.) - .47;
  float width = mix(.13, .27, smoothstep(-.3, 1., towards));
  float band = exp(-pow((b + n * .16) / width, 2.)) * mix(.62, 1.15, smoothstep(-.4, 1., towards));
  // The dark lane that splits the band, strongest towards the centre.
  float lane = exp(-pow((b - .015 + n * .2) / .045, 2.)) * smoothstep(-.25, .5, towards) * .75;
  float light = band + n * .55 * band + fine * .5 * band - lane;
  gl_FragColor = vec4(light * .5 + .25, smoothstep(-.9, .7, d.y + n * .6), 0., 1.);
}`;

const GROUND_FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform samplerCube uCloud;
uniform vec3 uDeep, uGround, uBand, uBandLight;
uniform float uGrain;
${NOISE}
void main() {
  vec3 d = normalize(vRay);
  vec2 cloud = textureCube(uCloud, d).rg;
  float speck = hash3(floor(d * uGrain)) - .5;
  float light = cloud.r * 2. - .5 + speck * .11;
  vec3 colour = mix(uDeep, uGround, clamp(cloud.g + speck * .1, 0., 1.));
  colour = mix(colour, uBand, smoothstep(.2, .25, light) * .55);
  colour = mix(colour, uBand, smoothstep(.4, .45, light) * .6);
  colour = mix(colour, uBandLight, smoothstep(.62, .67, light) * .55);
  colour = mix(colour, uBandLight, smoothstep(.86, .9, light) * .6);
  colour *= 1. + speck * .16;
  gl_FragColor = vec4(colour, 1.);
}`;

const DISC_FRAGMENT = /* glsl */ `
varying vec2 vAt;
uniform vec3 uTint;
uniform float uTime, uRays, uShow;
${NOISE}
void main() {
  float r = length(vAt), a = atan(vAt.y, vAt.x);
  float edge = fwidth(r) * 1.2;
  float speck = hash3(vec3(floor(vAt * 150.), 3.)) - .5;
  vec3 hot = mix(uTint, vec3(1.), .72), mid = mix(uTint, vec3(1.), .28), rim = uTint * vec3(.95, .78, .74);
  float boil = fbm3(vec3(vAt * 5., uTime * .05)) - .47;
  float tone = r + boil * .5 + speck * .07;
  vec3 disc = mix(hot, mid, smoothstep(.55, .57, tone));
  disc = mix(disc, rim, smoothstep(.88, .9, tone));
  float flare = fbm3(vec3(cos(a) * 2.5, sin(a) * 2.5, uTime * .06)) * .5;
  float wave = abs(fract(a / 6.2831853 * uRays + uTime * .004) - .5) * 2.;
  float rays = step(wave, .5) * (1. - smoothstep(1.9, 1.95, r + speck * .5));
  float glow = (1. - smoothstep(1.16 + flare * .2, 1.18 + flare * .2, r + speck * .03)) * .55
             + (1. - smoothstep(1.42 + flare * .3, 1.45 + flare * .3, r + speck * .06)) * .25 + rays * .13;
  float inside = 1. - smoothstep(1. - edge, 1. + edge, r);
  float ring = (1. - smoothstep(.012, .012 + edge * 1.4, abs(r - 1.)));
  vec3 c = mix(mix(uTint, vec3(1., .9, .8), .1), disc, inside);
  c = mix(c, uTint * .28, ring * .8);
  gl_FragColor = vec4(c, max(max(inside, glow), ring * .8) * uShow);
}`;

/** Catalogue stars as points. `withSun` adds the Sun, at the origin. */
function starGeometry(stars, withSun) {
  const n = stars.count, all = n + (withSun ? 1 : 0), geometry = new THREE.BufferGeometry();
  const position = new Float32Array(all * 3), absolute = new Float32Array(all), tints = new Float32Array(all * 3);
  position.set(stars.position);
  absolute.set(stars.absolute);
  if (withSun) absolute[n] = SUN_ABSOLUTE_MAGNITUDE;
  for (let i = 0; i < all; i++) tints.set(tint(i < n ? stars.colour[i] : 0.65), i * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('absolute', new THREE.BufferAttribute(absolute, 1));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  return geometry;
}

export class Sky {
  /**
   * @param {object} stars  from catalogue.js
   * @param {object} o      deep, ground, band, bandLight: colours; mark: 'ring' | 'cross' | 'spark'; size: of stars
   */
  constructor(stars, { deep, ground, band, bandLight, mark = 'ring', rays = 24, size = 1 }) {
    this.starSize = size;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.ship = new THREE.Vector3(); // light-years from the Sun
    this.attitude = new THREE.Quaternion();

    this.starUniforms = {
      uShip: { value: this.ship }, uStreak: { value: new THREE.Vector3() }, uFrame: { value: new THREE.Vector2(1, 1) },
      uSunHidden: { value: 1 }, uFaintest: { value: 7 }, uSize: { value: 1 }, uNear: { value: 1e-4 }, uLongest: { value: 54 }, uStyle: { value: { ring: 0, cross: 1, spark: 2 }[mark] },
    };
    this.points = new THREE.Points(starGeometry(stars, true), new THREE.ShaderMaterial({
      uniforms: this.starUniforms, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT,
      transparent: true, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 1;
    this.more = []; // further layers of stars, from addStars()

    const colour = (hex) => ({ value: new THREE.Color(hex) });
    this.ground = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uCloud: { value: null }, uDeep: colour(deep), uGround: colour(ground), uBand: colour(band), uBandLight: colour(bandLight), uGrain: { value: 900 } },
      vertexShader: RAY_VERTEX, fragmentShader: GROUND_FRAGMENT,
    }));

    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uTint: colour('#ffffff'), uTime: { value: 0 }, uRays: { value: rays }, uShow: { value: 0 } },
      vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: DISC_FRAGMENT,
    }));
    this.disc.renderOrder = 2;
    this.disc.visible = false;
    this.scene.add(this.ground, this.points, this.disc);
  }

  /** Draws more stars by the same rules, such as a fainter layer. `stars` is as from catalogue.js. */
  addStars(stars) {
    const points = new THREE.Points(starGeometry(stars, false), this.points.material);
    points.frustumCulled = false;
    points.renderOrder = 1;
    this.more.push(points);
    this.scene.add(points);
  }

  /** Shows one star as a disc `degrees` in radius. Zero hides it. */
  showDisc(dir, degrees, bv, time = 0) {
    const d = this.disc, u = d.material.uniforms;
    d.visible = degrees > 0.05;
    if (!d.visible) return;
    d.position.copy(dir).multiplyScalar(20);
    facing(dir, d.quaternion);
    d.scale.setScalar(20 * Math.tan((degrees * Math.PI) / 180));
    u.uTint.value.setRGB(...tint(bv));
    u.uTime.value = time;
    u.uShow.value = Math.min(1, degrees / 0.4);
  }

  /** Lines the sky up with the cabin camera. */
  follow(cabinCamera, width, height) {
    const c = this.camera;
    c.fov = cabinCamera.fov;
    c.aspect = width / height;
    c.updateProjectionMatrix();
    c.projectionMatrix.copy(cabinCamera.projectionMatrix);
    c.projectionMatrixInverse.copy(cabinCamera.projectionMatrixInverse);
    c.quaternion.copy(this.attitude).multiply(cabinCamera.quaternion);
    this.starUniforms.uFrame.value.set(width, height);
    this.starUniforms.uSize.value = this.starSize;
    this.ground.material.uniforms.uGrain.value = 900;
  }

  /** Paints the Milky Way once, on first use. */
  bake(renderer) {
    if (this.cloud) return;
    const scene = new THREE.Scene(), material = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { uPole: { value: GALACTIC_POLE }, uCentre: { value: GALACTIC_CENTRE } },
      vertexShader: RAY_VERTEX, fragmentShader: CLOUD_FRAGMENT });
    scene.add(new THREE.Mesh(this.ground.geometry, material));
    this.cloud = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: false });
    new THREE.CubeCamera(0.1, 100, this.cloud).update(renderer, scene);
    material.dispose();
    this.ground.material.uniforms.uCloud.value = this.cloud.texture;
  }

  render(renderer) {
    this.bake(renderer);
    renderer.render(this.scene, this.camera);
  }

  /** Renders through a second eye, such as a periscope. */
  renderThrough(renderer, camera, target, { size = 1, grain = 900 } = {}) {
    this.bake(renderer);
    const frame = this.starUniforms.uFrame.value, keep = frame.clone();
    const grainNow = this.ground.material.uniforms.uGrain.value, sizeNow = this.starUniforms.uSize.value;
    frame.set(target.width, target.height);
    this.starUniforms.uSize.value = size;
    this.ground.material.uniforms.uGrain.value = grain;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(null);
    frame.copy(keep);
    this.starUniforms.uSize.value = sizeNow;
    this.ground.material.uniforms.uGrain.value = grainNow;
  }

  dispose() {
    this.cloud?.dispose();
    for (const m of [this.points, this.ground, this.disc, ...this.more]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
