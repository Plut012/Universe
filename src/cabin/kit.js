// What the whole cabin is made from: its colours, its paints, and the parts that repeat
// (dials, legend lamps, toggles, enamel plates, bare metal).
import * as THREE from 'three';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Needle } from '../controls/readouts.js';
import { Switch } from '../controls/lever.js';

export const C = {
  frame: '#4f6f6c', frameLight: '#7d9d93', frameDark: '#2c4245', // the hull's enamel: deep sea green
  walnut: '#90502b', umber: '#5a301d', cream: '#f0dfb8', biscuit: '#d9c08e', brass: '#dba946', steel: '#b6b5a6',
  leather: '#4a2a22', soot: '#231a1c', glass: '#2b1711', amber: '#ffb545', lit: '#ffd48a', red: '#d9482c',
  leaf: '#9bd884', bone: '#fff3d6', paper: '#f3e8c9', ink: '#2c211c', rust: '#bd4a2a', teal: '#3d8f88', primer: '#8b4a2f',
  panel: '#46514d', panelDark: '#2b3331', engraved: '#ddd3b6', // the panels: hammered grey metal, and lettering cut into it
  chart: '#0d2a33', chartLine: '#4fb0a8',
};
export const LABEL = { font: 'Jost', weight: 600, spacing: 0.07 };
export const NUM = { font: 'Barlow Condensed', weight: 700, spacing: 0.02 };
export const SWEEP = 2.1; // a dial's needle runs from +SWEEP to -SWEEP radians

export const holed = (shape, ...holes) => { shape.holes.push(...holes); return shape; };
export const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** The paints used everywhere, made once so that parts match. */
export function paints(look) {
  return {
    frame: look.paint(C.frame, { gloss: 0.25 }), frameLight: look.paint(C.frameLight, { gloss: 0.25 }), frameDark: look.paint(C.frameDark),
    panel: look.paint(C.panel, { gloss: 0.3 }), panelDark: look.paint(C.panelDark, { gloss: 0.15 }), cream: look.paint(C.cream, { gloss: 0.4 }),
    biscuit: look.paint(C.biscuit, { gloss: 0.3 }), brass: look.paint(C.brass, { gloss: 1 }), steel: look.paint(C.steel, { gloss: 0.8 }),
    soot: look.paint(C.soot, { gloss: 0.5 }), leather: look.paint(C.leather), red: look.paint(C.red, { gloss: 0.8 }),
    bone: look.paint(C.bone, { flat: 0.55 }), paper: look.paint(C.paper),
  };
}

/** Hammered metal: a dull paint with a fine tooth to it, rubbed brighter here and there. */
export function metal(pen, w, h, seed = 1, colour = C.panel) {
  const r = scatter(seed), light = mix(colour, '#ffffff', 0.1), dark = mix(colour, '#000000', 0.18);
  pen.fillStyle = colour; pen.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h * 26; i++) { pen.globalAlpha = r(0.15, 0.5); pen.disc(r(0, w), r(0, h), r(0.008, 0.026), i % 2 ? light : dark); }
  for (let i = 0; i < w * h * 0.6; i++) { const x = r(0, w), y = r(0, h), l = r(0.1, 0.5), a = r(-0.4, 0.3); pen.globalAlpha = r(0.2, 0.5); pen.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], r(0.006, 0.012), light); }
  pen.globalAlpha = 1;
}

/** Enamel that has been lived with: a few scuffs, and chips at the edges showing primer. */
export function enamel(pen, w, h, colour, seed = 1, worn = 1) {
  const r = scatter(seed + 50);
  pen.fillStyle = colour; pen.fillRect(0, 0, w, h);
  const lighter = mix(colour, '#ffffff', 0.12), darker = mix(colour, '#000000', 0.14);
  for (let i = 0; i < w * h * 0.5 * worn; i++) {
    const x = r(0, w), y = r(0, h), l = r(0.08, 0.45), a = r(-0.5, 0.3);
    pen.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], r(0.006, 0.012), i % 2 ? lighter : darker);
  }
  for (let i = 0; i < (w + h) * 0.7 * worn; i++) {
    const side = Math.floor(r(0, 4)), along = r(0, 1), size = r(0.025, 0.09);
    const [x, y] = [[along * w, 0.02], [along * w, h - 0.02], [0.02, along * h], [w - 0.02, along * h]][side];
    pen.beginPath();
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, d = size * r(0.5, 1.1); pen.lineTo(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d); }
    pen.closePath();
    pen.fillStyle = r() < 0.6 ? C.primer : '#30383a'; pen.fill();
  }
}

/** A plate with printed artwork on its face, screwed down at the corners if asked. */
export function plate(look, on, { w, h, depth = 0.12, at, turn, r = 0.14, colour = C.cream, wood = false /* bare metal, not enamel */, seed = 1, worn = 1, screws = null, art = null, density }) {
  const g = look.group({ on, at, turn });
  look.mesh(S.slab(w, h, depth, r, 0.035), look.paint(wood ? C.panelDark : mix(colour, '#000000', 0.08), { gloss: 0.2 }), { on: g });
  const print = printed(w - 0.07, h - 0.07, (pen, pw, ph) => { (wood ? metal(pen, pw, ph, seed, C.panel) : enamel(pen, pw, ph, colour, seed, worn)); art?.(pen, pw, ph); }, { density: density ?? (w > 7 ? 120 : 200) });
  g.face = look.mesh(S.face(w - 0.07, h - 0.07, r), look.paint('#ffffff', { gloss: wood ? 0.12 : 0.3, print }), { on: g, at: [0, 0, depth + 0.004], cast: false });
  if (screws) {
    const x = w / 2 - 0.17, y = h / 2 - 0.17;
    g.add(S.screws(screws, [[-x, -y, depth], [x, -y, depth], [-x, y, depth], [x, y, depth]], 0.07));
  }
  return g;
}

/** Lettering laid straight onto whatever is behind it. */
export function lettering(look, on, { w, h, at, turn, draw, density = 220 }) {
  return look.mesh(S.face(w, h), look.paint('#ffffff', { decal: true, print: printed(w, h, draw, { density }) }), { on, at, turn, cast: false });
}

/**
 * A round dial face: dark glass with lit markings. `zones` are [from, to, colour] in 0..1.
 * `draw(pen, at)` adds to it; `at(value, k)` gives a point at k radii.
 */
export function dialFace(r, { label = '', sub = '', zones = [], marks = 10, ends = null, draw = null } = {}) {
  const d = r * 2;
  return printed(d, d, (pen) => {
    pen.fillStyle = C.glass; pen.fillRect(0, 0, d, d);
    pen.translate(r, r);
    const angle = (v) => -Math.PI / 2 - (SWEEP - 2 * SWEEP * v);
    const at = (v, k) => [Math.cos(angle(v)) * k * r, Math.sin(angle(v)) * k * r];
    pen.lineCap = 'butt';
    for (const [lo, hi, colour] of zones) {
      pen.beginPath(); pen.arc(0, 0, r * 0.83, angle(lo), angle(hi));
      pen.lineWidth = r * 0.13; pen.strokeStyle = colour; pen.stroke();
    }
    pen.lineCap = 'round';
    for (let i = 0; i <= marks * 2; i++) pen.line([at(i / (marks * 2), 0.9), at(i / (marks * 2), i % 2 ? 0.8 : 0.72)], r * (i % 2 ? 0.022 : 0.045), C.lit);
    // Beside the hub, inside the first and last marks, clear of the name below.
    if (ends) ends.forEach((text, i) => text && pen.text(text, (i ? 0.55 : -0.55) * r, r * 0.12, { ...NUM, size: r * 0.25, fill: C.lit }));
    pen.text(label, 0, r * 0.42, { ...LABEL, size: r * 0.27, fill: C.bone });
    // Low on the face the glass is narrow, and the bezel stands proud of it: a longer line is set in narrower type.
    if (sub) pen.text(sub, 0, r * 0.65, { ...(sub.length > 8 ? { ...NUM, spacing: 0 } : LABEL), size: r * (sub.length > 8 ? 0.18 : 0.17), fill: C.lit });
    draw?.(pen, at);
  }, { density: 250 });
}

/**
 * A dial in a bezel, brass unless told otherwise, `rim` wide. `needles` are { length, width, colour, speed }. Returns the needles, and
 * `power(p)` to set how brightly it is lit from behind.
 */
export function dial(look, P, on, { at, r = 0.56, print, needles = [{}], rim = 0.13, bezel = P.brass }) {
  const g = look.group({ on, at });
  look.mesh(S.turned([[r + rim, 0], [r + rim, 0.1], [r + rim * 0.6, 0.2], [r + 0.01, 0.22], [r, 0.12]], 56), bezel, { on: g });
  const face = look.paint('#ffffff', { print });
  look.mesh(S.discFace(r + 0.005), face, { on: g, at: [0, 0, 0.05], cast: false });
  const out = { group: g, face, needles: [], power: (p) => { face.uniforms.uFlat.value = 0.25 + 0.7 * p; } };
  needles.forEach(({ length = 0.82, width = 0.045, colour = C.bone, tip = C.red, speed = 9 }, i) => {
    const arm = look.group({ on: g, at: [0, 0, 0.085 + i * 0.022] });
    const l = length * r, w = width * r * 2;
    look.mesh(S.cut(S.polygon([[-w, -0.16 * r], [w, -0.16 * r], [w * 0.4, l * 0.72], [-w * 0.4, l * 0.72]]), 0.016, 0), look.paint(colour, { flat: 0.6 }), { on: arm, cast: false });
    look.mesh(S.cut(S.polygon([[-w * 0.4, l * 0.72], [w * 0.4, l * 0.72], [0, l]]), 0.016, 0), look.paint(tip, { flat: 0.7 }), { on: arm, cast: false });
    out.needles.push(new Needle({ body: arm, from: SWEEP, to: -SWEEP, speed }));
  });
  look.mesh(S.turned([[r * 0.13, 0], [r * 0.13, 0.03], [r * 0.08, 0.05], [0, 0.05]], 20), P.brass, { on: g, at: [0, 0, 0.09 + needles.length * 0.022], cast: false });
  out.power(1);
  return out;
}

/** A small window with a word behind it that lights in a colour. Dark when off; the word can still be made out. */
export class Legend {
  constructor(look, P, on, { at, w = 0.72, h = 0.34, text, size = 0.15, turn, dark = '#6a4a30' }) {
    const g = look.group({ on, at, turn });
    look.mesh(S.slab(w + 0.1, h + 0.1, 0.09, 0.05, 0.025), P.soot, { on: g });
    this.paint = look.paint(dark, { glowColour: C.amber, print: printed(w, h, (pen) => {
      pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, w, h);
      text.split('\n').forEach((line, i, all) => pen.text(line, w / 2, h / 2 + (i - (all.length - 1) / 2) * size * 1.05 + size * 0.04, { ...LABEL, weight: 700, size, fill: '#1c0f0a', max: w - 0.06 }));
    }, { density: 260 }) });
    this.mesh = look.mesh(S.face(w, h, 0.03), this.paint, { on: g, at: [0, 0, 0.094], cast: false });
    this.level = 0;
  }
  /** `level` 0..1; a filament, so it warms quickly and fades slowly. */
  update(dt, level, colour = C.amber) {
    this.level += (level - this.level) * (1 - Math.exp(-dt / (level > this.level ? 0.07 : 0.3)));
    this.paint.uniforms.uGlow.value = Math.min(1, this.level) * 0.92;
    if (level > 0.02) this.paint.uniforms.uGlowColour.value.set(colour);
  }
}

/** A bat-handled toggle on a round boss. Up is on. */
export function toggle(look, P, hands, on, { at, name, start = 0, words, onThrow, size = 1 }) {
  const g = look.group({ on, at });
  look.mesh(S.turned([[0.26 * size, 0], [0.26 * size, 0.05], [0.17 * size, 0.12], [0, 0.12]], 6), P.steel, { on: g });
  const bat = look.group({ on: g, at: [0, 0, 0.08] });
  look.mesh(S.turned([[0.055 * size, 0], [0.1 * size, 0.46 * size], [0.085 * size, 0.53 * size], [0, 0.55 * size]], 20), look.paint(C.steel, { gloss: 1 }), { on: bat });
  const tip = look.group({ on: bat, at: [0, 0, 0.5 * size] });
  const reach = new THREE.Mesh(new THREE.BoxGeometry(0.8 * size, 0.76 * size, 0.8 * size)); // no taller, or it would take presses meant for the switch under it
  reach.visible = false; reach.position.z = 0.3 * size;
  g.add(reach);
  return hands.add(new Switch({ name, body: bat, hit: reach, grip: tip, start, words, onThrow, pose: (p) => { bat.rotation.x = 0.6 - p * 1.2; } }));
}

/** A round jewel lamp in a bezel. Returns its paint; set uGlow on it. */
export function jewel(look, P, on, { at, size = 0.11, colour = C.amber, dark = '#6e4018', bezel = P.brass }) {
  look.mesh(S.ring(size + 0.06, size - 0.01, 0.09, 0.025, 24), bezel, { on, at });
  const paint = look.paint(dark, { glowColour: colour, gloss: 1 });
  look.mesh(S.turned([[size, 0], [size * 0.9, 0.07], [size * 0.5, 0.11], [0, 0.12]], 20), paint, { on, at: [at[0], at[1], at[2] + 0.02], cast: false });
  return paint;
}
