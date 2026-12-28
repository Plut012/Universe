// Two finger-signs, one on each corner post, that turn your head. From the forward seat they point to
// the sides: SHIP to the left, TRIP to the right. When you look aside the sign swings round on its post
// and points the way back. A press turns your head and leaves it; holding is a glance, and letting go looks back.
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Control } from '../controls/control.js';
import { Spring } from '../controls/motion.js';
import { C, LABEL } from './kit.js';
import { BAY } from './shell.js';

const W = 1.3, H = 0.46, TIP = 0.32, OUT = 11.4;

class Sign extends Control {
  constructor({ pose, side, gaze, looking, ...rest }) {
    super(rest);
    Object.assign(this, { pose, side, gaze, looking, held: 0, down: false, swing: new Spring(0, { speed: 9, ratio: 0.55 }) });
  }
  describe() { return this.looking() === 'forward' ? `points ${this.side}` : 'points forward'; }
  turn() { const from = this.looking(); this.gaze(from === 'forward' ? this.side : 'forward'); return from; }
  grab() { this.down = true; this.held = 0; this.from = this.turn(); }
  drag() {}
  release() { this.down = false; if (this.held > 0.6) this.gaze(this.from); }
  press() { this.turn(); }
  move(dt) {
    if (this.down) this.held += dt;
    this.swing.target = this.looking() === 'forward' ? 0 : 1;
    this.swing.update(dt);
    if (this.swing.settled) this.swing.set(this.swing.target);
    this.pose(this.swing.value);
    return !this.swing.settled;
  }
}

export function buildSigns({ look, P, stage }, gaze, looking) {
  const parts = {};
  for (const [key, side, s, text, name] of [['signLeft', 'left', -1, 'SHIP', 'Look left at the ship, or back'], ['signRight', 'right', 1, 'TRIP', 'Look right at the trip and the log, or back']]) {
    const at = (s * BAY) / 2, post = look.group({ at: [Math.sin(at) * OUT, -0.98, -Math.cos(at) * OUT], turn: [0, -at, 0] });
    look.mesh(S.rod([0, -0.75, 0], [0, 0.34, 0], 0.07, 12), P.steel, { on: post });
    look.mesh(S.turned([[0.11, 0], [0.11, 0.1], [0, 0.14]], 16), P.brass, { on: post, at: [0, 0.32, 0], turn: [-Math.PI / 2, 0, 0], cast: false });
    const arm = look.group({ on: post });
    // The board, tip towards the side it names. Its back reads FLY, and points the other way once it has swung round.
    const board = (k) => S.polygon(s > 0
      ? [[-W / 2 + k, -H / 2 + k], [W / 2 - k * 0.4, -H / 2 + k], [W / 2 + TIP - k * 1.5, 0], [W / 2 - k * 0.4, H / 2 - k], [-W / 2 + k, H / 2 - k]]
      : [[-W / 2 + k * 0.4, -H / 2 + k], [W / 2 - k, -H / 2 + k], [W / 2 - k, H / 2 - k], [-W / 2 + k * 0.4, H / 2 - k], [-W / 2 - TIP + k * 1.5, 0]]);
    look.mesh(S.cut(board(0), 0.12, 0.02), P.brass, { on: arm, at: [0, 0, 0.06] });
    const cream = look.paint(C.cream, { gloss: 0.4 });
    look.mesh(S.cut(board(0.055), 0.17, 0), cream, { on: arm, at: [0, 0, 0.035], cast: false });
    const word = (says, turn, z) => look.mesh(S.face(W, H), look.paint('#ffffff', { decal: true, print: printed(W, H, (pen, w, h) => pen.text(says, w / 2, h / 2 + 0.02, { ...LABEL, weight: 800, size: 0.29, fill: C.ink })) }), { on: arm, at: [0, 0, z], turn: [0, turn, 0], cast: false });
    word(text, 0, 0.215); word('FLY', Math.PI, 0.025);
    parts[key] = stage.hands.add(new Sign({ name, body: post, side, gaze, looking, pose: (v) => { arm.rotation.y = v * Math.PI; arm.position.z = -0.12 * Math.cos(v * Math.PI); } }));
  }
  return { parts };
}
