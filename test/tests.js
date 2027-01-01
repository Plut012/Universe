// Proves the claims that can be proven, using the project's own modules in a real browser.
// Expected values are worked out here a second way, or copied from the brief, never read back
// from the module under test. Run with ./test.sh; ./test.sh --prove checks each test can fail.
// A test may run after any other, or alone: it must not count on what another left behind.
import * as THREE from 'three';
import { Stage } from '../src/stage.js';
import { loadCatalogue } from '../src/sky/catalogue.js';
import { loadFonts } from '../src/look/print.js';
import { Sky } from '../src/sky/sky.js';
import { direction, facing, magnitudeFrom, separation, sunMagnitudeFrom, yearLightLeft, decimalYear } from '../src/sky/coords.js';
import { longWave } from '../src/cockpits/long-wave.js';
import { starSight } from '../src/cockpits/star-sight.js';
import { prism } from '../src/cockpits/prism.js';
import { reduce, takeMark } from '../src/cockpits/sighting.js';
import { planck } from '../src/cockpits/spectra.js';
import { BANDS, alongBand } from '../src/cockpits/stations.js';
import { livingShip } from './living-ship.js';
import { spaceOutside } from './space-outside.js';
import { cabinTests } from './cabin.js';
import { flyingTests } from './flying.js';
import { handsAndTablet } from './hands-and-tablet.js';
import { starPower } from './star-power.js';
import { saturnTests } from './saturn.js';
import { planetTests } from './planets.js';
import { mouseHand } from './mouse-hand.js';
import { hologramTests } from './hologram.js';
import { realStars } from './real-stars.js';
import { weightTests } from './weight.js';
import { tuning } from '../src/tuning.js';

const results = [];
const rad = (d) => (d * Math.PI) / 180;
class Failed extends Error {}
const ok = (yes, what) => { if (!yes) throw new Failed(what); };
const near = (got, want, within, what) => ok(Math.abs(got - want) <= within, `${what}: got ${got}, wanted ${want} ± ${within}`);

// Nothing runs while the tests are being read: each is put on this list, and then run on its own, in any order (the foot of this file).
// `alone` is for a test that measures time. tools/test.py gives it a browser of its own, as plain as anybody's, and `await quiet()` in it waits until all the
// other tests are done.
const all = [];
let reading = 'own'; // the group being read
async function test(name, run, { alone = false } = {}) { all.push({ group: reading, name, run, alone }); }

const [stars] = await Promise.all([loadCatalogue(), loadFonts()]);
const stage = new Stage(document.getElementById('room'), stars);
stage.frozen = true;
const run = (seconds, draw = false) => { for (let i = 0; i < seconds * 60; i++) stage.step(1 / 60, draw); };

// --- A small eye that renders the real sky and lets us look at pixels ---------------------------
const SIZE = 600, FIELD = 34;
const target = new THREE.WebGLRenderTarget(SIZE, SIZE);
const plain = { deep: '#000000', ground: '#000000', band: '#000000', bandLight: '#000000' };
const starsOnly = new Sky(stars, plain);
starsOnly.starUniforms.uStyle.value = 0;
function picture(sky, ra, dec, field = FIELD) {
  const eye = new THREE.PerspectiveCamera(field, 1, 0.1, 100);
  facing(direction(ra, dec), eye.quaternion);
  eye.updateMatrixWorld();
  sky.renderThrough(stage.renderer, eye, target, { size: 1.4 });
  const px = new Uint8Array(SIZE * SIZE * 4);
  stage.renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
  // Total light in a small square round a point. x runs right, y runs up, both from the centre.
  const at = (x, y, reach = 5) => {
    const sum = [0, 0, 0];
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const col = Math.round(SIZE / 2 + x) + i, row = Math.round(SIZE / 2 + y) + j;
      if (col < 0 || row < 0 || col >= SIZE || row >= SIZE) continue;
      for (let k = 0; k < 3; k++) sum[k] += px[(row * SIZE + col) * 4 + k];
    }
    return { light: sum[0] + sum[1] + sum[2], red: sum[0], blue: sum[2] };
  };
  // Where a star belongs, by the textbook tangent-plane formula, with east to the LEFT.
  const place = (star) => {
    const a = rad(star.ra - ra), d = rad(star.dec), d0 = rad(dec);
    const c = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
    const scale = SIZE / 2 / Math.tan(rad(field / 2));
    return [-(Math.cos(d) * Math.sin(a) / c) * scale, ((Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / c) * scale];
  };
  return { at, place };
}

await test('East is left when north is up, looking out at the sky', () => {
  const eye = facing(direction(80, 0)), toEye = eye.clone().invert();
  const east = direction(85, 0).applyQuaternion(toEye), north = direction(80, 5).applyQuaternion(toEye);
  ok(east.x < -0.05, `a point 5° east should be left of centre, but x = ${east.x.toFixed(3)}`);
  ok(north.y > 0.05, `a point 5° north should be above centre, but y = ${north.y.toFixed(3)}`);
});

await test('Orion’s stars are drawn in the right places, and not in mirror image', () => {
  const { at, place } = picture(starsOnly, 84, 0);
  const seen = ['Betelgeuse', 'Bellatrix', 'Alnitak', 'Alnilam', 'Mintaka', 'Saiph', 'Rigel'].map((name) => {
    const [x, y] = place(stars.get(name)), right = at(x, y).light, wrong = at(-x, y).light;
    ok(right > 2500, `${name} should be at ${x.toFixed()}, ${y.toFixed()} but only ${right} light is there`);
    if (Math.abs(x) > 40) ok(right > wrong * 3, `${name} is as bright in the mirrored place (${wrong}) as the right one (${right})`);
    return name;
  });
  const b = at(...place(stars.get('Betelgeuse'))), r = at(...place(stars.get('Rigel')));
  ok(b.red / b.blue > r.red / r.blue + 0.3, 'Betelgeuse should be redder than Rigel');
  return `${seen.length} stars found in the picture`;
});

await test('Seen through each cabin window, east is left and Orion is in view at the start', () => {
  for (const make of [longWave, prism]) {
    const cockpit = stage.enter(make);
    run(0.2);
    const [b, r] = ['Betelgeuse', 'Rigel'].map((n) => stars.get(n).direction.clone().multiplyScalar(10).applyMatrix4(cockpit.sky.camera.matrixWorldInverse.copy(new THREE.Matrix4().makeRotationFromQuaternion(cockpit.sky.camera.quaternion).invert())).applyMatrix4(cockpit.sky.camera.projectionMatrix));
    ok(b.x < r.x && b.y > r.y, 'Betelgeuse should be up and left of Rigel');
    // In screen units, -1..1. The sill hides what is below about -0.35.
    for (const p of [b, r]) ok(Math.abs(p.x) < 0.8 && p.y < 0.85 && p.y > -0.35, `out of the window at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
  }
});

await test('The Milky Way lies on the true galactic plane', () => {
  const sky = new Sky(stars, { deep: '#000000', ground: '#000000', band: '#ffffff', bandLight: '#ffffff' });
  sky.points.visible = false;
  // The plane is every direction at 90° to the galactic pole (J2000: 192.86, +27.13).
  const pole = direction(192.86, 27.13), one = new THREE.Vector3(0, 1, 0).cross(pole).normalize(), two = pole.clone().cross(one);
  const lightAt = (v) => { const { ra, dec } = (({ x, y, z }) => ({ ra: (Math.atan2(-z, x) * 180) / Math.PI, dec: (Math.asin(y) * 180) / Math.PI }))(v); return picture(sky, ra, dec, 8).at(0, 0, 250).light; };
  let on = 0, mirrored = 0, off = 0;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, v = one.clone().multiplyScalar(Math.cos(a)).addScaledVector(two, Math.sin(a));
    on += lightAt(v);
    mirrored += lightAt(new THREE.Vector3(-v.x, v.y, v.z));
    off += lightAt(v.clone().multiplyScalar(0.64).addScaledVector(pole, i % 2 ? 0.77 : -0.77));
  }
  sky.dispose();
  ok(on > 8 * off, `the band should outshine the sky 50° away: ${on} against ${off}`);
  ok(on > 1.3 * mirrored, `the band should not be mirrored: ${on} against ${mirrored}`);
});

await test('Star brightness follows the inverse-square law', () => {
  const sirius = stars.get('Sirius');
  near(magnitudeFrom(sirius.absolute, sirius.ly), sirius.mag, 1e-9, 'Sirius from home keeps its catalogue magnitude');
  near(magnitudeFrom(sirius.absolute, sirius.ly * 10) - sirius.mag, 5, 1e-9, 'ten times as far is 100 times fainter, five magnitudes');
  near(sunMagnitudeFrom(32.6156), 4.83, 1e-9, 'the Sun from ten parsecs');
  near(sunMagnitudeFrom(1.5813e-5), -26.74, 0.03, 'the Sun from Earth');
});

await test('The drawn sky changes with the ship’s place', () => {
  const look = (name, fraction) => {
    const s = stars.get(name);
    starsOnly.ship.copy(s.direction).multiplyScalar(s.ly * fraction);
    const p = picture(starsOnly, s.ra, s.dec, 10).at(0, 0, 14).light;
    starsOnly.ship.set(0, 0, 0);
    return p;
  };
  for (const name of ['Vega', 'Betelgeuse']) {
    const back = look(name, -3), home = look(name, 0), close = look(name, 0.8);
    ok(back < home * 0.75, `${name} should fade when we back away: ${back} against ${home}`);
    ok(close > home * 1.5, `${name} should brighten as we approach: ${close} against ${home}`);
  }
  // The Sun is one more star, once we have left it: looking back from Alpha Centauri.
  const away = stars.get('Alpha Centauri');
  starsOnly.ship.copy(away.direction).multiplyScalar(away.ly - 0.01);
  const back = [1, 0].map((hidden) => { starsOnly.starUniforms.uSunHidden.value = hidden; return picture(starsOnly, (away.ra + 180) % 360, -away.dec, 10).at(0, 0, 14).light; });
  starsOnly.ship.set(0, 0, 0);
  ok(back[1] > back[0] + 5000, `the Sun should shine in the sky behind us: ${back}`);
  const from = (ship, n) => stars.get(n).direction.clone().multiplyScalar(stars.get(n).ly).sub(ship);
  const ship = stars.get('Rigel').direction.clone().multiplyScalar(400), home = new THREE.Vector3();
  const gap = (s) => separation(from(s, 'Betelgeuse'), from(s, 'Rigel'));
  ok(gap(ship) > gap(home) * 1.8, 'Orion should come apart on the way to Rigel');
  return `Betelgeuse to Rigel: ${gap(home).toFixed(1)}° from home, ${gap(ship).toFixed(1)}° from 400 light-years out`;
});

await test('The year on the card is now minus the light-years', () => {
  const december = decimalYear(new Date(2026, 11, 28));
  near(december, 2026.989, 0.002, '28 December 2026 as a decimal');
  for (const [ly, year] of [[862.85, 1164], [8.6, 2018], [4.32, 2022], [1976.7, 50]]) near(yearLightLeft(ly, december), year, 0, `light from ${ly} light-years away`);
  near(yearLightLeft(100), Math.floor(decimalYear() - 100), 0, 'today');
});

await test('Every Long Wave station is on its band, at its catalogue distance', () => {
  let n = 0;
  for (const b of BANDS) for (const name of Object.keys(b.stations)) {
    const { ly } = stars.get(name), at = alongBand(b, ly);
    ok(ly && at >= 0 && at <= 1, `${name} at ${ly} light-years is off the ${b.name} band`);
    near(at, Math.log10(ly / b.from) / Math.log10(b.to / b.from), 1e-9, name);
    n++;
  }
  return `${n} stations`;
});

await test('Long Wave: the lever needs a lock, goes to Rigel and comes home', () => {
  const c = stage.enter(longWave), { flywheel, lever } = c.parts;
  run(0.5);
  ok(c.state().tuned === 'Rigel' && c.state().signal > 0.9, 'it should open tuned to Rigel');
  const home = flywheel.angle;
  flywheel.rotor.jump(home + 1);
  run(0.1);
  lever.press();
  run(1);
  ok(c.state().lever === 0 && c.state().ship === 0, 'the lever should refuse between stations');
  flywheel.rotor.jump(home);
  run(0.5);
  lever.press();
  run(20);
  near(c.state().ship, 862.85, 0.01, 'light-years from home on arrival');
  ok(c.state().arrived, 'the card should add its line about the Sun');
  lever.press();
  run(20);
  near(c.state().ship, 0, 1e-6, 'light-years from home after coming back');
});

await test('Star Sight: the angle and error arithmetic', () => {
  const [rigel, sirius] = [stars.get('Rigel'), stars.get('Sirius')];
  // Spherical law of cosines, worked separately.
  const angle = (a, b) => Math.acos(Math.sin(rad(a.dec)) * Math.sin(rad(b.dec)) + Math.cos(rad(a.dec)) * Math.cos(rad(b.dec)) * Math.cos(rad(a.ra - b.ra))) * 180 / Math.PI;
  const list = [rigel, sirius];
  const exact = reduce(takeMark(rigel.ra, rigel.dec, list), takeMark(sirius.ra, sirius.dec, list));
  near(exact.real, angle(rigel, sirius), 1e-6, 'true angle, Rigel to Sirius');
  near(exact.error, 0, 1e-6, 'perfect sights have no error');
  const low = takeMark(rigel.ra, rigel.dec + 0.5, list), off = reduce(low, takeMark(sirius.ra, sirius.dec, list));
  near(low.off, 0.5, 1e-6, 'a sight half a degree north is half a degree off');
  const want = Math.abs(angle({ ra: rigel.ra, dec: rigel.dec + 0.5 }, sirius) - angle(rigel, sirius));
  near(off.error, want, 1e-6, 'error of the pair');
  ok(want > 0.1, 'the example should have a real error');
  ok(takeMark(rigel.ra, rigel.dec + 3, list) === null, 'three degrees off is not a mark');
  return `Rigel to Sirius is ${exact.real.toFixed(2)}°`;
});

await test('Star Sight: working the cranks, guard and MARK prints a true result', () => {
  const c = stage.enter(starSight), { guard, mark } = c.parts, [a, b] = [stars.get('Rigel'), stars.get('Aldebaran')];
  run(0.3);
  c.aim(a.ra, a.dec);
  run(0.3);
  mark.press(); run(0.5);
  ok(c.state().marks.length === 0, 'MARK should not work under a closed guard');
  guard.press(); run(0.8);
  mark.press(); run(3);
  c.aim(b.ra + 0.3, b.dec); run(0.3);
  mark.press(); run(9);
  const { marks, lines, known } = c.state();
  ok(marks.length === 2 && marks[0][0] === 'Rigel' && marks[1][0] === 'Aldebaran', `marked ${JSON.stringify(marks)}`);
  near(marks[1][1], 0.3 * Math.cos(rad(b.dec)), 0.001, 'how far off the second sight was');
  ok(lines.some((l) => /^TRUE\s+26\.4\d°$/.test(l)), `Rigel to Aldebaran should print about 26.4°: ${lines.join(' | ')}`);
  ok(lines.some((l) => l.includes('NOT')) && known === 1, 'it should say this is not a position');
});

await test('Prism: lamps light on the right lines, for the right stars', () => {
  const lines = { H: [656.3, 486.1, 434.0, 410.2], He: [587.6, 447.1], Na: [589.0], Mg: [517.3], Fe: [527.0, 438.3], Ca: [393.4, 396.8, 422.7], TiO: [616, 665, 705] };
  const shows = [['H', 'He'], ['H'], ['H', 'Ca', 'Fe', 'Na', 'Mg'], ['H', 'Ca', 'Fe', 'Na', 'Mg'], ['H', 'Ca', 'Fe', 'Na', 'Mg', 'TiO']]; // Rigel, Sirius, Sun, Arcturus, Betelgeuse
  const c = stage.enter(prism), { sweep, keys } = c.parts, top = sweep.rotor.max;
  const go = (nm) => { sweep.rotor.jump(((nm - 380) / 370) * sweep.rotor.max); run(0.1); run(1.2); };
  run(0.2);
  let checked = 0;
  for (let s = 0; s < 5; s++) {
    if (s !== 4 || c.state().star !== 'Betelgeuse') { keys[s].press(); run(0.4); }
    for (const [element, at] of Object.entries(lines)) for (const nm of at) {
      go(nm + 0.4);
      const lit = c.state().lamps[element] > 0.6, should = shows[s].includes(element);
      ok(lit === should, `${c.state().star}: ${element} at ${nm} nm should be ${should ? 'lit' : 'dark'} (${c.state().lamps[element]})`);
      checked++;
    }
    for (const nm of [470, 550, 640, 740]) { // plain stretches of every star's light
      go(nm);
      const on = Object.entries(c.state().lamps).filter(([, v]) => v > 0.6);
      ok(on.length === 0, `${c.state().star}: nothing should be lit at ${nm} nm, but ${on.join()}`);
      checked++;
    }
  }
  ok(top > 0);
  return `${checked} star and wavelength pairs`;
});

await test('Prism: smooth brightness follows Planck’s curve', () => {
  // Wien: the peak of a 5,772 K body is at 2897.8 / 5772 micrometres = 502 nm.
  let best = 0;
  for (let nm = 380; nm <= 750; nm += 0.5) if (planck(nm, 5772) > planck(best || 380, 5772)) best = nm;
  near(best, 502, 1.5, 'peak of the Sun’s curve');
  const tilt = (k) => planck(420, k) / planck(700, k);
  ok(tilt(12100) > tilt(9900) && tilt(9900) > tilt(5772) && tilt(5772) > tilt(4300) && tilt(4300) > tilt(3600), 'hotter stars should be bluer');
});

await test('Reduced motion cuts travel to arrival', () => {
  const real = stage.calm;
  stage.calm = { matches: true };
  const c = stage.enter(longWave);
  run(0.2);
  c.parts.lever.press();
  run(0.1);
  const { ship } = c.state();
  stage.calm = real;
  near(ship, 862.85, 0.01, 'light-years travelled in a tenth of a second');
});

await test('Leaving a cockpit frees everything it made', () => {
  const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures, ${stage.shelf.children.length} controls`; };
  const visit = (make) => { stage.enter(make); run(0.1, true); };
  [longWave, starSight, prism].forEach(visit);
  stage.leave();
  const first = count();
  for (let i = 0; i < 3; i++) [longWave, starSight, prism].forEach(visit);
  stage.leave();
  ok(count() === first, `after one round ${first}; after four ${count()}`);
  return first;
});

// Every group of tests is listed here and nowhere else: tools/test.py counts the tests in each file, and fails if a group or a test was left out.
const GROUPS = {
  livingShip: () => livingShip({ test, ok, near, stars }),
  spaceOutside: () => spaceOutside({ test, ok, near, stars, renderer: stage.renderer }),
  cabinTests: () => cabinTests({ test, ok, near, stars, stage, run }),
  flyingTests: () => flyingTests({ test, ok, near, stars, stage, run }),
  handsAndTablet: () => handsAndTablet({ test, ok, near, stars, stage, run }),
  saturnTests: () => saturnTests({ test, ok, near, stars, stage, run }),
  planetTests: () => planetTests({ test, ok, near, stars, stage, run }),
  starPower: () => starPower({ test, ok, near, stars, stage, run }),
  mouseHand: () => mouseHand({ test, ok, near, stars, stage, run }),
  hologramTests: () => hologramTests({ test, ok, near, stars, stage, run }),
  realStars: () => realStars({ test, ok, near, stars }),
  weightTests: () => weightTests({ test, ok, near, stars, stage, run }),
};
const unread = []; // groups that broke before all of their tests were listed
for (const [name, tests] of Object.entries(GROUPS)) {
  reading = name;
  try { await tests(); } catch (e) { unread.push({ name: `The group of tests called ${name} can be read`, passed: false, seconds: 0, note: String(e.stack ?? e) }); }
}

const tuned = JSON.stringify(tuning), calm = stage.calm, chance = Math.random;
/** Chance, from a seed, the same each time. */
const dice = (text) => { let a = [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Runs one test from a clean start: nobody aboard, no hand on anything, and chance that falls the same way every time. */
async function perform({ name, run: does }, quiet = () => {}) {
  const began = performance.now(), result = { name, passed: true, note: '' };
  stage.leave(); stage.held = false; stage.pointer = { x: 0, y: 0 }; stage.calm = calm; stage.fingers.clear(); if (stage.paused) stage.pause(false);
  stage.head.x.set(0); stage.head.y.set(0); Object.assign(stage, { still: 0, rested: 0, pressed: false, evenFrame: false });
  Math.random = dice(name + (asked.get('dice') ?? ''));
  try { result.note = (await does({ quiet })) ?? ''; }
  catch (e) { Object.assign(result, { passed: false, note: e instanceof Failed ? e.message : String(e.stack ?? e) }); }
  Math.random = chance;
  if (JSON.stringify(tuning) !== tuned) { for (const [k, v] of Object.entries(JSON.parse(tuned))) if (v && typeof v === 'object') Object.assign(tuning[k], v); else tuning[k] = v; if (result.passed) Object.assign(result, { passed: false, note: 'it left the tuning changed for whatever comes after it' }); }
  results.push(Object.assign(result, { seconds: (performance.now() - began) / 1000 }));
  document.getElementById('out').textContent = results.map((r) => `${r.passed ? 'pass' : 'FAIL'}  ${r.name}${r.note ? `\n      ${r.note}` : ''}`).join('\n');
  return result;
}

// Opened by hand the page runs everything; ?group= runs one group, ?only= the tests with those words in their name, and ?dice=2 throws chance another way.
// Opened by tools/test.py (?page=) it asks there for each test, until there are none left.
const asked = new URLSearchParams(location.search), only = asked.get('only'), page = asked.get('page');
const ask = async (said) => (await fetch('../next', { method: 'POST', body: JSON.stringify({ page, at: location.pathname, ...said }) })).json();
if (page && !only) {
  const gl = stage.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
  let next = await ask({ tests: all.map(({ group, name, alone }) => ({ group, name, alone })), unread, gl: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown' });
  while (next.run !== undefined) next = await ask({ result: await perform(all[next.run], () => ask({ quiet: true })) });
} else {
  if (!only) results.push(...unread);
  for (const one of all) if ((!only || one.name.includes(only)) && (!asked.get('group') || asked.get('group') === one.group)) await perform(one);
  if (!results.length) document.getElementById('out').textContent = 'No test is called that.';
  if (page) { const next = await ask({ results }); if (next.go) location.replace(next.go); }
}
