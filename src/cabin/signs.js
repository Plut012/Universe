// Two small brass pointers, one on each corner post, that turn your head: for a finger, or a mouse that
// points. Each points to its side; when you look that way it swings round on its post and points the way
// back. A press turns your head and leaves it; holding is a glance, and letting go looks back.
// They carry no words. With keys it is 1, 2 and 3.
import * as THREE from 'three';
import * as S from '../look/shapes.js';
import { Control } from '../controls/control.js';
import { Spring } from '../controls/motion.js';
import { BAY } from './shell.js';

const W = 0.46, H = 0.28, TIP = 0.28;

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
  for (const [key, side, s, name] of [['signLeft', 'left', -1, 'Look left at the ship, or back'], ['signRight', 'right', 1, 'Look right at the trip and the log, or back']]) {
    // On the brass collar of the rib that stands in front of each corner post.
    const at = (s * BAY) / 2, post = look.group({ at: [s * 6.88, -0.9, -11.05], turn: [0, -at, 0] });
    look.mesh(S.turned([[0.07, 0], [0.07, 0.2], [0, 0.24]], 14), P.brass, { on: post, at: [0, 0, -0.2], cast: false });
    const arm = look.group({ on: post });
    // An arrowhead, tip towards the side it turns you to. Swung round, it points the other way.
    const board = S.polygon(s > 0 ? [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2 + TIP, 0], [W / 2, H / 2], [-W / 2, H / 2]] : [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2], [-W / 2 - TIP, 0]]);
    look.mesh(S.cut(board, 0.1, 0.025), P.brass, { on: arm, at: [0, 0, 0.05] });
    const reach = look.mesh(new THREE.BoxGeometry(W + TIP + 0.5, H + 0.5, 0.5), P.brass, { on: post, cast: false }); // a finger is not that fine
    reach.visible = false;
    parts[key] = stage.hands.add(new Sign({ name, body: arm, hit: post, side, gaze, looking, pose: (v) => { arm.rotation.y = v * Math.PI; arm.position.z = -0.1 * Math.cos(v * Math.PI); } }));
  }
  return { parts };
}
