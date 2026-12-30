// The room itself: a canopy of five panes wrapped round the seat, its thin ribs and bolts, the padded
// dash, and the dark behind you. One room, three faces: forward, and a bay to each side.
//
// Forward the glass runs from over your head down to a low lip, and the nose drops away beyond it: the
// star you are going round is under the nose, so that is where the window is. The side bays keep their
// higher sills, with a desk under each.
import * as THREE from 'three';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { C, holed } from './kit.js';

export const BAY = (58 * Math.PI) / 180; // how far round each side bay faces
export const WALL = 13.4, EDGE = WALL * Math.tan(BAY / 2); // the canopy's distance, and where two faces meet

/** A group facing the seat from one side: -1 right, 0 forward, 1 left. Build in it as if it were forward. */
export function bay(look, side) { return look.group({ turn: [0, side * BAY, 0] }); }

/**
 * The forward dash: a slim panel leaning back under the glass. `y`, `z`: its middle; `tilt`: how far it leans;
 * `w`, `h`: its face. Its top edge is the lip you look over, `LIP` degrees below the seat's line of sight.
 */
export const DASH = { y: -3.18, z: -8.25, tilt: -0.42, w: 10.6, h: 1.46 };
const TOP = [DASH.y + (DASH.h / 2) * Math.cos(DASH.tilt), DASH.z + (DASH.h / 2) * Math.sin(DASH.tilt)]; // the panel's top edge: [y, z]
/** Where the top of the lip is: [y, z]. */
export const LIP_AT = [TOP[0] + 0.12, TOP[1] - 0.1];
export const LIP = (Math.atan2(-LIP_AT[0], -LIP_AT[1]) * 180) / Math.PI;
const FOOT = -4.1, SILL = -WALL * Math.tan((LIP * Math.PI) / 180), BROW = 5.05; // the panes go down behind the lip; SILL is where the lip lets them be seen from
const pane = (foot) => [
  [[-2.58, foot], [-3.81, BROW], [3.81, BROW], [2.58, foot]],
  [[-2.9, foot], [-4.13, BROW], [-6.98, 4.75], [-7.15, 2.2], [-7.05, foot]],
  [[2.9, foot], [4.13, BROW], [6.98, 4.75], [7.15, 2.2], [7.05, foot]],
];
/** The forward glass as the seat sees it, in the plane of the canopy: for the sight, and for whatever one day cracks it. */
export const FORWARD_PANES = pane(SILL);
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

/** A polygon with every edge moved out by `k` (in, if negative), corners kept sharp. */
function outset(p, k) {
  const n = p.length, turn = Math.sign(p.reduce((sum, [x, y], i) => sum + x * p[(i + 1) % n][1] - p[(i + 1) % n][0] * y, 0));
  const edges = p.map(([x, y], i) => { const [bx, by] = p[(i + 1) % n], l = Math.hypot(bx - x, by - y), nx = (turn * (by - y)) / l, ny = (-turn * (bx - x)) / l; return { x: x + nx * k, y: y + ny * k, dx: bx - x, dy: by - y }; });
  return edges.map((b, i) => { const a = edges[(i + n - 1) % n], t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / (a.dx * b.dy - a.dy * b.dx); return [a.x + a.dx * t, a.y + a.dy * t]; });
}

function facet(look, P, on, { from, to, panes = [], rounds = [], rim = 0.3 }) {
  const outer = S.polygon([[from, -7], [to, -7], [to, 8.5], [from, 8.5]]);
  outer.holes.push(...panes.map((p) => new THREE.Path(p.map(([x, y]) => new THREE.Vector2(x, y)))), ...rounds.map(({ x, y, r }) => S.circleHole(r, x, y)));
  look.mesh(S.cut(outer, 0.8, 0.16), P.frame, { on, at: [0, 0, -WALL] });
  const bolts = [];
  for (const p of panes) {
    const grow = (k) => outset(p, k);
    look.mesh(S.cut(holed(S.polygon(grow(rim)), new THREE.Path(grow(-0.04).map(([x, y]) => new THREE.Vector2(x, y)))), 0.14, 0.04), P.frameLight, { on, at: [0, 0, -WALL + 0.8] });
    const edge = grow(rim * 0.45);
    edge.forEach(([x, y], i) => { const [nx, ny] = edge[(i + 1) % edge.length], n = Math.round(Math.hypot(nx - x, ny - y) / 1.05); for (let k = 0; k < n; k++) bolts.push([x + ((nx - x) * k) / n, y + ((ny - y) * k) / n, -WALL + 0.94]); });
  }
  for (const { x, y, r } of rounds) {
    look.mesh(S.ring(r + 0.36, r - 0.04, 0.2, 0.06, 64), P.brass, { on, at: [x, y, -WALL + 0.8] });
    for (let i = 0; i < 12; i++) bolts.push([x + Math.cos(i * 0.5236) * (r + 0.17), y + Math.sin(i * 0.5236) * (r + 0.17), -WALL + 1.0]);
  }
  on.add(S.screws(P.steel, bolts, rim < 0.3 ? 0.055 : 0.08));
}

export function buildShell({ look, P }) {
  const bays = { left: bay(look, 1), forward: bay(look, 0), right: bay(look, -1) };
  facet(look, P, bays.forward, { from: -EDGE - 0.3, to: EDGE + 0.3, panes: pane(FOOT), rim: 0.13 });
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
    const fore = name === 'forward', wide = fore ? 15.2 : 22, x = fore ? 0 : name === 'left' ? -3.4 : 3.4;
    look.mesh(new THREE.BoxGeometry(wide, 0.9, 1.6), P.frameDark, { on: b, at: [x, fore ? 5.5 : 4.95, -10.8], turn: [0.35, 0, 0], cast: false });
    if (fore) continue;
    // The side dashes stop where the bays meet, cut on the slant so that from the seat the cut is edge-on.
    const s = name === 'left' ? 1 : -1, far = -s * 14.4, meet = (z) => s * EDGE * (-z / WALL), shelf = (z0, z1) => S.polygon([[far, z0], [meet(z0), z0], [meet(z1), z1], [far, z1]]);
    look.mesh(S.cut(shelf(-10.4, -WALL), 0.3, 0.03).rotateX(Math.PI / 2), leather, { on: b, at: [0, -1.3, 0] });
    look.mesh(S.rod([far, -1.3, -10.42], [meet(-10.42), -1.3, -10.42], 0.07, 8), P.brass, { on: b });
    look.mesh(S.cut(shelf(-10.5, -11.0), 3.2, 0).rotateX(Math.PI / 2), P.frameDark, { on: b, at: [0, -1.5, 0] }); // nothing shows between desk and dash
  }
  // Forward: a padded roll along the lip with a brass rail on it, and beyond that the cowl falls away to the foot of the glass.
  const [lipY, lipZ] = LIP_AT, half = DASH.w / 2 + 0.25, fall = Math.atan2(lipY - 0.2 - FOOT, WALL - 0.3 + lipZ), far = Math.hypot(lipY - 0.2 - FOOT, WALL - 0.3 + lipZ);
  look.mesh(S.rod([-half, lipY - 0.12, lipZ], [half, lipY - 0.12, lipZ], 0.09, 12), P.leather);
  look.mesh(S.rod([-half, lipY - 0.03, lipZ], [half, lipY - 0.03, lipZ], 0.03, 8), P.brass);
  // Where the forward dash ends and each side desk begins, a walnut cheek closes the corner.
  for (const s of [-1, 1]) look.mesh(S.slab(1.3, 3.0, 0.5, 0.12), P.walnut, { at: [s * (DASH.w / 2 + 0.62), DASH.y - 0.9, DASH.z - 0.35], turn: [DASH.tilt, -s * 0.5, 0] });
  look.mesh(new THREE.BoxGeometry(15.4, 0.16, far), P.leather, { at: [0, (lipY - 0.28 + FOOT) / 2, (lipZ - WALL + 0.3) / 2], turn: [-fall, 0, 0] });
  look.mesh(new THREE.BoxGeometry(15.4, 2.2, 0.4), P.frameDark, { at: [0, -5.0, DASH.z + 0.1], cast: false }); // her knees are not on show

  // Posts where the faces meet, and thin ribs standing nearer than the glass, for the head to slide against.
  for (const s of [-1, 1]) {
    const post = [s * EDGE, 0, -WALL + 0.5];
    look.mesh(S.rod([post[0], -4.6, post[2]], [post[0], 8, post[2]], 0.32, 18), P.frameDark);
    look.mesh(S.rod([s * 7.12, -4.2, -11.2], [s * 5.9, 5.2, -11.5], 0.15, 16), P.frameLight);
    look.mesh(S.rod([s * 6.72, -1.1, -11.3], [s * 6.67, -0.7, -11.31], 0.2, 16), P.brass);
    look.mesh(S.rod([s * 6.15, 3.3, -11.44], [s * 6.1, 3.7, -11.45], 0.2, 16), P.brass);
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

  // A pencil left on the ledge behind the rail. It slides to the low side when she is thrown about, and fetches up against whichever end.
  const pencil = look.group({ at: [1.6, lipY + 0.075, lipZ - 0.14] });
  look.mesh(S.rod([-0.42, 0, 0], [0.36, 0, 0], 0.036, 6), look.paint('#e2b33a'), { on: pencil, cast: false });
  look.mesh(S.rod([0.36, 0, 0], [0.47, 0, 0], 0.036, 6), look.paint('#c9a06a'), { on: pencil, cast: false });
  look.mesh(S.rod([0.47, 0, 0], [0.5, 0, 0], 0.014, 5), P.soot, { on: pencil, cast: false });
  look.mesh(S.rod([-0.5, 0, 0], [-0.42, 0, 0], 0.038, 6), P.red, { on: pencil, cast: false });

  return { bays, hang, pencil, ledge: half - 0.6 };
}
