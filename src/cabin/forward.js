// Forward is flying: a low, slim dash under the glass. Heat, fuel and hull, each with one lamp that says
// "look here"; the throttle under the left hand; the drive under the right. Nothing on it explains itself.
//
//   The fuel glass   a long tube of amber, the easiest thing in the cabin to see. The brass marker under it
//                    is what it takes to get home from here.
//   HEAT             thick needle: inside her, which is what kills. Thin: her skin, which gets there first.
//   HULL             what is left of it.
//   The lamps        amber: watch it. Red, beating: now.
//   The drive        three small lamps come on as she has somewhere to go, points at it, and is charged;
//                    then the red knob glows. Pulled too soon, the one that is missing flashes red.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Lever } from '../controls/lever.js';
import { Slide } from '../controls/slide.js';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { C, LABEL, NUM, dial, dialFace, holed, jewel, plate, toggle, walnut } from './kit.js';
import { DASH } from './shell.js';

const WATCH = '#d9952c', BAD = '#cf4a2c', RED = '#ff5238';
const WHY = { target: 0, align: 1, charge: 2, fuel: 3 }; // which lamp answers each refusal: three by the lever, and the fuel's own

export function buildForward(env) {
  const { look, P, stage, ship, flight } = env, { hands } = stage;
  const desk = look.group({ at: [0, DASH.y, DASH.z], turn: [DASH.tilt, 0, 0] }), top = 0.12;
  look.mesh(S.slab(DASH.w + 0.3, DASH.h + 0.5, 0.5, 0.1), P.umber, { on: desk, at: [0, -0.25, -0.5] });
  look.mesh(S.face(DASH.w, DASH.h), look.paint('#ffffff', { gloss: 0.12, print: printed(DASH.w, DASH.h, (pen, w, h) => walnut(pen, w, h, 5), { density: 90 }) }), { on: desk, at: [0, 0, 0.004], cast: false });
  const engraved = (pen, text, x, y, how) => pen.text(text, x, y, { ...LABEL, weight: 700, size: 0.13, fill: C.ink, ...how });

  // --- The middle: is she all right? ----------------------------------------------------------------------
  const PW = 7.1, PH = 1.36, TUBE = 3.2, TY = 0.04;
  const middle = plate(look, desk, { w: PW, h: PH, at: [0, 0, 0], colour: C.cream, seed: 14, worn: 0.15, screws: P.brass, density: 220, art: (pen, w, h) => {
    const cx = w / 2, cy = h / 2;
    engraved(pen, 'FUEL', cx, cy + 0.555);
    engraved(pen, 'E', cx - TUBE / 2 + 0.02, cy + 0.55, { ...NUM, size: 0.17 }); engraved(pen, 'F', cx + TUBE / 2 - 0.02, cy + 0.55, { ...NUM, size: 0.17 });
    // The marker's track, ruled off in tenths.
    for (let i = 0; i <= 10; i++) pen.line([[cx - TUBE / 2 + (i / 10) * TUBE, cy + 0.27], [cx - TUBE / 2 + (i / 10) * TUBE, cy + (i % 5 ? 0.33 : 0.38)]], i % 5 ? 0.012 : 0.02, C.ink);
  } });
  const t = tuning.ship;
  const heat = dial(look, P, middle, { at: [-2.72, 0, top], r: 0.5, needles: [{ length: 0.6, width: 0.03, colour: '#ff9a3c', tip: '#ff9a3c', speed: 12 }, { speed: 8 }],
    print: dialFace(0.5, { label: 'HEAT', zones: [[t.heatWatch, t.heatBad, WATCH], [t.heatBad, 1, BAD]] }) });
  const hull = dial(look, P, middle, { at: [2.72, 0, top], r: 0.5, print: dialFace(0.5, { label: 'HULL', zones: [[0, 0.3, BAD], [0.3, 0.6, WATCH]] }) });

  // The fuel glass. Its level is the tank's, and nothing else.
  const tube = look.group({ on: middle, at: [0, TY, top] }), TH = 0.36;
  look.mesh(S.cut(holed(S.roundedRect(TUBE + 0.22, TH + 0.22, 0.2), S.roundedHole(TUBE, TH, 0.12)), 0.12, 0.035), P.brass, { on: tube });
  const back = look.paint('#ffffff', { print: printed(TUBE, TH, (pen, w, h) => {
    pen.fillStyle = C.glass; pen.fillRect(0, 0, w, h);
    pen.fillStyle = BAD; pen.fillRect(0, h * 0.8, w * 0.06, h * 0.2); // the last of it
    for (let i = 1; i < 20; i++) pen.line([[(i / 20) * w, 0], [(i / 20) * w, i % 2 ? h * 0.16 : h * 0.3]], 0.014, C.lit);
  }, { density: 240 }) });
  look.mesh(S.face(TUBE, TH, 0.1), back, { on: tube, at: [0, 0, 0.012], cast: false });
  const liquid = look.paint('#ffb545', { flat: 1 });
  const column = look.mesh(new THREE.PlaneGeometry(TUBE, TH * 0.56).translate(TUBE / 2, 0, 0), liquid, { on: tube, at: [-TUBE / 2, -TH * 0.1, 0.024], cast: false });
  const level = new Spring(ship.readings.fuel, { speed: 7, ratio: 0.8 });
  // Fuel coming in is seen coming in: bright beads run up the column to its head, quicker the more she is taking, and the head of it shines.
  const froth = look.paint('#fff1c4', { flat: 1, decal: true, print: printed(0.1, 0.1, (pen) => { pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, 0.1, 0.1); }, { density: 80 }) }), beads = Array.from({ length: 6 }, () => look.mesh(new THREE.PlaneGeometry(0.1, TH * 0.24), froth, { on: tube, at: [0, -TH * 0.1, 0.028], cast: false }));
  const brim = look.mesh(new THREE.PlaneGeometry(0.07, TH * 0.56), froth, { on: tube, at: [0, -TH * 0.1, 0.029], cast: false }), still = new THREE.Color('#ffb545'), pouring = new THREE.Color('#ffd06a');
  let run = 0;
  // One hard reflection along it, so it reads as glass.
  look.mesh(S.face(TUBE, TH), look.paint('#ffffff', { decal: true, flat: 1, print: printed(TUBE, TH, (pen, w, h) => {
    pen.fillStyle = 'rgba(255,246,220,.2)'; pen.fillRect(w * 0.03, h * 0.14, w * 0.94, h * 0.1);
    pen.fillStyle = 'rgba(8,4,2,.3)'; pen.fillRect(0, h * 0.84, w, h * 0.16);
  }, { density: 120 }) }), { on: tube, at: [0, 0, 0.034], cast: false }).renderOrder = 2;
  // The marker: what it takes to get home from here. A brass pointer on the track under the glass.
  const bug = look.group({ on: middle, at: [0, TY - TH / 2 - 0.22, top + 0.02] });
  look.mesh(S.cut(S.polygon([[-0.1, -0.12], [0.1, -0.12], [0.1, -0.02], [0, 0.1], [-0.1, -0.02]]), 0.05, 0.012), P.brass, { on: bug });
  const bugAt = new Spring(0, { speed: 6, ratio: 0.8 });

  // One lamp to each: dark, amber or red.
  const warn = [['heat', -1.9, 0.46], ['fuel', 0, 0.46], ['hull', 1.9, 0.46]].map(([name, x, y]) => ({ name, level: 0, paint: jewel(look, P, middle, { at: [x, y, top], size: 0.085, dark: '#5a3418' }) }));
  const warnLight = look.lamp(look.group({ on: middle, at: [0, 0.5, 0.9] }), '#ffffff', 3.2), warnTint = look.lamps.at(-1).tint;
  const dashLight = look.lamp(look.group({ on: desk, at: [0, 0.1, 1.3] }), C.amber, 5.4);

  // --- Left hand: the throttle, a T-handle in a slot ----------------------------------------------------------
  const TX = -4.4, RUN = 0.94;
  const quadrant = plate(look, desk, { w: 1.1, h: PH, at: [TX, 0, 0], colour: C.cream, seed: 11, worn: 0.15, density: 220, art: (pen, w, h) => {
    for (let i = 0; i <= 4; i++) for (const x of [0.2, w - 0.2]) pen.line([[x - 0.06, h / 2 + RUN / 2 - (i / 4) * RUN], [x + 0.06, h / 2 + RUN / 2 - (i / 4) * RUN]], 0.016, C.ink);
  } });
  look.mesh(S.cut(holed(S.roundedRect(0.3, RUN + 0.26, 0.1), S.roundedHole(0.12, RUN + 0.08, 0.05)), 0.06, 0.02), P.soot, { on: quadrant, at: [0, 0, top] });
  const throat = look.group({ on: quadrant, at: [0, 0.05, 0] }), handle = look.group({ on: throat, at: [0, -RUN / 2, top] }), head = look.group({ on: handle, at: [0, 0, 0.42] });
  const reach = new THREE.Mesh(new THREE.BoxGeometry(0.8, RUN + 0.36, 0.1)); // all of the slot can be pressed, and a little to either side
  reach.visible = false; reach.position.set(0, 0, top + 0.05);
  throat.add(reach);
  look.mesh(S.rod([0, 0, 0], [0, 0, 0.38], 0.045), P.steel, { on: handle });
  look.mesh(S.slab(0.62, 0.22, 0.2, 0.09, 0.05), P.soot, { on: handle, at: [0, 0, 0.32] });
  const throttle = hands.add(new Slide({ name: 'Throttle', body: handle, hit: throat, grip: handle, head, value: ship.controls.throttle, weight: 1.4,
    pose: (v) => { handle.position.y = -RUN / 2 + v * RUN; }, onMove: (v) => { ship.controls.throttle = v; } }));

  // --- Right hand: the drive. A switch to charge it, a glass that fills, three lamps, and the lever. -----------
  const DX = 4.25, drive = plate(look, desk, { w: 1.7, h: PH, at: [DX, 0, 0], colour: C.cream, seed: 9, worn: 0.15, density: 220 });
  look.mesh(S.cut(holed(S.roundedRect(0.3, 0.66, 0.08), S.roundedHole(0.17, 0.53, 0.04)), 0.07, 0.02), P.brass, { on: drive, at: [-0.52, 0.27, top] });
  look.mesh(S.face(0.17, 0.53), look.paint(C.glass), { on: drive, at: [-0.52, 0.27, top + 0.004], cast: false });
  const charged = look.paint('#ffb545', { flat: 1 });
  const fill = look.mesh(new THREE.PlaneGeometry(0.13, 0.49).translate(0, 0.245, 0), charged, { on: drive, at: [-0.52, 0.025, top + 0.012], cast: false });
  const charge = toggle(look, P, hands, drive, { at: [-0.52, -0.36, top], name: 'Charge the drive', start: ship.controls.charge ? 1 : 0, words: ['off', 'charging'], size: 0.7,
    onThrow: (on) => { ship.controls.charge = !!on; } });
  const locks = [-0.3, 0, 0.3].map((y) => ({ level: 0, paint: jewel(look, P, drive, { at: [-0.06, y, top], size: 0.07, dark: '#5a3418' }) }));
  const flash = [0, 0, 0, 0];

  const slot = look.group({ on: drive, at: [0.45, 0, top] });
  look.mesh(S.cut(holed(S.roundedRect(0.52, 1.2, 0.2), S.roundedHole(0.15, 0.86, 0.07)), 0.1, 0.03), P.brass, { on: slot });
  look.mesh(S.face(0.15, 0.86), look.paint(C.soot), { on: slot, at: [0, 0, -0.03], cast: false });
  const arm = look.group({ on: slot, at: [0, -0.3, 0] });
  look.mesh(S.rod([0, 0, -0.1], [0, 0, 0.46], 0.06), P.steel, { on: arm });
  const knobPaint = look.paint(C.red, { gloss: 1, glowColour: '#ffb07a' });
  const knob = look.mesh(new THREE.SphereGeometry(0.215, 28, 18), knobPaint, { on: arm, at: [0, 0, 0.56] });
  const grip = look.group({ on: arm, at: [0, 0, 0.56] });
  const goLight = look.lamp(knob, '#ff8a4a', 1.8);
  const checks = (s) => [!!flight.target, s.aligned, s.r.charge >= 1, !!flight.target && s.reach.some((x) => x.id === flight.target.id)];
  let sense = null;
  const refuse = (why) => {
    if (why in WHY) flash[WHY[why]] = 1.5;
    else if (why === 'busy' || why === 'home') flash.fill(0.5, 0, 3);
    return why;
  };
  const lever = hands.add(new Lever({ name: 'Drive lever', body: arm, grip, weight: 2.4, words: ['back', 'forward: jump'],
    pose: (p) => { arm.position.y = -0.3 + p * 0.62; arm.rotation.x = 0.12 - p * 0.5; },
    allow: (to) => (to === 0 ? flight.phase === 'cruise' : flight.phase === 'cruise' && !!sense && checks(sense).every(Boolean)),
    onRefuse: () => { if (flight.phase === 'cruise') refuse(flight.pullLever()); },
    onThrow: (to) => { if (to === 1 && flight.phase === 'cruise') { const why = flight.pullLever(); if (why) refuse(why); } } }));

  const parts = { lever, throttle, charge };
  const lampTo = (lamp, dt, want, colour) => {
    lamp.level += (want - lamp.level) * (1 - Math.exp(-dt / (want > lamp.level ? 0.07 : 0.3)));
    lamp.paint.uniforms.uGlow.value = Math.min(1, lamp.level) * 0.95;
    if (want > 0.02) lamp.paint.uniforms.uGlowColour.value.set(colour);
  };
  return {
    parts, desk,
    /** For whatever comes to pour fuel in, or to burst a lamp: the glass and its liquid, and every lamp on the dash. */
    readouts: { heat, hull, fuel: { tube, column, liquid, level }, warn, locks },
    /** The one long jump home, or why not: the same answer the lever gives. */
    home: () => refuse(flight.goHome()),
    /** What the instruments are showing, for tools and tests. */
    read: () => ({ skin: heat.needles[0].spring.value, core: heat.needles[1].spring.value, fuel: level.value, hull: hull.needles[0].spring.value,
      lamps: Object.fromEntries(warn.map((l) => [l.name, l.level])), locks: locks.map((l) => l.level), refused: flash.map((f) => f > 0),
      lit: heat.face.uniforms.uFlat.value, lever: lever.state, homeBug: bugAt.value }),
    update(dt, s) {
      sense = s;
      const { r, w } = s;
      let moving = false;

      heat.needles[0].update(dt, r.skin + s.tremble(1));
      heat.needles[1].update(dt, r.core + s.tremble(2) * 0.6);
      hull.needles[0].update(dt, r.hull + s.tremble(4) * 0.5);
      level.target = Math.min(1, Math.max(0, r.fuel));
      column.scale.x = Math.max(0.002, level.update(dt) + s.tremble(3) * 0.2);
      if (!level.settled) moving = true;
      const flow = r.scoop ? r.fuelFlow : 0, filled = column.scale.x * TUBE;
      run = (run + dt * (0.35 + 2.4 * flow) * (s.calm ? 0.2 : 1)) % 1;
      beads.forEach((bead, i) => { const u = (run + i / beads.length) % 1; bead.visible = flow > 0.01 && filled > 0.3; bead.position.x = -TUBE / 2 + u * (filled - 0.1); bead.position.y = -TH * 0.1 + (i % 3 - 1) * TH * 0.14; bead.scale.x = (0.5 + 1.5 * flow) * Math.sin(Math.PI * u); });
      brim.visible = flow > 0.01; brim.position.x = -TUBE / 2 + filled - 0.03; brim.scale.x = 0.6 + 2 * flow;
      liquid.uniforms.uColour.value.copy(still).lerp(pouring, Math.min(1, flow * 1.6));
      froth.uniforms.uFlat.value = 0.35 + 0.65 * s.power;
      if (flow > 0.01) moving = true;
      // Fuel to get home, from the two ranges the ship reports.
      if (r.rangeHomeLy > 0) bugAt.target = Math.min(1, (r.fuel * flight.system.ly) / r.rangeHomeLy);
      bug.position.x = (bugAt.update(dt) - 0.5) * TUBE;
      bug.visible = flight.system.ly > 0 || flight.phase !== 'cruise';
      for (const d of [heat, hull]) d.power(s.power);
      back.uniforms.uFlat.value = 0.25 + 0.7 * s.power;
      liquid.uniforms.uFlat.value = 0.35 + 0.65 * s.power;

      flash.forEach((f, i) => { flash[i] = Math.max(0, f - dt); });
      const flashing = (i) => flash[i] > 0 && Math.sin(flash[i] * 22) > -0.2;
      const worst = Math.max(...warn.map((l) => ['ok', 'watch', 'bad'].indexOf(w[l.name])));
      for (const l of warn) {
        const refused = l.name === 'fuel' && flashing(3);
        lampTo(l, dt, refused ? 1 : w[l.name] === 'bad' ? (0.45 + 0.55 * s.pulse) * s.power : w[l.name] === 'watch' ? 0.85 * s.power : 0, refused || w[l.name] === 'bad' ? RED : C.amber);
      }
      warnLight(worst === 2 ? 0.5 + 0.4 * s.pulse : worst === 1 ? 0.3 : 0);
      warnTint.set(worst === 2 ? '#ff4a30' : C.amber);
      dashLight(0.22 * s.power);

      // Lined up or not, from where the target is as the nose sees it.
      s.aligned = !!flight.target && flight.phase === 'cruise' && (flight.offTarget ?? 180) <= tuning.flight.alignedDegrees;
      const ready = checks(s);
      locks.forEach((lamp, i) => lampTo(lamp, dt, flashing(i) ? 1 : ready[i] ? 0.85 * s.power : 0, flashing(i) ? RED : C.amber));
      const go = ready.every(Boolean) && flight.phase === 'cruise';
      knobPaint.uniforms.uGlow.value += ((go ? 0.35 + 0.25 * s.pulse : 0) - knobPaint.uniforms.uGlow.value) * Math.min(1, dt * 8);
      goLight(go ? 0.5 : 0);

      fill.scale.y = Math.max(0.001, r.charge);
      charged.uniforms.uColour.value.set(r.charge >= 1 ? '#fff0c0' : '#ffb545');
      charged.uniforms.uFlat.value = 0.3 + 0.7 * s.power;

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
