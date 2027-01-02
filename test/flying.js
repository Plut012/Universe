// Proves the game: that the star is in the forward glass on the way down and round, that nothing flies the
// ship but its pilot, that the tablet alone gets a stranger to a star and home by keys, mouse or touch, and that
// somebody who knows the way never needs it but to choose a star,
// that nothing is lost by closing the page, and that the ship sounds as it should.
import * as THREE from 'three';
import { edgesOf } from '../src/cabin/edges.js';
import { glassShows } from '../src/cabin/shell.js';
import { fromSeat, noseInCabin, seatView } from '../src/cabin/seat.js';
import { begin, game, packed } from '../src/game.js';
import { Guide } from '../src/guide.js';
import { forget, recall, remember } from '../src/keep.js';
import { Ship } from '../src/ship/ship.js';
import { ShipSound } from '../src/ship-sound.js';
import { Sound } from '../src/sound.js';
import { Flight } from '../src/world/flight.js';
import { arriveAt, bands, conditions, cross, dot, plus, size, times, turned, unit } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { falling } from './living-ship.js';
import { arrive, dive, GOOD, GREEDY, Hands, jumpTo, obey, pass, steer, sunward, forBand, forDot } from './pilots.js';

const RAD = Math.PI / 180, f = (v, n = 2) => v.toFixed(n);

/** Whether any of the star's edge can be seen through the forward glass, and how much of the glass the star fills. */
export function inGlass(flight) {
  const view = seatView(flight.view), to = fromSeat(view.star.direction, view), edge = Math.asin(Math.min(1, 1 / view.star.distance));
  const u = unit(cross(to, Math.abs(to[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(to, u);
  let limb = false, seen = 0, all = 0;
  for (let i = 0; i < 120 && !limb; i++) { const a = (i / 60) * Math.PI; limb = glassShows(plus(times(to, Math.cos(edge)), plus(times(u, Math.cos(a)), v, Math.sin(a)), Math.sin(edge))); }
  for (let y = -14; y <= 19; y += 1) for (let x = -30; x <= 30; x += 2) { const d = unit([Math.tan(x * RAD), Math.tan(y * RAD), -1]); if (glassShows(d)) { all++; if (dot(d, to) > Math.cos(edge)) seen++; } }
  return { limb, fills: seen / all };
}

export async function flyingTests({ test, ok, near, stars, stage, run }) {
  const at = (id, state = {}, seed = 7) => { const flight = arrive(stars, id, { seed }); if (id === 'sun') falling(flight); Object.assign(flight.ship.state, state); flight.ship.step(1 / 120); return flight; };
  /** Puts a ship over a star, nose `above` degrees over its edge, rolled by `roll` degrees, sitting still. */
  const over = (id, distance, { above = 0, roll = 0, state = {} } = {}) => {
    const flight = at(id, state), up = [0, 1, 0], nose = (Math.asin(1 / distance) + above * RAD);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(0, -Math.cos(nose), -Math.sin(nose)), new THREE.Vector3(...up));
    const q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll * RAD));
    Object.assign(flight, { at: times(up, distance), velocity: [0, 0, 0], turning: [0, 0, 0], heading: q.toArray() });
    return flight;
  };
  // --- The star in the glass -------------------------------------------------------------------------

  await test('Falling in, the star is in the forward glass and swells until it fills it; going round, its edge comes back into the glass again and again', () => {
    const lines = [];
    for (const id of ['sirius', 'barnards-star', 'sun', 'uv-ceti', 'alpha-centauri']) {
      let ticks = 0, limbs = 0, coming = 0, seen = 0;
      const wide = [];
      // Three times over, because a flare can cut a dive short.
      for (const seed of [7, 8, 9]) dive(at(id, {}, seed), { ...GOOD, watch: (t, flight) => {
        if (flight.phase !== 'cruise') return;
        if (flight.ship.readings.fuelFlow > 0.1) { ticks++; limbs += inGlass(flight).limb; }
        else if (!flight.skim.depth && !flight.flare && flight.skim.closing > 0.05) { coming++; const g = inGlass(flight); seen += g.limb; if (seed === 7 && coming % 75 === 1) wide.push(2 * Math.asin(1 / flight.view.star.distance) / RAD); }
      } });
      lines.push(`${id}: coming in, seen ${f((100 * seen) / coming, 0)}% of the time and ${wide.map((v) => f(v, 0)).join(', ')} degrees wide every two and a half seconds; edge in the glass for ${f((100 * limbs) / ticks, 0)}% of ${f(ticks / 90, 0)} s of rich gas a dive`);
      ok(seen / coming > 0.7 && Math.max(...wide) > 1.8 * wide[0], lines.at(-1));
    }
    // Going straight at it there is nothing else to see.
    const flight = at('sirius'), hands = new Hands(flight); let most = 0;
    pass(flight, () => flight.phase !== 'cruise', () => { hands.edge(-20); flight.ship.controls.throttle = 0.7; most = Math.max(most, inGlass(flight).fills); }, 60);
    ok(most > 0.95 && flight.phase === 'destroyed', `flown at, Sirius fills ${f(100 * most, 0)}% of the glass, and she is ${flight.phase}`);
    return `${lines.join('\n      ')}\n      flown at, Sirius fills ${f(100 * most, 0)}% of the glass`;
  });

  // --- Nobody flies her but you -----------------------------------------------------------------------

  await test('Near a star nothing pushes or turns her that the pilot did not ask for, except gravity and the buffeting of gas', () => {
    let tried = 0;
    for (const id of ['sirius', 'barnards-star', 'sun', 'uv-ceti']) for (const [height, above, tilt] of [[0.9, 0, 0], [0.9, -40, 170], [2.2, 12, 90], [3.5, 3, 40]]) {
      // A star chosen, dead ahead, the kindest help she has far out: down here even that must leave her alone.
      const flight = over(id, 1 + height, { above, roll: tilt, state: { fuel: 1 } }), target = flight.reach().find((s) => s.id !== 'sun') ?? flight.reach()[0];
      ok(target && flight.choose(target.id), 'should have somewhere to choose');
      flight.nextFlare = 99; flight.velocity = [0.4, -0.2, 0.3];
      const was = { gusts: tuning.flight.gusts, buffet: tuning.flight.buffet };
      Object.assign(tuning.flight, { gusts: 0, buffet: 0 });
      try {
        const heading = [...flight.heading], alone = { at: [...flight.at], velocity: [...flight.velocity] };
        // The same fall worked out here, with nothing in it but the pull of the stars.
        pass(flight, (t) => t > 1.5 || flight.phase !== 'cruise', () => { for (let i = 0; i < 4; i++) { alone.velocity = plus(alone.velocity, conditions(flight.bodies, alone.at).pull, 1 / 120); alone.at = plus(alone.at, alone.velocity, 1 / 120); } });
        const off = size(plus(flight.at, alone.at, -1)), turnedBy = 2 * Math.acos(Math.min(1, Math.abs(heading.reduce((t, v, i) => t + v * flight.heading[i], 0)))) / RAD;
        ok(off < 1e-6 && turnedBy < 1e-3, `${id}, ${height} up, nose ${above}° over the edge: ${off} radii from a free fall, turned ${f(turnedBy, 4)}°`);
      } finally { Object.assign(tuning.flight, was); }
      tried++;
    }
    // In the gas she is shaken, but on the whole neither held up, pushed out nor slowed.
    const shaken = over('sun', 1.5), free = { at: [...shaken.at], velocity: [0.45, 0, 0] }; shaken.velocity = [0.45, 0, 0];
    pass(shaken, (t) => t > 3, () => { for (let i = 0; i < 4; i++) { free.velocity = plus(free.velocity, conditions(shaken.bodies, free.at).pull, 1 / 120); free.at = plus(free.at, free.velocity, 1 / 120); } });
    const blown = size(plus(shaken.at, free.at, -1));
    ok(blown > 1e-3 && blown < 0.15, `three seconds of buffeting moved her ${f(blown, 3)} radii off a free fall`);
    return `${tried} attitudes at four stars, free fall to a millionth of a radius; three seconds in the Sun's gas blow her ${f(blown, 3)} radii off it`;
  });

  await test('She has momentum: shut, she coasts for ever; turned, her course follows her nose late; the brakes stop her', () => {
    const far = () => { const flight = at('sun', { fuel: 1 }); Object.assign(flight, { at: [0, 400, 0], velocity: [0, 0, -0.8], heading: [0, 0, 0, 1], turning: [0, 0, 0] }); return flight; };
    const coast = far(); pass(coast, (t) => t > 60);
    near(size(coast.velocity), 0.8, 0.01, 'speed after a minute with the throttle shut');
    const turn = far(), { controls } = turn.ship, course = () => Math.atan2(turn.velocity[0], -turn.velocity[2]) / RAD, nose = () => { const n = turned([0, 0, -1], turn.heading); return Math.atan2(n[0], -n[2]) / RAD; };
    controls.throttle = 0.7; const swing = pass(turn, () => nose() > 85, () => { controls.yaw = 1; }, 20); controls.yaw = 0;
    const lag = nose() - course();
    const after = pass(turn, () => course() > 75, () => {}, 30);
    ok(lag > 20 && after > 0.4 && after < 4, `with the nose round to 85° in ${f(swing, 1)} s her course was ${f(lag, 0)}° behind, and came round ${f(after, 1)} s later`);
    const stop = far(); stop.ship.controls.brake = 1;
    const seconds = pass(stop, () => size(stop.velocity) < 0.02, () => {}, 20);
    ok(seconds > 1 && seconds < 6, `the brakes took ${f(seconds, 1)} s`);
    return `nose through 85° in ${f(swing, 1)} s, course ${f(lag, 0)}° behind it and round ${f(after, 1)} s later; from 0.8 to a stop in ${f(seconds, 1)} s`;
  });

  await test('Her way kept a little above the gold line with the engine on, she swings round the star; kept on the star, it kills her', () => {
    const lines = [];
    for (const id of ['sirius', 'barnards-star', 'sun', 'uv-ceti']) {
      const fly = (off, seconds, by = 'edge') => { const flight = at(id), hands = new Hands(flight); let gas = 0; flight.ship.controls.stabiliser = true; const t = pass(flight, () => flight.phase !== 'cruise' || gas > seconds, () => { if (by === 'dot') hands.dot('full', off); else hands.edge(off); flight.ship.controls.throttle = 0.6; if (flight.skim.depth > 0) gas += 1 / 30; }, 90); return { flight, t, gas }; };
      const off = fly(8, 10, 'dot'), on = fly(-4, 14);
      ok(off.flight.phase === 'cruise' && off.gas > 9, `${id}, the winged dot a ring's width above the gold: ${off.flight.phase}, ${f(off.gas, 0)} s in the gas, fuel ${f(off.flight.ship.readings.fuel)}`);
      ok(on.flight.phase === 'destroyed' && on.t < 60, `${id}, a little inside the edge: ${on.flight.phase} after ${f(on.t, 0)} s`);
      lines.push(`${id}: the dot kept above the gold, ${f(off.gas, 0)} s in the gas and whole; the nose 4° inside its edge, destroyed after ${f(on.t, 0)} s`);
    }
    return lines.join('\n      ');
  });

  await test('Pulled up in time she gets away from any attitude; left too late, nothing she has will save her', () => {
    const lines = [];
    for (const [id, height] of [['sirius', 1.2], ['barnards-star', 1]]) for (const tilt of [0, 120, 180]) {
      const flight = over(id, 1 + height, { above: -5, roll: tilt, state: { fuel: 0.9 } });
      flight.ship.controls.throttle = 1;
      const seconds = pass(flight, () => flight.view.star.distance > 5 || flight.phase !== 'cruise', () => steer(flight, times(flight.view.star.direction, -1)), 60);
      ok(flight.phase === 'cruise' && seconds < 30, `${id} rolled ${tilt}°: ${flight.phase} after ${f(seconds, 0)} s`);
      lines.push(f(seconds, 0));
    }
    // Falling straight in at a brisk pace, the same hands on the same stick, begun at different heights.
    const pullUp = (id, height) => {
      const flight = over(id, 1 + height, { above: -89, state: { fuel: 0.6 } }); flight.velocity = [0, -1, 0]; flight.nextFlare = 99;
      flight.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1))).toArray();
      flight.ship.controls.throttle = 1;
      pass(flight, () => flight.phase !== 'cruise' || flight.view.star.distance > 5, () => steer(flight, unit([0.6, 1, 0])), 40);
      return flight.phase === 'cruise';
    };
    const last = ['sirius', 'barnards-star'].map((id) => { let low = 0.3, high = 8; ok(!pullUp(id, low) && pullUp(id, high), `${id}: too late at ${low} up, in time at ${high}`); while (high - low > 0.05) { const m = (low + high) / 2; if (pullUp(id, m)) high = m; else low = m; } return high; });
    for (const [i, id] of ['sirius', 'barnards-star'].entries()) ok(last[i] > 0.7, `${id}: falling straight in she can still be saved from ${f(last[i])} radii up`);
    return `seconds to 5 radii: ${lines.join(', ')}. Falling straight in at 1 radius a second, the last moment to pull up is ${f(last[0], 1)} radii over Sirius and ${f(last[1], 1)} over Barnard's Star`;
  });

  await test('Close to a target she settles on it by herself; farther off she does not, and the stick always wins', () => {
    const lined = (off) => {
      const flight = new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 });
      flight.choose('sirius');
      const way = unit(plus(flight.target.position, flight.system.position, -1)), aside = unit(cross(way, [0, 1, 0]));
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...plus(times(way, Math.cos(off * RAD)), aside, Math.sin(off * RAD))), new THREE.Vector3(0, 1, 0));
      Object.assign(flight, { heading: new THREE.Quaternion().setFromRotationMatrix(m).toArray(), turning: [0, 0, 0] });
      return flight;
    };
    const close = lined(8), far = lined(40), pushed = lined(5);
    near(close.offTarget, 8, 0.01, 'degrees off to begin with');
    pass(close, (t) => t > 5); pass(far, (t) => t > 5);
    pushed.ship.controls.yaw = 1;
    pass(pushed, (t) => t > 2);
    ok(close.offTarget < 1, `from 8° off, ${f(close.offTarget)}° after five seconds`);
    near(far.offTarget, 40, 1, 'from 40° off nothing should happen by itself');
    ok(pushed.offTarget > 25, `held hard over she should turn away: ${f(pushed.offTarget)}°`);
  });

  // --- Keeping ------------------------------------------------------------------------------------------

  await test('A flight comes back from being saved exactly as it was: resting, diving, destroyed, mid-jump and under tow', () => {
    const cases = {
      resting: () => at('sun'),
      diving: () => { const x = at('uv-ceti'); dive(x, { ...GOOD, leave: (r, t) => t > 4 }); return x; },
      destroyed: () => { const x = at('barnards-star'); dive(x, GREEDY); pass(x, (t) => t > 1.5); return x; },
      'early in a jump': () => { const x = at('sirius', { fuel: 1 }); jumpAway(x); pass(x, () => x.phaseT > 0.3); return x; },
      'late in a jump': () => { const x = at('sirius', { fuel: 1 }); jumpAway(x); pass(x, () => x.phaseT > 0.7); return x; },
      'under tow': () => { const x = at('wolf-359', { fuel: 0 }); pass(x, () => x.phase === 'towed' && x.phaseT > 0.6); return x; },
    };
    function jumpAway(x) {
      Object.assign(x.ship.controls, { charge: true });
      x.choose('sun');
      const way = unit(times(x.system.position, -1));
      pass(x, () => x.offTarget < 1.5 && x.ship.readings.charge === 1, () => steer(x, way), 60);
      ok(x.goHome() === null, 'should jump');
    }
    for (const [name, make] of Object.entries(cases)) {
      const flight = make(), data = JSON.parse(JSON.stringify({ ship: flight.ship.save(), flight: flight.save() }));
      const twin = Flight.load(data.flight, { ship: Ship.load(data.ship), stars });
      ok(JSON.stringify(twin.view) === JSON.stringify(flight.view), `${name}: a different view after loading`);
      for (const x of [flight, twin]) { Object.assign(x.ship.controls, { throttle: 0.5, yaw: 0.2 }); pass(x, (t) => t > 25); }
      ok(JSON.stringify(twin.view) === JSON.stringify(flight.view) && JSON.stringify(twin.ship.save()) === JSON.stringify(flight.ship.save()), `${name}: went a different way within 25 seconds`);
    }
    return Object.keys(cases).join(', ');
  });

  await test('A game left mid-jump or mid-dive is still there, log and all; a spoiled save is a new game, not a crash', () => {
    const was = localStorage.getItem('space-console.game'), warn = console.warn, warned = [];
    try {
      const world = begin(stars, null, 5);
      Object.assign(world.ship.state, { charge: 1 });
      jumpTo(world.flight, 'alpha-centauri');
      world.log.push({ name: 'Alpha Centauri', ly: 4.32 });
      dive(world.flight, { ...GOOD, leave: (r, t) => t > 5 });
      ok(remember(packed(world, { sound: false, flipMouse: true })), 'the browser should store it');
      const saved = recall(), again = begin(stars, saved, 99);
      ok(again.resumed && again.flight.system.id === 'alpha-centauri' && again.log.length === 2, 'place and log');
      near(again.ship.readings.fuel, world.ship.readings.fuel, 1e-9, 'fuel');
      ok(JSON.stringify(again.flight.view) === JSON.stringify(world.flight.view) && saved.habits.flipMouse === true, 'the view and the habits');
      const older = recall(); delete older.flight.aiming; older.guide = { trips: 2, leaving: true };
      ok(begin(stars, older, 99).resumed, 'a game saved before task 06 should still open');
      // As task 06 saved it, riding low over a star that held her up: she must not wake falling into it.
      const { skim, ...rest } = recall().flight, held = recall(); held.flight = { ...rest, version: 1, at: [0, 1.2, 0], velocity: [0.1, 0, 0], thrown: 0, riding: { close: 1, above: 2, height: 0.2 } };
      held.guide = { skimmed: true, trips: 1, tripped: 3, struck: false, leaving: 'heat' }; delete held.ship.controls.roll; delete held.ship.controls.brake; held.ship.state.grace = 2; held.habits = { sound: true, invert: true };
      const woken = begin(stars, held, 99);
      ok(skim && woken.resumed && woken.flight.system.id === 'alpha-centauri' && woken.flight.view.star.distance > 20, `a game from before the real dive opened ${woken.flight.view.star.distance} radii out`);
      pass(woken.flight, (t) => t > 45);
      ok(woken.flight.phase === 'cruise' && woken.ship.readings.hull > 0.5 && woken.flight.view.star.distance > 15, `and 45 s later, untouched: ${woken.flight.phase}, ${f(woken.flight.view.star.distance)} radii out`);
      const flying = recall(); flying.flight = { ...rest, version: 1, phase: 'jumping', phaseT: 0.7, thrown: 0, riding: { close: 0, above: null, height: 1e9 }, trip: { from: 'sun', to: 'sirius', way: [0, 0, -1], leftFrom: [0, 0, 9], seconds: 6, rough: 0.1, bodies: [[0, 0, 0], [4, 0, 0]], arriveAt: [0, 0, 8] } };
      const landed = begin(stars, flying, 99); pass(landed.flight, () => landed.flight.phase === 'cruise', () => {}, 20);
      ok(landed.resumed && landed.flight.system.id === 'sirius' && landed.flight.view.star.distance > 0.8 * arriveAt(landed.flight.system.facts), `saved in a jump before the real dive, she came out ${landed.flight.view.star.distance} radii off`);
      console.warn = (m) => warned.push(m);
      for (const spoil of [(d) => delete d.flight.at, (d) => (d.flight.system = 'nowhere'), (d) => (d.flight.heading = [null, 0, 0, 1]), (d) => (d.flight.phase = 'jumping'), (d) => (d.ship = {}), (d) => delete d.ship.controls]) {
        const bad = recall(); spoil(bad);
        const fresh = begin(stars, bad, 3);
        ok(!fresh.resumed && fresh.flight.system.id === 'sun' && fresh.ship.readings.fuel === 1, `a spoiled save gave ${fresh.flight.system.id}`);
      }
      localStorage.setItem('space-console.game', '{half a');
      ok(recall() === null, 'unreadable');
      forget();
      ok(recall() === null, 'forgotten');
    } finally { console.warn = warn; if (was === null) localStorage.removeItem('space-console.game'); else localStorage.setItem('space-console.game', was); }
    ok(warned.length === 6, `each spoiled save should be mentioned in the console: ${warned.length}`);
  });

  // --- The card -------------------------------------------------------------------------------------------

  await test('The tablet names trouble as it happens: a flare, heat, a hull giving way, being lost, a tow, and drifting away from the only fuel there is', () => {
    const seen = (flight, during) => { const guide = new Guide(flight), ids = new Set(); during((dt = 1 / 30) => { const s = guide.step(dt); ids.add(s.id); return s; }); guide.dispose(); return ids; };
    const hot = at('sirius'), a = seen({ ship: hot.ship, flight: hot }, (look) => { dive(hot, { ...GOOD, depth: 0.95, feel: false, leave: (r) => r.core > 0.62, watch: () => look() }); });
    const mild = at('sirius'); for (const id of seen({ ship: mild.ship, flight: mild }, (look) => { dive(mild, { ...GOOD, depth: 0.8, feel: false, leave: (r) => r.core > 0.62, watch: () => look() }); })) a.add(id);
    for (const id of ['approach', 'skim', 'ease', 'leave', 'cool']) ok(a.has(id), `lingering at Sirius should have been told '${id}': ${[...a]}`);
    const deep = at('barnards-star'), e = seen({ ship: deep.ship, flight: deep }, (look) => { dive(deep, { ...GREEDY, watch: () => look() }); pass(deep, () => deep.system.id === 'sun', () => look()); look(); });
    for (const id of ['leave', 'lost']) ok(e.has(id), `greedy at Barnard's Star should have been told '${id}': ${[...e]}`);
    const flares = over('uv-ceti', 2.4), b = seen({ ship: flares.ship, flight: flares }, (look) => { flares.nextFlare = 6; pass(flares, (t) => t > 5, () => look()); });
    ok(b.has('flare'), `a gathering flare: ${[...b]}`);
    const dry = at('wolf-359', { fuel: 0 }), c = seen({ ship: dry.ship, flight: dry }, (look) => pass(dry, () => dry.system.id === 'sun', () => look()));
    ok(c.has('tow'), `a tow: ${[...c]}`);
    // Home with a tank too empty to go anywhere: the Sun is a star like any other.
    const empty = at('sun', { fuel: 0.2 }), d = seen({ ship: empty.ship, flight: empty }, (look) => { look(); dive(empty, { ...GOOD, watch: () => look() }); pass(empty, (t) => t > 25, () => look()); });
    ok(d.has('approach') && d.has('skim') && d.has('pick'), `low on fuel at home: ${[...d]}`);
    // Coasting out past a star with too little aboard to jump: it notices, says how to get back, and doing only that gets her there.
    for (const id of ['sirius', 'barnards-star']) {
      const adrift = at(id, { fuel: 0.12 }), guide = new Guide({ ship: adrift.ship, flight: adrift }), out = unit(adrift.at);
      Object.assign(adrift, { at: times(out, 14), velocity: times(out, 0.5) }); adrift.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...out), new THREE.Vector3(0, 1, 0))).toArray();
      ok(adrift.reach().length === 0, 'she should have too little fuel to go anywhere');
      const first = guide.step(1 / 30); let told = null;
      const seconds = pass(adrift, () => !!told, (t) => { const s = guide.step(1 / 30); if (s.id === 'back') told = { ...s, t, far: adrift.view.star.distance }; }, 60);
      ok(first.id === 'approach' && told && seconds < 8 && told.offer && /arrow/.test(told.text), `${id}: going away at half a radius a second she was told '${told?.title}' after ${f(seconds, 1)} s`);
      // Even one who has been told everything before is told this.
      Object.assign(guide.state.done, { approach: true, back: true, skim: true }); ok(guide.step(1 / 30).offer, 'it should be offered every time');
      const { said } = obey(adrift, guide, { limit: 150, done: () => adrift.ship.readings.fuelFlow > 0.1 || adrift.phase !== 'cruise' });
      ok(adrift.phase === 'cruise' && adrift.ship.readings.fuelFlow > 0.1, `${id}: told from ${f(told.far, 0)} radii out, she should have got back to its gas: ${said.map((s) => s.title).join(' / ')}`);
    }
  });

  // --- The real game, by real events -----------------------------------------------------------------------

  const D = (v) => v / RAD;
  const key = (k, down = true) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true }));
  /** A mouse the game holds: only how far it moved means anything. */
  const nudged = (x, y, buttons = 0) => stage.canvas.dispatchEvent(new PointerEvent('pointermove', { movementX: x, movementY: y, buttons, pointerId: 1, pointerType: 'mouse', bubbles: true }));
  const mouse = (type, p, kind = 'mouse') => stage.canvas.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 1, pointerType: kind, button: 0, bubbles: true }));
  const seat = (options = {}) => { stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false }, ...options })); run(0.2); return c; };
  const click = (p, kind) => { mouse('pointerdown', p, kind); run(0.1); mouse('pointerup', p, kind); run(0.1); };
  /** Three ways of doing the same few things. None touches the simulation. `push(x, y)`: turn right by x, lift the nose by y. */
  const hands = {
    keys: (c) => {
      const held = new Set(), hold = (list) => { for (const k of [...held]) if (!list.includes(k)) { key(k, false); held.delete(k); } for (const k of list) if (!held.has(k)) { key(k); held.add(k); } };
      const tap = (k) => { hold([]); key(k); run(0.1); key(k, false); run(0.2); };
      return {
        // Down lifts the nose, as pulling a stick back does.
        push: (x, y) => hold([x > 0.3 && 'ArrowRight', x < -0.3 && 'ArrowLeft', y > 0.3 && 'ArrowDown', y < -0.3 && 'ArrowUp'].filter(Boolean)),
        throttle: (v) => { for (let i = 0; i < 40 && Math.abs(c.ship.controls.throttle - v) > 0.05; i++) { hold([v > c.ship.controls.throttle ? 'w' : 's']); run(1 / 30); } hold([]); },
        ask: () => tap('t'), choose: (id) => { tap('t'); for (let i = 0; i < 12 && c.tablet.read().picked !== id; i++) tap('ArrowRight'); tap('Enter'); }, charge: () => tap('c'), lever: () => tap(' '), home: () => tap('h'),
      };
    },
    // The mouse as it is really flown: held by the game, with the wheel for a throttle and keys for the switches. It never presses anything.
    mouse: (c) => {
      c.habits.mouse = 'stays'; // the stick; the other way of the mouse flies in test/mouse-hand.js
      const at = { x: 0, y: 0 }, stickReach = c.pilot.reach, tap = (k) => { key(k); run(0.1); key(k, false); run(0.2); };
      stage.held = true;
      return {
        push: (x, y) => { // puts the stick where it is wanted
          const now = c.pilot.hand; at.x = (x - now.x) * stickReach; at.y = (y - now.y) * stickReach;
          if (Math.hypot(at.x, at.y) > 2) nudged(at.x, at.y);
        },
        throttle: (v) => { for (let i = 0; i < 20 && Math.abs(c.ship.controls.throttle - v) > 0.05; i++) { stage.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: v > c.ship.controls.throttle ? -100 : 100, bubbles: true, cancelable: true })); run(1 / 30); } },
        ask: () => tap('t'),
        // T, the pointer moved to the star, one press.
        choose: (id) => { tap('t'); run(0.4); for (let i = 0; i < 4; i++) { const p = c.tablet.place(id); nudged(p.x - stage.brass.x, p.y - stage.brass.y); run(0.05); } ok(c.tablet.read().picked === id, `the mouse moved to ${id} marks ${c.tablet.read().picked}`); mouse('pointerdown', { x: 0, y: 0 }); mouse('pointerup', { x: 0, y: 0 }); run(0.3); },
        charge: () => tap('c'), lever: () => tap(' '), home: () => tap('h'),
      };
    },
    touch: (c) => {
      const from = { x: 0, y: 0 }, by = (type, p) => mouse(type, p, 'touch'); let holding = false;
      const box = () => stage.canvas.getBoundingClientRect();
      const up = () => { if (holding) { by('pointerup', from); holding = false; } };
      const drag = (grip, to) => { up(); const a = stage.hands.project(grip); by('pointerdown', a); for (let i = 1; i <= 8; i++) { by('pointermove', { x: a.x + (to.x * i) / 8, y: a.y + (to.y * i) / 8 }); run(1 / 30); } by('pointerup', { x: a.x + to.x, y: a.y + to.y }); run(0.1); };
      return {
        push: (x, y) => {
          if (!x && !y) return up();
          if (!holding) { const b = box(); Object.assign(from, { x: b.left + b.width * 0.6, y: b.top + b.height * 0.28 }); by('pointerdown', from); holding = true; }
          by('pointermove', { x: from.x + x * 150, y: from.y + y * 150 });
        },
        throttle: (v) => { const h = c.parts.throttle, now = h.spring.value, p = (k) => { h.pose(k); return stage.hands.project(h.grip); }, a = p(0), b = p(1); h.pose(now); const k = v - c.ship.controls.throttle; drag(h.grip, { x: (b.x - a.x) * k, y: (b.y - a.y) * k }); },
        ask: () => { up(); click(stage.hands.project(c.tablet.lens), 'touch'); run(0.3); },
        choose: (id) => { up(); if (!c.tablet.up) { click(stage.hands.project(c.tablet.lens), 'touch'); run(0.5); } click(c.tablet.place(id), 'touch'); run(0.3); }, charge: () => { up(); click(stage.hands.project(c.parts.charge.grip), 'touch'); },
        lever: () => drag(c.parts.lever.grip, { x: -4, y: -110 }), home: () => { up(); click(stage.hands.project(c.tablet.lens), 'touch'); run(0.5); click(c.tablet.place('sun'), 'touch'); run(0.3); },
      };
    },
  };
  const clip = (v) => Math.max(-1, Math.min(1, v));
  /**
   * A stranger who does what the tablet says and looks at nothing but the glass and the tablet: what it offers unasked,
   * or, when it offers nothing, what it says when raised to be asked. `knows`: somebody who has done it all before, and
   * is never told; they go by what they know, which here is what the tablet would have said.
   */
  function follow(c, hand, star, limit = 260, knows = false) {
    const { flight, ship } = c, told = [], aimed = (way) => { const [x, y, z, w] = flight.heading, l = turned(way, [-x, -y, -z, w]), off = D(Math.acos(clip(-l[2]))), k = Math.hypot(l[0], l[1]) || 1; return [(l[0] / k) * off, (l[1] / k) * off]; };
    const nudge = (v, slack, full) => (Math.abs(v) > slack ? clip(v / full) : 0), to = (way, slack = 2) => { const [x, y] = aimed(way); hand.push(nudge(x, slack, 14), nudge(y, slack, 14)); };
    /** `off` degrees out from the star's edge, whichever way she is going round. */
    const beside = (off) => { const down = flight.view.star.direction, up = times(down, -1), nose = Math.asin(1 / Math.max(1, flight.view.star.distance)) + off * RAD; let level = plus(flight.velocity, up, -dot(flight.velocity, up)); if (size(level) < 0.03) level = cross(up, [0.3, 1, 0.2]); return plus(times(unit(level), Math.sin(nose)), down, Math.cos(nose)); };
    let away = false, t = 0, asked = -9, answer = null;
    const read = () => {
      const now = c.tablet.read();
      if (knows) return now.hint;
      if (now.offered) { answer = null; return { ...now.offered, offered: true }; }
      if (flight.phase !== 'cruise') return answer ?? now.hint; // nothing to be done in a jump, and nothing to ask
      // Nothing offered: let go of the stick, raise it, read, and lower it again. Not more than every couple of seconds.
      if (!answer || t - asked > 2) { hand.push(0, 0); hand.ask(); run(0.3); answer = c.tablet.read().up ? c.tablet.read().hint : answer; hand.ask(); run(0.2); asked = t; t += 0.9; }
      return answer ?? { id: 'none', title: '' };
    };
    for (; t < limit; t += 1 / 15) {
      const step = read(), up = times(flight.view.star.direction, -1);
      if (step.title !== told.at(-1)?.title) told.push({ title: step.title, id: step.id, t, offered: !!step.offered });
      if (flight.phase !== 'cruise') { hand.push(0, 0); away = true; if (flight.phase === 'destroyed') break; }
      else if (away && flight.system.id === 'sun') break;
      else if (step.id === 'pick') hand.choose(star);
      else if (step.id === 'turn') to(flight.view.aim, 3);
      else if (step.id === 'charge') { hand.push(0, 0); hand.charge(); }
      else if (step.id === 'hold') hand.push(0, 0);
      else if (step.id === 'pull') { hand.push(0, 0); hand.lever(); }
      else if (step.id === 'approach' || step.id === 'skim' || step.id === 'back') { if (Math.abs(ship.controls.throttle - 0.6) > 0.1) hand.throttle(0.6); to(beside(flight.quarry.main ? forBand(flight, { lead: 1 }) : 12), 0.3); }
      else if (['ease', 'full', 'hot', 'leave', 'flare', 'out'].includes(step.id)) { if (ship.controls.throttle < 0.9) hand.throttle(1); to(step.id === 'ease' ? beside(forDot(flight, 'full', 28)) : up, 6); }
      else if (step.id === 'cool') { if (ship.controls.throttle > 0.05) hand.throttle(0); else hand.push(0, 0); }
      else if (step.id === 'home') { hand.push(0, 0); hand.home(); }
      run(1 / 15);
    }
    hand.push(0, 0);
    return { told, seconds: t };
  }

  for (const [how, star, said] of [['keys', 'sirius', 'by keys alone'], ['mouse', 'alpha-centauri', 'by the held mouse, with keys for the switches'], ['touch', 'barnards-star', 'by touch alone']]) {
    await test(`A stranger who only reads the tablet goes from Earth to a star, skims it and comes home, ${said}`, () => {
      const c = seat(), heard = [], held = [];
      for (const e of ['destroyed', 'scorched']) c.ship.on(e, () => heard.push(e));
      const down = stage.hands.down.bind(stage.hands); stage.hands.down = (e) => { down(e); if (stage.hands.held.size) held.push([...stage.hands.held.values()][0].name); };
      let most = 0, least = 1;
      const { step } = c.flight; c.flight.step = (dt) => { step.call(c.flight, dt); if (c.flight.system.id === star) { most = Math.max(most, c.ship.readings.fuel); least = Math.min(least, c.ship.readings.fuel); } };
      const { told, seconds } = follow(c, hands[how](c), star), ids = told.map((s) => s.id);
      stage.held = false;
      ok(c.flight.system.id === 'sun' && c.guide.state.trips === 1, `ended at ${c.flight.system.id} after ${f(seconds, 0)} s: ${ids}`);
      for (const id of ['pick', 'turn', 'charge', 'hold', 'pull', 'jump', 'skim', 'home']) ok(ids.includes(id), `the tablet never said '${id}': ${ids}`);
      // What is new to them it offers unasked; what they have done once already, it leaves them to ask for.
      for (const id of ['pick', 'turn', 'charge', 'pull', 'approach', 'skim', 'home']) ok(told.find((s) => s.id === id).offered, `'${id}' was new to them, and was not offered`);
      ok(told.some((s) => !s.offered && ['turn', 'charge', 'pull'].includes(s.id)), `done once on the way out, turning, charging and pulling should not be pressed on them again on the way home: ${JSON.stringify(told.map((s) => [s.id, s.offered]))}`);
      ok(!heard.includes('destroyed') && most > least + 0.05, `destroyed, or no fuel: ${heard}, ${f(least)} to ${f(most)}`);
      ok(c.log.map((e) => e.name).join() === `Earth,${c.flight.systems.get(star).name},Earth`, `the log: ${c.log.map((e) => e.name)}`);
      ok(how !== 'mouse' || held.every((name) => name.startsWith('Chart')), `with the mouse held, nothing should have been pressed but the chart: ${held}`);
      return `${f(seconds, 0)} s, filled to ${f(most)}, hull ${f(c.ship.readings.hull)} at home. ${told.map((s) => s.title).join(' / ')}`;
    });
  }

  await test('A returning player flies the whole trip without the tablet saying a word, and raises it once, to choose the star', () => {
    const c = seat(), { tablet } = c, seen = [];
    Object.assign(c.guide.state, { trips: 3, done: Object.fromEntries(['pick', 'turn', 'charge', 'hold', 'pull', 'jump', 'approach', 'skim', 'ease', 'leave', 'full', 'hot', 'out', 'cool', 'home', 'flare', 'port'].map((id) => [id, true])) });
    let raises = 0; const raise = tablet.raise; tablet.raise = (on) => { if (on && !tablet.up) raises++; raise(on); };
    const update = tablet.update; tablet.update = (dt, s) => { const m = update(dt, s), now = tablet.read(); if (now.offered) seen.push(now.offered.id); return m; };
    run(1);
    const { told, seconds } = follow(c, hands.keys(c), 'sirius', 260, true);
    ok(c.flight.system.id === 'sun' && c.guide.state.trips === 4, `ended at ${c.flight.system.id} after ${f(seconds, 0)} s: ${told.map((s) => s.id)}`);
    ok(!seen.length, `the tablet spoke unasked to somebody who knew it all: ${[...new Set(seen)]}`);
    ok(raises === 1, `it was raised ${raises} times`);
    return `${f(seconds, 0)} s by keys; raised once, and it offered nothing`;
  });

  await test('The held mouse, asked to be a stick, stays where it is put, catches in the middle, and centres at a click: then she stops', () => {
    const c = seat(), got = () => ({ ...c.ship.controls }), centre = () => { mouse('pointerdown', { x: 0, y: 0 }); mouse('pointerup', { x: 0, y: 0 }); run(0.5); const { pitch, yaw, roll } = got(); ok(!pitch && !yaw && !roll, `a click should centre the stick: ${pitch}, ${yaw}, ${roll}`); };
    const push = (x, y) => { for (let i = 0; i < 4; i++) nudged(x * c.pilot.reach / 4, y * c.pilot.reach / 4); }; // in shares of the whole way over; no hand goes there in one leap
    const pull = (x, y) => { push(x, y); run(0.2); const v = got(); centre(); return v; }, spin = () => c.flight.turning[1] / RAD;
    nudged(200, 200); run(0.2); ok(!got().yaw && !got().pitch, 'a mouse that is not held only points');
    stage.held = true; c.habits.mouse = 'stays';
    try {
      const back = pull(0, 0.6); ok(back.pitch > 0.3 && Math.abs(back.yaw) < 0.01 && !back.roll, `pulled back: ${JSON.stringify(back)}`);
      // Put over and left, the turn holds with the hand quite still; and the sight says where the stick is.
      push(0.7, 0); run(1.5); const held = got().yaw, bead = c.sight.read(); run(3);
      ok(held > 0.4 && Math.abs(got().yaw - held) < 1e-3 && spin() > 10, `held: ${held} then ${got().yaw}, turning ${f(spin())}° a second`);
      ok(bead.bead && bead.bead[0] - bead.ringAt[0] * 40 > 1, 'the bead stands to the right of the ring’s middle');
      // A click, and she stops where the hand meant, or near it.
      const nose = () => turned([0, 0, -1], c.flight.heading), was = nose();
      centre(); run(2); const on = Math.acos(Math.min(1, dot(was, nose()))) / RAD; ok(on < 10 && Math.abs(spin()) < 0.2, `after the click she turned on ${f(on)}°, and is turning ${f(spin())}`);
      // Brought back by hand, near the middle is the middle.
      push(0.6, 0); run(0.3); push(-0.52, 0); run(1); ok(!got().yaw && !c.pilot.hand.x, `caught: ${c.pilot.hand.x}`);
      push(0.3, 0); run(3); ok(got().yaw > 0.05, 'and past the catch it stays'); centre();
      // A resting hand is never quite still, and a small movement is a light touch: she is heavy.
      for (const [x, y] of [[0.05, 0], [0, -0.05], [-0.03, 0.03]]) { push(x, y); run(0.1); const v = got(); ok(!v.yaw && !v.pitch, `a tremble of the hand steered her: ${JSON.stringify(v)}`); centre(); }
      push(0.24, 0); run(0.2); const light = got().yaw; ok(light > 0.02 && light < 0.15, `a quarter of the way over should be a light touch: ${light}`); centre();
      const from = new THREE.Quaternion(...c.flight.heading); push(0, 0.6); run(0.6);
      const lifted = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(...c.flight.heading)).applyQuaternion(from.invert()); ok(lifted.y > 0.05, `and the nose really comes up: ${lifted.y}`); centre();
      const right = pull(0.6, 0); ok(right.yaw > 0.3 && Math.abs(right.pitch) < 0.01 && !right.roll, `pushed right: ${JSON.stringify(right)}`);
      // The other habit: it springs back by itself, and she stops with the hand.
      c.habits.mouse = 'returns'; push(0.8, 0); run(0.1); ok(got().yaw > 0.3, 'it still pushes'); run(2.5); ok(!got().yaw && Math.abs(spin()) < 0.3, `and springs back: ${got().yaw}`); c.habits.mouse = 'stays';
      c.habits.flipMouse = true; ok(pull(0, 0.6).pitch < -0.3, 'turned round, pulling back puts the nose down');
      key('ArrowDown'); run(0.4); ok(got().pitch > 0.9, 'and the arrow keys are not turned round with it'); key('ArrowDown', false); run(0.6);
      Object.assign(c.habits, { flipMouse: false, flipKeys: true }); ok(pull(0, 0.6).pitch > 0.3, 'the other switch leaves the mouse alone');
      key('ArrowDown'); run(0.4); ok(got().pitch < -0.9, 'and turns the keys round'); key('ArrowDown', false); run(0.6);
      Object.assign(c.habits, { flipKeys: false, mouseRolls: true }); const over = pull(0.6, 0); ok(over.roll > 0.3 && Math.abs(over.yaw) < 0.01, `with roll on the mouse: ${JSON.stringify(over)}`);
      key('d'); run(0.4); ok(got().yaw > 0.9 && Math.abs(got().roll) < 0.01, 'and D turns her'); key('d', false); run(0.6);
      c.habits.mouseRolls = false;
      // However hard it is thrown, it only goes so far; and it can be brought straight back from there.
      for (let i = 0; i < 20; i++) nudged(200, 0); run(0.2); ok(got().yaw > 0.7, 'hard over'); push(-1.5, 0); run(0.2); ok(got().yaw < 0, `and back across the middle: ${got().yaw}`); centre();
      // A and D tilt; Q and E turn the head and not the ship.
      key('d'); run(0.8); ok(got().roll > 0.9 && c.flight.turning[2] > 0.7, `D tilts right: ${c.flight.turning[2]}`); key('d', false); run(1.5); key('a'); run(0.8); ok(got().roll < -0.9 && c.looking === 'forward', 'A tilts left, and does not turn the head'); key('a', false); run(1);
      key('q'); run(0.1); key('q', false); run(0.6); ok(c.looking === 'left' && !got().roll, `Q looks left: ${c.looking}`); key('q'); run(0.1); key('q', false); run(0.6); ok(c.looking === 'forward', 'and back');
      key('e'); run(1); ok(c.looking === 'right', 'E looks right while it is held'); key('e', false); run(0.6); ok(c.looking === 'forward', 'and back when it is let go');
      // A press while it is held is for the stick, and nothing else.
      const p = stage.hands.project(c.parts.charge.grip); mouse('pointerdown', p); run(0.1); mouse('pointerup', p); run(0.2); ok(!got().charge && !stage.hands.held.size, 'a click should work no switch while the mouse is held');
    } finally { stage.held = false; }
  });

  await test('The right button looks round while she flies on, and the head comes back; S past shut and a finger hard down are brakes', () => {
    const c = seat(), yaw = () => new THREE.Euler().setFromQuaternion(stage.camera.quaternion, 'YXZ').y / RAD, button = (type, buttons) => stage.canvas.dispatchEvent(new PointerEvent(type, { button: 2, buttons, pointerId: 1, pointerType: 'mouse', bubbles: true }));
    for (const held of [true, false]) {
      stage.held = held; c.flight.turning = [0, 0, 0]; run(0.5);
      c.ship.controls.throttle = 0.6;
      const heading = [...c.flight.heading], from = [...c.flight.at], was = yaw();
      button('pointerdown', 2); for (let i = 0; i < 6; i++) nudged(-60, 0, 2); run(0.9);
      ok(yaw() - was > 45, `looked ${f(yaw() - was, 0)}° left`);
      ok(!c.ship.controls.yaw && Math.abs(heading.reduce((t, v, i) => t + v * c.flight.heading[i], 0)) > 0.99999, 'and her nose stayed where it was'); ok(size(plus(c.flight.at, from, -1)) > 0.02, 'and she flew on');
      button('pointerup', 0); run(1.2); near(yaw(), was, 1.5, 'let go, the head comes back');
    }
    stage.held = true;
    c.ship.controls.throttle = 0.3; key('s'); run(0.45); ok(c.ship.controls.throttle === 0 && c.ship.controls.brake < 0.1, `S shuts the throttle first: ${c.ship.controls.throttle}, ${c.ship.controls.brake}`);
    run(0.6); ok(c.ship.controls.brake > 0.9, 'and held, it brakes'); key('s', false); run(0.6); ok(c.ship.controls.brake === 0, 'only while it is held');
    const wheel = (deltaY) => stage.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
    wheel(-100); ok(c.ship.controls.throttle > 0.05, 'the wheel opens the throttle, wherever the mouse was'); wheel(100); wheel(100); run(0.25); ok(c.ship.controls.throttle === 0 && c.ship.controls.brake > 0.5, 'and past shut it is a touch of brake'); run(1.5); ok(c.ship.controls.brake === 0, 'that ends by itself');
    stage.held = false;
    const h = c.parts.throttle, p = stage.hands.project(h.grip); mouse('pointerdown', p, 'touch'); mouse('pointermove', { x: p.x, y: p.y + 60 }, 'touch'); run(0.5);
    ok(c.ship.controls.brake > 0.9, `a finger holding the handle hard down should brake: ${c.ship.controls.brake}`); mouse('pointerup', p, 'touch'); run(0.6); ok(c.ship.controls.brake === 0, 'and let go, stop');
  });

  await test('A finger, or a mouse that is not held, steers by dragging on the glass; pressing any part of the cabin never does; keys steer even after a press on the tablet', () => {
    const c = seat(), stick = () => Math.hypot(c.ship.controls.pitch, c.ship.controls.yaw), b = stage.canvas.getBoundingClientRect(), glass = { x: b.left + b.width * 0.62, y: b.top + b.height * 0.2 };
    mouse('pointerdown', glass); run(0.2);
    ok(stick() === 0, 'a press alone should not turn her');
    mouse('pointermove', { x: glass.x + 140, y: glass.y - 60 }); run(0.5);
    ok(c.ship.controls.yaw > 0.5 && c.ship.controls.pitch < -0.05, `right and up, which is nose down: yaw ${c.ship.controls.yaw}, pitch ${c.ship.controls.pitch}`);
    c.gaze('left'); run(0.8);
    ok(c.ship.controls.yaw > 0.5, 'looking aside should not take the stick out of your hand');
    c.gaze('forward'); run(0.8);
    mouse('pointerup', glass); run(0.7);
    ok(stick() === 0, 'let go, the stick centres');
    for (const [name, part] of [['throttle', c.parts.throttle.grip], ['charge', c.parts.charge.grip], ['lever', c.parts.lever.grip], ['pointer', c.parts.signLeft.body], ['lens', c.tablet.lens]]) {
      const p = stage.hands.project(part);
      mouse('pointerdown', p); mouse('pointermove', { x: p.x + 60, y: p.y - 40 }); run(0.3);
      ok(stick() === 0, `dragging from the ${name} steered her`);
      mouse('pointerup', p); run(0.3);
      c.gaze('forward', true); c.tablet.raise(false); c.ship.controls.throttle = 0; run(0.2);
    }
    click(stage.hands.project(c.tablet.lens)); run(0.5); click(c.tablet.place('sirius')); run(0.3);
    ok(c.flight.target?.id === 'sirius', 'Sirius chosen');
    key('ArrowRight'); run(0.4);
    ok(c.flight.target?.id === 'sirius' && !c.tablet.up && c.ship.controls.yaw > 0.8, `with the tablet down again the arrow key should steer, not step the chart: ${c.flight.target?.id}, yaw ${c.ship.controls.yaw}`);
    key('ArrowRight', false); run(0.5);
    // Reached with Tab, though, the chart keeps its arrows.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    const el = c.parts.tablet.element; el.blur(); el.focus();
    for (const k of ['ArrowRight', 'Enter']) { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); run(0.2); }
    ok(c.flight.target && c.flight.target.id !== 'sirius' && stick() === 0, 'with the keyboard on the tablet, arrows step through the stars and Enter sets one');
  });

  await test('Looking aside: a tap stays, a held key or brass pointer is a glance that comes back', () => {
    const c = seat();
    key('1'); run(0.1); key('1', false); run(0.5);
    ok(c.looking === 'left', `tapped 1: ${c.looking}`);
    key('1'); run(0.1); key('1', false);
    ok(c.looking === 'forward', '1 again comes back');
    key('3'); run(0.1); key('3', false); ok(c.looking === 'right', 'tapped 3'); key('2'); run(0.1); key('2', false); ok(c.looking === 'forward', '2 is forward');
    key('3'); run(1); ok(c.looking === 'right', 'held 3'); key('3', false);
    ok(c.looking === 'forward', 'let go after a second, the head comes back');
    run(1);
    const sign = () => stage.hands.project(c.parts.signLeft.body);
    click(sign()); run(1); ok(c.looking === 'left', `the pointer on the left post: ${c.looking}`);
    click(sign()); run(1); ok(c.looking === 'forward', `the same pointer, swung round: ${c.looking}`);
    const p = sign(); mouse('pointerdown', p); run(1); ok(c.looking === 'left', 'held sign'); mouse('pointerup', p); run(0.1); ok(c.looking === 'forward', 'let go');
  });

  await test('The lines round a star are where they say: each is the outline of a ball that size, and going at the red one is going into it', () => {
    const lines = []; let tried = 0;
    for (const id of ['sirius', 'sun', 'wolf-359']) {
      const flight = at(id, { fuel: 0.4 }), { top, full, kill } = bands(flight.system.facts), set = (height, velocity) => { Object.assign(flight, { at: [0, 1 + height, 0], velocity, turning: [0, 0, 0], nextFlare: 999 }); flight.step(1 / 120); return edgesOf(flight); };
      for (const height of [4, 2, top * 1.1]) {
        const now = set(height, [0, 0, -0.5]), high = { top, full, kill };
        for (const { name, angle } of now.rims) {
          // A straight line that way comes as near the star's middle as the height it stands for, and no nearer.
          near(size(flight.at) * Math.sin(angle * RAD), 1 + high[name], 1e-6, `${id} from ${f(height)} up, ${name}`); tried++;
        }
        // Without gravity, a course just inside the red goes below the height that kills, and one just outside does not.
        for (const [inside, off] of [[true, -1], [false, 1]]) {
          const a = (now.rims[2].angle + off) * RAD; set(height, times([Math.sin(a), -Math.cos(a), 0], 0.8));
          ok(edgesOf(flight).into === inside, `${id} from ${f(height)} up: bound ${Math.abs(off)}° ${inside ? 'inside' : 'outside'} the red, it says ${edgesOf(flight).into}`);
        }
      }
      // Each is gone once she is under it; the red never is.
      const level = (height) => set(height, [0.5, 0, 0]).rims.map((r) => r.level > 0.3).join();
      ok(level(top * 1.1) === 'true,true,true' && level((top + full) / 2) === 'false,true,true' && level((full + kill) / 2) === 'false,false,true' && level(kill * 0.9) !== 'true,true,true', `${id}: ${level(top * 1.1)}; ${level((top + full) / 2)}; ${level((full + kill) / 2)}`);
      // Thin, but there: what is between the best of the fuel and the end of her.
      ok(full - kill > 0.03 && full - kill < 0.15 * (top - kill), `${id}: ${f(full - kill, 3)} radii between gold and red`);
      lines.push(`${id}: gas from ${f(top)} radii up, full at ${f(full)}, kills at ${f(kill)}`);
      flight.ship.state.fuel = 1; const sated = set(top * 1.1, [0.5, 0, 0]).rims; ok(!sated[0].level && !sated[1].level && sated[2].level > 0.2, 'with a full tank only the red is left');
    }
    const home = new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 }); home.step(0.1); ok(edgesOf(home) === null, 'beside Earth there are none');
    return `${tried} outlines true to a millionth. ${lines.join('; ')}`;
  });

  await test('The path the hologram draws is the one she takes: with the nose let alone, she comes as low as it said', () => {
    const lines = []; let worst = 0;
    for (const id of ['sirius', 'sun', 'lalande-21185', 'wolf-359']) for (const above of [8, 12, 18]) {
      const flight = at(id, { fuel: 0.4 }), hands = new Hands(flight), c = flight.ship.controls, keep = () => { flight.ship.state.fuel = 0.4; flight.nextFlare = 999; }; c.stabiliser = true;
      pass(flight, () => flight.skim.height < 2.5, () => { keep(); hands.edge(above); c.throttle = 0.6; }, 90); Object.assign(c, { pitch: 0, yaw: 0, roll: 0 }); flight.turning = [0, 0, 0];
      const said = Math.min(...flight.foresee(21).map((p) => p.height)); let low = 9;
      pass(flight, (t) => t > 9 || flight.phase !== 'cruise', () => { keep(); low = Math.min(low, flight.skim.height); });
      worst = Math.max(worst, Math.abs(said - low)); lines.push(`${id} ${f(said)}, ${f(low)}`); near(said, low, 0.04, `${id}, nose ${above}° over the edge`);
    }
    const home = new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 }); home.step(0.1); ok(!home.foresee().length, 'beside Earth there is none');
    return `said and came to, in radii up: ${lines.join('; ')}. At worst ${f(worst, 3)} out`;
  });

  await test('The hologram comes up by itself at a star with room in the tank, is unsure, locks, tells the truth about height, fuel and heat, and folds away when the tank is full and she is out', () => {
    stage.enter(game); const c = stage.cockpit, { flight, ship } = c, read = () => c.sight.read().reckoner, system = flight.systems.get('sun');
    try {
      c.pilot.update = () => {}; run(0.5); ok(read().state === 'dark' && read().level === 0, 'in the berth it is dark');
      const q = arriveAt(system.facts), hands = new Hands(flight), fly = (until, seconds = 60) => { for (let t = 0; t < seconds && !until(); t += 1 / 30) { hands.band(); ship.controls.throttle = 0.6; flight.nextFlare = 999; run(1 / 30); } };
      Object.assign(flight, { beside: null, pass: null, port: false, crossing: null, worlds: [], at: [0.4, 0, q], velocity: [0, 0, -0.5], heading: [0, 0, 0, 1], turning: [0, 0, 0] }); ship.state.fuel = 0.3; ship.controls.stabiliser = ship.controls.cooling = true;
      run(0.6); ok(read().state === 'dark', 'she is given a moment to look first'); run(1.2); ok(read().state === 'locking' && read().words === 'READING' && read().level > 0.2, `then it looks: ${JSON.stringify(read())}`);
      run(3); ok(read().state === 'locked' && read().heading === 'SUN', `and is sure: ${read().state}`); ok(read().lean < 0.2, 'far off it shows the whole star');
      fly(() => flight.skim.depth > 0.6); let r = read(); const { under } = flight; ok(r.state === 'scooping' && /^TAKING FUEL/.test(r.words) && r.lean > 0.8, `low down: ${JSON.stringify(r)}`);
      ok((under.height > under.top) === (r.ship > r.shells[0]) && (under.height > under.good) === (r.ship > r.shells[1]) && (under.height > under.full) === (r.ship > r.shells[2]) && r.ship > r.kill, `she is drawn between the lines she is between: ${f(r.ship)} among ${r.shells.map((v) => f(v))}, ${f(r.kill)}`);
      const was = r.fuel; fly(() => false, 2); r = read(); ok(r.fuel > was + 0.03, `her tank fills in it: ${f(was)} to ${f(r.fuel)}`); near(r.fuel, ship.readings.fuel, 0.03, 'fuel'); near(r.heat, ship.readings.core, 0.03, 'heat');
      ship.state.fuel = 1; run(0.5); ok(read().state === 'full' && read().words === 'TANK FULL', read().words);
      Object.assign(flight, { at: [0, 0, 3], velocity: [0, 0, 0.9] }); run(4); ok(read().state === 'dark' && read().level < 0.05, `full, and out of the gas, it is gone: ${read().state}`);
      // Bound for the red, it says so.
      ship.state.fuel = 0.3; Object.assign(flight, { at: [0, 0, 2.6], velocity: [0, 0, 0.02] }); flight.ship.controls.throttle = 0; run(5); Object.assign(flight, { at: [0, 0, 1.75], velocity: [0, 0, -0.6] }); run(0.2); ok(read().state === 'danger' && read().words === 'PULL UP', `going in: ${read().state}, ${read().words}`);
    } finally { stage.leave(); }
  });

  await test('What the tablet says about fuel, done to the letter by somebody who knows nothing, brings her home better off and not much hurt from every star', () => {
    const lines = [];
    for (const id of ['sirius', 'alpha-centauri', 'lalande-21185', 'barnards-star', 'uv-ceti', 'wolf-359']) for (const seed of [3, 7]) {
      const flight = at(id, { fuel: 0.3 }, seed), guide = new Guide({ ship: flight.ship, flight }); let home = null, least = 1, most = 0;
      flight.on('home', (how) => { home = how; });
      const { seconds } = obey(flight, guide, { limit: 200, done: () => { if (!home) { least = Math.min(least, flight.ship.readings.hull); most = Math.max(most, flight.ship.readings.fuel); } return !!home; } });
      lines.push(`${id} ${f(seconds, 0)} s, hull ${f(least)}, fuel ${f(most)}`);
      ok(home && !home.destroyed && !home.towed && least > 0.6 && most > 0.38, lines.at(-1));
    }
    return lines.join('; ');
  });

  await test('The sight: ring on the nose, diamond on the target when the glass shows it, an arrow the right way when it does not', () => {
    const c = seat(), flight = sunward(c.flight), read = () => c.sight.read();
    flight.choose('sirius'); run(0.2);
    const way = () => { const [x, y, z, w] = flight.heading; return turned(flight.view.aim, [-x, -y, -z, w]); };
    const turnTo = (deg) => { const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0))); flight.heading = q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -deg * RAD)).toArray(); flight.turning = [0, 0, 0]; run(1 / 60); };
    turnTo(0.5); ok(read().mark && !read().arrow && read().locked, `lined up: ${JSON.stringify(read())}`);
    turnTo(18); ok(read().mark && !read().arrow && !read().locked, `18° off, still in the glass: ${JSON.stringify(read())}`);
    turnTo(-100); ok(!read().mark && read().arrow && way()[0] > 0 && read().pointing > 0.7, `off the right shoulder: ${JSON.stringify(read())}`);
    turnTo(100); ok(!read().mark && read().arrow && way()[0] < 0 && read().pointing < -0.7, `behind the left shoulder: ${JSON.stringify(read())}`);
    const n = noseInCabin();
    near(D(Math.asin(n[1])), tuning.cabin.seatDegrees, 1e-6, 'the nose, degrees above the seat’s line of sight');
    ok(glassShows(n), 'the ring must be on the glass');
    flight.turning = [0, 0, 0];
    const ahead = fromSeat(turned([0, 0, -1], flight.heading), seatView(flight.view));
    // The winged dot is the way she is truly going, and is only there when that is not dead ahead.
    flight.velocity = times(turned([0, 0, -1], flight.heading), 0.7); run(1); ok(!read().course, 'going where she points, there is no second mark');
    const drift = turned(unit([0.12, -0.05, -1]), flight.heading); flight.velocity = times(drift, 0.7); run(0.6);
    const mark = read().course && unit(plus(read().course, [0, 0, 0])), wanted = fromSeat(unit(flight.velocity), seatView(flight.view));
    ok(mark && dot(mark, wanted) > 0.9999, `the mark for her course is at ${mark}, and she is going ${wanted}`);
    ok(dot(ahead, n) > 0.99999, `the ring is not where the nose is: nose at ${ahead.map((v) => f(v))}, ring at ${n.map((v) => f(v))}`);
  });

  await test('In a dive the cabin is seen by the star: blue and hard-lit at Sirius, ember red at Barnard’s Star, and by her own warm lamp in the dark', () => {
    const c = seat(), { flight } = c, u = c.look.shared, lines = [];
    const tints = () => ({ shade: u.uShadeTint.value.clone(), key: u.uKeyTint.value.clone(), from: u.uKeyDirection.value.clone() });
    const say = (what, t) => lines.push(`${what}: shade ${t.shade.toArray().map((v) => f(v))}, key ${t.key.toArray().map((v) => f(v))} from ${t.from.toArray().map((v) => f(v))}`);
    /** Sits her still over the star she is at, nose on its edge. */
    const hang = (distance) => {
      const nose = Math.asin(1 / distance), m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(0, -Math.cos(nose), -Math.sin(nose)), new THREE.Vector3(0, 1, 0));
      Object.assign(flight, { at: [0, distance, 0], velocity: [0, 0, 0], turning: [0, 0, 0], heading: new THREE.Quaternion().setFromRotationMatrix(m).toArray() });
      flight.step(1 / 120); flight.step = () => {}; run(0.6); delete flight.step;
      return tints();
    };
    const home = tints(); say('at rest', home);
    ok(home.key.r > home.key.b && home.shade.b > home.shade.r && home.from.z > 0.5, lines.at(-1));
    jumpTo(flight, 'sirius');
    const sirius = hang(2.15); say('Sirius', sirius);
    ok(sirius.shade.b > 1.5 * sirius.shade.r && sirius.key.b >= sirius.key.r, lines.at(-1));
    ok(sirius.from.y > 0.5 && sirius.from.z < 0, `Sirius’s glare should come down through the canopy from ahead: ${lines.at(-1)}`);
    // The ring is how you steer, so it must read against a star too bright to look at.
    const gl = stage.renderer.getContext(), n = new THREE.Vector3(...noseInCabin()).multiplyScalar(40).add(stage.camera.position).project(stage.camera);
    const [cx, cy] = [(n.x + 1) / 2 * stage.canvas.width, (n.y + 1) / 2 * stage.canvas.height], perDegree = stage.canvas.height / stage.camera.fov, px = new Uint8Array(4);
    stage.step(1 / 60, true);
    let dark = 0, most = 0;
    for (let r = 2.5 * perDegree; r < 5.5 * perDegree; r++) {
      gl.readPixels(Math.round(cx + r * 0.7071), Math.round(cy + r * 0.7071), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const lightness = px[0] + px[1] + px[2];
      most = Math.max(most, lightness); if (lightness < 330) dark++;
    }
    ok(most > 600 && dark / perDegree > 0.12, `the ring’s line should be ${f(0.12)}° of dark on white: ${f(dark / perDegree)}° dark, brightest ${most}`);
    lines.push(`the ring’s dark line on Sirius is ${f(dark / perDegree)}° wide`);
    Object.assign(flight.ship.state, { fuel: 0.95, charge: 1 }); flight.ship.step(1 / 120);
    jumpTo(flight, 'sun'); jumpTo(flight, 'barnards-star');
    const ember = hang(1.23); say('Barnard’s Star', ember);
    ok(ember.shade.r > 2.5 * ember.shade.b && ember.shade.r > 0.15, lines.at(-1));
    ok(ember.from.y < 0.2, `an ember has no glare overhead; its light comes from where it is: ${lines.at(-1)}`);
    const out = hang(9); say('9 radii out', out);
    ok(out.key.r > out.key.b && out.from.z > 0.5 && out.shade.r < ember.shade.r * 0.75, lines.at(-1));
    return lines.join('\n      ');
  });

  await test('Ten jumps and ten more leave nothing behind, nobody comes out at a star flat out, and leaving the game frees everything', () => {
    const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures`; };
    const flown = (jumps) => {
      const c = seat(), { flight, ship } = c, counts = [];
      c.pilot.update = () => {};
      for (let i = 0; i < jumps; i++) {
        Object.assign(ship.state, { fuel: 1, charge: 1, core: 0.1, frame: 0.1, battery: 1, hull: 1 }); ship.controls.charge = true; ship.step(1 / 120);
        const to = flight.system.id === 'sun' ? ['sirius', 'barnards-star', 'alpha-centauri'][(i / 2) % 3 | 0] : 'sun';
        flight.choose(to);
        flight.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0))).toArray();
        ship.controls.throttle = 1;
        ok(flight.pullLever() === null, `jump ${i + 1} to ${to}`);
        for (let n = 0; n < 40; n++) stage.step(0.25, n % 5 === 0);
        ok(flight.system.id === to, `should be at ${to}`);
        ok(ship.controls.throttle === 0, 'the throttle should have closed itself for the jump');
        counts.push(count());
      }
      return counts;
    };
    const counts = flown(21); // the first few make things that are kept: companions, loops of fire, an arrow on the glass
    ok(counts[20] === counts[10], `after eleven jumps ${counts[10]}, after twenty-one ${counts[20]}`);
    stage.leave(); const first = count(), listening = stage.shelf.children.length;
    flown(1); stage.leave();
    ok(count() === first && listening === 0, `after one game ${first}, after two ${count()}`);
    return `${counts[20]} in flight; ${first} afterwards`;
  });

  // --- Sound -----------------------------------------------------------------------------------------------

  await test('Sound: heard when it should be, never clipped or shrill, lower when the bus sags, silent when switched off', async () => {
    const RATE = 24000;
    /** Plays `seconds` of a flight into memory. `each(t)` is called ten times a second. */
    async function heard(flight, seconds, each = () => {}, on = true) {
      const context = new OfflineAudioContext(1, RATE * seconds, RATE), sound = new Sound(), noise = new ShipSound(sound, { ship: flight.ship, flight });
      sound.on = on; sound.start(context); sound.master.gain.value = on ? 0.8 : 0;
      for (let t = 0; t < seconds - 0.05; t += 0.1) context.suspend(t).then(() => { each(t, flight); flight.step(0.1); noise.update(0.1); context.resume(); });
      const d = (await context.startRendering()).getChannelData(0).subarray(RATE); // the first second is everything fading up
      noise.dispose();
      let peak = 0, sum = 0, high = 0, low1 = 0, low2 = 0;
      const k = 1 - Math.exp((-2 * Math.PI * 2000) / RATE);
      for (let i = 0; i < d.length; i++) {
        peak = Math.max(peak, Math.abs(d[i])); sum += d[i] ** 2;
        low1 += (d[i] - low1) * k; low2 += (low1 - low2) * k; high += (d[i] - low2) ** 2;
      }
      /** How much of the sound is a tone of about this pitch. */
      const tone = (hz) => { let most = 0; for (let at = hz - 1; at <= hz + 1; at += 0.25) { let re = 0, im = 0; for (let i = 0; i < d.length; i++) { const a = (2 * Math.PI * at * i) / RATE; re += d[i] * Math.cos(a); im += d[i] * Math.sin(a); } most = Math.max(most, re * re + im * im); } return most / (sum || 1) / d.length; };
      return { peak, loud: Math.sqrt(sum / d.length), high: high / (sum || 1), tone };
    }
    const says = {}, note = (name, h) => { says[name] = h; ok(h.peak < 0.98, `${name} clips: ${h.peak}`); ok(h.high < 0.12, `${name}: ${f(100 * h.high)}% of its energy is above 2,000 Hz`); return h; };
    const rest = note('at rest', await heard(at('sun'), 5));
    ok(rest.loud > 0.01, `at rest there should be a hum: ${f(rest.loud, 4)}`);
    const flat = at('sun'); const sagged = note('sagging', await heard(flat, 5, () => { flat.ship.state.battery = 0.12; }));
    ok(rest.tone(52) > 0.05 && sagged.tone(52) < rest.tone(52) * 0.2, `a sagging bus should drag the hum down off its 52 Hz: ${f(rest.tone(52), 3)} of the sound, then ${f(sagged.tone(52), 3)}`);
    const charging = at('sun'); charging.ship.controls.charge = true;
    ok(note('charging', await heard(charging, 8)).loud > rest.loud * 1.1, 'charging should be louder than rest');
    const low = at('sirius'); const skim = over('sirius', 1.9), at_ = [...skim.at];
    ok(note('skimming', await heard(skim, 8, () => Object.assign(skim, { at: at_, velocity: [0.7, 0, 0] }))).loud > rest.loud * 1.8, `gas over the hull should be plain to hear: ${f(says.skimming.loud, 3)} against ${f(rest.loud, 3)}`);
    // How she breaks up is different every time: a dozen of them, and not one may be shrill.
    let trip, shrill = 0;
    for (let i = 0; i < 12; i++) { trip = over('barnards-star', 1.4); trip.velocity = [0, -0.3, 0]; shrill = Math.max(shrill, note('destroyed', await heard(trip, 1.5)).high); ok(trip.phase === 'destroyed', `should have been destroyed: ${trip.phase}`); }
    ok(shrill < 0.08, `the shrillest of twelve ends has ${f(100 * shrill)}% above 2,000 Hz, too near the limit to be sure of the next`);
    ok((await heard(trip, 1.5)).loud < 0.002, 'and after that there is silence'); // she wakes at home three seconds after the end, so this listens before that
    // A lamp that bursts a moment before the end does not go on tinkling after it.
    const burst = at('sun'); let lamps = 0; burst.ship.on('broke', ({ what }) => { lamps += what === 'lamp'; });
    const quiet = await heard(burst, 2, (t) => { if (t > 0.45 && t < 0.55) burst.ship.state.hull = 0.4; if (t > 0.65 && burst.phase !== 'destroyed') burst.ship.destroy('hull'); });
    ok(lamps === 1 && burst.phase === 'destroyed' && quiet.high < 0.12, `${lamps} lamp burst, and of what is heard after the end ${f(100 * quiet.high, 1)}% is above 2,000 Hz`);
    low.ship.state.fuel = 1; Object.assign(low.ship.state, { charge: 1 }); low.ship.controls.charge = true; low.ship.step(1 / 120); low.choose('sun');
    low.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...low.view.aim), new THREE.Vector3(0, 1, 0))).toArray();
    ok(low.pullLever() === null, 'should jump');
    note('a jump', await heard(low, 6));
    ok(says['a jump'].loud > rest.loud * 1.8, 'a jump should be loud');
    const after = await heard(low, 3); // just arrived
    const off = await heard(over('sirius', 1.9), 3, () => {}, false);
    ok(off.peak === 0, `switched off, there is still ${off.peak}`);
    return `${Object.entries(says).map(([k, h]) => `${k} ${f(h.loud, 3)} (peak ${f(h.peak)}, ${f(100 * h.high, 1)}% above 2 kHz)`).join('; ')}; after arriving ${f(after.loud, 3)}`;
  });
  stage.leave();
}
