// Left is the ship: what she is made of, and where her power is going. A window onto the wing, her parts in their bays beside it,
// and under them the engineering station.
//
//   The selector   what the spare power goes to: the ENGINE, the pumps that COOL her, or the FILM. Fed, a thing works better; an
//                  engine that is not fed pushes little more than half as hard. Chosen before it is needed: it takes a second to come over.
//                  Three glasses beside it show it coming over.
//   HEAT           how it soaks inward: her skin, then her core, and whether the core is going up or down.
//   The plan       the ship from above, with a light at each place that has something to say.
//   STRAIN         how hard she is being pulled, which is what breaks her.
// What the dash already tells is not told again.
import * as THREE from 'three';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Lamp } from '../controls/readouts.js';
import { Selector } from '../controls/selector.js';
import { Spring } from '../controls/motion.js';
import { FEEDS } from '../ship/ship.js';
import { tuning } from '../tuning.js';
import { C, LABEL, NUM, dial, dialFace, holed, jewel, metal, plate } from './kit.js';
import { WALL } from './shell.js';

const WATCH = '#d9952c', BAD = '#cf4a2c';

/** A tall glass with a lit column in it, like a thermometer. `zones` are [from, to, colour]. */
function column(look, P, on, { at, h = 1.9, w = 0.3, zones = [], marks = 10, colour = '#ffb545', ends = null }) {
  const g = look.group({ on, at });
  look.mesh(S.cut(holed(S.roundedRect(w + 0.2, h + 0.2, 0.1), S.roundedHole(w, h, 0.05)), 0.1, 0.03), P.soot, { on: g });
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
  return { group: g, liquid, level,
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
  const desk = look.group({ on, at: [-0.8, -2.58, -9.57], turn: [-0.44, 0, 0] }); // clear of the forward dash, where the bays meet
  look.mesh(S.slab(9.7, 3.6, 0.5, 0.1), P.panelDark, { on: desk, at: [0, -0.1, -0.5] });
  look.mesh(S.face(9.6, 3.5), look.paint('#ffffff', { gloss: 0.12, print: printed(9.6, 3.5, (pen, w, h) => metal(pen, w, h, 12), { density: 90 }) }), { on: desk, at: [0, -0.1, 0.004], cast: false });
  const top = 0.12, W = 9.1, H = 2.5, cx = W / 2, cy = H / 2;
  // Where each thing on the panel is, [x, y] from its middle, so that its lettering can be checked against it.
  const AT = { feed: [-3.3, -0.22], glass: [[-1.78, 0.02], [-1.22, 0.02], [-0.66, 0.02]], load: [0.2, 0.0], skin: [1.12, 0.02], core: [1.72, 0.02], trend: [2.2, -0.42], plan: [3.02, 0.04], strain: [3.98, 0.0] };
  const NAMES = ['ENGINE', 'COOL', 'FILM'], TURN = 0.95, word = (pen, text, x, y, how) => pen.text(text, cx + x, cy - y, { ...LABEL, weight: 700, size: 0.13, fill: C.engraved, ...how });
  const panel = plate(look, desk, { w: W, h: H, at: [0, 0.05, 0], colour: C.panel, seed: 21, worn: 0.15, screws: P.steel, density: 170, art: (pen) => {
    pen.globalAlpha = 0.5; for (const x of [0.78, 2.6]) pen.line([[cx + x, 0.2], [cx + x, H - 0.2]], 0.012, C.engraved); pen.globalAlpha = 1;
    word(pen, 'POWER TO', AT.feed[0], 1.03, { size: 0.15 }); word(pen, 'HEAT', 1.62, 1.07, { size: 0.15 });
    // The selector's three stops.
    const [fx, fy] = AT.feed;
    NAMES.forEach((text, i) => { const a = (i - 1) * TURN, at = (k) => [cx + fx + Math.sin(a) * k, cy - fy - Math.cos(a) * k]; pen.line([at(0.6), at(0.7)], 0.03, C.engraved); word(pen, text, fx + Math.sin(a) * (i === 1 ? 0 : 0.98), fy + (i === 1 ? 0.84 : Math.cos(a) * 0.98), { size: 0.13 }); });
    AT.glass.forEach(([x], i) => word(pen, NAMES[i], x, -1.1, { size: 0.095 }));
    word(pen, 'SKIN', AT.skin[0], -1.1, { size: 0.1 }); word(pen, 'CORE', AT.core[0], -1.1, { size: 0.1 });
    // She from above, nose up: hull, wings with their fins, engine.
    const [px, py] = [cx + AT.plan[0], cy - AT.plan[1]], line = (points, w = 0.016) => pen.line(points.map(([x, y]) => [px + x, py - y]), w, C.engraved);
    line([[0, 0.92], [0.12, 0.62], [0.14, -0.5], [0.09, -0.72], [-0.09, -0.72], [-0.14, -0.5], [-0.12, 0.62], [0, 0.92]]);
    for (const s of [-1, 1]) { line([[s * 0.14, 0.12], [s * 0.36, -0.28], [s * 0.36, -0.46], [s * 0.14, -0.34]]); for (let i = 0; i < 3; i++) line([[s * (0.2 + i * 0.055), -0.06 - i * 0.1], [s * (0.2 + i * 0.055), -0.34 - i * 0.03]], 0.01); }
    line([[-0.06, -0.72], [-0.09, -0.9], [0.09, -0.9], [0.06, -0.72]]);
  } });

  // --- The selector, and where the power is ------------------------------------------------------------------------------
  const t = tuning.ship, turner = look.group({ on: panel, at: [...AT.feed, top] });
  look.mesh(S.turned([[0.52, 0], [0.52, 0.05], [0.46, 0.09], [0, 0.09]], 48), P.soot, { on: turner });
  const knob = look.group({ on: turner, at: [0, 0, 0.09] });
  look.mesh(S.turned([[0.38, 0], [0.36, 0.13], [0.3, 0.17], [0, 0.17]], 12), P.panelDark, { on: knob });
  look.mesh(S.slab(0.17, 0.8, 0.2, 0.06, 0.04), P.steel, { on: knob, at: [0, 0, 0.12] });
  look.mesh(S.slab(0.05, 0.3, 0.012, 0.01), look.paint(C.amber, { flat: 0.8 }), { on: knob, at: [0, 0.2, 0.325], cast: false });
  const feed = stage.hands.add(new Selector({ name: 'Spare power goes to', body: knob, hit: turner, stops: ['the engine', 'cooling', 'the film'], start: Math.max(0, FEEDS.indexOf(ship.controls.feed)),
    pose: (v) => { knob.rotation.z = (1 - v) * TURN; }, onTurn: (i) => { ship.controls.feed = FEEDS[i]; } }));
  const shares = AT.glass.map((at, i) => column(look, P, panel, { at: [...at, top], h: 1.66, marks: 4, colour: ['#ffb545', '#7fd0d8', '#fff0c8'][i] }));
  const load = dial(look, P, panel, { bezel: P.soot, rim: 0.06, at: [...AT.load, top], r: 0.4, print: dialFace(0.4, { label: 'LOAD', zones: [[0.75, 1, WATCH]] }) });

  // --- Heat: skin and core on one scale, and which way the core is going ---------------------------
  const skin = column(look, P, panel, { at: [...AT.skin, top], h: 1.66, zones: [[0.85, 1, BAD]], colour: '#ff9a3c' });
  const core = column(look, P, panel, { at: [...AT.core, top], h: 1.66, zones: [[t.heatWatch, t.heatBad, WATCH], [t.heatBad, 1, BAD]], colour: '#fff0c8' });
  const trend = dial(look, P, panel, { bezel: P.soot, rim: 0.05, at: [...AT.trend, top], r: 0.23, needles: [{ length: 0.8, width: 0.06 }], print: dialFace(0.23, { marks: 1, draw: (pen) => {
    pen.text('▼', -0.11, 0.12, { ...NUM, size: 0.09, fill: C.lit }); pen.text('▲', 0.11, 0.12, { ...NUM, size: 0.09, fill: '#ff8a4a' });
  } }) });
  let coreWas = ship.readings.core, climb = 0;

  // --- The plan: engine, fins either side, hull, recorders in the nose ----------------------------------------------------
  const SPOTS = { film: [0, 0.6], hull: [0, 0.1], left: [-0.255, -0.26], right: [0.255, -0.26], engine: [0, -0.6] };
  const spots = Object.fromEntries(Object.entries(SPOTS).map(([k, [x, y]]) => [k, { level: 0, paint: jewel(look, P, panel, { at: [AT.plan[0] + x, AT.plan[1] + y, top], size: 0.045, bezel: P.soot, dark: '#3a2a1c' }) }]));
  const strain = dial(look, P, panel, { bezel: P.soot, rim: 0.06, at: [...AT.strain, top], r: 0.4, needles: [{ speed: 16 }], print: dialFace(0.4, { label: 'STRAIN', zones: [[t.creakAt, t.hurtAt, WATCH], [t.hurtAt, 1, BAD]] }) });
  const glow = look.lamp(look.group({ on: panel, at: [0, 0.1, 1.2] }), C.amber, 3.4);

  // --- Her parts: four bays on the wall abaft the window, each under a cover shaped like what is missing --------------
  const wall = look.group({ on, at: [-4.95, 1.72, -WALL + 0.8] });
  wall.scale.setScalar(0.74);
  plate(look, wall, { w: 5.5, h: 5.3, depth: 0.16, wood: true, seed: 31, r: 0.2, density: 110 });
  const steel = look.paint('#b4c0b0', { gloss: 0.5 }), copper = look.paint('#d9783a', { gloss: 1 });
  const slots = SLOTS.map(([id, name], i) => {
    const g = look.group({ on: wall, at: [(i % 2 ? 1 : -1) * 1.33, i < 2 ? 0.95 : -1.42, 0.16] });
    look.mesh(S.cut(holed(S.roundedRect(2.5, 2.2, 0.16), S.roundedHole(2.2, 1.9, 0.1)), 0.14, 0.04), P.panel, { on: g });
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
    parts: { feed }, readouts: { shares, load, skin, core, trend, strain, spots }, slots, wing,
    /** What the instruments are showing, for tools and tests. */
    read: () => ({ feed: feed.state, shares: shares.map((g) => g.level.value), load: load.needles[0].spring.value, strain: strain.needles[0].spring.value, spots: Object.fromEntries(Object.entries(spots).map(([k, l]) => [k, l.level])) }),
    /** The panel's lettering and everything that stands on it, as boxes about its middle with y upward, for a test that nothing covers a word. */
    lettering: () => ({ words: panel.face.material.uniforms.uPrint.value.words.map((w) => ({ text: w.text, left: w.left - (W - 0.07) / 2, right: w.right - (W - 0.07) / 2, top: (H - 0.07) / 2 - w.top, bottom: (H - 0.07) / 2 - w.bottom })),
      stands: [...[...AT.glass, AT.skin, AT.core].map(([x, y]) => ({ x, y, w: 0.5, h: 1.86 })), ...[[AT.feed, 0.52], [AT.load, 0.46], [AT.trend, 0.28], [AT.strain, 0.46]].map(([[x, y], r]) => ({ x, y, w: 2 * r, h: 2 * r, round: true })),
        ...Object.values(SPOTS).map(([x, y]) => ({ x: AT.plan[0] + x, y: AT.plan[1] + y, w: 0.21, h: 0.21, round: true }))] }),
    /** Burnt once more. `level` grows with every scorching and never comes back by itself. */
    scorched(level) { scorch.level = level; skinPrint.redraw(); finPaint.uniforms.uColour.value.copy(dull).lerp(burnt, Math.min(1, level / 3)); },
    update(dt, s) {
      const { r, power } = s, c = ship.controls, at = ship.state?.feed, now = Math.max(0, FEEDS.indexOf(c.feed));
      if (feed.state !== now) feed.to(now); // turned by a key, or by whoever flew her last
      FEEDS.forEach((k, i) => shares[i].update(dt, 0.12 + 0.8 * (at?.[k] ?? (i ? 0 : 1)), power)); // each has its bare need, and one has the rest
      skin.update(dt, r.skin + s.tremble(11), power);
      core.update(dt, r.core + s.tremble(12) * 0.5, power);
      // Rate of climb of the core, read off the same number the gauge shows. Full scale is a tenth in five seconds.
      if (dt > 0) climb += ((r.core - coreWas) / dt - climb) * Math.min(1, dt * 2.5);
      coreWas = r.core;
      trend.needles[0].update(dt, 0.5 + Math.max(-0.5, Math.min(0.5, climb * 25)) + s.tremble(13));
      load.needles[0].update(dt, r.load + s.tremble(15));
      strain.needles[0].update(dt, r.stress + s.tremble(17) * 1.5);
      for (const d of [trend, load, strain]) d.power(power);
      // The plan. White is a thing at work, amber and red a thing in trouble.
      const spot = (l, level, colour) => { l.level += (level * power - l.level) * Math.min(1, dt * 8); l.paint.uniforms.uGlow.value = Math.min(1, l.level); if (level > 0.02) l.paint.uniforms.uGlowColour.value.set(colour); };
      const hurt = 1 - r.hull, hotFins = Math.min(1, r.finGlow * 1.4), work = '#ffe2a8';
      spot(spots.engine, Math.max(c.throttle, c.brake ?? 0) * (0.5 + 0.5 * (at?.engine ?? 1)), work);
      spot(spots.film, flight.pass?.taking ?? 0, work);
      spot(spots.hull, hurt > 0.4 ? 0.5 + 0.5 * s.pulse : hurt > 0.04 ? 0.8 : 0, hurt > 0.4 ? BAD : WATCH);
      for (const side of [spots.left, spots.right]) spot(side, hotFins, hotFins > 0.75 ? BAD : hotFins > 0.45 ? WATCH : work);
      glow(0.3 * power);
      for (const slot of slots) { const has = ship.parts.includes(slot.id); slot.cover.visible = !has; slot.part.visible = has; }

      const g = r.finGlow, k = Math.min(2.999, g * 3), i = Math.floor(k);
      hot.copy(tones[i]).lerp(tones[i + 1], k - i);
      finPaint.uniforms.uGlowColour.value.copy(hot);
      finPaint.uniforms.uGlow.value = Math.min(1, g * 2.2);
      finLight(Math.min(1, g * 1.3));
      finTint.copy(hot);
      tip.update(dt, r.bus > 0.3 ? 1 : 0);
      return false;
    },
  };
}
