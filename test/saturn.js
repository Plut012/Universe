// Proves the pass: that Saturn is where it is and as it is, that crossing to it is the pilot's doing and takes about a
// minute, that nothing slows her but them, that boldness pays and carelessness kills, and that the star dive never noticed.
import { glassShows } from '../src/cabin/shell.js';
import { fromSeat, seatView } from '../src/cabin/seat.js';
import { dayNow as today } from '../src/sky/coords.js';
import { game } from '../src/game.js';
import { Ship } from '../src/ship/ship.js';
import { Flight, FRAMES, worth } from '../src/world/flight.js';
import { cross, dot, plus, size, swing, times, unit } from '../src/world/near-star.js';
import { heightOver, placeOnOrbit, ringCrossed } from '../src/world/worlds.js';
import { crossTo, flyBy, pass, steer, sunward } from './pilots.js';

const f = (v, n = 2) => v.toFixed(n), DAY = today(new Date(Date.UTC(2026, 11, 30)));

/** Saturn, among the worlds of a flight or of what it shows. */
const the = (of) => of.worlds.find((w) => w.id === 'saturn');

export async function saturnTests({ test, ok, near, stars, stage, run }) {
  const fresh = (seed = 3) => new Flight({ ship: new Ship({ seed }), stars, seed, day: DAY });
  const there = (seed) => { const flight = fresh(seed); ok(crossTo(flight, 'saturn') !== null, 'she got there'); return flight; };

  await test('Saturn is where it truly is today, and leans as it truly leans', () => {
    const saturn = the(fresh()), AU = 149597870.7 / 695700;
    // From JPL's ephemeris by way of astropy 7, 30 December 2026, Saturn from the Sun, in this project's axes.
    const want = [9.12359, 0.52807, -2.2306];
    ok(size(plus(times(saturn.at, 1 / AU), want, -1)) < 0.04, `at ${times(saturn.at, 1 / AU).map((v) => f(v, 3))}, wanted ${want}`);
    near(size(saturn.at) / AU, 9.41, 0.03, 'astronomical units from the Sun');
    // The rings were edge-on to the Sun in May 2025, and it has been going south of them since.
    const tilt = (year, month) => { const p = placeOnOrbit({ days: 10755.67, axisAU: 9.5415, eccentricity: 0.0555, inclination: 2.494, node: 113.64, periapsis: 92.861, longitude: 50.0757 }, today(new Date(Date.UTC(year, month, 6)))); return Math.asin(-dot(unit(p), saturn.facts.pole)) * 180 / Math.PI; };
    near(tilt(2025, 4), 0, 0.6, 'the Sun’s height over the rings in May 2025, in degrees');
    near(tilt(2017, 4), 26.7, 0.5, 'and in May 2017, when they were widest open');
    ok(tilt(2026, 11) < -5, `now ${f(tilt(2026, 11), 1)}`);
    return `the Sun stands ${f(-tilt(2026, 11), 1)} degrees south of the rings`;
  });

  await test('Rings: solid ice where it is thick, nothing in the gap Cassini flew through, more of it on a slant', () => {
    const { facts } = the(fresh()), out = unit(cross(facts.pole, [1, 0, 0])), KM = 58232;
    const through = (km, lean = 0) => { const at = times(out, km / KM), way = unit(plus(facts.pole, out, lean)); return ringCrossed(facts, plus(at, way, -0.001), plus(at, way, 0.001)); };
    ok(through(64000) === null && through(150000) === null, 'inside the rings and beyond them there is nothing');
    ok(through(100000).ring === 'B' && through(100000).thick > 1 && through(80000).thick < 0.3 && through(133500).thick === 0, 'B thick, C thin, Encke empty');
    ok(through(80000, 3).thick > 2.5 * through(80000).thick, 'a slant meets more');
    ok(ringCrossed(facts, times(out, 1.8), plus(times(out, 1.8), out, 0.1)) === null, 'along the plane is not through it');
    near(heightOver(facts, times(facts.pole, 54364 / KM)), 0, 1e-6, 'height at the pole'); near(heightOver(facts, times(out, 60268 / KM)), 0, 1e-6, 'and at the equator');
  });

  await test('Crossing takes about a minute, is the pilot’s to stop, and leaves her beside Saturn with room to choose', () => {
    const lines = [];
    for (const [hold, drop] of [[2.5, 10], [5, 14], [8, 25]]) {
      const flight = fresh(), t = crossTo(flight, 'saturn', { hold, drop });
      ok(t > 25 && t < 85, `${f(t, 0)} s keeping it ${hold} s ahead`);
      ok(flight.beside.id === 'saturn' && size(flight.at) > 4 && size(flight.velocity) < 1.9, `let go at ${f(size(flight.at))} radii, at ${f(size(flight.velocity))} a second`);
      lines.push(`${hold} s ahead: ${f(t, 0)} s`);
    }
    return lines.join(', ');
  });

  await test('Nothing slows her for a planet: flat out she goes into Saturn, or straight by it', () => {
    const flat = (aside, back = 600) => {
      const flight = sunward(fresh()), saturn = the(flight), way = unit(plus(saturn.at, flight.at, -1)), side = unit(cross(way, [0, 1, 0]));
      Object.assign(flight, { at: plus(plus(saturn.at, way, -back), side, aside * saturn.radius), velocity: times(way, 1), heading: swing([0, 0, -1], way), skim: { height: 1e3, depth: 0, closing: 0 }, crossing: null });
      ok(flight.cross(true) === null, 'the drive takes'); flight.ship.controls.throttle = 1; 
      let fastest = 0, beside = 1e9; const least = { d: 1e9 };
      pass(flight, (t) => t > 25 || flight.phase !== 'cruise', () => { if (aside) steer(flight, way); fastest = Math.max(fastest, size(flight.velocity)); const { distance } = flight.toWorld(saturn); least.d = Math.min(least.d, distance); if (distance < 150) beside = Math.min(beside, size(flight.velocity)); });
      return { flight, fastest, beside, ...least };
    };
    const into = flat(0);
    ok(into.flight.phase === 'destroyed' && into.fastest > 70, `into it: ${into.flight.phase} at ${f(into.fastest)}`);
    // A step at this speed is several times as long as Saturn is wide; she may not hop over it, wherever the steps happen to fall.
    for (let i = 1; i < 7; i++) ok(flat(0, 600 + i * 0.09).flight.phase === 'destroyed', `from ${i} a little farther back she goes through it`);
    const by = flat(15);
    ok(by.flight.phase === 'cruise' && by.flight.crossing === 'on' && by.beside > 70, `by it: ${by.flight.phase}, never under ${f(by.beside)}`);
  });

  await test('The crossing drive will not start beside a star, nor where there is nowhere to go, and is no way out of a dive', () => {
    const flight = sunward(fresh());
    Object.assign(flight, { at: [0, 2.5, 0], velocity: [0, 0, 0] }); flight.step(1 / 60);
    ok(flight.cross(true) === 'deep' && !flight.crossing, 'deep');
    const away = fresh(); away.worlds = [];
    ok(away.cross(true) === 'nowhere', 'nowhere');
    const back = there(); ok(back.cross(true) === null && back.crossing === 'on' && !back.beside, 'and from Saturn it starts');
    near(size(back.at), size(the(back).at), 3, 'from where she was');
  });

  await test('Passes: wide is safe and poor, low is rich and costs hull, careless is the end of her', () => {
    // Over thirty years of dates, so that the rings lie every way they can.
    const fly = (o) => {
      const flown = Array.from({ length: 40 }, (_, i) => { const flight = new Flight({ ship: new Ship({ seed: i }), stars, seed: i, day: DAY + i * 270 }); crossTo(flight, 'saturn'); return flyBy(flight, o); });
      const back = flown.filter((l) => !l.destroyed), mean = (k) => back.reduce((a, l) => a + l[k], 0) / back.length;
      return { lost: flown.length - back.length, share: mean('share'), hull: mean('hull') };
    }, say = (n, l) => `${n}: ${f(l.share * 100, 0)} in a hundred, hull ${f(l.hull)}, ${l.lost} of 40 lost`;
    const wide = fly({ height: 1.5 }), low = fly({ height: 0.2, throttle: 0.5 }), bold = fly({ height: 0.14, throttle: 0.45, frames: FRAMES }), all = [say('wide', wide), say('low', low), say('bold', bold)].join('. ');
    ok(wide.lost === 0, all);
    ok(low.lost <= 12 && low.share > 1.7 * wide.share && low.hull < wide.hull, all);
    ok(bold.lost > low.lost && bold.lost < 36 && bold.share > 1.4 * low.share && bold.share < 0.9, all);
    // Careless: straight at the clouds, and straight at the B ring.
    const into = there(), way = times(unit(into.at), -1);
    Object.assign(into, { velocity: times(way, 1.2) }); into.ship.controls.throttle = 0;
    pass(into, () => into.phase !== 'cruise', () => {}, 30);
    ok(into.phase === 'destroyed', 'straight down');
    const ice = there(), { pole } = ice.beside.facts, out = unit(cross(pole, [1, 0, 0]));
    Object.assign(ice, { at: plus(times(out, 1.8), pole, 0.3), velocity: times(pole, -1) });
    let least = 1; pass(ice, () => ice.phase !== 'cruise', () => { least = Math.min(least, ice.ship.readings.hull); }, 1);
    ok(least < 0.05, `straight through the B ring there is nothing left of her worth the name: hull ${f(least)}`);
    return all;
  });

  await test('The film: nothing from afar, a frame for each new patch, better for being lower and slower, kept until the next pass and lost with her', () => {
    const over = (height, pace, seconds = 1.2) => {
      const flight = there(), { facts } = flight.beside, up = unit(cross(facts.pole, [1, 0, 0.3])), way = cross(facts.pole, up);
      for (let t = 0; t < seconds; t += 1 / 60) { const a = (pace * t) / (1 + height), u = plus(times(up, Math.cos(a)), way, Math.sin(a)); Object.assign(flight, { at: times(plus(u, facts.pole, 0.05), 1.03 + height), velocity: times(way, 0.01) }); flight.step(1 / 60); }
      return flight.pass;
    };
    const first = (p) => Math.max(0, ...p.frames.map((x) => x.good));
    ok(over(4, 0.5).frames.length === 0 && !over(4, 0.5).low, 'nothing from four radii up');
    ok(first(over(0.3, 0.6)) > first(over(1.2, 0.6)) + 0.1, `lower: ${f(first(over(0.3, 0.6)))} against ${f(first(over(1.2, 0.6)))}`);
    ok(first(over(0.3, 0.4)) > first(over(0.3, 3)) + 0.05, `slower: ${f(first(over(0.3, 0.4)))} against ${f(first(over(0.3, 3)))}`);
    const round = over(0.3, 3, 8);
    ok(round.frames.length > 10 && round.frames.length <= FRAMES && new Set(round.frames.map((x) => x.patch)).size === round.frames.length, `${round.frames.length} frames, no patch twice`);
    const flight = there(), heard = []; flight.on('passed', (e) => heard.push(e.share));
    const log = flyBy(flight, { height: 0.3 });
    ok(heard.length === 1 && Math.abs(heard[0] - log.share) < 0.02 && worth(flight.pass) === 0, `told once: ${heard.map((v) => f(v))}`);
    const lost = there(); flyBy(lost, { height: 0.3, away: 1 }); lost.ship.destroy('hull'); pass(lost, () => lost.phase === 'cruise');
    ok(!lost.pass.frames.length && lost.beside.id === 'earth' && lost.port, 'destroyed, she wakes at Earth with nothing');
  });

  await test('Fed, the film is better for the same pass, and the price is the engine', () => {
    const fly = (feed) => { const flown = Array.from({ length: 12 }, (_, i) => { const flight = new Flight({ ship: new Ship({ seed: i }), stars, seed: i, day: DAY + i * 540 }); crossTo(flight, 'saturn'); flight.ship.controls.feed = feed; return flyBy(flight, { height: 0.3, throttle: 0.5 }); }).filter((l) => !l.destroyed); return flown.reduce((a, l) => a + l.share, 0) / flown.length; };
    const engine = fly('engine'), film = fly('film'), cooling = fly('cooling');
    ok(film > 1.25 * engine && film < 2 * engine && cooling < 1.15 * engine, `${f(engine)} with the engine fed, ${f(film)} the film, ${f(cooling)} the pumps`);
    return `${f(engine * 100, 0)}, ${f(film * 100, 0)} and ${f(cooling * 100, 0)} in a hundred, feeding the engine, the film and the pumps`;
  });

  await test('The same hands give the same pass, and one put away in the middle goes on exactly as it was', () => {
    const end = (flight) => JSON.stringify([flight.at, flight.velocity, flight.pass, flight.ship.readings]);
    const a = there(5), b = there(5); flyBy(a, { height: 0.3 }); flyBy(b, { height: 0.3 });
    ok(end(a) === end(b), 'twice the same');
    const c = there(5), going = fresh(5); c.ship.controls.throttle = 0.4; c.ship.controls.pitch = 0.2; pass(c, (t) => t > 5);
    going.cross(true); going.ship.controls.throttle = 0.8; pass(going, (t) => t > 4);
    for (const flight of [c, going]) {
      const copy = Flight.load(JSON.parse(JSON.stringify(flight.save())), { ship: Ship.load(JSON.parse(JSON.stringify(flight.ship.save()))), stars });
      ok((copy.beside?.id ?? null) === (flight.beside?.id ?? null) && copy.crossing === flight.crossing, 'where it was');
      for (const x of [flight, copy]) pass(x, (t) => t > 4);
      ok(end(copy) === end(flight), 'and goes on the same');
    }
    // One saved before there were planets.
    const old = sunward(fresh(5)).save(); for (const k of ['day', 'crossing', 'beside', 'dropTo', 'pass']) delete old[k];
    const woken = Flight.load(old, { ship: new Ship({ seed: 5 }), stars });
    ok(!woken.beside && !woken.crossing && the(woken), 'an old game loads, and finds Saturn there');
  });

  // The nose level, the edge is 37 degrees down at a quarter of a radius up, and the glass ends 24 under the nose: a player who wants to see it dips the nose, which this script never does for the view.
  await test('Low over Saturn its edge is in the glass, and the way home still works from there', () => {
    let low = 0, seen = 0;
    for (let i = 0; i < 8; i++) { const flight = new Flight({ ship: new Ship({ seed: i }), stars, seed: i, day: DAY + i * 540 }); crossTo(flight, 'saturn'); flyBy(flight, { height: 0.25, throttle: 0.5, watch: (flight) => {
      if (flight.pass.height > 1.5) return;
      const view = seatView(flight.view), w = the(view), to = fromSeat(w.direction, view), edge = Math.asin(Math.min(1, 1 / w.distance));
      const u = unit(cross(to, Math.abs(to[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(to, u);
      low++;
      for (let i = 0; i < 90; i++) { const a = (i / 45) * Math.PI; if (glassShows(plus(times(to, Math.cos(edge)), plus(times(u, Math.cos(a)), v, Math.sin(a)), Math.sin(edge)))) { seen++; break; } }
    } }); }
    ok(seen / low > 0.2, `in the glass ${f((100 * seen) / low, 0)}% of the time`);
    const flight = there(); flight.ship.state.fuel = 0.00001; pass(flight, () => flight.phase === 'towed', () => { flight.ship.controls.throttle = 1; }, 10);
    pass(flight, () => flight.phase === 'cruise'); ok(flight.beside.id === 'earth' && flight.port, 'out of fuel, she is towed to Earth');
    return `in the glass ${f((100 * seen) / low, 0)}% of ${f(low / 30, 0)} s below one and a half radii`;
  });

  await test('In the cabin: F and the switch work the crossing drive, it refuses with a red lamp, the hoop shuts as Saturn nears, and the film shows its frames', () => {
    const cabin = stage.enter((s) => game(s, { keep: false, seed: 5 })) ?? stage.cockpit, flight = sunward(cabin.flight), key = (type, k) => document.body.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
    const press = () => { key('keydown', 'f'); run(0.1); key('keyup', 'f'); run(0.4); };
    const face = () => { const to = flight.toWorld(the(flight)).direction; Object.assign(flight, { heading: swing([0, 0, -1], to), turning: [0, 0, 0] }); };
    face(); run(0.5);
    const said = cabin.sight.read(); ok(said.mark && said.called === 'SATURN' && said.hoop === null, 'Saturn is pointed out');
    ok(cabin.guide.step(0).id === 'ahead', `and the tablet says so: ${cabin.guide.step(0).id}`);
    press(); ok(flight.crossing === 'on' && cabin.state().crossing.state === 1 && cabin.state().crossing.lamp > 0.4, 'on');
    flight.ship.controls.throttle = 1; face(); run(5);
    const open = cabin.sight.read().hoop; ok(open === 1, `far off the hoop is whole: ${open}`);
    pass(flight, () => flight.toWorld(the(flight)).seconds < 4, face, 60); run(0.02);
    ok(cabin.sight.read().hoop < 0.5, `and shuts: ${cabin.sight.read().hoop}`);
    press(); run(2.5); ok(!flight.crossing && cabin.state().crossing.state === 0, 'off');
    const saturn = the(flight), { pole } = saturn.facts, up = unit(cross(pole, [1, 0, 0]));
    Object.assign(flight, { beside: saturn, crossing: null, pass: { id: 'saturn', frames: [], taking: 0, low: false, height: 9, depth: 0, closing: 0 }, at: times(unit(plus(up, pole, 0.4)), 1.4), velocity: times(cross(pole, up), 0.6), phase: 'cruise' });
    run(1); ok(cabin.sight.read().film >= 1, `frames shown: ${cabin.sight.read().film}`);
    Object.assign(flight, { beside: null, pass: null, at: [0, 2, 0], velocity: [0, 0, 0] }); run(0.1);
    press(); ok(!flight.crossing && cabin.state().crossing.refused && cabin.state().crossing.state === 0, 'beside the Sun it refuses, and the switch falls back');
    stage.leave();
  });
}
