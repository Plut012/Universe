// The reflector sight: pale lines of light laid on the forward glass, as in an old gunsight. They are
// focused far away, so they stay on the sky however the head moves.
//
//   The ring        where the nose points: where the engine pushes her.
//   The winged dot  the way she is truly going. With drift, that is not the same thing.
//   The diamond     the chosen star, named. In the ring, she is lined up.
//   The arrow       the same star when the glass does not show it: turn that way.
//   The mark        amber, four small corners round a point: where the hand wants the nose. A thread runs to it from the ring. She comes
//                   round to it, it closes as she nears, and is gone when she has it. Too far up or aside for the glass, it waits at the edge.
//   The thin line   for a stick, or keys: how far it is over, and which way the nose will go. The bead at its end is
//                   the stick itself. In the middle of the ring, it is centred and she is not turning.
//   With the hand free (Tab, or the tablet raised) all of it is dimmed: what is lit then is the pointer, and what it is over.
//   The hoop        round a planet's diamond while she crosses to it: how long until she is there at this speed. It closes
//                   as she nears; ease the throttle to hold it open, and let go of the drive as it shuts.
//   The film        beads round the ring, low over a planet: one for each frame the recorders have, as bright as it is good.
//   The reckoner    a small hologram that works out a star she is scooping, and the lines it throws round it: see reckoner.js and edges.js.
// With nothing chosen, one planet is marked: the one the nose is nearest (Flight's `heeded`), and never more than one.
// The arrow finds the star she is beside, while she needs its fuel, and Earth, when it is time to go home.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import { buildEdges } from './edges.js';
import { buildReckoner } from './reckoner.js';
import { C, LABEL } from './kit.js';
import { fromSeat, noseInCabin } from './seat.js';
import { glassShows } from './shell.js';
import { tuning } from '../tuning.js';
import { turned } from '../world/near-star.js';
import { FRAMES, PORT } from '../world/flight.js';

const FAR = 40, INK = 'rgba(30,14,8,.88)', RAD = Math.PI / 180;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const EDGE = 17; // degrees over the seat's line of sight: higher than this, a wide screen has cut the glass off

/** Whether keys are steering, and not the mouse. */
const flightKeys = (pilot) => ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].some((k) => pilot.down.has(k));

export function buildSight({ look, stage, flight, pilot }) {
  const root = new THREE.Group(), unit = FAR * RAD; // one unit is one degree, near enough
  look.glass.add(root);
  /** A flat piece of light, `w` by `h` degrees, always facing the eye. */
  const light = (w, h, draw, density = 40) => {
    const map = printed(w, h, (pen) => { pen.translate(w / 2, h / 2); draw(pen); }, { density });
    look.print.add(map);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * unit, h * unit), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    root.add(mesh);
    return Object.assign(mesh, { map });
  };
  // Every line is laid on a dark one, or it would be lost against a white star.
  const twice = (pen, width, colour, path) => { for (const [w, c] of [[width + 0.28, INK], [width, colour]]) { pen.beginPath(); path(); pen.lineWidth = w; pen.strokeStyle = c; pen.stroke(); } };
  const R = () => tuning.flight.alignedDegrees;
  const ring = light(10, 10, (pen) => {
    twice(pen, 0.15, C.bone, () => pen.arc(0, 0, R(), 0, 7));
    twice(pen, 0.15, C.bone, () => { for (const a of [0, 1, 2, 3]) { const [x, y] = [Math.cos(a * Math.PI / 2), Math.sin(a * Math.PI / 2)]; pen.moveTo(x * R(), y * R()); pen.lineTo(x * (R() - 0.8), y * (R() - 0.8)); } });
    pen.disc(0, 0, 0.27, INK); pen.disc(0, 0, 0.11, C.bone);
  });
  const locked = light(10, 10, (pen) => twice(pen, 0.3, C.lit, () => pen.arc(0, 0, R(), 0, 7)));
  const course = light(4, 2.4, (pen) => twice(pen, 0.13, C.bone, () => { pen.arc(0, 0, 0.42, 0, 7); for (const [x, y] of [[-1, 0], [1, 0], [0, -1]]) { pen.moveTo(x * 0.42, y * 0.42); pen.lineTo(x * (y ? 0.85 : 1.3), y * 0.85); } }));
  /** Beads of light round the nose, from the top and clockwise. */
  const glow = (size, fragment, uniforms) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * unit, size * unit), new THREE.ShaderMaterial({ uniforms: { uSize: { value: size }, uLevel: { value: 1 }, ...uniforms }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'uniform float uSize; varying vec2 vAt; void main(){ vAt = (uv - .5) * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vAt; uniform float uLevel; ${fragment}` }));
    root.add(mesh);
    return Object.assign(mesh, { set: (k, v) => { mesh.material.uniforms[k].value = v; } });
  };
  const LINE = 'vec4 line(float d, float w, vec3 c){ float ink = 1. - smoothstep(w + .1, w + .2, d), lit = 1. - smoothstep(w - .04, w + .04, d); return vec4(mix(vec3(.12, .06, .03), c, lit), max(ink * .8, lit)); }';
  const film = glow(16, `${LINE} uniform float uGood[${FRAMES}]; uniform float uHave, uTaking; void main(){
    float a = atan(vAt.x, vAt.y) / 6.28319 * ${FRAMES}., i = mod(floor(a + .5), ${FRAMES}.), on = (i + .0) / ${FRAMES}. * 6.28319;
    vec2 bead = vec2(sin(on), cos(on)) * 6.1; float good = uGood[int(i)], have = step(i, uHave - .5), now = step(abs(i - uHave + 1.), .1);
    float d = length(vAt - bead); vec4 c = mix(vec4(.94, .88, .74, 1.) * vec4(1., 1., 1., .45), vec4(mix(vec3(.55, .28, .12), vec3(1., .82, .42), good), 1.), have);
    vec4 l = line(abs(d - mix(.0, .0, have)), mix(.09, .17 + .26 * good + .1 * now * uTaking, have), c.rgb); gl_FragColor = vec4(l.rgb, l.a * c.a * uLevel); if (gl_FragColor.a < .01) discard; }`,
    { uGood: { value: Array(FRAMES).fill(0) }, uHave: { value: 0 }, uTaking: { value: 0 } });
  const hoop = glow(6, `${LINE} uniform float uLeft; void main(){ float r = length(vAt), a = atan(vAt.x, vAt.y) / 6.28319; a = a < 0. ? a + 1. : a; if (a > uLeft) discard;
    vec4 l = line(abs(r - 1.9), .11, uLeft < .5 ? vec3(1., .5, .3) : vec3(1., .8, .42)); gl_FragColor = vec4(l.rgb, l.a * uLevel); if (gl_FragColor.a < .01) discard; }`, { uLeft: { value: 1 } });
  let called = '';
  const mark = light(9, 3.4, (pen) => {
    const d = 0.75;
    twice(pen, 0.16, C.bone, () => { pen.moveTo(0, -d); pen.lineTo(d, 0); pen.lineTo(0, d); pen.lineTo(-d, 0); pen.closePath(); });
    word(pen, 1.32);
  });
  const arrow = light(9, 9, (pen) => { for (const [k, a] of [[0, 1], [0.95, 0.65]]) { pen.globalAlpha = a; twice(pen, 0.3, C.bone, () => { pen.moveTo(2.0 + k, -1.15); pen.lineTo(3.1 + k, 0); pen.lineTo(2.0 + k, 1.15); }); } });
  const name = light(9, 1.6, (pen) => word(pen, 0));
  const stick = light(9, 9, (pen) => twice(pen, 0.12, C.bone, () => { pen.moveTo(0, 0); pen.lineTo(3.4, 0); }));
  const aimed = light(4, 4, (pen) => {
    for (const a of [0, 1, 2, 3]) twice(pen, 0.17, C.lit, () => { const m = Math.PI / 4 + (a * Math.PI) / 2; pen.arc(0, 0, 1.15, m - 0.36, m + 0.36); });
    pen.disc(0, 0, 0.36, INK); pen.disc(0, 0, 0.21, C.lit);
  });
  const thread = light(1, 0.4, (pen) => { pen.line([[-0.5, 0], [0.5, 0]], 0.2, INK); pen.line([[-0.5, 0], [0.5, 0]], 0.08, C.lit); });
  const bead = light(2, 2, (pen) => { pen.disc(0, 0, 0.42, INK); pen.disc(0, 0, 0.27, C.lit); });
  function word(pen, y) {
    pen.save();
    const how = { ...LABEL, weight: 700, size: 0.95 };
    pen.font = `700 100px "Jost"`; pen.lineJoin = 'round';
    how.size *= Math.min(1, 8.2 / pen.width(called, how)); // a long name is set smaller, not cut off
    const w = pen.width(called, how) / 2 + 0.25;
    pen.fillStyle = 'rgba(20,12,10,.55)'; pen.fillRect(-w, y - 0.55, w * 2, 1.1);
    pen.text(called, 0, y + 0.04, { ...how, fill: C.bone });
    pen.restore();
  }

  const at = new THREE.Vector3(), nose = new THREE.Vector3();
  const put = (mesh, [x, y, z], turn = 0) => { mesh.position.set(x, y, z).multiplyScalar(FAR / Math.hypot(x, y, z)); mesh.up.set(0, 1, 0); mesh.lookAt(root.position); mesh.rotateZ(turn); };
  // The star itself is only pointed out while there is something to go down for.
  const seeking = ({ next, r }) => (next ? next.id === 'approach' || next.id === 'back' : r.fuel < 0.6);
  const homing = ({ next }) => next?.id === 'away' || next?.id === 'earth';
  let pointing = 0;
  /** Where the nose points, among the stars. */
  const ahead = (s) => turned([0, 0, -1], s.nose);
  const shown = { ring: 0, course: 0, film: 0, mark: 0, dim: 1 };
  /** The last place towards `to`, a way in the cabin, that the forward glass still shows. */
  const onGlass = (dir, to) => {
    // Not at the very edge, where a post would stand in front of half of it.
    const IN = 1.09, way = (k) => { const v = dir.map((d, i) => d + (to[i] - d) * k), n = Math.hypot(...v); return v.map((c) => c / n); }, clear = (v) => glassShows(dir.map((d, i) => d + (v[i] - d) * IN)) && v[1] < Math.sin(EDGE * RAD);
    if (clear(to)) return to;
    let low = 0, high = 1;
    for (let i = 0; i < 9; i++) { const k = (low + high) / 2; if (clear(way(k))) low = k; else high = k; }
    return way(low);
  };
  const edges = buildEdges({ flight, group: root }), reckoner = buildReckoner({ look, stage, flight, group: root, unit, put });
  return {
    /** Where things are on the glass, for tools and tests. */
    read: () => ({ edges: edges.read(), reckoner: reckoner.read(), aimed: aimed.visible ? { at: aimed.position.toArray(), level: aimed.material.opacity } : null, dim: shown.dim, bead: bead.visible ? bead.position.toArray() : null, film: film.visible ? film.material.uniforms.uHave.value : null, hoop: hoop.visible ? hoop.material.uniforms.uLeft.value : null, mark: mark.visible, arrow: arrow.visible, called, name: { width: 9, words: name.map.words }, locked: locked.visible, course: course.visible ? course.position.toArray() : null, ringAt: nose.toArray(), pointing: arrow.visible ? Math.cos(pointing) : 0 }), // pointing: -1 left, 1 right
    update(dt, s) {
      root.position.copy(stage.camera.position);
      root.updateMatrixWorld();
      const dir = noseInCabin(), cruising = flight.phase === 'cruise';
      shown.dim += ((stage.freed ? 0.4 : 1) - shown.dim) * Math.min(1, dt * 9);
      const power = (0.35 + 0.65 * s.power) * shown.dim;
      nose.set(...dir);
      reckoner.update(dt, s, { dir, power: 0.35 + 0.65 * s.power }); edges.update(dt, s, { power, lock: reckoner.lock });
      // With no star chosen, a planet is pointed out: a real place she could go. Close to, it needs no pointing out.
      const meant = cruising && !flight.target && !seeking(s) ? flight.heeded : null, home = cruising && !flight.target && !flight.crossing && homing(s) && flight.worlds.find((w) => w.id === PORT);
      const world = home && !(meant && flight.toWorld(meant).direction.reduce((t, v, i) => t + v * ahead(s)[i], 0) > Math.cos(R() * RAD)) ? home : meant, there = world && flight.toWorld(world);
      const goal = flight.target ?? (there?.distance > 9 ? world : null), wanted = !cruising ? null : flight.target ? s.view.aim : goal ? there.direction : seeking(s) ? s.view.star.direction : null;
      shown.ring += ((cruising ? (flight.target || flight.crossing || flight.beside || flight.skim.height < 5 ? 1 : 0.6) : 0) - shown.ring) * Math.min(1, dt * 5);
      // Dead ahead there is nothing to tell, and the dot would only sit in the ring.
      const going = cruising && s.view.course ? fromSeat(s.view.course, s.view) : null, drift = going && glassShows(going) ? at.set(...going).angleTo(nose) / RAD : 0;
      const star = edges.read().edges?.rims.some((r) => r.level > 0.05); // near a star it is what the red is to be kept away from, so it is there even dead ahead
      shown.course += ((star ? 1 : clamp((drift - 1) / 2)) - shown.course) * Math.min(1, dt * 5);
      ring.visible = shown.ring > 0.02; ring.material.opacity = shown.ring * power;
      course.visible = drift > 0 && shown.course > 0.02; course.material.opacity = shown.course * power * 0.85;
      if (course.visible) put(course, going);
      put(ring, dir); put(locked, dir);
      locked.visible = !!flight.target && s.aligned;
      locked.material.opacity = power * (0.75 + 0.25 * Math.sin(s.t * 5));

      const says = goal ? (goal.id === 'sun' ? 'HOME' : goal.name.toUpperCase()) : 'STAR';
      if (says !== called) { called = says; mark.map.redraw(); name.map.redraw(); }
      const to = wanted && at.set(...fromSeat(wanted, s.view)).normalize();
      const seen = !!to && glassShows(to.toArray());
      // A star beside the ship needs no diamond to be seen by.
      mark.visible = seen && !!goal;
      arrow.visible = name.visible = !!to && !seen && (world ? !!flight.crossing || world === home : !!goal || Math.asin(1 / Math.max(1, s.view.star.distance)) < to.angleTo(nose) - 0.35);
      if (mark.visible) { put(mark, to.toArray()); mark.material.opacity = power; }
      // It closes by ratios, as speed goes here: whole from twenty seconds out.
      hoop.visible = mark.visible && !!flight.crossing && !!world && there.seconds < 60;
      if (hoop.visible) { put(hoop, to.toArray()); hoop.set('uLeft', clamp(Math.log(Math.max(1, there.seconds / 1.2)) / Math.log(20 / 1.2))); hoop.set('uLevel', power); }
      const { pass } = flight, taking = cruising && pass && (pass.low || pass.frames.length);
      shown.film += ((taking ? 1 : 0) - shown.film) * Math.min(1, dt * (taking ? 6 : 1.2));
      film.visible = shown.film > 0.02;
      if (pass) { const good = film.material.uniforms.uGood.value; for (let i = 0; i < FRAMES; i++) good[i] = pass.frames[i]?.good ?? 0; film.set('uHave', pass.frames.length); film.set('uTaking', pass.taking * (s.calm ? 1 : 0.6 + 0.4 * Math.sin(s.t * 9))); }
      if (film.visible) { put(film, dir); film.set('uLevel', shown.film * power); }
      if (arrow.visible) {
        // Which way round to turn, seen from the nose: right and up of it.
        const up = [0, Math.cos(Math.asin(dir[1])), dir[1]], y = to.x * up[0] + to.y * up[1] + to.z * up[2], turn = pointing = Math.atan2(y, to.x);
        put(arrow, [dir[0] + Math.cos(turn) * 0.045, dir[1] + Math.sin(turn) * 0.045, dir[2]], turn);
        put(name, [dir[0], dir[1] - 0.115, dir[2]]);
        arrow.material.opacity = name.material.opacity = power * (s.calm ? 1 : 0.8 + 0.2 * Math.sin(s.t * 5));
      }
      // The mark: where it truly is among the stars, or at the edge of the glass on the way there.
      const lead = pilot?.ship.controls.mark && cruising ? pilot.lead : null, far = lead ? Math.hypot(lead.x, lead.y) : 0;
      shown.mark += ((lead ? clamp((far - 0.25) / 1.2) : 0) - shown.mark) * Math.min(1, dt * 14);
      aimed.visible = !!lead && shown.mark > 0.02;
      thread.visible = aimed.visible && far > R() + 1.4;
      if (aimed.visible) {
        const to = onGlass(dir, fromSeat(pilot.ship.controls.mark, s.view)), off = at.set(...to).angleTo(nose) / RAD;
        put(aimed, to); aimed.scale.setScalar(0.62 + 0.38 * clamp(far / 6)); aimed.material.opacity = shown.mark * power;
        const from = R() + 0.25, until = off - 1.35 * aimed.scale.x, half = (from + until) / 2 / off;
        thread.visible = thread.visible && until > from + 0.2;
        if (thread.visible) {
          put(thread, dir.map((d, i) => d + (to[i] - d) * half)); // lies along the line between them, as the eye sees it
          const [px, py] = [to, dir].map((v) => [v[0] / -v[2], v[1] / -v[2]]).reduce((p, q) => [p[0] - q[0], p[1] - q[1]]);
          thread.rotateZ(Math.atan2(py, px)); thread.scale.set(until - from, 1, 1); thread.material.opacity = 0.42 * shown.mark * power;
        }
      }
      // Tilt shows as turn when the mouse is what tilts her.
      const over = pilot ? pilot.stick.x || (pilot.habits.mouseRolls && !pilot.follows ? pilot.stick.z : 0) : 0, push = pilot ? Math.hypot(over, pilot.stick.y) : 0;
      stick.visible = push > 0.04 && cruising;
      if (stick.visible) { put(stick, dir, Math.atan2(pilot.stick.y, over)); stick.scale.setScalar(Math.min(1, push)); stick.material.opacity = 0.7 * power; }
      bead.visible = cruising && !!pilot && (pilot.holding || push > 0.04);
      if (bead.visible) {
        // As the stick stands, slack and all, so that it moves the moment the hand does.
        const h = pilot.holding && !flightKeys(pilot) ? { x: pilot.hand.x, y: pilot.hand.y * (pilot.habits.flipMouse ? -1 : 1) } : { x: over, y: pilot.stick.y };
        put(bead, [dir[0] + h.x * 3.4 * RAD, dir[1] + h.y * 3.4 * RAD, dir[2]]); bead.material.opacity = power * (Math.hypot(h.x, h.y) < 0.01 ? 0.45 : 1);
      }
    },
  };
}
