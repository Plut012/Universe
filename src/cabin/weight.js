// Her weight, as whoever is aboard has it: pressed into the seat, thrown forward, pulled aside; the head leaning a little against
// a turn as it starts and again as it is checked; and the jets that turn her, where a window happens to look at them.
//
// Everything comes from what the flight says is truly pushing her: `flight.felt` for the seat, `flight.twist` for the lean, `flight.jets`
// and `twist` for the plumes. Nothing here looks at a lever, so at a steady speed the seat has let go, however far the throttle is open.
// How much of it there is: `cabin.pushFelt` and `cabin.turnFelt` in the tuning.
import * as THREE from 'three';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { BAY } from './shell.js';

const clamp = (v, most) => Math.min(most, Math.max(-most, v));
/** How far the head gives, in the cabin's lengths (an instrument on the dash is about 0.8 across), for each unit of push, and at most. */
const SEAT = { back: [0.9, 0.5], aside: [0.3, 0.2], up: [0.2, 0.12] };
/** The same for a turn: for each radian a second squared, and at most. */
const LEAN = { aside: [0.24, 0.12], up: [0.11, 0.09], tilt: [0.007, 0.008] };

export function buildWeight({ look, flight }) {
  const spring = (speed, ratio) => new Spring(0, { speed, ratio });
  const seat = { back: spring(5, 0.45), aside: spring(4, 0.6), up: spring(4, 0.6) }, lean = { aside: spring(6, 0.5), up: spring(6, 0.5), tilt: spring(6, 0.5) };

  // The jets: one either side of the bow, blowing up past the corners of the forward glass, which push the nose the other way; and one at the wing tip,
  // up or down, for a tilt. Those that raise the nose are under her, where no window looks.
  const plumes = [[[-4.3, -3.75, -12.9], [0, 0, 0.8], ([, yaw]) => yaw], [[4.3, -3.75, -12.9], [0, 0, -0.8], ([, yaw]) => -yaw], [null, [0, 0, 0], ([, , roll]) => -roll], [null, [Math.PI, 0, 0], ([, , roll]) => roll]].map(([at, turn, push]) => {
    const paint = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uLevel: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vAt; void main(){ vAt = vec2(position.x, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // Flat, like everything here: a pale core and a greyer edge, ragged, thinning as it goes.
      fragmentShader: `varying vec2 vAt; uniform float uLevel, uTime;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 4375.5); }
        float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
        void main(){
          float n = soft(vec2(vAt.x * 7., vAt.y * 5. - uTime * 26.)) * .65 + .35 * soft(vec2(vAt.x * 19. + 7., vAt.y * 14. - uTime * 40.)), wide = (.04 + .36 * vAt.y) * (.45 + .95 * n), far = vAt.y / (.45 + .55 * uLevel);
          if (abs(vAt.x) > wide || far + .35 * n > 1.) discard;
          float core = step(abs(vAt.x), wide * .5) * step(far + .3 * n, .62);
          gl_FragColor = vec4(mix(vec3(.66, .74, .77), vec3(.95, .97, .94), core), (.3 + .4 * core) * min(1., uLevel * 1.6));
        }` });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), paint), holder = look.group({ on: look.glass, turn: [0, at ? 0 : BAY, 0] });
    mesh.position.set(...(at ?? [4.75, 0.95, -30.2])); // the wing tip, where its red light is
    mesh.rotation.set(...turn); mesh.scale.setScalar(at ? 3 : 4); mesh.visible = false; mesh.renderOrder = -1;
    holder.add(mesh);
    return { mesh, push, level: 0 };
  });
  let t = 0;

  return {
    /** How the head sits, in the ship's own frame: aside (right), up, back; and `tilt`, in radians. `calm` is for whoever asked for less motion. */
    at: { aside: 0, up: 0, back: 0, tilt: 0 },
    /** What it is doing, for tools and tests. */
    read: () => ({ back: seat.back.value, aside: seat.aside.value, up: seat.up.value, lean: [lean.aside.value, lean.up.value, lean.tilt.value], plumes: plumes.map((p) => p.level) }),
    update(dt, calm) {
      const { felt: [right, up, back], twist: [pitch, yaw, roll] } = flight, flown = flight.phase === 'cruise', { pushFelt, turnFelt } = tuning.cabin;
      const give = ([k, most], v) => (flown ? clamp(-v * k, most) : 0);
      // In a jump the whole ship is thrown, and nothing says how hard: that one is invented.
      seat.back.target = flight.phase === 'jumping' ? 0.9 : give(SEAT.back, back) * pushFelt;
      // `felt` is the push, and `back` in it points aft: pushed forward, she leaves you behind.
      seat.aside.target = give(SEAT.aside, right) * pushFelt; seat.up.target = give(SEAT.up, up) * pushFelt;
      lean.aside.target = give(LEAN.aside, yaw) * turnFelt; lean.up.target = give(LEAN.up, pitch) * turnFelt; lean.tilt.target = -give(LEAN.tilt, roll) * turnFelt;
      for (const s of [...Object.values(seat), ...Object.values(lean)]) s.update(dt);
      const k = calm ? 0.2 : 1, l = calm ? 0 : 1;
      Object.assign(this.at, { back: seat.back.value * k, aside: seat.aside.value * l + lean.aside.value * l, up: seat.up.value * l + lean.up.value * l, tilt: lean.tilt.value * l });
      t += dt;
      for (const p of plumes) {
        const want = flown && flight.jets.firing && p.push(flight.twist) > 0.1 ? Math.min(1, 0.35 + p.push(flight.twist)) : 0;
        p.level += (want * Math.min(1, turnFelt) - p.level) * (1 - Math.exp(-dt / (want > p.level ? 0.04 : 0.16)));
        p.mesh.visible = p.level > 0.03;
        if (p.mesh.visible) { p.mesh.material.uniforms.uLevel.value = p.level; p.mesh.material.uniforms.uTime.value = calm ? 0 : t % 60; }
      }
    },
  };
}
