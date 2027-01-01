// Forward is flying: a slim metal panel under the glass, laid out as a pilot's is. What the hands work is at the
// ends, what the eyes need is in the middle, and what is wrong lights up along the top.
//
//   Left     the throttle, and three switches: the crossing drive, cooling, the stabiliser, each with its lamp.
//   Middle   seven instruments. The ship's own state outside (HEAT, HULL; FUEL, POWER), flying inside:
//     SPEED    thick needle: how fast she is going. Thin: what the throttle asks. While she crosses to a planet the
//              card changes to seconds until she is there; the pale band is a good distance to keep it at.
//     the ball which way is down, and how her nose lies to it: pale is sky, brown is what is below. With nothing
//              near, it is dark and shows its flag. Three fine needles inside its rim say how fast she is turning, each the way she goes:
//              at the right the nose up and down, at the foot left and right, at the top a tilt. In the middle, she is not turning.
//     HEIGHT   over whatever is nearest, in its radii, on a scale that opens out low down. Thin needle: where she
//              will be in three seconds. The amber mark is where its gas begins and the red one where it kills.
//     HEAT     thick needle: inside her, which is what kills. Thin: her skin, which gets there first.
//     POWER    how much there is. Its card is named for what the spare of it goes to: ENGINE, COOL or FILM (src/cabin/left.js).
//     FUEL     the brass mark is what it takes to get home.
//   Above    the caution lights. Dark when there is nothing to say. Amber: watch it. Red, beating: now.
//   Right    the jump drive: a switch to charge it, a glass that fills, three lights that come on as she has
//            somewhere to go, points at it and is charged, and the lever. Pulled too soon, the one that is missing flashes red.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Lever } from '../controls/lever.js';
import { Slide } from '../controls/slide.js';
import { Needle } from '../controls/readouts.js';
import { FEEDS } from '../ship/ship.js';
import { tuning } from '../tuning.js';
import { C, LABEL, Legend, NUM, SWEEP, dial, dialFace, holed, jewel, metal, plate, toggle } from './kit.js';
import { DASH } from './shell.js';

const WATCH = '#d9952c', BAD = '#cf4a2c', RED = '#ff5238', GOOD = '#7fa68c';
const WHY = { target: 0, align: 1, charge: 2, fuel: 3 }; // which light answers each refusal: three by the lever, and the fuel's own
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** Where a height, in radii, stands on its dial: by ratios, from 0.03 to 30. */
const heightAt = (h) => clamp(Math.log(Math.max(h, 1e-3) / 0.03) / Math.log(1000), -0.02, 1);
/** Where seconds to go stand on the speed dial: sixty at rest, one at the end. */
const secondsAt = (s) => clamp(1 - Math.log(Math.max(s, 0.5)) / Math.log(60), 0, 1.03);
/** How far off a body can be and still be down, in its radii. */
const NEAR = 30;

export function buildForward(env) {
  const { look, P, stage, ship, flight } = env, { hands } = stage;
  const desk = look.group({ at: [0, DASH.y, DASH.z], turn: [DASH.tilt, 0, 0] }), top = 0.12;
  look.mesh(S.slab(DASH.w + 0.3, DASH.h + 0.5, 0.5, 0.1), P.panelDark, { on: desk, at: [0, -0.25, -0.5] });
  look.mesh(S.face(DASH.w, DASH.h), look.paint('#ffffff', { gloss: 0.12, print: printed(DASH.w, DASH.h, (pen, w, h) => metal(pen, w, h, 5, C.panelDark), { density: 90 }) }), { on: desk, at: [0, 0, 0.004], cast: false });
  const engraved = (pen, text, x, y, how) => pen.text(text, x, y, { ...LABEL, weight: 700, size: 0.11, fill: C.engraved, ...how });
  const PH = 1.38, t = tuning.ship, panel = (o) => plate(look, desk, { h: PH, colour: C.panel, worn: 0.12, screws: P.steel, density: 200, r: 0.08, ...o });

  // --- The middle: seven instruments in a row, and the caution lights over them ---------------------------------
  const PW = 6.0, DY = -0.14, BIG = 0.41, SMALL = 0.305, X = { heat: -2.58, hull: -1.83, speed: -0.96, ball: 0, height: 0.96, fuel: 1.83, power: 2.58 };
  const middle = panel({ w: PW, at: [0, 0, 0], seed: 14, screws: null, worn: 0, art: (pen, w, h) => {
    // A thin line round the three that are flown by.
    pen.beginPath(); pen.roundRect(w / 2 - 1.42, h / 2 - DY - 0.5, 2.84, 1.0, 0.1); pen.lineWidth = 0.012; pen.strokeStyle = C.engraved; pen.globalAlpha = 0.45; pen.stroke(); pen.globalAlpha = 1;
  } });
  const instrument = (x, r, label, how, needles) => dial(look, P, middle, { at: [x, DY, top], r, rim: 0.055, bezel: P.soot, needles, print: dialFace(r, { label, ...how }) });
  const heat = instrument(X.heat, SMALL, 'HEAT', { zones: [[t.heatWatch, t.heatBad, WATCH], [t.heatBad, 1, BAD]] }, [{ length: 0.62, width: 0.03, colour: '#ff9a3c', tip: '#ff9a3c', speed: 12 }, { speed: 8 }]);
  const hull = instrument(X.hull, SMALL, 'HULL', { zones: [[0, 0.3, BAD], [0.3, 0.6, WATCH]] });
  const fuel = instrument(X.fuel, SMALL, 'FUEL', { zones: [[0, 0.06, BAD]], ends: ['E', 'F'] }, [{ speed: 11 }]);
  // The power dial's card is named for what the spare power goes to, so that it can be told without looking left.
  const powerZones = [[0, 0.38, BAD], [0.38, 0.6, WATCH]], power = instrument(X.power, SMALL, 'ENGINE', { zones: powerZones });
  const feedCards = [null, 'COOL', 'FILM'].map((label) => label && look.mesh(S.discFace(SMALL + 0.004), look.paint('#ffffff', { print: dialFace(SMALL, { label, zones: powerZones }) }), { on: power.group, at: [0, 0, 0.056], cast: false }));

  // Speed, with a second card for crossing. Full scale is a fifth over the engine's best.
  const SPAN = 1.2, thin = { length: 0.7, width: 0.022, colour: '#ff9a3c', tip: '#ff9a3c', speed: 11 };
  const speed = instrument(X.speed, BIG, 'SPEED', { marks: 6 }, [thin, { speed: 9 }]);
  const figures = (list) => (pen, at) => { for (const [text, v] of list) { const [x, y] = at(v, 0.56); pen.text(text, x, y + 0.01, { ...NUM, size: 0.105, fill: C.lit }); } };
  const crossFace = look.paint('#ffffff', { print: dialFace(BIG, { label: 'SECONDS', marks: 0, zones: [[secondsAt(9), secondsAt(4), GOOD], [secondsAt(2.5), 1, BAD]], draw: figures([['20', secondsAt(20)], ['8', secondsAt(8)], ['3', secondsAt(3)]]) }) });
  const crossCard = look.mesh(S.discFace(BIG + 0.004), crossFace, { on: speed.group, at: [0, 0, 0.056], cast: false });
  crossCard.visible = false;

  // Height, by ratios.
  const height = instrument(X.height, BIG, 'HEIGHT', { marks: 0, draw: (pen, at) => {
    for (const d of [0.03, 0.1, 0.3, 1, 3, 10, 30]) { const v = heightAt(d); pen.line([at(v, 0.9), at(v, 0.74)], 0.02, C.lit); }
    figures([['.1', heightAt(0.1)], ['1', heightAt(1)], ['10', heightAt(10)]])(pen, at);
  } }, [{ ...thin }, { speed: 9 }]);
  /** A small mark on a dial's rim that can be set anywhere round it. */
  const bug = (on, r, paint, speed_ = 6) => {
    const arm = look.group({ on: on.group, at: [0, 0, 0.075] });
    look.mesh(S.cut(S.polygon([[-0.045, r * 0.99], [0.045, r * 0.99], [0, r * 0.76]]), 0.018, 0), paint, { on: arm, cast: false });
    return Object.assign(new Needle({ body: arm, from: SWEEP, to: -SWEEP, speed: speed_ }), { arm });
  };
  // Under FUEL, a small light for fuel coming in: brighter and quicker the more she is taking. Dark while the scoop is shut.
  const scoop = { level: 0, paint: jewel(look, P, middle, { at: [X.fuel, DY - SMALL - 0.17, top], size: 0.05, dark: '#3a2a1c', bezel: P.soot }) };
  let pour = 0;
  const gasBug = bug(height, BIG, look.paint(C.amber, { flat: 0.8 })), fullBug = bug(height, BIG, look.paint('#ffdc74', { flat: 0.9 })), killBug = bug(height, BIG, look.paint(RED, { flat: 0.8 })), homeBug = bug(fuel, SMALL, P.brass);

  // The ball: a true globe in a ring, turning as she turns, its pole kept to the sky.
  const ballAt = look.group({ on: middle, at: [X.ball, DY, top] });
  look.mesh(S.turned([[BIG + 0.055, 0], [BIG + 0.055, 0.1], [BIG + 0.02, 0.18], [BIG - 0.07, 0.19], [BIG - 0.08, 0.05]], 56), P.soot, { on: ballAt });
  const ballPaint = look.paint('#ffffff', { gloss: 0.3, print: printed(4, 2, (pen, w, h) => {
    pen.fillStyle = '#9db8bd'; pen.fillRect(0, 0, w, h / 2); pen.fillStyle = '#6d4022'; pen.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < 12; i++) pen.line([[(i / 12) * w, 0.36], [(i / 12) * w, h - 0.36]], 0.014, i % 3 ? 'rgba(30,20,16,.35)' : 'rgba(30,20,16,.6)');
    for (const d of [30, 60]) for (const s of [-1, 1]) for (let i = 0; i < 12; i++) pen.line([[((i + 0.3) / 12) * w, h / 2 + (s * d / 180) * h], [((i + 0.7) / 12) * w, h / 2 + (s * d / 180) * h]], 0.022, s < 0 ? '#2b3a40' : C.bone);
    pen.line([[0, h / 2], [w, h / 2]], 0.045, C.bone);
  }, { density: 150 }) });
  const ball = look.mesh(new THREE.SphereGeometry(BIG - 0.02, 40, 24), ballPaint, { on: ballAt, at: [0, 0, -0.1], cast: false });
  const mark = look.paint(C.amber, { flat: 0.85 });
  for (const s of [-1, 1]) look.mesh(S.slab(0.15, 0.03, 0.02, 0.01), mark, { on: ballAt, at: [s * 0.17, 0, 0.3], cast: false });
  look.mesh(S.slab(0.04, 0.04, 0.02, 0.015), mark, { on: ballAt, at: [0, 0, 0.3], cast: false });
  // The rate needles, as on Apollo's ball. Full over is as fast as she can turn herself.
  const RATE = 0.62, decal = (w, h, draw) => look.paint('#ffffff', { flat: 0.9, decal: true, print: printed(w, h, draw, { density: 420 }) });
  // Printed, and not cut out of metal: at this size the ink round a solid part would be all there was of it.
  const taper = (pen, y, from, to, thick) => { pen.beginPath(); pen.moveTo(from, y - thick); pen.lineTo(to, y); pen.lineTo(from, y + thick); pen.closePath(); pen.fill(); };
  const fine = decal(0.24, 0.1, (pen, w, h) => { pen.fillStyle = C.soot; taper(pen, h / 2, w - 0.005, 0, 0.042); pen.fillStyle = '#ff9a3c'; taper(pen, h / 2, w - 0.018, 0.05, 0.024); });
  const tick = decal(0.08, 0.04, (pen, w, h) => { pen.fillStyle = C.soot; pen.fillRect(0, 0, w, h); pen.fillStyle = C.bone; pen.fillRect(0.01, 0.012, w - 0.02, h - 0.024); });
  const rates = [[0, 'pitchRate', 1], [-Math.PI / 2, 'yawRate', 1], [Math.PI / 2, 'rollRate', -1]].map(([middle, key, way], i) => {
    const arm = look.group({ on: ballAt, at: [0, 0, 0.2] });
    look.mesh(new THREE.PlaneGeometry(0.24, 0.1), fine, { on: arm, at: [BIG - 0.13, 0, 0.012], cast: false });
    const zero = look.group({ on: ballAt, at: [0, 0, 0.196], turn: [0, 0, middle] });
    look.mesh(new THREE.PlaneGeometry(0.08, 0.04), tick, { on: zero, at: [BIG - 0.04, 0, 0], cast: false });
    return Object.assign(new Needle({ body: arm, from: middle - way * RATE, to: middle + way * RATE, value: 0.5, speed: 16 }), { arm, zero, of: (turning) => 0.5 + turning[i] / tuning.flight[key] / 2,
      /** Where it truly stands, as a share of full over: up for the one at the right, right for the others. */
      stands: () => (i ? Math.cos(arm.rotation.z) : Math.sin(arm.rotation.z)) / Math.sin(RATE) });
  });
  const flag = look.mesh(S.slab(0.3, 0.12, 0.015, 0.02), P.red, { on: ballAt, at: [0, -0.17, 0.29], cast: false });
  const lies = new THREE.Quaternion(), up = new THREE.Vector3(), POLE = new THREE.Vector3(0, 1, 0);

  // The caution lights.
  const LIGHTS = ['heat', 'hull', 'low', 'ice', 'flare', 'rec', 'fuel', 'power'], lights = {};
  LIGHTS.forEach((name, i) => { const l = new Legend(look, P, middle, { at: [(i - 3.5) * 0.738, 0.53, top - 0.02], w: 0.62, h: 0.18, text: name.toUpperCase(), size: 0.125, dark: '#3a322a' }); lights[name] = { name, level: 0, paint: l.paint }; });
  const warn = [lights.heat, lights.fuel, lights.hull, lights.power];
  const warnLight = look.lamp(look.group({ on: middle, at: [0, 0.5, 0.9] }), '#ffffff', 3.2), warnTint = look.lamps.at(-1).tint;
  const dashLight = look.lamp(look.group({ on: desk, at: [0, 0.1, 1.3] }), C.amber, 5.4);

  // --- Left hand: the throttle, and three switches ----------------------------------------------------------------
  const TX = -4.13, SX = -0.68, RUN = 0.94, SWITCHES = [['crossing', 'CROSS', 0.4], ['cooling', 'COOL', -0.03], ['stabiliser', 'STEADY', -0.46]], KX = -0.13;
  const quadrant = panel({ w: 2.16, at: [TX, 0, 0], seed: 11, art: (pen, w, h) => {
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) pen.line([[w / 2 + SX + s * 0.16, h / 2 + RUN / 2 - (i / 8) * RUN], [w / 2 + SX + s * (i % 2 ? 0.21 : 0.27), h / 2 + RUN / 2 - (i / 8) * RUN]], i % 4 ? 0.012 : 0.022, C.engraved);
    for (const [, text, y] of SWITCHES) engraved(pen, text, w / 2 + KX + 0.44, h / 2 - y, { align: 'left' });
  } });
  look.mesh(S.cut(holed(S.roundedRect(0.26, RUN + 0.24, 0.08), S.roundedHole(0.12, RUN + 0.08, 0.05)), 0.06, 0.02), P.soot, { on: quadrant, at: [SX, 0, top] });
  const throat = look.group({ on: quadrant, at: [SX, 0.05, 0] }), handle = look.group({ on: throat, at: [0, -RUN / 2, top] }), head = look.group({ on: handle, at: [0, 0, 0.42] });
  const reach = new THREE.Mesh(new THREE.BoxGeometry(0.72, RUN + 0.36, 0.1)); // all of the slot can be pressed, and a little to either side
  reach.visible = false; reach.position.set(0, 0, top + 0.05);
  throat.add(reach);
  look.mesh(S.rod([0, 0, 0], [0, 0, 0.38], 0.045), P.steel, { on: handle });
  look.mesh(S.slab(0.56, 0.2, 0.2, 0.08, 0.05), P.soot, { on: handle, at: [0, 0, 0.32] });
  look.mesh(S.slab(0.4, 0.035, 0.01, 0.01), look.paint(C.amber, { flat: 0.7 }), { on: handle, at: [0, 0, 0.525], cast: false }); // a painted line, to see it by
  const throttle = hands.add(new Slide({ name: 'Throttle', body: handle, hit: throat, grip: handle, head, value: ship.controls.throttle, weight: 1.4,
    pose: (v) => { handle.position.y = -RUN / 2 + v * RUN; }, onMove: (v) => { ship.controls.throttle = v; } }));
  let refused = 0, handy = 0;
  /** Works the crossing drive. The switch only shows what the drive is doing. */
  const cross = (on) => { const why = flight.cross(on); if (why) refused = 1.2; return why; };
  const throws = { crossing: ['Crossing drive', (on) => { cross(on); }, () => flight.crossing === 'on'], cooling: ['Cooling', (on) => { ship.controls.cooling = on; }, () => ship.controls.cooling], stabiliser: ['Stabiliser', (on) => { ship.controls.stabiliser = on; }, () => ship.controls.stabiliser] };
  const switches = SWITCHES.map(([id, , y]) => {
    const [name, onThrow, on] = throws[id];
    return { id, on, lamp: { level: 0, paint: jewel(look, P, quadrant, { at: [KX + 0.27, y, top], size: 0.055, dark: '#3a2a1c', bezel: P.soot }) },
      control: toggle(look, P, hands, quadrant, { at: [KX, y, top], name, start: on() ? 1 : 0, words: ['off', 'on'], size: 0.56, onThrow: (v) => onThrow(!!v) }) };
  });
  const [crossing, cooling, stabiliser] = switches.map((s) => s.control);

  // --- Right hand: the jump drive -----------------------------------------------------------------------------------
  const DX = 4.13, GX = -0.86, LX = -0.32, drive = panel({ w: 2.16, at: [DX, 0, 0], seed: 9, art: (pen, w, h) => { engraved(pen, 'CHARGE', w / 2 + LX + 0.05, h / 2 + 0.44, { align: 'left', size: 0.095, spacing: 0.04 }); } });
  const GH = 0.96;
  look.mesh(S.cut(holed(S.roundedRect(0.28, GH + 0.14, 0.07), S.roundedHole(0.15, GH, 0.03)), 0.07, 0.02), P.soot, { on: drive, at: [GX, 0, top] });
  look.mesh(S.face(0.15, GH), look.paint('#ffffff', { print: printed(0.15, GH, (pen, w, h) => { pen.fillStyle = C.glass; pen.fillRect(0, 0, w, h); for (let i = 1; i < 10; i++) pen.line([[0, (i / 10) * h], [w * (i % 5 ? 0.25 : 0.45), (i / 10) * h]], 0.01, C.lit); }, { density: 200 }) }), { on: drive, at: [GX, 0, top + 0.004], cast: false });
  const charged = look.paint('#ffb545', { flat: 1 });
  const fill = look.mesh(new THREE.PlaneGeometry(0.07, GH - 0.04).translate(0.02, (GH - 0.04) / 2, 0), charged, { on: drive, at: [GX, -(GH - 0.04) / 2, top + 0.012], cast: false });
  const charge = toggle(look, P, hands, drive, { at: [LX - 0.16, -0.44, top], name: 'Charge the drive', start: ship.controls.charge ? 1 : 0, words: ['off', 'charging'], size: 0.56,
    onThrow: (on) => { ship.controls.charge = !!on; } });
  const locks = [['COURSE', 0.46], ['ALIGN', 0.2], ['READY', -0.06]].map(([text, y]) => ({ level: 0, paint: new Legend(look, P, drive, { at: [LX, y, top - 0.02], w: 0.62, h: 0.16, text, size: 0.115, dark: '#3a322a' }).paint }));
  const flash = [0, 0, 0, 0];

  const slot = look.group({ on: drive, at: [0.62, 0, top] });
  look.mesh(S.cut(holed(S.roundedRect(0.5, 1.18, 0.1), S.roundedHole(0.15, 0.86, 0.07)), 0.1, 0.03), look.paint('#ffffff', { print: printed(0.5, 1.18, (pen, w, h) => { // striped, as whatever should not be knocked is
    pen.fillStyle = '#d8a62c'; pen.fillRect(0, 0, w, h);
    for (let i = -4; i < 14; i++) { pen.beginPath(); pen.moveTo(0, i * 0.2); pen.lineTo(w, i * 0.2 - 0.3); pen.lineTo(w, i * 0.2 - 0.2); pen.lineTo(0, i * 0.2 + 0.1); pen.fillStyle = C.soot; pen.fill(); }
  }, { density: 160 }) }), { on: slot });
  look.mesh(S.face(0.15, 0.86), look.paint(C.soot), { on: slot, at: [0, 0, -0.03], cast: false });
  const arm = look.group({ on: slot, at: [0, -0.3, 0] });
  look.mesh(S.rod([0, 0, -0.1], [0, 0, 0.46], 0.06), P.steel, { on: arm });
  const knobPaint = look.paint(C.red, { gloss: 1, glowColour: '#ffb07a' });
  const knob = look.mesh(new THREE.SphereGeometry(0.2, 28, 18), knobPaint, { on: arm, at: [0, 0, 0.56] });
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

  const parts = { lever, throttle, charge, crossing, cooling, stabiliser };
  const lampTo = (lamp, dt, want, colour) => {
    lamp.level += (want - lamp.level) * (1 - Math.exp(-dt / (want > lamp.level ? 0.07 : 0.3)));
    lamp.paint.uniforms.uGlow.value = Math.min(1, lamp.level) * 0.95;
    if (want > 0.02) lamp.paint.uniforms.uGlowColour.value.set(colour);
  };
  const shown = { seconds: null, height: null, down: false }, dials = [heat, hull, fuel, power, speed, height];
  return {
    parts, desk,
    /** The instruments themselves, for whatever comes to burst a lamp or crack a glass. */
    readouts: { heat, hull, fuel, power, speed, height, ball: { globe: ball, flag, rates }, warn, lights, locks, scoop },
    /** The one long jump home, or why not: the same answer the lever gives. */
    home: () => refuse(flight.goHome()),
    /** What the instruments are showing, for tools and tests. */
    read: () => ({ skin: heat.needles[0].spring.value, core: heat.needles[1].spring.value, fuel: fuel.needles[0].spring.value, hull: hull.needles[0].spring.value, bus: power.needles[0].spring.value,
      speed: speed.needles[1].spring.value, asked: speed.needles[0].spring.value, seconds: shown.seconds, height: height.needles[1].spring.value, soon: height.needles[0].spring.value, over: shown.height, down: shown.down, rates: rates.map((n) => n.stands()), sky: up.set(0, 1, 0).applyQuaternion(ball.quaternion).toArray(),
      lamps: Object.fromEntries(Object.values(lights).map((l) => [l.name, l.level])), scoop: scoop.level, locks: locks.map((l) => l.level), refused: flash.map((f) => f > 0), crossing: { state: crossing.state, lamp: switches[0].lamp.level, refused: refused > 0 },
      lit: heat.face.uniforms.uFlat.value, lever: lever.state, homeBug: homeBug.spring.value }),
    update(dt, s) {
      sense = s;
      const { r, w } = s, below = flight.under, cruising = flight.phase === 'cruise';
      let moving = false;

      heat.needles[0].update(dt, r.skin + s.tremble(1));
      heat.needles[1].update(dt, r.core + s.tremble(2) * 0.6);
      hull.needles[0].update(dt, r.hull + s.tremble(4) * 0.5);
      // The needle is the tank and nothing else; while fuel pours in it shivers, as a float does.
      const flow = r.scoop ? r.fuelFlow : 0;
      pour += dt * (3 + 22 * flow);
      fuel.needles[0].update(dt, r.fuel + s.tremble(3) * 0.3 + (s.calm ? 0 : Math.sin(pour * 2.3) * 0.012 * Math.min(1, flow * 6)));
      lampTo(scoop, dt, flow > 0.01 ? (0.45 + 0.4 * Math.min(1, flow * 2) + (s.calm ? 0 : 0.15 * Math.sin(pour))) * s.power : 0, C.lit);
      if (flow > 0.01) moving = true;
      power.needles[0].update(dt, r.bus + s.tremble(5) * 0.5);
      // Fuel to get home, from the two ranges the ship reports.
      homeBug.update(dt, r.rangeHomeLy > 0 ? Math.min(1, (r.fuel * flight.system.ly) / r.rangeHomeLy) : 0);
      homeBug.arm.visible = flight.system.ly > 0 || !cruising;

      // How fast, against how fast she was asked to go; or, crossing, how long.
      const { heeded } = flight, crossingTo = cruising && flight.crossing && heeded ? flight.toWorld(heeded).seconds : null;
      if (crossCard.visible !== (crossingTo !== null)) { crossCard.visible = crossingTo !== null; moving = true; }
      shown.seconds = crossingTo;
      const pace = flight.phase === 'jumping' ? 1 : flight.view.pace / tuning.flight.topSpeed / SPAN;
      speed.needles[1].update(dt, crossingTo !== null ? secondsAt(crossingTo) : pace + s.tremble(6) * 0.4);
      speed.needles[0].update(dt, crossingTo !== null ? ship.controls.throttle : ship.throttle / SPAN);

      // What is below, and how far.
      const down = cruising && !flight.crossing && below && below.height < NEAR ? below : null;
      shown.down = !!down; shown.height = down?.height ?? null;
      height.needles[1].update(dt, down ? heightAt(down.height) + s.tremble(7) * 0.3 : 1);
      height.needles[0].update(dt, down ? heightAt(down.height - down.closing * 3) : 1);
      gasBug.arm.visible = down?.top > 0; killBug.arm.visible = !!down;
      if (down) { gasBug.update(dt, heightAt(down.top)); fullBug.update(dt, heightAt(down.full)); killBug.update(dt, heightAt(down.kill)); }
      if (down) {
        // The pole of the globe is up. Nose up, more sky comes round to the front, as it does in the window.
        const [x, y, z, q] = s.nose; up.set(...down.up).applyQuaternion(lies.set(-x, -y, -z, q));
        lies.setFromUnitVectors(POLE, up.set(up.x, up.y, -up.z).normalize());
        ball.quaternion.slerp(lies, 1 - Math.exp(-dt / 0.09));
        if (ball.quaternion.angleTo(lies) > 0.002) moving = true;
      }
      for (const n of rates) { n.update(dt, n.of(flight.turning)); n.arm.visible = n.zero.visible = tuning.cabin.turnFelt > 0; }
      fine.uniforms.uFlat.value = tick.uniforms.uFlat.value = 0.2 + 0.7 * s.power;
      flag.visible = !down;
      ballPaint.uniforms.uFlat.value += ((down ? 0.25 + 0.45 * s.power : 0) - ballPaint.uniforms.uFlat.value) * Math.min(1, dt * 5);
      ballPaint.uniforms.uColour.value.setScalar(down ? 1 : 0.45);
      for (const d of dials) d.power(s.power);
      feedCards.forEach((card, i) => { if (card) { card.visible = ship.controls.feed === FEEDS[i]; card.material.uniforms.uFlat.value = 0.25 + 0.7 * s.power; } });
      crossFace.uniforms.uFlat.value = 0.25 + 0.7 * s.power;

      flash.forEach((f, i) => { flash[i] = Math.max(0, f - dt); });
      const flashing = (i) => flash[i] > 0 && Math.sin(flash[i] * 22) > -0.2, beat = (0.45 + 0.55 * s.pulse) * s.power, steady = 0.85 * s.power;
      const worst = Math.max(...warn.map((l) => ['ok', 'watch', 'bad'].indexOf(w[l.name])));
      for (const l of warn) {
        const no = l.name === 'fuel' && flashing(3);
        lampTo(l, dt, no ? 1 : w[l.name] === 'bad' ? beat : w[l.name] === 'watch' ? steady : 0, no || w[l.name] === 'bad' ? RED : C.amber);
      }
      // What is outside: too deep, ice in the way, a flare coming, and the recorders at work.
      const depth = cruising ? flight.pass?.depth ?? flight.skim.depth : 0, ice = cruising ? flight.iceAhead : null, flare = cruising ? flight.flare : 0;
      const say = (l, bad, watch) => lampTo(l, dt, bad ? beat : watch ? steady : 0, bad ? RED : C.amber);
      const ground = down?.kill === 0 && down.closing > 0 ? down.height / down.closing : Infinity; // no air to be deep in: seconds to the ground
      // LOW as well for a ship left to herself, slow and with the engine shut, that a world has begun to pull down: a quarter of a minute before it matters.
      const [deep, deeper] = flight.beside ? [0.55, 0.8] : [0.78, 0.95]; // at a star the best of the fuel is just above the end of her: see edges.js
      say(lights.low, depth > deeper || ground < 2, depth > deep || ground < 4 || (cruising && flight.sinking < 14)); say(lights.ice, ice?.seconds < 2.5, ice?.seconds < 6); say(lights.flare, flare > 0.3, flare > 0);
      lampTo(lights.rec, dt, flight.pass?.taking > 0.03 ? (0.4 + 0.6 * flight.pass.taking) * s.power : 0, C.lit);
      warnLight(worst === 2 ? 0.5 + 0.4 * s.pulse : worst === 1 ? 0.3 : 0);
      warnTint.set(worst === 2 ? '#ff4a30' : C.amber);
      handy += ((stage.freed ? 1 : 0) - handy) * Math.min(1, dt * 7); // the desk lamp comes up a little for a hand that is looking for a switch
      dashLight((0.3 + 0.32 * handy) * s.power);

      // Lined up or not, from where the target is as the nose sees it.
      s.aligned = !!flight.target && cruising && (flight.offTarget ?? 180) <= tuning.flight.alignedDegrees;
      const ready = checks(s);
      locks.forEach((lamp, i) => lampTo(lamp, dt, flashing(i) ? 1 : ready[i] ? steady : 0, flashing(i) ? RED : C.amber));
      const go = ready.every(Boolean) && cruising;
      knobPaint.uniforms.uGlow.value += ((go ? 0.35 + 0.25 * s.pulse : 0) - knobPaint.uniforms.uGlow.value) * Math.min(1, dt * 8);
      goLight(go ? 0.5 : 0);

      fill.scale.y = Math.max(0.001, r.charge);
      charged.uniforms.uColour.value.set(r.charge >= 1 ? '#fff0c0' : '#ffb545');
      charged.uniforms.uFlat.value = 0.3 + 0.7 * s.power;

      // The controls follow the ship as well as lead it: a jump lets go of the charge switch, and
      // a ship flown by something else moves its own handles.
      throttle.follow(ship.controls.throttle);
      const follow = (control, on) => { if (!control.held && control.state !== (on ? 1 : 0)) { control.state = on ? 1 : 0; control.spring.target = control.state; moving = true; } };
      follow(charge, ship.controls.charge);
      refused = Math.max(0, refused - dt);
      const no = refused > 0 && Math.sin(refused * 22) > -0.2;
      switches.forEach((sw, i) => { follow(sw.control, sw.on()); const mine = i === 0 && refused > 0; lampTo(sw.lamp, dt, mine ? (no ? 1 : 0) : sw.on() || (i === 0 && flight.crossing) ? 0.9 * s.power : 0, mine ? RED : C.amber); });
      follow(lever, flight.phase === 'jumping'); // forward only while she is actually going
      return moving;
    },
  };
}
