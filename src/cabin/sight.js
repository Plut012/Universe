// The reflector sight: pale lines of light laid on the forward glass, as in an old gunsight. They are
// focused far away, so they stay on the sky however the head moves.
//
//   The ring        where the nose points: where the engine pushes her.
//   The winged dot  the way she is truly going. With drift, that is not the same thing.
//   The diamond     the chosen star, named. In the ring, she is lined up.
//   The arrow       the same star when the glass does not show it: turn that way.
//   The thin line   out of the ring: how far the stick is over, and which way the nose will go.
// With nothing chosen, the arrow finds the star she is beside, while she needs its fuel.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import { C, LABEL } from './kit.js';
import { fromSeat, noseInCabin } from './seat.js';
import { glassShows } from './shell.js';
import { tuning } from '../tuning.js';

const FAR = 40, INK = 'rgba(30,14,8,.88)', RAD = Math.PI / 180;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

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
  let called = '';
  const mark = light(9, 3.4, (pen) => {
    const d = 0.75;
    twice(pen, 0.16, C.bone, () => { pen.moveTo(0, -d); pen.lineTo(d, 0); pen.lineTo(0, d); pen.lineTo(-d, 0); pen.closePath(); });
    word(pen, 1.32);
  });
  const arrow = light(9, 9, (pen) => { for (const [k, a] of [[0, 1], [0.95, 0.65]]) { pen.globalAlpha = a; twice(pen, 0.3, C.bone, () => { pen.moveTo(2.0 + k, -1.15); pen.lineTo(3.1 + k, 0); pen.lineTo(2.0 + k, 1.15); }); } });
  const name = light(9, 1.6, (pen) => word(pen, 0));
  const stick = light(9, 9, (pen) => twice(pen, 0.12, C.bone, () => { pen.moveTo(0, 0); pen.lineTo(3.4, 0); }));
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
  let pointing = 0;
  const shown = { ring: 0, course: 0 };
  return {
    /** Where things are on the glass, for tools and tests. */
    read: () => ({ mark: mark.visible, arrow: arrow.visible, called, name: { width: 9, words: name.map.words }, locked: locked.visible, course: course.visible ? course.position.toArray() : null, ringAt: nose.toArray(), pointing: arrow.visible ? Math.cos(pointing) : 0 }), // pointing: -1 left, 1 right
    update(dt, s) {
      root.position.copy(stage.camera.position);
      root.updateMatrixWorld();
      const dir = noseInCabin(), cruising = flight.phase === 'cruise', power = 0.35 + 0.65 * s.power;
      nose.set(...dir);
      const goal = flight.target ?? null, wanted = !cruising ? null : goal ? s.view.aim : seeking(s) ? s.view.star.direction : null;
      shown.ring += ((cruising ? (goal || flight.skim.height < 5 ? 1 : 0.6) : 0) - shown.ring) * Math.min(1, dt * 5);
      // Dead ahead there is nothing to tell, and the dot would only sit in the ring.
      const going = cruising && s.view.course ? fromSeat(s.view.course, s.view) : null, drift = going && glassShows(going) ? at.set(...going).angleTo(nose) / RAD : 0;
      shown.course += (clamp((drift - 1) / 2) - shown.course) * Math.min(1, dt * 5);
      ring.visible = shown.ring > 0.02; ring.material.opacity = shown.ring * power;
      course.visible = drift > 0 && shown.course > 0.02; course.material.opacity = shown.course * power * 0.85;
      if (course.visible) put(course, going);
      put(ring, dir); put(locked, dir);
      locked.visible = !!goal && s.aligned;
      locked.material.opacity = power * (0.75 + 0.25 * Math.sin(s.t * 5));

      const says = goal ? (goal.id === 'sun' ? 'HOME' : goal.name.toUpperCase()) : 'STAR';
      if (says !== called) { called = says; mark.map.redraw(); name.map.redraw(); }
      const to = wanted && at.set(...fromSeat(wanted, s.view)).normalize();
      const seen = !!to && glassShows(to.toArray());
      // A star beside the ship needs no diamond to be seen by.
      mark.visible = seen && !!goal;
      arrow.visible = name.visible = !!to && !seen && (!!goal || Math.asin(1 / Math.max(1, s.view.star.distance)) < to.angleTo(nose) - 0.35);
      if (mark.visible) { put(mark, to.toArray()); mark.material.opacity = power; }
      if (arrow.visible) {
        // Which way round to turn, seen from the nose: right and up of it.
        const up = [0, Math.cos(Math.asin(dir[1])), dir[1]], y = to.x * up[0] + to.y * up[1] + to.z * up[2], turn = pointing = Math.atan2(y, to.x);
        put(arrow, [dir[0] + Math.cos(turn) * 0.045, dir[1] + Math.sin(turn) * 0.045, dir[2]], turn);
        put(name, [dir[0], dir[1] - 0.115, dir[2]]);
        arrow.material.opacity = name.material.opacity = power * (s.calm ? 1 : 0.8 + 0.2 * Math.sin(s.t * 5));
      }
      // Tilt shows as turn when the mouse is what tilts her.
      const over = pilot ? pilot.stick.x || (pilot.habits.mouseRolls ? pilot.stick.z : 0) : 0, push = pilot ? Math.hypot(over, pilot.stick.y) : 0;
      stick.visible = push > 0.04 && cruising;
      if (stick.visible) { put(stick, dir, Math.atan2(pilot.stick.y, over)); stick.scale.setScalar(Math.min(1, push)); stick.material.opacity = 0.7 * power; }
    },
  };
}
