// Forward is flying: the chart, where to point, the lever, and the three gauges that keep you alive.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Lever } from '../controls/lever.js';
import { Key, Page } from '../controls/key.js';
import { Slide } from '../controls/slide.js';
import { Spring } from '../controls/motion.js';
import { turned } from '../world/near-star.js';
import { tuning } from '../tuning.js';
import { C, LABEL, Legend, SWEEP, dial, dialFace, holed, plate, toggle, walnut } from './kit.js';
import { LAMP, buildChart } from './chart.js';

const WATCH = '#d9952c', BAD = '#cf4a2c';
const WHY = { target: 0, align: 1, charge: 2, fuel: 3 }; // which interlock lamp answers each refusal

export function buildForward(env) {
  const { look, P, stage, ship, flight, guide } = env, { hands } = stage;
  const chart = buildChart(env);
  const desk = look.group({ at: [0, -2.58, -9.1], turn: [-0.44, 0, 0] });
  look.mesh(S.slab(11.5, 3.6, 0.5, 0.1), P.umber, { on: desk, at: [0, -0.1, -0.5] });
  look.mesh(S.face(11.4, 3.5), look.paint('#ffffff', { gloss: 0.12, print: printed(11.4, 3.5, (pen, w, h) => walnut(pen, w, h, 5), { density: 90 }) }), { on: desk, at: [0, -0.1, 0.004], cast: false });
  const top = 0.12;
  const caption = (pen, text, x, y, how) => pen.text(text, x, y, { ...LABEL, weight: 700, size: 0.14, fill: C.ink, ...how });

  // --- Left: is she all right? The lamps along the top say; the three dials say how nearly. ----------
  const left = plate(look, desk, { w: 3.6, h: 2.5, at: [-3.74, 0.05, 0], colour: C.cream, seed: 7, worn: 0.6, screws: P.brass, art: (pen, w, h) => {
    caption(pen, 'THICK NEEDLE: HEAT INSIDE', 0.24, h - 0.16, { size: 0.095, align: 'left' }); caption(pen, 'THIN: ON THE SKIN', 2.02, h - 0.16, { size: 0.095, align: 'left', fill: '#b5601c' });
  } });
  const t = tuning.ship;
  const heat = dial(look, P, left, { at: [-1.17, -0.2, top], r: 0.54, needles: [{ length: 0.6, width: 0.03, colour: '#ff9a3c', tip: '#ff9a3c', speed: 12 }, { speed: 8 }],
    print: dialFace(0.54, { label: 'HEAT', zones: [[t.heatWatch, t.heatBad, WATCH], [t.heatBad, 1, BAD]] }) });
  const fuel = dial(look, P, left, { at: [0, -0.2, top], r: 0.54, print: dialFace(0.54, { label: 'FUEL', sub: 'HOME ▲', zones: [[0, 0.06, BAD]], ends: ['E', 'F'] }) });
  const power = dial(look, P, left, { at: [1.17, -0.2, top], r: 0.54, print: dialFace(0.54, { label: 'POWER', zones: [[0, 0.38, BAD], [0.38, 0.6, WATCH]] }) });
  // The bug on the fuel dial: what it takes to get home from here.
  const bug = look.group({ on: fuel.group, at: [0, 0, 0.075] });
  look.mesh(S.cut(S.polygon([[-0.075, 0.54], [0.075, 0.54], [0, 0.39]]), 0.02, 0), look.paint(C.brass, { flat: 0.5 }), { on: bug, cast: false });
  const bugAt = new Spring(0, { speed: 6, ratio: 0.8 });

  const well = new Legend(look, P, left, { at: [-1.3, 0.92, top], w: 0.8, text: 'ALL WELL', size: 0.13 });
  const warn = ['heat', 'power', 'fuel', 'hull'].map((name, i) => [name, new Legend(look, P, left, { at: [-0.48 + i * 0.65, 0.92, top], w: 0.56, text: name.toUpperCase(), size: 0.13 })]);
  const warnLight = look.lamp(look.group({ on: left, at: [0, 0.9, 0.9] }), '#ffffff', 2.6), warnTint = look.lamps.at(-1).tint;
  const leftLight = look.lamp(look.group({ on: left, at: [0, -0.1, 1.0] }), C.amber, 2.4);

  // --- Right: going. Four lamps along the top, in the order you do them. ------------------------------
  const right = plate(look, desk, { w: 3.6, h: 2.5, at: [3.74, 0.05, 0], colour: C.cream, seed: 9, worn: 0.6, screws: P.brass, art: (pen, w, h) => {
    caption(pen, 'THROTTLE', 1.82, 0.62, { size: 0.1 }); caption(pen, 'CHARGE', 2.5, 0.62, { size: 0.1 });
    for (let i = 0; i <= 4; i++) { pen.line([[1.56, 2.2 - i * 0.34], [1.66, 2.2 - i * 0.34]], 0.016, C.ink); pen.line([[1.98, 2.2 - i * 0.34], [2.08, 2.2 - i * 0.34]], 0.016, C.ink); }
    caption(pen, 'CROSS IN THE RING', 0.32, h - 0.16, { size: 0.095, align: 'left' });
  } });
  // Cross-pointer: put the cross in the ring and the ship is lined up.
  const cross = dial(look, P, right, { at: [-1.1, -0.2, top], r: 0.54, needles: [], print: dialFace(0.54, { marks: 0, draw: (pen) => {
    for (const [r, a] of [[0.1, 1], [0.24, 0.4], [0.4, 0.4]]) { pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.globalAlpha = a; pen.lineWidth = r < 0.2 ? 0.03 : 0.012; pen.strokeStyle = C.amber; pen.stroke(); }
    pen.globalAlpha = 1;
    pen.text('TARGET', 0, -0.33, { ...LABEL, size: 0.1, fill: C.bone });
  } }) });
  const bars = [0, 1].map((i) => {
    const b = look.mesh(S.cut(S.polygon(i ? [[-0.46, -0.013], [0.46, -0.013], [0.46, 0.013], [-0.46, 0.013]] : [[-0.013, -0.46], [0.013, -0.46], [0.013, 0.46], [-0.013, 0.46]]), 0.014, 0), look.paint(C.bone, { flat: 0.7 }), { on: cross.group, at: [0, 0, 0.09 + i * 0.02], cast: false });
    return { mesh: b, spring: new Spring(0.44, { speed: 7, ratio: 0.55 }) };
  });
  const locks = ['TARGET', 'LINED UP', 'CHARGED', 'FUEL'].map((text, i) => new Legend(look, P, right, { at: [-1.26 + i * 0.84, 0.92, top], w: 0.74, text, size: 0.13 }));
  const flash = [0, 0, 0, 0];
  const rightLight = look.lamp(look.group({ on: right, at: [-0.9, -0.1, 1.0] }), C.amber, 2.4);

  // Throttle: a T-handle in a slot.
  look.mesh(S.cut(holed(S.roundedRect(0.3, 1.62, 0.1), S.roundedHole(0.12, 1.42, 0.05)), 0.06, 0.02), P.soot, { on: right, at: [0.02, -0.27, top] });
  const throat = look.group({ on: right }), handle = look.group({ on: throat, at: [0.02, -0.95, top] }), head = look.group({ on: handle, at: [0, 0, 0.46] });
  const reach = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.78, 0.1)); // all of the slot can be pressed, and a little to either side
  reach.visible = false; reach.position.set(0.02, -0.27, top + 0.05);
  throat.add(reach);
  look.mesh(S.rod([0, 0, 0], [0, 0, 0.42], 0.05), P.steel, { on: handle });
  look.mesh(S.slab(0.56, 0.24, 0.2, 0.09, 0.05), P.soot, { on: handle, at: [0, 0, 0.36] });
  const throttle = hands.add(new Slide({ name: 'Throttle', body: handle, hit: throat, grip: handle, head, value: ship.controls.throttle, weight: 1.4,
    pose: (v) => { handle.position.y = -0.95 + v * 1.36; }, onMove: (v) => { ship.controls.throttle = v; } }));

  // Charge: a switch, and a column that fills.
  look.mesh(S.cut(holed(S.roundedRect(0.34, 1.0, 0.08), S.roundedHole(0.2, 0.86, 0.04)), 0.07, 0.02), P.brass, { on: right, at: [0.7, 0.02, top] });
  look.mesh(S.face(0.2, 0.86), look.paint(C.glass), { on: right, at: [0.7, 0.02, top + 0.004], cast: false });
  const column = look.paint('#ffb545', { flat: 1 });
  const fill = look.mesh(new THREE.PlaneGeometry(0.16, 0.82).translate(0, 0.41, 0), column, { on: right, at: [0.7, -0.39, top + 0.012], cast: false });
  const charge = toggle(look, P, hands, right, { at: [0.7, -0.82, top], name: 'Charge the drive', start: ship.controls.charge ? 1 : 0, words: ['off', 'charging'], size: 0.85,
    onThrow: (on) => { ship.controls.charge = !!on; } });

  // The drive lever.
  const slot = look.group({ on: right, at: [1.36, -0.22, top] });
  look.mesh(S.cut(holed(S.roundedRect(0.6, 1.9, 0.2), S.roundedHole(0.17, 1.3, 0.08)), 0.1, 0.03), P.brass, { on: slot });
  look.mesh(S.face(0.17, 1.3), look.paint(C.soot), { on: slot, at: [0, 0, -0.03], cast: false });
  look.mesh(S.face(0.5, 0.2), look.paint('#ffffff', { decal: true, print: printed(0.5, 0.2, (pen) => pen.text('GO', 0.25, 0.11, { ...LABEL, weight: 800, size: 0.17, fill: C.ink })) }), { on: slot, at: [0, 0.8, 0.105], cast: false });
  const arm = look.group({ on: slot, at: [0, -0.5, 0] });
  look.mesh(S.rod([0, 0, -0.1], [0, 0, 0.55], 0.07), P.steel, { on: arm });
  const knobPaint = look.paint(C.red, { gloss: 1, glowColour: '#ffb07a' });
  const knob = look.mesh(new THREE.SphereGeometry(0.26, 28, 18), knobPaint, { on: arm, at: [0, 0, 0.66] });
  const grip = look.group({ on: arm, at: [0, 0, 0.66] });
  const goLight = look.lamp(knob, '#ff8a4a', 1.8);
  const checks = (s) => [!!flight.target, s.aligned, s.r.charge >= 1, !!flight.target && s.reach.some((x) => x.id === flight.target.id)];
  let sense = null;
  const refuse = (why) => {
    if (why === 'home') chart.alreadyHome();
    else if (why in WHY) flash[WHY[why]] = 1.5;
    else if (why === 'busy') flash.fill(0.5);
  };
  const lever = hands.add(new Lever({ name: 'Drive lever', body: arm, grip, weight: 2.4, words: ['back', 'forward: jump'],
    pose: (p) => { arm.position.y = -0.5 + p * 1.0; arm.rotation.x = 0.3 - p * 0.6; },
    allow: (to) => (to === 0 ? flight.phase === 'cruise' : flight.phase === 'cruise' && !!sense && checks(sense).every(Boolean)),
    onRefuse: () => { if (flight.phase === 'cruise') refuse(flight.pullLever()); },
    onThrow: (to) => { if (to === 1 && flight.phase === 'cruise') { const why = flight.pullLever(); if (why) refuse(why); } } }));

  // What the chart's two lamp colours mean, on plaques at the foot of the glass, either side of the chart.
  for (const [x, colour, text] of [[-3.3, LAMP.return, 'AMBER: CAN GO AND RETURN'], [3.3, LAMP.skim, 'RED: MUST REFUEL THERE']]) {
    const g = look.group({ on: desk, at: [x, 1.5, 0.02], turn: [0.2, 0, 0] });
    look.mesh(S.slab(2.5, 0.3, 0.06, 0.06, 0.02), P.brass, { on: g });
    look.mesh(S.face(2.44, 0.26), look.paint('#ffffff', { decal: true, print: printed(2.44, 0.26, (pen) => {
      pen.disc(0.17, 0.13, 0.085, C.ink); pen.disc(0.17, 0.13, 0.062, colour);
      pen.text(text, 0.34, 0.14, { ...LABEL, weight: 700, size: 0.12, align: 'left', fill: C.ink });
    }, { density: 260 }) }), { on: g, at: [0, 0, 0.065], cast: false });
  }

  // HOME: one press points the ship's destination at the Sun, and jumps if she is ready.
  const home = look.group({ on: chart.blind, at: [1.29, 0, 0] });
  look.mesh(S.ring(0.27, 0.19, 0.12, 0.03, 32), P.brass, { on: home, at: [0, 0, -0.02] });
  const cap = look.group({ on: home });
  const capPaint = look.paint(C.cream, { gloss: 0.6, glowColour: C.lit, print: printed(0.4, 0.4, (pen) => {
    pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, 0.4, 0.4);
    pen.beginPath(); pen.moveTo(0.09, 0.2); pen.lineTo(0.2, 0.09); pen.lineTo(0.31, 0.2); pen.lineWidth = 0.035; pen.strokeStyle = C.ink; pen.stroke();
    pen.text('HOME', 0.2, 0.28, { ...LABEL, weight: 800, size: 0.085, fill: C.ink });
  }, { density: 300 }) });
  look.mesh(S.turned([[0.185, 0], [0.185, 0.14], [0.15, 0.18]], 28), P.cream, { on: cap });
  look.mesh(S.discFace(0.165, 28), capPaint, { on: cap, at: [0, 0, 0.181], cast: false });
  const homeKey = hands.add(new Key({ name: 'Home: the one long jump back', body: cap, pose: (p) => { cap.position.z = 0.1 - p * 0.09; }, onPress: () => refuse(flight.goHome()) }));

  // A card clipped to the canopy, with the next thing to do typed on it. Without a guide it is blank.
  // However long the star's name, all of it fits: the type is set smaller until it does.
  const CW = 2.2, CH = 2.62, card = look.group({ at: [-4.72, 1.72, -11.5], turn: [-0.04, 0.3, 0.02] });
  let step = null;
  look.mesh(S.slab(CW, CH, 0.04, 0.04, 0.01), P.paper, { on: card, at: [0, 0, -0.045] });
  const typed = printed(CW, CH, (pen, w, h) => {
    pen.fillStyle = C.paper; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#e2d3a8'; pen.beginPath(); pen.moveTo(w, h); pen.lineTo(w - 0.3, h); pen.lineTo(w, h - 0.3); pen.fill();
    if (!step) {
      for (let y = 0.62; y < h - 0.2; y += 0.27) pen.line([[0.16, y], [w - 0.16, y]], 0.008, '#c9b98e');
      pen.line([[0.16, 0.4], [w - 0.16, 0.4]], 0.014, '#b5381f');
      return;
    }
    const red = '#b5381f', wide = w - 0.28;
    let k = 1, head, body, title, text;
    for (; ; k -= 0.02) {
      head = { ...LABEL, weight: 800, size: 0.29 * k, spacing: 0.02 }; body = { font: 'Courier Prime', weight: 700, size: 0.215 * k };
      title = pen.wrap(step.title, wide, head); text = pen.wrap(step.text, wide, body);
      const fits = 0.5 + (title.length * 0.3 + 0.12 + (text.length - 0.4) * 0.235) * k < h - 0.1 && title.every((l) => pen.width(l, head) <= wide) && text.every((l) => pen.width(l, body) <= wide);
      if (fits || k < 0.5) break;
    }
    let y = 0.5;
    for (const line of title) { pen.text(line, 0.15, y, { ...head, align: 'left', fill: step.urgent ? red : C.ink }); y += 0.3 * k; }
    pen.line([[0.15, y - 0.08 * k], [w - 0.15, y - 0.08 * k]], 0.016, red);
    y += 0.12 * k;
    for (const line of text) { pen.text(line, 0.15, y, { ...body, align: 'left', fill: '#33302c' }); y += 0.235 * k; }
  }, { density: 200 });
  const cardPaint = look.paint('#ffffff', { print: typed }), leaf = look.mesh(S.face(CW, CH, 0.04), cardPaint, { on: card, cast: false });
  look.mesh(S.slab(0.7, 0.3, 0.16, 0.05), P.brass, { on: card, at: [0, CH / 2 - 0.03, -0.06] });
  const page = guide && hands.add(new Page({ name: 'Card: what to do next', stage, body: leaf, hit: card, distance: 3.4, describe: () => (step ? `${step.title}. ${step.text}` : '') }));
  // The other clip is for what somebody wants from you. Nobody does, yet.
  const wanted = look.group({ at: [5.15, 2.6, -11.4], turn: [-0.04, -0.3, 0] });
  look.mesh(S.slab(1.5, 0.36, 0.08, 0.06, 0.02), P.brass, { on: wanted });
  look.mesh(S.face(1.44, 0.3), look.paint('#ffffff', { decal: true, print: printed(1.44, 0.3, (pen) => pen.text('WANTED', 0.72, 0.16, { ...LABEL, weight: 700, size: 0.18, spacing: 0.14, fill: C.ink })) }), { on: wanted, at: [0, 0, 0.085], cast: false });
  look.mesh(S.slab(0.7, 0.24, 0.16, 0.05), P.brass, { on: wanted, at: [0, -0.32, 0] });
  // An empty clip is a riddle; a slip that says so is not.
  look.mesh(S.face(1.3, 0.62, 0.03), look.paint('#ffffff', { print: printed(1.3, 0.62, (pen, w, h) => {
    pen.fillStyle = C.paper; pen.fillRect(0, 0, w, h);
    pen.text('Nothing yet.', w / 2, 0.36, { font: 'Courier Prime', weight: 700, size: 0.15, fill: '#33302c' });
  }, { density: 200 }) }), { on: wanted, at: [0, -0.66, 0.02], turn: [0, 0, -0.03], cast: false });

  // One amber lamp goes to whatever the card is talking about.
  const pointer = look.group(), pointAt = look.lamp(pointer, C.amber, 2.2);
  const parts = { lever, throttle, charge, homeKey, chart: chart.control, ...(page && { card: page }) };
  let hinted = null, beat = 0;

  const local = new THREE.Vector3();
  return {
    chart, parts, card, typed,
    get step() { return step; },
    readouts: { heat, fuel, power, well, warn, locks, cross: bars },
    /** What the instruments are showing, for tools and tests. */
    read: () => ({ skin: heat.needles[0].spring.value, core: heat.needles[1].spring.value, fuel: fuel.needles[0].spring.value, bus: power.needles[0].spring.value,
      well: well.level, lamps: Object.fromEntries(warn.map(([name, lamp]) => [name, lamp.level])), locks: locks.map((l) => l.level), refused: flash.map((f) => f > 0),
      lit: heat.face.uniforms.uFlat.value, lever: lever.state, cross: bars.map((b) => b.spring.value), homeBug: bugAt.value }),
    update(dt, s) {
      sense = s;
      const { r, w } = s;
      let moving = chart.update(dt, s);
      if (guide) {
        const next = guide.step(dt);
        if (next.id !== step?.id || next.title !== step.title || next.text !== step.text) { step = next; typed.redraw(); }
        const part = { chart: chart.control, throttle, charge, lever, home: homeKey }[step.light] ?? null;
        if (part !== hinted) { if (hinted) hinted.hint = 0; if (part) { part.hint = part === chart.control ? 0.35 : 1; part.body.getWorldPosition(pointer.position); pointer.position.z += 0.7; } hinted = part; beat = 0; }
        beat += dt;
        pointAt(part && part !== chart.control ? 0.7 * (0.5 - 0.5 * Math.cos(beat * 4)) : 0);
        // The card can be read whatever the light outside is doing.
        cardPaint.uniforms.uFlat.value = 0.45;
      }

      heat.needles[0].update(dt, r.skin + s.tremble(1));
      heat.needles[1].update(dt, r.core + s.tremble(2) * 0.6);
      fuel.needles[0].update(dt, r.fuel + s.tremble(3) * 0.5);
      power.needles[0].update(dt, r.bus + s.tremble(4));
      // Fuel to get home, from the two ranges the ship reports.
      if (r.rangeHomeLy > 0) bugAt.target = Math.min(1.03, (r.fuel * flight.system.ly) / r.rangeHomeLy);
      bug.rotation.z = SWEEP - 2 * SWEEP * bugAt.update(dt);
      bug.visible = flight.system.ly > 0 || flight.phase !== 'cruise';
      for (const d of [heat, fuel, power, cross]) d.power(s.power);

      const worst = Math.max(...Object.values(w).map((l) => ['ok', 'watch', 'bad'].indexOf(l)));
      // All is not well while a star is about to flare, or while the card says so.
      well.update(dt, worst === 0 && !flight.flare && !step?.warns ? 0.8 * s.power : 0, C.leaf);
      for (const [name, lamp] of warn) lamp.update(dt, w[name] === 'bad' ? (0.45 + 0.55 * s.pulse) : w[name] === 'watch' ? 0.85 : 0, w[name] === 'bad' ? '#ff5238' : C.amber);
      warnLight((worst === 2 ? 0.5 + 0.4 * s.pulse : worst === 1 ? 0.3 : 0));
      warnTint.set(worst === 2 ? '#ff4a30' : C.amber);
      leftLight(0.3 * s.power);
      rightLight(0.28 * s.power);

      // Where the target is, as seen from the seat: right and up of the nose.
      let x = 0.44, y = -0.44;
      s.aligned = false;
      if (flight.target && flight.phase === 'cruise') {
        const to = flight.target.position.map((v, i) => v - flight.system.position[i]), [qx, qy, qz, qw] = s.nose;
        local.set(...turned(to, [-qx, -qy, -qz, qw]));
        const off = flight.offTarget ?? 180, lined = tuning.flight.alignedDegrees, flat = Math.hypot(local.x, local.y) || 1;
        const out = off <= lined ? (0.2 * off) / lined : 0.2 + 0.8 * Math.min(1, Math.log(off / lined) / Math.log(120 / lined));
        x = (local.x / flat) * out * 0.42; y = (local.y / flat) * out * 0.42;
        s.aligned = off <= lined;
      }
      bars[0].spring.target = x; bars[1].spring.target = y;
      bars[0].mesh.position.x = bars[0].spring.update(dt) + s.tremble(5) * 0.3;
      bars[1].mesh.position.y = bars[1].spring.update(dt) + s.tremble(6) * 0.3;

      const ready = checks(s);
      locks.forEach((lamp, i) => {
        flash[i] = Math.max(0, flash[i] - dt);
        const refused = flash[i] > 0 && Math.sin(flash[i] * 22) > -0.2;
        lamp.update(dt, refused ? 1 : ready[i] ? 0.85 * s.power : 0, refused ? '#ff5238' : C.amber);
      });
      const go = ready.every(Boolean) && flight.phase === 'cruise';
      knobPaint.uniforms.uGlow.value += ((go ? 0.35 + 0.25 * s.pulse : 0) - knobPaint.uniforms.uGlow.value) * Math.min(1, dt * 8);
      goLight(go ? 0.5 : 0);
      capPaint.uniforms.uGlow.value = flight.system.id === 'sun' && flight.phase === 'cruise' ? 0.55 * s.power : 0;

      fill.scale.y = Math.max(0.001, r.charge);
      column.uniforms.uColour.value.set(r.charge >= 1 ? '#fff0c0' : '#ffb545');
      column.uniforms.uFlat.value = 0.3 + 0.7 * s.power;

      // The controls follow the ship as well as lead it: a jump lets go of the charge switch, and
      // a ship flown by something else moves its own handles.
      throttle.follow(ship.controls.throttle);
      if (!charge.held && charge.state !== (ship.controls.charge ? 1 : 0)) { charge.state = ship.controls.charge ? 1 : 0; charge.spring.target = charge.state; moving = true; }
      const want = flight.phase === 'jumping' ? 1 : 0; // forward only while she is actually going
      if (!lever.held && lever.state !== want) { lever.state = want; lever.spring.target = want; moving = true; }
      return moving;
    },
  };
}
