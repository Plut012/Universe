// The edges of a star, drawn on the glass: where its gas begins, where the scoop has all it can take, and where no ship lasts.
// Each is the outline of a ball that size round the star, exactly as the star's own edge would look if the star were that big. Far off
// they are rings round it; low down they are horizons under her.
//
//   Amber, dotted   fuel begins here. Drawn while she is above it.
//   Gold            the scoop is full from here down. Drawn while she is above it.
//   Red             death. Always drawn. It rises up the glass as she sinks, and it is never far under the gold.
//
// So: sink until the gold is gone, and keep the winged dot out of the red. That is exact, but for gravity: going straight at a place
// inside the red outline is going into the red. Bound that way, and near it, the red line thickens and beats.
//
//   The sill mark   a bar at the foot of the glass, when the next edge down is under the sill: the wider, the nearer it is to showing.
//   The intake      beads round the lower half of the sight's ring: how much is coming in. All of them lit and gold is all there is;
//                   red, she will be too low within moments.
// With a full tank only the red is left, and it is fainter: it is still there.
import * as THREE from 'three';
import { fromSeat } from './seat.js';
import { glassShows } from './shell.js';

const RAD = Math.PI / 180, BEADS = 13;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The edges are drawn from this many radii up with a full tank, and from anywhere with room in it. */
const NEAR = 6;
/** How long before the red she is warned, in seconds. */
const WARNED = 3;
export const EDGES = ['top', 'full', 'kill'];
const PAINT = [[1, 0.62, 0.2], [1, 0.86, 0.45], [1, 0.25, 0.16]], WIDE = [0.1, 0.13, 0.17];

const INKED = 'vec4 inked(float d, float w, vec3 c, float px){ float ink = 1. - smoothstep(w + .1, w + .1 + px * 1.5, d), lit = 1. - smoothstep(w - px, w + px, d); return vec4(mix(vec3(.1, .05, .03), c, lit), max(ink * .6, lit)); }';

/**
 * What to draw for a ship at `flight`, with no graphics: `rims`, for each of EDGES the angle from the star's middle to it in degrees and how plainly it shows;
 * `down`, the way to the star's middle; `into`, whether she is bound for the red, and `soon`, the seconds until she is there at this rate.
 */
export function edgesOf(flight) {
  const under = flight.beside ? null : flight.under;
  if (!under || !(under.top > 0)) return null;
  const { up, height, radius, into, seconds } = under, far = radius + height, down = [-up[0], -up[1], -up[2]], { fuel } = flight.ship.readings;
  const rim = (high) => Math.asin(Math.min(1, (radius + high) / far)) / RAD, kill = rim(under.kill), full = rim(under.full);
  // Close together they would be one thick line: from far off there is only the amber.
  const apart = smooth(0.2, 0.5, full - kill), wanted = smooth(0.97, 0.93, fuel), near = smooth(NEAR * radius, NEAR * radius * 0.7, height);
  const shows = { top: wanted, full: wanted * apart, kill: Math.max(wanted, 0.5 * near) * apart };
  return { down, far, height, soon: seconds, into, low: height <= under.kill,
    rims: EDGES.map((name) => ({ name, angle: rim(under[name]), level: height > under[name] ? shows[name] * smooth(0, 0.02, height / under[name] - 1) : 0 })) };
}

export function buildEdges({ stage, flight, group, unit, ringDegrees, put, onGlass }) {
  const uniforms = { uDown: { value: new THREE.Vector3(0, -1, 0) }, uSky: { value: new THREE.Vector3(0, 1, 0) }, uAngle: { value: [0, 0, 0] }, uLevel: { value: [0, 0, 0] }, uWide: { value: [...WIDE] } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12), new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vRay; void main(){ vRay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vRay; uniform vec3 uDown, uSky; uniform float uAngle[3], uLevel[3], uWide[3]; ${INKED}
      void main(){
        vec3 d = normalize(vRay); float c = dot(d, uDown), off = atan(length(cross(d, uDown)), c) * 57.29578, px = max(fwidth(off), .01);
        // Round the star from a fixed side of the sky, so that the dots stay with it when she turns.
        vec3 side = normalize(cross(uDown, uSky)), up = cross(side, uDown); float round_ = atan(dot(d, side), dot(d, up)) * 57.29578;
        vec4 sum = vec4(0.);
        for (int i = 0; i < 3; i++) {
          if (uLevel[i] < .01) continue;
          float w = uWide[i], away = abs(off - uAngle[i]);
          if (i == 0) { float s = sin(uAngle[0] / 57.29578), dots = max(12., floor(360. * s / 1.5 + .5)), step_ = 360. / dots; // whole dots, a degree and a half apart
            float along = (fract(round_ / step_) - .5) * step_ * s; away = length(vec2(max(0., abs(along) - .22), away)); }
          vec4 l = inked(away, w, i == 0 ? vec3(${PAINT[0]}) : i == 1 ? vec3(${PAINT[1]}) : vec3(${PAINT[2]}), px); l.a *= uLevel[i];
          sum = vec4(mix(sum.rgb, l.rgb, l.a / max(1e-4, l.a + sum.a * (1. - l.a))), l.a + sum.a * (1. - l.a));
        }
        if (sum.a < .01) discard; gl_FragColor = sum; }` }));
  ball.frustumCulled = false; ball.renderOrder = -1;
  group.add(ball);
  const piece = (w, h, own, fragment) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * unit, h * unit), new THREE.ShaderMaterial({ uniforms: { uSize: { value: new THREE.Vector2(w, h) }, uLevel: { value: 1 }, ...own }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'uniform vec2 uSize; varying vec2 vAt; void main(){ vAt = (uv - .5) * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vAt; uniform float uLevel; ${INKED} ${fragment}` }));
    group.add(mesh);
    return mesh;
  };
  const sill = piece(16, 2, { uHalf: { value: 1 }, uPaint: { value: new THREE.Vector3() } }, `uniform float uHalf; uniform vec3 uPaint; void main(){ float px = fwidth(vAt.y);
    float bar = length(vec2(max(0., abs(vAt.x) - uHalf), vAt.y)), notch = max(abs(vAt.x) * .8 + vAt.y - .62, -vAt.y); vec4 l = inked(min(bar, max(0., notch) + .12), .13, uPaint, px);
    gl_FragColor = vec4(l.rgb, l.a * uLevel); if (gl_FragColor.a < .01) discard; }`);
  const intake = piece(14, 14, { uFlow: { value: 0 }, uPaint: { value: new THREE.Vector3() } }, `uniform float uFlow; uniform vec3 uPaint; void main(){ float px = fwidth(vAt.y);
    float a = atan(vAt.x, -vAt.y) * 57.29578, i = clamp(floor(a / 11. + .5), -${(BEADS - 1) / 2}., ${(BEADS - 1) / 2}.), on = i * 11. / 57.29578, k = (i + ${(BEADS - 1) / 2}.) / ${BEADS}.;
    float lit = clamp((uFlow - k) * ${BEADS}., 0., 1.), d = length(vAt - vec2(sin(on), -cos(on)) * ${(ringDegrees + 1.05).toFixed(2)}); vec4 l = inked(d, mix(.1, .3, lit), mix(vec3(.9, .84, .7), uPaint, lit), px);
    gl_FragColor = vec4(l.rgb, l.a * uLevel * mix(.5, 1., lit)); if (gl_FragColor.a < .01) discard; }`);

  const shown = { all: 0, intake: 0, flow: 0, red: 0 };
  let last = null, mark = null;
  return {
    /** What is on the glass now, for tools and tests: see `edgesOf`; `sill` is the edge marked there, or null; `intake` how many of the beads are lit, 0 to 1, or null. */
    read: () => ({ edges: last, level: shown.all, sill: mark, warned: shown.red, intake: intake.visible ? shown.flow : null }),
    update(dt, s, { dir, power }) {
      const now = (last = edgesOf(flight)), ease = (k, to, rate) => { shown[k] += (to - shown[k]) * Math.min(1, dt * rate); };
      ease('all', now ? 1 : 0, 4);
      const warned = now && ((now.into && now.soon < WARNED * 2) || now.low);
      ease('red', warned ? 1 : 0, 9);
      ball.visible = !!now && shown.all > 0.02;
      sill.visible = false; mark = null;
      const beat = s.calm ? 1 : 0.65 + 0.35 * Math.sin(s.t * 11);
      if (ball.visible) {
        const down = fromSeat(now.down, s.view);
        uniforms.uDown.value.set(...down); uniforms.uSky.value.set(...fromSeat(Math.abs(now.down[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], s.view));
        now.rims.forEach(({ angle, level }, i) => { uniforms.uAngle.value[i] = angle; uniforms.uLevel.value[i] = level * shown.all * power * (i === 2 ? 0.85 + 0.15 * (1 - shown.red) - 0.35 * shown.red * (1 - beat) : 0.8); });
        uniforms.uWide.value[2] = WIDE[2] + 0.16 * shown.red;
        // The next edge down, where the glass stops short of it.
        const next = now.height < NEAR ? now.rims.findIndex((r) => r.level > 0.05) : -1, off = Math.acos(clamp(dir[0] * down[0] + dir[1] * down[1] + dir[2] * down[2], -1, 1)) / RAD;
        if (next >= 0 && off > now.rims[next].angle) {
          const a = off * RAD, turn = (off - now.rims[next].angle) * RAD, edge = dir.map((v, i) => (v * Math.sin(a - turn) + down[i] * Math.sin(turn)) / Math.max(1e-4, Math.sin(a)));
          if (!glassShows(edge)) {
            const at = onGlass(dir, edge), under = Math.acos(clamp(at[0] * edge[0] + at[1] * edge[1] + at[2] * edge[2], -1, 1)) / RAD, near = clamp(1 - under / 45);
            mark = { name: EDGES[next], under }; sill.visible = true;
            put(sill, at, Math.atan2(at[1] - dir[1], at[0] - dir[0]) + Math.PI / 2);
            sill.material.uniforms.uHalf.value = 0.8 + 5.5 * near ** 2; sill.material.uniforms.uPaint.value.set(...PAINT[next]);
            sill.material.uniforms.uLevel.value = now.rims[next].level * shown.all * power * (next === 2 && shown.red > 0.5 ? beat : 0.9);
          }
        }
      }
      const { flow, phase } = s.view, taking = phase === 'cruise' && flight.ship.readings.scoop && !flight.crossing;
      ease('intake', taking ? 1 : 0, taking ? 8 : 1.5); ease('flow', taking ? flow : 0, 10);
      intake.visible = shown.intake > 0.02;
      if (intake.visible) {
        const u = intake.material.uniforms, late = warned && now.soon < WARNED;
        put(intake, dir); u.uFlow.value = shown.flow >= 0.985 ? 1 : shown.flow; u.uLevel.value = shown.intake * power; u.uPaint.value.set(...PAINT[late || now?.low ? 2 : shown.flow >= 0.985 ? 1 : 0]);
      }
    },
  };
}
