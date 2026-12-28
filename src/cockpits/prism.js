// Prism: an atomic-age observatory. Sweep through a star's colours; where one is missing, an
// element lamp lights to say what took it.
import * as THREE from 'three';
import { Look } from '../look/look.js';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Sky } from '../sky/sky.js';
import { AU_IN_LY, attitudeFor, sunDirection } from '../sky/coords.js';
import { Knob, detents } from '../controls/knob.js';
import { Switch } from '../controls/lever.js';
import { Key, KeyBank, Page } from '../controls/key.js';
import { Lamp, Needle } from '../controls/readouts.js';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { ELEMENTS, LONG, SHORT, STARS, brightness, colourOf, linesAt, linesOf } from './spectra.js';

const C = { turquoise: '#45aa9c', teal: '#1f6466', coral: '#e8694a', cream: '#f7e9c4', mustard: '#e2ac38', plum: '#3a1c3a', ink: '#241022', brass: '#d9a545' };
const TINT = { H: '#ff9478', He: '#ffe98c', Na: '#ffb93c', Mg: '#b4ec93', Fe: '#ffd3ad', Ca: '#d3b2ff', TiO: '#ff7a52' };
const NOTE = { TiO: 196, Fe: 262, Ca: 330, Na: 392, H: 440, Mg: 523, He: 659 };
const WINDOW = { x: 0, y: 1.08, r: 2.5, wall: -12.4 };
const FED = { font: 'Federo', fill: C.ink };
const START = { star: 4, nm: 593.6 }; // Betelgeuse, just redward of sodium

export function prism(stage) {
  const look = new Look({ ink: C.ink, key: '#fff3d8', shade: '#7466a0', from: [0.42, 0.9, 0.75], lamps: 9 });
  const sky = new Sky(stage.stars, { deep: '#12081f', ground: '#2a1742', band: '#583460', bandLight: '#b67f88', mark: 'spark', rays: 16, size: 1.35 });
  const { hands, sound } = stage;
  const paint = {
    cream: look.paint(C.cream, { gloss: 0.4 }), turquoise: look.paint(C.turquoise, { gloss: 0.4 }), teal: look.paint(C.teal),
    coral: look.paint(C.coral, { gloss: 0.5 }), brass: look.paint(C.brass, { gloss: 1 }), plum: look.paint(C.plum, { gloss: 0.3 }),
  };

  // --- State --------------------------------------------------------------------------------------
  let chosen = START.star;
  let nm = START.nm;
  // What each star has shown so far: paper traced, and lines met.
  const SAMPLES = (LONG - SHORT) * 2 + 1;
  const notebook = STARS.map(() => ({ traced: new Uint8Array(SAMPLES), met: new Set() }));
  const curve = STARS.map((s) => Float32Array.from({ length: SAMPLES }, (_, i) => brightness(SHORT + i / 2, s)));
  const trace = (from, to) => { for (let i = Math.floor((Math.min(from, to) - SHORT) * 2); i <= (Math.max(from, to) - SHORT) * 2; i++) if (i >= 0 && i < SAMPLES) notebook[chosen].traced[i] = 1; };
  trace(START.nm, 668);

  sunburst(look, paint);

  // --- Element lamps -----------------------------------------------------------------------------
  const lampOf = {};
  Object.keys(ELEMENTS).forEach((element, i) => {
    const a = Math.PI / 2 + (3 - i) * 0.7, at = [WINDOW.x + Math.cos(a) * 3.3, WINDOW.y + Math.sin(a) * 3.3, WINDOW.wall + 0.4];
    const print = printed(1.1, 1.1, (pen, w) => drawRoundel(pen, w, element, linesOf({ shows: { [element]: 1 } }), notebook[chosen].met));
    look.mesh(S.ring(0.62, 0.53, 0.2, 0.04, 48), paint.brass, { at });
    const mesh = look.mesh(S.discFace(0.55, 48), look.paint('#b3a3b0', { print, glowColour: TINT[element] }), { at: [at[0], at[1], at[2] + 0.1], cast: false });
    lampOf[element] = { print, lamp: new Lamp(look, { mesh, colour: TINT[element], reach: 2.6, strength: 0.75, halo: 1.25, warm: 0.05, fade: 0.45 }), hold: 0 };
  });

  // --- Console -----------------------------------------------------------------------------------
  const desk = look.group({ at: [0, -2.3, -9.25], turn: [-0.42, 0, 0] });
  const outline = (k) => {
    const s = new THREE.Shape();
    s.moveTo(-7.6 - k, -1.9).lineTo(-7.6 - k, 0.7 + k).quadraticCurveTo(-7.0, 1.12 + k, -5.6, 1.08 + k).quadraticCurveTo(-4.2, 1.06 + k, -3.4, 1.28 + k)
      .quadraticCurveTo(0, 1.72 + k, 3.4, 1.28 + k).quadraticCurveTo(4.2, 1.06 + k, 5.6, 1.08 + k).quadraticCurveTo(7.0, 1.12 + k, 7.6 + k, 0.7 + k).lineTo(7.6 + k, -1.9);
    return s;
  };
  look.mesh(S.cut(outline(0.16), 0.5, 0.08), paint.coral, { on: desk, at: [0, 0, -0.66] });
  look.mesh(S.cut(outline(0), 0.6, 0.08), paint.turquoise, { on: desk, at: [0, 0, -0.6] });

  // --- Spectrum strip ------------------------------------------------------------------------------
  const STRIP = { w: 7.5, h: 0.84, y: 0.68, scale: 0.25 };
  const across = (w) => ((w - SHORT) / (LONG - SHORT) - 0.5) * STRIP.w;
  const lozenge = (k) => {
    const [w, h] = [STRIP.w / 2 + 0.16 + k, STRIP.h / 2 + 0.12 + k], s = new THREE.Shape();
    s.moveTo(-w, -h).lineTo(w, -h).lineTo(w + 0.42 + k, 0).lineTo(w, h).lineTo(-w, h).lineTo(-w - 0.42 - k, 0).lineTo(-w, -h);
    return s;
  };
  look.mesh(S.cut(lozenge(0.12), 0.1, 0.03), paint.plum, { on: desk, at: [0, STRIP.y, 0] });
  const stripFrame = lozenge(0);
  stripFrame.holes.push(S.roundedHole(STRIP.w, STRIP.h, 0.05));
  look.mesh(S.cut(stripFrame, 0.24, 0.05), paint.brass, { on: desk, at: [0, STRIP.y, 0] });
  const stripPrint = printed(STRIP.w, STRIP.h, (pen, w, h) => {
    const star = STARS[chosen], n = pen.canvas.width;
    pen.save();
    pen.setTransform(1, 0, 0, 1, 0, 0);
    for (let x = 0; x < n; x++) {
      const at = SHORT + ((x + 0.5) / n) * (LONG - SHORT), full = brightness(at, { ...star, shows: {} }), left = brightness(at, star) / full;
      const lit = (0.34 + 0.66 * full ** 0.6) * left ** 1.5;
      const [r, g, b] = colourOf(at);
      pen.fillStyle = `rgb(${r * lit},${g * lit},${b * lit})`;
      pen.fillRect(x, 0, 1, pen.canvas.height);
    }
    pen.restore();
    pen.fillStyle = C.cream; pen.fillRect(0, h - STRIP.scale, w, STRIP.scale);
    pen.line([[0, h - STRIP.scale], [w, h - STRIP.scale]], 0.02, C.ink);
    for (let v = 390; v < 750; v += 10) {
      const x = w / 2 + across(v), long = v % 50 === 0;
      pen.line([[x, h - STRIP.scale], [x, h - STRIP.scale + (long ? 0.06 : 0.04)]], long ? 0.022 : 0.012, C.ink);
      if (long) pen.text(String(v), x, h - 0.095, { ...FED, size: 0.185 });
    }
    pen.text('nm', w - 0.22, h - 0.095, { ...FED, size: 0.17 });
  }, { density: 270 });
  const strip = look.mesh(S.face(STRIP.w, STRIP.h), look.paint('#ffffff', { print: stripPrint, flat: 1 }), { on: desk, at: [0, STRIP.y, 0.112], cast: false });
  const stripLight = look.lamp(strip, '#ffd9a0', 2.2);
  const caret = look.group({ on: desk, at: [across(nm), STRIP.y, 0.27] });
  look.mesh(new THREE.BoxGeometry(0.026, STRIP.h - STRIP.scale + 0.06, 0.02), look.paint(C.cream, { flat: 1 }), { on: caret, at: [0, STRIP.scale / 2, 0] });
  look.mesh(S.cut(S.polygon([[0, 0.4], [0.17, 0.7], [-0.17, 0.7]]), 0.08, 0.015), paint.coral, { on: caret, at: [0, 0, -0.02] });

  // --- The knob --------------------------------------------------------------------------------------
  const knobAt = [-0.1, -0.66];
  look.mesh(S.cut(star(1.06, 0.84, 16), 0.06, 0.02), look.paint(C.mustard), { on: desk, at: [...knobAt, 0] });
  const dialKnob = look.group({ on: desk, at: [...knobAt, 0.07] });
  look.mesh(S.turned([[0.76, 0], [0.76, 0.1], [0.68, 0.18], [0, 0.18]]), look.paint(C.teal, { gloss: 0.5 }), { on: dialKnob });
  look.mesh(S.gripped(0.64, 0.52, 9, 0.1, 0.09), look.paint(C.teal, { gloss: 0.8 }), { on: dialKnob });
  look.mesh(S.cut(star(0.46, 0.18, 8), 0.07, 0.02), look.paint(C.cream, { gloss: 0.4 }), { on: dialKnob, at: [0, 0, 0.52] });
  look.mesh(S.turned([[0.15, 0.52], [0.14, 0.66], [0, 0.7]], 28), look.paint(C.coral, { gloss: 1 }), { on: dialKnob });
  const span = () => tuning.prism.turnsAcross * Math.PI * 2;
  const angleOf = (w) => ((w - SHORT) / (LONG - SHORT)) * span();
  const sweep = hands.add(new Knob({
    name: 'Wavelength knob', body: dialKnob, step: 0.2, tick: Math.PI / 12,
    rotor: { angle: angleOf(START.nm), min: 0, max: span(), pull: detents(() => linesOf(STARS[chosen]).map((l) => angleOf(l.nm)), 0.16, () => tuning.detentStrength * 0.9) },
    onTick: (v) => sound.hit({ pitch: 1900, decay: 0.01, loud: 0.02 + v * 0.03, kind: 'triangle' }),
    onBump: () => sound.hit({ pitch: 160, decay: 0.12, loud: 0.3, noise: 0.2, cut: 500 }),
    describe: () => { const l = linesAt(nm, STARS[chosen], tuning.prism.lineWidthNm); return `${nm.toFixed(1)} nanometres${l.length ? `, ${l[0].name}` : ''}`; },
  }));

  // --- Star keys -----------------------------------------------------------------------------------
  const keyWide = 0.98;
  look.mesh(S.slab(keyWide * 5 + 0.26, 1.24, 0.1, 0.12), paint.plum, { on: desk, at: [3.98, -0.72, 0] });
  const keys = STARS.map((s, i) => {
    const g = look.group({ on: desk, at: [3.98 + (i - 2) * keyWide, -0.72, 0.06] });
    look.mesh(S.slab(keyWide - 0.06, 1.02, 0.42, 0.07, 0.05), paint.cream, { on: g });
    const cap = look.mesh(S.face(keyWide - 0.14, 0.94, 0.05), look.paint('#ffffff', { glowColour: '#ffe6ae', print: printed(keyWide - 0.14, 0.94, (pen, w, h) => {
      pen.fillStyle = C.cream; pen.fillRect(0, 0, w, h);
      const hue = ['#a9c4ff', '#dbe7ff', '#ffe08a', '#ffb060', '#f2683c'][i];
      pen.save(); pen.translate(w / 2, 0.36);
      pen.beginPath(); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832, r = k % 2 ? 0.14 : 0.28; pen.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } pen.closePath();
      pen.fillStyle = hue; pen.fill(); pen.lineWidth = 0.02; pen.strokeStyle = C.ink; pen.stroke();
      pen.restore();
      pen.text(s.name, w / 2, 0.79, { ...FED, size: 0.21, max: w - 0.12 });
    }) }), { on: g, at: [0, 0, 0.424], cast: false });
    return hands.add(new Key({ name: `${s.name}, ${s.kelvin} kelvin`, body: g, face: cap.material, stay: 0.75, pose: (p) => { g.position.z = 0.06 - p * 0.24; } }));
  });
  const bank = new KeyBank(keys, chosen, (i) => {
    chosen = i;
    stripPrint.redraw();
    refresh();
    sound.hit({ pitch: 523 * [1.5, 1.335, 1.125, 1, 0.75][i], decay: 0.9, loud: 0.22, parts: [1, 2.01, 3.9] });
    from.copy(sky.attitude);
    swing.set(0);
    swing.target = 1;
  });

  // --- Temperature ---------------------------------------------------------------------------------
  const gaugeAt = [5.62, 0.56], R = 0.62;
  look.mesh(S.cut(star(R + 0.42, R + 0.1, 12), 0.05, 0.015), look.paint(C.mustard), { on: desk, at: [...gaugeAt, 0] });
  look.mesh(S.ring(R + 0.11, R, 0.26, 0.05, 56), paint.brass, { on: desk, at: [...gaugeAt, 0] });
  const heat = (k) => (k - 3000) / 10000, sweepAngle = (v) => 2.2 - v * 4.4;
  look.mesh(S.discFace(R + 0.01), look.paint('#ffffff', { print: printed(R * 2.02, R * 2.02, (pen, w) => {
    pen.fillStyle = C.cream; pen.fillRect(0, 0, w, w); pen.translate(w / 2, w / 2);
    [['#f2683c', 0, 0.12], ['#ffb060', 0.12, 0.25], ['#ffe08a', 0.25, 0.45], ['#dbe7ff', 0.45, 0.75], ['#a9c4ff', 0.75, 1]].forEach(([c, a, b]) => {
      pen.beginPath(); pen.arc(0, 0, 0.59, -Math.PI / 2 - sweepAngle(a), -Math.PI / 2 - sweepAngle(b)); pen.lineWidth = 0.09; pen.lineCap = 'butt'; pen.strokeStyle = c; pen.stroke();
    });
    for (let k = 3; k <= 13; k++) {
      const a = -sweepAngle(heat(k * 1000)), [x, y] = [Math.sin(a), -Math.cos(a)];
      pen.line([[x * 0.63, y * 0.63], [x * 0.54, y * 0.54]], 0.018, C.ink);
      if (k % 2 === 1) pen.text(String(k), x * 0.42, y * 0.42, { ...FED, size: 0.19 });
    }
    pen.text('1000 K', 0, 0.36, { ...FED, size: 0.16 });
  }) }), { on: desk, at: [...gaugeAt, 0.06], cast: false });
  const heatHand = look.group({ on: desk, at: [...gaugeAt, 0.12] });
  look.mesh(S.cut(S.polygon([[-0.035, -0.14], [0.035, -0.14], [0.012, 0.52], [-0.012, 0.52]]), 0.02, 0), look.paint(C.coral, { flat: 0.4 }), { on: heatHand });
  look.mesh(S.turned([[0.07, 0], [0.06, 0.05], [0, 0.06]], 20), paint.brass, { on: heatHand });
  const thermometer = new Needle({ body: heatHand, from: sweepAngle(0), to: sweepAngle(1), value: heat(STARS[chosen].kelvin), speed: 7 });

  // --- Pen recorder ----------------------------------------------------------------------------------
  const PAPER = { w: 3.7, h: 1.3, perNm: 0.045 }, paperAt = [-4.5, -0.7], penX = 0.62;
  const paperFrame = S.roundedRect(PAPER.w + 0.36, PAPER.h + 0.36, 0.22);
  paperFrame.holes.push(S.roundedHole(PAPER.w, PAPER.h, 0.08));
  look.mesh(S.cut(paperFrame, 0.3, 0.07), paint.cream, { on: desk, at: [...paperAt, 0] });
  const paperPrint = printed(PAPER.w, PAPER.h, (pen, w, h) => drawPaper(pen, w, h), { density: 230 });
  const paper = look.mesh(S.face(PAPER.w, PAPER.h), look.paint('#ffffff', { print: paperPrint }), { on: desk, at: [...paperAt, 0.05], cast: false });
  const levelY = (v) => -PAPER.h / 2 + 0.14 + v * (PAPER.h - 0.42);
  const penAt = [paperAt[0] + (penX - 0.5) * PAPER.w];
  look.mesh(S.rod([penAt[0] + 0.09, paperAt[1] - PAPER.h / 2, 0.3], [penAt[0] + 0.09, paperAt[1] + PAPER.h / 2, 0.3], 0.035), paint.brass, { on: desk });
  const penHead = look.group({ on: desk, at: [penAt[0], 0, 0.22] });
  look.mesh(S.slab(0.24, 0.2, 0.16, 0.05, 0.03), paint.coral, { on: penHead, at: [0.12, 0, 0] });
  look.mesh(S.cut(S.polygon([[0.04, 0.06], [-0.02, 0], [0.04, -0.06]]), 0.06, 0.01), look.paint(C.ink), { on: penHead, at: [0, 0, 0.02] });
  const penLevel = new Spring(brightness(nm, STARS[chosen]), { speed: 30, ratio: 0.5 });
  hands.add(new Page({ name: 'Pen recorder', stage, body: paper, hit: paper, distance: 3.6, describe: () => `${STARS[chosen].name}: ${[...notebook[chosen].met].join(', ') || 'no lines met yet'}` }));

  function drawPaper(pen, w, h) {
    const x = (v) => w * penX + (v - nm) * PAPER.perNm, note = notebook[chosen];
    pen.fillStyle = '#f4eccd'; pen.fillRect(0, 0, w, h);
    const first = nm - (w * penX) / PAPER.perNm, last = nm + (w * (1 - penX)) / PAPER.perNm;
    for (let v = Math.ceil(first / 2) * 2; v <= last; v += 2) pen.line([[x(v), 0.0], [x(v), h]], v % 10 ? 0.005 : 0.013, '#9cc7b4');
    for (let i = 0; i <= 10; i++) pen.line([[0, h - 0.14 - (i / 10) * (h - 0.42)], [w, h - 0.14 - (i / 10) * (h - 0.42)]], i % 5 ? 0.005 : 0.013, '#9cc7b4');
    for (let v = Math.ceil(first / 20) * 20; v <= last; v += 20) if (v >= SHORT && v <= LONG) pen.text(String(v), x(v), h - 0.07, { ...FED, size: 0.13, fill: '#4d7f72' });
    if (first < SHORT) { pen.fillStyle = '#d8c998'; pen.fillRect(0, 0, x(SHORT), h); }
    if (last > LONG) { pen.fillStyle = '#d8c998'; pen.fillRect(x(LONG), 0, w, h); }
    // The names of lines met are stamped where they were found.
    for (const l of linesOf(STARS[chosen])) if (note.met.has(`${l.element} ${l.nm}`) && l.nm > first && l.nm < last + 30) {
      pen.line([[x(l.nm), 0.2], [x(l.nm), h - 0.14]], 0.01, C.coral);
      pen.text(l.name, x(l.nm) - 0.08, 0.13, { ...FED, size: 0.18, align: 'right', fill: '#b83f26' });
    }
    pen.beginPath();
    let down = false;
    for (let i = Math.max(0, Math.floor((first - SHORT) * 2)); i < Math.min(SAMPLES, (last - SHORT) * 2); i++) {
      if (!note.traced[i]) { down = false; continue; }
      const px = x(SHORT + i / 2), py = h - 0.14 - curve[chosen][i] * (h - 0.42);
      if (down) pen.lineTo(px, py); else pen.moveTo(px, py);
      down = true;
    }
    pen.lineWidth = 0.032; pen.strokeStyle = C.plum; pen.stroke();
  }

  // --- Plate and sound -----------------------------------------------------------------------------------
  const plate = look.group({ on: desk, at: [-5.72, 0.58, 0.02] });
  look.mesh(S.slab(2.2, 0.86, 0.05, 0.1, 0.02), paint.brass, { on: plate });
  const plateFace = look.mesh(S.face(2.08, 0.74, 0.06), look.paint('#ffffff', { print: printed(2.08, 0.74, (pen, w, h) => {
    pen.fillStyle = C.plum; pen.fillRect(0, 0, w, h);
    const line = (t, y, fill) => pen.text(t, w / 2, y, { ...FED, size: 0.158, fill });
    line('Dark lines name what', 0.12, C.cream); line('a star is made of.', 0.285, C.cream);
    line('Places real.', 0.47, '#f0bd55'); line('Depths simplified.', 0.63, '#f0bd55');
  }, { density: 260 }) }), { on: plate, at: [0, 0, 0.056], cast: false });
  hands.add(new Page({ name: 'Engraved plate', stage, body: plateFace, hit: plate, distance: 2.6, describe: () => 'Dark lines name what a star is made of. Line places are real; depths are simplified.' }));
  const switchAt = [-1.72, -0.6];
  look.mesh(S.turned([[0.29, 0], [0.29, 0.06], [0.2, 0.12], [0, 0.12]], 32), paint.brass, { on: desk, at: [...switchAt, 0] });
  const paddle = look.group({ on: desk, at: [...switchAt, 0.08] });
  const paddleTip = look.mesh(S.turned([[0.05, 0], [0.05, 0.3], [0.15, 0.38], [0.15, 0.5], [0, 0.56]], 24), look.paint(C.coral, { gloss: 1 }), { on: paddle });
  const paddleReach = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.8));
  paddleReach.visible = false;
  desk.add(paddleReach);
  paddleReach.position.set(...switchAt, 0.3);
  look.mesh(S.face(0.9, 0.26), look.paint('#ffffff', { decal: true, print: printed(0.9, 0.26, (pen, w, h) => pen.text('Sound', w / 2, h / 2, { ...FED, size: 0.24 })) }), { on: desk, at: [switchAt[0], -1.17, 0.006], cast: false });
  const soundSwitch = hands.add(new Switch({ name: 'Sound', body: paddle, hit: paddleReach, grip: paddleTip, pose: (p) => { paddle.rotation.x = 0.55 - p * 1.1; }, onThrow: (on) => sound.setOn(!!on) }));

  // --- Something alive ------------------------------------------------------------------------------------
  const sputnik = chandelier(look, paint);
  const sputnikLamp = new Lamp(look, { mesh: sputnik.bulb, colour: '#ffd08a', reach: 5, strength: 0.35, warm: 0.3 });

  // --- Sky ---------------------------------------------------------------------------------------------------
  const sun = sunDirection();
  sky.ship.copy(sun).multiplyScalar(-AU_IN_LY); // an orbit away from the Sun, on Earth's side today
  // Rigel and Betelgeuse sit off centre, so that Orion stands whole in the round window.
  const eye = (dx, dy) => new THREE.Vector3(WINDOW.x + dx, WINDOW.y + dy, WINDOW.wall).normalize();
  const place = STARS.map((s, i) => ({ dir: s.name === 'Sun' ? sun : stage.stars.get(s.name).direction, aim: [eye(0.95, -1.15), eye(0, 0.25), eye(0, 0.25), eye(0, 0.25), eye(-1.05, 1.72)][i] }));
  const from = new THREE.Quaternion(), goal = new THREE.Quaternion(), swing = new Spring(1, { ratio: 0.86 });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.255, 0.28, 48), new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.85, depthTest: false }));
  look.glass.add(marker);
  shine(look);

  const voice = sound.voice({ kind: 'triangle', pitch: 300, parts: [1, 2.003], filter: ['lowpass', 1400, 0.3], tremble: [5.2, 7] });

  function refresh() {
    for (const { print } of Object.values(lampOf)) print.redraw();
    paperPrint.redraw();
  }
  refresh();
  const lit = new Set();

  function read(dt) {
    const before = nm, s = STARS[chosen], note = notebook[chosen];
    nm = SHORT + (sweep.angle / span()) * (LONG - SHORT);
    if (nm !== before) trace(before, nm);
    // A fast sweep can step over a line between frames, so ask about everything passed.
    const reach = tuning.prism.lineWidthNm, low = Math.min(before, nm), high = Math.max(before, nm);
    const under = linesOf(s).filter((l) => high >= l.nm - reach && low <= l.nm + Math.max(reach, l.band * 0.7));
    let news = false;
    for (const l of under) {
      const id = `${l.element} ${l.nm}`, entry = lampOf[l.element];
      entry.hold = 0.22;
      if (!lit.has(id)) sound.hit({ pitch: NOTE[l.element] * 2, decay: 1.6, loud: 0.32, parts: [1, 2.76, 5.4] });
      if (!note.met.has(id)) { note.met.add(id); entry.print.redraw(); news = true; }
    }
    lit.clear();
    for (const l of under) lit.add(`${l.element} ${l.nm}`);
    for (const [element, entry] of Object.entries(lampOf)) {
      entry.hold -= dt;
      const all = ELEMENTS[element].lines, met = all.filter(([w]) => note.met.has(`${element} ${w}`)).length;
      // Full while on the line; afterwards a low glow keeps count of what this star has shown.
      entry.lamp.update(dt, entry.hold > 0 ? 0.7 + 0.3 * (s.shows[element] ?? 0) : met ? 0.2 + (0.12 * met) / all.length : 0);
    }
    if (news || nm !== before) paperPrint.redraw();
    caret.position.x = across(nm);
    const light = brightness(nm, s);
    penLevel.target = light;
    const tremor = stage.calm.matches ? 0 : (Math.sin(stage.time * 37) + Math.sin(stage.time * 23.7)) * 0.004;
    penHead.position.y = paperAt[1] + levelY(penLevel.update(dt) + tremor);
    // Blue sings high and red low, and a dark line is a hole in the note.
    voice.set(0.02 + 0.13 * light ** 1.5, { pitch: 82500 / nm });
    return nm !== before;
  }

  const view = { pitch: -0.012, fov: 46.5, width: 13.9, reach: 9.25, at: [0, 0, 0] };
  return {
    look, sky,
    view: (s) => (s.short ? { ...view, fov: 45.5, pitch: -0.03 } : view),
    state: () => ({ star: STARS[chosen].name, nm, met: [...notebook[chosen].met], lamps: Object.fromEntries(Object.entries(lampOf).map(([k, v]) => [k, +v.lamp.level.toFixed(2)])), kelvin: 3000 + thermometer.spring.value * 10000 }),
    parts: { sweep, keys, bank, soundSwitch },
    update(dt, t) {
      sweep.rotor.weight = tuning.knobWeight * tuning.prism.knobWeight;
      sweep.rotor.run = tuning.knobRun * 0.8;
      const moved = read(dt);
      thermometer.update(dt, heat(STARS[chosen].kelvin));
      stripLight(0.25);
      const calm = stage.calm.matches;
      sputnik.sway(calm ? 0 : t);
      sputnikLamp.update(dt, 1);
      const p = place[chosen];
      swing.speed = 5 / tuning.swingSeconds;
      if (calm) swing.set(1);
      attitudeFor(p.dir, p.aim, goal);
      sky.attitude.slerpQuaternions(from, goal, swing.update(dt));
      // The Sun is drawn at its true size as seen from here: about half a degree across.
      sky.showDisc(sun, 0.267, 0.65, calm ? 0 : t);
      sky.starUniforms.uSunHidden.value = 0;
      marker.position.copy(p.dir).applyQuaternion(goal.copy(sky.attitude).invert()).multiplyScalar(13).add(stage.camera.position);
      marker.lookAt(stage.camera.position);
      return moved;
    },
    dispose() { look.dispose(); sky.dispose(); },
  };
}

// --- Artwork and parts ----------------------------------------------------------------------------------

function star(outer, inner, points) {
  return S.polygon(Array.from({ length: points * 2 }, (_, i) => {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? inner : outer;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }));
}

/** An element's lamp: a petalled cross round its symbol, and one pip for each line it can show. */
function drawRoundel(pen, w, element, lines, met) {
  pen.fillStyle = '#8fa79a'; pen.fillRect(0, 0, w, w);
  pen.translate(w / 2, w / 2);
  pen.disc(0, 0, 0.55, '#c9b98d');
  for (let i = 0; i < 8; i++) {
    pen.save(); pen.rotate((i / 8) * Math.PI * 2);
    pen.beginPath(); pen.moveTo(0, -0.2); pen.bezierCurveTo(-0.26, -0.36, -0.15, -0.5, 0, -0.52); pen.bezierCurveTo(0.15, -0.5, 0.26, -0.36, 0, -0.2);
    pen.fillStyle = i % 2 ? '#e6cf96' : '#a9583f'; pen.fill(); pen.lineWidth = 0.02; pen.strokeStyle = C.ink; pen.stroke();
    pen.restore();
  }
  pen.disc(0, 0, 0.325, '#f3e6c0'); pen.lineWidth = 0.022; pen.beginPath(); pen.arc(0, 0, 0.325, 0, 7); pen.stroke();
  pen.text(element, 0, -0.035, { ...FED, size: element.length > 2 ? 0.27 : 0.36 });
  lines.forEach((l, i) => {
    const x = (i - (lines.length - 1) / 2) * 0.105;
    pen.disc(x, 0.215, 0.036, met.has(`${element} ${l.nm}`) ? '#d8472a' : '#c7b684');
    pen.lineWidth = 0.013; pen.beginPath(); pen.arc(x, 0.215, 0.036, 0, 7); pen.stroke();
  });
}

/** The wall: rays from the window, and round it a ring of ornament that carries the element lamps. */
function sunburst(look, paint) {
  const { x, y, r, wall } = WINDOW, n = 36, tones = [C.cream, C.turquoise, C.mustard, C.turquoise];
  const paints = tones.map((t) => look.paint(t));
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, far = 15, near = r + 0.6;
    const s = S.polygon([[Math.cos(a0) * near, Math.sin(a0) * near], [Math.cos(a0) * far, Math.sin(a0) * far], [Math.cos(a1) * far, Math.sin(a1) * far], [Math.cos(a1) * near, Math.sin(a1) * near]]);
    look.mesh(S.cut(s, 0.2, 0.03, 1), paints[i % 4], { at: [x, y, wall - 0.3 + (i % 2) * 0.16] });
  }
  const band = new THREE.Shape().absarc(0, 0, r + 1.44, 0, Math.PI * 2);
  band.holes.push(S.circleHole(r + 0.02));
  look.mesh(S.cut(band, 0.4, 0.06, 64), paint.plum, { at: [x, y, wall] });
  look.mesh(S.ring(r + 0.14, r, 0.62, 0.07, 80), paint.brass, { at: [x, y, wall] });
  look.mesh(S.ring(r + 1.54, r + 1.38, 0.5, 0.06, 80), paint.brass, { at: [x, y, wall] });
  // Leaves and berries fill the gaps between the lamps.
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0).bezierCurveTo(0.27, 0.16, 0.24, 0.6, 0, 0.84).bezierCurveTo(-0.24, 0.6, -0.27, 0.16, 0, 0);
  const green = look.paint('#7fae7c'), gold = look.paint(C.mustard);
  for (let i = -4; i <= 3; i++) {
    const a = Math.PI / 2 + (i + 0.5) * 0.7, place = (radius, turn, up = 0) => ({ at: [x + Math.cos(a + turn * 0.055) * radius, y + Math.sin(a + turn * 0.055) * radius, wall + 0.4 + up] });
    for (const side of [-1, 0, 1]) look.mesh(S.cut(leaf, 0.07, 0.02, 8), side ? green : gold, { ...place(r + 0.26, 0, side ? side * 0.035 : 0.12), turn: [0, 0, a - Math.PI / 2 + side * 0.62] });
    for (const side of [-1, 1]) look.mesh(new THREE.SphereGeometry(0.085, 14, 10), paint.coral, place(r + 1.14, side * 1.5));
  }
}

/** Two flat slips of light on the round pane. */
function shine(look) {
  const pane = new THREE.MeshBasicMaterial({ color: '#ffe9d0', transparent: true, opacity: 0.07, depthTest: false });
  for (const [a, b, inner] of [[2.25, 3.05, 2.02], [3.12, 3.25, 2.02]]) {
    const s = new THREE.Shape().absarc(0, 0, 2.3, a, b, false).absarc(0, 0, inner, b, a, true);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), pane);
    m.position.set(WINDOW.x, WINDOW.y, WINDOW.wall + 0.1);
    look.glass.add(m);
  }
}

/** A satellite lamp on a long stem. It hangs true, so it sways when the ship does. */
function chandelier(look, paint) {
  const g = look.group({ at: [5.55, 6.4, -10.1] });
  look.mesh(S.rod([0, 0, 0], [0, -3.0, 0], 0.045), paint.brass, { on: g });
  const hub = look.group({ on: g, at: [0, -3.35, 0] });
  const bulb = look.mesh(new THREE.SphereGeometry(0.4, 28, 20), look.paint('#ffe6b0', { glowColour: '#fff0c4' }), { on: hub, cast: false });
  const golden = Math.PI * (3 - Math.sqrt(5)), colours = [paint.coral, paint.turquoise, look.paint(C.mustard, { gloss: 0.6 })];
  for (let i = 0; i < 17; i++) {
    const v = 1 - (2 * (i + 0.5)) / 17, q = Math.sqrt(1 - v * v), d = [Math.cos(i * golden) * q, v, Math.sin(i * golden) * q], l = i % 2 ? 0.98 : 0.76;
    look.mesh(S.rod(d.map((k) => k * 0.36), d.map((k) => k * l), 0.025, 8), paint.brass, { on: hub });
    look.mesh(new THREE.SphereGeometry(0.1, 14, 10), colours[i % 3], { on: hub, at: d.map((k) => k * l) });
  }
  return { bulb, sway(t) { g.rotation.z = Math.sin(t * 0.9) * 0.022; g.rotation.x = Math.sin(t * 0.67) * 0.014; hub.rotation.y = t * 0.12; } };
}
