// The hologram: the ship's own projector, and the small universe of light it throws over the dash.
//
//   const holo = buildHologram({ look, stage, flight, ship, ledger, journal });   // once, after the cabin is made
//   holo.update(dt);                                                             // every frame, after the cabin's own update
//
// WHAT IT IS   One model of everything, with her at its middle, at one scale at a time (src/holo/plan.js): the worlds round the star
//              she is at, the systems near by, the catalogue's stars beyond, the galaxy. Nothing in it is bent, and at rest it lies as the
//              sky lies: what is to the left in it is to the left outside, whichever way she is turned. Its floor is the plane of the
//              Milky Way, with one spoke plainer than the rest: the way to the middle of the galaxy.
// WHOSE IT IS  It starts all but dark. A star she has been to burns in its own colour (src/world/journal.js); every leg she has flown
//              is a thread; a world she has recorded hangs by its star as a painted bead, finer for a better pass (src/world/ledger.js).
//              Stars she can jump to wear a lamp: amber there and back, red if she must refuel there. The soft ball is how far she jumps.
// THE HAND     Point: the star swells and says its name. Press: her course is set. Drag: it turns, so that two stars in
//              one place come apart; let go, it waits while the hand goes on pointing (`letGo`), and then swings back into line.
//              Wheel: nearer and farther. Its rim is a ring: twist that to do the same, stretch it to pull the whole thing larger, until
//              it stands all round the seat with every star over its own star in the window; push it in and it goes back in the lens.
//              Keys, when the hand is on it: left and right go from star to star, up and down lean back and in, [ and ] make it smaller
//              and larger, Shift with an arrow turns it, Enter sets, Home puts it as it first came up.
// TRUE         every place and every length, at every scale (src/holo/atlas.js says where each comes from).
// DRAWN AS A GUESS   whatever is dotted: an arm of the galaxy past its last measured place, the bar, the orbit of a world round another
//              star (its size is known, how it lies is not, so its ring always faces whoever looks).
// INVENTED     the light itself, its grain and flicker, the glass, the hum.
//
// For the pilot (src/pilot.js) it answers as the tablet does: `up` while the hand is on it, `raise`, `toggle`, `set`, `step`, `middle`, `chose`.
import * as THREE from 'three';
import { Control } from '../controls/control.js';
import { Spring } from '../controls/motion.js';
import { wander } from '../world/random.js';
import { HOME } from '../world/systems.js';
import { PAINTS } from '../space/planet.js';
import { seatView } from '../cabin/seat.js';
import { DASH, LIP_AT } from '../cabin/shell.js';
import { tuning } from '../tuning.js';
import { makeAtlas } from './atlas.js';
import { RESTS, SPAN, lengthText, pickAt, placeNames, ringsFor, shows } from './plan.js';
import { Beads, Beam, Bubble, Floor, Glass, KIND, Lines, Motes, Names, SkyDust, sharedLight } from './draw.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const LAMP = { return: rgb('#ffb545'), skim: rgb('#ff5038') };

/** Two ways for it to look. They differ in the light and in how depth is told, and in nothing that is true. */
export const TAKES = {
  // Sea-green light: every star stands on the floor on a stalk, plain above it and dotted below.
  lantern: { light: '#9fefe1', pale: '#e4fffa', floor: '#5fd8c6', warm: '#ffc86a', gold: '#ffe2a0', dark: 1, stalks: 1, sweep: 0 },
  // An amber tube: no stalks; a sheet of light goes through it from front to back, and each star flares as it is passed.
  scope: { light: '#ffc978', pale: '#fff0d0', floor: '#d99a3e', warm: '#fff0c4', gold: '#ffffff', dark: 1, stalks: 0, sweep: 1 },
};

class Globe extends Control {
  constructor({ holo, ...rest }) { super({ cursor: 'grab', ...rest }); this.holo = holo; }
  get away() { return !this.holo.raised; }
  describe() { return this.holo.says(); }
  grab(p) { this.holo.grabbed(p); }
  drag(p) { this.holo.dragged(p); }
  release() { this.holo.released(false); }
  cancel() { this.holo.released(true); }
  wheel(steps, fine) { this.holo.wheeled(steps, fine); }
  key(name, fine, down) { return this.holo.key(name, down, fine); }
  press() { if (!this.holo.set()) this.holo.toggle(); }
}

export function buildHologram({ look, stage, flight, ship, ledger = null, journal = null, lens = null, take = 'lantern' }) {
  const T = () => tuning.holo, camera = stage.camera, atlas = makeAtlas({ flight, stars: stage.stars });
  let style = TAKES[take] ?? TAKES.lantern;
  const shared = sharedLight();

  // --- Where it stands -----------------------------------------------------------------------------------------------------------
  const lensAt = lens ? lens.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(-DASH.w / 2 + 0.95, LIP_AT[0] + 0.02, LIP_AT[1] + 0.06);
  const small = lensAt.clone().add(new THREE.Vector3(0.3, 2.32, 0.2)), over = new THREE.Vector3(0, -0.9, -5.6); // over the lens, and over the middle of the dash on its way to the seat
  const root = new THREE.Group(), model = new THREE.Group(), floorHold = new THREE.Group();
  look.halo.add(root); root.add(model); model.add(floorHold);
  root.visible = false;
  // The floor's own +X is the way to the middle of the galaxy, and its +Z the galaxy's north.
  floorHold.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...atlas.axes.centre), new THREE.Vector3(...atlas.axes.turns), new THREE.Vector3(...atlas.axes.pole)));

  const floor = new Floor(shared), bubble = new Bubble(shared), glass = new Glass(shared), beam = new Beam(shared);
  const motes = new Motes(shared, 700), beads = new Beads(shared, 48), lines = new Lines(shared, 2600), names = new Names(shared, look.halo);
  const dust = new SkyDust(shared, atlas.sky);
  floorHold.add(floor.mesh); model.add(bubble.mesh, lines.mesh, dust.points, motes.points, beads.points); root.add(glass.mesh, glass.dark); look.halo.add(beam.mesh);
  // Stalks for the stars that are plain to the eye from home: enough to see the constellations come apart, and no forest.
  const plain = [];
  for (let i = 0; i < atlas.sky.count; i++) {
    if (atlas.sky.hidden[i]) continue;
    const p = [0, 1, 2].map((k) => atlas.sky.positions[i * 3 + k]), mag = atlas.sky.absolute[i] + 5 * Math.log10(Math.hypot(...p) / 32.6156);
    if (mag < 3.3) plain.push({ p, mag, tint: [0, 1, 2].map((k) => atlas.sky.tints[i * 3 + k]) });
  }
  const skyStalks = new Lines(shared, plain.length, { space: 'sky', stalks: true, fixed: true, order: 12 });
  for (const s of plain) skyStalks.add(s.p, s.p, s.tint, clamp(0.5 - 0.1 * s.mag, 0.14, 0.6), 1);
  skyStalks.end(); skyStalks.uniforms.uFloor.value.set(...atlas.axes.pole);
  // The galaxy: its arms, plain where they are measured and dotted where they are carried on, the bar, and the way to its middle.
  const galaxy = new Lines(shared, 1200, { space: 'sky', fixed: true, order: 12 });
  const armAt = new Map();
  model.add(skyStalks.mesh, galaxy.mesh);
  function drawGalaxy() {
    const colour = rgb(style.light), warm = rgb(style.warm);
    galaxy.begin();
    for (const arm of atlas.arms) {
      for (let i = 1; i < arm.path.length; i++) {
        const a = arm.path[i - 1], b = arm.path[i], sure = a.measured && b.measured;
        // Past the last measurement it thins out to nothing: nobody knows.
        const out = sure ? 1 : clamp(1 - Math.min(Math.abs(a.beta - arm.path.find((p) => p.measured).beta), Math.abs(a.beta - arm.path.findLast((p) => p.measured).beta)) / 70);
        if (sure) galaxy.add(a.at, b.at, colour, 0.2, 7);
        galaxy.add(a.at, b.at, colour, sure ? 0.95 : 0.5 * out, sure ? 2 : 1.3, sure ? 0 : 3, 5);
      }
      const known = arm.path.filter((p) => p.measured);
      armAt.set(arm.name, known[known.length >> 1].at);
    }
    galaxy.add(atlas.middle.bar[0], atlas.middle.bar[1], warm, 0.7, 2.4, 5, 4);
    galaxy.end();
  }
  drawGalaxy();
  const lamp = { group: look.group(), lens: look.group({ at: lensAt.toArray() }) };
  const light = look.lamp(lamp.group, style.light, 5), lensLight = look.lamp(lamp.lens, style.light, 2.6), ownLamp = look.lamps.at(-2), lightTint = ownLamp.tint, lensTint = look.lamps.at(-1).tint;
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  hit.visible = false; hit.position.set(0, -900, 0); hit.scale.setScalar(1e-4);
  look.halo.add(hit);

  // --- Its state -----------------------------------------------------------------------------------------------------------------
  let raised = false, hand = false, chose = false, show = 0, age = 0, t = 0, level = 0, picked = null, target = null, denied = 0, wheelIdle = 9, ticked = 0, spots = [], labels = [], rests = [], reach = [], reachIn = 0, things = new Map(), here = [0, 0, 0], held = null, pinch = 0, closing = false, sweep = 0, tally = { threads: 0, stars: 0, specks: 0, beads: 0 };
  const zoom = new Spring(1, { speed: 7, ratio: 0.9 }), grow = new Spring(0, { speed: 6, ratio: 0.85 }), swell = new Spring(0, { speed: 16, ratio: 0.55 });
  const turn = { w: new THREE.Vector3(), v: new THREE.Vector3(), key: new THREE.Vector3(), goal: new THREE.Vector3(), wait: 0 }, before = new Map();
  const C = small.clone(), q = { sky: new THREE.Quaternion(), turn: new THREE.Quaternion(), all: new THREE.Quaternion(), inv: new THREE.Quaternion(), nose: new THREE.Quaternion() }, v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  let R = 1.3, away = 9.3, hitR = 1.5;
  const seen = { x: null, y: null, keys: false };
  const page = () => stage.canvas.getBoundingClientRect();
  const hum = stage.sound.voice({ kind: 'sine', pitch: 100, parts: [1, 2.005, 3.01, 4.02], filter: ['lowpass', 420, 0.7] }), hiss = stage.sound.voice({ kind: 'hiss', filter: ['bandpass', 5200, 0.6] });
  if (stage.sound.context) { hum.build(); hiss.build(); }
  const tick = (pitch = 1900, loud = 0.05) => stage.sound.hit({ pitch, decay: 0.018, loud, noise: 0.5, cut: 4200 });

  /** The spans it settles at: the worlds here (if there are any), her own reach, the stars beyond, the galaxy. */
  function findRests() {
    const { placed, claims } = atlas.worldsOf(atlas.system(flight.system.id), flight.day), star = flight.system.position;
    const far = Math.max(0, ...placed.map((w) => Math.hypot(...minus(w.at, here))), ...claims.map((c) => c.ly + Math.hypot(...minus(star, here))));
    rests = [far > 0 ? clamp(far * 1.18, SPAN.least, 0.01) : null, clamp(ship.readings.rangeLy > 0.5 ? ship.readings.rangeLy * 1.32 : tuning.ship.maxJumpLy * 1.32, 5, 40), RESTS.beyond, RESTS.galaxy].filter(Boolean).map(Math.log10);
    return rests;
  }
  const nearRest = () => rests.at(-3);

  // --- Where things are ----------------------------------------------------------------------------------------------------------
  /** A place in light-years from the Sun, as a place in the hologram: 1 is its rim. */
  const local = (at, span) => [(at[0] - here[0]) / span, (at[1] - here[1]) / span, (at[2] - here[2]) / span];
  /** A place in the hologram, as one in the cabin. */
  const inCabin = (p, out = v3) => out.set(p[0], p[1], p[2]).applyQuaternion(q.all).multiplyScalar(R).add(C);
  /** A place in the hologram, on the page: { x, y } in CSS pixels, `ahead` false if it is behind the eye. */
  function onPage(p, box = page()) {
    const w = inCabin(p, v4), ahead = w.clone().applyMatrix4(camera.matrixWorldInverse).z < -0.35;
    w.project(camera);
    return { x: box.left + ((w.x + 1) / 2) * box.width, y: box.top + ((1 - w.y) / 2) * box.height, ahead };
  }
  /** A step of so many pixels on the page from `p`, as a step in the hologram. */
  function aside(p, dx, dy) {
    const w = inCabin(p, v4), far = w.distanceTo(camera.position), k = (2 * far * Math.tan((camera.fov * Math.PI) / 360)) / page().height / R;
    const step = new THREE.Vector3(dx * k, -dy * k, 0).applyQuaternion(camera.quaternion).applyQuaternion(q.inv);
    return [p[0] + step.x, p[1] + step.y, p[2] + step.z];
  }
  const middleOnPage = () => { const b = page(); if (grow.value > 0.62) return { x: b.left + b.width / 2, y: b.top + b.height * 0.45, r: Math.min(b.width, b.height) }; const c = onPage([0, 0, 0], b), per = b.height / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.max(0.5, away); return { x: c.x, y: c.y, r: R * per }; };

  function place() {
    const g = clamp(grow.value), k = T(), bow = stage.short ? 0.35 : 0;
    const gg = clamp(g + bow * (1 - g)), a = (1 - gg) * (1 - gg), b = 2 * gg * (1 - gg), c = gg * gg;
    C.set(small.x * a + over.x * b + camera.position.x * c, small.y * a + over.y * b + camera.position.y * c, small.z * a + over.z * b + camera.position.z * c);
    R = k.small * (k.full / k.small) ** gg;
    away = C.distanceTo(camera.position);
    // What the seat's heading is to the sky, undone: so that it lies as the sky lies.
    const [x, y, z, w] = seatView(flight.view).heading;
    q.sky.set(-x, -y, -z, w);
    const angle = turn.w.length();
    if (angle > 1e-6) q.turn.setFromAxisAngle(v3.copy(turn.w).multiplyScalar(1 / angle), angle); else q.turn.identity();
    q.all.copy(q.turn).multiply(q.sky); q.inv.copy(q.all).invert();
  }

  // --- Drawing ---------------------------------------------------------------------------------------------------------------------
  const tintOf = { light: rgb(style.light), pale: rgb(style.pale), gold: rgb(style.gold), warm: rgb(style.warm) };
  function restyle() {
    Object.assign(tintOf, { light: rgb(style.light), pale: rgb(style.pale), gold: rgb(style.gold), warm: rgb(style.warm) });
    floor.uniforms.uTint.value.set(style.floor); floor.uniforms.uWarm.value.set(style.warm); glass.uniforms.uTint.value.set(style.light); beam.uniforms.uTint.value.set(style.light);
    lightTint.set(style.light); lensTint.set(style.light);
    drawGalaxy();
  }
  const recorded = () => { const all = {}; for (const list of [ledger?.ashore, ledger?.aboard]) for (const [id, e] of Object.entries(list ?? {})) all[id] = Math.max(all[id] ?? 0, e.best); return all; };
  /** A bead for a world: how finely it is painted, and of what kind. */
  const beadOf = (name, best) => ({ fine: Math.min(1, (best / 0.4) ** 0.8), kind: name === 'Saturn' ? 1 : ['Jupiter', 'Uranus', 'Neptune', 'Venus'].includes(name) ? 2 : 0, paint: PAINTS[name] ?? { body: [0.7, 0.68, 0.64], limb: [0.45, 0.43, 0.42], deep: [0.2, 0.2, 0.22] } });

  function draw(dt) {
    const span = 10 ** zoom.value, show_ = shows(span), unit = stage.canvas.height / 720, box = page(), css = box.height / 720, inside = grow.value > 0.62;
    const s = shared; s.uSpan.value = span; s.uHere.value.set(...here); s.uUnit.value = unit; s.uView.value.set(stage.canvas.width, stage.canvas.height);
    s.uRef.value = Math.max(away, 0.55 * R); s.uDepth.value = THREE.MathUtils.lerp(T().depth, 1, smooth(0.45, 0.75, grow.value));
    const visited = (id) => (journal ? journal.been(id) : id === HOME), lit = new Map(reach.map((r) => [r.id, r.there]));
    const wants = [], blocks = [];
    spots = []; things = new Map(); tally = { threads: 0, stars: 0, specks: 0, beads: 0 };
    motes.begin(); lines.begin(); beads.begin();
    const floorUp = atlas.axes.pole, foot = (p) => { const h = p[0] * floorUp[0] + p[1] * floorUp[1] + p[2] * floorUp[2]; return [[p[0] - floorUp[0] * h, p[1] - floorUp[1] * h, p[2] - floorUp[2] * h], h]; };
    const spot = (id, kind, p, r, extra = {}) => { const at = onPage(p, box); things.set(id, { id, kind, local: p, ...extra }); if (at.ahead && Math.hypot(...p) < 1) { const sp = { id, kind, x: at.x, y: at.y, r: r * css, ...extra }; spots.push(sp); return sp; } return null; };
    const name = (sp, text, rank, tint = tintOf.light, px = 12.5, glow = 1) => { if (!sp || glow < 0.05) return; const m = names.measure(text, px); wants.push({ id: sp.id, x: sp.x, y: sp.y, w: m.w * css, h: m.h * css, r: sp.r * 0.8, rank, text, tint, px, glow }); };
    const pointedIs = (id) => picked === id, grown = 1 + 0.9 * swell.value;

    // The scan that goes through it, in the second take: a plane square to the eye, from the front to the back.
    const sweepAt = style.sweep ? ((sweep * 0.42) % 1.5) * 2 - 1.2 : null, eyeWay = v3.copy(C).sub(camera.position).normalize().applyQuaternion(q.inv).toArray();
    const swept = (p) => (sweepAt === null ? 0 : Math.exp(-(((p[0] * eyeWay[0] + p[1] * eyeWay[1] + p[2] * eyeWay[2]) - sweepAt) ** 2) / 0.012));

    // Threads: every leg she has flown, and the one she is on.
    if (journal && show_.threads > 0.02) {
      for (const leg of journal.legs) {
        const a = atlas.system(leg.from), b = atlas.system(leg.to); if (!a || !b) continue;
        const wide = 1 + 0.35 * Math.log2(leg.times), newest = leg === journal.last;
        tally.threads++;
        lines.add(local(a.at, span), local(b.at, span), tintOf.gold, (newest ? 0.9 : 0.34) * show_.threads, wide + (newest ? 0.4 : 0), leg.towed ? 4 : 0, 4);
      }
      if (journal.under && flight.trip) { const a = atlas.system(journal.under.from); if (a) lines.add(local(a.at, span), [0, 0, 0], tintOf.gold, 0.95, 2.2); }
    }

    // The systems.
    const round = 1 + 1.4 * smooth(0.5, 0.8, grow.value), tight = clamp(22 / span, 0.32, 1) * (0.6 + 0.4 * show_.systems) * round, at = flight.system.id; // all round the seat, everything is drawn larger: it has the whole sky to be seen against
    for (const sys of atlas.systems) {
      const p = local(sys.at, span), far = Math.hypot(...p), been = visited(sys.id), lamp = lit.get(sys.id) ?? null, isHere = sys.id === at && !flight.trip, chosen = flight.target?.id === sys.id;
      const ly = Math.hypot(...minus(sys.at, here));
      if (far > 1.03 || show_.systems < 0.02) {
        // Home is never lost: beyond the rim it waits on the rim, the way it lies.
        if (sys.home && far > 1.03) { const on = p.map((c) => (c / far) * 0.985); motes.add(on, KIND.home, 15, tintOf.gold, 0.9, [0, 0, 1]); spot(sys.id, 'system', on, 12, { sys, lamp, ly, pinned: true }); }
        else things.set(sys.id, { id: sys.id, kind: 'system', local: p, sys, lamp, ly });
        continue;
      }
      const flare = swept(p), big = pointedIs(sys.id) ? grown : 1, shown = show_.systems;
      if (been) tally.stars++; else tally.specks++;
      if (been) motes.add(p, KIND.star, (10 + 4 * Math.log10(Math.max(0.1, sys.radius) * 10)) * tight * big, sys.colour, shown * (1 + flare), [sys.fierce, sys.restless, 0], sys.ly % 1);
      else motes.add(p, KIND.speck, (lamp ? 7.5 : 5.2) * Math.max(0.6, tight) * big, lamp ? LAMP[lamp] : tintOf.light, shown * (lamp ? 1 : 0.5) * (1 + 2 * flare));
      if (lamp && been && !isHere) motes.add(p, KIND.lamp, 19 * tight * big, LAMP[lamp], shown * show_.reach, [0, 0, 0], sys.ly % 1);
      if (sys.home && !isHere) motes.add(aside(p, 0, -15 * tight * css), KIND.home, 12, tintOf.gold, shown * 0.95);
      if (style.stalks && show_.stalks > 0.02 && far > 0.04) {
        const [f, h] = foot(p);
        if (Math.hypot(...f) < 1) { lines.add(p, f, been || lamp ? tintOf.pale : tintOf.light, (been ? 0.5 : lamp ? 0.42 : 0.2) * show_.stalks * (h < 0 ? 0.7 : 1), 1, h < 0 ? 2.5 : 0, 3); motes.add(f, KIND.foot, 4.2, tintOf.light, (been || lamp ? 0.6 : 0.28) * show_.stalks); }
      }
      // Where she is, she is the mark: the star under her is not another thing to point at.
      const sp = isHere ? (things.set(sys.id, { id: sys.id, kind: 'system', local: p, sys, lamp, ly }), null) : spot(sys.id, 'system', p, (been ? 11 : 7) * tight + 3, { sys, lamp, ly });
      if (chosen) { motes.add(p, KIND.hoop, 34 * Math.max(0.7, tight), tintOf.pale, 1, [1, 0, 0]); lines.add([0, 0, 0], p, tintOf.pale, 0.8, 1.4, 5, 4); }
      const label = isHere ? null : sys.home ? 'HOME' : sys.name.toUpperCase();
      if (label && sp) {
        const rank = pointedIs(sys.id) ? 0 : chosen ? 1 : sys.home ? 3 : been && lamp ? 10 + far : been ? 20 + far : lamp ? 30 + far : 99;
        if (rank < 99) name(sp, rank < 2 ? `${label} · ${lengthText(ly)}` : label, rank, rank < 2 ? [1, 1, 1] : been ? tintOf.pale : tintOf.light, (rank < 2 ? 14 : 12.5) * (inside ? 1.25 : 1), show_.names > 0.5 || rank < 2 ? 1 : show_.names * 2);
        blocks.push({ id: sys.id, x: sp.x, y: sp.y, r: sp.r });
      }
    }
    if (picked && things.get(picked)?.kind === 'system' && spots.some((x) => x.id === picked)) { const th = things.get(picked); motes.add(th.local, KIND.hoop, 30 * Math.max(0.7, tight) * (1 + 0.25 * swell.value), denied > 0 ? LAMP.skim : tintOf.pale, 0.9, [th.lamp ? 1 : 0, 0, 0]); }

    // The worlds round the star she is at, where they are today; and the star itself, once she and it come apart.
    const sysHere = atlas.system(at), got = recorded();
    if (!flight.trip && sysHere) {
      const { placed, claims } = atlas.worldsOf(sysHere, flight.day), starAt = local(sysHere.at, span), w = show_.worlds;
      if (w > 0.02) {
        placed.forEach((world, i) => {
          const p = local(world.at, span);
          lines.path(world.path.map((x) => local(x, span)), tintOf.light, 0.42 * w, 1);
          const best = got[world.id];
          if (best === undefined) motes.add(p, KIND.world, 9 * (pointedIs(world.id) ? grown : 1), tintOf.pale, w);
          const sp = spot(world.id, 'world', p, 9, { name: world.name, ly: Math.hypot(...minus(world.at, here)) });
          if (w > 0.5) name(sp, pointedIs(world.id) ? `${world.name.toUpperCase()} · ${lengthText(Math.hypot(...minus(world.at, here)))}` : world.name.toUpperCase(), pointedIs(world.id) ? 0 : 5 + i * 0.1, tintOf.pale, 12);
        });
        // A world of another star: how far out it goes round is known, how its orbit lies is not. Its ring faces whoever looks, and is dotted.
        for (const c of claims) {
          const r = c.ly / span, ring = [];
          if (r > 1.2) continue;
          for (let i = 0; i <= 64; i++) { const a = (i / 64) * 2 * Math.PI, o = v3.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(camera.quaternion).applyQuaternion(q.inv); ring.push([starAt[0] + o.x, starAt[1] + o.y, starAt[2] + o.z]); }
          lines.path(ring, tintOf.light, (c.disputed ? 0.28 : 0.5) * w, 1, 2.5, c.disputed ? 7 : 3.5);
          const sp = spot(c.id, 'claim', ring[8], 6, { name: c.name });
          if (w > 0.5) name(sp, c.name.toUpperCase(), 40 + r, tintOf.light, 11, c.disputed ? 0.6 : 0.9);
        }
      }
      if (show_.star > 0.02 && Math.hypot(...starAt) < 1) motes.add(starAt, KIND.star, 26 + 6 * sysHere.fierce, sysHere.colour, show_.star, [sysHere.fierce, sysHere.restless, 0], 0.3);
    }
    // Beads: every world she has recorded, at its place while its orbit can be seen, and gathered beside its star when it cannot.
    {
      const strings = new Map();
      for (const [id, best] of Object.entries(got)) {
        const sys = atlas.system(atlas.starOf.get(id)); if (!sys) continue;
        const world = sys.id === at && !flight.trip ? atlas.worldsOf(sys, flight.day).placed.find((x) => x.id === id) : null;
        const star = local(sys.at, span), n = strings.get(sys.id) ?? 0; strings.set(sys.id, n + 1);
        if (Math.hypot(...star) > 1) continue;
        const b = beadOf(world?.name ?? id[0].toUpperCase() + id.slice(1), best), w = world ? show_.worlds : 0;
        const hung = aside(star, (15 + (n % 5) * 9.5) * css * Math.max(0.75, tight), (10 + Math.floor(n / 5) * 9.5) * css * Math.max(0.75, tight)), p = world ? local(world.at, span) : hung;
        const mix = [0, 1, 2].map((k) => hung[k] + (p[k] - hung[k]) * w);
        if (Math.hypot(...mix) < 1.02) tally.beads++;
        if (Math.hypot(...mix) < 1.02) beads.add(mix, (7.5 + 7 * w) * (world && pointedIs(world.id) ? grown : 1) * (0.8 + 0.4 * b.fine), b.fine, b.kind, b.paint, world ? Math.max(w, show_.names) : show_.names);
      }
    }

    // Her: always the middle. The short line is the way her nose points; the star she is at is under her until the worlds open out.
    const nose = v3.set(0, 0, -1).applyQuaternion(q.nose.set(...flight.view.heading)).toArray();
    motes.add([0, 0, 0], KIND.you, 21, tintOf.gold, 1, [0, 0, 1]);
    lines.add(nose.map((c) => c * 0.045), nose.map((c) => c * 0.2), tintOf.gold, 0.9, 1.6, 0, 0, 1);
    const me = spot('you', 'you', [0, 0, 0], 13);
    if (me) { blocks.push({ id: 'you', x: me.x, y: me.y, r: me.r }); if (!flight.trip && show_.names > 0.3) name(me, at === HOME ? 'HOME' : flight.system.name.toUpperCase(), 2, tintOf.gold, 12.5, show_.names); }

    // How far she can jump: the ball, and the ring where it cuts the floor.
    const range = ship.readings.rangeLy / span, ball = show_.reach * (reach.length || flight.phase === 'cruise' ? 1 : 0) * (1 - smooth(0.98, 1.1, range)) * smooth(0.02, 0.08, range);
    bubble.mesh.visible = ball > 0.02 && !inside; // from inside it there is no edge to see, only a veil over everything
    if (bubble.mesh.visible) {
      bubble.mesh.scale.setScalar(range); bubble.uniforms.uShown.value = ball;
      const ring = [], cx = atlas.axes.centre, cy = atlas.axes.turns;
      for (let i = 0; i <= 72; i++) { const a = (i / 72) * 2 * Math.PI; ring.push([0, 1, 2].map((k) => (cx[k] * Math.cos(a) + cy[k] * Math.sin(a)) * range)); }
      lines.path(ring, LAMP.return, 0.75 * ball, 1.5);
    }

    // The catalogue's stars with names of their own: marks to point at, and the plainest of them named.
    dust.uniforms.uShown.value = show_.sky; skyStalks.uniforms.uShown.value = style.stalks ? show_.skyStalks : 0; skyStalks.mesh.visible = skyStalks.uniforms.uShown.value > 0.01; dust.points.visible = show_.sky > 0.01;
    if (show_.skyNames > 0.05) {
      let named = 0;
      const seen = atlas.named.map((st) => { const p = local(st.at, span), far = Math.hypot(...p); return far < 0.97 && far > 0.1 ? { st, p, mag: st.absolute + 5 * Math.log10((far * span) / 32.6156) } : null; }).filter(Boolean).sort((a, b) => a.mag - b.mag);
      for (const { st, p, mag } of seen.slice(0, 90)) {
        const sp = spot(st.id, 'star', p, 7, { name: st.name, ly: Math.hypot(...p) * span });
        if (pointedIs(st.id)) { motes.add(p, KIND.hoop, 24, tintOf.pale, 0.9, [0, 0, 0]); name(sp, `${st.name.toUpperCase()} · ${lengthText(Math.hypot(...p) * span)}`, 0, [1, 1, 1], 14); }
        else if (sp && named < 9) { named++; name(sp, st.name.toUpperCase(), 50 + mag, tintOf.light, 12, show_.skyNames); }
      }
    }
    // The galaxy: the names of its arms where they are measured, and its middle.
    galaxy.uniforms.uShown.value = show_.galaxy; galaxy.mesh.visible = show_.galaxy > 0.01;
    if (show_.galaxy > 0.3) {
      const c = local(atlas.middle.centre, span);
      if (Math.hypot(...c) < 1) motes.add(c, KIND.centre, 17, tintOf.warm, show_.galaxy);
      for (const [arm, where] of armAt) name(spot(`arm:${arm}`, 'arm', local(where, span), 4, { name: arm }), arm.toUpperCase(), 60, tintOf.light, 11.5, show_.galaxy);
    }
    // Round lengths, written small on the floor where their rings are.
    for (const ring of ringsFor(span)) {
      const a = 0.83, p = [0, 1, 2].map((k) => (atlas.axes.centre[k] * Math.cos(a) + atlas.axes.turns[k] * Math.sin(a)) * ring.r), at2 = onPage(p, box);
      if (at2.ahead) { const m = names.measure(ring.text, 10.5); wants.push({ id: `ring:${ring.text}`, x: at2.x, y: at2.y, w: m.w * css, h: m.h * css, r: 1, rank: 45 + ring.r, text: ring.text, tint: tintOf.light, px: 10.5, glow: 0.75 * smooth(0.14, 0.24, ring.r) * (1 - smooth(0.9, 0.99, ring.r)) }); }
    }
    // Names: none over another, and none over a star that matters.
    const m = middleOnPage(), bounds = inside ? { left: box.left + 8, top: box.top + 8, right: box.right - 8, bottom: box.bottom - 8 } : { left: Math.max(box.left + 4, m.x - m.r * 1.5), top: Math.max(box.top + 4, m.y - m.r * 1.25), right: Math.min(box.right - 4, m.x + m.r * 1.5), bottom: Math.min(box.bottom - 4, m.y + m.r * 1.25) };
    const put = level > 0.2 && (show > 0.8 || !raised) ? placeNames(wants, { bounds, most: inside ? 16 : 11, before, blocks }) : [];
    before.clear();
    const k = stage.canvas.width / box.width;
    labels = put.map((p) => { before.set(p.id, p.side); const wnt = wants.find((x) => x.id === p.id); return { ...p, text: wnt.text, tint: wnt.tint, px: wnt.px, glow: wnt.glow, mx: wnt.x, my: wnt.y }; });
    // A name that had to stand off from its mark is tied to it by a hair of light.
    for (const l of labels) {
      const th = things.get(l.id); if (!th || l.side < 8) continue;
      const ex = clamp(l.mx, l.x, l.x + l.w) - l.mx, ey = clamp(l.my, l.y, l.y + l.h) - l.my, far = Math.hypot(ex, ey) || 1, r = Math.min(far, 7 * css);
      lines.add(aside(th.local, (ex / far) * r, (ey / far) * r), aside(th.local, ex * 0.94, ey * 0.94), l.tint, 0.5 * l.glow, 1);
    }
    motes.end(); lines.end(); beads.end();
    names.show(labels.map((l) => ({ text: l.text, x: (l.x - box.left) * k, y: (l.y - box.top) * k, px: l.px, tint: l.tint, glow: l.glow })), unit * 1);

    floor.uniforms.uTwist.value = glass.uniforms.uTwist.value = zoom.value * 2.4;
    glass.uniforms.uHot.value += ((hand || held?.rim ? 1 : 0) - glass.uniforms.uHot.value) * Math.min(1, dt * 10);
  }

  // --- The hand --------------------------------------------------------------------------------------------------------------------
  const systemsOut = () => [...atlas.systems].filter((s) => s.id !== flight.system.id || flight.trip).sort((a, b) => Math.hypot(...minus(a.at, here)) - Math.hypot(...minus(b.at, here)));
  const reachable = (id) => reach.some((r) => r.id === id);
  function point(id) { if (id !== picked) { picked = id; if (id) { swell.value = 0; swell.velocity = 6; tick(2600, 0.025); } } }

  const holo = {
    control: null, root, atlas,
    /** Whether it is alight. */
    get raised() { return raised; },
    /** Whether the hand is on it: what the pilot's `tablet.up` means. */
    get up() { return raised && hand; },
    get chose() { return chose; },
    get take() { return take; },
    set take(name) { if (TAKES[name]) { take = name; style = TAKES[name]; restyle(); } },
    /** Brings the hand to it, lighting it if it is dark; or takes the hand away, and leaves it alight. */
    raise(on) { if (on) { if (!raised) holo.light(true); hand = true; chose = false; } else hand = false; },
    /** T: lights it; with the hand elsewhere, brings the hand; with the hand on it, puts it out. */
    toggle() { if (!raised || !hand) holo.raise(true); else holo.light(false); },
    /** The lens pressed: lights it; shrinks it if it is large; puts it out if it is small. */
    lens() { if (!raised) holo.raise(true); else if (grow.target > 0.3) grow.target = 0; else holo.light(false); },
    /** Lights it, or puts it out. */
    light(on) {
      if (on === raised) return;
      raised = on; closing = !on;
      if (on) { age = 0; here = atlas.here(); findRests(); zoom.set(nearRest()); zoom.target = nearRest(); grow.set(0); turn.w.set(0, 0, 0); turn.v.set(0, 0, 0); turn.wait = 0; picked = null; chose = false; reachIn = 0; stage.sound.hit({ pitch: 70, fall: 2.6, decay: 0.5, loud: 0.12, kind: 'sawtooth', cut: 900 }); tick(900, 0.1); }
      else { hand = false; held = null; stage.sound.hit({ pitch: 240, fall: 0.25, decay: 0.3, loud: 0.1, kind: 'sawtooth' }); }
    },
    /** Where a hand is put that has come to use it. */
    middle() { const m = middleOnPage(); return { x: m.x, y: m.y }; },
    /** To the next system out, or the one before, leaning back if it is past the rim. */
    step(way) {
      const list = systemsOut(); if (!raised || !list.length) return;
      const now = list.findIndex((s) => s.id === picked), next = list[now < 0 ? (way > 0 ? 0 : list.length - 1) : (now + way + list.length) % list.length];
      const far = Math.hypot(...minus(next.at, here));
      if (far > 10 ** zoom.target * 0.96 || far < 10 ** zoom.target * 0.05) zoom.target = clamp(Math.log10(far * 1.3), Math.log10(SPAN.least), Math.log10(SPAN.most));
      point(next.id); seen.keys = true;
    },
    /** Sets her course for whatever is pointed at, and gives the hand back. False if there was nothing she can go to. */
    set(id = picked) {
      if (!raised || !id) return false;
      if (!reachable(id) || !flight.choose(id)) { denied = 0.5; stage.sound.hit({ pitch: 130, decay: 0.12, loud: 0.12, kind: 'square', cut: 600 }); return false; }
      target = id; chose = true; hand = false; turn.wait = 0;
      stage.sound.hit({ pitch: 520, decay: 0.09, loud: 0.14, parts: [1, 1.5] }); tick(1400, 0.1);
      holo.onSet?.(id);
      return true;
    },
    says: () => `${raised ? 'alight' : 'dark'}; ${flight.target ? `bound for ${flight.target.name}` : 'no course set'}; ${reach.length} in reach; ${lengthText(10 ** zoom.value)} to the rim${picked ? `; pointing at ${things.get(picked)?.sys?.name ?? things.get(picked)?.name ?? picked}` : ''}`,

    grabbed(p) {
      const m = middleOnPage(), far = Math.hypot(p.x - m.x, p.y - m.y) / m.r, rim = grow.value < 0.62 && far > 0.86;
      turn.wait = 0;
      held = { x: p.x, y: p.y, from: { x: p.x, y: p.y }, moved: 0, rim, mode: null, touch: !!p.touch, angle: Math.atan2(p.y - m.y, p.x - m.x), far, zoom: zoom.target, grow: grow.target, at: t };
      turn.v.set(0, 0, 0);
      if (!rim && p.touch) point(pickAt(spots, p.x, p.y, 30 * (page().height / 720) + 8)?.id ?? null);
    },
    dragged(p) {
      if (!held) return;
      const dx = p.x - held.x, dy = p.y - held.y, m = middleOnPage();
      held.moved += Math.hypot(dx, dy); held.x = p.x; held.y = p.y;
      if (held.moved < 5) return;
      if (held.rim) {
        // The rim: round it is nearer and farther, in and out is smaller and larger. Whichever the hand began with, it keeps to.
        const angle = Math.atan2(p.y - m.y, p.x - m.x), far = Math.hypot(p.x - m.x, p.y - m.y) / m.r;
        let round = angle - held.angle; round -= Math.round(round / (2 * Math.PI)) * 2 * Math.PI;
        held.mode ??= Math.abs(round) * held.far > Math.abs(far - held.far) ? 'twist' : 'stretch';
        if (held.mode === 'twist') { held.angle = angle; holo.lean(-round * 0.9); }
        else { pinch = Math.log(far / held.far); grow.target = clamp(held.grow + pinch * 0.75, -0.3, 1); }
        return;
      }
      // Anywhere else: it turns with the hand, about the middle.
      const k = 1 / Math.max(60, m.r * (grow.value > 0.62 ? 0.5 : 1)), step = v3.set(dy * k, dx * k, 0).applyQuaternion(camera.quaternion);
      turn.w.add(step); turn.v.copy(step).multiplyScalar(60);
      if (turn.w.length() > 2.8) turn.w.setLength(2.8);
    },
    released(cancelled) {
      const h = held; held = null; pinch = 0; turn.kept = false;
      if (!h) return;
      if (h.rim && h.mode === 'stretch') { if (grow.target < -0.16) holo.light(false); else grow.target = grow.target > 0.82 ? 1 : clamp(grow.target); return; }
      if (!cancelled && !h.rim && turn.w.lengthSq() > 1e-6) turn.wait = T().letGo;
      if (cancelled || h.moved >= 5) return;
      // A press that did not move: whatever is under it is meant.
      const under = pickAt(spots, h.from.x, h.from.y, (h.touch ? 30 : 22) * (page().height / 720) + 6);
      if (under) { point(under.id); if (under.kind === 'system') holo.set(under.id); }
    },
    /** The wheel: nearer and farther. With Shift, smaller and larger. */
    wheeled(steps, fine) { if (fine) holo.pull(steps * 0.14); else holo.lean(-steps * T().wheel); },
    /** Leans back by so many tens (or in, below nought). */
    lean(by) {
      zoom.target = clamp(zoom.target + by, Math.log10(SPAN.least), Math.log10(SPAN.most)); wheelIdle = 0;
      if (Math.floor(zoom.target * 6) !== ticked) { ticked = Math.floor(zoom.target * 6); tick(2100, 0.03); }
    },
    /** Pulls it larger by so much of the way to all round the seat (or pushes it smaller). Past small, it goes out. */
    pull(by) { if (by < 0 && grow.target <= 0.001 && grow.value < 0.03) return holo.light(false); grow.target = clamp(grow.target + by); },
    /** Keys, while the hand is on it. True if the key was its own. */
    key(k, down, fine = false) {
      if (!raised) return false;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { if (fine) turn.key.y = down ? (k === 'ArrowLeft' ? -1 : 1) : 0; else if (down) holo.step(k === 'ArrowRight' ? 1 : -1); return true; }
      if (k === 'ArrowUp' || k === 'ArrowDown') { if (fine) turn.key.x = down ? (k === 'ArrowUp' ? -1 : 1) : 0; else if (down) holo.lean(k === 'ArrowUp' ? 0.25 : -0.25); return true; }
      if (k === 'Shift' && !down) { turn.key.set(0, 0, 0); return false; }
      if (k === ']' || k === '[') { if (down) holo.pull(k === ']' ? 0.2 : -0.2); return true; }
      if (k === 'PageUp' || k === 'PageDown') { if (down) { const now = zoom.target, next = k === 'PageUp' ? rests.find((r) => r > now + 0.05) : rests.findLast((r) => r < now - 0.05); if (next !== undefined) { zoom.target = next; tick(1500, 0.06); } } return true; }
      if (k === 'Home') { if (down) { zoom.target = nearRest(); grow.target = 0; turn.w.set(0, 0, 0); } return true; }
      if (k === 'Enter') { if (down) holo.set(); return true; }
      return false;
    },

    /** Where something is: { ly: its place from her in light-years, in the sky's axes, as drawn; local }. For tools and tests. */
    where(id) { const th = things.get(id); return th ? { local: [...th.local], ly: th.local.map((c) => c * 10 ** zoom.value), pinned: !!th.pinned } : null; },
    /** Where something is on the page, in CSS pixels, or null if it is not to be seen. For tools and tests. */
    spot(id) { const s = spots.find((x) => x.id === id); return s ? { x: s.x, y: s.y } : null; },
    /** Puts it at once as asked, with no easing: { span, size, turned: [x, y, z] }, and turned it stays so until it is let go. For tools and tests. */
    put({ span, size, turned } = {}) { if (span) zoom.set(Math.log10(span)); if (size !== undefined) grow.set(size); if (turned) { turn.w.set(...turned); turn.v.set(0, 0, 0); turn.kept = turned.some(Boolean); } },
    /** What it shows. For tools and tests. */
    read: () => ({ raised, hand, shown: show, level, span: 10 ** zoom.value, zoom: zoom.value, size: grow.value, radius: R, centre: C.toArray(), turned: turn.w.length() * 180 / Math.PI, picked, target: flight.target?.id ?? null, rests: [...rests],
      names: labels.map(({ id, text, x, y, w, h }) => ({ id, text, x, y, w, h })), spots: spots.map(({ id, kind, x, y, r, lamp }) => ({ id, kind, x, y, r, lamp })), here: [...here], drawn: { motes: motes.n, lines: lines.n, beads: beads.n }, lit: { ...tally } }),
    /** The way a direction in the sky lies in the cabin, as the hologram has it. For tests. */
    lies(direction) { return v3.set(...direction).applyQuaternion(q.all).toArray(); },

    update(dt) {
      const calm = stage.calm.matches, k = T();
      t += dt; age += dt; sweep += dt;
      shared.uTime.value = t;
      // Warming up, and going out.
      const rate = raised ? 1 / k.warmSeconds : 1 / 0.38;
      show = calm ? (raised ? 1 : 0) : clamp(show + (raised ? rate : -rate) * dt);
      if (!raised && show === 0) closing = false;
      const was = root.visible; root.visible = show > 0.001;
      for (const o of [beam.mesh]) o.visible = root.visible;
      if (!root.visible) { if (was) { names.hide(); light(0); lensLight(0); hit.position.set(0, -900, 0); hit.scale.setScalar(1e-4); hit.updateMatrixWorld(true); hum.set(0); hiss.set(0); labels = []; spots = []; } return false; }

      // Where she is, and what she can reach.
      here = atlas.here();
      if ((reachIn -= dt) <= 0) { reach = flight.reach(); reachIn = 0.2; findRests(); }
      if (flight.target?.id !== target) target = flight.target?.id ?? null;

      // The hand that points: a mouse resting on it, the ship's own pointer or the browser's.
      const hover = stage.hands.hover;
      // A star stepped to by keys stays pointed at until the pointer is moved again.
      const moved = hover && (hover.x !== seen.x || hover.y !== seen.y);
      if (moved) { seen.x = hover.x; seen.y = hover.y; seen.keys = false; }
      if (!held && hover?.control === holo.control && !seen.keys) { const under = pickAt(spots, hover.x, hover.y, 22 * (page().height / 720) + 6); point(under?.id ?? null); }
      swell.target = picked ? 1 : 0; swell.update(dt);
      denied = Math.max(0, denied - dt);

      // Nearer and farther. Left alone near one of its rests, it settles there.
      wheelIdle += dt;
      if (wheelIdle > 0.45 && wheelIdle - dt <= 0.45 && !held) { const near = rests.find((r) => Math.abs(r - zoom.target) < 0.16); if (near !== undefined && near !== zoom.target) { zoom.target = near; tick(1500, 0.05); } }
      if (calm) { zoom.set(zoom.target); grow.set(clamp(grow.target)); } else { zoom.update(dt); grow.update(dt); }

      // Turned by hand it stays while it is held. Let go, it waits as long as the hand goes on pointing at it, so that what was turned clear can be
      // pressed; then it swings back into line like something heavy on gimbals. A resting pointer rocks it a little.
      if (turn.wait > 0) { turn.wait = !moved ? turn.wait - dt : hover.control === holo.control ? k.letGo * (picked ? 2 : 1) : 0; turn.v.set(0, 0, 0); }
      if (turn.key.lengthSq() > 0) { turn.w.addScaledVector(v3.copy(turn.key).applyQuaternion(camera.quaternion), dt * 1.3); if (turn.w.length() > 2.8) turn.w.setLength(2.8); turn.v.set(0, 0, 0); }
      else if (!held && !turn.kept && !(turn.wait > 0)) {
        const m = middleOnPage(), goal = turn.goal.set(0, 0, 0);
        if (hover?.control === holo.control && grow.value < 0.62 && !calm) { const peek = (k.peek * Math.PI) / 180; goal.set(clamp((hover.y - m.y) / m.r, -1, 1) * peek, clamp((hover.x - m.x) / m.r, -1, 1) * peek, 0).applyQuaternion(camera.quaternion); }
        if (calm) { turn.w.copy(goal); turn.v.set(0, 0, 0); } else {
          const w = (2 * Math.PI) / k.swingSeconds;
          for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 240) { const h = Math.min(1 / 240, left); turn.v.addScaledVector(v3.copy(goal).sub(turn.w), w * w * h).multiplyScalar(1 - 2 * 0.62 * w * h); turn.w.addScaledVector(turn.v, h); }
        }
      }

      // The light: it sputters as it comes, breathes always, and sags when the ship's power does.
      const power = clamp((ship.readings.bus - 0.1) / 0.62) ** 1.4, coming = clamp((show - 0.18) / 0.5);
      const sputter = calm ? 1 : 1 - (1 - coming) * 0.7 * (0.5 + 0.5 * Math.sin(t * 67) * Math.sin(t * 29)) - 0.04 * (0.5 + 0.5 * wander(t * 6, 5, 3)) - (power < 0.8 ? (0.8 - power) * (0.5 + 0.5 * wander(t * 19, 3, 7)) : 0);
      level = (raised ? coming : show ** 0.5) * sputter * (0.3 + 0.7 * power);
      shared.uLevel.value = level; shared.uGrain.value = k.grain * (1 + 1.5 * (1 - coming));
      shared.uReveal.value = raised ? smooth(0.3, 1, show) * 1.25 : 2; shared.uBlur.value = raised ? (1 - smooth(0.35, 0.95, show)) ** 2 : 0;

      place();
      // Going out, it closes to a line and then to a point, as a tube does.
      const flat = raised ? 1 : smooth(0, 0.55, show), thin = raised ? 1 : smooth(0, 0.3, show) ** 0.5;
      root.position.copy(C); if (!raised) root.position.lerp(lensAt, (1 - show) ** 2 * 0.0);
      root.scale.set(R * thin, R * Math.max(0.012, flat), R * thin); shared.uSquash.value = Math.max(0.012, flat) / thin;
      model.quaternion.copy(q.all);
      root.updateMatrixWorld(true);
      const outside = 1 - smooth(0.5, 0.68, grow.value);
      glass.uniforms.uShown.value = outside; glass.mesh.visible = glass.dark.visible = outside > 0.01;
      const up = v3.set(0, 1, 0).applyQuaternion(camera.quaternion), under = v4.copy(C).addScaledVector(up, -R * 0.97);
      beam.set(lensAt.clone().add(new THREE.Vector3(0, 0.16, 0)), under.clone(), 0.09, R * 0.5, camera.position);
      beam.uniforms.uShown.value = outside * (0.75 + 0.25 * show); beam.uniforms.uReach.value = raised ? smooth(0.08, 0.4, show) * 1.3 : show * 1.3;

      draw(dt);

      // What can be pressed: the whole of it, and a little past its rim; all round the seat, everything that is not something else.
      // Standing over the dash it is in front of whatever it is drawn over, so what is pressed there is the hologram: the ball that takes the press is
      // the same ball brought close to the eye. All round the seat it is behind everything, and the cabin's own controls still work.
      if (grow.value < 0.55) { const k = Math.min(1, 1.6 / Math.max(away, 1.6)); hitR = R * 1.13 * k; hit.position.copy(camera.position).lerp(C, k); } else { hitR = 16; hit.position.copy(C); }
      if (!raised) hit.position.set(0, -900, 0); // going out, there is nothing of it to press
      hit.scale.setScalar(raised ? hitR : 1e-4); hit.updateMatrixWorld(true);

      // It lights what is near it, and the cabin's own lamp gives way to it.
      lamp.group.position.copy(C); lamp.group.updateMatrixWorld(true);
      ownLamp.reach = 4.6 + R * 0.9;
      light(level * (0.5 + 0.35 * grow.value)); lensLight(level * 0.9 + (raised ? 0.25 : 0));
      const dim = 1 - k.dim * show * (0.75 + 0.25 * clamp(grow.value)), u = look.shared;
      u.uKeyTint.value.multiplyScalar(dim); u.uShadeTint.value.multiplyScalar(0.25 + 0.75 * dim); u.uStarTint.value.multiplyScalar(dim);
      if (lens?.children[1]?.material.uniforms?.uGlow) lens.children[1].material.uniforms.uGlow.value = Math.max(lens.children[1].material.uniforms.uGlow.value, Math.min(1, 0.25 + level));

      hum.set(0.05 * level * (0.8 + 0.2 * power), { pitch: 100 * (0.55 + 0.45 * clamp(show * 1.6)) }); hiss.set(0.006 * level);
      return true;
    },
    dispose() {
      for (const part of [floor, bubble, glass, beam, motes, beads, lines, names, dust, skyStalks, galaxy]) part.dispose();
      hit.geometry.dispose(); hit.material.dispose();
      look.halo.remove(root, beam.mesh, hit);
    },
  };
  holo.control = stage.hands.add(new Globe({ name: 'Hologram: point at a star and press; drag to turn it, wheel to lean back', body: root, hit, holo }));
  findRests();
  return holo;
}
