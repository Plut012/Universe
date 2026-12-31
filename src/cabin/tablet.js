// The tablet: a brass lens on the lip of the dash, and a sheet of faint light it throws up when asked.
// Everything that teaches is here and nowhere else in the cabin.
//
//   Down      nothing but the lens. If there is something worth saying to whoever is flying, the foot of the
//             sheet shows by itself, small, with a flicker: one hint, and it goes when it is done.
//   Raised    the whole sheet: where she is bound, the chart, the job (none yet), and the hint.
//
// On the chart you are at the centre, and farther out is farther away (src/cabin/chart-plan.js). If a star is
// lit, you can go: amber there and back, red if you must refuel there. The ring is how far she will jump.
// While it is raised the hand that steers is free, with the same pointer that works the rest of the cabin (src/pilot.js): the lit
// star nearest to it is hooped, one press sets her course, the sheet falls away and the hand is back on the controls.
// Arrow keys and Enter do the same, and a finger just presses the star.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Control } from '../controls/control.js';
import { Lamp } from '../controls/readouts.js';
import { Spring } from '../controls/motion.js';
import { wander } from '../world/random.js';
import { tuning } from '../tuning.js';
import { C, LABEL, NUM } from './kit.js';
import { DASH, LIP_AT } from './shell.js';
import { markAt, planChart } from './chart-plan.js';

export const LAMP = { return: '#ffb545', skim: '#ff5038' };
const W = 2.6, H = 4.0, R = 1.2, CY = 1.58, FOOT = 0.8; // the sheet, the chart's radius and how far down its middle is, and the hint at the foot
const LIGHT = '#a6efe2', PALE = '#e4fffa', NAME = { ...NUM, size: 0.105 }, BODY = { font: 'Jost', weight: 500, size: 0.118 };
const SNAP = 0.5; // how far from a lit star the mark may be and still be taken by it
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

const SHEET = /* glsl */ `
uniform sampler2D uMap; uniform float uReveal, uLevel; varying vec2 vUv;
void main() {
  if (vUv.y > uReveal) discard;
  vec4 ink = texture2D(uMap, vUv);
  float lines = .84 + .16 * sin(gl_FragCoord.y * 2.1);
  float edge = smoothstep(.014, 0., uReveal - vUv.y) * step(uReveal, .995);
  float rim = smoothstep(.03, 0., min(vUv.x, 1. - vUv.x));
  vec3 light = ink.rgb * ink.a * lines * 1.15 + vec3(.3, .92, .84) * (.03 + .05 * rim + .5 * edge);
  gl_FragColor = vec4(light * uLevel, 1.);
}`;

class Lens extends Control {
  constructor({ tablet, ...rest }) { super(rest); this.tablet = tablet; }
  describe() { return this.tablet.says(); }
  grab() { this.tablet.toggle(); }
  drag() {}
  release() {}
  cancel() {}
  /** Reached with Tab, Enter sets what is marked, or raises and lowers it; the arrows go through the lit stars. */
  press() { if (!this.tablet.set()) this.tablet.toggle(); }
  key(name, fine, down) {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[name];
    if (!way) return false;
    if (down) { this.tablet.raise(true); this.tablet.step(way); }
    return true;
  }
}

class Sheet extends Control {
  constructor({ tablet, ...rest }) { super(rest); this.tablet = tablet; }
  get away() { return !this.tablet.up; }
  describe() { return this.tablet.says(); }
  grab(p) { this.tablet.pressed(p.x, p.y, !p.touch); }
  drag() {}
  release() {}
  cancel() {}
  press() { this.tablet.toggle(); }
}

export function buildTablet({ look, P, stage, flight, ship, guide }) {
  const [lipY, lipZ] = LIP_AT, X = -DASH.w / 2 + 0.95, yaw = Math.atan2(-X, -lipZ);
  let up = false, chose = false, marks = [], shown = '', hint = null, offered = null, bound = null, spark = 0, t = 0, picked = null, leant = false;
  const cursor = { x: 0, y: 0, moved: false };

  // --- The lens: brass, on the padded lip, looking up ---------------------------------------------------------
  const base = look.group({ at: [X, lipY + 0.02, lipZ + 0.06], turn: [-Math.PI / 2 + 0.25, 0, 0] });
  look.mesh(S.turned([[0.34, 0], [0.34, 0.07], [0.27, 0.15], [0.2, 0.17], [0.2, 0.1]], 32), P.brass, { on: base });
  const glassPaint = look.paint('#12333a', { glowColour: '#9af2e4', gloss: 1 });
  const lens = look.mesh(S.turned([[0.2, 0.09], [0.15, 0.14], [0, 0.16]], 24), glassPaint, { on: base, cast: false });
  const glow = new Lamp(look, { mesh: lens, colour: '#7fd6cc', reach: 2.6, strength: 0.4, halo: 0.36, warm: 0.1, fade: 0.25, dark: 0.1 });

  // --- The sheet of light ---------------------------------------------------------------------------------------
  const root = new THREE.Group();
  root.position.set(X, lipY + 0.3, lipZ + 0.02);
  root.rotation.set(-0.07, yaw, 0, 'YXZ');
  look.halo.add(root);
  const stroke = (pen, r, width, colour) => { pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.lineWidth = width; pen.strokeStyle = colour; pen.stroke(); };
  const rim = () => Math.max(tuning.cabin.chartLy, tuning.ship.maxJumpLy + 1); // light-years at the chart's edge
  const map = printed(W, H, draw, { density: 170 });
  look.print.add(map);
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0), new THREE.MeshBasicMaterial({ color: '#04151a', transparent: true, opacity: 0.5, depthTest: false, depthWrite: false }));
  const light = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uReveal: { value: 0 }, uLevel: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: SHEET, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0), light);
  // What can be pressed: as much of the sheet as is showing.
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0), new THREE.MeshBasicMaterial());
  hit.visible = false;
  root.add(backing, sheet, hit);
  for (const m of [backing, sheet]) { m.frustumCulled = false; m.renderOrder = 5; }
  sheet.renderOrder = 6;
  // Small lights of their own, so that nothing has to be printed again as they move: the ring of her range,
  // and the hoop round whichever star a press would take.
  const chart = new THREE.Group();
  chart.position.set(0, H - CY, 0.002);
  root.add(chart);
  const lit = (size, paint) => {
    const print = printed(size, size, (pen) => { pen.translate(size / 2, size / 2); paint(pen); }, { density: 200 });
    look.print.add(print);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: print, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.renderOrder = 7; mesh.frustumCulled = false;
    chart.add(mesh);
    return mesh;
  };
  const ring = lit(2.1, (pen) => { stroke(pen, 1, 0.05, 'rgba(242,196,94,.35)'); stroke(pen, 1, 0.022, '#f6d27a'); });
  const hoop = lit(0.5, (pen) => { stroke(pen, 0.17, 0.05, 'rgba(230,255,250,.3)'); stroke(pen, 0.17, 0.022, PALE); });
  const reach = new Spring(0.5, { speed: 5, ratio: 0.7 }), raised = new Spring(0, { speed: 11, ratio: 0.82 });
  const pin = new THREE.Group();
  chart.add(pin);

  function draw(pen) {
    const rule = (y, a = 0.45) => { pen.globalAlpha = a; pen.line([[0.1, y], [W - 0.1, y]], 0.01, LIGHT); pen.globalAlpha = 1; };
    // Where she is bound. Through a jump it keeps the name it was set to; the flight has let go of its target by then.
    const to = flight.target ?? (flight.phase === 'jumping' ? bound : null);
    pen.text('TO', 0.12, 0.2, { ...LABEL, weight: 700, size: 0.1, align: 'left', fill: LIGHT });
    if (to) {
      pen.text(to.id === 'sun' ? 'HOME' : to.name.toUpperCase(), 0.36, 0.2, { ...LABEL, weight: 700, size: 0.15, align: 'left', fill: PALE, max: W - 1.2 });
      if (bound?.id === to.id) pen.text(`${bound.far.toFixed(1)} LY`, W - 0.12, 0.205, { ...NUM, size: 0.17, align: 'right', fill: LAMP.return });
    } else { pen.globalAlpha = 0.5; pen.line([[0.38, 0.2], [0.9, 0.2]], 0.014, LIGHT); pen.globalAlpha = 1; }
    rule(0.36);

    // The chart.
    pen.save();
    pen.translate(W / 2, CY);
    const chartLy = rim(), k = R / chartLy, here = flight.system;
    marks = planChart({ here, systems: flight.systems.values(), reach: flight.reach(), target: flight.target?.id ?? null, chartLy, radius: R, measure: (text) => pen.width(text, NAME) + 0.03, line: NAME.size });
    for (let ly = 2; ly <= chartLy; ly += 2) { pen.globalAlpha = ly % 4 ? 0.16 : 0.34; stroke(pen, Math.min(R, ly * k), ly % 4 ? 0.007 : 0.01, LIGHT); }
    pen.globalAlpha = 0.6; stroke(pen, R, 0.012, LIGHT);
    pen.globalAlpha = 0.5;
    for (let ly = 4; ly < chartLy; ly += 4) pen.text(String(ly), ly * k * 0.7071 + 0.012, ly * k * 0.7071 + 0.06, { ...NUM, size: 0.09, fill: LIGHT, align: 'left' });
    pen.globalAlpha = 1;
    const chosen = marks.find((m) => m.chosen), big = marks.filter((m) => m.lamp).length > 14 ? 0.6 : 1; // a crowded chart wants smaller lamps
    if (chosen) { pen.setLineDash([0.04, 0.035]); pen.line([[0, 0], [chosen.x, -chosen.y]], 0.014, PALE); pen.setLineDash([]); }
    for (const m of marks) {
      const x = m.x, y = -m.y, colour = LAMP[m.lamp];
      if (!colour) { pen.globalAlpha = 0.55; pen.disc(x, y, m.home ? 0.034 : 0.018, LIGHT); pen.globalAlpha = 1; }
      else {
        pen.globalAlpha = 0.3; pen.disc(x, y, 0.115 * big, colour);
        pen.globalAlpha = 0.6; pen.disc(x, y, 0.078 * big, colour);
        pen.globalAlpha = 1; pen.disc(x, y, 0.05 * Math.sqrt(big), colour); pen.disc(x - 0.008, y - 0.008, 0.016 * big, '#fff6dc');
      }
      if (m.home) { // a little house: the way back
        pen.beginPath(); pen.moveTo(x - 0.06, y - 0.004); pen.lineTo(x, y - 0.064); pen.lineTo(x + 0.06, y - 0.004);
        pen.lineWidth = 0.018; pen.strokeStyle = colour ?? LIGHT; pen.stroke();
      }
      if (m.chosen) { pen.beginPath(); pen.arc(x, y, 0.12, 0, 7); pen.lineWidth = 0.018; pen.strokeStyle = PALE; pen.stroke(); }
    }
    for (const m of marks) if (m.label) pen.text(m.name, m.label.x + 0.015, -(m.label.y + m.label.h / 2) + 0.008, { ...NAME, align: 'left', fill: m.chosen ? '#ffffff' : m.lamp ? PALE : LIGHT });
    // You.
    stroke(pen, 0.052, 0.016, PALE); pen.disc(0, 0, 0.02, PALE);
    pen.globalAlpha = 0.8; pen.text(here.name.toUpperCase(), 0, 0.15, { ...LABEL, size: 0.068, fill: LIGHT }); pen.globalAlpha = 1;
    pen.restore();

    // What the two colours mean.
    const key = { ...LABEL, weight: 600, size: 0.078, spacing: 0.04, align: 'left', fill: LIGHT };
    pen.disc(0.17, 2.89, 0.04, LAMP.return); pen.text('THERE AND BACK', 0.26, 2.895, key);
    pen.disc(1.36, 2.89, 0.04, LAMP.skim); pen.text('MUST REFUEL THERE', 1.45, 2.895, key);
    // The job. There is none yet.
    pen.globalAlpha = 0.5; pen.setLineDash([0.05, 0.04]); pen.strokeStyle = LIGHT; pen.lineWidth = 0.01; pen.strokeRect(0.1, 2.99, W - 0.2, 0.17); pen.setLineDash([]);
    pen.text('JOB', 0.18, 3.08, { ...LABEL, weight: 700, size: 0.08, align: 'left', fill: LIGHT }); pen.globalAlpha = 1;

    // The hint, at the foot, where it can show by itself.
    if (!hint) return;
    const wide = W - 0.26, head = { ...LABEL, weight: 700, size: 0.15, spacing: 0.05 }, red = '#ff8a6a';
    let k2 = 1, body = BODY, lines;
    for (; ; k2 -= 0.03) { // however long a star's name, all of it fits: the type is set smaller until it does
      head.size = 0.15 * Math.min(1, k2 + 0.1); body = { ...BODY, size: BODY.size * k2 };
      lines = pen.wrap(hint.text, wide, body);
      if ((lines.length <= 3 && pen.width(hint.title, head) <= wide && lines.every((l) => pen.width(l, body) <= wide)) || k2 < 0.6) break;
    }
    pen.text(hint.title, 0.13, H - FOOT + 0.18, { ...head, align: 'left', fill: hint.urgent ? red : PALE });
    lines.forEach((l, i) => pen.text(l, 0.13, H - FOOT + 0.39 + i * 0.152 * k2, { ...body, align: 'left', fill: LIGHT }));
  }

  const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), local = new THREE.Vector3();
  /** A place on the page, as a place on the chart; null if it is not on the sheet at all. */
  const onChart = (px, py) => {
    const box = stage.canvas.getBoundingClientRect();
    ray.setFromCamera(spot.set(((px - box.left) / box.width) * 2 - 1, 1 - ((py - box.top) / box.height) * 2), stage.camera);
    const found = ray.intersectObject(hit)[0];
    if (!found) return null;
    root.worldToLocal(local.copy(found.point));
    return { x: local.x, y: local.y - (H - CY) };
  };
  const litMarks = () => marks.filter((m) => m.lamp).sort((a, b) => a.ly - b.ly);
  const take = () => { picked = cursor.moved ? markAt(marks, cursor.x, cursor.y, SNAP) : null; };
  const where = (m) => { cursor.x = m.x; cursor.y = m.y; cursor.moved = true; picked = m; };

  const tablet = {
    get up() { return up; },
    get hint() { return hint; },
    /** The hint it is showing unasked, if any. */
    get offered() { return offered; },
    get marks() { return marks; },
    /** Whether it fell because a star was set, and not because it was put away. */
    get chose() { return chose; },
    /** The middle of the chart, on the page: where a hand is put that has come to use it. */
    middle() {
      if (!stage.short) return stage.hands.project(chart);
      const b = stage.canvas.getBoundingClientRect(); // on a small screen the head is on its way in to it, and that is where it will be
      return { x: b.left + b.width * 0.47, y: b.top + b.height * 0.41 };
    },
    /** Raises it, or lets it fall. */
    raise(on) {
      if (on === up || (on && flight.phase !== 'cruise')) return;
      up = on; shown = ''; if (on) chose = false;
      Object.assign(cursor, { x: 0, y: 0, moved: false }); picked = null;
      if (up && stage.short) { stage.lean({ body: face, distance: 5.5 * root.scale.y }); leant = true; } else if (leant) { stage.lean(null); leant = false; }
    },
    toggle() { tablet.raise(!up); },
    /** To the next lit star out, or the one before. */
    step(way) {
      const list = litMarks();
      if (!up || !list.length) return;
      const now = list.indexOf(picked ?? list.find((m) => m.chosen));
      where(list[now < 0 ? (way > 0 ? 0 : list.length - 1) : (now + way + list.length) % list.length]);
    },
    /** Sets her course for the star that has the mark, and falls away. False if there was nothing to set. */
    set() {
      if (!up || !picked) return false;
      flight.choose(picked.id);
      tablet.raise(false);
      chose = true;
      return true;
    },
    /** A finger, or a pointer, pressed here on the page. A pointer takes the star that is hooped, which may be a little way off. */
    pressed(px, py, points = false) {
      if (!up) return tablet.raise(true);
      const at = onChart(px, py), m = at && ((points && picked && Math.hypot(at.x - cursor.x, at.y - cursor.y) < 0.05 && picked) || markAt(marks, at.x, at.y, stage.short ? 0.3 : 0.22));
      if (m) { where(m); tablet.set(); } else if (!at || Math.hypot(at.x, at.y) > R) tablet.raise(false);
    },
    says: () => `${up ? 'raised' : 'down'}; ${flight.target ? `bound for ${flight.target.name}` : 'no course set'}; ${marks.filter((m) => m.lamp).length} in reach${hint ? `. ${hint.title}. ${hint.text}` : ''}`,
    /** Where a system's lamp is on the page, for tools and tests. */
    place(id) { const m = marks.find((k) => k.id === id); if (!m) return null; pin.position.set(m.x, m.y, 0); return stage.hands.project(pin); },
    /** What it shows, for tools and tests. `words` are those printed on the sheet, with where they are. */
    read: () => ({ up, raised: raised.value, shows: raised.value > 0.05, offered: offered && { id: offered.id, title: offered.title, text: offered.text }, hint: hint && { id: hint.id, title: hint.title, text: hint.text },
      picked: picked?.id ?? null, cursor: { ...cursor }, words: map.words, size: [W, H], foot: FOOT, ring: reach.value, level: light.uniforms.uLevel.value }),
    update(dt, s) {
      t += dt;
      if (guide) {
        guide.raised = up;
        const next = guide.step(dt);
        if (next.id !== hint?.id || next.title !== hint.title || next.text !== hint.text) { if (next.offer && next.id !== hint?.id) spark = 1; hint = next; shown = ''; }
        hint.offer = next.offer; hint.light = next.light;
      }
      const offer = !!hint?.offer && !up;
      if (offer && !offered) spark = 1;
      offered = offer ? hint : null;
      if (up && flight.phase !== 'cruise') tablet.raise(false);
      if (leant && !stage.leaningOn) { leant = false; if (up) tablet.raise(false); } // sat back by a press elsewhere

      if (flight.target && bound?.id !== flight.target.id) bound = { id: flight.target.id, name: flight.target.name, far: Math.hypot(...flight.target.position.map((v, i) => v - flight.system.position[i])) };
      if (flight.phase === 'cruise' && !flight.target) bound = null;
      const sign = `${flight.system.id}|${flight.target?.id}|${flight.phase}|${s.reach.map((x) => x.id + x.there[0]).join()}|${rim()}|${hint?.title}|${hint?.text}`;
      if (sign !== shown && (up || offer || raised.value > 0.01)) { shown = sign; map.redraw(); if (up) take(); }

      // A pointer over the sheet looks for the star nearest to it.
      const hover = stage.hands.hover;
      if (up && hover?.control === control.sheet) { const at = onChart(hover.x, hover.y); if (at && (at.x !== cursor.x || at.y !== cursor.y)) { const far = Math.max(1, Math.hypot(at.x, at.y) / R); Object.assign(cursor, { x: at.x / far, y: at.y / far, moved: true }); take(); } }

      const scale = stage.short ? 1.6 : 1;
      raised.target = up ? 1 : offer ? (FOOT + 0.02) / H : 0;
      if (s.calm) raised.set(raised.target); else raised.update(dt);
      const show = clamp(raised.value, 0, 1), moving = !raised.settled || spark > 0;
      spark = Math.max(0, spark - dt / 0.9);
      // A soft flicker as it comes, and a breath of one always: it is light, not paper.
      const flicker = s.calm ? 1 : (1 - 0.55 * spark * (0.5 + 0.5 * Math.sin(t * 61) * Math.sin(t * 23))) * (0.95 + 0.05 * wander(t * 7, 5, 3));
      light.uniforms.uReveal.value = show;
      light.uniforms.uLevel.value = (up ? 1.05 : 0.9) * flicker * (0.35 + 0.65 * s.power);
      root.visible = show > 0.004;
      backing.scale.y = hit.scale.y = Math.max(0.001, show);
      backing.material.opacity = (up ? 0.5 : 0.62) * Math.min(1, show * 6);
      if (root.scale.x !== scale) root.scale.setScalar(scale);
      root.updateMatrixWorld(true);

      reach.target = (Math.min(s.r.rangeLy, rim()) / rim()) * R;
      if (s.calm || !root.visible) reach.set(reach.target); else reach.update(dt);
      ring.scale.setScalar(Math.max(0.02, reach.value));
      const chartShows = show > (H - CY - R * 0.2) / H;
      ring.visible = show > (H - CY + reach.value) / H; // only once the sheet has risen past it
      hoop.visible = up && chartShows && !!picked;
      if (picked) { hoop.position.set(picked.x, picked.y, 0); hoop.scale.setScalar(1 + 0.08 * Math.sin(t * 7)); }
      for (const m of [ring, hoop]) m.material.opacity = light.uniforms.uLevel.value;

      glow.update(dt, (0.12 + 0.88 * show + (offer ? 0.15 : 0)) * flicker * s.power);
      control.lens.hint = hint?.offer && hint.light === 'tablet' && !up ? 1 : 0;
      return moving || (up && !reach.settled);
    },
  };
  // Something for the head to lean in to, on a small screen: the middle of the sheet, facing the seat.
  const face = new THREE.Group();
  face.position.set(0, H / 2, 0);
  root.add(face);
  const control = {
    lens: stage.hands.add(new Lens({ name: 'Tablet: the chart, and what to do next', body: base, tablet })),
    sheet: stage.hands.add(new Sheet({ name: 'Chart: press a lit star', body: sheet, hit, tablet })),
  };
  root.updateMatrixWorld(true);
  return Object.assign(tablet, { control, root, lens: base });
}
