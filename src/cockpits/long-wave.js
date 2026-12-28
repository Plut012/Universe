// Long Wave: a 1960s hi-fi that happens to fly. Tune a star by its distance, then go there.
import * as THREE from 'three';
import { Look } from '../look/look.js';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Sky } from '../sky/sky.js';
import { attitudeFor, decimalYear, sunMagnitudeFrom, yearLightLeft } from '../sky/coords.js';
import { tint } from '../sky/catalogue.js';
import { Knob, detents } from '../controls/knob.js';
import { Lever, Switch } from '../controls/lever.js';
import { Key, KeyBank, Page } from '../controls/key.js';
import { Lamp } from '../controls/readouts.js';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { BANDS, alongBand, distanceAt, sunInWords } from './stations.js';

const C = { cream: '#f1e0b9', biscuit: '#dcc492', walnut: '#92502a', umber: '#5e301c', brass: '#dda63f', rust: '#bd4a2a',
  soot: '#2b1a18', amber: '#ffb545', leaf: '#8fd07a', bone: '#fff4d8' };
const DIAL = { w: 7.3, h: 1.62, left: 0.32, right: 0.32 };
const CAPTURE = 0.0065; // how near a station counts, as a fraction of the dial
const DISC_DEGREES = 6.2; // how large a star looks from where the ship parks

export function longWave(stage) {
  const look = new Look({ ink: '#20101a', key: '#fff2d2', shade: '#6d5f92', from: [-0.5, 0.95, 0.62], lamps: 3 });
  const sky = new Sky(stage.stars, { deep: '#0a1038', ground: '#1c2c74', band: '#3b4ba0', bandLight: '#8b90d2', mark: 'ring', rays: 28 });
  const { hands, sound } = stage;
  const paint = {
    cream: look.paint(C.cream, { gloss: 0.5 }), biscuit: look.paint(C.biscuit), brass: look.paint(C.brass, { gloss: 1 }),
    umber: look.paint(C.umber), rust: look.paint(C.rust), soot: look.paint(C.soot, { gloss: 0.3 }),
    walnut: look.paint('#ffffff', { print: walnut(14, 3.2, 3) }),
  };
  const now = decimalYear();
  const bands = BANDS.map((b) => ({ ...b, stations: Object.entries(b.stations).map(([name, words]) => {
    const star = stage.stars.get(name);
    return { star, words, at: alongBand(b, star.ly) };
  }) }));

  // --- State ------------------------------------------------------------------------------------
  let band = 2;
  let tuned = bands[2].stations.find((s) => s.star.name === 'Rigel'); // the last station held
  let signal = 0, nearest = tuned, offset = 0;
  const trip = { station: null, along: 0, going: 0 }; // going: 1 out, -1 home, 0 parked
  const positionOf = (star) => star.direction.clone().multiplyScalar(star.ly);

  // --- The cabin --------------------------------------------------------------------------------
  cabin(look, paint);
  const panel = look.group({ at: [0, -2.4, -9.35], turn: [-0.36, 0, 0] });
  const front = 0.34; // where the fascia's surface is
  look.mesh(S.slab(14, 3.2, 0.6, 0.12, 0.08), paint.walnut, { on: panel, at: [0, 0, -0.6] });
  look.mesh(S.face(13.7, 2.9), paint.walnut, { on: panel, at: [0, 0, 0.005] });
  look.mesh(S.slab(9.9, 2.76, front, 0.42, 0.07), paint.cream, { on: panel, at: [0.24, 0.02, 0] });
  look.mesh(S.cut(withHole(S.roundedRect(10.02, 2.88, 0.48), S.roundedHole(9.7, 2.56, 0.34)), 0.24, 0.05), paint.brass, { on: panel, at: [0.24, 0.02, 0] });
  // The cabinet's top, where the lamp and mug stand.
  look.mesh(new THREE.BoxGeometry(14.6, 0.16, 2.6), paint.umber, { at: [0, -0.96, -11.0] });
  look.mesh(new THREE.CylinderGeometry(0.1, 0.1, 14.6, 12).rotateZ(Math.PI / 2), paint.brass, { at: [0, -0.9, -9.78] });

  // --- The dial ---------------------------------------------------------------------------------
  const dialAt = [-0.95, 0.42];
  look.mesh(S.cut(withHole(S.roundedRect(DIAL.w + 0.34, DIAL.h + 0.34, 0.24), S.roundedHole(DIAL.w, DIAL.h, 0.12)), 0.2, 0.06), paint.brass, { on: panel, at: [...dialAt, front] });
  const dialPrint = printed(DIAL.w, DIAL.h, (pen, w, h) => drawDial(pen, w, h, bands[band], now), { density: 280 });
  const dial = look.mesh(S.face(DIAL.w, DIAL.h, 0.12), look.paint('#ffffff', { print: dialPrint, flat: 0.75 }), { on: panel, at: [...dialAt, front + 0.012], cast: false });
  const pointer = look.group({ on: panel, at: [0, dialAt[1], front + 0.09] });
  look.mesh(new THREE.BoxGeometry(0.036, DIAL.h * 0.94, 0.03), look.paint('#ff5a2c', { flat: 0.8 }), { on: pointer });
  const pointerGlow = look.mesh(S.face(0.9, DIAL.h * 0.97), dialGlow(), { on: pointer, at: [0, 0, -0.03], cast: false });

  // --- Magic eye --------------------------------------------------------------------------------
  const eyeAt = [-5.55, 0.5];
  look.mesh(S.ring(0.6, 0.44, 0.3, 0.08), paint.brass, { on: panel, at: [...eyeAt, 0] });
  const eyePaint = magicEye(look);
  look.mesh(S.discFace(0.46), eyePaint, { on: panel, at: [...eyeAt, 0.12], cast: false });
  const eyeLight = look.lamp(panel.children.at(-1), C.leaf, 1.5);
  const eye = new Spring(0.2, { speed: 11, ratio: 0.45 });

  // --- Flywheel ---------------------------------------------------------------------------------
  const wheelAt = [4.2, 0.2];
  look.mesh(S.turned([[0, 0], [1.12, 0], [1.12, 0.05], [1.02, 0.1], [0, 0.1]]), paint.umber, { on: panel, at: [...wheelAt, front] });
  const wheel = look.group({ on: panel, at: [...wheelAt, front + 0.1] });
  look.mesh(S.gripped(0.96, 0.4, 44, 0.05, 0.05), look.paint(C.brass, { gloss: 1 }), { on: wheel });
  look.mesh(S.turned([[0.84, 0.4], [0.84, 0.46], [0.76, 0.52], [0.7, 0.48], [0, 0.46]]), look.paint(C.cream, { gloss: 0.6 }), { on: wheel });
  look.mesh(S.turned([[0.17, 0.46], [0.17, 0.5], [0.13, 0.53], [0.08, 0.5], [0, 0.48]]), look.paint(C.biscuit), { on: wheel, at: [0, 0.5, 0] });
  look.mesh(S.turned([[0.24, 0.46], [0.22, 0.58], [0, 0.6]]), look.paint(C.brass, { gloss: 1 }), { on: wheel });
  const turns = () => tuning.longWave.turnsPerBand * Math.PI * 2;
  const stationAngles = () => bands[band].stations.map((s) => s.at * turns());
  const flywheel = hands.add(new Knob({
    name: 'Tuning wheel', body: wheel, step: 0.3, tick: Math.PI / 22,
    rotor: { angle: tuned.at * turns(), min: 0, max: turns(), pull: detents(stationAngles, 0.34, () => tuning.detentStrength * 1.1) },
    onTick: (speed) => sound.hit({ pitch: 1400, decay: 0.012, loud: 0.02 + speed * 0.02, noise: 0.7, cut: 2600 }),
    onBump: (hard) => sound.hit({ pitch: 80, decay: 0.16, loud: Math.min(0.5, hard * 0.12), noise: 0.2, cut: 300 }),
    describe: () => `${distanceAt(bands[band], along()).toFixed(band ? 0 : 1)} light-years${signal > 0.6 ? `, ${nearest.star.name}` : ', static'}`,
  }));
  const along = () => flywheel.angle / turns();

  // --- Band keys --------------------------------------------------------------------------------
  const keys = ['4 – 28', '30 – 150', '200 – 2000'].map((range, i) => {
    const at = [-3.75 + i * 1.62, -0.93, front - 0.02];
    look.mesh(S.slab(1.52, 0.56, 0.08, 0.08), paint.umber, { on: panel, at });
    const g = look.group({ on: panel, at: [at[0], at[1], at[2] + 0.06] });
    const print = printed(1.4, 0.44, (pen, w, h) => {
      pen.fillStyle = C.bone; pen.fillRect(0, 0, w, h);
      pen.text(['NEAR', 'MIDDLE', 'FAR'][i], w / 2, h * 0.32, { size: 0.19, weight: 700, spacing: 0.1, fill: C.soot });
      pen.text(range, w / 2, h * 0.72, { size: 0.17, weight: 500, spacing: 0.02, fill: '#8a3a20' });
    });
    look.mesh(S.slab(1.4, 0.44, 0.34, 0.06), look.paint(C.bone, { gloss: 0.4 }), { on: g });
    const cap = look.mesh(S.face(1.4, 0.44, 0.06), look.paint('#ffffff', { print, glowColour: '#ffe0a0' }), { on: g, at: [0, 0, 0.346], cast: false });
    return hands.add(new Key({
      name: `${['Near', 'Middle', 'Far'][i]} band, ${range} light-years`, body: g, stay: 0.8,
      pose: (p) => { g.position.z = at[2] + 0.06 - p * 0.22; },
      face: cap.material,
    }));
  });
  const bank = new KeyBank(keys, band, (i) => {
    band = i;
    sound.hit({ pitch: 170, fall: 0.6, decay: 0.09, loud: 0.4, noise: 0.35, cut: 900 });
    // The needle stays where it is; what it means changes.
    dialPrint.redraw();
  });

  // --- Drive lever ------------------------------------------------------------------------------
  const leverAt = [5.85, 0.05];
  look.mesh(S.cut(withHole(S.roundedRect(0.92, 2.7, 0.2), S.roundedHole(0.24, 1.9, 0.12)), 0.16, 0.05), paint.brass, { on: panel, at: [...leverAt, 0] });
  look.mesh(S.face(0.3, 2.0), paint.soot, { on: panel, at: [...leverAt, 0.01], cast: false });
  label(look, panel, [leverAt[0], 1.2, 0.166], 0.7, 0.2, 'GO', C.brass);
  label(look, panel, [leverAt[0], -1.12, 0.166], 0.7, 0.2, 'HOME', C.brass);
  const arm = look.group({ on: panel, at: [...leverAt, -0.75] });
  look.mesh(S.rod([0, 0, 0], [0, 0, 1.55], 0.075), look.paint(C.brass, { gloss: 1 }), { on: arm });
  const grip = look.mesh(S.turned([[0.1, -0.18], [0.22, -0.12], [0.3, 0.05], [0.3, 0.2], [0.2, 0.33], [0, 0.38]]), look.paint(C.rust, { gloss: 1 }), { on: arm, at: [0, 0, 1.6] });
  const lever = hands.add(new Lever({
    name: 'Drive lever', body: arm, grip, weight: 2.2, words: ['at home', 'away'],
    pose: (p) => { arm.rotation.x = 0.27 - p * 0.72; },
    allow: (to) => (to ? signal > 0.6 && !trip.going : true),
    onThrow: (to) => {
      if (to) depart(nearest); else comeHome();
      sound.hit({ pitch: 95, fall: 0.5, decay: 0.3, loud: 0.7, noise: 0.2, cut: 400 });
    },
    onRefuse: () => sound.hit({ pitch: 130, decay: 0.07, loud: 0.35, noise: 0.4, cut: 500 }),
    onLand: () => sound.hit({ pitch: 140, fall: 0.6, decay: 0.1, loud: 0.4, noise: 0.3, cut: 700 }),
  }));
  look.mesh(S.ring(0.17, 0.11, 0.12, 0.03, 32), paint.brass, { on: panel, at: [4.86, 1.1, front] });
  const ready = new Lamp(look, { colour: '#ff9a3c', reach: 1.5, strength: 0.8, halo: 0.5, warm: 0.35, fade: 0.5, dark: 0,
    mesh: look.mesh(S.turned([[0.12, 0], [0.11, 0.08], [0.06, 0.13], [0, 0.145]], 24), look.paint('#7a3318', { glowColour: '#ffcf7a', gloss: 1 }), { on: panel, at: [4.86, 1.1, front + 0.02], cast: false }) });

  // --- Sound switch, name plate -----------------------------------------------------------------
  const switchAt = [-5.55, -0.82];
  label(look, panel, [switchAt[0], -0.34, 0.02], 1.0, 0.2, 'SOUND', C.bone);
  const soundSwitch = hands.add(toggle(look, panel, paint, [...switchAt, 0.0], 'Sound', (on) => sound.setOn(!!on)));
  look.mesh(S.face(2.5, 0.66), look.paint('#ffffff', { print: printed(2.5, 0.66, (pen) => {
    pen.text('Long Wave', 1.25, 0.34, { font: 'Grand Hotel', size: 0.66, fill: '#7a2f1c' });
  }), decal: true }), { on: panel, at: [1.55, -0.94, front + 0.01], cast: false });

  // --- The card ---------------------------------------------------------------------------------
  const CARD = { w: 3.3, h: 2.02 };
  let shown = tuned, arrived = false;
  const cardPrint = printed(CARD.w, CARD.h, (pen, w, h) => drawCard(pen, w, h, shown, arrived, now), { density: 260 });
  const card = look.group({ at: [-3.35, -0.7, -10.55], turn: [-0.14, 0.17, 0.008] });
  look.mesh(S.slab(CARD.w, CARD.h, 0.03, 0.04, 0.01), look.paint('#f6ead0'), { on: card, at: [0, CARD.h / 2, -0.035] });
  look.mesh(S.face(CARD.w, CARD.h, 0.04), look.paint('#ffffff', { print: cardPrint }), { on: card, at: [0, CARD.h / 2, 0], cast: false });
  look.mesh(S.slab(3.7, 0.2, 0.36, 0.06), paint.brass, { at: [-3.35, -0.82, -10.62], turn: [0, 0.17, 0] });
  const cardHeight = new Spring(1, { speed: 13, ratio: 0.7 });
  hands.add(new Page({ name: 'Star card', stage, body: card.children[1], hit: card, distance: 3.4,
    describe: () => `${shown.star.name}. ${Math.round(shown.star.ly)} light-years. ${shown.words}` }));
  let cardWanted = tuned, cardArrived = false;

  // --- Things that are alive --------------------------------------------------------------------
  const lampBulb = new Lamp(look, { colour: '#ffb35a', reach: 5.2, strength: 0.45, warm: 0.2, mesh: tableLamp(look, paint) });
  const steam = mug(look, paint);

  // --- Sound ------------------------------------------------------------------------------------
  const hiss = sound.voice({ kind: 'hiss', filter: ['bandpass', 1500, 0.5] });
  const rumble = sound.voice({ kind: 'hiss', filter: ['lowpass', 110, 0.4] });
  const tone = sound.voice({ kind: 'triangle', pitch: 220, parts: [1, 1.5, 2.005], tremble: [4.6, 5], filter: ['lowpass', 1500, 0.4] });
  const whistle = sound.voice({ kind: 'sine', pitch: 220 });

  // --- Travel -----------------------------------------------------------------------------------
  function depart(station) {
    if (trip.station && trip.along > 0.001) return;
    Object.assign(trip, { station, going: 1, along: 0 });
    if (stage.calm.matches) trip.along = 1;
  }
  function comeHome() {
    if (!trip.station) return;
    trip.going = -1;
    if (stage.calm.matches) trip.along = 0;
  }
  // Rises slowly, crosses the gulf, and spends its last third closing in.
  const ease = (u) => u * u * u * (u * (6 * u - 15) + 10);

  const aimLow = new THREE.Vector3(1.75, -0.12, -12).normalize(), aimMiddle = new THREE.Vector3(0.55, 1.2, -12).normalize();
  const facingStar = { from: new THREE.Quaternion(), swing: new Spring(1), star: null };
  const goal = new THREE.Quaternion(), aim = new THREE.Vector3(), to = new THREE.Vector3(), before = new THREE.Vector3();
  const starlight = look.shared.uStarTint.value;

  function lookTowards(dt) {
    const station = trip.going ? trip.station : tuned;
    if (station !== facingStar.star) {
      const first = !facingStar.star;
      facingStar.from.copy(sky.attitude);
      facingStar.star = station;
      facingStar.swing.set(first ? 1 : 0);
      facingStar.swing.target = 1;
    }
    facingStar.swing.speed = 5 / tuning.swingSeconds;
    facingStar.swing.ratio = 0.86;
    if (stage.calm.matches) facingStar.swing.set(1);
    const near = station === trip.station ? ease(Math.min(1, trip.along)) : 0;
    aim.copy(aimLow).lerp(aimMiddle, near).normalize();
    to.copy(positionOf(station.star)).sub(sky.ship);
    if (to.lengthSq() < 1e-12) to.copy(station.star.direction);
    attitudeFor(to, aim, goal);
    sky.attitude.slerpQuaternions(facingStar.from, goal, facingStar.swing.update(dt));
  }

  function fly(dt) {
    before.copy(sky.ship);
    if (trip.going) {
      trip.along += (trip.going * dt) / tuning.travelSeconds;
      if (trip.along >= 1) { trip.along = 1; trip.going = 0; bell(trip.station); }
      if (trip.along <= 0) { trip.along = 0; trip.going = 0; }
    }
    const f = ease(Math.min(1, trip.along)), s = trip.station;
    if (s) sky.ship.copy(positionOf(s.star)).multiplyScalar(f * (1 - 1e-7));
    else sky.ship.set(0, 0, 0);
    sky.starUniforms.uSunHidden.value = sky.ship.length() < 0.01 ? 1 : 0;
    // Far from home the eye adapts: the catalogue only holds stars bright enough to see from Earth.
    sky.starUniforms.uFaintest.value = 7 + 2.2 * Math.min(1, sky.ship.length() / 150);
    const streak = sky.starUniforms.uStreak.value;
    streak.copy(before).sub(sky.ship).multiplyScalar(dt ? 0.045 / dt : 0);
    if (stage.calm.matches) streak.set(0, 0, 0);
    const size = s ? DISC_DEGREES / (1 + (1 - f) * 260) : 0;
    sky.showDisc(s?.star.direction ?? aimLow, f > 0.3 ? size : 0, s?.star.ci ?? 0, stage.calm.matches ? 0 : stage.time);
    const flood = s && f > 0.9 ? (f - 0.9) * 10 : 0;
    starlight.setRGB(...tint(s?.star.ci ?? 0)).multiplyScalar(flood * flood * 0.42);
    const speed = Math.min(1, streak.length() * 8 / Math.max(1, s?.star.ly ?? 1));
    rumble.set(sound.on ? 0.05 + speed * 0.9 : 0, { cut: 90 + speed * 260 });
    return speed;
  }
  const pitchOf = (star) => 262 * 2 ** (Math.round(Math.max(-4, Math.min(10, (1.2 - star.ci) * 6))) / 12);
  const bell = (s) => sound.hit({ pitch: pitchOf(s.star) * 2, decay: 2.2, loud: 0.3, parts: [1, 1.5, 2.76] });

  function listen(dt, t) {
    const here = along(), stations = bands[band].stations;
    nearest = stations.reduce((a, b) => (Math.abs(b.at - here) < Math.abs(a.at - here) ? b : a));
    offset = here - nearest.at;
    signal = Math.exp(-((offset / CAPTURE) ** 2));
    if (signal > 0.6 && !trip.going && nearest !== tuned) tuned = nearest;
    const shaky = stage.calm.matches ? 0 : 1;
    const crackle = shaky * (Math.sin(t * 31) * Math.sin(t * 17.3) * 0.05 + (Math.sin(t * 7.1) > 0.97 ? 0.08 : 0)) * (1.2 - signal);
    eye.target = 0.12 + signal * 0.88 + crackle;
    eyePaint.uniforms.uClosed.value = eye.update(dt);
    eyeLight(0.25 + 0.25 * eye.value);
    const wide = Math.exp(-((offset / (CAPTURE * 4)) ** 2));
    hiss.set(0.02 + 0.17 * (1 - signal) * (1 + crackle * 3), { cut: 900 + 900 * wide });
    // Off station the carrier beats against the set and whistles; it settles as the eye closes.
    const p = pitchOf(nearest.star);
    tone.set(0.17 * signal, { pitch: p });
    whistle.set(0.035 * wide * (1 - signal), { pitch: p * (0.55 + 0.45 * wide) });
    pointer.position.x = dialAt[0] - DIAL.w / 2 + DIAL.left + here * (DIAL.w - DIAL.left - DIAL.right);
    pointerGlow.material.uniforms.uGlow.value = 0.35 + 0.65 * signal;
  }

  function turnCard(dt) {
    const at = trip.station === tuned && trip.along === 1;
    if (tuned !== cardWanted || at !== cardArrived) { cardWanted = tuned; cardArrived = at; cardHeight.target = 0; }
    const h = stage.calm.matches ? (cardHeight.set(cardHeight.target), cardHeight.value) : cardHeight.update(dt);
    if (cardHeight.target === 0 && h < 0.03) {
      shown = cardWanted;
      arrived = cardArrived;
      cardPrint.redraw();
      cardHeight.target = 1;
      sound.hit({ pitch: 600, decay: 0.05, loud: 0.12, noise: 1, cut: 2400 });
    }
    card.position.y = -0.7 - (1 - h) * (CARD.h + 0.35);
    return !cardHeight.settled;
  }

  const view = { pitch: -0.012, fov: 45.5, width: 13.3, reach: 9.35, at: [0, 0.02, 0] };
  const api = {
    look, sky,
    view: (s) => (s.short ? { ...view, fov: 41.5, pitch: -0.05 } : view),
    state: () => ({ band: bands[band].name, signal, tuned: tuned.star.name, along: trip.along, going: trip.going, lever: lever.state, ship: sky.ship.length(), card: shown.star.name, arrived }),
    parts: { flywheel, lever, keys, bank, soundSwitch },
    update(dt, t) {
      flywheel.rotor.weight = tuning.knobWeight * tuning.longWave.knobWeight;
      flywheel.rotor.run = tuning.knobRun;
      flywheel.rotor.max = turns();
      listen(dt, t);
      const speed = fly(dt);
      lookTowards(dt);
      const moved = turnCard(dt);
      const flicker = stage.calm.matches ? 1 : 1 - 0.03 * Math.max(0, Math.sin(t * 11) * Math.sin(t * 3.7));
      lampBulb.update(dt, flicker - speed * 0.12);
      ready.update(dt, signal > 0.6 && !trip.going ? 1 : trip.going ? 0.5 + 0.5 * Math.sign(Math.sin(t * 9)) : 0);
      if (!stage.calm.matches) steam(t);
      return moved;
    },
    dispose() { look.dispose(); sky.dispose(); },
  };
  return api;
}

// --- Drawing --------------------------------------------------------------------------------------

function drawDial(pen, w, h, band, now) {
  const x = (t) => DIAL.left + t * (w - DIAL.left - DIAL.right);
  pen.fillStyle = '#4a210f';
  pen.fillRect(0, 0, w, h);
  // Lit from below by two lamps, so warmth pools rather than sitting even.
  for (const [cx, r, c] of [[0.25, 2.7, '#632c11'], [0.75, 2.7, '#632c11'], [0.25, 1.8, '#7c3a14'], [0.75, 1.8, '#7c3a14']]) {
    pen.save(); pen.beginPath(); pen.ellipse(w * cx, h * 1.02, r, r * 0.52, 0, 0, 7); pen.fillStyle = c; pen.fill(); pen.restore();
  }
  const amber = '#ffd077', pale = '#fff0c4', dim = '#e8a355';
  pen.line([[0.2, 0.34], [w - 0.2, 0.34]], 0.016, amber);
  pen.line([[0.2, h - 0.33], [w - 0.2, h - 0.33]], 0.016, dim);
  // Distance along the top.
  const marks = [4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 300, 400, 500, 700, 1000, 1500, 2000];
  for (const ly of marks.filter((m) => m >= band.from && m <= band.to)) {
    const at = x(alongBand(band, ly));
    pen.line([[at, 0.34], [at, 0.25]], 0.02, amber);
    pen.text(ly.toLocaleString('en-GB'), at, 0.15, { size: 0.185, weight: 600, fill: amber });
  }
  // The year that light set out, along the bottom.
  const oldest = now - band.to, span = band.to - band.from;
  const step = span > 1000 ? 100 : span > 100 ? 10 : 2;
  let last = Infinity;
  for (let year = Math.floor((now - band.from) / step) * step; year > oldest; year -= step) {
    if (now - year < band.from) continue;
    const at = x(alongBand(band, now - year));
    pen.line([[at, h - 0.33], [at, h - 0.26]], 0.014, dim);
    if (last - at < 0.52 && last !== Infinity && at - (last === Infinity ? 0 : last) < 0.52) continue;
    if (at < 0.3 || at > w - 0.3) continue;
    pen.text(String(year), at, h - 0.14, { size: 0.165, weight: 500, fill: pale });
    last = at;
  }
  // Station names sit in three rows, as cities did, each with a tick at its true place.
  const rows = [[[0, 0.82]], [], []], top = 0.51, gap = 0.255, how = { size: 0.19, weight: 600, spacing: 0.015 };
  const free = ([row, from, to]) => from > 0.06 && to < w - 0.06 && rows[row].every(([a, b]) => to < a || from > b);
  const names = [...band.stations].sort((a, b) => a.at - b.at).map((s) => ({ name: s.star.name.toUpperCase(), at: x(s.at) }));
  // Tries each row, names to the right of their ticks first, and backs up if a later one won't fit.
  const settle = (i) => {
    if (i === names.length) return true;
    const { name, at } = names[i], wide = pen.width(name, how);
    for (const align of ['left', 'right']) for (let row = 0; row < 3; row++) {
      const spot = align === 'left' ? [row, at - 0.05, at + wide + 0.13] : [row, at - wide - 0.13, at + 0.05];
      if (!free(spot)) continue;
      rows[row].push(spot.slice(1));
      Object.assign(names[i], { row, align });
      if (settle(i + 1)) return true;
      rows[row].pop();
    }
    return false;
  };
  settle(0);
  for (const { name, at, row = 0, align = 'left' } of names) {
    const y = top + row * gap;
    pen.line([[at, y - 0.1], [at, y + 0.1]], 0.03, '#ff8a45');
    pen.text(name, at + (align === 'left' ? 0.07 : -0.05), y + 0.01, { ...how, align, fill: pale });
  }
  pen.text('LIGHT-YEARS', 0.1, 0.43, { size: 0.09, weight: 600, align: 'left', spacing: 0.12, fill: dim });
  pen.text('YEAR THE LIGHT LEFT', 0.1, h - 0.4, { size: 0.09, weight: 600, align: 'left', spacing: 0.12, fill: dim });
}

function drawCard(pen, w, h, station, arrived, now) {
  const { star, words } = station, type = { font: 'Courier Prime', weight: 700, align: 'left', fill: '#2c1c1c' };
  pen.fillStyle = '#f9efd6';
  pen.fillRect(0, 0, w, h);
  pen.line([[0.16, 0.5], [w - 0.16, 0.5]], 0.018, '#c0492c');
  for (let y = 0.77; y < h - 0.05; y += 0.225) pen.line([[0.16, y], [w - 0.16, y]], 0.008, '#b9c4cf');
  pen.text(star.name.toUpperCase(), 0.17, 0.3, { ...type, size: 0.31, max: w - 0.34 });
  const ly = star.ly < 100 ? star.ly.toFixed(1) : Math.round(star.ly).toLocaleString('en-GB'), size = 0.195;
  pen.text(`${ly} light-years`, 0.17, 0.68, { ...type, size });
  pen.text(`left ${yearLightLeft(star.ly, now)}`, w - 0.17, 0.68, { ...type, size, align: 'right', fill: '#b03c22' });
  pen.wrap(words, w - 0.32, { ...type, size: 0.182 }).forEach((line, i) => pen.text(line, 0.17, 0.915 + i * 0.225, { ...type, size: 0.182 }));
  if (arrived) {
    const m = sunMagnitudeFrom(star.ly);
    pen.text(`Sun from here: ${sunInWords(m)}`, 0.17, h - 0.24, { ...type, size: 0.17, fill: '#b03c22', max: w - 0.32 });
  }
}

function walnut(w, h, seed) {
  return printed(w, h, (pen) => {
    pen.fillStyle = C.walnut;
    pen.fillRect(0, 0, w, h);
    const r = scatter(seed);
    for (let i = 0; i < 46; i++) {
      const y = r(0, h), sway = r(0.02, 0.1), k = r(0.3, 0.9), p = r(0, 6);
      pen.beginPath();
      for (let x = 0; x <= w; x += 0.2) pen.lineTo(x, y + Math.sin(x * k + p) * sway + Math.sin(x * k * 2.3) * sway * 0.4);
      pen.lineWidth = r(0.008, 0.05);
      pen.strokeStyle = i % 3 ? '#7c4022' : '#a9643a';
      pen.stroke();
    }
  }, { density: 90 });
}

// --- Parts ----------------------------------------------------------------------------------------

function withHole(shape, ...holes) { shape.holes.push(...holes); return shape; }

function label(look, on, at, w, h, text, colour) {
  return look.mesh(S.face(w, h), look.paint('#ffffff', { print: printed(w, h, (pen) =>
    pen.text(text, w / 2, h * 0.54, { size: h * 0.92, weight: 700, spacing: 0.08, fill: colour === C.brass ? C.soot : colour })), decal: true }), { on, at, cast: false });
}

function toggle(look, on, paint, at, name, change) {
  look.mesh(S.turned([[0.27, 0], [0.27, 0.07], [0.2, 0.12], [0, 0.12]], 32), paint.brass, { on, at });
  const bat = look.group({ on, at: [at[0], at[1], at[2] + 0.1] });
  const tip = look.mesh(S.turned([[0.055, 0], [0.09, 0.42], [0.075, 0.5], [0, 0.53]], 20), look.paint(C.bone, { gloss: 0.7 }), { on: bat });
  const reach = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.95, 0.7));
  reach.visible = false;
  on.add(reach);
  reach.position.set(...at);
  return new Switch({ name, body: bat, hit: reach, grip: tip, onThrow: change, words: ['off', 'on'], pose: (p) => { bat.rotation.x = 0.55 - p * 1.1; tip.position.y = 0; } });
}

function dialGlow() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uGlow: { value: 1 } },
    vertexShader: 'varying vec2 vAt; void main(){ vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // Leaves the surface buffer alone, so the light behind the needle is not inked.
    fragmentShader: `layout(location = 1) out highp vec4 gSurface; varying vec2 vAt; uniform float uGlow; void main(){ float r = length(vAt * vec2(1., .8));
      float a = (1. - smoothstep(.4, .46, r)) * .2 + (1. - smoothstep(.8, .86, r)) * .13; gl_FragColor = vec4(1., .72, .3, a * uGlow); gSurface = vec4(0.); }`,
  });
}

/** A tuning eye: two green fans that spread to meet as the signal strengthens. */
function magicEye(look) {
  const m = look.paint('#ffffff', { flat: 1 });
  m.uniforms.uClosed = { value: 0 };
  m.fragmentShader = m.fragmentShader.replace('uniform float uGlow,', 'uniform float uClosed, uGlow,').replace('vec3 base = uColour;', `
    vec2 q = vPrint * 2. - 1.;
    float qr = length(q), qa = abs(atan(q.x, -q.y)) / 3.14159265;
    float open = (1. - uClosed) * .52;
    float fan = smoothstep(open - .012, open + .012, qa);
    vec3 base = mix(vec3(.07, .2, .12), mix(vec3(.45, .78, .36), vec3(.72, .95, .55), step(.62, qr)), fan);
    base = mix(base, vec3(.1, .07, .08), 1. - smoothstep(.3, .32, qr));
    base = mix(base, vec3(.55, .32, .12), (1. - smoothstep(.1, .12, qr)));`);
  return m;
}

function cabin(look, paint) {
  const wall = new THREE.Shape([[-13, -7], [13, -7], [13, 8], [-13, 8]].map(([x, y]) => new THREE.Vector2(x, y)));
  wall.holes.push(S.roundedHole(13.6, 5.7, 2.2, 0.2, 1.8));
  look.mesh(S.cut(wall, 0.9, 0.3), look.paint('#ead3a0'), { at: [0, 0, -13.1] });
  const trim = withHole(S.roundedRect(14.1, 6.2, 2.44, new THREE.Shape(), 0.2, 1.8), S.roundedHole(13.5, 5.6, 2.15, 0.2, 1.8));
  look.mesh(S.cut(trim, 0.22, 0.08, 32), paint.brass, { at: [0, 0, -12.24] });
  // A padded roof, seamed like car upholstery.
  for (let i = -5; i <= 5; i++) look.mesh(S.slab(2.36, 3.6, 0.5, 0.2, 0.2), look.paint('#c9693c'), { at: [i * 2.4, 5.25, -11.0], turn: [1.2, 0, 0] });
  for (const side of [-1, 1]) curtain(look, side);
  look.mesh(S.rod([-9, 4.32, -11.2], [9, 4.32, -11.2], 0.07), paint.brass);
  // Glass: two hand-cut slips of light.
  const slip = (points) => {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(S.polygon(points)), new THREE.MeshBasicMaterial({ color: '#cfd8ff', transparent: true, opacity: 0.055, depthTest: false }));
    m.position.z = -12.6;
    look.glass.add(m);
  };
  slip([[3.65, 6], [4.75, 6], [1.2, -1], [0.1, -1]]);
  slip([[5.15, 6], [5.5, 6], [1.95, -1], [1.6, -1]]);
}

function curtain(look, side) {
  const shape = [], n = 60, wide = 2.5;
  for (let i = 0; i <= n; i++) shape.push([(i / n) * wide, Math.sin((i / n) * Math.PI * 9) * 0.17]);
  const g = new THREE.PlaneGeometry(1, 1, n, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, [x, z] = shape[Math.round(u * n)];
    // Gathered by a band low down, then falling free.
    const pinch = 1 - 0.42 * Math.exp(-(((v - 0.34) / 0.2) ** 2));
    p.setXYZ(i, side * (7.95 - x * pinch), -1.4 + v * 5.75, z * (0.6 + 0.4 * pinch));
  }
  look.mesh(S.creased(g, 40), look.paint(C.rust, { side: THREE.DoubleSide }), { at: [0, 0, -11.2] });
  // The band that gathers it.
  const loop = Array.from({ length: 16 }, (_, i) => [side * 7.22 + Math.cos(i * 0.3927) * 0.8, 0.55 + side * Math.cos(i * 0.3927) * 0.1, -11.2 + Math.sin(i * 0.3927) * 0.24]);
  look.mesh(S.bar(loop, 0.085, 64, true), look.paint(C.cream), {});
}

function tableLamp(look, paint) {
  const at = [-6.0, -0.88, -10.6], up = [-Math.PI / 2, 0, 0], g = look.group({ at });
  look.mesh(S.turned([[0, 0], [0.42, 0], [0.42, 0.08], [0.16, 0.2], [0.07, 0.3], [0.07, 0.95], [0, 0.95]], 32), paint.brass, { on: g, turn: up });
  const bulb = look.mesh(new THREE.SphereGeometry(0.27, 24, 16), look.paint('#ffe9b8', { glowColour: '#fff3cf' }), { on: g, at: [0, 1.0, 0], cast: false });
  look.mesh(S.turned([[0.86, 0.92], [0.8, 1.2], [0.6, 1.5], [0.3, 1.68], [0, 1.74]], 40), look.paint('#e0642f', { gloss: 0.9, side: THREE.DoubleSide }), { on: g, turn: up, cast: false });
  look.mesh(S.turned([[0.09, 1.72], [0.09, 1.82], [0, 1.86]], 16), paint.brass, { on: g, turn: up });
  return bulb;
}

/** A mug on the shelf, and the steam that says someone is home. */
function mug(look, paint) {
  const g = look.group({ at: [4.75, -0.88, -10.55] }), up = [-Math.PI / 2, 0, 0], glaze = look.paint('#3f7f7a', { gloss: 0.9 });
  look.mesh(S.turned([[0, 0], [0.3, 0], [0.33, 0.06], [0.33, 0.68], [0.29, 0.7], [0.27, 0.6], [0, 0.6]], 32), glaze, { on: g, turn: up });
  look.mesh(S.turned([[0.335, 0.34], [0.337, 0.44]], 32), look.paint(C.cream), { on: g, turn: up, cast: false });
  look.mesh(S.bar([[0.3, 0.52, 0], [0.55, 0.5, 0], [0.55, 0.22, 0], [0.31, 0.16, 0]], 0.05), glaze, { on: g });
  const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime; void main(){ float y = vUv.y, a = 0.;
      for (int i = 0; i < 2; i++) { float k = float(i);
        float x = .5 + (k - .5) * .16 + sin(y * 7. - uTime * 1.3 + k * 2.) * .13 * y + sin(y * 13. - uTime * 2.1) * .03 * y;
        float w = mix(.05, .012, y) * (1. + .5 * sin(y * 9. - uTime + k));
        a = max(a, 1. - smoothstep(w, w + .012, abs(vUv.x - x))); }
      gl_FragColor = vec4(1., .95, .85, a * .5 * (1. - smoothstep(.45, 1., y)) * smoothstep(0., .06, y)); }`,
  }));
  wisp.position.set(4.75, 0.72, -10.55);
  look.halo.add(wisp);
  return (t) => (wisp.material.uniforms.uTime.value = t);
}
