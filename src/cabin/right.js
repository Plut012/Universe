// Right is what she has found: a great window to find it through, and under it the survey station.
//
//   The window   the best view aboard. On a pass, roll her until the world is out of it.
//   The cans     one for each world whose recording is aboard: its colours, its name, and a ring of beads as full as the best
//                film is good. They are what would be lost with her. In port they go ashore, and the rack is empty.
//   The viewer   the film from the last pass, sixteen frames: true pictures of the ground, as bright as each was good.
//   The book     where she has been, and on the facing page what is safe ashore. Only what has really happened is in it.
//   The rest     a clock on Universal Time, the loudspeaker, and this ship's own mug and cactus.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import * as S from '../look/shapes.js';
import { Page } from '../controls/key.js';
import { Spring } from '../controls/motion.js';
import { PAINTS } from '../space/planet.js';
import { FRAMES } from '../world/flight.js';
import { WORLD_FACTS } from '../world/world-facts.js';
import { Film } from './film.js';
import { C, LABEL, NUM, holed, metal, plate, toggle } from './kit.js';
import { WALL } from './shell.js';

const CANS = 10, R = 0.33;
/** What in a picture was never measured, by kind of world: the painters in src/space/planet.js say the same at more length. */
const IMAGINED = { mars: 'FACE MEASURED', bare: 'SMALL CRATERS IMAGINED', pluto: 'SMALL CRATERS IMAGINED' };
const byName = (id) => Object.keys(WORLD_FACTS).find((n) => n.toLowerCase() === id) ?? id;
const css = ([r, g, b]) => `rgb(${[r, g, b].map((v) => Math.round(v * 255))})`;

export function buildRight({ look, P, stage, sound, flight, sky, ledger }, on, log) {
  const desk = look.group({ on, at: [0.8, -2.58, -9.57], turn: [-0.44, 0, 0] }); // clear of the forward dash, where the bays meet
  look.mesh(S.slab(9.7, 3.6, 0.5, 0.1), P.panelDark, { on: desk, at: [0, -0.1, -0.5] });
  look.mesh(S.face(9.6, 3.5), look.paint('#ffffff', { gloss: 0.12, print: printed(9.6, 3.5, (pen, w, h) => metal(pen, w, h, 17, C.panelDark), { density: 90 }) }), { on: desk, at: [0, -0.1, 0.004], cast: false });
  const top = 0.12, W = 9.1, H = 2.5, cx = W / 2, cy = H / 2, FX = -2.36, VX = 0.98, BX = 3.25;
  const word = (pen, text, x, y, how) => pen.text(text, cx + x, cy - y, { ...LABEL, weight: 700, size: 0.13, fill: C.engraved, ...how });
  const canAt = (i) => [FX + ((i % 5) - 2) * 0.79, 0.4 - Math.floor(i / 5) * 0.88];
  const panel = plate(look, desk, { w: W, h: H, at: [0, 0.05, 0], colour: C.panel, seed: 23, worn: 0.15, screws: P.steel, density: 150, art: (pen) => {
    word(pen, 'RECORDINGS', FX, 1.06, { size: 0.14 });
    for (const x of [-0.2, 2.13]) { pen.globalAlpha = 0.5; pen.line([[cx + x, 0.2], [cx + x, H - 0.2]], 0.012, C.engraved); pen.globalAlpha = 1; }
    // The wells the cans sit in.
    for (let i = 0; i < CANS; i++) { const [x, y] = canAt(i); pen.disc(cx + x, cy - y, R + 0.05, '#1c2422'); pen.disc(cx + x, cy - y, R + 0.015, '#2a3431'); pen.disc(cx + x, cy - y, 0.05, '#151b1a'); }
  } });

  // --- The cans -------------------------------------------------------------------------------------------------------
  const cans = Array.from({ length: CANS }, (_, i) => {
    const [x, y] = canAt(i), g = look.group({ on: panel, at: [x, y, top] }), can = { g, of: null, best: 0, passes: 0, in: new Spring(0, { speed: 9, ratio: 0.6 }) };
    look.mesh(S.turned([[R, 0], [R, 0.2], [R - 0.03, 0.23], [0, 0.23]], 36), P.steel, { on: g });
    can.print = printed(R * 2, R * 2, (pen, w) => {
      const m = w / 2, paint = PAINTS[byName(can.of)];
      pen.fillStyle = '#cfc9b8'; pen.fillRect(0, 0, w, w);
      if (!can.of) return;
      pen.beginPath(); pen.arc(m, m, R * 0.62, 0, 7); pen.fillStyle = css(paint?.body ?? [0.6, 0.6, 0.6]); pen.fill();
      pen.beginPath(); pen.arc(m, m, R * 0.62, 0.35, 0.35 + Math.PI); pen.fillStyle = css(paint?.limb ?? [0.4, 0.4, 0.4]); pen.globalAlpha = 0.55; pen.fill(); pen.globalAlpha = 1;
      for (let k = 0; k < FRAMES; k++) { const a = (k / FRAMES) * 6.2832, full = k < Math.round(can.best * FRAMES); pen.disc(m + Math.sin(a) * R * 0.8, m - Math.cos(a) * R * 0.8, full ? 0.026 : 0.012, full ? '#b8481f' : '#8d8674'); }
      pen.fillStyle = 'rgba(28,20,16,.78)'; pen.fillRect(0.03, m - 0.062, w - 0.06, 0.124);
      pen.text(byName(can.of).toUpperCase(), m, m + 0.006, { ...NUM, size: 0.112, fill: C.bone, max: w - 0.1 });
    }, { density: 260 });
    look.mesh(S.discFace(R - 0.03, 36), look.paint('#ffffff', { gloss: 0.3, print: can.print }), { on: g, at: [0, 0, 0.234], cast: false });
    g.visible = false;
    return can;
  });

  // --- The viewer: sixteen frames, lit from behind ------------------------------------------------------------------
  const film = new Film(stage.renderer, sky), F = 0.5, viewer = look.group({ on: panel, at: [VX, -0.02, top] });
  look.mesh(S.cut(holed(S.roundedRect(4 * F + 0.2, 4 * F + 0.4, 0.08), S.roundedHole(4 * F + 0.06, 4 * F + 0.26, 0.04)), 0.12, 0.035), P.soot, { on: viewer });
  const bed = look.mesh(S.face(4 * F + 0.08, 4 * F + 0.28), look.paint('#16120f', { flat: 0.6 }), { on: viewer, at: [0, 0, 0.012], cast: false });
  let caption = ['', ''];
  const says = printed(4 * F, 0.17, (pen, w, h) => {
    pen.fillStyle = '#16120f'; pen.fillRect(0, 0, w, h);
    pen.text(caption[0], 0.04, h / 2, { ...LABEL, weight: 700, size: 0.105, align: 'left', fill: C.lit }); pen.text(caption[1], w - 0.04, h / 2, { ...NUM, size: 0.09, align: 'right', fill: '#a8906a' });
  }, { density: 260 });
  const saysPaint = look.paint('#ffffff', { flat: 0.8, print: says });
  look.mesh(S.face(4 * F, 0.17), saysPaint, { on: viewer, at: [0, 2 * F + 0.01, 0.02], cast: false });
  const frames = Array.from({ length: FRAMES }, (_, i) => {
    const [u, v, w] = Film.place(i), g = new THREE.PlaneGeometry(F - 0.035, F - 0.035), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u + uv.getX(k) * w, v + uv.getY(k) * w);
    const paint = look.paint('#000000', { flat: 1, print: film.target.texture });
    look.mesh(g, paint, { on: viewer, at: [(i % 4 - 1.5) * F, (1.5 - Math.floor(i / 4)) * F - 0.1, 0.02], cast: false });
    return paint;
  });
  look.print.delete(film.target.texture); // the film sees to its own
  const table = stage.hands.add(new Page({ name: 'Film from the last pass', stage, body: bed, hit: viewer, distance: 3.1,
    describe: () => (film.of ? `${byName(film.of)}: ${film.count} of ${FRAMES} frames` : 'no film yet') }));

  // --- The book: where she has been, and what is safe ashore ---------------------------------------------------------
  const BW = 1.12, BH = 2.16, book = look.group({ on: panel, at: [BX, 0, top] });
  look.mesh(S.slab(BW * 2 + 0.1, BH + 0.1, 0.07, 0.05, 0.02), look.paint('#27403f'), { on: book });
  const ink = '#2a2f55', red = '#8a3a22', ROWS = 9, script = { font: 'Grand Hotel', size: 0.165, fill: ink };
  const pages = printed(BW * 2, BH, (pen, w, h) => {
    pen.fillStyle = C.paper; pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#d8c79c'; pen.fillRect(BW - 0.02, 0, 0.04, h);
    for (const x of [0, BW]) for (let y = 0.44; y < h - 0.05; y += 0.185) pen.line([[x + 0.07, y], [x + BW - 0.07, y]], 0.005, '#c9b98e');
    const head = { ...LABEL, weight: 700, size: 0.1, align: 'left', fill: red }, small = { ...LABEL, weight: 600, size: 0.055, fill: red };
    pen.text('SHIP’S LOG', 0.08, 0.13, head); pen.text('PLACE', 0.26, 0.26, { ...small, align: 'left' }); pen.text('LIGHT-YEARS', BW - 0.08, 0.26, { ...small, align: 'right' });
    const shown = log.slice(-ROWS);
    shown.forEach((e, i) => {
      const y = 0.37 + i * 0.185;
      pen.text(String(log.length - shown.length + i + 1), 0.08, y, { ...NUM, size: 0.1, align: 'left', fill: red });
      pen.text(e.name, 0.26, y - 0.01, { ...script, align: 'left', max: BW - 0.72 });
      pen.text(e.note ?? e.ly.toFixed(1), BW - 0.08, y - 0.01, { ...script, size: 0.145, align: 'right', max: 0.42 });
    });
    pen.text('SURVEY', BW + 0.08, 0.13, head); pen.text('SAFE ASHORE', BW * 2 - 0.08, 0.13, { ...small, align: 'right' }); pen.text('WORLD', BW + 0.08, 0.26, { ...small, align: 'left' }); pen.text('BEST FILM', BW * 2 - 0.08, 0.26, { ...small, align: 'right' });
    Object.entries(ledger?.ashore ?? {}).slice(0, ROWS).forEach(([id, { best }], i) => {
      const y = 0.37 + i * 0.185, n = Math.round(best * 10);
      pen.text(byName(id), BW + 0.08, y - 0.01, { ...script, align: 'left' });
      for (let k = 0; k < 10; k++) pen.disc(BW * 2 - 0.08 - (9 - k) * 0.055, y, k < n ? 0.02 : 0.008, k < n ? red : '#a8977a');
    });
  }, { density: 330 });
  const leaf = look.mesh(S.face(BW * 2, BH, 0.02), look.paint('#ffffff', { print: pages }), { on: book, at: [0, 0, 0.075], cast: false });
  const page = stage.hands.add(new Page({ name: 'Ship’s log', stage, body: leaf, hit: book, distance: 2.9,
    describe: () => [...log.map((e, i) => `${i + 1}: ${e.name}${e.note ? `, ${e.note}` : `, ${e.ly.toFixed(1)} light-years`}`), ...Object.entries(ledger?.ashore ?? {}).map(([id, { best }]) => `${byName(id)}, safe ashore, ${Math.round(best * 100)} in a hundred`)].join('; ') }));

  // --- On the sill: a mug, and a cactus that has been everywhere you have ---------------------------------------------
  const mug = look.group({ on, at: [0.1, -1.3, -10.9], turn: [0, 0.6, 0] });
  look.mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.6, 24), look.paint(C.teal, { gloss: 0.7 }), { on: mug, at: [0, 0.3, 0] });
  look.mesh(new THREE.CylinderGeometry(0.305, 0.3, 0.14, 24), P.cream, { on: mug, at: [0, 0.38, 0] });
  look.mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), look.paint('#3a2216'), { on: mug, at: [0, 0.575, 0], cast: false });
  look.mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 16, Math.PI).rotateZ(-Math.PI / 2), look.paint(C.teal, { gloss: 0.7 }), { on: mug, at: [0.29, 0.3, 0] });
  const pot = look.group({ on, at: [4.15, -1.3, -11.0] });
  look.mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.5, 20), look.paint('#b8583a'), { on: pot, at: [0, 0.25, 0] });
  const cactus = look.group({ on: pot, at: [0, 0.5, 0] });
  const green = look.paint('#5f9a62');
  look.mesh(new THREE.CapsuleGeometry(0.24, 0.55, 6, 12), green, { on: cactus, at: [0, 0.45, 0] });
  look.mesh(new THREE.CapsuleGeometry(0.12, 0.25, 5, 10), green, { on: cactus, at: [0.3, 0.5, 0], turn: [0, 0, -0.5] });
  look.mesh(new THREE.SphereGeometry(0.1, 10, 8), look.paint('#f08aa0'), { on: cactus, at: [-0.05, 1.0, 0.08] });

  // --- On the wall abaft the window: a loudspeaker, with the switch that shuts it up, and the ship's clock --------------
  const AX = 6.25, speaker = look.group({ on, at: [AX, 0.9, -WALL + 0.8] });
  look.mesh(S.slab(1.5, 1.9, 0.14, 0.08, 0.04), P.panel, { on: speaker });
  look.mesh(S.ring(0.6, 0.5, 0.1, 0.03, 40), P.soot, { on: speaker, at: [0, 0.27, 0.14] });
  look.mesh(S.discFace(0.51, 40), look.paint('#ffffff', { print: printed(1.02, 1.02, (pen, w, h) => {
    pen.fillStyle = '#2c3431'; pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) pen.disc(0.05 + i * 0.077 + (j % 2) * 0.038, 0.05 + j * 0.077, 0.021, '#0f1413');
  }) }), { on: speaker, at: [0, 0.27, 0.15], cast: false });
  look.mesh(S.face(0.7, 0.2), look.paint('#ffffff', { decal: true, print: printed(0.7, 0.2, (pen) => pen.text('SOUND', 0.35, 0.11, { ...LABEL, weight: 700, size: 0.15, fill: C.engraved })) }), { on: speaker, at: [-0.28, -0.68, 0.146], cast: false });
  const quiet = sound && toggle(look, P, stage.hands, speaker, { at: [0.36, -0.62, 0.14], name: 'Sound', start: sound.on ? 1 : 0, words: ['off', 'on'], size: 0.62, onThrow: (v) => sound.set(!!v) });
  const clock = look.group({ on, at: [AX, 2.95, -WALL + 0.8] }), CR = 0.62;
  look.mesh(S.turned([[CR + 0.1, 0], [CR + 0.1, 0.16], [CR + 0.05, 0.24], [CR, 0.24], [CR, 0.1]], 48), P.soot, { on: clock });
  look.mesh(S.discFace(CR + 0.01), look.paint('#ffffff', { print: printed(CR * 2, CR * 2, (pen, w) => {
    const k = CR / 0.72; pen.fillStyle = C.glass; pen.fillRect(0, 0, w, w); pen.translate(w / 2, w / 2);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.2832, far = (i % 5 ? 0.64 : 0.57) * k; pen.line([[Math.sin(a) * 0.68 * k, -Math.cos(a) * 0.68 * k], [Math.sin(a) * far, -Math.cos(a) * far]], i % 5 ? 0.01 : 0.026, C.lit); }
    for (let i = 3; i <= 12; i += 3) { const a = (i / 12) * 6.2832; pen.text(String(i), Math.sin(a) * 0.36, -Math.cos(a) * 0.36, { ...NUM, size: 0.2, fill: C.bone }); }
    pen.text('UT', 0, 0.19, { ...LABEL, weight: 700, size: 0.09, fill: C.lit });
  }) }), { on: clock, at: [0, 0, 0.1], cast: false });
  const hand = (l, w, colour, z) => { const h = look.group({ on: clock, at: [0, 0, z] }); look.mesh(S.cut(S.polygon([[-w, -0.1], [w, -0.1], [w * 0.5, l], [-w * 0.5, l]]), 0.015, 0), look.paint(colour, { flat: 0.5 }), { on: h, cast: false }); return h; };
  const hour = hand(0.3, 0.03, C.bone, 0.13), minute = hand(0.47, 0.022, C.bone, 0.15), second = hand(0.51, 0.01, C.red, 0.17);

  let entries = '', tick = -1;
  const glow = look.lamp(look.group({ on: panel, at: [0.4, 0.2, 1.2] }), C.amber, 3.6);
  return {
    parts: { log: page, film: table, ...(quiet && { sound: quiet }) }, cactus, film,
    /** What the station shows, for tools and tests. */
    read: () => ({ cans: cans.filter((c) => c.of).map(({ of, best, passes }) => ({ of, best, passes })), film: { of: film.of, count: film.count, taken: film.taken.filter((t) => t > 0).length, bright: frames.map((p) => p.uniforms.uColour.value.r) }, caption }),
    update(dt, s) {
      let moving = false;
      if (quiet && !quiet.held && quiet.state !== (sound.on ? 1 : 0)) { quiet.state = sound.on ? 1 : 0; quiet.spring.target = quiet.state; }
      const ashore = Object.entries(ledger?.ashore ?? {}), sign = `${log.length}|${ashore.map(([id, { best }]) => id + best.toFixed(2))}`;
      if (entries !== sign) { entries = sign; pages.redraw(); }

      // A can comes up out of its well when there is something in it, and goes down when it has gone ashore, or with her.
      const aboard = Object.entries(ledger?.aboard ?? {});
      for (const can of cans) if (can.of && !(can.of in (ledger?.aboard ?? {}))) { can.of = null; can.in.target = 0; }
      for (const [id, { best, passes }] of aboard) {
        const can = cans.find((c) => c.of === id) ?? cans.find((c) => !c.of && c.in.value < 0.02);
        if (!can || (can.of === id && can.best === best && can.passes === passes)) continue;
        Object.assign(can, { of: id, best, passes }); can.in.target = 1; can.print.redraw();
      }
      for (const { g, in: up } of cans) { const v = up.update(dt); g.visible = v > 0.02; g.position.z = top - 0.3 + 0.3 * v; if (!up.settled) moving = true; }

      if (film.update(dt, flight) || film.of !== caption.of) {
        const name = film.of ? byName(film.of) : null, kind = WORLD_FACTS[name]?.kind;
        const next = name ? [name.toUpperCase(), IMAGINED[kind] ?? 'CLOUDS IMAGINED'] : ['', ''];
        if (next[0] !== caption[0]) { caption = next; says.redraw(); }
        caption.of = film.of;
      }
      saysPaint.uniforms.uFlat.value = 0.2 + 0.7 * s.power;
      frames.forEach((paint, i) => paint.uniforms.uColour.value.setScalar(film.taken[i] ? (0.25 + 0.85 * film.good[i] ** 0.7) * (0.3 + 0.7 * s.power) : 0));
      glow(0.3 * s.power);

      const now = new Date(), sec = now.getUTCSeconds(), m = now.getUTCMinutes() + sec / 60, h = now.getUTCHours() + m / 60;
      hour.rotation.z = -(h / 12) * 6.2832; minute.rotation.z = -(m / 60) * 6.2832;
      second.rotation.z = -((sec + Math.min(1, now.getUTCMilliseconds() / 70) - 1) / 60) * 6.2832;
      cactus.rotation.z = s.swing.x * 0.12 + s.tremble(31) * 0.6; // it nods as she turns
      const ticked = sec !== tick; tick = sec;
      return moving || ticked || Math.abs(s.swing.x) + Math.abs(s.swing.y) > 0.002;
    },
    dispose() { film.dispose(); },
  };
}
