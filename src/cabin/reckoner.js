// The reckoner: a small round hologram, low on the forward glass, that works out a star for whoever is scooping it.
//
// It comes up by itself when she is near a star with room in her tank. It is not sure of anything at first: it scans, its rings
// wander and shake, and then they close on the star and hold. From then on it shows, seen from the side and with her always at the top of it:
//
//   The globe       the star, in wire. Far off all of it; low down only the curve of it under her, as the picture leans in.
//   The shells      dotted amber where its gas begins; the gold band, where the scoop fills fast; the red line, where no ship lasts.
//   The path        where she is going, down to the star and past it, with the nose and the throttle left as they are. That is the thing to
//                   fly: keep it in the gold band.
//   Left            her tank, filling. Light runs up it as fuel comes in: the more, the faster. Full, it says so, and folds away.
//   Right           her heat: plain, what has reached the core; paler, what is in her already and on its way there. The number is the two together.
//
// TRUE     which shell she is between, when she crosses each, where the path comes to, the fuel and the heat.
// BENT     heights. The gold band and the red line are really a few hundredths of the star apart, and are drawn far enough apart to be flown
//          by. The way round the star is drawn at under half its length.
// INVENTED the light, the shaking, the sound of it. It has nothing to work out; it only looks that way.
import * as THREE from 'three';
import { printed } from '../look/print.js';
import { wander } from '../world/random.js';
import { arriveAt } from '../world/near-star.js';
import { tuning } from '../tuning.js';
import { LABEL, NUM } from './kit.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

const W = 14, H = 12.6, SIZE = 1.2, RAD = Math.PI / 180; // its sheet, and how many degrees of the eye one of it is
const POINTS = 21; // the path: how many places
/** How long it takes to be sure, in seconds. */
export const LOCKING = 2.6;
const LIGHT = '#a6efe2', PALE = '#e4fffa', GOLD = '#ffd470', HOT = '#ff8a4a', RED = '#ff5a40';
/** How high over the face each height is drawn, leaning right in: [height, drawn]. */
const ladder = ({ kill, full, good, top }, far) => [[0, 0], [kill, 1.5], [full, 2.5], [good, 4.3], [top, 6.9], [far, 8.9]];

/** Where a height is drawn. Above the gas it goes by ratios. */
export function drawnAt(height, bands, far) {
  const rungs = ladder(bands, Math.max(far, bands.top * 1.5)), i = Math.max(1, rungs.findIndex(([h]) => height <= h)), [[a, x], [b, y]] = height > rungs.at(-1)[0] ? rungs.slice(-2) : [rungs[i - 1], rungs[i]];
  const t = i === rungs.length - 1 || height > rungs.at(-1)[0] ? Math.log(height / a) / Math.log(b / a) : (height - a) / (b - a);
  return mix(x, y, clamp(t, 0, 1.03));
}

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
uniform sampler2D uWords;
uniform float uTime, uLevel, uGrow, uLock, uRound, uMiddle, uShip, uFuel, uFlow, uHeat, uHeatSoon, uDanger, uDone, uCalm;
uniform vec3 uShells; // gas begins, the top of the gold band, its foot
uniform float uKill;
uniform vec2 uPath[${POINTS}];
uniform float uGood[${POINTS}];
const vec3 LIGHT = vec3(.65, .94, .89), AMBER = vec3(1., .66, .3), GOLD = vec3(1., .83, .44), RED = vec3(1., .33, .24);
float hash(float n) { return fract(sin(n * 91.17) * 43758.5); }
float stroke(float d, float w, float px) { return 1. - smoothstep(w, w + px * 1.4, abs(d)); }
void main() {
  // It is thrown up from below: a line of light first, that opens.
  vec2 p = vAt; float px = fwidth(vAt.x) + .002;
  float open = uGrow; if (abs(p.y + .2) > 6.3 * open + .04) discard;
  float unsure = 1. - uLock, r = length(p), a = atan(p.x, p.y) * 57.29578; // a: clockwise from the top
  // Until it is sure, strips of it slip sideways.
  float strip = floor(p.y * 2.2 + uTime * 3.), slip = step(.86, hash(strip + floor(uTime * 11.))) * (hash(strip * 3.) - .5) * 1.4 * unsure * (1. - uCalm);
  p.x += slip;
  float inside = 1. - smoothstep(4.5, 5.0, r);
  vec3 sum = vec3(0.); float cover = 0.;
  #define LAY(c, k) { float k_ = clamp(k, 0., 1.); sum = sum * (1. - k_ * .6) + (c) * k_; cover = max(cover, k_); }

  // The star and its shells. Everything is measured from the star's middle.
  vec2 q = p - vec2(0., uMiddle); float far = length(q), round_ = atan(q.x, q.y) * 57.29578;
  // They are swept in, one way round, as it makes them out, and until then stand where they please.
  float sweep = smoothstep(0., 1., clamp(uLock * 1.5 - .1, 0., 1.)), turn = fract(round_ / 360. + .5 + uTime * .06 * unsure);
  float there = smoothstep(sweep, sweep - .08, turn - .001) + step(.999, sweep); there = min(1., there);
  if (inside > 0.) {
    if (far < uRound) {
      vec3 n = vec3(q / uRound, sqrt(max(0., 1. - dot(q, q) / (uRound * uRound))));
      float lean = .42; n.yz = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * n.yz;
      float lon = atan(n.x, n.z) * 57.29578 + uTime * 5., lat = asin(clamp(n.y, -1., 1.)) * 57.29578, every = uRound > 4. ? 7.5 : 30.;
      float gLon = abs(fract(lon / every + .5) - .5) * every, gLat = abs(fract(lat / every + .5) - .5) * every;
      float wire = max(1. - smoothstep(0., fwidth(lat) * 1.3 + .1, gLat), 1. - smoothstep(0., min(fwidth(lon), 8.) * 1.3 + .1, gLon));
      LAY(LIGHT, (wire * .3 + .035) * inside * smoothstep(.0, .35, uLock + .1))
    }
    LAY(LIGHT, stroke(far - uRound, .035, px) * .8 * inside)
    // The gold band, hatched, so that it is a place and not a line.
    float band = smoothstep(uShells.z, uShells.z + px, far) * smoothstep(uShells.y + px, uShells.y, far), hatch = .5 + .5 * step(.5, fract((q.x + q.y) * 1.7 - uTime * .25 * (1. - uCalm)));
    LAY(GOLD, band * (.1 + .09 * hatch + .1 * uDone) * there * inside)
    LAY(GOLD, (stroke(far - uShells.z, .04, px) * .75 + stroke(far - uShells.y, .02, px) * .5) * there * inside)
    float arc = round_ * .0174533 * uShells.x, dots = step(.45, fract(arc * 1.5));
    LAY(AMBER, stroke(far - uShells.x, .03, px) * dots * .7 * there * inside)
    LAY(RED, stroke(far - uKill, .055 + .05 * uDanger, px) * (.8 + .2 * uDanger) * there * inside)
    LAY(RED, smoothstep(uKill, uRound, far) * 0. + step(far, uKill) * step(uRound, far) * (.07 + .14 * uDanger) * there * inside)
    // A bright line goes through it while it looks.
    float scan = abs(p.y - mix(-5., 5., fract(uTime * .9)));
    LAY(LIGHT, exp(-scan * 5.) * .45 * unsure * inside)

    // Where she is going: beads of light that run on along the path.
    float path = 1e3, which = 0., good = 0.;
    for (int i = 0; i < ${POINTS - 1}; i++) {
      vec2 s = uPath[i], e = uPath[i + 1] - s; float k = clamp(dot(p - s, e) / max(1e-5, dot(e, e)), 0., 1.), d = length(p - s - e * k);
      if (d < path) { path = d; which = float(i) + k; good = mix(uGood[i], uGood[i + 1], k); }
    }
    vec3 way = good < 0. ? RED : mix(LIGHT, GOLD, good); float on = which / ${POINTS - 1}.;
    float run = .55 + .45 * step(.4, fract(which * .9 - uTime * 2.2 * (1. - uCalm)));
    LAY(way, stroke(path, mix(.1, .05, on), px) * run * mix(1., .35, on) * smoothstep(.6, 1., uLock) * inside)
    LAY(way, exp(-path * 2.6) * .22 * mix(1., .2, on) * smoothstep(.6, 1., uLock) * inside)
    // Her.
    vec2 h = p - vec2(0., uShip); float hull = max(abs(h.y) * 1.5 + h.x * .8 - .34, -h.x - .26);
    LAY(vec3(.93, 1., .98), 1. - smoothstep(0., px * 1.4, hull)) LAY(LIGHT, exp(-length(h) * 3.) * .35)
    LAY(LIGHT, stroke(length(h) - mix(3., .62, smoothstep(.55, .95, uLock)), .03, px) * step(.25, fract(atan(h.x, h.y) * .6366 + uTime * .1)) * (.35 + .4 * unsure) * smoothstep(.45, .6, uLock))
  }

  // The rim: four marks that close in on it and stop.
  float shut = mix(6.1, 5.0, smoothstep(0., .9, uLock)), spin = a + 150. * pow(unsure, 2.), mark = abs(mod(spin + 45., 90.) - 45.);
  LAY(LIGHT, stroke(r - shut, .035, px) * step(mark, 9.) * step(40., abs(abs(a) - 90.)) * .7)
  LAY(LIGHT, stroke(r - 5.0, .012, px) * .28)
  // Sure: one ring of light goes out from it.
  float sure = clamp((uLock - .92) / .08, 0., 1.); LAY(LIGHT, stroke(r - mix(3.5, 6., sure), .1, px) * sin(3.1416 * sure) * .5)

  // Her tank to the left and her heat to the right, in little steps, from the foot up.
  float side = sign(p.x), up = 1. - (abs(a) - 52.) / 76.; // 0 at the foot, 1 at the top
  if (r > 5.25 && r < 5.95 && up > 0. && up < 1.) {
    float steps = 22., cell = (floor(up * steps) + .5) / steps, gap = smoothstep(.5, .38, abs(fract(up * steps) - .5)), edge = smoothstep(5.25, 5.25 + px, r) * smoothstep(5.95, 5.95 - px, r) * gap;
    if (side < 0.) {
      float lit = step(cell, uFuel), run = pow(fract(cell * 1.6 - uTime * (.5 + 1.5 * uFlow)), 5.) * smoothstep(.01, .15, uFlow) * (1. - uCalm);
      float next = step(abs(cell - uFuel - .5 / steps), .5 / steps) * smoothstep(.01, .1, uFlow) * (.5 + .5 * sin(uTime * 9.));
      LAY(mix(LIGHT, GOLD, .35 + .65 * max(uDone, smoothstep(0., .3, uFlow))), edge * (.12 + lit * (.5 + .5 * run + .3 * uDone) + next * .6) * smoothstep(.2, .6, uLock))
    } else {
      vec3 c = cell < .5 ? mix(LIGHT, AMBER, cell * 1.6) : mix(AMBER, RED, smoothstep(.5, .8, cell));
      LAY(c, edge * (.12 + step(cell, uHeat) * .5 + step(cell, uHeatSoon) * (.34 + .1 * sin(uTime * 5. - cell * 9.) * (1. - uCalm))) * smoothstep(.2, .6, uLock))
    }
  }
  vec4 words = texture2D(uWords, (vAt + vec2(${W}., ${H}) * .5) / vec2(${W}., ${H}));
  LAY(words.a > .01 ? words.rgb / max(words.a, .3) * min(1., words.a / .3) : vec3(0.), words.a)

  // Faint lines across it, as in all her holograms, and a breath of dark behind, or it would be lost against a star.
  float lines = .86 + .14 * sin(gl_FragCoord.y * 2.1), edgeOfIt = smoothstep(.5, 0., abs(abs(vAt.y + .2) - 6.3 * open)) * (1. - step(.995, open));
  float round2 = 1. - smoothstep(5.2, 6.5, length(vAt * vec2(.96, 1.04))), labels = 1. - smoothstep(.6, 1.75, length((vec2(abs(vAt.x), vAt.y) - vec2(5.15, -4.15)) * vec2(1., .95)));
  float saying = 1. - smoothstep(.35, .7, length(vec2(max(0., abs(vAt.x) - 3.6) * .4, vAt.y + 5.6)));
  float dark = max(round2, max(labels, saying) * .85) * .84 * smoothstep(0., .6, open);
  vec3 light = sum * lines + LIGHT * edgeOfIt * .6, ground = mix(vec3(.01, .07, .085), vec3(.03, .15, .16), 1. - smoothstep(1., 5.5, r));
  float alpha = max(dark, clamp(cover, 0., 1.)) * uLevel;
  if (alpha < .01) discard;
  gl_FragColor = vec4(min(ground * (1. - min(1., cover + edgeOfIt)) + light, 1.), max(alpha, edgeOfIt * .5 * uLevel));
}`;

export function buildReckoner({ look, stage, flight, group, unit, put }) {
  let heading = '', words = '', tone = LIGHT, percent = '', hot = '';
  const map = printed(W, H, (pen) => {
    const how = { ...LABEL, weight: 600 };
    pen.text(heading, W / 2, H / 2 - 5.55, { ...how, size: 0.8, spacing: 0.1, fill: LIGHT });
    pen.text(words, W / 2, H / 2 + 5.6, { ...how, size: 0.84, fill: tone, max: 9.5 });
    pen.text('FUEL', W / 2 - 5.15, H / 2 + 3.75, { ...how, size: 0.62, fill: LIGHT }); pen.text(percent, W / 2 - 5.15, H / 2 + 4.55, { ...NUM, size: 0.95, fill: PALE });
    pen.text('HEAT', W / 2 + 5.15, H / 2 + 3.75, { ...how, size: 0.62, fill: LIGHT }); pen.text(hot, W / 2 + 5.15, H / 2 + 4.55, { ...NUM, size: 0.95, fill: PALE });
  }, { density: 52 });
  look.print.add(map);
  const u = Object.fromEntries(Object.entries({ uWords: map, uTime: 0, uLevel: 0, uGrow: 0, uLock: 0, uRound: 2, uMiddle: -1, uShip: 3, uFuel: 0, uFlow: 0, uHeat: 0, uHeatSoon: 0, uDanger: 0, uDone: 0, uCalm: 0, uKill: 1,
    uShells: new THREE.Vector3(), uPath: Array.from({ length: POINTS }, () => new THREE.Vector2()), uGood: Array(POINTS).fill(0) }).map(([k, value]) => [k, { value }]));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W * SIZE * unit, H * SIZE * unit), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vAt; void main(){ vAt = (uv - .5) * vec2(${W}., ${H}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: FRAGMENT }));
  sheet.visible = false; sheet.renderOrder = 2; group.add(sheet);

  const shown = { grow: 0, lock: 0, lean: 0, flow: 0, danger: 0, done: 0, fuel: 0, heat: 0, ship: 3 };
  let on = false, waited = 0, blip = 0, star = null, said = 0, state = 'dark', full = 0;
  /** Whether there is anything for it to do. Once up it stays while she is in the gas, and a little longer. */
  const wanted = (under, fuel) => {
    if (!under || !(under.top > 0)) return false;
    const near = under.height < (on ? 1.5 : 1.1) * arriveAt(flight.system.facts) * under.radius;
    return near && (fuel < (on ? 0.995 : 0.93) || (on && (under.height < under.top || full < 2)));
  };
  return {
    /** What it shows, for tools and tests. `state` is 'dark', 'locking', 'locked', 'scooping', 'full' or 'danger'; `path` the heights it expects, each with the seconds to it. */
    read: () => ({ state, lock: shown.lock, level: u.uLevel.value, words, heading, fuel: shown.fuel, flow: shown.flow, heat: shown.heat, lean: shown.lean, ship: u.uShip.value, shells: u.uShells.value.toArray().map((v) => v + u.uMiddle.value), kill: u.uKill.value + u.uMiddle.value }),
    get lock() { return on ? shown.lock : 0; },
    update(dt, s, { dir, power }) {
      const { ship } = flight, r = ship.readings, under = flight.quarry, ease = (k, to, rate) => { shown[k] += (to - shown[k]) * Math.min(1, dt * rate); };
      waited = wanted(under, r.fuel) ? waited + dt : 0;
      const was = on; on = waited > (on ? 0 : 0.9); // a moment to look at the star first
      if (on && !was) { Object.assign(shown, { lock: 0, flow: 0, danger: 0, done: 0, fuel: r.fuel, heat: r.core }); star = null; blip = 0; stage.sound?.hit({ pitch: 520, fall: 1.5, decay: 0.16, loud: 0.05, noise: 0.15, cut: 1900 }); }
      if (!on && was) stage.sound?.hit({ pitch: 620, fall: 0.6, decay: 0.14, loud: 0.035, noise: 0.15, cut: 1600 });
      ease('grow', on ? 1 : 0, on ? 7 : 9);
      sheet.visible = shown.grow > 0.02;
      if (!sheet.visible || !(under?.top > 0)) { state = 'dark'; if (!on) shown.lock = 0; u.uLevel.value = Math.min(u.uLevel.value, shown.grow); u.uGrow.value = shown.grow; return; }

      if (star !== under.name) { if (star) shown.lock = Math.min(shown.lock, 0.3); star = under.name; } // another star: it has to look again
      const before = shown.lock; shown.lock = Math.min(1, shown.lock + dt / (s.calm ? 0.5 : LOCKING));
      const unsure = s.calm ? 0 : (1 - smooth(0.15, 0.85, shown.lock));
      // It ticks as it looks, slower as it grows sure, and says so once.
      blip -= dt;
      if (shown.lock < 0.9 && blip <= 0) { blip = 0.09 + 0.16 * shown.lock; stage.sound?.hit({ pitch: 900 + 500 * wander(s.t * 9, 7, 1), fall: 1, decay: 0.02, loud: 0.02, noise: 0.2, cut: 2200 }); }
      if (before < 0.92 && shown.lock >= 0.92) for (const [pitch, after] of [[660, 0], [990, 0.09]]) stage.sound?.hit({ pitch, fall: 1, decay: 0.22, loud: 0.045, noise: 0.02, cut: 2400, after });

      const { radius } = under, far = arriveAt(flight.system.facts) * radius, at = (h) => drawnAt(h, under, far);
      ease('lean', smooth(5 * under.top, 1.5 * under.top, under.height), 1.8);
      const lean = shown.lean, scale = mix(0.4, 1, lean); u.uRound.value = mix(1.7, 9, lean); u.uMiddle.value = mix(-1.3, -13.1, lean);
      const astray = (i) => unsure * 0.55 * wander(s.t * 5, 3, 20 + i), out = (h, i) => u.uRound.value + Math.max(0, at(h) * scale + (i === undefined ? 0 : astray(i)));
      u.uShells.value.set(out(under.top, 0), out(under.good, 1), out(under.full, 2)); u.uKill.value = out(under.kill, 3);
      u.uShip.value = u.uMiddle.value + out(under.height);

      // The path, as far as it can be seen from here.
      const way = flight.foresee(POINTS); let lost = Infinity;
      way.forEach(({ height, round, t }, i) => {
        if (height < under.kill) lost = Math.min(lost, t);
        const h = Math.max(0, height), a = round * mix(0.9, 0.42, lean), long = out(h);
        u.uPath.value[i].set(long * Math.sin(a), u.uMiddle.value + long * Math.cos(a));
        u.uGood.value[i] = height < under.kill ? -1 : height < under.good ? (height < under.full * 0.98 ? 0.6 : 1) : 0;
      });
      const low = under.height < under.kill * 1.03, danger = shown.lock === 1 && (low || lost < 1.6), filled = r.fuel >= 0.995;
      full = filled ? full + dt : 0;
      ease('danger', danger ? 0.7 + 0.3 * (s.calm ? 1 : Math.sin(s.t * 10)) : 0, 9); ease('done', filled ? 1 : 0, 6); ease('flow', s.view.flow, 8); ease('fuel', r.fuel, 9); ease('heat', clamp(r.core), 6);
      state = shown.lock < 1 ? 'locking' : danger ? 'danger' : filled ? 'full' : s.view.flow > 0.015 ? 'scooping' : 'locked';

      // What it says. Numbers run before they settle.
      said -= dt;
      const gain = s.view.flow * tuning.ship.scoopPerSecond * 100;
      if (said <= 0) {
        said = 0.12;
        const run = () => String(Math.floor(1000 + Math.abs(wander(s.t * 31, 9, 5)) * 8999)), name = (under.main ? flight.system.name : under.name).toUpperCase();
        const next = [shown.lock > 0.45 || s.calm ? name : run() + ' ' + run(), state === 'locking' ? 'READING' : state === 'danger' ? 'PULL UP' : state === 'full' ? 'TANK FULL' : state === 'scooping' ? `TAKING FUEL  +${gain < 1 ? gain.toFixed(1) : Math.round(gain)}%` : under.height < under.top ? 'NO FUEL HERE' : 'LOCKED',
          state === 'danger' ? RED : state === 'scooping' || state === 'full' ? GOLD : LIGHT, unsure > 0.5 ? run().slice(0, 2) : `${Math.round(r.fuel * 100)}`, unsure > 0.5 ? run().slice(2) : `${Math.round(clamp(Math.max(r.core, ship.coreAhead)) * 100)}`];
        if (next.join() !== [heading, words, tone, percent, hot].join()) { [heading, words, tone, percent, hot] = next; map.redraw(); }
      }
      Object.entries({ uTime: s.calm ? 0 : s.t % 1000, uGrow: shown.grow, uLock: shown.lock, uFuel: shown.fuel, uFlow: shown.flow, uHeat: shown.heat, uHeatSoon: clamp(ship.coreAhead), uDanger: shown.danger, uDone: shown.done, uCalm: s.calm ? 1 : 0 }).forEach(([k, v]) => { u[k].value = v; });
      // Quiet while there is nothing in it; plainer as she goes down.
      const flicker = s.calm ? 1 : 1 - 0.35 * unsure * Math.max(0, wander(s.t * 23, 5, 9));
      u.uLevel.value = power * shown.grow * flicker * mix(0.8, 0.95, Math.max(lean, shown.danger));

      // Low and to the right of the ring, leaning a little towards her; nearer the middle on a narrow screen.
      const half = Math.atan(Math.tan((stage.camera.fov * RAD) / 2) * stage.camera.aspect) / RAD, aside = clamp(half - (W * SIZE) / 2 - 1, 0, 15.8) * RAD, down = Math.asin(dir[1]) - (aside > 11 * RAD ? 6 : 8.5) * RAD;
      put(sheet, [Math.sin(aside) * Math.cos(down), Math.sin(down), -Math.cos(aside) * Math.cos(down)]);
      if (!s.calm) { sheet.rotateY(-0.16 + 0.02 * wander(s.t * 0.5, 5, 2)); sheet.rotateX(0.02 * wander(s.t * 0.4, 5, 3)); }
    },
  };
}
