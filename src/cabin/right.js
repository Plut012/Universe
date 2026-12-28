// Right is the trip and your life aboard: where the camera goes, the rack for plates, the log of
// where you have really been, a wall waiting for photographs, and a few things of your own.
// Most of it is empty. It is meant to want filling.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Page } from '../controls/key.js';
import { Lamp } from '../controls/readouts.js';
import { C, LABEL, NUM, holed, plate, toggle, walnut } from './kit.js';
import { WALL } from './shell.js';

export function buildRight({ look, P, stage, sound }, on, log) {
  const desk = look.group({ on, at: [0, -2.58, -9.57], turn: [-0.44, 0, 0] });
  look.mesh(S.slab(9.7, 3.6, 0.5, 0.1), P.umber, { on: desk, at: [0, -0.1, -0.5] });
  look.mesh(S.face(9.6, 3.5), look.paint('#ffffff', { gloss: 0.12, print: printed(9.6, 3.5, (pen, w, h) => walnut(pen, w, h, 17), { density: 90 }) }), { on: desk, at: [0, -0.1, 0.004], cast: false });
  // A leather writing top, let into the wood.
  look.mesh(S.slab(4.9, 2.6, 0.06, 0.12, 0.02), look.paint('#6b2f25'), { on: desk, at: [-1.3, 0.05, 0] });

  // --- The logbook: only places she has actually been ------------------------------------------------
  const BW = 2.0, BH = 2.3, book = look.group({ on: desk, at: [-1.3, 0.05, 0.06] });
  look.mesh(S.slab(BW * 2 + 0.2, BH + 0.16, 0.08, 0.06, 0.02), look.paint('#27403f'), { on: book });
  const pages = printed(BW * 2, BH, (pen, w, h) => {
    pen.fillStyle = C.paper; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#d8c79c'; pen.fillRect(BW - 0.03, 0, 0.06, h);
    const ink = '#2a2f55', rule = '#c9b98e';
    for (const x of [0, BW]) for (let y = 0.52; y < h - 0.1; y += 0.24) pen.line([[x + 0.14, y], [x + BW - 0.14, y]], 0.008, rule);
    pen.text('SHIP’S LOG', 0.16, 0.2, { ...LABEL, weight: 700, size: 0.16, align: 'left', fill: '#8a3a22' });
    pen.text('PLACE', 0.5, 0.43, { ...LABEL, weight: 600, size: 0.08, align: 'left', fill: '#8a3a22' }); pen.text('LY FROM HOME', BW - 0.16, 0.43, { ...LABEL, weight: 600, size: 0.08, align: 'right', fill: '#8a3a22' });
    // The newest entries, as many as the two pages hold.
    const rows = 7, shown = log.slice(-rows * 2);
    shown.forEach((e, i) => {
      const x = i < rows ? 0 : BW, y = 0.62 + (i % rows) * 0.24;
      pen.text(String(log.length - shown.length + i + 1), x + 0.16, y, { ...NUM, size: 0.15, align: 'left', fill: '#8a3a22' });
      pen.text(e.name, x + 0.5, y - 0.01, { font: 'Grand Hotel', size: 0.23, align: 'left', fill: ink, max: BW - 1.1 });
      pen.text(e.note ?? e.ly.toFixed(1), x + BW - 0.16, y - 0.01, { font: 'Grand Hotel', size: 0.21, align: 'right', fill: ink });
    });
  }, { density: 230 });
  const leaf = look.mesh(S.face(BW * 2, BH, 0.03), look.paint('#ffffff', { print: pages }), { on: book, at: [0, 0, 0.085], cast: false });
  look.mesh(S.rod([0.6, 1.35, 0.1], [1.9, 1.15, 0.1], 0.035, 8), look.paint('#d9a13a'), { on: book }); // a pencil
  look.mesh(S.rod([1.9, 1.15, 0.1], [2.02, 1.13, 0.1], 0.03, 8), P.soot, { on: book });
  const page = stage.hands.add(new Page({ name: 'Ship’s log', stage, body: leaf, hit: book, distance: 3.6,
    describe: () => log.map((e, i) => `${i + 1}: ${e.name}${e.note ? `, ${e.note}` : `, ${e.ly.toFixed(1)} light-years`}`).join('; ') }));

  // --- A baize tray for things brought back. Nothing has been, yet. -----------------------------------
  const tray = look.group({ on: desk, at: [3.05, 0.1, 0] });
  look.mesh(S.cut(holed(S.roundedRect(2.7, 2.1, 0.14), S.roundedHole(2.4, 1.8, 0.08)), 0.14, 0.04), P.brass, { on: tray });
  look.mesh(S.face(2.4, 1.8), look.paint('#2f5a48'), { on: tray, at: [0, 0, 0.012], cast: false });
  look.mesh(S.face(1.6, 0.24), look.paint('#ffffff', { decal: true, print: printed(1.6, 0.24, (pen) => pen.text('KEEPSAKES', 0.8, 0.13, { ...LABEL, weight: 700, size: 0.14, spacing: 0.18, fill: '#d9c08e' })) }), { on: tray, at: [0, -0.7, 0.02], cast: false });

  // --- The plate rack: empty until there is a camera -----------------------------------------------
  const rack = look.group({ on, at: [0.9, -1.3, -11.3], turn: [-Math.PI / 2, 0, 0] });
  look.mesh(S.slab(2.5, 1.5, 0.16, 0.08, 0.03), P.walnut, { on: rack });
  for (let i = 0; i < 8; i++) look.mesh(S.slab(0.07, 1.26, 0.95, 0.03, 0.02), P.brass, { on: rack, at: [-1.05 + i * 0.3, 0, 0.14] });
  look.mesh(S.slab(1.5, 0.3, 0.05, 0.05, 0.02), P.brass, { on, at: [0.9, -1.12, -10.52] });
  look.mesh(S.face(1.44, 0.26), look.paint('#ffffff', { decal: true, print: printed(1.44, 0.26, (pen) => pen.text('PLATES', 0.72, 0.14, { ...LABEL, weight: 700, size: 0.16, spacing: 0.18, fill: C.ink })) }), { on, at: [0.9, -1.12, -10.465], cast: false });
  // The book is held to the sloping desk as things are at sea: a ledge under it and a strap across.
  look.mesh(S.slab(4.5, 0.14, 0.26, 0.05, 0.03), P.brass, { on: desk, at: [-1.3, -1.2, 0.04] });
  look.mesh(S.slab(1.5, 0.16, 0.03, 0.02, 0.01), P.soot, { on: book, at: [1.55, 0.78, 0.09], turn: [0, 0, -0.8] });

  // --- A reading lamp over the log --------------------------------------------------------------------
  const lamp = look.group({ on, at: [-2.15, -1.3, -11.0] });
  look.mesh(S.turned([[0.34, 0], [0.34, 0.06], [0.1, 0.14], [0.06, 0.2]], 28), P.brass, { on: lamp, turn: [-Math.PI / 2, 0, 0] });
  look.mesh(S.bar([[0, 0.1, 0], [0, 1.5, 0.1], [0.2, 2.15, 0.6], [0.55, 2.3, 1.3], [0.75, 2.15, 1.75]], 0.045, 32), P.brass, { on: lamp, cast: false });
  const shade = look.mesh(S.turned([[0.14, 0], [0.5, 0.42], [0.53, 0.46]], 28), look.paint('#e8622a', { glowColour: '#ffc46a', side: THREE.DoubleSide, gloss: 0.6 }), { on: lamp, at: [0.75, 2.2, 1.72], turn: [Math.PI / 2 + 0.5, 0, 0], cast: false });
  const reading = new Lamp(look, { mesh: shade, colour: '#ffbf6a', reach: 5.2, strength: 0.8, warm: 0.2, fade: 0.5, dark: 0.1 });

  // --- A mug, and a cactus that has been everywhere you have ------------------------------------------
  const mug = look.group({ on, at: [-0.95, -1.3, -10.9], turn: [0, 0.6, 0] });
  look.mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.6, 24), look.paint(C.teal, { gloss: 0.7 }), { on: mug, at: [0, 0.3, 0] });
  look.mesh(new THREE.CylinderGeometry(0.305, 0.3, 0.14, 24), P.cream, { on: mug, at: [0, 0.38, 0] });
  look.mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), look.paint('#3a2216'), { on: mug, at: [0, 0.575, 0], cast: false });
  look.mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 16, Math.PI).rotateZ(-Math.PI / 2), look.paint(C.teal, { gloss: 0.7 }), { on: mug, at: [0.29, 0.3, 0] });
  const pot = look.group({ on, at: [2.95, -1.3, -11.2] });
  look.mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.5, 20), look.paint('#b8583a'), { on: pot, at: [0, 0.25, 0] });
  const cactus = look.group({ on: pot, at: [0, 0.5, 0] });
  const green = look.paint('#5f9a62');
  look.mesh(new THREE.CapsuleGeometry(0.24, 0.55, 6, 12), green, { on: cactus, at: [0, 0.45, 0] });
  look.mesh(new THREE.CapsuleGeometry(0.12, 0.25, 5, 10), green, { on: cactus, at: [0.3, 0.5, 0], turn: [0, 0, -0.5] });
  look.mesh(new THREE.SphereGeometry(0.1, 10, 8), look.paint('#f08aa0'), { on: cactus, at: [-0.05, 1.0, 0.08] });

  // --- Where the camera will go: a cradle at the porthole, with a tag on it ----------------------------
  const cradle = look.group({ on, at: [-3.6, -1.3, -11.6] });
  look.mesh(S.turned([[0.5, 0], [0.5, 0.08], [0.16, 0.16], [0.12, 0.2]], 28), P.brass, { on: cradle, turn: [-Math.PI / 2, 0, 0] });
  look.mesh(S.rod([0, 0.1, 0], [0, 1.3, 0], 0.1, 14), P.steel, { on: cradle });
  look.mesh(S.bar([[-0.75, 2.2, 0], [-0.75, 1.5, 0], [-0.4, 1.3, 0], [0.4, 1.3, 0], [0.75, 1.5, 0], [0.75, 2.2, 0]], 0.08, 32), P.brass, { on: cradle });
  for (const x of [-0.75, 0.75]) look.mesh(S.rod([x - 0.12 * Math.sign(x), 2.05, 0], [x + 0.1 * Math.sign(x), 2.05, 0], 0.13, 12), P.steel, { on: cradle });
  const tag = look.group({ on: cradle, at: [0.75, 1.62, 0.1] });
  look.mesh(S.rod([0, 0, 0], [0, -0.22, 0], 0.012, 5), P.soot, { on: tag, cast: false });
  look.mesh(S.face(0.95, 0.5, 0.05).translate(0, -0.47, 0), look.paint('#ffffff', { side: THREE.DoubleSide, print: printed(0.95, 0.5, (pen, w, h) => {
    pen.fillStyle = '#e9d7a6'; pen.fillRect(0, 0, w, h);
    pen.disc(w / 2, 0.07, 0.03, '#6b5a3a');
    pen.text('CAMERA', w / 2, 0.24, { ...LABEL, weight: 700, size: 0.14, fill: C.ink }); pen.text('goes here', w / 2, 0.39, { font: 'Grand Hotel', size: 0.16, fill: '#2a2f55' });
  }, { density: 260 }) }), { on: tag });

  // --- The wall: mounts for photographs not yet taken --------------------------------------------------
  const wall = look.group({ on, at: [4.3, 1.72, -WALL + 0.8] });
  plate(look, wall, { w: 5.5, h: 5.3, depth: 0.16, wood: true, seed: 41, r: 0.2, density: 110, art: (pen, w, h) => {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      const x = 0.42 + col * 1.62, y = 0.9 + row * 2.1, pw = 1.42, ph = 1.72;
      pen.globalAlpha = 0.16; pen.fillStyle = '#ffd9a0'; pen.fillRect(x, y, pw, ph); pen.globalAlpha = 1; // wood the sun has not reached, waiting
      for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + pw, y, -1, 1], [x, y + ph, 1, -1], [x + pw, y + ph, -1, -1]]) {
        pen.beginPath(); pen.moveTo(cx - sx * 0.03, cy - sy * 0.03); pen.lineTo(cx + sx * 0.26, cy - sy * 0.03); pen.lineTo(cx - sx * 0.03, cy + sy * 0.26); pen.closePath(); pen.fillStyle = '#2b1d18'; pen.fill();
      }
    }
  } });
  look.mesh(S.slab(2.9, 0.42, 0.08, 0.08, 0.03), P.brass, { on: wall, at: [0, 2.32, 0.16] });
  look.mesh(S.face(2.8, 0.34), look.paint('#ffffff', { decal: true, print: printed(2.8, 0.34, (pen) => pen.text('PHOTOGRAPHS', 1.4, 0.18, { ...LABEL, weight: 700, size: 0.2, spacing: 0.2, fill: C.ink })) }), { on: wall, at: [0, 2.32, 0.245], cast: false });

  // --- A loudspeaker, and the switch that shuts it up ------------------------------------------------------
  const speaker = look.group({ on, at: [0.25, 1.35, -WALL + 0.8] });
  look.mesh(S.slab(1.5, 1.9, 0.14, 0.12, 0.04), P.cream, { on: speaker });
  look.mesh(S.ring(0.6, 0.5, 0.1, 0.03, 40), P.brass, { on: speaker, at: [0, 0.27, 0.14] });
  look.mesh(S.discFace(0.51, 40), look.paint('#ffffff', { print: printed(1.02, 1.02, (pen, w, h) => {
    pen.fillStyle = '#3a2a22'; pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) pen.disc(0.05 + i * 0.077 + (j % 2) * 0.038, 0.05 + j * 0.077, 0.021, '#140d0b');
  }) }), { on: speaker, at: [0, 0.27, 0.15], cast: false });
  look.mesh(S.face(0.7, 0.2), look.paint('#ffffff', { decal: true, print: printed(0.7, 0.2, (pen) => pen.text('SOUND', 0.35, 0.11, { ...LABEL, weight: 700, size: 0.15, fill: C.ink })) }), { on: speaker, at: [-0.3, -0.62, 0.145], cast: false });
  const quiet = sound && toggle(look, P, stage.hands, speaker, { at: [0.36, -0.62, 0.14], name: 'Sound', start: sound.on ? 1 : 0, words: ['off', 'on'], size: 0.62, onThrow: (v) => sound.set(!!v) });

  // --- The ship's clock, on Universal Time ---------------------------------------------------------------
  const clock = look.group({ on, at: [0.25, 3.15, -WALL + 0.8] }), R = 0.72;
  look.mesh(S.turned([[R + 0.16, 0], [R + 0.16, 0.16], [R + 0.08, 0.26], [R, 0.26], [R, 0.1]], 48), P.brass, { on: clock });
  look.mesh(S.discFace(R + 0.01), look.paint('#ffffff', { print: printed(R * 2, R * 2, (pen, w) => {
    pen.fillStyle = C.cream; pen.fillRect(0, 0, w, w); pen.translate(w / 2, w / 2);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.2832, k = i % 5 ? 0.64 : 0.57; pen.line([[Math.sin(a) * 0.68, -Math.cos(a) * 0.68], [Math.sin(a) * k, -Math.cos(a) * k]], i % 5 ? 0.012 : 0.03, C.ink); }
    for (let i = 3; i <= 12; i += 3) { const a = (i / 12) * 6.2832; pen.text(String(i), Math.sin(a) * 0.42, -Math.cos(a) * 0.42, { ...NUM, size: 0.24, fill: C.ink }); }
    pen.text('UT', 0, 0.22, { ...LABEL, weight: 700, size: 0.11, fill: '#8a3a22' });
  }) }), { on: clock, at: [0, 0, 0.1], cast: false });
  const hand = (l, w, colour, z) => { const h = look.group({ on: clock, at: [0, 0, z] }); look.mesh(S.cut(S.polygon([[-w, -0.1], [w, -0.1], [w * 0.5, l], [-w * 0.5, l]]), 0.015, 0), look.paint(colour, { flat: 0.4 }), { on: h, cast: false }); return h; };
  const hour = hand(0.36, 0.032, C.ink, 0.13), minute = hand(0.55, 0.024, C.ink, 0.15), second = hand(0.6, 0.011, C.red, 0.17);

  let entries = -1, tick = -1;
  return {
    parts: { log: page, ...(quiet && { sound: quiet }) }, tag, cactus,
    update(dt, s) {
      if (quiet && !quiet.held && quiet.state !== (sound.on ? 1 : 0)) { quiet.state = sound.on ? 1 : 0; quiet.spring.target = quiet.state; }
      if (entries !== log.length) { entries = log.length; pages.redraw(); }
      reading.update(dt, 0.95 * s.power);
      const now = new Date(), sec = now.getUTCSeconds(), m = now.getUTCMinutes() + sec / 60, h = now.getUTCHours() + m / 60;
      hour.rotation.z = -(h / 12) * 6.2832; minute.rotation.z = -(m / 60) * 6.2832;
      second.rotation.z = -((sec + Math.min(1, now.getUTCMilliseconds() / 70) - 1) / 60) * 6.2832;
      // Loose things answer the ship: the tag swings, the cactus nods.
      tag.rotation.z = s.swing.x * 0.9; tag.rotation.x = s.swing.y * 0.9;
      cactus.rotation.z = s.swing.x * 0.12 + s.tremble(31) * 0.6;
      const ticked = sec !== tick; tick = sec;
      return ticked || Math.abs(s.swing.x) + Math.abs(s.swing.y) > 0.002;
    },
  };
}
