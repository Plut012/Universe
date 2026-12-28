// The jump, as seen from inside it: blades of light streaming back along the walls of a tunnel that
// runs from the star behind to the star ahead. All of it is painted, and none of it is real; the
// stars seen through it are, and they move as they truly would.
//
// Outbound jumps are cool and twisted a little differently each time. The way home is gold, straight,
// and ringed with hoops, so it is known at a glance.
import * as THREE from 'three';
import { NOISE } from '../look/noise.glsl.js';
import { RAY_VERTEX } from './cells.js';

const FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform vec3 uWay, uU, uV, uPale, uMid, uDeepTone;
uniform vec4 uOwn; // this jump's own numbers, each 0..1
uniform float uGo, uFlow, uHome, uPop, uGrain, uHoops, uOpen;
${NOISE}
float cut(float at, float x) { float w = fwidth(x) * .75 + .002; return smoothstep(at - w, at + w, x); }

// One sheet of blades on a tunnel wall \`wall\` wide. Returns how much of this pixel a blade covers.
float blades(float s, float turn, float wall, float lanes, float pace, float often, float salt, float speck) {
  float along = s * wall * .22 + uFlow * pace;
  float lane = turn * lanes + s * wall * (uOwn.x - .5) * 1.2 * (1. - uHome);
  float which = floor(lane), across = abs(fract(lane) - .5) * 2.;
  along += hash3(vec3(which, salt, 1.)) * 7.;
  float cell = floor(along), at = fract(along);
  float lot = hash3(vec3(which, cell, salt));
  float reach = mix(.3, .95, hash3(vec3(cell, which, salt + 3.))) * (.2 + .8 * uGo);
  float body = at / reach; // 0 at the head, 1 at the tail
  float wide = (.06 + .22 * pow(hash3(vec3(which, cell, salt + 7.)), 2.)) * pow(max(1. - body, 0.), .8) * smoothstep(0., .03, body);
  return step(lot, often * uGo) * step(body, 1.) * (1. - cut(wide, across + speck * .08));
}

void main() {
  vec3 d = normalize(vRay);
  float c = dot(d, uWay), sine = sqrt(max(1. - c * c, 1e-6));
  float s = c / sine; // how far down the tunnel this line of sight meets a wall one unit out
  float turn = atan(dot(d, uV), dot(d, uU)) / 6.2831853;
  vec3 grainAt = floor(d * uGrain);
  float speck = hash3(grainAt) - .5, dot_ = hash3(grainAt + 5.);
  // The far ends of the tunnel stay open: the star ahead must be seen, and the one behind.
  float open = smoothstep(uOpen, uOpen * 2.2, sine);

  vec4 colour = vec4(0.);
  // A stipple of light, thickest round the way ahead.
  float veil = uGo * (.02 + .2 * smoothstep(.2, 1., c) * smoothstep(.75, .2, sine)) * open;
  colour = mix(colour, vec4(uDeepTone, 1.), step(dot_, veil));
  // Hoops, on the way home: the same distance apart, coming steadily.
  if (uHoops > 0.) {
    float hoop = fract(s * .22 + uFlow * .35);
    float line = (1. - cut(.014, abs(hoop - .5))) * open * step(.5, uHoops);
    colour = mix(colour, vec4(uMid, 1.), line);
  }
  float far = blades(s, turn, 3.2, 40. + floor(uOwn.y * 14.), .45, .5, 1., speck) * open;
  colour = mix(colour, vec4(uDeepTone, 1.), far);
  float mid = blades(s, turn + .37, 1.7, 24. + floor(uOwn.z * 8.), .8, .42, 2., speck) * open;
  colour = mix(colour, vec4(uMid, 1.), mid);
  float near = blades(s, turn + .71, 1., 13. + floor(uOwn.w * 5.), 1.5, .3, 3., speck) * open;
  colour = mix(colour, vec4(uPale, 1.), near);

  // Arriving: one ring of light runs out from ahead and is gone.
  if (uPop > 0.) {
    float out_ = acos(clamp(c, -1., 1.)), front = (1. - uPop) * 2.6;
    float ring = (1. - smoothstep(.0, .05 + .2 * (1. - uPop), abs(out_ - front))) * uPop;
    colour = mix(colour, vec4(uPale, 1.), step(dot_, ring * 1.6 + uPop * uPop * .12 * step(out_, front)));
  }
  if (colour.a < .004) discard;
  gl_FragColor = colour;
}`;

const hex = (h) => new THREE.Color(h);
// Outbound: three cool families, chosen by the jump's own number. [pale, mid, deep]
const OUT = [['#e4f3ff', '#6fb0ff', '#2a4fb8'], ['#eaeaff', '#9c8cff', '#3d2fa6'], ['#e2fbf4', '#58cbc0', '#1d6f8a']];
const HOME = ['#fff6d2', '#ffbe55', '#b2561c'];

export class Tunnel {
  constructor(scene) {
    const v3 = () => ({ value: new THREE.Vector3() });
    this.uniforms = { uWay: { value: new THREE.Vector3(0, 0, -1) }, uU: v3(), uV: v3(), uPale: { value: hex('#fff') }, uMid: { value: hex('#fff') }, uDeepTone: { value: hex('#fff') },
      uOwn: { value: new THREE.Vector4() }, uGo: { value: 0 }, uFlow: { value: 0 }, uHome: { value: 0 }, uPop: { value: 0 }, uGrain: { value: 900 }, uHoops: { value: 0 }, uOpen: { value: 0.1 } };
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: RAY_VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: THREE.BackSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2; // behind the stars it runs between
    scene.add(this.mesh);
    this.pale = this.uniforms.uPale.value;
  }

  /**
   * @param way    unit vector along the trip
   * @param go     0..1, how hard the ship is going
   * @param pace   how fast the walls stream, for this frame
   * @param own    four numbers of this jump's own; leave out to keep the last jump's colours
   */
  show({ way, go, pace, home, hoops, own, open, dt }) {
    const u = this.uniforms;
    u.uWay.value.copy(way);
    u.uU.value.set(0.3, 1, 0.2).cross(way).normalize();
    u.uV.value.crossVectors(way, u.uU.value);
    u.uGo.value = go;
    u.uFlow.value = (u.uFlow.value + pace * dt) % 4096;
    u.uHome.value = home ? 1 : 0;
    u.uHoops.value = hoops;
    u.uOpen.value = open;
    if (own) {
      u.uOwn.value.set(...own);
      const tones = home ? HOME : OUT[Math.floor(own[0] * 2.999)];
      u.uPale.value.set(tones[0]); u.uMid.value.set(tones[1]); u.uDeepTone.value.set(tones[2]);
    }
    this.mesh.visible = go > 0.002 || hoops > 0.002 || u.uPop.value > 0.002;
  }

  /** The ring of light on arrival, 1 fading to 0. */
  set pop(v) { this.uniforms.uPop.value = v; if (v > 0.002) this.mesh.visible = true; }
  get pop() { return this.uniforms.uPop.value; }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
