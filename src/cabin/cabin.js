// The cabin: one room you sit in, looking left, forward and right. It only reads the ship and the
// flight; no instrument here keeps a state of its own.
//
//   const cabin = makeCabin(stage, { ship, flight, sky });   // then stage.enter(() => cabin), or return it from a maker
//   cabin.gaze('left' | 'forward' | 'right');
//
// `sky` is whatever draws outside (follow, render, dispose); the cabin disposes of it when it goes.
// `light`, if given, is a function returning the star's light as { direction, colour, strength },
// which is what `makeSpace(...).light` holds: direction a unit vector towards the light in the
// cabin's own frame (-Z ahead, +Y up), colour [r, g, b] or a THREE.Color, strength 0 in the dark
// to 1 or a little more close to a fierce star. Without it the cabin works the light out from flight.view.
// `log` is the list of places already visited, oldest first: { name, ly, note? }.
// `guide` (src/guide.js) works out the hint the tablet shows; without it the tablet has only its chart.
// `pilot` (src/pilot.js) steers, and turns the head with the right mouse button; without it the glass is only glass.
// `ledger` (src/world/ledger.js) is what she has recorded; without it the rack on the right stays empty.
// `sound`, if given, is { on, set(on) }: what the switch by the speaker works.
//
// What a star does to her is shown here and decided nowhere here: `cabin.harm` (harm.js) draws flicker, the burst lamp, smoke,
// the arcing cable, the crack and the soot from `ship.readings`; the shake and its slow heave come from `readings.shake` and
// `flight.view.depth`; the light from under the nose from `light().fire` and the fuel going in. `cabin.state().harm` says what shows.
// What her weight does to whoever is aboard is `cabin.weight` (weight.js).
import * as THREE from 'three';
import { Look } from '../look/look.js';
import { Spring } from '../controls/motion.js';
import { tint } from '../sky/catalogue.js';
import { lookFor } from '../space/star-look.js';
import { Stick } from '../pilot.js';
import { wander } from '../world/random.js';
import { tuning } from '../tuning.js';
import { paints } from './kit.js';
import { BAY, LIP, WALL, buildShell } from './shell.js';
import { buildForward } from './forward.js';
import { fromSeat, seatView } from './seat.js';
import { buildSight } from './sight.js';
import { buildSigns } from './signs.js';
import { buildTablet } from './tablet.js';
import { buildLeft } from './left.js';
import { buildRight } from './right.js';
import { buildHarm } from './harm.js';
import { buildWeight } from './weight.js';

const DOME = new THREE.Vector3(0.06, 0.58, 0.81).normalize(); // the cabin's own lamp, above and behind the head
const DOME_TINT = new THREE.Color('#ffe9c6'), SHADE = new THREE.Color('#565a7a');
const WAYS = { left: 1, forward: 0, right: -1 };
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/** The star's light in the cabin's own frame, from a view as seen from the seat, as `makeSpace(...).light` would give it. Estimated for the eye, not physical. */
export function lightFrom(view) {
  const { star } = view, facts = star.facts, look = lookFor(facts);
  const near = (2.2 * Math.sqrt(facts.temperature / 5772)) / star.distance, across = clamp((Math.asin(Math.min(1, 1 / star.distance)) - 0.2) / 0.25);
  return { direction: fromSeat(star.direction, view), colour: tint(facts.colour ?? 0.65), strength: Math.min(1.6, near) * (1 + 0.8 * clamp((view.flare - 0.3) / 0.7)),
    fills: across * across * (3 - 2 * across), shade: look.cast, glare: look.veil, flash: 0 };
}

export function makeCabin(stage, { ship, flight, sky, light = null, log = [{ name: 'Sun', ly: 0, note: 'home port' }], guide = null, pilot = null, sound = null, ledger = null }) {
  const paint = new Look({ ink: '#17100f', key: '#ffe9c6', shade: '#565a7a', from: DOME.toArray(), lamps: 11 }); // nine of her own, and two for the hologram
  const P = paints(paint), env = { look: paint, P, stage, ship, flight, guide, pilot, sound, sky, ledger };
  const sun = paint.sun, centre = new THREE.Vector3(0, 0, -5);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.copy(centre);

  const shell = buildShell(env);
  const forward = buildForward(env);
  const left = buildLeft(env, shell.bays.left);
  const right = buildRight(env, shell.bays.right, log);
  const sight = buildSight(env);
  const signs = buildSigns(env, (way) => cabin.gaze(way), () => where);
  const tablet = buildTablet(env);
  // The glass is steered by: a great pane behind everything, on every side.
  let stick = null;
  if (pilot) {
    const panes = paint.group(), body = paint.group();
    for (const side of [-1, 0, 1]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), new THREE.MeshBasicMaterial()), holder = paint.group({ on: panes, turn: [0, side * BAY, 0] });
      pane.position.set(0, side ? 6.7 : 8 - (WALL + 1.2) * Math.tan((LIP * Math.PI) / 180), -WALL - 1.2); // from just under the sill upwards
      pane.visible = false;
      holder.add(pane);
    }
    stick = stage.hands.add(new Stick({ name: 'Steering: drag on the glass, or arrow keys', body, hit: panes, pilot }));
  }

  // Near things are drawn first, so the costly paint is not laid down and then painted over.
  // (Left alone, three.js orders by paint before distance.) The seat never moves far, so once will do.
  paint.cabin.updateMatrixWorld(true);
  const middle = new THREE.Vector3();
  paint.cabin.traverse((o) => {
    if (!o.isMesh || !o.visible || o.material.transparent || o.renderOrder) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const ball = o.geometry.boundingSphere;
    o.renderOrder = 1 + Math.round(middle.copy(ball.center).applyMatrix4(o.matrixWorld).length() * 3 + ball.radius * 2);
  });

  const harm = buildHarm(env, { left }), weight = buildWeight(env), pencilY = shell.pencil.position.y;
  // The fire on her bow lights her from under the nose, and the gas going into the scoop glows amber there.
  const underNose = paint.lamp(paint.group({ at: [0, -3.4, -11.2] }), '#ffffff', 7), fireTint = paint.lamps.at(-1).tint, AMBER = new THREE.Color('#ffb545');
  const off = [
    ship.on('creak', ({ stress }) => { kick = Math.min(1, kick + 0.4 + stress * 0.5); }),
    ship.on('hurt', ({ lost }) => { kick = Math.min(1.6, kick + 0.3 + lost * 3); }),
    ship.on('broke', () => { kick = Math.min(1.6, kick + 0.8); }),
    ship.on('scoop', ({ open }) => { kick = Math.min(1.6, kick + (open ? 0.45 : 0.3)); }),
    ship.on('full', () => { kick = Math.min(1.6, kick + 0.5); }),
    ship.on('destroyed', () => { kick = 1.6; }),
    flight.on('flare', () => { kick = 1.6; }),
    flight.on('arrived', ({ system, rough }) => { kick = Math.min(1.6, 1 + 0.6 * rough); if (system.id !== 'sun') log.push({ name: system.name, ly: system.ly }); }),
    flight.on('crossing', ({ on }) => { kick = Math.max(kick, on ? 0.5 : 0.9); }),
    flight.on('home', ({ towed, destroyed }) => {
      // A trip she did not come back from was never written down.
      if (destroyed) while (log.length > 1 && log.at(-1).ly !== 0) log.pop();
      else log.push({ name: 'Earth', ly: 0, note: towed ? 'towed home' : 'home' });
    }),
  ];

  const gaze = new Spring(0, { speed: 6.5, ratio: 0.86 });
  const sway = { x: new Spring(0, { speed: 3.4, ratio: 0.07 }), y: new Spring(0, { speed: 3.4, ratio: 0.07 }) };
  const sense = { dt: 0, t: 0, r: ship.readings, w: ship.warnings, view: seatView(flight.view), nose: flight.view.heading, reach: [], power: 1, pulse: 0, aligned: false, calm: false, swing: { x: 0, y: 0 }, tremble: () => 0 };
  const hung = { x: new Spring(0, { speed: 2.6, ratio: 0.3 }), y: new Spring(0, { speed: 2.6, ratio: 0.3 }) };
  const was = { heading: [...flight.view.heading], key: new THREE.Vector3(), reachIn: 0 };
  const lit = { key: DOME.clone(), tint: new THREE.Color(), shade: new THREE.Color(), star: new THREE.Color(), warm: new THREE.Color(), d: new THREE.Vector3() };
  let kick = 0, power = 1, shakeNow = 0, heave = 0, slide = 0, where = 'forward', hinted = null, lamp = { flicker: 1, dome: 1 };
  const hintable = { throttle: forward.parts.throttle, charge: forward.parts.charge, lever: forward.parts.lever };
  const view = { pitch: -0.012, yaw: 0, fov: 45, width: 13.7, reach: 9.3, at: [0, 0, 0] };

  function shine(dt, s) {
    const from = light?.() ?? lightFrom(s.view), list = (v) => v.toArray?.() ?? v;
    const d = lit.d.set(...list(from.direction)), fills = from.fills ?? 0, glare = from.glare ?? 0, flash = from.flash ?? 0;
    // Light comes in through the glass: from ahead, the sides, above, and up from under the nose when
    // she is low over a star. Behind there is hull.
    const open = clamp(0.75 - d.z * 0.9, 0.1, 1), strength = from.strength * open;
    d.y = Math.max(d.y, -0.4); d.z = Math.min(d.z, -0.3); d.normalize();
    // A star takes over from the cabin's own lamp when it is fierce, or when it fills the glass: then
    // the cabin is seen against it, in its colour, and only the lamps are still the ship's own.
    // The lamp overhead only dips when the others flicker: a whole cabin going dark and light is hard on the eyes.
    const dome = tuning.cabin.domeLight * power * (0.72 + 0.28 * lamp.flicker) * lamp.dome, t = Math.max(clamp((strength - 0.3) / 0.6), fills * open), share = t * t * (3 - 2 * t);
    // A glaring star's light stands in the sky all round it, so it comes down through the canopy
    // as well, and the ribs throw their shadows across the desk.
    d.x *= 1 + 0.6 * glare; d.y += 2 * glare * share; d.z += 0.35 * glare * share; d.normalize();
    lit.star.setRGB(...list(from.colour));
    lit.key.copy(DOME).lerp(d, share).normalize();
    lit.tint.copy(DOME_TINT).multiplyScalar(dome).lerp(lit.shade.copy(lit.star).multiplyScalar(Math.min(1.25, 0.8 + strength * 0.4) + flash), share);
    // What the key misses: cool at rest; in a dive, the star's own colour, deep, thrown back off everything.
    if (from.shade) lit.warm.setRGB(...list(from.shade)); else lit.warm.copy(lit.star);
    lit.shade.copy(SHADE).multiplyScalar((0.45 + 0.55 * dome) * (1 - share)).add(lit.warm.multiplyScalar(tuning.cabin.starShade * share + 0.03 * strength))
      .add(lit.warm.copy(DOME_TINT).multiplyScalar((0.05 + 0.09 * (1 - Math.min(1, strength))) * dome * share)) // an ember leaves her own lamp something to do.add(lit.warm.copy(lit.star).multiplyScalar(0.6 * flash));
    const u = paint.shared;
    u.uKeyDirection.value.copy(lit.key);
    u.uKeyTint.value.copy(lit.tint);
    u.uShadeTint.value.copy(lit.shade);
    // Under the nose: the fire's colour, and amber for the fuel going in. Both waver.
    const fire = clamp(from.fire ?? 0), flow = s.r.scoop ? s.r.fuelFlow : 0, waver = s.calm ? 1 : 0.8 + 0.2 * wander(s.t * 23, 9, 3);
    fireTint.copy(lit.star).lerp(AMBER, flow / (flow + fire + 1e-3));
    underNose(Math.min(1.1, fire * 0.85 + flow * 0.55) * waver);
    u.uStarTint.value.copy(lit.star).multiplyScalar((0.14 + 0.46 * share) * Math.max(Math.min(1, from.strength), 0.5 * fills) * clamp(-d.z)); // a star that fills the glass lights the desk from there
    sun.position.copy(lit.key).multiplyScalar(24).add(centre);
    if (lit.key.distanceTo(was.key) < 0.004) return false;
    was.key.copy(lit.key);
    return true;
  }

  const cabin = {
    sky, forward, left, right, shell, log, tablet, harm, weight,
    look: paint, sight,
    parts: { ...forward.parts, ...left.parts, ...right.parts, ...signs.parts, tablet: tablet.control.lens, stick },
    /** The one long jump home, or why not: 'fuel', 'home', 'busy', or null when she goes. */
    home: () => forward.home(),
    /** Turns the head: 'left', 'forward' or 'right'. `atOnce` skips the movement. */
    gaze(way, atOnce = false) { where = way in WAYS ? way : 'forward'; gaze.target = WAYS[where]; if (atOnce) gaze.set(gaze.target); },
    get looking() { return where; },
    state: () => ({ looking: where, turned: gaze.value, power, alight: sense.power, scorch: harm.state().soot, harm: harm.state(), log: log.map((e) => e.name), target: flight.target?.id ?? null, tablet: tablet.up, ...forward.read() }),
    view(s) {
      const g = gaze.value, side = Math.abs(g), k = s.calm.matches ? 0.2 : 1, shake = shakeNow * tuning.cabin.shake * k;
      view.yaw = (g * tuning.cabin.lookDegrees * Math.PI) / 180;
      // The head dips a little as it comes round, and leans towards what it looks at.
      view.pitch = -0.058 + 0.038 * side - 0.035 * Math.sin(Math.PI * Math.min(1, side));
      if (pilot) { view.yaw += pilot.look.yaw; view.pitch += pilot.look.pitch; }
      view.width = 13.7 + 0.8 * side;
      // Shaken: a quick buzz, and under it the slow heave of something heavy being thrown about. Never so much
      // that the ring cannot be held on the star's edge: at the very worst the view swings a degree or so.
      const t = sense.t, slow = heave * tuning.cabin.shake * k;
      view.at[0] = -g * 0.6 + wander(t * 9, 3, 1) * shake * 0.06 + wander(t * 2.3, 3, 5) * slow * 0.13;
      view.at[1] = wander(t * 11, 3, 2) * shake * 0.06 + wander(t * 2.9, 3, 6) * slow * 0.11 - kick * 0.045 * Math.sin(t * 34) * k;
      view.pitch += (wander(t * 3.4, 3, 7) * 0.011 + wander(t * 14, 3, 8) * 0.003) * slow - kick * 0.004 * Math.sin(t * 34) * k;
      view.yaw += wander(t * 2.6, 3, 9) * 0.008 * slow;
      view.roll = (wander(t * 1.9, 3, 10) * 0.016 + wander(t * 12, 3, 11) * 0.004) * slow;
      // Pressed back as she gathers speed, thrown forward as she stops, pulled aside in a turn: the same way in the ship whichever way the head is turned.
      const { aside, up, back, tilt } = weight.at, c = Math.cos(view.yaw), d = Math.sin(view.yaw);
      view.at[0] += aside * c - back * d;
      view.at[1] += up;
      view.at[2] = -0.5 * side + aside * d + back * c + wander(t * 3.7, 3, 12) * slow * 0.08;
      view.roll += tilt * c;
      return view;
    },
    update(dt, t) {
      const s = sense, r = ship.readings;
      Object.assign(s, { dt, t, r, w: ship.warnings, view: seatView(flight.view), nose: flight.view.heading, calm: stage.calm.matches, unit: stage.canvas.height / 720 });
      if ((was.reachIn -= dt) <= 0) { s.reach = flight.reach(); was.reachIn = 0.2; }
      // Lamps live on the bus: they dim as it sags, and gutter when it is nearly gone.
      const fed = clamp((r.bus - 0.1) / 0.62) ** 1.4, gutter = r.bus < 0.6 && !s.calm ? 1 - (0.6 - r.bus) * 1.5 * (0.5 + 0.5 * wander(t * 14, 5, 1)) ** 2 : 1;
      power += (fed * gutter - power) * Math.min(1, dt * 12);
      lamp = harm.update(dt, s);
      s.power = power * lamp.flicker;
      s.pulse = 0.5 + 0.5 * Math.sin(t * 8.5);
      shakeNow = r.shake + kick * 0.5 + (ship.controls.charge ? 0.22 * r.charge ** 3 : 0) + (flight.crossing ? 0.03 + 0.12 * flight.speed ** 2 : 0); // she strains before she goes
      // The heave comes with depth, in a star's gas or a world's air: a little before it is thick enough to shake her, and on growing to the end.
      heave += (clamp(Math.max(s.view.depth, s.view.air ?? 0) * 0.75) ** 1.5 * (0.5 + 0.5 * s.view.speed) + r.shake * 0.5 + kick * 0.35 - heave) * Math.min(1, dt * 5);
      kick = Math.max(0, kick - dt * 2.2);
      const tremor = (s.calm ? 0.3 : 1) * tuning.cabin.needleTremble * (r.shake + kick * 0.6);
      s.tremble = (i) => tremor * wander(t * 27, 11, i);

      // Loose things lag behind the ship's turning, and jump when she is shaken.
      const h = s.nose, [px, py, pz, pw] = was.heading;
      const turnY = dt > 0 ? (2 * (pw * h[1] - py * h[3] - pz * h[0] + px * h[2])) / dt : 0, turnX = dt > 0 ? (2 * (pw * h[0] - px * h[3] - py * h[2] + pz * h[1])) / dt : 0;
      was.heading = [...h];
      sway.x.target = clamp(turnY * 0.35, -0.6, 0.6) + s.tremble(41) * 1.5 + wander(t * 6.1, 5, 4) * heave * 0.3; sway.y.target = clamp(turnX * 0.35, -0.6, 0.6) + s.tremble(42) * 1.5 + wander(t * 5.3, 5, 5) * heave * 0.3;
      s.swing.x = s.calm ? 0 : sway.x.update(dt); s.swing.y = s.calm ? 0 : sway.y.update(dt);
      // The medal on its chain hangs back from whatever pushes her: engine, brakes and gusts. Gravity it falls with, as she does.
      const [aside, , back] = s.view.felt;
      hung.x.target = clamp(-aside * 0.9, -0.7, 0.7); hung.y.target = clamp(back * 0.9, -0.7, 0.7);
      shell.hang.rotation.z = s.swing.x + hung.x.update(dt); shell.hang.rotation.x = s.swing.y + hung.y.update(dt) * 0.7;
      // The pencil stays put until the push is more than its rub on the ledge; then it slides, and knocks against the end.
      if (!s.calm && dt > 0) {
        const push = -aside * 7 - turnY * 0.9 + wander(t * 8.7, 5, 6) * heave * 1.6, rub = 0.5;
        if (Math.abs(slide) > 1e-3 || Math.abs(push) > rub) slide += (push - Math.sign(slide || push) * rub - slide * 1.2) * dt; else slide = 0;
        const x = shell.pencil.position.x + slide * dt, end = shell.ledge;
        if (Math.abs(x) > end) slide *= -0.25;
        shell.pencil.position.x = clamp(x, -end, end);
        shell.pencil.rotation.x += slide * dt * 9; shell.pencil.rotation.y = clamp(slide * 0.05, -0.12, 0.12);
        shell.pencil.position.y = pencilY + Math.abs(wander(t * 31, 5, 7)) * Math.min(1, shakeNow) * 0.03;
      }

      if (s.calm) gaze.set(gaze.target);
      const turning = !gaze.settled;
      gaze.update(dt);
      weight.update(dt, s.calm);
      let moving = forward.update(dt, s);
      moving = left.update(dt, s) || moving;
      moving = right.update(dt, s) || moving;
      moving = tablet.update(dt, s) || moving;
      s.next = tablet.hint;
      // What an offered hint speaks of glows a little, for as long as it is offered.
      const part = (tablet.hint?.offer && hintable[tablet.hint.light]) || null;
      if (part !== hinted) { if (hinted) hinted.hint = 0; if (part) part.hint = 1; hinted = part; }
      sight.update(dt, s);
      moving = shine(dt, s) || moving;
      return moving || turning || shakeNow > 0.01 || lamp.busy;
    },
    dispose() {
      for (const f of off) f();
      harm.dispose();
      right.dispose();
      paint.dispose();
      sky.dispose();
    },
  };
  return cabin;
}
