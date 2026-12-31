// Flat gouache paint and the light that falls on it. One Look per cockpit.
//
// Colours are handled as display values from end to end (no linear workflow), so a hex here is
// the colour you see when the key light hits it. Every paint also writes surface facts (normal,
// identity, depth) to a second buffer, from which ink.js draws the outlines.
import * as THREE from 'three';
import { NOISE } from './noise.glsl.js';

const MAX_LAMPS = 12;

const VERTEX = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
uniform float uSalt;
varying vec3 vNormalView, vNormalWorld, vWorld;
varying vec2 vPrint;
varying float vDepth;
flat varying float vIdentity;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  mat4 placed = modelMatrix;
  #ifdef USE_INSTANCING
    placed = modelMatrix * instanceMatrix;
  #endif
  vNormalView = normalize(transformedNormal);
  vNormalWorld = (vec4(vNormalView, 0.) * viewMatrix).xyz;
  vWorld = (placed * vec4(position, 1.)).xyz;
  vPrint = uv;
  vDepth = -mvPosition.z;
  vIdentity = .05 + .95 * fract(sin(dot(vec4(placed[3].xyz, uSalt), vec4(12.99, 78.23, 37.72, 4.13))) * 4375.85);
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
layout(location = 1) out highp vec4 gSurface;
varying vec3 vNormalView, vNormalWorld, vWorld;
varying vec2 vPrint;
varying float vDepth;
flat varying float vIdentity;
uniform vec3 uColour, uGlowColour, uKeyDirection, uKeyTint, uShadeTint, uStarTint;
uniform float uGlow, uGloss, uHot, uFlat;
uniform int uLampsLit;
uniform vec4 uLampAt[LAMPS];
uniform vec3 uLampColour[LAMPS];
#ifdef PRINTED
uniform sampler2D uPrint;
#endif
${NOISE}
void main() {
  vec3 base = uColour;
  #ifdef PRINTED
    vec4 print = texture2D(uPrint, vPrint);
    base *= print.rgb;
  #endif
  vec3 n = normalize(vNormalWorld), nv = normalize(vNormalView);
  if (!gl_FrontFacing) { n = -n; nv = -nv; }
  // Speckle: edges between tones break up like sprayed paint.
  float grain = hash3(floor(vWorld * 110.) + 7.) - .5;
  // An edge between tones lies across a face that curves. A flat face has none: it is one tone all over, and
  // speckled it would be snow. So the speckle is only as strong as the face is curved, and a flat one
  // goes from tone to tone all at once, over a few degrees of the light's swing.
  float curved = clamp(length(fwidth(n)) * 40., 0., 1.), speck = grain * curved, soft = .12 * (1. - curved);
  float facing = dot(n, uKeyDirection);
  float shadow = smoothstep(.35, .65, getShadowMask());
  float lit = smoothstep(-soft, .03 + soft, facing + speck * .07 - .1) * shadow;
  float full = smoothstep(-soft, .03 + soft, facing + speck * .06 - .4);
  vec3 colour = base * mix(uShadeTint, uKeyTint * mix(.86, 1., full), lit);
  // Starlight from the window, when a star fills it: comes from ahead and above.
  colour += base * uStarTint * smoothstep(.12 - soft, .16 + soft, dot(n, normalize(vec3(0., .75, -.65))) + speck * .1);
  for (int i = 0; i < LAMPS; i++) {
    if (i >= uLampsLit) break;
    vec3 to = uLampAt[i].xyz - vWorld;
    float reach = length(to) / uLampAt[i].w;
    if (reach >= 1.) continue;
    float f = (1. - reach) * (1. - reach) * (.35 + .65 * max(dot(n, normalize(to)), 0.)) * 3.2;
    f = f * .55 + (floor(f * 3.) + smoothstep(.42, .58, fract(f * 3.) + grain * .1)) / 3. * .45;
    colour += (base * .85 + .05) * uLampColour[i] * f;
  }
  vec3 eye = normalize(cameraPosition - vWorld);
  float shine = dot(n, normalize(uKeyDirection + eye));
  colour += uGloss * smoothstep(.965, .972, shine) * shadow * vec3(1., .96, .86) * .55;
  colour = mix(colour, base, uFlat);
  #ifdef PRINTED
    colour = mix(colour, uGlowColour * (print.rgb * .8 + .32), uGlow); // light comes through the print
  #else
    colour = mix(colour, uGlowColour, uGlow);
  #endif
  colour = mix(colour, colour * 1.24 + vec3(.17, .11, .03), uHot);
  #ifdef DECAL
    // Printed straight onto the part beneath: blends, and leaves its outline facts alone.
    gl_FragColor = vec4(colour, print.a);
    gSurface = vec4(0.);
  #else
    gl_FragColor = vec4(colour, 1.);
    // An identity above 1 asks for a pale outline: the part has the keyboard's attention.
    gSurface = vec4(nv.xy * .5 + .5, vIdentity + step(.8, uHot), vDepth);
  #endif
}`;

export class Look {
  /**
   * @param {object} o
   * @param {string} o.ink    outline colour
   * @param {string} o.key    tint of the warm key light
   * @param {string} o.shade  tint of everything the key light misses
   * @param {number[]} o.from direction the key light comes from
   * @param {number} o.lamps  how many lamps will be reserved with lamp()
   */
  constructor({ ink, key, shade, from, lamps }) {
    if (lamps > MAX_LAMPS) throw new Error(`At most ${MAX_LAMPS} lamps`);
    this.lampCount = lamps;
    const colour = (hex) => new THREE.Color(hex);
    this.ink = colour(ink);
    this.cabin = new THREE.Scene(); // painted, inked, shadowed
    this.glass = new THREE.Scene(); // drawn between the sky and the cabin
    this.halo = new THREE.Scene(); // lamp halos, drawn over everything
    this.print = new Set(); // canvas textures, for disposal
    this.lamps = [];
    this.salt = 0;
    this.reckon = { ball: new THREE.Sphere(), sight: new THREE.Frustum(), m: new THREE.Matrix4() };
    this.shared = {
      uKeyDirection: { value: new THREE.Vector3(...from).normalize() },
      uKeyTint: { value: colour(key) },
      uShadeTint: { value: colour(shade) },
      uStarTint: { value: new THREE.Color(0, 0, 0) },
      uLampsLit: { value: 0 },
      uLampAt: { value: Array.from({ length: lamps }, () => new THREE.Vector4(0, 0, 0, 0.001)) },
      uLampColour: { value: Array.from({ length: lamps }, () => new THREE.Color(0, 0, 0)) },
    };
    const sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.position.copy(this.shared.uKeyDirection.value).multiplyScalar(18).add(new THREE.Vector3(0, 0, -9));
    sun.target.position.set(0, 0, -9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 40 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.012;
    sun.shadow.radius = 0.6;
    this.sun = sun;
    this.cabin.add(sun, sun.target);
  }

  /**
   * A paint. `print` is a canvas texture, `glow` lights it from within, `flat` ignores light, and
   * `decal` makes the print lettering on whatever is behind it.
   */
  paint(colour, { print = null, glow = 0, glowColour = '#ffffff', gloss = 0, flat = 0, decal = false, side = THREE.FrontSide } = {}) {
    const material = new THREE.ShaderMaterial({
      lights: true,
      side,
      transparent: decal,
      depthWrite: !decal,
      defines: { LAMPS: this.lampCount, ...(print && { PRINTED: 1 }), ...(decal && { DECAL: 1 }) },
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        ...this.shared,
        uColour: { value: new THREE.Color(colour) },
        uGlowColour: { value: new THREE.Color(glowColour) },
        uGlow: { value: glow }, uGloss: { value: gloss }, uFlat: { value: flat },
        uHot: { value: 0 }, uSalt: { value: (this.salt = (this.salt + 0.6180339) % 7) },
        uPrint: { value: print },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    if (print) this.print.add(print);
    return material;
  }

  /** Adds a painted mesh to a parent (the cabin by default). */
  mesh(geometry, paint, { at = [0, 0, 0], turn = [0, 0, 0], on = this.cabin, cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(geometry, paint);
    m.position.set(...at);
    m.rotation.set(...turn);
    m.castShadow = cast;
    m.receiveShadow = receive;
    on.add(m);
    return m;
  }

  group({ at = [0, 0, 0], turn = [0, 0, 0], on = this.cabin } = {}) {
    const g = new THREE.Group();
    g.position.set(...at);
    g.rotation.set(...turn);
    on.add(g);
    return g;
  }

  /** Reserves a light that nearby paint responds to, centred on `anchor`. Returns a dimmer. */
  lamp(anchor, colour, reach) {
    if (this.lamps.length >= this.lampCount) throw new Error('More lamps than this look was built for');
    const lamp = { anchor, tint: new THREE.Color(colour), reach, level: 0 };
    this.lamps.push(lamp);
    return (level) => (lamp.level = level);
  }

  /** Hands the lit lamps, and only those, to the paint. Called once a frame. */
  light(camera = null) {
    const { uLampAt, uLampColour, uLampsLit } = this.shared, { ball, sight, m } = this.reckon, at = ball.center;
    if (camera) sight.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    for (const l of this.lamps) {
      if (l.level < 0.01) continue;
      l.anchor.getWorldPosition(at);
      ball.radius = l.reach;
      if (camera && !sight.intersectsSphere(ball)) continue; // its light falls on nothing in view
      uLampAt.value[n].set(at.x, at.y, at.z, l.reach);
      uLampColour.value[n++].copy(l.tint).multiplyScalar(l.level);
    }
    uLampsLit.value = n;
  }

  dispose() {
    for (const scene of [this.cabin, this.glass, this.halo]) disposeScene(scene);
    for (const t of this.print) t.dispose();
    this.sun.dispose();
  }
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat()) m?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  scene.clear();
}
