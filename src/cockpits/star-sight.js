// Star Sight: a working flight deck. Aim the periscope at two listed stars and mark them, as Apollo
// crews did, and the ship learns which way it points. It does not learn where it is.
import * as THREE from 'three';
import { Look } from '../look/look.js';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Sky } from '../sky/sky.js';
import { attitudeFor, direction, facing } from '../sky/coords.js';
import { Knob } from '../controls/knob.js';
import { Lever, Switch } from '../controls/lever.js';
import { Key, Page } from '../controls/key.js';
import { Counter, Lamp, Needle } from '../controls/readouts.js';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { STAR_LIST, nearestListed, reduce, takeMark } from './sighting.js';

const C = { enamel: '#8fa08a', deep: '#66776b', hull: '#4a5953', black: '#25282b', steel: '#a9ada2', stencil: '#efe6c8',
  amber: '#ffb03b', red: '#c8452c', yellow: '#dca22f', paper: '#f1e6c6', primer: '#8b4a2f' };
const STENCIL = { font: 'Saira Stencil One', fill: C.stencil };
const SMALL = { font: 'Barlow Condensed', weight: 700, fill: C.stencil, spacing: 0.04 };
const START = { ra: 81.9, dec: -3.1 }; // Orion whole in the scope, Rigel six degrees off

export function starSight(stage) {
  const look = new Look({ ink: '#0f1214', key: '#ffecc8', shade: '#4d5d78', from: [0.55, 0.95, 0.66], lamps: 7 });
  const sky = new Sky(stage.stars, { deep: '#050a1a', ground: '#10253c', band: '#2b4a60', bandLight: '#7596a0', mark: 'cross', rays: 0 });
  const { hands, sound } = stage;
  const list = STAR_LIST.map(([code, name]) => ({ code, ...stage.stars.get(name) }));
  const paint = {
    enamel: look.paint(C.enamel, { gloss: 0.25 }), deep: look.paint(C.deep), hull: look.paint(C.hull),
    black: look.paint(C.black, { gloss: 0.5 }), steel: look.paint(C.steel, { gloss: 0.8 }), red: look.paint(C.red, { gloss: 0.5 }),
  };
  const click = (pitch, loud = 0.25, decay = 0.05) => sound.hit({ pitch, fall: 0.6, decay, loud, noise: 0.5, cut: pitch * 5 });

  const pointing = { ...START }; // where the scope looks

  canopy(look, paint);

  // --- The desk ---------------------------------------------------------------------------------
  const desk = look.group({ at: [0, -2.58, -9.1], turn: [-0.44, 0, 0] });
  plate(look, desk, { w: 15.4, h: 3.5, depth: 0.5, at: [0, -0.1, -0.5], colour: C.hull, seed: 4, r: 0.1 });
  const middle = plate(look, desk, { w: 5.5, h: 2.62, depth: 0.2, at: [0, 0.02, 0], colour: C.enamel, seed: 11, r: 0.22, bolts: true, art: (pen, w) => {
    const row = (text, x, y, how) => pen.text(text, w / 2 + x, y, { ...SMALL, size: 0.19, fill: '#23302c', ...how });
    row('RIGHT ASCENSION', -1.72, 0.23); row('DECLINATION', 1.72, 0.23);
    row('SIGHT 1', -2.18, 1.12); row('SIGHT 2', -1.26, 1.12);
    row('ATTITUDE', 1.72, 1.2, { size: 0.21 }); row('KNOWN', 1.72, 1.42, { size: 0.21 });
    row('CLEAR TAPE', -1.72, 1.77);
    // Hazard stripes round the button that matters.
    pen.save(); pen.beginPath(); pen.roundRect(w / 2 - 0.92, 1.3, 1.84, 1.2, 0.1); pen.clip();
    pen.fillStyle = C.yellow; pen.fillRect(0, 0, w, 3);
    for (let i = -2; i < 14; i++) { pen.beginPath(); pen.moveTo(1.2 + i * 0.32, 2.6); pen.lineTo(1.36 + i * 0.32, 2.6); pen.lineTo(2.66 + i * 0.32, 1.3); pen.lineTo(2.5 + i * 0.32, 1.3); pen.fillStyle = C.black; pen.fill(); }
    pen.restore();
  } });
  const top = 0.2; // the middle plate's surface

  // --- Counters ---------------------------------------------------------------------------------
  const digits = printed(0.3, 3.2, (pen, w, h) => {
    pen.fillStyle = '#1d1f20'; pen.fillRect(0, 0, w, h);
    for (let d = 0; d <= 10; d++) pen.text(String(d % 10), w / 2, h - (d / 10) * h, { font: 'Barlow Condensed', weight: 700, size: 0.36, fill: '#fff3d0' });
  }, { density: 300 });
  const drumPaint = look.paint('#ffffff', { print: digits, side: THREE.DoubleSide });
  const counter = (x, places, dot) => {
    const wide = places * 0.27 + 0.24;
    look.mesh(S.cut(holed(S.roundedRect(wide + 0.2, 0.62, 0.08), S.roundedHole(wide, 0.42, 0.04)), 0.12, 0.03), paint.black, { on: middle, at: [x, 0.62, top] });
    look.mesh(S.face(wide, 0.5), look.paint('#141516'), { on: middle, at: [x, 0.62, top + 0.004], cast: false });
    look.mesh(new THREE.CircleGeometry(0.04, 14), look.paint(C.amber, { flat: 1 }), { on: middle, at: [x + dot, 0.46, top + 0.125], cast: false });
    return wide;
  };
  counter(-1.72, 5, 0.17);
  counter(1.72, 5, 0.17);
  const raCount = new Counter(look, { places: 5, scale: 0.01, radius: 0.36, width: 0.27, at: [-1.72, 0.62, top - 0.27], on: middle, paint: drumPaint, dot: 2, gap: 0.07 });
  const decCount = new Counter(look, { places: 4, scale: 0.01, radius: 0.36, width: 0.27, at: [1.72 + 0.135, 0.62, top - 0.27], on: middle, paint: drumPaint, dot: 1, gap: 0.07 });
  const signPrint = printed(0.26, 0.42, (pen, w, h) => { pen.fillStyle = '#1d1f20'; pen.fillRect(0, 0, w, h); pen.text(pointing.dec < 0 ? '–' : '+', w / 2, h / 2, { font: 'Barlow Condensed', weight: 700, size: 0.4, fill: C.amber }); });
  look.mesh(S.face(0.25, 0.42), look.paint('#ffffff', { print: signPrint }), { on: middle, at: [1.72 - 0.575, 0.62, top + 0.02], cast: false });

  // --- Proximity needle -------------------------------------------------------------------------
  look.mesh(S.cut(holed(S.roundedRect(1.62, 1.08, 0.14), S.roundedHole(1.4, 0.86, 0.06)), 0.2, 0.05), paint.black, { on: middle, at: [0, 0.6, top] });
  const nearFace = look.mesh(S.face(1.42, 0.88), look.paint('#ffffff', { glow: 0.55, glowColour: '#ffe2a4', print: printed(1.42, 0.88, (pen, w) => {
    pen.fillStyle = '#ffdc94'; pen.fillRect(0, 0, w, 1);
    const at = (v, r) => { const a = -0.72 + v * 1.44; return [w / 2 + Math.sin(a) * r, 1.0 - Math.cos(a) * r]; };
    for (let i = 0; i <= 20; i++) pen.line([at(i / 20, 0.86), at(i / 20, i % 5 ? 0.79 : 0.72)], i % 5 ? 0.014 : 0.026, '#3a2413');
    pen.beginPath(); pen.arc(w / 2, 1.0, 0.9, -Math.PI / 2 + 0.5, -Math.PI / 2 + 0.72); pen.lineWidth = 0.07; pen.strokeStyle = C.red; pen.stroke();
    pen.text('FAR', 0.2, 0.62, { ...SMALL, size: 0.15, fill: '#3a2413' }); pen.text('NEAR', w - 0.22, 0.62, { ...SMALL, size: 0.15, fill: C.red });
    pen.text('LISTED STAR', w / 2, 0.44, { ...SMALL, size: 0.13, fill: '#3a2413' });
  }) }), { on: middle, at: [0, 0.6, top + 0.01], cast: false });
  const needleArm = look.group({ on: middle, at: [0, 0.04, top + 0.07] });
  look.mesh(S.cut(S.polygon([[-0.022, 0.05], [0.022, 0.05], [0.008, 0.88], [-0.008, 0.88]]), 0.02, 0), look.paint('#1c1512'), { on: needleArm });
  look.mesh(S.cut(S.polygon([[-0.7, 0], [0.7, 0], [0.7, 0.14], [-0.7, 0.14]]), 0.05, 0.01), paint.black, { on: middle, at: [0, 0.17, top + 0.1] });
  const near = new Needle({ body: needleArm, from: 0.72, to: -0.72, speed: 10 });
  const faceLight = look.lamp(nearFace, C.amber, 1.8);

  // --- Sight and attitude lamps ----------------------------------------------------------------
  const jewel = (x, y, size = 0.13) => {
    look.mesh(S.ring(size + 0.07, size - 0.01, 0.1, 0.03, 28), paint.steel, { on: middle, at: [x, y, top] });
    return new Lamp(look, { colour: C.amber, reach: 1.1, strength: 0.7, halo: 0.42, warm: 0.12, fade: 0.35,
      mesh: look.mesh(S.turned([[size, 0], [size * 0.9, 0.08], [size * 0.5, 0.13], [0, 0.14]], 22), look.paint('#6e4018', { glowColour: '#ffd98a', gloss: 1 }), { on: middle, at: [x, y, top + 0.02], cast: false }) });
  };
  const sightLamps = [jewel(-2.18, -0.21), jewel(-1.26, -0.21)], attitudeLamp = jewel(1.72, -0.72, 0.3);

  // --- Cranks -----------------------------------------------------------------------------------
  const crank = (x, name, letters, options) => {
    plate(look, desk, { w: 2.3, h: 2.62, depth: 0.16, at: [x, 0.02, 0], colour: C.deep, seed: 20 + x, r: 0.3, bolts: true, art: (pen, w) => {
      // Which way the scope goes when the crank does.
      pen.text(letters[1], w / 2, 0.24, { ...STENCIL, size: 0.2 });
      for (const [side, letter] of [[-1, letters[0]], [1, letters[2]]]) {
        const at = w / 2 + side * 0.53;
        pen.beginPath(); pen.moveTo(at, 0.14); pen.lineTo(at, 0.34); pen.lineTo(at + side * 0.13, 0.24); pen.fillStyle = C.stencil; pen.fill();
        pen.text(letter, at + side * 0.23, 0.24, { ...STENCIL, size: 0.2 });
      }
    } });
    look.mesh(S.turned([[0.34, 0], [0.34, 0.12], [0.26, 0.2], [0, 0.2]], 32), paint.steel, { on: desk, at: [x, -0.17, 0.16] });
    const g = look.group({ on: desk, at: [x, -0.17, 0.36] }), iron = look.paint(C.black, { gloss: 0.7 });
    look.mesh(new THREE.TorusGeometry(0.76, 0.085, 12, 56), iron, { on: g, at: [0, 0, 0.12] });
    look.mesh(S.turned([[0.2, 0], [0.2, 0.2], [0.13, 0.26], [0, 0.26]], 28), look.paint(C.steel, { gloss: 1 }), { on: g });
    for (let i = 0; i < 3; i++) look.mesh(S.slab(0.72, 0.14, 0.09, 0.03, 0.02), iron, { on: g, at: [Math.cos(i * 2.094 + 0.5) * 0.4, Math.sin(i * 2.094 + 0.5) * 0.4, 0.08], turn: [0, 0, i * 2.094 + 0.5] });
    look.mesh(S.turned([[0.06, 0.1], [0.06, 0.24], [0.13, 0.26], [0.17, 0.4], [0.17, 0.62], [0.1, 0.72], [0, 0.73]], 26), look.paint(C.red, { gloss: 0.9 }), { on: g, at: [0.44, 0.62, 0] });
    const reach = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.7, 24).rotateX(Math.PI / 2));
    reach.visible = false;
    desk.add(reach);
    reach.position.set(x, -0.17, 0.6);
    return hands.add(new Knob({ name, body: g, hit: reach, step: 0.3, tick: Math.PI / 10, onTick: (v) => click(520, 0.05 + v * 0.12, 0.025), ...options }));
  };
  const perTurn = () => tuning.starSight.degreesPerTurn / (Math.PI * 2);
  const raCrank = crank(-4.0, 'Right ascension crank', ['W', 'ACROSS', 'E'], { describe: () => `${pointing.ra.toFixed(2)} degrees` });
  const decCrank = crank(4.0, 'Declination crank', ['S', 'UP', 'N'], { describe: () => `${pointing.dec.toFixed(2)} degrees`,
    onBump: () => click(120, 0.4, 0.1) });

  // --- MARK, under its guard ----------------------------------------------------------------------
  const markBase = look.group({ on: middle, at: [0, -0.68, top] });
  look.mesh(S.slab(1.0, 0.86, 0.12, 0.06), paint.black, { on: markBase });
  const button = look.group({ on: markBase });
  look.mesh(S.slab(0.72, 0.58, 0.2, 0.06), look.paint('#8c5a1e', { gloss: 0.5 }), { on: button });
  const markPrint = printed(0.66, 0.52, (pen, w, h) => { pen.fillStyle = '#ffb648'; pen.fillRect(0, 0, w, h); pen.text('MARK', w / 2, h * 0.54, { font: 'Saira Stencil One', size: 0.2, fill: '#2a1608' }); });
  const markFace = look.mesh(S.face(0.66, 0.52, 0.04), look.paint('#c9b48c', { print: markPrint, glowColour: '#fff0c0' }), { on: button, at: [0, 0, 0.206], cast: false });
  const markLamp = new Lamp(look, { mesh: markFace, colour: C.amber, reach: 1.6, strength: 0.8, warm: 0.15, fade: 0.3 });
  const cover = look.group({ on: markBase, at: [0.52, 0, 0.1] }); // hinged at its right edge
  const shell = look.paint(C.red, { gloss: 0.6 });
  look.mesh(S.slab(1.0, 0.94, 0.07, 0.06, 0.02), shell, { on: cover, at: [-0.52, 0, 0.32] });
  for (const y of [-0.435, 0.435]) look.mesh(S.slab(1.0, 0.07, 0.34, 0.02, 0.015), shell, { on: cover, at: [-0.52, y, 0] });
  look.mesh(S.slab(0.07, 0.94, 0.34, 0.02, 0.015), shell, { on: cover, at: [-0.985, 0, 0] });
  look.mesh(S.face(0.8, 0.5), look.paint('#ffffff', { decal: true, print: printed(0.8, 0.5, (pen) => { pen.text('LIFT', 0.4, 0.16, { ...STENCIL, size: 0.2 }); pen.text('TO MARK', 0.4, 0.37, { ...STENCIL, size: 0.17 }); }) }), { on: cover, at: [-0.52, 0, 0.395], cast: false });
  look.mesh(S.rod([0, -0.5, 0.04], [0, 0.5, 0.04], 0.06), paint.steel, { on: cover });
  const tip = look.group({ on: cover, at: [-0.95, 0, 0.35] });
  const guard = hands.add(new Lever({ name: 'Guard over the mark button', body: cover, grip: tip, weight: 0.8, cursor: 'pointer', words: ['closed', 'open'],
    pose: (p) => { cover.rotation.y = p * 1.72; }, onThrow: (open) => click(open ? 900 : 420, 0.3, 0.06), onLand: () => click(300, 0.3, 0.05) }));
  const mark = hands.add(new Key({ name: 'Mark', body: button, pose: (p) => { button.position.z = 0.1 - p * 0.12; },
    allow: () => guard.state === 1, onPress: () => { click(180, 0.6, 0.12); takeSight(); } }));

  // --- Clear, sound -------------------------------------------------------------------------------
  look.mesh(S.ring(0.3, 0.22, 0.1, 0.03, 32), paint.steel, { on: middle, at: [-1.72, -0.94, top] });
  const clearCap = look.group({ on: middle, at: [-1.72, -0.94, top] });
  look.mesh(S.turned([[0.21, 0], [0.21, 0.2], [0.16, 0.26], [0, 0.27]], 28), look.paint(C.black, { gloss: 1 }), { on: clearCap });
  hands.add(new Key({ name: 'Clear the tape', body: clearCap, pose: (p) => { clearCap.position.z = top - p * 0.13; }, onPress: () => { click(260, 0.4, 0.08); clear(); } }));
  speaker(look, paint, desk);
  const bat = look.group({ on: desk, at: [6.0, -0.6, 0.1] });
  look.mesh(S.turned([[0.24, 0], [0.24, 0.06], [0.15, 0.13], [0, 0.13]], 6), paint.steel, { on: desk, at: [6.0, -0.6, 0.02] });
  const batTip = look.mesh(S.turned([[0.05, 0], [0.1, 0.4], [0.08, 0.46], [0, 0.48]], 20), look.paint(C.steel, { gloss: 1 }), { on: bat });
  const batReach = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.8));
  batReach.visible = false;
  desk.add(batReach);
  batReach.position.set(6.0, -0.6, 0.3);
  const soundSwitch = hands.add(new Switch({ name: 'Sound', body: bat, hit: batReach, grip: batTip, pose: (p) => { bat.rotation.x = 0.55 - p * 1.1; },
    onThrow: (on) => { sound.setOn(!!on); click(700, 0.3); } }));

  // --- Periscope ----------------------------------------------------------------------------------
  const LENS = 1.86, scope = look.group({ at: [0, 1.02, -9.0] });
  const eyepiece = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
  const throughScope = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  periscope(look, paint, scope, LENS);
  const lens = look.paint('#ffffff', { print: eyepiece.texture, flat: 1 });
  look.mesh(S.discFace(LENS + 0.03), lens, { on: scope, at: [0, 0, 0.05], cast: false, receive: false });
  look.mesh(S.discFace(LENS + 0.02), look.paint('#ffffff', { flat: 1, decal: true, print: reticle(LENS) }), { on: scope, at: [0, 0, 0.07], cast: false });

  // --- Finder card --------------------------------------------------------------------------------
  const CARD = { w: 2.72, h: 3.72 };
  const finder = look.group({ at: [-5.35, 0.93, -9.75], turn: [-0.05, 0.2, 0.035] });
  look.mesh(S.slab(CARD.w, CARD.h, 0.04, 0.03, 0.01), look.paint(C.paper), { on: finder, at: [0, 0, -0.045] });
  const finderFace = look.mesh(S.face(CARD.w, CARD.h, 0.03), look.paint('#ffffff', { print: finderCard(CARD, stage.stars, list) }), { on: finder, cast: false });
  look.mesh(S.slab(0.8, 0.34, 0.16, 0.05), paint.steel, { on: finder, at: [0, CARD.h / 2 - 0.02, -0.06] });
  hands.add(new Page({ name: 'Finder card and star list', stage, body: finderFace, hit: finder, distance: 4.9,
    describe: () => list.map((s) => `${s.code} ${s.name}, ${Math.round(s.ra)} by ${Math.round(s.dec)}`).join('; ') }));

  // --- Ship's clock ---------------------------------------------------------------------------------
  const tickClock = clock(look, paint, desk);

  // --- Tape printer ---------------------------------------------------------------------------------
  const TAPE = { w: 2.34, h: 4.6, line: 0.232, first: 0.52 }, slot = -0.62;
  const lines = [], typed = { row: 0, column: 0, wait: 0 };
  const tapePrint = printed(TAPE.w, TAPE.h, (pen, w, h) => {
    pen.fillStyle = C.paper; pen.fillRect(0, 0, w, h);
    for (let y = 0.05; y < h; y += 0.16) { pen.disc(0.07, y, 0.026, '#b7a67c'); pen.disc(w - 0.07, y, 0.026, '#b7a67c'); }
    lines.forEach(([text, how], i) => {
      if (i > typed.row) return;
      const y = TAPE.first + i * TAPE.line, shown = i < typed.row ? text : text.slice(0, typed.column);
      if (text === '-') { pen.line([[0.18, y], [w - 0.18, y]], 0.014, '#7a5a3a'); return; }
      pen.text(shown, 0.17, y, { font: 'Courier Prime', weight: 700, size: 0.176, align: 'left', fill: how === 'red' ? '#b5351c' : '#2b2420' });
    });
  }, { density: 230 });
  const tapeShape = new THREE.PlaneGeometry(TAPE.w, TAPE.h, 1, 40);
  const tape = look.mesh(tapeShape, look.paint('#ffffff', { print: tapePrint, side: THREE.DoubleSide }), { at: [5.3, 0, -10.75], turn: [0, -0.2, 0] });
  const tapeOut = new Spring(0.5, { speed: 12, ratio: 0.8 });
  printer(look, paint);
  const strikeLamp = new Lamp(look, { colour: C.amber, reach: 1.6, strength: 0.5, warm: 0.03, fade: 0.12,
    mesh: look.mesh(S.discFace(0.07, 20), look.paint('#6e4018', { glowColour: '#ffd98a' }), { at: [6.42, -0.93, -9.9], cast: false }) });
  hands.add(new Page({ name: 'Paper tape', stage, body: look.group({ on: tape, at: [0, 0, 0] }), hit: tape, distance: 4.7, describe: () => lines.map(([t]) => t).join(' ') }));
  const tapeEye = tape.children[0];
  const write = (...more) => { lines.push(...more); };

  // --- The sight itself -------------------------------------------------------------------------------
  let marks = [], best = null, known = 0;
  const deg = (v, n = 2) => `${v.toFixed(n)}°`;
  const row = (word, value) => word.padEnd(9) + value.padStart(9);
  const greet = () => write(['MARK 2 STARS FROM'], ['THE LIST.']);

  function takeSight() {
    if (marks.length === 2) clear();
    const sight = takeMark(pointing.ra, pointing.dec, list);
    if (!sight) { write(['NO LISTED STAR', 'red'], ['WITHIN REACH', 'red']); return trim(); }
    if (marks[0]?.star === sight.star) { write(['SAME STAR. AIM AT', 'red'], ['ANOTHER.', 'red']); return trim(); }
    if (!marks.length) { lines.length = 0; typed.row = typed.column = 0; tapePrint.redraw(); }
    marks.push(sight);
    write([row(`SIGHT ${marks.length}`, '')], [`${sight.star.code} ${sight.star.name.toUpperCase()}`], [row('OFF BY', deg(sight.off))]);
    if (marks.length < 2) return;
    const { sighted, real, error } = reduce(...marks);
    const better = best === null || error < best;
    best = better ? error : best;
    write(['-'], [row('SIGHTED', deg(sighted))], [row('TRUE', deg(real))], [row('ERROR', deg(error)), 'red'], [row('BEST YET', deg(best))], ['-'],
      ['WE KNOW WHICH WAY'], ['WE POINT. NOT'], ['WHERE WE ARE.']);
    known = 1;
  }
  /** Keeps the tape from outgrowing its page when many marks miss. */
  function trim() {
    const over = lines.length - 17;
    if (over > 0) { lines.splice(marks.length ? 3 : 0, over); typed.row = Math.max(0, typed.row - over); }
  }
  function clear() {
    marks = [];
    known = 0;
    lines.length = 0;
    Object.assign(typed, { row: 0, column: 0 });
    tapeOut.value = 0.2;
    greet();
    tapePrint.redraw();
    sound.hit({ decay: 0.25, loud: 0.4, noise: 1, cut: 3200 });
  }
  greet();
  Object.assign(typed, { row: lines.length, column: 0 });
  tapePrint.redraw();

  function type(dt) {
    const busy = typed.row < lines.length;
    if (busy) {
      typed.wait -= dt;
      let struck = false;
      while (typed.wait <= 0 && typed.row < lines.length) {
        const text = lines[typed.row][0];
        if (stage.calm.matches) { typed.row = lines.length; struck = true; break; }
        typed.column += 1;
        struck = true;
        typed.wait += 1 / 42;
        if (typed.column >= text.length) { typed.row++; typed.column = 0; typed.wait += 0.07; }
      }
      if (struck) { tapePrint.redraw(); sound.hit({ pitch: 240 + Math.random() * 60, decay: 0.022, loud: 0.16, noise: 0.75, cut: 2600 }); }
    }
    const shown = Math.min(lines.length, typed.row + (typed.column ? 1 : 0));
    tapeOut.target = TAPE.first + shown * TAPE.line + 0.02;
    const out = stage.calm.matches ? (tapeOut.set(tapeOut.target), tapeOut.value) : tapeOut.update(dt);
    // The paper leans back as it climbs out of the slot, and its free end curls over.
    const p = tapeShape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const down = Math.floor(i / 2) / 40 * TAPE.h, above = out - down, end = Math.max(0, 0.55 - down);
      p.setY(i, slot + Math.max(above, -0.4) - end * end * 0.3);
      p.setZ(i, -above * above * 0.018 + end * end * 0.55);
    }
    p.needsUpdate = true;
    tapeShape.computeVertexNormals();
    tapeShape.boundingSphere = null;
    tapeEye.position.set(0, slot + Math.max(1.3, out / 2 + 0.25), 0);
    strikeLamp.update(dt, busy ? 1 : 0);
    return busy || !tapeOut.settled;
  }

  // --- Sky ---------------------------------------------------------------------------------------------
  // The ship lies tilted until its attitude is known; then it squares itself to the sky.
  const outside = direction(84, 3), ahead = new THREE.Vector3(0, 0.12, -1).normalize();
  const level = attitudeFor(outside, ahead), tilt = new Spring(1, { speed: 0.9, ratio: 1 }), roll = new THREE.Quaternion();
  const hum = sound.voice({ kind: 'sawtooth', pitch: 55, parts: [1, 1.004, 2.01], filter: ['lowpass', 190, 0.6] });
  const gears = sound.voice({ kind: 'hiss', filter: ['bandpass', 620, 1.4] });
  const beat = sound.voice({ kind: 'sine', pitch: 440 });
  const view = { pitch: -0.012, fov: 45, width: 13.7, reach: 9.1, at: [0, 0, 0] };

  let wasNegative = true;
  const reticlePointing = new THREE.Vector3();

  return {
    look, sky,
    view: (s) => (s.short ? { ...view, fov: 42.5, pitch: -0.05 } : view),
    state: () => ({ ...pointing, near: near.spring.value, marks: marks.map((m) => [m.star.name, m.off]), lines: lines.map(([t]) => t), typed: typed.row, guard: guard.state, best, known, tilt: tilt.value }),
    parts: { raCrank, decCrank, guard, mark, soundSwitch },
    /** Points the scope, for tools and tests. Goes through the cranks. */
    aim(ra, dec) { raCrank.rotor.jump((ra - START.ra) / perTurn()); decCrank.rotor.jump((dec - START.dec) / perTurn()); },
    update(dt, t) {
      for (const c of [raCrank, decCrank]) { c.rotor.weight = tuning.knobWeight * tuning.starSight.crankWeight; c.rotor.run = tuning.knobRun * 0.5; }
      decCrank.rotor.min = (-89.9 - START.dec) / perTurn();
      decCrank.rotor.max = (89.9 - START.dec) / perTurn();
      pointing.ra = (((START.ra + raCrank.angle * perTurn()) % 360) + 360) % 360;
      pointing.dec = START.dec + decCrank.angle * perTurn();
      raCount.show(pointing.ra);
      decCount.show(Math.abs(pointing.dec));
      if (pointing.dec < 0 !== wasNegative) { wasNegative = pointing.dec < 0; signPrint.redraw(); }

      direction(pointing.ra, pointing.dec, reticlePointing);
      facing(reticlePointing, throughScope.quaternion);
      throughScope.fov = tuning.starSight.scopeFieldDegrees;
      throughScope.updateProjectionMatrix();
      throughScope.updateMatrixWorld();

      const { off } = nearestListed(reticlePointing, list);
      const shake = stage.calm.matches ? 0 : Math.sin(t * 23) * Math.sin(t * 7.7) * 0.008;
      // Reads full once within a quarter of a degree. From there it is down to the eye.
      const closeness = 1 - Math.log(Math.max(off, 0.25) / 0.25) / Math.log(20 / 0.25);
      near.update(dt, closeness + shake);
      faceLight(0.3);
      markLamp.update(dt, off < 2.5 ? 0.9 : 0.12);
      sightLamps.forEach((l, i) => l.update(dt, marks.length > i && typed.row > i * 3 ? 1 : 0));
      const settled = known && typed.row >= lines.length;
      attitudeLamp.update(dt, settled ? 1 : 0);

      if (settled) tilt.target = 0;
      if (stage.calm.matches) tilt.set(tilt.target);
      roll.setFromAxisAngle(ahead, -tilt.update(dt) * 0.3);
      sky.attitude.copy(level).multiply(roll);

      const speed = Math.min(1, (Math.abs(raCrank.rotor.velocity) + Math.abs(decCrank.rotor.velocity)) / 14);
      gears.set(speed * 0.2, { cut: 400 + speed * 900 });
      hum.set(0.07);
      beat.set(off < 2.5 ? 0.03 * (1 - off / 2.5) : 0, { pitch: 330 + 330 * closeness });
      const printing = type(dt);
      tickClock(new Date(), click);

      // The scope's picture, at the size it is seen.
      const size = Math.round(Math.min(1024, stage.canvas.height * 0.56));
      if (eyepiece.width !== size) eyepiece.setSize(size, size);
      sky.renderThrough(stage.renderer, throughScope, eyepiece, { size: (720 / size) * (stage.canvas.height / 720) * 1.5, grain: 1500 });
      return printing;
    },
    dispose() { look.dispose(); sky.dispose(); eyepiece.dispose(); },
  };
}

// --- Artwork ------------------------------------------------------------------------------------------

/** Enamel that has been leaned on for years: chips at the edges, scuffs, a run of rust. */
function wear(pen, w, h, colour, seed) {
  const r = scatter(seed + 50);
  pen.fillStyle = colour;
  pen.fillRect(0, 0, w, h);
  const c = new THREE.Color(colour), lighter = `#${c.clone().lerp(new THREE.Color('#ffffff'), 0.13).getHexString()}`, darker = `#${c.clone().lerp(new THREE.Color('#000000'), 0.13).getHexString()}`;
  for (let i = 0; i < w * h * 1.1; i++) {
    const x = r(0, w), y = r(0, h), l = r(0.08, 0.5), a = r(-0.5, 0.3);
    pen.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], r(0.006, 0.014), i % 2 ? lighter : darker);
  }
  for (let i = 0; i < (w + h) * 1.6; i++) {
    const side = Math.floor(r(0, 4)), along = r(0, 1), size = r(0.03, 0.13);
    const [x, y] = [[along * w, 0.02], [along * w, h - 0.02], [0.02, along * h], [w - 0.02, along * h]][side];
    pen.beginPath();
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, d = size * r(0.5, 1.1); pen.lineTo(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d); }
    pen.closePath();
    pen.fillStyle = r() < 0.6 ? C.primer : '#30383a';
    pen.fill();
    pen.lineWidth = 0.014; pen.strokeStyle = lighter; pen.stroke();
  }
}

function plate(look, on, { w, h, depth, at, colour, seed, r = 0.12, bolts = false, art = null }) {
  const g = look.group({ on, at });
  look.mesh(S.slab(w, h, depth, r, 0.04), look.paint(colour, { gloss: 0.2 }), { on: g });
  look.mesh(S.face(w - 0.1, h - 0.1, r), look.paint('#ffffff', { gloss: 0.15, print: printed(w - 0.1, h - 0.1, (pen, pw, ph) => { wear(pen, pw, ph, colour, seed); art?.(pen, pw, ph); }, { density: w > 8 ? 110 : 200 }) }), { on: g, at: [0, 0, depth + 0.004], cast: false });
  if (bolts) {
    const x = w / 2 - 0.19, y = h / 2 - 0.19;
    g.add(S.screws(look.paint(C.steel, { gloss: 0.6 }), [[-x, -y, depth], [x, -y, depth], [-x, y, depth], [x, y, depth]], 0.085));
  }
  return g;
}

function holed(shape, ...holes) { shape.holes.push(...holes); return shape; }

function canopy(look, paint) {
  const outer = S.polygon([[-14, -7], [14, -7], [14, 8], [-14, 8]]);
  const panes = [
    [[-2.35, -1.1], [-3.7, 4.75], [3.7, 4.75], [2.35, -1.1]],
    [[-3.05, -1.1], [-4.4, 4.75], [-9.0, 4.2], [-9.9, 2.2], [-9.6, -1.1]],
    [[3.05, -1.1], [4.4, 4.75], [9.0, 4.2], [9.9, 2.2], [9.6, -1.1]],
  ];
  outer.holes.push(...panes.map((p) => new THREE.Path(p.map(([x, y]) => new THREE.Vector2(x, y)))));
  look.mesh(S.cut(outer, 0.8, 0.16), paint.hull, { at: [0, 0, -13.4] });
  // A lighter rim round each pane, bolted down.
  const bolts = [];
  for (const p of panes) {
    const middle = p.reduce(([a, b], [x, y]) => [a + x / p.length, b + y / p.length], [0, 0]);
    const grow = (k) => p.map(([x, y]) => { const d = Math.hypot(x - middle[0], y - middle[1]); return [x + ((x - middle[0]) / d) * k, y + ((y - middle[1]) / d) * k]; });
    look.mesh(S.cut(holed(S.polygon(grow(0.3)), new THREE.Path(grow(-0.04).map(([x, y]) => new THREE.Vector2(x, y)))), 0.14, 0.04), paint.deep, { at: [0, 0, -12.6] });
    const edge = grow(0.13);
    edge.forEach(([x, y], i) => { const [nx, ny] = edge[(i + 1) % edge.length], n = Math.round(Math.hypot(nx - x, ny - y) / 1.05); for (let k = 0; k < n; k++) bolts.push([x + ((nx - x) * k) / n, y + ((ny - y) * k) / n, -12.46]); });
  }
  look.cabin.add(S.screws(paint.steel, bolts, 0.08));
  // Ribs that stand nearer than the glass, so the head's movement has something to slide against.
  for (const s of [-1, 1]) {
    look.mesh(S.rod([s * 8.4, -2.5, -10.2], [s * 6.5, 4.6, -10.6], 0.3, 20), paint.deep);
    look.mesh(S.rod([s * 7.9, -0.6, -10.28], [s * 7.75, -0.05, -10.31], 0.36, 20), paint.steel);
    look.mesh(S.rod([s * 7.05, 2.55, -10.48], [s * 6.9, 3.1, -10.51], 0.36, 20), paint.steel);
  }
  look.mesh(new THREE.BoxGeometry(20, 0.9, 1.6), paint.hull, { at: [0, 4.75, -10.8], turn: [0.35, 0, 0] });
  look.mesh(S.bar([[-7.2, 4.4, -10.0], [-5.4, 3.95, -9.8], [-3.4, 4.05, -9.75], [-1.2, 3.6, -9.5], [-0.75, 3.3, -9.4]], 0.09, 48), look.paint(C.black, { gloss: 0.5 }));
  look.mesh(S.bar([[-7.2, 4.5, -10.0], [-5.0, 4.12, -9.8], [-3.0, 4.2, -9.75], [-1.4, 3.8, -9.5], [-0.5, 3.4, -9.4]], 0.055, 48), look.paint(C.red));
  look.mesh(new THREE.BoxGeometry(16, 0.3, 2.6), paint.hull, { at: [0, -1.42, -11.3] });
}

function periscope(look, paint, scope, lens) {
  // Column to the roof, body, and the ring you lean your brow against.
  look.mesh(new THREE.CylinderGeometry(0.72, 0.72, 3, 36), paint.deep, { on: scope, at: [0, 3.3, -0.55] });
  for (const y of [2.32, 2.75]) look.mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.16, 36), paint.steel, { on: scope, at: [0, y, -0.55] });
  look.mesh(S.turned([[2.2, -1.2], [2.36, -1.0], [2.36, -0.1], [2.26, 0], [1.9, 0]], 72), paint.enamel, { on: scope });
  look.mesh(S.turned([[1.86, -0.2], [1.86, 0.02], [1.9, 0.3], [2.02, 0.4], [2.16, 0.36], [2.22, 0.2], [2.22, 0]], 72), look.paint(C.black, { gloss: 0.35 }), { on: scope });
  const bearing = printed(4.72, 4.72, (pen, w) => {
    pen.translate(w / 2, w / 2);
    for (let a = 0; a < 360; a += 5) {
      const t = (a * Math.PI) / 180, long = a % 30 === 0;
      pen.line([[Math.cos(t) * 2.25, Math.sin(t) * 2.25], [Math.cos(t) * (long ? 2.35 : 2.31), Math.sin(t) * (long ? 2.35 : 2.31)]], long ? 0.03 : 0.016, '#23302c');
    }
  });
  look.mesh(new THREE.RingGeometry(2.23, 2.36, 72), look.paint('#ffffff', { print: bearing, decal: true }), { on: scope, at: [0, 0, 0.006], cast: false });
  // Four lugs, each held by a bolt.
  for (const a of [0.72, 2.42, 3.86, 5.56]) {
    look.mesh(S.slab(0.72, 0.5, 0.3, 0.14, 0.05), paint.enamel, { on: scope, at: [Math.cos(a) * 2.48, Math.sin(a) * 2.48, -0.5], turn: [0, 0, a] });
    scope.add(S.screws(paint.steel, [[Math.cos(a) * 2.6, Math.sin(a) * 2.6, -0.2]], 0.12));
  }
  const tag = look.group({ on: scope, at: [0, -2.13, 0.32], turn: [-0.1, 0, 0] });
  look.mesh(S.slab(1.5, 0.36, 0.05, 0.05, 0.015), paint.steel, { on: tag });
  look.mesh(S.face(1.42, 0.3), look.paint('#ffffff', { decal: true, print: printed(1.42, 0.3, (pen, w, h) => pen.text('N UP   E LEFT', w / 2, h * 0.54, { ...SMALL, size: 0.2, fill: '#20262a' })) }), { on: tag, at: [0, 0, 0.056], cast: false });
}

/** Lines engraved on the glass, lit from the rim. */
function reticle(lens) {
  const d = (lens + 0.02) * 2;
  return printed(d, d, (pen) => {
    pen.translate(d / 2, d / 2);
    const amber = 'rgba(255,184,82,.92)', faint = 'rgba(255,184,82,.5)', r = lens;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      pen.line([[x * 0.2, y * 0.2], [x * r * 0.95, y * r * 0.95]], 0.011, amber);
      for (let i = 2; i <= 11; i++) { const k = (i / 13) * r * 1.0, t = i % 5 ? 0.035 : 0.08; pen.line([[x * k - y * t, y * k - x * t], [x * k + y * t, y * k + x * t]], 0.01, faint); }
    }
    pen.beginPath(); pen.arc(0, 0, 0.2, 0, 7); pen.lineWidth = 0.012; pen.strokeStyle = amber; pen.stroke();
    pen.disc(0, 0, 0.022, '#ff7a3a'); // put the star on this
    pen.beginPath(); pen.arc(0, 0, r * 0.62, 0, 7); pen.lineWidth = 0.008; pen.strokeStyle = faint; pen.stroke();
    // Shade creeping in from the rim, and one hard reflection.
    for (const [k, a] of [[0.93, 0.35], [0.975, 0.45]]) { pen.beginPath(); pen.arc(0, 0, r + 0.1, 0, 7); pen.arc(0, 0, r * k, 0, 7, true); pen.fillStyle = `rgba(4,8,14,${a})`; pen.fill(); }
    pen.beginPath(); pen.arc(0, 0, r * 0.88, 3.55, 4.25); pen.arc(0.05, 0.05, r * 0.82, 4.22, 3.58, true); pen.closePath(); pen.fillStyle = 'rgba(214,236,240,.16)'; pen.fill();
  }, { density: 260 });
}

/** The finder is plotted from the catalogue, so its shapes are the ones in the scope. */
function finderCard({ w, h }, stars, list) {
  return printed(w, h, (pen) => {
    const ink = '#2b2a26', blue = '#2e5e78', red = '#b5381f', px = 0.0435;
    pen.fillStyle = C.paper; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#e0d0a4'; pen.beginPath(); pen.moveTo(w, h); pen.lineTo(w - 0.34, h); pen.lineTo(w, h - 0.34); pen.fill();
    pen.text('FINDER', 0.14, 0.4, { ...STENCIL, size: 0.26, align: 'left', fill: ink });
    pen.text('N up, E left', w - 0.14, 0.41, { ...SMALL, size: 0.16, align: 'right', fill: blue });
    const at = (s) => [w * 0.5 + 0.06 - (s.ra - 85) * px * Math.cos((s.dec * Math.PI) / 180) , 1.47 - (s.dec + 1.5) * px];
    pen.save();
    pen.beginPath(); pen.rect(0.1, 0.56, w - 0.2, 1.86); pen.clip();
    pen.fillStyle = '#e9dcb6'; pen.fillRect(0, 0, w, h);
    const S_ = (n) => at(stars.get(n));
    const shape = [['Betelgeuse', 'Bellatrix'], ['Betelgeuse', 'Alnitak'], ['Bellatrix', 'Mintaka'], ['Alnitak', 'Alnilam'], ['Alnilam', 'Mintaka'], ['Alnitak', 'Saiph'], ['Mintaka', 'Rigel'], ['Saiph', 'Rigel']];
    for (const [a, b] of shape) pen.line([S_(a), S_(b)], 0.013, blue);
    const arrow = (from, to) => {
      const [a, b] = [S_(from), S_(to)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], end = [b[0] - u[0] * 0.13, b[1] - u[1] * 0.13];
      pen.setLineDash([0.07, 0.05]); pen.line([[a[0] + u[0] * 0.13, a[1] + u[1] * 0.13], end], 0.022, red); pen.setLineDash([]);
      pen.line([[end[0] - u[0] * 0.1 - u[1] * 0.06, end[1] - u[1] * 0.1 + u[0] * 0.06], end, [end[0] - u[0] * 0.1 + u[1] * 0.06, end[1] - u[1] * 0.1 - u[0] * 0.06]], 0.024, red);
    };
    arrow('Alnitak', 'Sirius'); arrow('Mintaka', 'Aldebaran');
    for (const n of ['Betelgeuse', 'Bellatrix', 'Alnitak', 'Alnilam', 'Mintaka', 'Saiph', 'Rigel', 'Sirius', 'Aldebaran']) pen.disc(...S_(n), 0.022 + Math.max(0, 2.2 - stars.get(n).mag) * 0.013, ink);
    const tag = (n, dx, dy, align) => { const [x, y] = S_(n); pen.text(n.toUpperCase(), x + dx, y + dy, { ...SMALL, size: 0.155, align, fill: ink }); };
    tag('Rigel', 0.07, 0.1, 'left'); tag('Sirius', -0.02, 0.15, 'center'); tag('Aldebaran', -0.09, 0, 'right'); tag('Betelgeuse', -0.07, -0.06, 'right');
    pen.text('BELT', S_('Mintaka')[0] + 0.09, S_('Mintaka')[1] + 0.06, { ...SMALL, size: 0.14, align: 'left', fill: blue });
    pen.restore();
    pen.lineWidth = 0.014; pen.strokeStyle = ink; pen.strokeRect(0.1, 0.56, w - 0.2, 1.86);
    pen.text('NO.  STAR', 0.14, 2.56, { ...SMALL, size: 0.14, align: 'left', fill: blue });
    pen.text('R.A.', w - 0.62, 2.56, { ...SMALL, size: 0.14, align: 'right', fill: blue }); pen.text('DEC.', w - 0.14, 2.56, { ...SMALL, size: 0.14, align: 'right', fill: blue });
    list.forEach((s, i) => {
      const y = 2.77 + i * 0.205, how = { font: 'Courier Prime', weight: 700, size: 0.185, fill: ink };
      pen.text(s.code, 0.14, y, { ...how, align: 'left', fill: red }); pen.text(s.name.toUpperCase(), 0.46, y, { ...how, align: 'left' });
      pen.text(String(Math.round(s.ra)).padStart(3, '0'), w - 0.6, y, { ...how, align: 'right' });
      pen.text((s.dec < 0 ? '-' : '+') + String(Math.abs(Math.round(s.dec))).padStart(2, '0'), w - 0.14, y, { ...how, align: 'right' });
    });
  }, { density: 270 });
}

function printer(look, paint) {
  const g = look.group({ at: [5.3, -1.08, -10.65], turn: [-0.05, -0.2, 0] });
  look.mesh(S.slab(2.95, 1.05, 0.5, 0.12, 0.06), paint.enamel, { on: g });
  look.mesh(S.slab(2.66, 0.12, 0.62, 0.04, 0.03), paint.black, { on: g, at: [0, 0.5, 0.02] });
  look.mesh(S.face(1.7, 0.5), look.paint('#ffffff', { decal: true, print: printed(1.7, 0.5, (pen) => { pen.text('RESULTS', 0.02, 0.27, { ...STENCIL, size: 0.3, align: 'left', fill: '#23302c' }); }) }), { on: g, at: [-0.36, 0.14, 0.506], cast: false });
  look.mesh(S.gripped(0.27, 0.2, 14, 0.03, 0.03), paint.black, { on: g, at: [1.55, 0.1, 0.1], turn: [0, Math.PI / 2, 0] });
  g.add(S.screws(paint.steel, [[-1.3, -0.36, 0.5], [1.3, -0.36, 0.5], [1.3, 0.36, 0.5], [-1.3, 0.36, 0.5]], 0.07));
}

function speaker(look, paint, desk) {
  const at = [6.0, 0.5, 0];
  look.mesh(S.ring(0.82, 0.68, 0.22, 0.05), paint.black, { on: desk, at });
  look.mesh(S.discFace(0.7), look.paint('#1b1f20'), { on: desk, at: [6.0, 0.5, 0.03], cast: false });
  for (let i = -3; i <= 3; i++) look.mesh(S.slab(2 * Math.sqrt(0.49 - (i * 0.19) ** 2), 0.09, 0.08, 0.02, 0.02), paint.deep, { on: desk, at: [6.0, 0.5 + i * 0.19, 0.05] });
  look.mesh(S.face(1.2, 0.26), look.paint('#ffffff', { decal: true, print: printed(1.2, 0.26, (pen) => pen.text('SOUND', 0.6, 0.14, { ...SMALL, size: 0.22 })) }), { on: desk, at: [6.0, -1.03, 0.012], cast: false });
}

/** A chronometer on Universal Time, ticking over whether or not you touch anything. */
function clock(look, paint, desk) {
  const g = look.group({ on: desk, at: [-6.0, 0.42, 0] }), R = 0.68;
  look.mesh(S.ring(R + 0.14, R, 0.26, 0.06), paint.black, { on: g });
  look.mesh(S.discFace(R + 0.02), look.paint('#ffffff', { print: printed(R * 2.04, R * 2.04, (pen, w) => {
    pen.fillStyle = '#1c2022'; pen.fillRect(0, 0, w, w); pen.translate(w / 2, w / 2);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.2832, k = i % 5 ? 0.6 : 0.54; pen.line([[Math.sin(a) * 0.64, -Math.cos(a) * 0.64], [Math.sin(a) * k, -Math.cos(a) * k]], i % 5 ? 0.012 : 0.03, C.stencil); }
    for (let i = 3; i <= 12; i += 3) { const a = (i / 12) * 6.2832; pen.text(String(i), Math.sin(a) * 0.4, -Math.cos(a) * 0.4, { ...SMALL, size: 0.24, spacing: 0 }); }
    pen.text('UT', 0, 0.2, { ...SMALL, size: 0.14, fill: C.amber });
  }) }), { on: g, at: [0, 0, 0.05], cast: false });
  const hand = (l, w, colour, z) => { const h = look.group({ on: g, at: [0, 0, z] }); look.mesh(S.cut(S.polygon([[-w, -0.1], [w, -0.1], [w * 0.5, l], [-w * 0.5, l]]), 0.015, 0), look.paint(colour, { flat: 0.4 }), { on: h, cast: false }); return h; };
  const hour = hand(0.34, 0.03, C.stencil, 0.08), minute = hand(0.52, 0.022, C.stencil, 0.1), second = hand(0.58, 0.01, C.red, 0.12);
  let last = -1;
  return (now, click) => {
    const s = now.getUTCSeconds(), m = now.getUTCMinutes() + s / 60, h = now.getUTCHours() + m / 60;
    hour.rotation.z = -(h / 12) * 6.2832; minute.rotation.z = -(m / 60) * 6.2832;
    // The second hand jumps and shivers, as a real escapement does.
    second.rotation.z = -((s + Math.min(1, now.getUTCMilliseconds() / 70) - 1) / 60) * 6.2832;
    if (s !== last && last >= 0) click(s % 2 ? 1500 : 1250, 0.05, 0.015);
    last = s;
  };
}
