// The chart: a round glowing glass in the middle of the console. You are at its centre.
// If a star is lit, you can go there. Where things sit is worked out in chart-plan.js.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Control } from '../controls/control.js';
import { Spring } from '../controls/motion.js';
import { tuning } from '../tuning.js';
import { C, LABEL, NUM, plate } from './kit.js';
import { markAt, planChart } from './chart-plan.js';

export const LAMP = { return: '#ffb545', skim: '#ff5038' };
const R = 1.6, NAME = { ...NUM, size: 0.14 };

class Glass extends Control {
  constructor({ pick, step, stage, ...rest }) { super({ role: 'slider', cursor: 'pointer', ...rest }); Object.assign(this, { pick, step, stage }); }
  // On a phone the names are too small to read from the seat, so the first press leans in.
  grab(p) { if (this.stage.short && !this.stage.leaningOn) this.stage.lean({ body: this.body, distance: 4.3 }); else this.pick(p.x, p.y); }
  drag() {}
  release() {}
  key(name, fine, down) {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[name];
    if (!way) return false;
    if (down) this.step(way);
    return true;
  }
}

export function buildChart({ look, P, stage, flight, ship }) {
  const g = look.group({ at: [0, -2.5, -9.0], turn: [-0.5, 0, 0] });
  let riding = false, marks = [], shown = '', said = '', homeNote = 0, bound = null, started = false, trouble = false;

  // The binnacle: a walnut drum, a cream plate, a brass bezel.
  look.mesh(S.turned([[R + 0.5, -1.6], [R + 0.5, -0.1], [R + 0.36, 0]], 64), P.walnut, { on: g });
  plate(look, g, { w: R * 2 + 0.74, h: R * 2 + 0.74, depth: 0.1, at: [0, 0, -0.02], r: 0.5, colour: C.cream, seed: 3, worn: 0.5 });
  look.mesh(S.turned([[R + 0.24, 0], [R + 0.24, 0.14], [R + 0.17, 0.26], [R + 0.03, 0.28], [R, 0.16]], 72), P.brass, { on: g, at: [0, 0, 0.08] });

  const face = printed(R * 2, R * 2, (pen) => draw(pen), { density: 300 });
  const glass = look.paint('#ffffff', { print: face });
  const disc = look.mesh(S.discFace(R + 0.01, 72), glass, { on: g, at: [0, 0, 0.12], cast: false });
  // The brass ring: as far as she will jump.
  // (Laid on as lettering is, so that names can be printed over it without its outline cutting them.)
  const ring = look.mesh(S.discFace(1.04, 96), look.paint('#ffffff', { decal: true, flat: 0.7, print: printed(2.08, 2.08, (pen) => {
    pen.translate(1.04, 1.04);
    for (const [r, width, colour] of [[0.978, 0.058, C.ink], [0.978, 0.036, '#f2c45e'], [0.986, 0.008, '#fff0b8']]) { pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.lineWidth = width; pen.strokeStyle = colour; pen.stroke(); }
  }, { density: 470 }) }), { on: g, at: [0, 0, 0.14], cast: false });
  ring.renderOrder = 1;
  const reach = new Spring(0.5, { speed: 5, ratio: 0.7 });
  // One hard reflection, so it reads as glass.
  look.mesh(S.discFace(R, 64), look.paint('#ffffff', { decal: true, flat: 1, print: printed(R * 2, R * 2, (pen) => {
    pen.translate(R, R);
    pen.beginPath(); pen.arc(0, 0, R * 0.9, 3.55, 4.3); pen.arc(0.05, 0.05, R * 0.83, 4.27, 3.58, true); pen.closePath(); pen.fillStyle = 'rgba(214,240,240,.13)'; pen.fill();
    pen.beginPath(); pen.arc(0, 0, R + 0.1, 0, 7); pen.arc(0, 0, R * 0.96, 0, 7, true); pen.fillStyle = 'rgba(2,10,14,.4)'; pen.fill();
  }, { density: 160 }) }), { on: g, at: [0, 0, 0.18], cast: false }).renderOrder = 2;

  // The destination blind, on top where the eye already is.
  const blind = look.group({ on: g, at: [0, R + 0.5, 0.2], turn: [0.22, 0, 0] });
  look.mesh(S.slab(2.66, 0.5, 0.2, 0.08, 0.04), P.brass, { on: blind, at: [-0.3, 0, -0.1] });
  const BW = 2.5, BH = 0.36;
  const words = printed(BW, BH, (pen) => {
    pen.fillStyle = C.glass; pen.fillRect(0, 0, BW, BH);
    // Through a jump the blind keeps the name it was set to; the flight has let go of its target by then.
    const t = flight.target ?? (flight.phase === 'jumping' ? bound : null);
    const plain = (text, how) => pen.text(text, BW / 2 + 0.12, BH * 0.55, { ...LABEL, weight: 600, size: 0.19, fill: C.lit, max: BW - 0.62, ...how });
    const low = !t && flight.phase === 'cruise' && homeNote <= 0 && riding; // down at a star, where to go next can wait
    pen.text(low ? 'AT' : 'TO', 0.12, BH * 0.54, { ...LABEL, weight: 700, size: 0.13, align: 'left', fill: C.amber });
    if (low) plain(flight.system.name.toUpperCase(), { fill: C.bone });
    else if (homeNote > 0) plain('YOU ARE HOME', { weight: 700, fill: C.bone });
    else if (flight.phase === 'towed') plain('HOME, UNDER TOW');
    else if (!t) plain(flight.phase !== 'cruise' ? 'UNDER WAY' : marks.some((m) => m.lamp) ? 'CHOOSE A LIT STAR' : trouble ? 'NONE IN REACH YET' : 'NONE IN REACH: SKIM FOR FUEL'); // while the card warns of something, that comes first
    else {
      pen.text(t.id === 'sun' ? 'HOME' : t.name.toUpperCase(), 0.48, BH * 0.55, { ...LABEL, weight: 700, size: 0.21, align: 'left', fill: C.bone, max: BW - 1.6 });
      if (bound?.id === t.id) pen.text(`${bound.far.toFixed(1)} LY`, BW - 0.12, BH * 0.56, { ...NUM, size: 0.23, align: 'right', fill: C.lit });
    }
  }, { density: 260 });
  const blindPaint = look.paint('#ffffff', { print: words });
  look.mesh(S.face(BW, BH, 0.04), blindPaint, { on: blind, at: [-0.3, 0, 0.104], cast: false });

  function draw(pen) {
    const chartLy = tuning.cabin.chartLy, k = R / chartLy, here = flight.system;
    pen.fillStyle = C.chart; pen.fillRect(0, 0, R * 2, R * 2);
    pen.translate(R, R);
    marks = planChart({ here, systems: flight.systems.values(), reach: flight.reach(), target: flight.target?.id ?? null, chartLy, radius: R,
      measure: (text) => pen.width(text, NAME) + 0.03, line: NAME.size });
    // Rings every two light-years, heavier and numbered every four.
    for (let ly = 2; ly < chartLy; ly += 2) {
      pen.beginPath(); pen.arc(0, 0, ly * k, 0, 7);
      pen.globalAlpha = ly % 4 ? 0.22 : 0.5; pen.lineWidth = ly % 4 ? 0.008 : 0.012; pen.strokeStyle = C.chartLine; pen.stroke();
    }
    pen.globalAlpha = 0.2;
    for (let h = 0; h < 24; h += 2) { const a = (h / 12) * Math.PI; pen.line([[Math.cos(a) * 2 * k, -Math.sin(a) * 2 * k], [Math.cos(a) * R, -Math.sin(a) * R]], 0.007, C.chartLine); }
    pen.globalAlpha = 0.75;
    for (let ly = 4; ly < chartLy; ly += 4) pen.text(String(ly), ly * k * 0.7071 + 0.01, ly * k * 0.7071 + 0.08, { ...NUM, size: 0.12, fill: C.chartLine, align: 'left' });
    pen.text('LIGHT-YEARS', 12.4 * k * 0.7071, 12.4 * k * 0.7071 + 0.2, { ...LABEL, size: 0.075, fill: C.chartLine, turn: Math.PI / 4 });
    for (const [h, x, y] of [[0, 1, 0], [6, 0, -1], [12, -1, 0], [18, 0, 1]]) pen.text(`${h}h`, x * (R - 0.14), y * (R - 0.12), { ...NUM, size: 0.11, fill: C.chartLine });
    pen.globalAlpha = 1;

    const chosen = marks.find((m) => m.chosen), big = marks.filter((m) => m.lamp).length > 14 ? 0.6 : 1; // a crowded glass wants smaller lamps
    if (chosen) { pen.setLineDash([0.05, 0.045]); pen.line([[0, 0], [chosen.x, -chosen.y]], 0.016, C.bone); pen.setLineDash([]); }
    for (const m of marks) {
      const x = m.x, y = -m.y, colour = LAMP[m.lamp];
      if (!colour) { pen.globalAlpha = 0.8; pen.disc(x, y, m.home ? 0.045 : 0.024, '#5f9a96'); pen.globalAlpha = 1; }
      else {
        pen.globalAlpha = 0.25; pen.disc(x, y, 0.125 * big, colour);
        pen.globalAlpha = 0.45; pen.disc(x, y, 0.085 * big, colour);
        pen.globalAlpha = 1; pen.disc(x, y, 0.052 * Math.sqrt(big), colour); pen.disc(x - 0.012, y - 0.012, 0.02 * big, '#fff6dc');
      }
      if (m.home) { // a little house: the way back
        pen.beginPath(); pen.moveTo(x - 0.075, y - 0.005); pen.lineTo(x, y - 0.08); pen.lineTo(x + 0.075, y - 0.005);
        pen.lineWidth = 0.022; pen.strokeStyle = colour ?? '#5f9a96'; pen.stroke();
      }
      if (m.chosen) { pen.beginPath(); pen.arc(x, y, 0.15, 0, 7); pen.lineWidth = 0.022; pen.strokeStyle = C.bone; pen.stroke(); }
    }
    // You.
    pen.beginPath(); pen.arc(0, 0, 0.07, 0, 7); pen.lineWidth = 0.02; pen.strokeStyle = C.bone; pen.stroke(); pen.disc(0, 0, 0.026, C.bone);
    pen.globalAlpha = 0.85;
    pen.text(here.name.toUpperCase(), 0, 0.2, { ...LABEL, size: 0.085, fill: '#bfe6df' });
    pen.globalAlpha = 1;
  }

  // Names are printed on a second sheet above the brass ring, so the ring slides under them.
  function drawNames(pen) {
    pen.translate(R, R);
    pen.globalAlpha = 0.8; pen.fillStyle = C.chart;
    for (const m of marks) if (m.label) pen.fillRect(m.label.x - 0.01, -(m.label.y + m.label.h) - 0.005, m.label.w + 0.02, m.label.h + 0.01);
    pen.globalAlpha = 1;
    for (const m of marks) if (m.label) pen.text(m.name, m.label.x + 0.015, -(m.label.y + m.label.h / 2) + 0.012, { ...NAME, align: 'left', fill: m.chosen ? '#ffffff' : m.lamp ? C.bone : '#8fbdb8' });
  }
  const names = printed(R * 2, R * 2, drawNames, { density: 300 }), namesPaint = look.paint('#ffffff', { decal: true, print: names });
  look.mesh(S.discFace(R, 64), namesPaint, { on: g, at: [0, 0, 0.19], cast: false }).renderOrder = 3;

  // Choosing: a press on the glass goes to the nearest lit star.
  const ray = new THREE.Raycaster();
  const control = stage.hands.add(new Glass({ name: 'Chart: choose a lit star', body: disc, stage,
    describe: () => (flight.target ? `${flight.target.name} chosen` : 'nothing chosen') + `, ${marks.filter((m) => m.lamp).length} in reach`,
    pick: (px, py) => {
      const box = stage.canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((px - box.left) / box.width) * 2 - 1, 1 - ((py - box.top) / box.height) * 2), stage.camera);
      const hit = ray.intersectObject(disc)[0];
      if (!hit) return;
      const at = disc.worldToLocal(hit.point), m = markAt(marks, at.x, at.y, 0.28);
      if (m && flight.choose(m.id) && stage.short) stage.lean(null);
    },
    step: (way) => {
      const lit = marks.filter((m) => m.lamp).sort((a, b) => a.ly - b.ly);
      if (!lit.length) return;
      const now = lit.findIndex((m) => m.chosen);
      flight.choose(lit[(now + way + lit.length) % lit.length].id);
    } }));

  const pin = look.group({ on: disc });
  return {
    control, group: g, glass: disc, blind,
    /** Says "you are home" on the blind for a moment. */
    alreadyHome() { homeNote = 2.2; said = ''; },
    get marks() { return marks; },
    /** What the blind says, for tests. */
    get says() { return words.words.map((w) => w.text).join(' '); },
    /** Where a system's lamp is on the page, for tools and tests. */
    place(id) { const m = marks.find((k) => k.id === id); if (!m) return null; pin.position.set(m.x, m.y, 0); return stage.hands.project(pin); },
    update(dt, s) {
      const sign = `${flight.system.id}|${flight.target?.id}|${flight.phase}|${s.reach.map((x) => x.id + x.there[0]).join()}|${tuning.cabin.chartLy}`;
      reach.target = (Math.min(s.r.rangeLy, tuning.cabin.chartLy) / tuning.cabin.chartLy) * R;
      if (sign !== shown) { shown = sign; face.redraw(); names.redraw(); }
      if (homeNote > 0 && (homeNote -= dt) <= 0) said = '';
      if (flight.target && bound?.id !== flight.target.id) bound = { id: flight.target.id, name: flight.target.name, far: Math.hypot(...flight.target.position.map((v, i) => v - flight.system.position[i])) };
      if (flight.phase === 'cruise' && !flight.target) bound = null;
      riding = (flight.skim?.close ?? 0) > (riding ? 0.4 : 0.6);
      trouble = !!s.next?.warns;
      const say = `${riding}|${trouble}|${flight.target?.id}|${flight.phase}|${flight.system.id}|${homeNote > 0}|${marks.some((m) => m.lamp)}`;
      if (say !== said) { said = say; words.redraw(); }
      if (s.calm || !started) reach.set(reach.target); else reach.update(dt);
      started = true;
      const k = Math.max(0.02, reach.value);
      ring.scale.set(k, k, 1);
      glass.uniforms.uFlat.value = namesPaint.uniforms.uFlat.value = 0.22 + 0.74 * s.power;
      blindPaint.uniforms.uFlat.value = 0.25 + 0.7 * s.power;
      return !reach.settled;
    },
  };
}
