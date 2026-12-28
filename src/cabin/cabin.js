// The cabin: one room you sit in, looking left, forward and right. It only reads the ship and the
// flight; no instrument here keeps a state of its own.
//
//   const cabin = makeCabin(stage, { ship, flight, sky });   // then stage.enter(() => cabin), or return it from a maker
//   cabin.look('left' | 'forward' | 'right');
//
// `sky` is whatever draws outside (follow, render, dispose); the cabin disposes of it when it goes.
// `light`, if given, is a function returning the star's light as { direction, colour, strength },
// which is what `makeSpace(...).light` holds: direction a unit vector towards the light in the
// cabin's own frame (-Z ahead, +Y up), colour [r, g, b] or a THREE.Color, strength 0 in the dark
// to 1 or a little more close to a fierce star. Without it the cabin works the light out from flight.view.
// `log` is the list of places already visited, oldest first: { name, ly, note? }.
import * as THREE from 'three';
import { Look } from '../look/look.js';
import { printed, scatter } from '../look/print.js';
import { Spring } from '../controls/motion.js';
import { tint } from '../sky/catalogue.js';
import { turned } from '../world/near-star.js';
import { wander } from '../world/random.js';
import { tuning } from '../tuning.js';
import { paints } from './kit.js';
import { BAY, WALL, buildShell } from './shell.js';
import { buildForward } from './forward.js';
import { buildLeft } from './left.js';
import { buildRight } from './right.js';

const DOME = new THREE.Vector3(0.06, 0.58, 0.81).normalize(); // the cabin's own lamp, above and behind the head
const DOME_TINT = new THREE.Color('#ffe9c6'), SHADE = new THREE.Color('#565a7a');
const WAYS = { left: 1, forward: 0, right: -1 };
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/** The star's light, from what the flight says is outside, in the cabin's own frame. Estimated for the eye, not physical. */
export function lightFrom(view) {
  const { star } = view, facts = star.facts;
  const near = (2.2 * Math.sqrt(facts.temperature / 5772)) / star.distance;
  const [qx, qy, qz, qw] = view.heading;
  return { direction: turned(star.direction, [-qx, -qy, -qz, qw]), colour: tint(facts.colour ?? 0.65), strength: Math.min(1.6, near) * (1 + 0.8 * clamp((view.flare - 0.3) / 0.7)) };
}

export function makeCabin(stage, { ship, flight, sky, light = null, log = [{ name: 'Sun', ly: 0, note: 'home port' }] }) {
  const paint = new Look({ ink: '#17100f', key: '#ffe9c6', shade: '#565a7a', from: DOME.toArray(), lamps: 9 });
  const P = paints(paint), env = { look: paint, P, stage, ship, flight };
  const sun = paint.sun, centre = new THREE.Vector3(0, 0, -5);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.copy(centre);

  const shell = buildShell(env);
  const forward = buildForward(env);
  const left = buildLeft(env, shell.bays.left);
  const right = buildRight(env, shell.bays.right, log);
  const chartLight = paint.lamp(forward.chart.group, '#7fd6cc', 3.4);

  // Near things are drawn first, so the costly paint is not laid down and then painted over.
  // (Left alone, three.js orders by paint before distance.) The seat never moves far, so once will do.
  paint.cabin.updateMatrixWorld(true);
  const middle = new THREE.Vector3();
  paint.cabin.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.renderOrder) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const ball = o.geometry.boundingSphere;
    o.renderOrder = 1 + Math.round(middle.copy(ball.center).applyMatrix4(o.matrixWorld).length() * 3 + ball.radius * 2);
  });

  // Soot on the glass, in front of the sky and behind everything else.
  let scorch = 0;
  const soot = printed(15, 6.4, (pen, w, h) => {
    const r = scatter(19);
    pen.globalAlpha = 0.05; pen.fillStyle = '#dff2f2';
    for (const x of [3.6, 4.3, 9.6]) { pen.beginPath(); pen.moveTo(x, h); pen.lineTo(x + 0.35, h); pen.lineTo(x + 2.6, 0); pen.lineTo(x + 2.25, 0); pen.fill(); }
    for (let i = 0; i < scorch * 22; i++) {
      const x = r(0, w), y = h - r(0, 1) ** 2 * h * 0.85, l = r(0.5, 2.4), lean = r(-0.3, 0.3);
      pen.globalAlpha = r(0.1, 0.3);
      for (let k = 0; k < 4; k++) pen.line([[x + k * 0.05, y], [x + lean + k * 0.07, y - l * (1 - k * 0.18)]], r(0.03, 0.12), '#0c0a0a');
    }
    pen.globalAlpha = 1;
  }, { density: 48 });
  const sootPaint = new THREE.MeshBasicMaterial({ map: soot, transparent: true, depthTest: false, depthWrite: false });
  for (const side of [0, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(15, 6.4), sootPaint), holder = new THREE.Group();
    pane.position.set(0, 1.9, -WALL - 0.1);
    holder.rotation.y = side * BAY;
    holder.add(pane);
    paint.glass.add(holder);
  }
  paint.print.add(soot);

  const off = [
    ship.on('scorched', ({ by }) => { scorch = Math.min(4, scorch + (by === 'trip' ? 1.5 : 0.6)); soot.redraw(); left.scorched(scorch); }),
    ship.on('creak', ({ stress }) => { kick = Math.min(1, kick + 0.4 + stress * 0.5); }),
    ship.on('tripped', () => { kick = 1.6; }),
    flight.on('arrived', ({ system }) => { if (system.id !== 'sun') log.push({ name: system.name, ly: system.ly }); }),
    flight.on('home', ({ towed }) => log.push({ name: 'Sun', ly: 0, note: towed ? 'towed home' : 'home' })),
  ];

  const gaze = new Spring(0, { speed: 6.5, ratio: 0.86 });
  const sway = { x: new Spring(0, { speed: 3.4, ratio: 0.07 }), y: new Spring(0, { speed: 3.4, ratio: 0.07 }) };
  const sense = { dt: 0, t: 0, r: ship.readings, w: ship.warnings, view: flight.view, reach: [], power: 1, pulse: 0, aligned: false, calm: false, swing: { x: 0, y: 0 }, tremble: () => 0 };
  const was = { heading: [...flight.view.heading], key: new THREE.Vector3(), reachIn: 0 };
  const lit = { key: DOME.clone(), tint: new THREE.Color(), shade: new THREE.Color(), star: new THREE.Color(), warm: new THREE.Color(), d: new THREE.Vector3() };
  let kick = 0, power = 1, shakeNow = 0, where = 'forward';
  const view = { pitch: -0.012, yaw: 0, fov: 45, width: 13.7, reach: 9.3, at: [0, 0, 0] };

  function shine(dt, s) {
    const from = light?.() ?? lightFrom(s.view), list = (v) => v.toArray?.() ?? v;
    const d = lit.d.set(...list(from.direction));
    // Light comes in through the glass: from ahead, the sides, above, and up from under the nose when
    // she is low over a star. Behind there is hull. Close in, the star takes over from the cabin's own lamp.
    const strength = from.strength * clamp(0.75 - d.z * 0.9, 0.1, 1);
    d.y = Math.max(d.y, -0.4); d.z = Math.min(d.z, -0.3); d.normalize();
    const dome = tuning.cabin.domeLight * power, t = clamp((strength - 0.3) / 0.6), share = t * t * (3 - 2 * t);
    lit.star.setRGB(...list(from.colour));
    lit.key.copy(DOME).lerp(d, share).normalize();
    lit.tint.copy(DOME_TINT).multiplyScalar(dome).lerp(lit.shade.copy(lit.star).multiplyScalar(Math.min(1.2, 0.55 + strength * 0.55)), share);
    // What the key misses: cool at rest; in a dive, the star's own colour thrown back off everything.
    lit.shade.copy(SHADE).multiplyScalar((0.45 + 0.55 * dome) * (1 - 0.5 * share)).add(lit.warm.copy(lit.star).multiplyScalar(0.1 * strength * share + 0.03 * strength))
      .add(lit.warm.copy(DOME_TINT).multiplyScalar(0.06 * dome * share));
    const u = paint.shared;
    u.uKeyDirection.value.copy(lit.key);
    u.uKeyTint.value.copy(lit.tint);
    u.uShadeTint.value.copy(lit.shade);
    u.uStarTint.value.copy(lit.star).multiplyScalar(0.14 * Math.min(1, from.strength) * clamp(-d.z));
    sun.position.copy(lit.key).multiplyScalar(24).add(centre);
    if (lit.key.distanceTo(was.key) < 0.004) return false;
    was.key.copy(lit.key);
    return true;
  }

  const cabin = {
    sky, forward, left, right, shell, log,
    parts: { ...forward.parts, ...left.parts, ...right.parts },
    /** Turns the head: 'left', 'forward' or 'right'. `atOnce` skips the movement. */
    gaze(way, atOnce = false) { where = way in WAYS ? way : 'forward'; gaze.target = WAYS[where]; if (atOnce) gaze.set(gaze.target); },
    get looking() { return where; },
    state: () => ({ looking: where, turned: gaze.value, power, scorch, log: log.map((e) => e.name), target: flight.target?.id ?? null, ...forward.read() }),
    view(s) {
      const g = gaze.value, side = Math.abs(g), k = s.calm.matches ? 0.2 : 1, shake = shakeNow * tuning.cabin.shake * k;
      view.yaw = (g * tuning.cabin.lookDegrees * Math.PI) / 180;
      // The head dips a little as it comes round, and leans towards what it looks at.
      view.pitch = -0.042 + 0.022 * side - 0.035 * Math.sin(Math.PI * Math.min(1, side));
      view.width = 13.7 + 0.8 * side;
      view.at[0] = -g * 0.6 + wander(sense.t * 9, 3, 1) * shake * 0.07;
      view.at[1] = wander(sense.t * 11, 3, 2) * shake * 0.07 - kick * 0.03 * Math.sin(sense.t * 40);
      view.at[2] = -0.5 * side;
      return view;
    },
    update(dt, t) {
      const s = sense, r = ship.readings;
      Object.assign(s, { dt, t, r, w: ship.warnings, view: flight.view, calm: stage.calm.matches });
      if ((was.reachIn -= dt) <= 0) { s.reach = flight.reach(); was.reachIn = 0.2; }
      // Lamps live on the bus: they dim as it sags, and gutter when it is nearly gone.
      const fed = clamp((r.bus - 0.1) / 0.62) ** 1.4, gutter = r.bus < 0.6 && !s.calm ? 1 - (0.6 - r.bus) * 1.5 * (0.5 + 0.5 * wander(t * 14, 5, 1)) ** 2 : 1;
      power += (fed * gutter - power) * Math.min(1, dt * 12);
      s.power = power;
      s.pulse = 0.5 + 0.5 * Math.sin(t * 8.5);
      shakeNow = r.shake + kick * 0.5;
      kick = Math.max(0, kick - dt * 2.2);
      const tremor = (s.calm ? 0.3 : 1) * tuning.cabin.needleTremble * (r.shake + kick * 0.6);
      s.tremble = (i) => tremor * wander(t * 27, 11, i);

      // Loose things lag behind the ship's turning, and jump when she is shaken.
      const h = s.view.heading, [px, py, pz, pw] = was.heading;
      const turnY = dt > 0 ? (2 * (pw * h[1] - py * h[3] - pz * h[0] + px * h[2])) / dt : 0, turnX = dt > 0 ? (2 * (pw * h[0] - px * h[3] - py * h[2] + pz * h[1])) / dt : 0;
      was.heading = [...h];
      sway.x.target = clamp(turnY * 0.35, -0.6, 0.6) + s.tremble(41) * 1.5; sway.y.target = clamp(turnX * 0.35, -0.6, 0.6) + s.tremble(42) * 1.5;
      s.swing.x = s.calm ? 0 : sway.x.update(dt); s.swing.y = s.calm ? 0 : sway.y.update(dt);
      shell.hang.rotation.z = s.swing.x; shell.hang.rotation.x = s.swing.y;

      if (s.calm) gaze.set(gaze.target);
      const turning = !gaze.settled;
      gaze.update(dt);
      let moving = forward.update(dt, s);
      moving = left.update(dt, s) || moving;
      moving = right.update(dt, s) || moving;
      chartLight(0.42 * power);
      moving = shine(dt, s) || moving;
      return moving || turning || shakeNow > 0.01;
    },
    dispose() {
      for (const f of off) f();
      paint.dispose();
      sky.dispose();
    },
  };
  // The stage asks a cockpit for its `look` (the paint); the brief asks for cabin.look(way). Both
  // hold: `look` is the function, and reads everything else through to the paint behind it.
  cabin.look = Object.setPrototypeOf((way, atOnce) => cabin.gaze(way, atOnce), paint);
  return cabin;
}
