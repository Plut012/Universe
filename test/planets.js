// Proves the other worlds and the port: that each is where it is and as it is, that any of them can be crossed to and
// passed, that the sight says one name and means it, and that Earth, and only Earth, takes her in, mends her and keeps what she brings.
import * as THREE from 'three';
import { dayNow as today } from '../src/sky/coords.js';
import { begin, game, packed } from '../src/game.js';
import { makeSpace } from '../src/space/space.js';
import { factsFor } from '../src/world/star-facts.js';
import { Ship } from '../src/ship/ship.js';
import { Flight } from '../src/world/flight.js';
import { Ledger } from '../src/world/ledger.js';
import { cross, dot, plus, size, swing, times, turned, unit } from '../src/world/near-star.js';
import { airBands, ringCrossed } from '../src/world/worlds.js';
import { crossTo, flyBy, jumpTo, makePort, pass, steer, sunward } from './pilots.js';

const f = (v, n = 2) => v.toFixed(n), RAD = Math.PI / 180, on = (...at) => today(new Date(Date.UTC(...at))), DAY = on(2026, 11, 30);
const OTHERS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

export async function planetTests({ test, ok, near, stars, stage, run }) {
  const fresh = (seed = 3, day = DAY) => new Flight({ ship: new Ship({ seed }), stars, seed, day });
  const the = (flight, id) => flight.worlds.find((w) => w.id === id);
  const off = (a, b) => Math.atan2(size(cross(a, b)), dot(a, b)) / RAD;
  /** Puts her `far` radii from a world's middle, on `side` of it, going `velocity`. */
  const put = (flight, id, side, far, velocity = [0, 0, 0]) => Object.assign(flight, { crossing: null, port: false, away: true, calling: 0, beside: the(flight, id), at: times(unit(side), far), velocity, turning: [0, 0, 0], pass: { id, frames: [], taking: 0, low: false, resting: false, height: 9, depth: 0, closing: 0 } });

  await test('Every planet is where it truly is today, and so is the Moon', () => {
    // astropy 8, its built-in ephemeris, 30 December 2026, from the Sun, in this project's axes, in astronomical units. It has no Pluto.
    const AU = 149597870.7 / 695700, want = { mercury: [0.0240, -0.2194, 0.4061], venus: [-0.5351, 0.2245, -0.4236], earth: [-0.1353, 0.3874, -0.8937], mars: [-1.0034, 0.5660, -1.1749], jupiter: [-3.9807, 1.4808, -3.2287], saturn: [9.1236, 0.5281, -2.2306], uranus: [8.6119, 6.8825, -15.9928], neptune: [29.8213, 0.0001, -1.8140] };
    const flight = fresh(), said = [];
    for (const [id, at] of Object.entries(want)) { const w = the(flight, id), wide = off(w.at, at); ok(wide < 1.1 && Math.abs(size(w.at) / AU / size(at) - 1) < 0.002, `${id}: ${f(wide)}° off`); said.push(`${id} ${f(wide)}°`); }
    ok(flight.worlds.length === 9 && size(the(flight, 'pluto').at) / AU > 34 && size(the(flight, 'pluto').at) / AU < 36.5, 'and Pluto is some 35 off, going out');
    for (const [day, at] of [[DAY, [-0.9980, -0.0380, -0.0495]], [on(2027, 2, 11), [0.9328, 0.2126, -0.2911]], [on(2035, 4, 5), [0.9948, 0.0058, -0.1013]]]) ok(off(the(fresh(3, day), 'earth').facts.moons[0].at, at) < 0.3, 'the Moon');
    return said.join(', ');
  });

  await test('Each has the right side to the Sun: noon at Greenwich, and Uranus on its side', () => {
    // At noon Universal Time the Sun is over Greenwich, give or take a quarter of an hour; its height over the equator is the season's.
    for (const [day, hour, height] of [[on(2026, 11, 21, 12), 0, -23.4], [on(2027, 5, 21, 18), 90, 23.4], [on(2027, 2, 20, 6), -90, 0]]) {
      const { at, facts } = the(fresh(3, day), 'earth'), sun = unit(times(at, -1)), east = Math.atan2(dot(sun, cross(facts.pole, facts.meridian)), dot(sun, facts.meridian)) / RAD;
      near(((east + hour + 540) % 360) - 180, 0, 4.5, `degrees east of where it should be overhead`); near(Math.asin(dot(sun, facts.pole)) / RAD, height, 0.8, 'the height of the Sun over the equator');
    }
    // From the sheets: how far each leans from upright on its own orbit. The orbit's upright is found from two places on it.
    for (const [id, lean] of [['mercury', 0.03], ['mars', 25.19], ['jupiter', 3.13], ['saturn', 26.73], ['uranus', 82.23], ['neptune', 28.32], ['venus', 2.64], ['pluto', 60.5]]) {
      const a = the(fresh(3, DAY), id), b = the(fresh(3, DAY + 20), id), up = unit(cross(a.at, b.at)), tilt = off(a.facts.pole, up);
      near(Math.min(tilt, 180 - tilt), lean, 1, `${id} leans`); // counted from whichever end of it is nearer
    }
  });

  await test('Air by one rule: deep at Venus, shallow at Jupiter, none to feel at Mercury, Mars and Pluto, and Saturn’s as it was', () => {
    const top = Object.fromEntries(fresh().worlds.map((w) => [w.id, airBands(w.facts)]));
    near(top.saturn.top, 0.035 * Math.log(50), 1e-9, 'the top of Saturn’s'); near(top.saturn.kill, 0.035 * Math.log(1 / 0.45), 1e-9, 'where it kills');
    for (const id of ['mercury', 'mars', 'pluto']) ok(top[id].top === 0 && top[id].kill === 0, `${id} has none worth the name`);
    ok(top.venus.top > top.earth.top && top.earth.top > top.saturn.top && top.uranus.top > top.neptune.top && top.neptune.top > top.jupiter.top && top.jupiter.top > 0.05, 'in the order of their true depths for their size');
    // Low over Venus she takes in gas; as low over Mars there is next to nothing.
    const low = (id) => { const flight = fresh(), side = cross(the(flight, id).facts.pole, [1, 0, 0]); for (let t = 0; t < 2; t += 1 / 60) { put(flight, id, side, 1.06, times(the(flight, id).facts.pole, 0.8)); flight.step(1 / 60); } return flight.ship.readings.fuelFlow; };
    ok(low('venus') > 0.3 && low('mars') < 0.01 && low('mercury') === 0, `fuel coming in: Venus ${f(low('venus'))}, Mars ${f(low('mars'), 4)}`);
    return Object.entries(top).map(([id, b]) => `${id} ${f(b.top)}`).join(', ');
  });

  await test('Ground kills wherever there is ground, and rings hurt only where they are thick', () => {
    for (const id of ['mercury', 'mars', 'pluto', 'earth']) {
      const flight = fresh(), why = []; flight.ship.on('destroyed', (e) => why.push(e.why));
      put(flight, id, [1, 0.2, 0.1], 1.6, times(unit([1, 0.2, 0.1]), -1)); pass(flight, () => flight.phase !== 'cruise', () => {}, 5);
      ok(why.length === 1 && (id === 'earth' || why[0] === 'surface'), `${id}: ${why}`);
    }
    const KM = { jupiter: 69911, uranus: 25362, neptune: 24622 }, through = (id, km) => {
      const flight = fresh(), { facts } = the(flight, id), out = unit(cross(facts.pole, [1, 0, 0]));
      put(flight, id, [1, 0, 0], 2, times(facts.pole, -0.5)); flight.at = plus(times(out, km / KM[id]), facts.pole, 0.01);
      const met = ringCrossed(facts, plus(times(out, km / KM[id]), facts.pole, 0.001), plus(times(out, km / KM[id]), facts.pole, -0.001)); pass(flight, (t) => t > 0.2, () => {}); return [met.thick, flight.ship.readings.hull];
    };
    for (const [id, km] of [['jupiter', 126000], ['neptune', 41900], ['neptune', 62933], ['uranus', 49000]]) { const [thick, hull] = through(id, km); ok(hull > 0.88 && thick < 0.1, `${id} at ${km} km: ${thick} thick, hull ${f(hull)}`); }
    const [thick, hull] = through('uranus', 51149); ok(thick > 1 && hull < 0.2, `Uranus's Epsilon ring is thin across and thick through: hull ${f(hull)}`);
  });

  await test('Any of them can be crossed to from Earth, whatever the date, in about a minute, and passed low, and lived through', () => {
    const lines = [];
    for (const id of OTHERS) {
      const seconds = [], share = []; let lost = 0;
      for (let i = 0; i < 10; i++) {
        const flight = fresh(i, DAY + i * 397), t = crossTo(flight, id, { hold: 3.5, drop: 12 });
        ok(t !== null, `${id}, date ${i}: ended ${flight.phase} beside ${flight.beside?.id}`);
        ok(size(flight.at) > 5 && size(flight.at) < 13 && size(flight.velocity) < 1.9, `${id}: let go at ${f(size(flight.at))} radii, at ${f(size(flight.velocity))}`);
        seconds.push(t); const log = flyBy(flight, { height: 0.4 }); if (log.destroyed) lost++; else share.push(log.share);
      }
      ok(Math.max(...seconds) < (id === 'pluto' ? 80 : 68) && lost <= 1, `${id}: up to ${f(Math.max(...seconds), 0)} s, ${lost} of 10 lost`);
      ok(Math.min(...share) > 0.05, `${id}: a pass worth only ${f(Math.min(...share))}`);
      lines.push(`${id} ${f(Math.min(...seconds), 0)} to ${f(Math.max(...seconds), 0)} s, ${lost} lost`);
    }
    return lines.join('; ');
  });

  await test('The throttle: shut, it creeps up on a small world as on a great one; open, none is more than half a minute off', () => {
    const at = (id, throttle) => { const flight = sunward(fresh()), w = the(flight, id), way = unit(plus(w.at, [0, 40, 0], -1)); Object.assign(flight, { at: [0, 40, 0], velocity: [0, 0, 0], heading: swing([0, 0, -1], way), skim: { height: 39, depth: 0, closing: 0 } }); ok(flight.cross(true) === null && flight.heeded.id === id, `bound for ${flight.heeded?.id}`); const far = size(plus(w.at, flight.at, -1)); pass(flight, (t) => t > (throttle ? 5 : 6), () => { flight.ship.controls.throttle = throttle; }); return { pace: size(flight.velocity), w, far }; };
    for (const id of ['mercury', 'saturn', 'pluto']) { const { pace, w } = at(id, 0); near(pace / w.radius, 1.2, 0.05, `radii of ${id} a second, shut`); }
    for (const [id, most] of [['saturn', 28], ['neptune', 28], ['pluto', 28], ['mars', 10]]) { const { pace, far } = at(id, 1); ok(pace > 0.8 * far / most, `${id}: only ${f(pace)} wide open, and ${f(far)} to go`); }
  });

  await test('The sight marks one world, never one she cannot go straight to, does not dither, and means the port when in doubt', () => {
    // Swept right round the sky at Earth: how often does the mark change, and is it always one that can be reached?
    const flight = fresh(); let changes = 0, last; const seen = new Set();
    pass(flight, (t) => t > 1);
    const behind = flight.toWorld(the(flight, 'jupiter')).direction;
    for (let a = 0; a < 720; a++) {
      const sun = unit(times(the(flight, 'earth').at, -1)), side = unit(cross([0, 0.9175, 0.3978], sun)), nose = plus(times(sun, Math.cos(a * RAD / 2)), side, Math.sin(a * RAD / 2));
      // Low over the side of Earth away from Jupiter, so that Earth is in front of it.
      Object.assign(flight, { at: times(behind, -1.7), heading: swing([0, 0, -1], nose), turning: [0, 0, 0] }); flight.step(1 / 120);
      const w = flight.heeded; if (w?.id !== last) { changes++; last = w?.id; }
      ok(w && w.id !== 'earth', 'never the one she is beside'); seen.add(w.id);
      const from = flight.fromStar, to = plus(w.at, from, -1), way = unit(to), along = -dot(flight.at, way), miss = size(plus(flight.at, way, along));
      ok(along < 0 || miss >= 1.03, `${w.id} is behind Earth`);
      const s = -dot(from, way), by = size(plus(from, way, s)); ok(s < 0 || s > size(to) || by > 4.9, `${w.id} is behind the Sun`);
    }
    ok(changes <= seen.size + 3 && seen.size >= 5, `${changes} changes for ${seen.size} worlds in one sweep`);
    // Half way between two, a trembling hand does not make it flicker.
    const [a, b] = ['jupiter', 'mars'].map((id) => flight.toWorld(the(flight, id)).direction), mid = unit(plus(a, b)); let flips = 0; last = undefined;
    for (let i = 0; i < 200; i++) { Object.assign(flight, { at: times(mid, 1.7), heading: swing([0, 0, -1], unit(plus(mid, a, 0.03 * Math.sin(i)))), turning: [0, 0, 0] }); flight.step(1 / 120); if (last && flight.heeded.id !== last) flips++; last = flight.heeded.id; }
    ok(flips <= 1, `${flips} flips`);
    // From Neptune, Earth stands among the others hard by the Sun.
    const far = fresh(); put(far, 'neptune', [0, 1, 0], 9); Object.assign(far, { beside: null, pass: null, at: plus(the(far, 'neptune').at, [0, 1, 0]) });
    const venus = far.toWorld(the(far, 'venus')).direction, earth = far.toWorld(the(far, 'earth')).direction;
    ok(off(venus, earth) < 4, 'close together'); Object.assign(far, { heading: swing([0, 0, -1], venus) }); far.step(1 / 120); ok(far.heeded.id === 'earth', `with Venus dead ahead and Earth in the ring too, it says ${far.heeded.id}`);
    // Crossing, whatever drifts by, she is still bound for the same one, until she is turned well away.
    ok(far.cross(true) === null, 'crossing'); const jupiter = far.toWorld(the(far, 'jupiter')).direction;
    Object.assign(far, { heading: swing([0, 0, -1], unit(plus(earth, cross(earth, [0, 1, 0]), 0.1))), turning: [0, 0, 0] }); far.step(1 / 120); ok(far.heeded.id === 'earth', 'six degrees off, still Earth');
    if (off(jupiter, earth) > 9) { Object.assign(far, { heading: swing([0, 0, -1], jupiter), turning: [0, 0, 0] }); far.step(1 / 120); ok(far.heeded.id === 'jupiter', 'turned to Jupiter, Jupiter'); }
    return `${changes} changes over ${seen.size} worlds in a sweep of the whole sky`;
  });

  await test('She will not start through the world she is beside, and says so', () => {
    const flight = fresh(), low = () => { put(flight, 'earth', [0, 1, 0], 1.7, [0.2, 0, 0]); };
    low(); flight.heading = swing([0, 0, -1], [0, -1, 0]); ok(flight.cross(true) === 'blocked' && !flight.crossing && flight.beside, 'straight down');
    low(); flight.heading = swing([0, 0, -1], unit([1, 0.2, 0])); ok(flight.cross(true) === null, 'and away');
    pass(flight, (t) => t > 3, () => { flight.ship.controls.throttle = 0.7; }); ok(flight.phase === 'cruise', 'she got clear of it');
  });

  await test('A new game begins in port, and she can be left there; coming in, she settles by herself if she is low, slow and shut down, and not otherwise', () => {
    const flight = fresh(), told = []; flight.on('port', () => told.push('port')); flight.on('home', () => told.push('home'));
    ok(flight.port && flight.beside.id === 'earth' && flight.system.id === 'sun', 'in port');
    pass(flight, (t) => t > 900, () => {}, 1000); ok(flight.port && flight.ship.readings.hull === 1 && !flight.pass.low && size(flight.at) < 2.2, 'a quarter of an hour later, still there, with the recorders at rest');
    // Clumsily: aimed anywhere from close by its edge to far off it, braking late or early.
    const took = []; for (const how of [{}, { past: 1.4 }, { past: 3 }, { brakeAt: 1.5 }, { brakeAt: 3 }]) for (const seed of [1, 2]) { const x = fresh(seed, DAY + seed * 100); crossTo(x, 'mars'); crossTo(x, 'earth'); const t = makePort(x, how); ok(t !== null && t < 40, `${JSON.stringify(how)}: ${x.phase}, ${f(x.pass?.height ?? 0)} up`); took.push(t); pass(x, (s) => s > 120); ok(x.port && x.phase === 'cruise', 'and stays'); }
    const tries = { fast: [2.2, 1.1, 0], high: [4.5, 0.2, 0], 'under power': [2.2, 0.2, 0.3] };
    for (const [what, [far, pace, throttle]] of Object.entries(tries)) { const x = fresh(); for (let t = 0; t < 3; t += 1 / 60) { put(x, 'earth', [0, 1, 0], far, [pace, 0, 0]); x.ship.controls.throttle = throttle; x.calling = 1.19; x.step(1 / 60); ok(!x.port, `too ${what}`); } }
    ok(!told.length, 'and nothing was said to have come home, having been nowhere');
    return `in port ${f(Math.min(...took), 0)} to ${f(Math.max(...took), 0)} s after letting go of the drive`;
  });

  await test('Left alone in port, Earth stays where it is in the window; one touch of the stick and her nose is the pilot’s again', () => {
    const flight = fresh(), seen = () => { const d = flight.toWorld(the(flight, 'earth')).direction, [x, y, z, w] = flight.heading; return turned(d, [-x, -y, -z, w]); }, off = (a, b) => Math.acos(Math.min(1, dot(a, b))) * 180 / Math.PI;
    const from = [...flight.at], was = seen(); pass(flight, (t) => t > 40);
    ok(off(unit(from), unit(flight.at)) > 20 && off(was, seen()) < 2, `she has gone ${f(off(unit(from), unit(flight.at)), 0)}° round, and Earth has moved ${f(off(was, seen()), 1)}° in the window`);
    flight.ship.controls.yaw = 0.3; pass(flight, (t) => t > 0.2); flight.ship.controls.yaw = 0; pass(flight, (t) => t > 2);
    const nose = turned([0, 0, -1], flight.heading); pass(flight, (t) => t > 10); ok(flight.port && off(nose, turned([0, 0, -1], flight.heading)) < 0.5, 'touched, her nose stays where it was put among the stars');
  });

  await test('In port, and nowhere else, she fills and mends, over some seconds that can be watched', () => {
    const flight = fresh(), s = flight.ship.state; Object.assign(s, { hull: 0.2, fuel: 0.1, core: 0.6, frame: 0.6 });
    pass(flight, (t) => t > 1); ok(s.hull > 0.3 && s.hull < 0.7, `after a second: ${f(s.hull)}`);
    const t = pass(flight, () => s.hull === 1 && s.fuel === 1); ok(t > 2 && t < 8 && s.core < 0.3, `whole after ${f(t + 1)} s`);
    for (const id of ['mars', 'saturn']) { const x = fresh(); put(x, id, the(x, id).facts.pole, 1.8, times(cross(the(x, id).facts.pole, [1, 0, 0]), 0.28)); Object.assign(x.ship.state, { hull: 0.5, fuel: 0.5 }); pass(x, (k) => k > 6); ok(x.ship.state.hull <= 0.5 && x.ship.state.fuel < 0.501 && !x.port, `not at ${id}: ${x.phase}, hull ${x.ship.state.hull}, fuel ${x.ship.state.fuel}`); }
    const sun = sunward(fresh()); Object.assign(sun.ship.state, { hull: 0.5, fuel: 0.5 }); pass(sun, (k) => k > 6); ok(sun.ship.state.hull <= 0.5 && sun.ship.state.fuel <= 0.5, 'nor at the Sun');
  });

  await test('The ledger: a pass is aboard until she is in port, safe after that, lost with her before it, and brought in by a tow', () => {
    const out = (seed = 4) => { const flight = fresh(seed), ledger = new Ledger({ flight }); crossTo(flight, 'mars'); const share = flyBy(flight, { height: 0.4 }).share; ok(flight.phase === 'cruise', 'she lived'); return { flight, ledger, share }; };
    const { flight, ledger, share } = out(); near(ledger.aboard.mars.best, share, 0.03, 'how good it was'); ok(ledger.aboard.mars.passes === 1 && !ledger.ashore.mars, 'aboard, not ashore');
    crossTo(flight, 'earth'); ok(ledger.aboard.mars, 'beside Earth is not in port'); makePort(flight); ok(!ledger.aboard.mars && ledger.ashore.mars.passes === 1, 'ashore');
    flight.ship.destroy('hull'); pass(flight, () => flight.phase === 'cruise'); ok(ledger.ashore.mars.passes === 1, 'and safe whatever comes');
    const lost = out(); lost.flight.ship.destroy('hull'); pass(lost.flight, () => lost.flight.phase === 'cruise'); ok(lost.flight.port && !Object.keys(lost.ledger.ashore).length && !Object.keys(lost.ledger.aboard).length, 'lost with her');
    const dry = out(); dry.flight.ship.state.fuel = 0; pass(dry.flight, () => dry.flight.phase === 'towed'); pass(dry.flight, () => dry.flight.phase === 'cruise'); ok(dry.ledger.ashore.mars && dry.flight.port, 'a tow brings it in');
    // Saved with the game; and a game from before there was one, home then being the Sun, opens and can go home to Earth.
    const world = begin(stars, null, 5); world.ledger.aboard.venus = { best: 0.3, passes: 2 }; world.ledger.ashore.saturn = { best: 0.5, passes: 4 };
    const kept = JSON.parse(JSON.stringify(packed(world, {}))), again = begin(stars, kept, 9); ok(again.resumed && again.flight.port && again.ledger.aboard.venus.passes === 2 && again.ledger.ashore.saturn.best === 0.5, 'kept');
    const old = JSON.parse(JSON.stringify(packed({ ...world, flight: sunward(world.flight) }, {}))); delete old.ledger; old.flight.version = 2; for (const k of ['port', 'away', 'done', 'calling', 'bound', 'gears']) delete old.flight[k];
    const woken = begin(stars, old, 9); ok(woken.resumed && !woken.flight.port && !Object.keys(woken.ledger.ashore).length, 'an old game opens where it was'); ok(crossTo(woken.flight, 'earth') !== null && makePort(woken.flight) !== null, 'and Earth takes her in');
    const jumping = JSON.parse(JSON.stringify(old)); Object.assign(jumping.flight, { system: 'sirius', phase: 'jumping', phaseT: 0.8, trip: { from: 'sirius', to: 'sun', way: [0, 0, -1], leftFrom: [0, 0, 9], seconds: 6, rough: 0.1, bodies: [[0, 0, 0]], arriveAt: [0, 0, 26] } });
    const landed = begin(stars, jumping, 9); ok(landed.resumed, 'one saved on the way home opens'); pass(landed.flight, () => landed.flight.phase === 'cruise'); ok(landed.flight.port && landed.flight.beside.id === 'earth', 'and comes out at Earth');
  });

  await test('Earth to a star and home, and nothing on the way passes through Earth; it takes no longer than it did from the Sun', () => {
    const flight = fresh(), old = sunward(fresh()), clock = (x) => { let t = 0; const { step } = x; x.step = (dt) => { t += dt; step.call(x, dt); }; jumpTo(x, 'barnards-star'); return t; };
    let near_ = 9; const { step } = flight; flight.step = (dt) => { step.call(flight, dt); const w = flight.view.worlds.find((k) => k.id === 'earth'); if (w && flight.phase !== 'destroyed') near_ = Math.min(near_, w.distance); };
    const a = clock(flight), b = clock(old); ok(a < b + 3, `${f(a, 1)} s against ${f(b, 1)}`);
    flight.ship.state.fuel = 1; jumpTo(flight, 'sun'); ok(flight.port && flight.beside.id === 'earth' && flight.view.worlds.length === 9, 'home is Earth'); ok(near_ > 1.05, `never nearer Earth than ${f(near_)} radii`);
    // With Earth square between her and the star she goes round it, and not through.
    const round = fresh(); round.choose('sirius'); const way = round.view.aim; put(round, 'earth', times(way, -1), 1.6); Object.assign(round, { port: true, heading: swing([0, 0, -1], way) }); round.ship.controls.charge = true; round.ship.state.charge = 1; round.ship.step(1 / 120); ok(round.pullLever() === null, 'jumps');
    let least = 9; pass(round, () => round.phaseT > 0.49, () => { least = Math.min(least, round.view.worlds.find((k) => k.id === 'earth').distance); }); ok(least > 1.55, `she went within ${f(least)} radii of Earth's middle`);
    return `${f(a, 1)} s to Barnard's Star from Earth, ${f(b, 1)} from the Sun`;
  });

  await test('By keys alone, doing what the tablet says: from Earth to Saturn, one pass, and back into port, with the recording ashore', () => {
    stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false } })), { flight, ship, ledger } = c, held = new Set(), said = [];
    const key = (k, down = true) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true }));
    const hold = (list) => { for (const k of [...held]) if (!list.includes(k)) { key(k, false); held.delete(k); } for (const k of list) if (!held.has(k)) { key(k); held.add(k); } };
    const tap = (k) => { hold([]); key(k); run(0.1); key(k, false); run(0.1); };
    /** Arrows towards a way, and W or S towards a throttle. */
    const fly = (way, throttle, brake = false) => {
      const [x, y, z] = turned(way, [-flight.heading[0], -flight.heading[1], -flight.heading[2], flight.heading[3]]), k = Math.hypot(x, y) || 1, wide = Math.atan2(k, -z) / RAD, sx = (x / k) * wide, sy = (y / k) * wide;
      hold([sx > 1.5 && 'ArrowRight', sx < -1.5 && 'ArrowLeft', sy > 1.5 && 'ArrowDown', sy < -1.5 && 'ArrowUp', ship.controls.throttle < throttle - 0.03 && 'w', (brake || ship.controls.throttle > throttle + 0.03) && 's'].filter(Boolean)); run(1 / 20);
    };
    const hears = () => { const { id } = c.guide.step(0); if (said.at(-1) !== id) said.push(id); return id; };
    const across = (id) => {
      const w = the(flight, id); let on_ = false, t = 0;
      for (; t < 150 && flight.phase === 'cruise' && (flight.beside?.id !== id); t += 1 / 20) {
        hears(); const { direction, distance, seconds } = flight.toWorld(w);
        if (!flight.crossing && !on_) { fly(direction, 0.5); if (flight.heeded?.id === id && off(turned([0, 0, -1], flight.heading), direction) < 3) { hears(); tap('f'); on_ = !!flight.crossing; } }
        else if (on_ && flight.crossing === 'on' && distance < 14) tap('f'); else fly(direction, ship.controls.throttle + (seconds > 5 ? 0.3 : -0.3));
      }
      ok(flight.beside?.id === id, `${id}: ${flight.phase}, beside ${flight.beside?.id} after ${f(t, 0)} s, heard ${said}`); return t;
    };
    const there = across('saturn'), { pole } = the(flight, 'saturn').facts;
    // Past it on the side of the rings she is on, over the pole and out again.
    let low = false; for (let t = 0; t < 90 && flight.phase === 'cruise' && !(low && flight.pass.height > 3.4); t += 1 / 20) { hears(); const up = unit(flight.at), h = flight.pass.height; low ||= h < 2; const pole_ = times(pole, Math.sign(dot(flight.at, pole)) || 1); fly(low && dot(up, pole_) > 0.6 ? unit(plus(up, pole_)) : unit(plus(times(up, -size(flight.at)), unit(plus(pole_, up, -dot(pole_, up))), 2.3)), 0.6); }
    ok(low && flight.phase === 'cruise', `a pass: ${flight.phase}`); run(0.2); hears(); ok(ledger.aboard.saturn?.passes === 1 && c.guide.step(0).id === 'away', `aboard: ${JSON.stringify(ledger.save())}, told ${c.guide.step(0).id}`);
    hold([]); run(1); ok(c.sight.read().called === 'EARTH' || c.sight.read().mark, `the glass points home: ${JSON.stringify(c.sight.read())}`);
    const back = across('earth');
    for (let t = 0; t < 60 && !flight.port && flight.phase === 'cruise'; t += 1 / 20) { hears(); const up = unit(flight.at), level = unit(plus(flight.velocity, up, -dot(flight.velocity, up))), near_ = flight.pass.height < 2.4; if (flight.calling) { hold([]); run(1 / 20); } else fly(unit(plus(times(up, -size(flight.at)), level, 2)), near_ ? 0 : 0.5, near_ && size(flight.velocity) > 0.5); }
    hold([]); hears(); ok(flight.port, `in port: ${flight.phase}, ${f(flight.pass?.height ?? 0)} up, heard ${said}`); ok(ledger.ashore.saturn?.passes === 1 && !ledger.aboard.saturn, 'ashore'); run(8); hears();
    ok(ship.readings.fuel === 1 && ship.readings.hull === 1, 'whole'); for (const id of ['ahead', 'cross', 'slip', 'away', 'berth']) ok(said.includes(id), `never told '${id}': ${said}`);
    ok(c.log.map((e) => e.name).join() === 'Earth,Earth', `the log: ${c.log.map((e) => e.name)}`); stage.leave();
    return `there in ${f(there, 0)} s, back in ${f(back, 0)}; heard ${said.join(', ')}`;
  });

  // --- Painted --------------------------------------------------------------------------------------------------------------

  const SIZE = 300, target = new THREE.WebGLRenderTarget(SIZE, SIZE), eye = new THREE.PerspectiveCamera(40, 1, 0.1, 100); eye.updateMatrixWorld();
  /** The whole face of a world from `far` radii over a place on it, as colours: at(x, y), from -1 to 1 across its disc. */
  async function seen(space, id, day, over, far = 6) {
    const flight = fresh(3, day), w = the(flight, id), way = unit(over(w)), star = { direction: unit(times(plus(w.at, way, far * w.radius), -1)), distance: size(w.at), facts: factsFor('Sun') };
    const view = { origin: [0, 0, 0], heading: swing([0, 0, -1], times(way, -1)), star, companions: [], speed: 0, flare: 0, phase: 'cruise', phaseT: 0, from: null, to: null, seed: 4, at: times(way, far), pace: 0, crossing: 0, beside: id,
      worlds: [{ id, name: w.name, direction: times(way, -1), distance: far, far: far * w.radius, facts: w.facts, away: unit(times(w.at, -1)) }] };
    space.update(0, view); await space.mapped; space.update(0, view); space.follow(eye, SIZE, SIZE);
    const { renderer } = stage; renderer.setRenderTarget(target); renderer.setClearColor(0, 1); renderer.clear(); space.render(renderer); renderer.setRenderTarget(null); renderer.setClearColor(0, 0);
    const px = new Uint8Array(SIZE * SIZE * 4), across = Math.tan(Math.asin(1 / far)) / Math.tan(20 * RAD) * SIZE / 2; renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
    return { px: (x, y) => { const o = (Math.round(SIZE / 2 + y) * SIZE + Math.round(SIZE / 2 + x)) * 4; return [px[o], px[o + 1], px[o + 2]]; }, across,
      /** The middle colour of a patch round the middle of the disc, which clouds do not sway unless they are most of it. */
      middle: (r = 0.1) => { const all = []; for (let y = -r; y <= r; y += r / 6) for (let x = -r; x <= r; x += r / 6) { const o = (Math.round(SIZE / 2 + y * across) * SIZE + Math.round(SIZE / 2 + x * across)) * 4; all.push([px[o], px[o + 1], px[o + 2]]); } return [0, 1, 2].map((k) => all.map((c) => c[k]).sort((a, b) => a - b)[all.length >> 1]); } };
  }
  const painted = async (does) => { const space = makeSpace(stage.renderer, stars); try { return await does(space); } finally { space.dispose(); } };

  await test('Earth is painted with its own face: the Sahara where the Sahara is, the Pacific where that is, and cities only by night', () => painted(async (space) => {
    // Where a place is overhead, worked out from sidereal time and not from the planet's own spin. GMST: 280.46 + 360.98565 degrees a day.
    const overhead = (day, lat, lon) => () => { const a = (280.46062 + 360.98564737 * day + lon) * RAD, c = Math.cos(lat * RAD); return [c * Math.cos(a), Math.sin(lat * RAD), -c * Math.sin(a)]; };
    const look = async (day, lat, lon, r) => (await seen(space, 'earth', day, overhead(day, lat, lon))).middle(r);
    const noon = on(2027, 2, 20, 11), [sr, sg, sb] = await look(noon, 24, 5, 0.12); ok(sr > sb + 50 && sr > sg, `the Sahara: ${[sr, sg, sb]}`);
    const [pr, pg, pb] = await look(on(2027, 2, 20, 21), -24, -110, 0.3); ok(pb > pr + 50, `the Pacific: ${[pr, pg, pb]}`);
    const [vr, , vb] = await look(on(2027, 0, 20, 3), -24, 128, 0.1); ok(vr > vb + 25, `the middle of Australia: ${[vr, vb]}`);
    const [ar, ag, ab] = await look(on(2026, 11, 22, 4), -82, 80, 0.12); ok(Math.min(ar, ag, ab) > 170, `Antarctica, in summer: ${[ar, ag, ab]}`);
    // The brightest things on Europe's night side are lamps, and on the Pacific's there are none.
    const lamps = async (day, lat, lon) => { const p = await seen(space, 'earth', day, overhead(day, lat, lon)); let n = 0; for (let y = -0.4; y < 0.4; y += 0.012) for (let x = -0.4; x < 0.4; x += 0.012) { const [r, , b] = p.px(x * p.across, y * p.across); if (r > 110 && r > b + 40) n++; } return n; };
    const europe = await lamps(on(2026, 11, 22, 0), 48, 8), ocean = await lamps(on(2026, 11, 22, 10), -20, -140); ok(europe > 15 && ocean < 3, `lamps: ${europe} over Europe, ${ocean} over the Pacific`);
    const day = await lamps(on(2027, 5, 21, 11), 48, 8); return `Sahara ${[sr, sg, sb]}, Pacific ${[pr, pg, pb]}; ${europe} lamps over Europe by night, ${ocean} over the Pacific, ${day} warm spots by day`;
  }));

  await test('Mars has Syrtis dark and Hellas bright and its cap white; Jupiter its belts; and no two worlds look alike', () => painted(async (space) => {
    const light = (c) => c[0] + c[1] + c[2];
    /** Over a place on a world, on a day when it is lit. */
    const over = async (id, lat, lon, r) => { const place = (w) => { const { pole, meridian } = w.facts, c = Math.cos(lat * RAD); return plus(plus(times(meridian, c * Math.cos(lon * RAD)), cross(pole, meridian), c * Math.sin(lon * RAD)), pole, Math.sin(lat * RAD)); };
      let day = DAY; for (let i = 0; i < 40000; i++, day += 0.21) { const w = the(fresh(3, day), id); if (dot(unit(times(w.at, -1)), place(w)) > (Math.abs(lat) > 60 ? 0.35 : 0.8)) break; } return seen(space, id, day, place); };
    const syrtis = (await over('mars', 9, 69)).middle(0.05), hellas = (await over('mars', -42, 70)).middle(0.05), arabia = (await over('mars', 21, 20)).middle(0.05), cap = (await over('mars', 88, 0)).middle(0.05);
    ok(light(syrtis) < light(arabia) - 120 && light(hellas) > light(syrtis) + 100 && Math.min(...cap) > 170, `Syrtis ${syrtis}, Arabia ${arabia}, Hellas ${hellas}, the cap ${cap}`);
    const belt = (await over('jupiter', 12, 90)).middle(0.03), zone = (await over('jupiter', 0, 90)).middle(0.03), spot = (await over('jupiter', -22, 0)).middle(0.02); ok(light(zone) > light(belt) + 100 && spot[0] > spot[2] + 80, `belt ${belt}, zone ${zone}, spot ${spot}`);
    const heart = (await over('pluto', 25, 178)).middle(0.08), whale = (await over('pluto', -5, 130)).middle(0.05); ok(light(heart) > light(whale) + 250, `Pluto's heart ${heart}, its whale ${whale}`);
    let least = 999; const faces = {}; for (const id of OTHERS) { const p = await seen(space, id, DAY, (w) => times(w.at, -1)); faces[id] = Array.from({ length: 24 }, (_, i) => p.px(0, (i / 11.5 - 1) * 0.85 * p.across)); }
    for (const a of OTHERS) for (const b of OTHERS) if (a < b) { const apart = faces[a].reduce((sum, c, i) => sum + Math.hypot(...c.map((v, k) => v - faces[b][i][k])), 0) / 24; ok(apart > 28, `${a} and ${b}: ${f(apart)}`); least = Math.min(least, apart); }
    return `the two most alike differ by ${f(least, 0)} levels of 442 all the way down the middle`;
  }));

  await test('Each is drawn as wide as its distance says, dark on the side away from the Sun', () => painted(async (space) => {
    for (const id of ['earth', 'mercury', 'neptune']) {
      const day = await seen(space, id, DAY, (w) => times(w.at, -1)), night = await seen(space, id, DAY, (w) => w.at);
      const bright = (p) => p.px(0, 0).reduce((a, b) => a + b); ok(bright(day) > 200 && bright(night) < 130, `${id}: ${bright(day)} by day, ${bright(night)} by night`);
      let edge = 0; while (day.px(0, edge).reduce((a, b) => a + b) > 90) edge++; near(edge, day.across, day.across * 0.06 + 1, `${id}: where it ends, in pixels`);
    }
  }));
  target.dispose();
}
