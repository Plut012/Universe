// What a star does to her, where you can see it. Nothing here decides anything: it shows `ship.readings`.
//
//   Lamps flicker   live: while her frame is being worked (strain past the first creak), while her core nears its
//                   amber line, and afterwards whenever she is shaken with wiring already hurt.
//                   It makes no odds what works her: a star's gas, a planet's air, or ice.
//   A lamp bursts   the cabin's own lamp, overhead. From then on she is lit by the star and her dials alone.
//   Smoke           from behind the dash, thick while she is being hurt and a thread of it for as long as she is.
//   Sparks          a cable shaken out of the brow, arcing. Worst while she is shaken; never quite quiet again.
//   The glass       a crack from low in the forward pane, longer with every bit of harm, all the way across.
//   Soot            burnt on to the glass from below each time her skin is scorched.
//
// The last four and the lamp are marks: they are drawn from `readings.worn` and `readings.soot`, which are saved with
// the ship and go only as she is mended in port, at Earth, or with the new hull she wakes in. The moment each happens is told by the ship's 'broke' event.
import * as THREE from 'three';
import { printed, scatter } from '../look/print.js';
import * as S from '../look/shapes.js';
import { NOISE } from '../look/noise.glsl.js';
import { Spring } from '../controls/motion.js';
import { wander } from '../world/random.js';
import { tuning } from '../tuning.js';
import { FORWARD_PANES, LIP_AT, WALL, BAY } from './shell.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const PUFFS = 26, BITS = 48, STEPS = 16;
const EMBER = 0.14; // what the lamp overhead still gives once its glass has gone: a red wire, enough to find the throttle by
const CABLE_AT = [-0.55, 4.45, -10.0], CABLE = 2.3, SMOKE_AT = [[3.1, LIP_AT[0] + 0.05, LIP_AT[1] - 0.25], [-2.4, LIP_AT[0] + 0.05, LIP_AT[1] - 0.25]], LAMP_AT = [0.4, 5.6, -5.5];

const PUFF_VERTEX = /* glsl */ `
attribute vec3 at;
attribute vec3 how; // age 0..1, size, its own number
varying vec2 vAt;
varying vec3 vHow;
void main() {
  vAt = position.xy; vHow = how;
  vec4 c = modelViewMatrix * vec4(at, 1.);
  c.xy += position.xy * how.y;
  gl_Position = how.x >= 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * c;
}`;
const PUFF_FRAGMENT = /* glsl */ `
uniform vec3 uDark, uPale;
varying vec2 vAt;
varying vec3 vHow;
${NOISE}
void main() {
  // A flat puff with a ragged edge, in two tones: the lit side is up and towards the glass.
  float n = noise3(vec3(vAt * 2.3 + vHow.z * 31., vHow.x * 2.2 + vHow.z * 7.));
  float edge = length(vAt) + (n - .5) * .5;
  if (edge > .74) discard;
  float pale = step(edge + (vAt.x - vAt.y) * .3, .36);
  float a = .72 * smoothstep(0., .08, vHow.x) * (1. - smoothstep(.4, 1., vHow.x));
  gl_FragColor = vec4(mix(uDark, uPale, pale), a);
}`;
const BIT_VERTEX = /* glsl */ `
attribute vec2 how; // life left 0..1, kind: 0 a spark, 1 a splinter of glass
uniform float uUnit;
varying vec2 vHow;
void main() {
  vHow = how;
  vec4 c = modelViewMatrix * vec4(position, 1.);
  gl_Position = how.x <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * c;
  gl_PointSize = uUnit * mix(3. + 7. * how.x, 6., how.y);
}`;
const BIT_FRAGMENT = /* glsl */ `
varying vec2 vHow;
void main() {
  vec2 p = gl_PointCoord - .5;
  if (vHow.y < .5 ? length(p) > .5 : abs(p.x) + abs(p.y) > .5) discard;
  vec3 spark = mix(vec3(1., .45, .12), vec3(1., .98, .82), smoothstep(.25, .7, vHow.x));
  gl_FragColor = vec4(mix(spark, vec3(.86, .95, 1.), vHow.y), 1.);
}`;

export function buildHarm({ look, P, ship, flight }, { left }) {
  const r = ship.readings, t = () => tuning.ship;
  const has = (key) => r.worn >= t()[key];
  const drawn = { soot: -1, crack: -1 };
  const gone = () => flight.phase === 'destroyed';
  let time = 0, calm = false;

  // --- Soot and the crack: printed on the glass, behind everything in the cabin ------------------------
  const soot = printed(15, 6.4, (pen, w, h) => {
    pen.globalAlpha = 0.05; pen.fillStyle = '#dff2f2';
    for (const x of [3.6, 4.3, 9.6]) { pen.beginPath(); pen.moveTo(x, h); pen.lineTo(x + 0.35, h); pen.lineTo(x + 2.6, 0); pen.lineTo(x + 2.25, 0); pen.fill(); }
    // Burnt on from below, where the fire stands: tongues of it up the glass, more and taller each time.
    const level = Math.max(0, drawn.soot), roll = scatter(19);
    for (let i = 0; i < level * 7; i++) {
      const x = roll(0, w), wide = roll(0.5, 1.7), high = roll(0.5, 1.5) * (0.7 + 0.55 * level), lean = roll(-0.5, 0.5), points = [[x - wide / 2, h]];
      for (let k = 0; k <= 6; k++) { const u = k / 6, peak = k % 2 ? roll(0.75, 1) : roll(0.3, 0.6); points.push([x - wide / 2 + wide * u + lean * peak, h - high * peak * Math.sin(Math.PI * (0.12 + 0.76 * u))]); }
      points.push([x + wide / 2, h]);
      for (const [shrink, alpha] of [[1, 0.42], [0.55, 0.38]]) {
        pen.globalAlpha = alpha; pen.fillStyle = '#100c0d'; pen.beginPath();
        points.forEach(([px, py], n) => { const qx = x + (px - x) * (0.6 + 0.4 * shrink), qy = h - (h - py) * shrink; if (n) pen.lineTo(qx, qy); else pen.moveTo(qx, qy); });
        pen.fill();
      }
    }
    if (level > 0) { pen.globalAlpha = Math.min(0.6, 0.2 + 0.12 * level); pen.fillStyle = '#100c0d'; pen.fillRect(0, h - 0.16 * level - 0.5, w, 0.16 * level + 0.5); }
    pen.globalAlpha = 1;
  }, { density: 48 });
  const sootPaint = new THREE.MeshBasicMaterial({ map: soot, transparent: true, depthWrite: false }); // tested against the cabin's own mask, so only the glass that shows is painted
  for (const side of [0, 1, -1]) {
    // Forward the glass goes on down behind the lip, and the soot with it.
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(15, side ? 6.4 : 9.4), sootPaint), holder = new THREE.Group();
    pane.position.set(0, side ? 1.9 : 0.4, -WALL - 0.1);
    holder.rotation.y = side * BAY;
    holder.add(pane);
    look.glass.add(holder);
  }
  look.print.add(soot);

  // The crack starts low and to one side, where the fire is, and each ship's is its own.
  const CW = 15, CH = 9.4, lot = scatter(((ship.seed ?? 7) % 9973) + 3), from = [lot(-1.9, 1.9), lot(-2.9, -1.9)];
  const rays = Array.from({ length: 9 }, (_, i) => {
    const points = [[...from]], reach = i % 3 === 0 ? lot(6, 9.5) : lot(1.6, 4.5), begins = i % 3 === 0 ? 0 : i % 3 === 1 ? lot(0.05, 0.3) : lot(0.3, 0.6);
    // Up and out across the pane: none of it runs down into the sill.
    let way = -0.35 + ((i + lot(-0.3, 0.3)) / 8) * (Math.PI + 0.7), far = 0;
    while (far < reach) { const step = lot(0.18, 0.5); way += lot(-0.32, 0.32); far += step; const [x, y] = points.at(-1); points.push([x + Math.cos(way) * step, y + Math.sin(way) * step, far]); }
    return { points, reach, begins };
  });
  const along = (ray, far) => { const p = ray.points; let i = 1; while (i < p.length - 1 && p[i][2] < far) i++; const a = p[i - 1], b = p[i], k = clamp((far - (a[2] ?? 0)) / (b[2] - (a[2] ?? 0))); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  const crack = printed(CW, CH, (pen) => {
    const level = drawn.crack;
    if (level < 0) return;
    const [px, py] = [(x) => x + CW / 2, (y) => CH / 2 + 0.4 - y], lines = [], shown = rays.map((ray) => (level < ray.begins ? 0 : ray.reach * (0.1 + 0.9 * ((level - ray.begins) / (1 - ray.begins)) ** 0.8)));
    pen.save(); pen.beginPath();
    FORWARD_PANES[0].forEach(([x, y], i) => (i ? pen.lineTo(px(x), py(y)) : pen.moveTo(px(x), py(y))));
    pen.clip();
    rays.forEach((ray, i) => {
      if (!shown[i]) return;
      const line = [ray.points[0]];
      for (const p of ray.points.slice(1)) { if (p[2] >= shown[i]) { line.push(along(ray, shown[i])); break; } line.push(p); }
      lines.push(line);
      // Where two cracks have both run far enough, the glass between them lets go as well.
      const next = rays[(i + 1) % rays.length], reached = shown[(i + 1) % rays.length];
      for (const far of [0.45, 1.0, 1.8, 2.9]) if (i < rays.length - 1 && shown[i] > far && reached > far) { const a = along(ray, far), b = along(next, far); lines.push([a, [(a[0] + b[0]) / 2 + (from[0] - (a[0] + b[0]) / 2) * 0.12, (a[1] + b[1]) / 2 + (from[1] - (a[1] + b[1]) / 2) * 0.12], b]); }
    });
    // Dark under pale, so it is a crack against a white star and against the night.
    for (const [width, colour, alpha] of [[0.075, '#0a0f16', 0.75], [0.026, '#f2faff', 1]]) { pen.globalAlpha = alpha; for (const line of lines) pen.line(line.map(([x, y]) => [px(x), py(y)]), width, colour); }
    pen.globalAlpha = 1; pen.fillStyle = '#f2faff'; pen.beginPath();
    for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, rad = k % 2 ? 0.05 : 0.15 + 0.1 * level; pen.lineTo(px(from[0] + Math.cos(a) * rad), py(from[1] + Math.sin(a) * rad)); }
    pen.fill(); pen.restore();
  }, { density: 96 });
  const cracked = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ map: crack, transparent: true, depthWrite: false }));
  cracked.position.set(0, 0.4, -WALL - 0.08); cracked.renderOrder = 2; cracked.visible = false;
  look.glass.add(cracked);
  look.print.add(crack);

  // --- The cable: stowed along the brow until it is shaken out, and then it hangs and arcs ----------------
  const cable = look.group({ at: CABLE_AT });
  look.mesh(S.bar([[0, 0, 0], [0.05, -CABLE * 0.4, 0.02], [-0.04, -CABLE * 0.75, 0], [0, -CABLE, 0]], 0.05, 20), P.red, { on: cable, cast: false });
  look.mesh(S.rod([0, -CABLE, 0], [0.03, -CABLE - 0.14, 0], 0.025, 6), P.brass, { on: cable, cast: false });
  const drop = new Spring(1.52, { speed: 5.5, ratio: 0.16 }), tipAt = new THREE.Vector3();
  const arc = look.lamp(look.group({ on: cable, at: [0, -CABLE - 0.1, 0.4] }), '#cfe4ff', 6.5);
  let arcing = 0, nextArc = 2;

  // --- Smoke, and the small bright things that fly: sparks, and splinters of the lamp -----------------
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const puffAt = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3), puffHow = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3).fill(1), 3);
  quad.setAttribute('at', puffAt); quad.setAttribute('how', puffHow);
  quad.instanceCount = PUFFS;
  const smokePaint = new THREE.ShaderMaterial({ uniforms: { uDark: { value: new THREE.Color('#1c1716') }, uPale: { value: new THREE.Color('#5d544f') } }, vertexShader: PUFF_VERTEX, fragmentShader: PUFF_FRAGMENT, transparent: true, depthTest: false, depthWrite: false });
  const smoke = new THREE.Mesh(quad, smokePaint), puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 1, size: 1, v: [0, 0, 0] }));
  smoke.frustumCulled = false; smoke.visible = false; smoke.renderOrder = 1; // under the tablet's sheet
  look.halo.add(smoke);
  let puffIn = 0, smoulder = 0, wornWas = r.worn;

  const bitGeometry = new THREE.BufferGeometry(), bitAt = new THREE.BufferAttribute(new Float32Array(BITS * 3), 3), bitHow = new THREE.BufferAttribute(new Float32Array(BITS * 2), 2);
  bitGeometry.setAttribute('position', bitAt); bitGeometry.setAttribute('how', bitHow);
  const bitPaint = new THREE.ShaderMaterial({ uniforms: { uUnit: { value: 1 } }, vertexShader: BIT_VERTEX, fragmentShader: BIT_FRAGMENT, depthTest: false, depthWrite: false });
  const flying = new THREE.Points(bitGeometry, bitPaint), bits = Array.from({ length: BITS }, () => ({ life: 0, span: 1, v: [0, 0, 0] }));
  flying.frustumCulled = false; flying.visible = false; flying.renderOrder = 2;
  look.halo.add(flying);
  let nextBit = 0, alive = 0;
  const fling = (at, kind, count, speed) => {
    for (let n = 0; n < count; n++) {
      const i = nextBit = (nextBit + 1) % BITS, b = bits[i], a = Math.random() * 6.283, up = Math.random();
      b.life = b.span = 0.35 + Math.random() * (kind ? 0.9 : 0.5);
      b.v = [Math.cos(a) * speed * (0.3 + Math.random()), (kind ? -0.5 : 1.6 * up) * speed, Math.sin(a) * speed * 0.4];
      bitAt.setXYZ(i, at.x + (Math.random() - 0.5) * (kind ? 2.5 : 0.1), at.y, at.z); bitHow.setXY(i, 1, kind);
    }
    alive = Math.max(alive, 1.6);
  };

  // The lamp overhead: out for good once it has burst.
  let dome = has('lampBursts') ? EMBER : 1, flash = 0;
  const off = [ship.on('broke', ({ what }) => {
    if (what === 'lamp') { flash = calm ? 0.3 : 1; fling(new THREE.Vector3(...LAMP_AT), 1, calm ? 0 : 14, 2.2); }
    if (what === 'sparks') nextArc = 0.25;
  })];

  return {
    dispose() { for (const f of off) f(); },
    /** 1 for the instant the cable arcs, falling away at once: for whatever makes the noise. */
    get arcing() { return arcing; },
    /** What is showing, for tools and tests. */
    state: () => ({ dome, soot: Math.max(0, drawn.soot), crack: Math.max(0, drawn.crack), cable: cable.visible, smoke: smoulder, arcing: arcing > 0.02 }),
    /** Returns what it does to her light this frame: `flicker` multiplies everything lit; `dome` is the overhead lamp, 1 or 0, and more for the instant it bursts. */
    update(dt, s) {
      const T = t();
      time = s.t; calm = s.calm;

      // Marks, from the ship as she is now. A game loaded mid-trip, or a ship mended at home, needs no telling.
      const sooted = Math.round(r.soot * 10) / 10;
      if (sooted !== drawn.soot) { drawn.soot = sooted; soot.redraw(); left.scorched(sooted); }
      const split = has('glassCracks') ? Math.ceil(clamp((r.worn - T.glassCracks) / (1 - T.glassCracks)) * STEPS + 1e-6) / STEPS : -1;
      if (split !== drawn.crack) { drawn.crack = split; cracked.visible = split >= 0; if (split >= 0) crack.redraw(); }

      // Flicker. A dropout is a moment, not a dimming: wiring that makes and breaks.
      const strain = clamp((r.stress - T.creakAt) / (T.hurtAt - T.creakAt)), heat = clamp((r.core - (T.heatWatch - 0.12)) / 0.12), loose = Math.min(1, r.worn * 5) * clamp(r.shake * 1.6);
      const trouble = gone() ? 0 : Math.max(strain, heat * 0.6, loose * 0.8), beat = wander(time * 9, 7, 1) + 0.6 * wander(time * 23, 7, 2);
      const flicker = s.calm ? 1 - 0.12 * trouble : 1 - trouble * (0.1 + 0.75 * (beat > 1.05 - trouble * 0.95 ? 1 : 0));

      flash = Math.max(0, flash - dt * 9);
      dome = has('lampBursts') ? EMBER : 1;

      // The cable.
      const out = has('sparksFrom');
      cable.visible = out || drop.value < 1.5;
      drop.target = out ? 0 : 1.52;
      if (!cable.visible) drop.set(1.52);
      cable.rotation.z = drop.update(dt) + s.swing.x * 1.4; cable.rotation.x = s.swing.y * 1.4;
      nextArc -= dt * (0.12 + 2.2 * clamp(r.shake * 1.5) + 3 * clamp((r.worn - wornWas) / Math.max(dt, 1e-3) * 4));
      if (out && nextArc <= 0 && !gone()) {
        nextArc = 0.3 + Math.random() * 1.1;
        arcing = s.calm ? 0.25 : 1;
        cable.updateWorldMatrix(true, false);
        fling(tipAt.set(0, -CABLE - 0.12, 0).applyMatrix4(cable.matrixWorld), 0, s.calm ? 3 : 7 + Math.floor(Math.random() * 8), 3.4);
      }
      arcing = Math.max(0, arcing - dt * 7);
      arc(out ? arcing * (0.6 + 0.4 * Math.random()) : 0);

      // Smoke: as thick as the harm being done this moment, and a thread for as long as the mark is there.
      const rate = dt > 0 ? clamp(((r.worn - wornWas) / dt) * 6) : 0;
      wornWas = r.worn;
      smoulder += ((has('smokeFrom') && !gone() ? Math.max(0.1, rate, clamp((r.core - T.heatBad) * 4)) : 0) - smoulder) * (1 - Math.exp(-dt / 1.2));
      puffIn -= dt * (0.5 + smoulder * 11) * (smoulder > 0.02 ? 1 : 0);
      let smoking = false;
      puffs.forEach((p, i) => {
        if (p.age >= 1 && puffIn <= 0 && smoulder > 0.02) {
          puffIn += 1; p.age = 0; p.life = 2.2 + Math.random() * 1.8; p.size = 0.6 + 0.9 * Math.min(1, smoulder * 1.6);
          const [x, y, z] = SMOKE_AT[Math.random() < 0.72 ? 0 : 1];
          puffAt.setXYZ(i, x + (Math.random() - 0.5) * 0.5, y, z);
          p.v = [(Math.random() - 0.5) * 0.3, 1.3 + Math.random() * 0.9, 0.1];
          puffHow.setZ(i, Math.random());
        }
        if (p.age >= 1) return;
        smoking = true;
        p.age = Math.min(1, p.age + dt / p.life);
        // It rises, and hangs back from whatever pushes her.
        p.v[0] += (-s.view.felt[0] * 2.5 - p.v[0] * 0.6) * dt; p.v[2] += (s.view.felt[2] * 2.5 + 0.25 - p.v[2] * 0.6) * dt;
        puffAt.setXYZ(i, puffAt.getX(i) + p.v[0] * dt, puffAt.getY(i) + p.v[1] * dt, puffAt.getZ(i) + p.v[2] * dt);
        puffHow.setXY(i, p.age, (0.22 + 0.75 * p.age ** 0.7) * p.size);
      });
      smoke.visible = smoking;
      if (smoking) puffAt.needsUpdate = puffHow.needsUpdate = true;

      // Bits fall.
      alive = Math.max(0, alive - dt);
      flying.visible = alive > 0;
      if (alive > 0) {
        bits.forEach((b, i) => {
          if (b.life <= 0) return;
          b.life -= dt; b.v[1] -= 9 * dt;
          bitAt.setXYZ(i, bitAt.getX(i) + b.v[0] * dt, bitAt.getY(i) + b.v[1] * dt, bitAt.getZ(i) + b.v[2] * dt);
          bitHow.setX(i, Math.max(0, b.life / b.span));
        });
        bitAt.needsUpdate = bitHow.needsUpdate = true;
        bitPaint.uniforms.uUnit.value = s.unit ?? 1;
      }
      return { flicker, dome: dome + flash * 2.5, busy: smoking || alive > 0 || arcing > 0 || !drop.settled };
    },
  };
}
