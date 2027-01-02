// The edges of a star, drawn on the glass: where its gas begins, where the scoop has all it can take, and where no ship lasts.
// Each is the outline of a ball that size round the star, exactly as the star's own edge would look if the star were that big. Far off
// they are rings round it; low down they are horizons under her.
//
//   Amber, dotted   fuel begins here. Drawn while she is above it.
//   Gold            the scoop is full from here down. Drawn while she is above it.
//   Red             death. Always drawn. It rises up the glass as she sinks, and it is never far under the gold.
//
// The reckoner (reckoner.js) works them out and is what she is flown by. These are the same lines thrown on the star itself, as thin as they can be
// and still be there: they sweep round it as it locks on, bright for a moment, and then keep quiet, until she is bound for the red.
// With a full tank only the red is left.
import * as THREE from 'three';
import { fromSeat } from './seat.js';

const RAD = Math.PI / 180;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The edges are drawn from this many radii up with a full tank, and from anywhere with room in it. */
const NEAR = 6;
/** How long before the red she is warned, in seconds. */
const WARNED = 3;
export const EDGES = ['top', 'full', 'kill'];
const PAINT = [[1, 0.62, 0.2], [1, 0.86, 0.45], [1, 0.25, 0.16]], WIDE = [0.05, 0.055, 0.075];

const INKED = 'vec4 inked(float d, float w, vec3 c, float px){ float ink = 1. - smoothstep(w + .1, w + .1 + px * 1.5, d), lit = 1. - smoothstep(w - px, w + px, d); return vec4(mix(vec3(.1, .05, .03), c, lit), max(ink * .6, lit)); }';

/**
 * What to draw for a ship at `flight`, with no graphics: `rims`, for each of EDGES the angle from the star's middle to it in degrees and how plainly it shows;
 * `down`, the way to the star's middle; `into`, whether she is bound for the red, and `soon`, the seconds until she is there at this rate.
 */
export function edgesOf(flight) {
  const under = flight.quarry;
  if (!under || !(under.top > 0)) return null;
  const { up, height, radius, into, seconds } = under, far = radius + height, down = [-up[0], -up[1], -up[2]], { fuel } = flight.ship.readings;
  const rim = (high) => Math.asin(Math.min(1, (radius + high) / far)) / RAD, kill = rim(under.kill), full = rim(under.full);
  // Close together they would be one thick line: from far off there is only the amber.
  const apart = smooth(0.2, 0.5, full - kill), wanted = smooth(0.97, 0.93, fuel), near = smooth(NEAR * radius, NEAR * radius * 0.7, height);
  const shows = { top: wanted, full: wanted * apart, kill: Math.max(wanted, 0.5 * near) * apart };
  return { down, far, height, soon: seconds, into, low: height <= under.kill,
    rims: EDGES.map((name) => ({ name, angle: rim(under[name]), level: height > under[name] ? shows[name] * smooth(0, 0.02, height / under[name] - 1) : 0 })) };
}

export function buildEdges({ flight, group }) {
  const uniforms = { uDown: { value: new THREE.Vector3(0, -1, 0) }, uSky: { value: new THREE.Vector3(0, 1, 0) }, uAngle: { value: [0, 0, 0] }, uLevel: { value: [0, 0, 0] }, uWide: { value: [...WIDE] }, uSweep: { value: 1 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12), new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vRay; void main(){ vRay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vRay; uniform vec3 uDown, uSky; uniform float uAngle[3], uLevel[3], uWide[3], uSweep; ${INKED}
      void main(){
        vec3 d = normalize(vRay); float c = dot(d, uDown), off = atan(length(cross(d, uDown)), c) * 57.29578, px = max(fwidth(off), .01);
        // Round the star from a fixed side of the sky, so that the dots stay with it when she turns.
        vec3 side = normalize(cross(uDown, uSky)), up = cross(side, uDown); float round_ = atan(dot(d, side), dot(d, up)) * 57.29578;
        float swept = uSweep >= 1. ? 1. : step(round_ / 360. + .5, uSweep), head = uSweep >= 1. ? 0. : smoothstep(.06, 0., abs(round_ / 360. + .5 - uSweep)); if (swept + head < .01) discard;
        vec4 sum = vec4(0.);
        for (int i = 0; i < 3; i++) {
          if (uLevel[i] < .01) continue;
          float w = uWide[i], away = abs(off - uAngle[i]);
          if (i == 0) { float s = sin(uAngle[0] / 57.29578), dots = max(12., floor(360. * s / 1.5 + .5)), step_ = 360. / dots; // whole dots, a degree and a half apart
            float along = (fract(round_ / step_) - .5) * step_ * s; away = length(vec2(max(0., abs(along) - .22), away)); }
          vec4 l = inked(away, w, i == 0 ? vec3(${PAINT[0]}) : i == 1 ? vec3(${PAINT[1]}) : vec3(${PAINT[2]}), px); l.a *= uLevel[i] * max(swept, head) * (1. + head);
          sum = vec4(mix(sum.rgb, l.rgb, l.a / max(1e-4, l.a + sum.a * (1. - l.a))), l.a + sum.a * (1. - l.a));
        }
        if (sum.a < .01) discard; gl_FragColor = sum; }` }));
  ball.frustumCulled = false; ball.renderOrder = -1;
  group.add(ball);
  const shown = { all: 0, red: 0 };
  let last = null;
  return {
    /** What is on the glass now, for tools and tests: see `edgesOf`. */
    read: () => ({ edges: last, level: shown.all, warned: shown.red }),
    /** `lock`: how sure the reckoner is, 0 to 1. */
    update(dt, s, { power, lock }) {
      const now = (last = edgesOf(flight)), ease = (k, to, rate) => { shown[k] += (to - shown[k]) * Math.min(1, dt * rate); };
      ease('all', now && lock > 0.1 ? 1 : 0, 5);
      const warned = now && ((now.into && now.soon < WARNED * 2) || now.low);
      ease('red', warned ? 1 : 0, 9);
      ball.visible = !!now && shown.all > 0.02;
      const beat = s.calm ? 1 : 0.65 + 0.35 * Math.sin(s.t * 11);
      if (ball.visible) {
        const down = fromSeat(now.down, s.view), fresh = smooth(0.1, 0.5, lock) * (1 - smooth(0.9, 1, lock)); uniforms.uSweep.value = clamp(lock * 1.5 - 0.1);
        uniforms.uDown.value.set(...down); uniforms.uSky.value.set(...fromSeat(Math.abs(now.down[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], s.view));
        now.rims.forEach(({ angle, level }, i) => { uniforms.uAngle.value[i] = angle; uniforms.uLevel.value[i] = level * shown.all * power * ([0.3, 0.5, 0.55][i] + 0.4 * fresh + (i === 2 ? 0.4 * shown.red * beat : 0)); });
        uniforms.uWide.value[2] = WIDE[2] + 0.12 * shown.red;
      }
    },
  };
}
