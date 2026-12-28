// The room itself: a canopy of five panes wrapped round the seat, its ribs and bolts, the padded
// dash, and the dark behind you. One room, three faces: forward, and a bay to each side.
import * as THREE from 'three';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { C, holed } from './kit.js';

export const BAY = (58 * Math.PI) / 180; // how far round each side bay faces
export const WALL = 13.4, EDGE = WALL * Math.tan(BAY / 2); // the canopy's distance, and where two faces meet

/** A group facing the seat from one side: -1 right, 0 forward, 1 left. Build in it as if it were forward. */
export function bay(look, side) { return look.group({ turn: [0, side * BAY, 0] }); }

const FORWARD_PANES = [
  [[-2.35, -1.1], [-3.7, 4.75], [3.7, 4.75], [2.35, -1.1]],
  [[-3.05, -1.1], [-4.4, 4.75], [-6.75, 4.45], [-7.0, 2.2], [-6.85, -1.1]],
  [[3.05, -1.1], [4.4, 4.75], [6.75, 4.45], [7.0, 2.2], [6.85, -1.1]],
];
/** Whether a direction in the cabin's own frame, from the middle of the seat, goes out through the forward glass. */
export function glassShows([x, y, z]) {
  if (z >= -0.01) return false;
  const px = (x / -z) * WALL, py = (y / -z) * WALL;
  return FORWARD_PANES.some((pane) => {
    let inside = false;
    pane.forEach(([ax, ay], i) => { const [bx, by] = pane[(i + 1) % pane.length]; if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside; });
    return inside;
  });
}

// A side bay, as built for the left: the window is towards the bow (+x), the wall towards the stern.
const SIDE_PANES = [[[-0.5, -1.1], [-0.85, 4.5], [2.6, 4.62], [2.75, -1.1]], [[3.4, -1.1], [3.3, 4.64], [6.5, 4.5], [6.85, 2.2], [6.7, -1.1]]];

function facet(look, P, on, { from, to, panes = [], rounds = [] }) {
  const outer = S.polygon([[from, -7], [to, -7], [to, 8.5], [from, 8.5]]);
  outer.holes.push(...panes.map((p) => new THREE.Path(p.map(([x, y]) => new THREE.Vector2(x, y)))), ...rounds.map(({ x, y, r }) => S.circleHole(r, x, y)));
  look.mesh(S.cut(outer, 0.8, 0.16), P.frame, { on, at: [0, 0, -WALL] });
  const bolts = [];
  for (const p of panes) {
    const middle = p.reduce(([a, b], [x, y]) => [a + x / p.length, b + y / p.length], [0, 0]);
    const grow = (k) => p.map(([x, y]) => { const d = Math.hypot(x - middle[0], y - middle[1]); return [x + ((x - middle[0]) / d) * k, y + ((y - middle[1]) / d) * k]; });
    look.mesh(S.cut(holed(S.polygon(grow(0.3)), new THREE.Path(grow(-0.04).map(([x, y]) => new THREE.Vector2(x, y)))), 0.14, 0.04), P.frameLight, { on, at: [0, 0, -WALL + 0.8] });
    const edge = grow(0.13);
    edge.forEach(([x, y], i) => { const [nx, ny] = edge[(i + 1) % edge.length], n = Math.round(Math.hypot(nx - x, ny - y) / 1.05); for (let k = 0; k < n; k++) bolts.push([x + ((nx - x) * k) / n, y + ((ny - y) * k) / n, -WALL + 0.94]); });
  }
  for (const { x, y, r } of rounds) {
    look.mesh(S.ring(r + 0.36, r - 0.04, 0.2, 0.06, 64), P.brass, { on, at: [x, y, -WALL + 0.8] });
    for (let i = 0; i < 12; i++) bolts.push([x + Math.cos(i * 0.5236) * (r + 0.17), y + Math.sin(i * 0.5236) * (r + 0.17), -WALL + 1.0]);
  }
  on.add(S.screws(P.steel, bolts, 0.08));
}

export function buildShell({ look, P }) {
  const bays = { left: bay(look, 1), forward: bay(look, 0), right: bay(look, -1) };
  facet(look, P, bays.forward, { from: -EDGE - 0.3, to: EDGE + 0.3, panes: FORWARD_PANES });
  facet(look, P, bays.left, { from: -15, to: EDGE + 0.3, panes: SIDE_PANES });
  facet(look, P, bays.right, { from: -EDGE - 0.3, to: 15, rounds: [{ x: -3.6, y: 1.95, r: 2.05 }] });

  // Padded dash under the glass, all the way round, with a brass rail along its lip.
  const leather = look.paint('#ffffff', { print: printed(15.2, 3.0, (pen, w, h) => {
    pen.fillStyle = C.leather; pen.fillRect(0, 0, w, h);
    const r = scatter(4);
    for (let i = 0; i < 260; i++) { const x = r(0, w), y = r(0, h); pen.line([[x, y], [x + r(-0.1, 0.1), y + r(0.02, 0.1)]], 0.012, i % 2 ? '#5a352b' : '#3a201a'); }
    pen.setLineDash([0.09, 0.07]); pen.line([[0, h - 0.2], [w, h - 0.2]], 0.02, '#c9a06a'); pen.setLineDash([]);
  }, { density: 60 }) });
  for (const [name, b] of Object.entries(bays)) {
    const wide = name === 'forward' ? 15.2 : 22, x = name === 'forward' ? 0 : name === 'left' ? -3.4 : 3.4;
    look.mesh(new THREE.BoxGeometry(wide, 0.3, 3.0), [P.leather, P.leather, leather, P.leather, P.leather, P.leather], { on: b, at: [x, -1.45, -11.9] });
    look.mesh(S.rod([x - wide / 2, -1.3, -10.42], [x + wide / 2, -1.3, -10.42], 0.07, 8), P.brass, { on: b });
    look.mesh(new THREE.BoxGeometry(wide, 0.9, 1.6), P.frameDark, { on: b, at: [x, 4.95, -10.8], turn: [0.35, 0, 0], cast: false });
    look.mesh(new THREE.BoxGeometry(wide, 3.2, 0.5), P.frameDark, { on: b, at: [x, -3.1, -10.75] }); // nothing shows between desk and dash
  }

  // Posts where the faces meet, and ribs standing nearer than the glass, for the head to slide against.
  for (const s of [-1, 1]) {
    const post = [s * EDGE, 0, -WALL + 0.5];
    look.mesh(S.rod([post[0], -3, post[2]], [post[0], 8, post[2]], 0.62, 18), P.frameDark);
    look.mesh(S.rod([s * 6.9, -1.7, -11.3], [s * 5.75, 4.8, -11.5], 0.3, 20), P.frameLight);
    look.mesh(S.rod([s * 6.62, -0.1, -11.35], [s * 6.52, 0.45, -11.37], 0.37, 20), P.brass);
    look.mesh(S.rod([s * 6.07, 3.0, -11.45], [s * 5.97, 3.55, -11.47], 0.37, 20), P.brass);
  }
  // Left bay: a rib in front of the mullion. Cables along the brow, as every working ship has.
  look.mesh(S.rod([3.2, -1.6, -11.4], [2.9, 4.8, -11.7], 0.24, 18), P.frameLight, { on: bays.left });
  look.mesh(S.bar([[-7.2, 4.55, -10.0], [-5.4, 4.2, -9.9], [-3.4, 4.3, -9.85], [-1.2, 4.0, -9.8], [1.5, 4.25, -9.85], [4.2, 4.1, -9.9], [7.0, 4.5, -10.0]], 0.08, 64), P.soot);
  look.mesh(S.bar([[-7.2, 4.65, -10.05], [-5.0, 4.35, -9.9], [-3.0, 4.4, -9.85], [-1.4, 4.12, -9.8], [-0.4, 4.3, -9.9]], 0.05, 48), P.red);

  // Behind and beneath: the rest of the hull, dark. It keeps the sky to the windows.
  const dark = look.paint(C.frameDark, { side: THREE.BackSide });
  for (const [geometry, how, y] of [[new THREE.CylinderGeometry(15.6, 15.6, 16, 40, 1, true, -2.05, 4.1), dark, 1], [new THREE.CircleGeometry(17, 32).rotateX(-Math.PI / 2), P.frameDark, -4.6], [new THREE.CircleGeometry(17, 32).rotateX(Math.PI / 2), P.frameDark, 6.4]])
    look.mesh(geometry, how, { at: [0, y, 0], cast: false }).renderOrder = 999; // drawn last: nearly all of it is hidden
  // A locker abaft each bay, so the wall behind is a wall and not a void.
  for (const s of [-1, 1]) {
    const locker = look.group({ at: [Math.sin(1.66) * s * 15.2, 0.6, -Math.cos(1.66) * 15.2], turn: [0, -s * 1.66, 0] });
    look.mesh(S.slab(3.6, 8.6, 0.3, 0.2, 0.06), P.frameLight, { on: locker, cast: false });
    look.mesh(S.slab(3.0, 7.9, 0.1, 0.16, 0.04), P.cream, { on: locker, at: [0, 0, 0.3], cast: false });
    for (let i = 0; i < 6; i++) look.mesh(S.slab(2.2, 0.14, 0.08, 0.05, 0.02), P.frameDark, { on: locker, at: [0, 2.9 - i * 0.34, 0.4], cast: false });
    look.mesh(S.bar([[-s * 1.1, -0.2, 0.4], [-s * 1.1, -0.2, 0.62], [-s * 1.1, -0.9, 0.62], [-s * 1.1, -0.9, 0.4]], 0.06, 16), P.brass, { on: locker, cast: false });
  }

  // A medal on a chain, hung from the brow. It swings as she turns.
  const hang = look.group({ at: [4.75, 4.2, -10.2] });
  look.mesh(S.rod([0, 0, 0], [0, -1.15, 0], 0.018, 6), P.brass, { on: hang, cast: false });
  look.mesh(S.turned([[0.2, -0.02], [0.2, 0.02], [0.15, 0.04], [0, 0.04]], 28), P.brass, { on: hang, at: [0, -1.33, 0] });
  look.mesh(S.ring(0.11, 0.07, 0.03, 0.01, 20), P.brass, { on: hang, at: [0, -1.33, 0.04], cast: false });

  return { bays, hang };
}
