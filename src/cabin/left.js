// Left is the ship: how she is holding up, and why. Skin and core side by side, the one power bus
// and what is drawing on it, fuel, hull, the slots for parts, and a window onto the wing.
import * as THREE from 'three';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Lamp } from '../controls/readouts.js';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { C, LABEL, NUM, dial, dialFace, holed, jewel, plate, toggle, walnut } from './kit.js';
import { WALL } from './shell.js';

const WATCH = '#d9952c', BAD = '#cf4a2c';

/** A tall glass with a lit column in it, like a thermometer. `zones` are [from, to, colour]. */
function column(look, P, on, { at, h = 1.9, w = 0.3, zones = [], marks = 10, colour = '#ffb545', ends = null }) {
  const g = look.group({ on, at });
  look.mesh(S.cut(holed(S.roundedRect(w + 0.2, h + 0.2, 0.1), S.roundedHole(w, h, 0.05)), 0.1, 0.03), P.brass, { on: g });
  const back = look.paint('#ffffff', { print: printed(w, h, (pen) => {
    pen.fillStyle = C.glass; pen.fillRect(0, 0, w, h);
    for (const [lo, hi, c] of zones) { pen.fillStyle = c; pen.fillRect(w * 0.72, h * (1 - hi), w * 0.28, h * (hi - lo)); }
    for (let i = 0; i <= marks; i++) pen.line([[0.02, h * (1 - i / marks)], [i % 5 ? w * 0.2 : w * 0.34, h * (1 - i / marks)]], 0.014, C.lit);
    if (ends) { pen.text(ends[0], w * 0.86, h - 0.1, { ...NUM, size: 0.13, fill: C.lit }); pen.text(ends[1], w * 0.86, 0.1, { ...NUM, size: 0.13, fill: C.lit }); }
  }, { density: 240 }) });
  look.mesh(S.face(w, h), back, { on: g, at: [0, 0, 0.01], cast: false });
  const liquid = look.paint(colour, { flat: 1 });
  const bar = look.mesh(new THREE.PlaneGeometry(w * 0.3, h).translate(0, h / 2, 0), liquid, { on: g, at: [0, -h / 2, 0.02], cast: false });
  const level = new Spring(0, { speed: 9, ratio: 0.75 });
  return { group: g, liquid,
    update(dt, v, power) {
      level.target = Math.min(1.02, Math.max(0, v));
      bar.scale.y = Math.max(0.004, level.update(dt));
      back.uniforms.uFlat.value = 0.25 + 0.7 * power;
      liquid.uniforms.uFlat.value = 0.35 + 0.65 * power;
    } };
}

/** The shape of each missing part, raised on its cover. */
const SHAPES = {
  'drive-coil': (add) => { add(new THREE.TorusGeometry(0.56, 0.17, 12, 40), [0, 0, 0.12]); add(S.turned([[0.2, 0], [0.2, 0.2], [0.12, 0.26], [0, 0.26]], 24), [0, 0, 0]); },
  fins: (add) => { for (let i = -3; i <= 3; i++) add(S.slab(0.1, 1.3 - Math.abs(i) * 0.08, 0.26, 0.04, 0.03), [i * 0.22, 0, 0]); add(S.slab(1.6, 0.16, 0.12, 0.05, 0.03), [0, -0.62, 0]); },
  gyro: (add) => { add(S.ring(0.74, 0.62, 0.14, 0.04, 40), [0, 0, 0]); add(S.turned([[0.4, 0], [0.44, 0.12], [0.3, 0.24], [0, 0.26]], 32), [0, 0, 0]); add(S.rod([-0.74, 0, 0.09], [0.74, 0, 0.09], 0.05), [0, 0, 0]); },
  filters: (add) => { for (const [x, y] of [[-0.42, 0.12], [0.42, 0.12], [0, -0.32]]) { add(S.ring(0.36, 0.26, 0.12, 0.03, 32), [x, y, 0]); add(S.turned([[0.26, 0], [0.26, 0.05], [0, 0.07]], 28), [x, y, 0]); } },
};
const SLOTS = [['drive-coil', 'DRIVE COIL'], ['fins', 'COOLING FINS'], ['gyro', 'GYRO'], ['filters', 'CAMERA FILTERS']];

export function buildLeft({ look, P, stage, ship, flight }, on) {
  const { hands } = stage;
  const desk = look.group({ on, at: [-0.8, -2.58, -9.57], turn: [-0.44, 0, 0] }); // clear of the forward dash, where the bays meet
  look.mesh(S.slab(9.7, 3.6, 0.5, 0.1), P.umber, { on: desk, at: [0, -0.1, -0.5] });
  look.mesh(S.face(9.6, 3.5), look.paint('#ffffff', { gloss: 0.12, print: printed(9.6, 3.5, (pen, w, h) => walnut(pen, w, h, 12), { density: 90 }) }), { on: desk, at: [0, -0.1, 0.004], cast: false });
  const top = 0.12, W = 9.1, H = 2.5, cx = W / 2, cy = H / 2;
  // Where each thing on the panel is, [x, y] from its middle, so that its lettering can be checked against it.
  const AT = { skin: [-4.0, -0.1], core: [-3.25, -0.1], trend: [-2.6, -0.34], bus: [-1.52, 0.4], load: [-0.38, 0.4], draws: [[-1.72, -0.56], [-0.95, -0.56], [-0.18, -0.56]], fuel: [0.8, -0.1], wheel: [1.5, 0.35], hull: [2.62, 0.02], strain: [3.85, 0.02] };
  const word = (pen, text, x, y, how) => pen.text(text, cx + x, cy - y, { ...LABEL, weight: 700, size: 0.13, fill: C.ink, ...how });
  const panel = plate(look, desk, { w: W, h: H, at: [0, 0.05, 0], colour: C.cream, seed: 21, worn: 0.6, screws: P.brass, density: 170, art: (pen) => {
    // Three groups, ruled off, each with its heading.
    for (const x of [-2.25, 0.35, 1.95]) pen.line([[cx + x, 0.22], [cx + x, H - 0.22]], 0.014, '#b7a27a');
    word(pen, 'HEAT', -3.4, 1.07, { size: 0.16 }); word(pen, 'POWER', -0.95, 1.07, { size: 0.16 }); word(pen, 'FUEL', 1.15, 1.07, { size: 0.16 }); word(pen, 'HULL', 3.2, 1.07, { size: 0.16 });
    word(pen, 'SKIN', AT.skin[0], -1.14, { size: 0.11 }); word(pen, 'CORE', AT.core[0], -1.14, { size: 0.11 });
    // Heat soaks inward: the arrow between the two glasses says which way.
    pen.line([[cx - 3.76, cy - 0.78], [cx - 3.5, cy - 0.78]], 0.022, C.ink); pen.line([[cx - 3.57, cy - 0.84], [cx - 3.5, cy - 0.78], [cx - 3.57, cy - 0.72]], 0.022, C.ink);
    ['COOLING', 'STEADY', 'DRIVE'].forEach((text, i) => word(pen, text, AT.draws[i][0], -0.28, { size: 0.1 }));
  } });

  // --- Heat: skin and core on one scale, and which way the core is going ---------------------------
  const t = tuning.ship;
  const skin = column(look, P, panel, { at: [...AT.skin, top], h: 1.72, zones: [[0.85, 1, BAD]], colour: '#ff9a3c' });
  const core = column(look, P, panel, { at: [...AT.core, top], h: 1.72, zones: [[t.heatWatch, t.heatBad, WATCH], [t.heatBad, 1, BAD]], colour: '#fff0c8' });
  const trend = dial(look, P, panel, { at: [...AT.trend, top], r: 0.34, needles: [{ length: 0.8, width: 0.05 }], print: dialFace(0.34, { marks: 2, draw: (pen) => {
    pen.text('▼', -0.17, 0.17, { ...NUM, size: 0.13, fill: C.lit }); pen.text('▲', 0.17, 0.17, { ...NUM, size: 0.13, fill: '#ff8a4a' });
  } }) });
  let coreWas = ship.readings.core, climb = 0;

  // --- Power: the one bus, and who is on it --------------------------------------------------------
  const bus = dial(look, P, panel, { at: [...AT.bus, top], r: 0.42, print: dialFace(0.42, { label: 'BUS', zones: [[0, 0.38, BAD], [0.38, 0.6, WATCH]] }) });
  const load = dial(look, P, panel, { at: [...AT.load, top], r: 0.42, print: dialFace(0.42, { label: 'LOAD', zones: [[0.75, 1, WATCH]] }) });
  const draws = AT.draws.map((at) => jewel(look, P, panel, { at: [...at, top], size: 0.09 }));
  const cooling = toggle(look, P, hands, panel, { at: [AT.draws[0][0], -0.95, top], name: 'Cooling', start: ship.controls.cooling ? 1 : 0, words: ['off', 'on'], size: 0.8, onThrow: (v) => { ship.controls.cooling = !!v; } });
  const stabiliser = toggle(look, P, hands, panel, { at: [AT.draws[1][0], -0.95, top], name: 'Stabiliser', start: ship.controls.stabiliser ? 1 : 0, words: ['off', 'on'], size: 0.8, onThrow: (v) => { ship.controls.stabiliser = !!v; } });

  // --- Fuel: a sight glass, and a wheel that turns as it comes in ----------------------------------
  const fuel = column(look, P, panel, { at: [...AT.fuel, top], h: 1.72, w: 0.34, colour: '#e8a23a', ends: ['E', 'F'], zones: [[0, 0.06, BAD]] });
  look.mesh(S.ring(0.36, 0.28, 0.12, 0.03, 36), P.brass, { on: panel, at: [...AT.wheel, top] });
  const wheel = look.mesh(S.discFace(0.285, 36), look.paint('#ffffff', { flat: 0.5, print: printed(0.57, 0.57, (pen) => {
    pen.fillStyle = C.glass; pen.fillRect(0, 0, 0.57, 0.57); pen.translate(0.285, 0.285);
    for (let i = 0; i < 6; i++) { pen.rotate(Math.PI / 3); pen.beginPath(); pen.moveTo(0.03, 0); pen.lineTo(0.25, -0.06); pen.lineTo(0.25, 0.06); pen.fillStyle = i % 2 ? C.amber : C.lit; pen.fill(); }
  }, { density: 300 }) }), { on: panel, at: [AT.wheel[0], AT.wheel[1], top + 0.02], cast: false });

  // --- Hull: what is left of it, and how hard it is being pulled ------------------------------------
  const hull = dial(look, P, panel, { at: [...AT.hull, top], r: 0.5, print: dialFace(0.5, { label: 'SOUND', zones: [[0, 0.3, BAD], [0.3, 0.6, WATCH]], ends: ['0', ''] }) });
  const strain = dial(look, P, panel, { at: [...AT.strain, top], r: 0.5, needles: [{ speed: 16 }], print: dialFace(0.5, { label: 'STRAIN', zones: [[t.creakAt, t.hurtAt, WATCH], [t.hurtAt, 1, BAD]], ends: ['0', ''] }) });
  const glow = look.lamp(look.group({ on: panel, at: [0, 0.1, 1.2] }), C.amber, 3.4);

  // --- Fittings: four slots on the wall, each under a cover shaped like what is missing --------------
  const wall = look.group({ on, at: [-4.3, 1.72, -WALL + 0.8] });
  plate(look, wall, { w: 5.5, h: 5.3, depth: 0.16, wood: true, seed: 31, r: 0.2, density: 110 });
  const steel = look.paint('#b4c0b0', { gloss: 0.5 }), copper = look.paint('#d9783a', { gloss: 1 });
  const slots = SLOTS.map(([id, name], i) => {
    const g = look.group({ on: wall, at: [(i % 2 ? 1 : -1) * 1.33, i < 2 ? 0.95 : -1.42, 0.16] });
    look.mesh(S.cut(holed(S.roundedRect(2.5, 2.2, 0.16), S.roundedHole(2.2, 1.9, 0.1)), 0.14, 0.04), P.cream, { on: g });
    look.mesh(S.face(2.2, 1.9), look.paint(C.soot), { on: g, at: [0, 0, 0.004], cast: false });
    const make = (paint, into, z) => SHAPES[id]((geometry, at) => look.mesh(geometry, paint, { on: into, at: [at[0], at[1] + 0.24, at[2] + z] }));
    const cover = look.group({ on: g }), part = look.group({ on: g });
    look.mesh(S.slab(2.16, 1.86, 0.1, 0.08, 0.03), steel, { on: cover, at: [0, 0, 0.02] });
    make(steel, cover, 0.1);
    cover.add(S.screws(P.brass, [[-0.95, -0.8, 0.12], [0.95, -0.8, 0.12], [-0.95, 0.8, 0.12], [0.95, 0.8, 0.12]], 0.06));
    make(copper, part, 0.02);
    // Its name, stamped on the cover and engraved under the part: in from the edge, clear of the screws in the corners.
    const tag = (colour) => look.mesh(S.face(2.0, 0.42), look.paint('#ffffff', { decal: true, print: printed(2.0, 0.42, (pen) => pen.text(name, 0.17, 0.24, { ...LABEL, weight: 700, size: 0.17, align: 'left', fill: colour }), { density: 240 }) }), { cast: false });
    const empty = tag('#23302c'), fitted = tag(C.lit);
    empty.position.set(0, -0.66, 0.125); cover.add(empty);
    fitted.position.set(0, -0.76, 0.01); part.add(fitted);
    return { id, cover, part };
  });

  // A fire bottle by the knee, where a ship keeps one.
  const bottle = look.group({ on, at: [-6.2, -2.75, -10.2] });
  look.mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.9, 20), P.red, { on: bottle });
  look.mesh(new THREE.SphereGeometry(0.42, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), P.red, { on: bottle, at: [0, 0.95, 0] });
  look.mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.3, 12), P.brass, { on: bottle, at: [0, 1.45, 0] });
  look.mesh(S.bar([[0, 1.6, 0], [0.3, 1.75, 0.1], [0.55, 1.5, 0.2]], 0.05, 12), P.soot, { on: bottle });
  look.mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.16, 20), P.steel, { on: bottle, at: [0, 0.2, 0] });

  // --- Out of the window: the wing, its cooling fins, and a red light at the tip --------------------
  const wing = look.group({ on });
  const rise = (z) => -1.0 + ((-z - 13.8) / 16.2) * 1.9; // the wing climbs away from the hull
  const scorch = { level: 0 };
  const skinPrint = printed(8, 17, (pen, w, h) => {
    pen.fillStyle = '#51666a'; pen.fillRect(0, 0, w, h);
    const r = scatter(8);
    for (let y = 1; y < h; y += 2.1) pen.line([[0, y], [w, y]], 0.05, '#34474b');
    for (let i = 0; i < 40; i++) pen.disc(r(0, w), r(0, h), 0.06, '#2c3c40');
    // Where she has been burnt: soot blown back along the wing.
    for (let i = 0; i < scorch.level * 26; i++) { const x = r(0, w), y = r(0, h), l = r(1, 4); pen.globalAlpha = r(0.25, 0.6); pen.line([[x, y], [x - r(0.3, 1.2), y + l]], r(0.15, 0.5), '#17191b'); }
    pen.globalAlpha = 1;
  }, { density: 40 });
  const top0 = new THREE.BufferGeometry();
  const quad = [[0.2, rise(-13.8), -13.8], [6.6, rise(-13.8), -13.8], [4.6, rise(-30), -30], [0.9, rise(-30), -30]];
  top0.setAttribute('position', new THREE.Float32BufferAttribute(quad.flat(), 3));
  top0.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  top0.setIndex([0, 1, 2, 0, 2, 3]);
  top0.computeVertexNormals();
  look.mesh(top0, look.paint('#ffffff', { print: skinPrint, side: THREE.DoubleSide }), { on: wing, cast: false });
  look.mesh(S.rod([0.2, rise(-13.8) - 0.12, -13.8], [0.9, rise(-30) - 0.12, -30], 0.16, 8), P.frameDark, { on: wing, cast: false });
  const finPaint = look.paint('#59666a', { glowColour: '#ff8a2a', side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const x = 1.25 + i * 0.62, near = -15 - i * 0.25, far = -26.5 + i * 0.3;
    const shape = S.polygon([[-near, rise(near)], [-far, rise(far)], [-far - 0.5, rise(far) + 0.95], [-near + 0.7, rise(near) + 1.3]]);
    look.mesh(S.cut(shape, 0.1, 0.02), finPaint, { on: wing, at: [x, 0, 0], turn: [0, Math.PI / 2, 0], cast: false });
  }
  const finLight = look.lamp(look.group({ on: wing, at: [3, 0.6, -15] }), '#ff8a3a', 13), finTint = look.lamps.at(-1).tint;
  const tip = new Lamp(look, { colour: '#ff3a2a', reach: 0, halo: 0.5, warm: 0.05, fade: 0.2,
    mesh: look.mesh(new THREE.SphereGeometry(0.16, 12, 8), look.paint('#7a1c14', { glowColour: '#ff5a44' }), { on: wing, at: [4.75, rise(-30) + 0.25, -30], cast: false }) });
  const hot = new THREE.Color(), tones = ['#b9321c', '#ff7a22', '#ffd27a', '#fff6d8'].map((c) => new THREE.Color(c));
  const dull = new THREE.Color('#59666a'), burnt = new THREE.Color('#2a2d30');

  return {
    parts: { cooling, stabiliser }, readouts: { skin, core, trend, bus, load, fuel, hull, strain }, slots, wing,
    /** What the instruments are showing, for tools and tests. */
    read: () => ({ bus: bus.needles[0].spring.value, load: load.needles[0].spring.value, hull: hull.needles[0].spring.value, strain: strain.needles[0].spring.value }),
    /** The panel's lettering and everything that stands on it, as boxes about its middle with y upward, for a test that nothing covers a word. */
    lettering: () => ({ words: panel.face.material.uniforms.uPrint.value.words.map((w) => ({ text: w.text, left: w.left - (W - 0.07) / 2, right: w.right - (W - 0.07) / 2, top: (H - 0.07) / 2 - w.top, bottom: (H - 0.07) / 2 - w.bottom })),
      stands: [...[AT.skin, AT.core].map(([x, y]) => ({ x, y, w: 0.5, h: 1.92 })), { x: AT.fuel[0], y: AT.fuel[1], w: 0.54, h: 1.92 }, ...[[AT.trend, 0.47], [AT.bus, 0.55], [AT.load, 0.55], [AT.hull, 0.63], [AT.strain, 0.63], [AT.wheel, 0.36], ...AT.draws.map((at) => [at, 0.15])].map(([[x, y], r]) => ({ x, y, w: 2 * r, h: 2 * r, round: true })),
        ...[cooling, stabiliser].map((sw) => ({ x: sw.body.parent.position.x, y: sw.body.parent.position.y, w: 0.42, h: 0.42, round: true }))] }),
    /** Burnt once more. `level` grows with every scorching and never comes back by itself. */
    scorched(level) { scorch.level = level; skinPrint.redraw(); finPaint.uniforms.uColour.value.copy(dull).lerp(burnt, Math.min(1, level / 3)); },
    update(dt, s) {
      const { r, power } = s, c = ship.controls;
      skin.update(dt, r.skin + s.tremble(11), power);
      core.update(dt, r.core + s.tremble(12) * 0.5, power);
      fuel.update(dt, r.fuel, power);
      // Rate of climb of the core, read off the same number the gauge shows. Full scale is a tenth in five seconds.
      if (dt > 0) climb += ((r.core - coreWas) / dt - climb) * Math.min(1, dt * 2.5);
      coreWas = r.core;
      trend.needles[0].update(dt, 0.5 + Math.max(-0.5, Math.min(0.5, climb * 25)) + s.tremble(13));
      bus.needles[0].update(dt, r.bus + s.tremble(14));
      load.needles[0].update(dt, r.load + s.tremble(15));
      hull.needles[0].update(dt, r.hull + s.tremble(16) * 0.4);
      strain.needles[0].update(dt, r.stress + s.tremble(17) * 1.5);
      for (const d of [trend, bus, load, hull, strain]) d.power(power);
      [c.cooling, c.stabiliser, c.charge].forEach((on, i) => { const u = draws[i].uniforms.uGlow; u.value += ((on ? 0.95 * power : 0) - u.value) * Math.min(1, dt * 12); });
      wheel.rotation.z -= r.fuelFlow * 14 * dt;
      glow(0.3 * power);
      let moving = r.fuelFlow > 0.01;
      for (const [sw, on] of [[cooling, c.cooling], [stabiliser, c.stabiliser]]) if (!sw.held && sw.state !== (on ? 1 : 0)) { sw.state = on ? 1 : 0; sw.spring.target = sw.state; moving = true; }
      for (const slot of slots) { const has = ship.parts.includes(slot.id); slot.cover.visible = !has; slot.part.visible = has; }

      const g = r.finGlow, k = Math.min(2.999, g * 3), i = Math.floor(k);
      hot.copy(tones[i]).lerp(tones[i + 1], k - i);
      finPaint.uniforms.uGlowColour.value.copy(hot);
      finPaint.uniforms.uGlow.value = Math.min(1, g * 2.2);
      finLight(Math.min(1, g * 1.3));
      finTint.copy(hot);
      tip.update(dt, r.bus > 0.3 ? 1 : 0);
      return moving;
    },
  };
}
