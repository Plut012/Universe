// Proves her weight: that no turn is pushed harder than her jets can push so much ship, that it is paid back without running past, that the jets, the
// gyros, the engine and the side jets are heard when they work and not otherwise, that the seat goes by what truly pushes her, and that none of it is
// there in port, in a jump or in a pause.
import { game } from '../src/game.js';
import { ShipSound } from '../src/ship-sound.js';
import { Sound } from '../src/sound.js';
import { Ship } from '../src/ship/ship.js';
import { Flight, STEP } from '../src/world/flight.js';
import { placeBodies, plus, cross, dot, size, times, turned, unit } from '../src/world/near-star.js';
import { Dice } from '../src/world/random.js';
import { fromSeat, noseInCabin, seatView } from '../src/cabin/seat.js';
import { tuning } from '../src/tuning.js';
import { CAUSES, toggle, weightExhibit } from '../showcase/weight-exhibit.js';
import { turnTo } from './hand.js';
import { dB, heard } from './listen.js';
import { arrive, dropBeside, hover, jumpTo, sunward } from './pilots.js';

const RAD = Math.PI / 180, f = (v, n = 2) => v.toFixed(n), AXES = ['pitch', 'yaw', 'roll'];
const nose = (flight) => turned([0, 0, -1], flight.heading), off = (a, b) => Math.atan2(size(cross(a, b)), dot(a, b)) / RAD;

export async function weightTests({ test, ok, near, stars, stage, run }) {
  /** Out in the open, going round the Sun far off, with `fuel` in the tank for as long as it is flown. */
  const alone = (fuel = 1, seed = 3) => { const flight = sunward(new Flight({ ship: new Ship({ seed }), stars, seed })), step = flight.step.bind(flight); flight.ship.state.fuel = fuel; flight.step = (dt) => { flight.ship.state.fuel = fuel; step(dt); }; return flight; };
  const fly = (flight, seconds, each = () => {}) => { for (let t = 0; t < seconds - 1e-9; t += STEP) { each(t); flight.step(STEP); } };
  /** Everything her jets and her engine say. */
  const listen = (flight) => { const said = []; flight.on('jets', (e) => said.push({ what: e.check ? 'check' : 'start', ...e })); flight.ship.on('engine', (e) => said.push({ what: e.on ? 'lit' : 'out', ...e })); return said; };
  const words = (said) => said.map((s) => s.what).join();
  /** A way `deg` to the right of `from`, and up by `up`. */
  const aside = (from, deg, up = 0) => turned([Math.sin(deg * RAD) * Math.cos(up * RAD), Math.sin(up * RAD), -Math.cos(deg * RAD) * Math.cos(up * RAD)], from);
  /** A hand that keeps the mark as far ahead as it can lead until she is there: call it every step. Returns degrees turned. */
  const towards = (flight, degrees) => { const from = [...flight.heading]; return () => { const [x, , z] = turned(nose(flight), [-from[0], -from[1], -from[2], from[3]]), done = Math.atan2(x, -z) / RAD; flight.ship.controls.mark = aside(from, Math.min(degrees, done + tuning.flight.markLead)); return done; }; };
  /** The most she may be pushed about each axis, full or not, worked out here from what she weighs: degrees a second squared. */
  const most = (fuel) => AXES.map((a) => tuning.ship[`${a}Push`] / (0.8 + 0.4 * fuel));
  /** How loud the voices that run all the time are being asked to be, after `seconds` of a flight. */
  const voices = async (flight, seconds, each = () => {}) => {
    const context = new OfflineAudioContext(1, 24000, 24000), sound = new Sound(), noise = new ShipSound(sound, { ship: flight.ship, flight }), got = [];
    sound.on = true; sound.start(context);
    for (let t = 0; t < seconds; t += 1 / 60) { each(t); flight.step(1 / 60); noise.update(1 / 60); got.push({ t, gyros: noise.gyros.level, pitch: noise.gyros.pitch, side: noise.side.level, engine: noise.engine.level }); }
    noise.dispose(); await context.startRendering(); return got;
  };

  // --- A turn builds, and is paid back ---------------------------------------------------------------------------

  await test('No turn is pushed harder than her jets can push what she weighs, full or empty, by stick or by mark, at a star or away from it; it builds evenly, and she is stopped a little harder than she is started', () => {
    const lines = [];
    for (const fuel of [1, 0.001]) {
      const limit = most(fuel), check = tuning.ship.checkPush, peak = { start: [0, 0, 0], check: [0, 0, 0] };
      const watch = (flight) => { const own = () => flight.turning.map((w, i) => w - flight.tossed[i]); let was = own(); return () => { const now = own(); now.forEach((w, i) => { const a = (w - was[i]) / STEP / RAD, kind = a * was[i] < 0 ? 'check' : 'start'; peak[kind][i] = Math.max(peak[kind][i], Math.abs(a)); }); was = now; }; };
      const flown = (flight, seconds, each = () => {}) => { const look = watch(flight); for (let t = 0; t < seconds; t += STEP) { each(t); flight.step(STEP); look(); } };
      for (const [i, axis] of AXES.entries()) {
        const flight = alone(fuel), c = flight.ship.controls; c[axis] = 1;
        flown(flight, 0.3); near(flight.turning[i] / RAD, 0.3 * limit[i], 0.06 * limit[i] * 0.3, `${axis}, a straight build: degrees a second after 0.3 s`);
        flown(flight, 1.6); c[axis] = 0; flown(flight, 1.6); c[axis] = 1; flown(flight, 1); c[axis] = -1; flown(flight, 2);
      }
      for (const [i, axis] of AXES.entries()) { ok(peak.start[i] < limit[i] * 1.001 && peak.start[i] > limit[i] * 0.98, `${axis}, ${f(fuel, 1)} of a tank: started at ${f(peak.start[i], 1)}°/s², and ${f(limit[i], 1)} is the most`); ok(peak.check[i] < limit[i] * check * 1.001 && peak.check[i] > limit[i] * 1.1, `${axis}: stopped at ${f(peak.check[i], 1)}, and ${f(limit[i] * check, 1)} is the most`); }
      lines.push(`${fuel > 0.5 ? 'full' : 'empty'}: started at ${peak.start.map((v) => f(v, 0)).join(', ')} and stopped at ${peak.check.map((v) => f(v, 0)).join(', ')}°/s² (pitch, yaw, roll)`);
      // A mark put down anywhere, over and over, and once more in the gas of a star, where what the gas does is not hers.
      const wild = alone(fuel), dice = new Dice(4), low = arrive(stars, 'sirius', { seed: 7 }), at = [0, 1.3, 0]; let next = 0;
      const anywhere = (flight) => (t) => { if (t < next) return; next = t + dice.between(0.3, 1.6); flight.ship.controls.mark = aside(flight.heading, dice.between(-150, 150), dice.between(-60, 60)); };
      flown(wild, 40, anywhere(wild)); next = 0; flown(low, 8, (t) => { Object.assign(low, { at: [...at], velocity: [0, 0, 0] }); low.ship.state.fuel = fuel; anywhere(low)(t); }); ok(size(low.tossed) > 0.005, 'and the gas did throw her');
      for (let i = 0; i < 3; i++) ok(peak.start[i] < limit[i] * 1.001 && peak.check[i] < limit[i] * check * 1.001, `by marks, ${AXES[i]}: ${f(peak.start[i], 1)} and ${f(peak.check[i], 1)}°/s²`);
    }
    return lines.join('; ');
  });

  await test('A quarter turn takes longer than it did and never more than 4.6 s, the more the more she weighs; she stops on the mark without running past; and a small correction is as quick as ever', () => {
    const lines = [], took = {};
    for (const [name, fuel] of [['full', 1], ['empty', 0.001]]) {
      const row = took[name] = {};
      for (const degrees of [1, 5, 20, 90, 180]) { const flight = alone(fuel), lead = towards(flight, degrees); let last = 0, past = 0; for (let t = 0; t < 12; t += STEP) { const done = lead(); past = Math.max(past, degrees < 170 ? done - degrees : 0); if (Math.abs(((degrees - done + 540) % 360) - 180) > 0.5) last = t; flight.step(STEP); } row[degrees] = last; ok(past < 0.1, `${degrees}°, ${name}: ran ${f(past)}° past`); }
      lines.push(`${name}: ${Object.entries(row).map(([d, s]) => `${d}° ${f(s)} s`).join(', ')}`);
    }
    ok(took.full[90] > 3.8 && took.full[90] < 4.6 && took.empty[90] < took.full[90] - 0.2, `a quarter turn: ${f(took.full[90])} s full, ${f(took.empty[90])} empty`);
    ok(took.full[1] < 0.3 && took.empty[1] < 0.22, `a degree: ${f(took.full[1])} s and ${f(took.empty[1])}`);
    return lines.join('; ');
  });

  // --- The cabin feels the turn ----------------------------------------------------------------------------------

  await test('Jets: one thump as a real turn starts and one softer as she is stopped, by mark, stick or crossing; none for a small correction, a tremble, a minute left alone or a berth; harder for a harder turn', () => {
    const turn = (degrees, fuel = 1, before = () => {}) => { const flight = alone(fuel); before(flight); const said = listen(flight), lead = towards(flight, degrees); fly(flight, 9, lead); return said; };
    for (const fuel of [1, 0.4, 0.001]) for (const degrees of [8, 20, 45, 90, 150]) { const said = turn(degrees, fuel); ok(words(said) === 'start,check', `${degrees}°, ${fuel} of a tank: ${words(said)}`); ok(said[0].hard > 0.1 && said.every((s) => s.hard <= 1), `how hard: ${said.map((s) => f(s.hard))}`); }
    for (const fuel of [1, 0.001]) for (const degrees of [0.3, 1, 2]) ok(!turn(degrees, fuel).length, `${degrees}° is the gyros’`);
    const [soft, hard] = [6, 90].map((d) => turn(d)[0].hard); ok(hard > 1.5 * soft, `harder for a harder turn: ${f(soft)}, ${f(hard)}`);
    ok(turn(90)[0].twist[1] > 0 && turn(90)[1].twist[1] < 0, 'pushed round to the right, and then back');
    const held = (axis, seconds) => { const flight = alone(), said = listen(flight); fly(flight, 6, (t) => { flight.ship.controls[axis] = t < seconds ? 1 : 0; }); return words(said); };
    for (const axis of AXES) for (const seconds of [0.6, 1, 3]) ok(held(axis, seconds) === 'start,check', `the stick held for ${seconds} s, ${axis}: ${held(axis, seconds)}`);
    ok(words(turn(60, 1, (x) => ok(x.cross(true) === null, 'crossing'))) === 'start,check', 'crossing to a planet it is the same');
    // By a person's hand, which comes in strokes and slackens between them, it is still one turn.
    for (const degrees of [30, 60, 90]) for (const seed of [1, 2, 3]) { const flight = alone(1, seed), said = listen(flight); turnTo(flight, 'follow', degrees, 30, { seed }); ok(words(said) === 'start,check' && said[0].hard > 0.3, `${degrees}° by hand, ${seed}: ${said.map((s) => `${s.what} ${f(s.hard)}`)}`); }
    // The same with nothing left to chance: the mark put on again each time she nears it and has begun to slow, which is later for an empty ship.
    for (const [fuel, near_] of [[1, 12], [0.001, 8]]) { const flight = alone(fuel), said = listen(flight), from = [...flight.heading]; let mark = tuning.flight.markLead, most_ = 0, dip = 1, stopped = 0; flight.on('jets', ({ check }) => { if (check) stopped = off(aside(from, 0), nose(flight)); }); fly(flight, 9, () => { const [x, , z] = turned(nose(flight), [-from[0], -from[1], -from[2], from[3]]), done = Math.atan2(x, -z) / RAD, spin = size(flight.turning); if (mark < 90 && mark - done < near_) mark = Math.min(90, done + tuning.flight.markLead); flight.ship.controls.mark = aside(from, mark); most_ = Math.max(most_, spin); if (mark < 90 && done > 14) dip = Math.min(dip, spin / most_); }); ok(dip < 0.95 && words(said) === 'start,check' && stopped > 70, `in strokes, slackening to ${f(dip)}: ${words(said)}, stopped at ${f(stopped)}° of 90`); }
    // Nothing is asked of her: out in the open, in port, high over a world, and falling to a star through its gas.
    const berth = new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 }), high = alone(); dropBeside(high, 'saturn', 7); high.velocity = [0, 0, 0]; high.ship.controls.throttle = 0; fly(high, 2);
    for (const [where, flight] of [['in the open', alone()], ['in port', berth], ['held high over Saturn', high], ['falling to Sirius', arrive(stars, 'sirius', { seed: 7 })]]) { const said = listen(flight); fly(flight, where === 'falling to Sirius' ? 25 : 60); ok(!said.length, `left alone ${where}: ${words(said)}`); }
    // A hand that shakes by a degree about where she points.
    const shaken = alone(), said = listen(shaken), from = [...shaken.heading]; fly(shaken, 10, (t) => { shaken.ship.controls.mark = aside(from, 0.6 * Math.sin(t * 23), 0.6 * Math.sin(t * 19)); }); ok(!said.length, `a tremble: ${words(said)}`);
    return `90° is ${f(hard, 2)} hard, 6° ${f(soft, 2)}`;
  });

  await test('The gyros whine higher and louder the faster she turns, and not at all at rest; the needles on the ball tell which way and how fast; the head leans against the change, settles, and the ring stays on the star', async () => {
    const flight = alone(), heard_ = await voices(flight, 6, (t) => { flight.ship.controls.yaw = t < 1 ? 0 : t < 2.2 ? 0.3 : t < 4 ? 1 : 0; }), at = (t) => heard_[Math.round(t * 60)];
    ok(at(0.9).gyros === 0 && at(5.9).gyros === 0 && at(2).gyros > 0.002 && at(3.8).gyros > 1.4 * at(2).gyros && at(3.8).pitch > at(2).pitch + 80, `at rest ${at(0.9).gyros}, slow ${f(at(2).gyros, 4)} at ${f(at(2).pitch, 0)} Hz, fast ${f(at(3.8).gyros, 4)} at ${f(at(3.8).pitch, 0)} Hz, at rest again ${at(5.9).gyros}`);
    const c = seat(), fl = c.flight, k = fl.ship.controls; sunward(fl); run(1);
    const still = c.weight.read(); ok([still.back, still.aside, still.up, ...still.lean].every((v) => Math.abs(v) < 1e-3) && c.state().rates.every((v) => Math.abs(v) < 0.01), `at rest the head is still and the needles stand in the middle: ${JSON.stringify(still)}`);
    const seen = [];
    for (const [axis, i, way] of [['pitch', 0, 1], ['yaw', 1, 1], ['yaw', 1, -1], ['roll', 2, 1]]) {
      k[axis] = way; run(0.45); const early = c.weight.read(), needle = c.state().rates; run(1.2); const full = c.state().rates, steady = c.weight.read(), plumes = early.plumes.map((v) => v > 0.2); k[axis] = 0; run(0.35); const checked = c.weight.read(); run(3);
      const lean = [1, 0, 2][i], sign = axis === 'roll' ? 1 : -1;
      ok(early.lean[lean] * way * sign > (axis === 'roll' ? 0.002 : 0.04) && checked.lean[lean] * way * sign < -(axis === 'roll' ? 0.002 : 0.04) && Math.abs(steady.lean[lean]) < 0.35 * Math.abs(early.lean[lean]) + 1e-3, `${axis} ${way}: leans ${f(early.lean[lean], 3)}, settles ${f(steady.lean[lean], 3)}, and ${f(checked.lean[lean], 3)} as she is stopped`);
      ok(Math.max(...early.lean.slice(0, 2).map(Math.abs), ...checked.lean.slice(0, 2).map(Math.abs)) < 0.2, 'and never by much');
      ok(needle[i] * way > 0.1 && full[i] * way > 0.85 && full.every((v, j) => j === i || Math.abs(v) < 0.05) && Math.abs(c.state().rates[i]) < 0.03, `${axis} ${way}: the needle ${f(needle[i])}, then ${f(full[i])}, then ${f(c.state().rates[i])}`);
      if (axis === 'yaw') ok(plumes[0] === way > 0 && plumes[1] === way < 0, `the jet that is seen is the one that pushes: ${plumes}`);
      seen.push(`${axis} ${f(early.lean[lean], 3)}`);
    }
    // However the head is moved, the ring on the glass lies where the nose truly points, for the eye that looks through it.
    let worst = 0; for (let t = 0; t < 4; t += 1 / 60) { k.yaw = t < 1.5 ? 1 : 0; k.pitch = t < 0.8 ? -1 : 0; run(1 / 60); const view = seatView(fl.view), ring = c.sight.read().ringAt; worst = Math.max(worst, off(unit(ring), noseInCabin()), off(unit(ring), fromSeat(nose(fl), view))); } ok(worst < 0.05 + tuning.cabin.bankDegrees * 0.2, `the ring stays with the nose: ${f(worst, 3)}°`);
    // Paused in the middle of a lean, everything stays where it is; and goes on from there.
    k.pitch = 0; k.yaw = 1; run(0.3); const held = JSON.stringify([c.weight.read(), fl.save()]); stage.pause(true); run(2); ok(JSON.stringify([c.weight.read(), fl.save()]) === held, 'paused, nothing moves'); stage.pause(false); k.yaw = 0; run(3);
    const calm = stage.calm; try { stage.calm = { matches: true }; k.yaw = 1; k.throttle = 1; run(0.6); const { at: head } = c.weight; ok(Math.abs(head.aside) < 1e-9 && head.tilt === 0 && Math.abs(head.back) < 0.12, `asked for less motion, the head does not lean: ${JSON.stringify(head)}`); } finally { stage.calm = calm; }
    return `leaning at first: ${seen.join(', ')}`;
  });

  // --- The seat and the engine -------------------------------------------------------------------------------------

  /** The real game, with nobody's hand on it. */
  function seat(options = {}) { stage.held = false; stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false }, ...options })); c.pilot.update = () => {}; run(0.2); return c; }

  await test('The seat goes by what pushes her and not by the lever: pressed back as she gathers speed, let go as she reaches it with the throttle still open, thrown forward by the brakes, pulled aside by a turn under power', () => {
    const c = seat(), { flight, ship } = c, k = ship.controls; sunward(flight); Object.assign(flight, { at: times(unit(flight.at), 200), velocity: [0, 0, 0] }); run(0.5);
    k.throttle = 1; run(1.2); const pressed = c.weight.at.back; ok(pressed > 0.2, `after a second of all she has: ${f(pressed)}`);
    for (let t = 0; t < 45; t++) { ship.state.fuel = 1; run(1); } const steady = c.weight.at; ok(k.throttle === 1 && size(flight.velocity) > 0.95 && Math.abs(steady.back) < 0.02 && Math.abs(steady.aside) < 0.02, `at ${f(size(flight.velocity))} radii a second, throttle open, the seat has let go: ${f(steady.back, 3)}`);
    const cruise = steady.back, from = nose(flight); let least = 0; k.yaw = 1; for (let i = 0; i < 180; i++) { run(1 / 60); least = Math.min(least, c.weight.read().aside); } k.yaw = 0;
    ok(off(from, nose(flight)) > 40 && least < -0.08, `turning right under power she is pulled round to the right, and leaves you to the left: ${f(least)}`);
    run(12); k.throttle = 0; run(1.5); ok(Math.abs(c.weight.at.back) < 0.02, 'shut, she coasts and nothing presses'); k.brake = 1; run(0.8); const thrown = c.weight.at.back; ok(thrown < -0.15, `the brakes: ${f(thrown)}`); k.brake = 0; run(4); ok(Math.abs(c.weight.at.back) < 0.02, 'and let go');
    // The same between planets: only while the speed changes.
    ok(flight.cross(true) === null, 'crossing'); k.throttle = 0.7; let shoved = 0; for (let i = 0; i < 90; i++) { run(1 / 60); shoved = Math.max(shoved, c.weight.at.back); } run(12); ok(shoved > 0.15 && Math.abs(c.weight.at.back) < 0.03, `crossing: ${f(shoved)}, and then ${f(c.weight.at.back, 3)} at a steady speed`);
    return `pressed ${f(pressed)}, at a steady speed ${f(cruise, 3)}, aside ${f(least)}, braking ${f(thrown)}`;
  });

  await test('The engine lights with a thud and takes a moment to come up, follows the throttle closely while it burns, and dies with a softer thud; it is not lit in a jump, and an old game with the throttle open wakes with it burning', () => {
    const flight = alone(), { ship } = flight, said = listen(flight), c = ship.controls;
    c.throttle = 1; fly(flight, 0.1); const soon = ship.burn; fly(flight, 1.6); ok(soon < 0.3 && ship.burn > 0.95, `a tenth of a second after: ${f(soon)}, and later ${f(ship.burn)}`);
    c.throttle = 0.5; fly(flight, 0.4); near(ship.burn, 0.5, 0.03, 'eased back'); c.throttle = 0; fly(flight, 1); ok(ship.burn === 0 && words(said) === 'lit,out' && said[1].hard > 0.4, `${words(said)}, ${f(said[1].hard)}`);
    const away = arrive(stars, 'sun', { seed: 5 }), heard_ = listen(away); let during = 0, push = 0; const step = away.step.bind(away); away.step = (dt) => { const before = heard_.length, was = away.phase; step(dt); if (was !== 'cruise' && away.phase !== 'cruise') { during += heard_.length - before; away.ship.controls.throttle = 1; push = Math.max(push, away.ship.burn, size(away.twist), away.bending); } }; jumpTo(away, 'sirius');
    ok(away.system.id === 'sirius' && during === 0 && push === 0, `in the jump: ${during} thuds and thumps, and ${push} of any push`);
    const saved = ship.save(); Object.assign(saved.controls, { throttle: 0.7 }); for (const key of ['burn', 'warm', 'lit']) delete saved.state[key]; near(Ship.load(saved).burn, 0.7, 1e-9, 'an old game goes on under power');
    // And a game put away in the middle of a turn goes on as if it had not been.
    const a = alone(), lead = towards(a, 90); a.ship.controls.throttle = 0.6; fly(a, 1.1, lead); const kept = JSON.parse(JSON.stringify({ ship: a.ship.save(), flight: a.save() })), b = Flight.load(kept.flight, { ship: Ship.load(kept.ship), stars }), [x, y] = [listen(a), listen(b)]; b.ship.state.fuel = 1; { const go = b.step.bind(b); b.step = (dt) => { b.ship.state.fuel = 1; go(dt); }; } fly(a, 5); fly(b, 5);
    ok(off(nose(a), nose(b)) < 1e-6 && words(x) === words(y) && words(x) === 'check', `put away in a turn: ${words(x)} and ${words(y)}, ${off(nose(a), nose(b))}° apart`);
  });

  // --- Coming round is work ----------------------------------------------------------------------------------------

  await test('While her course is brought round after her nose the side jets are heard and the push is felt, and not when it lies along it, with the engine shut, on the fall to a star, or in a berth', async () => {
    const under = (throttle, degrees, place = (x) => x) => { const flight = place(alone()); flight.velocity = times(nose(flight), 1.2); const [x, y, z, w] = flight.heading, a = (-degrees * RAD) / 2; flight.heading = [x * Math.cos(a) - z * Math.sin(a), y * Math.cos(a) + w * Math.sin(a), z * Math.cos(a) + x * Math.sin(a), w * Math.cos(a) - y * Math.sin(a)]; Object.assign(flight.ship.controls, { throttle }); Object.assign(flight.ship.state, { burn: throttle, warm: 1, lit: throttle > 0 }); return flight; };
    const far = (flight) => Object.assign(flight, { at: times(unit(flight.at), 60) }), round = under(0.8, 60, far), got = await voices(round, 8, () => {});
    ok(round.felt[0] !== 0 && got[5].side > 0.02 && got.at(-1).side < 0.1 * got[5].side, `the side jets: ${f(got[5].side, 3)} at first, ${f(got.at(-1).side, 4)} once her course is round`);
    const one = under(0.8, 60, far); one.step(STEP); const heading = [...one.velocity]; one.step(STEP); const push = times(plus(one.velocity, heading, -1), 1 / STEP), right = turned([1, 0, 0], one.heading);
    near(one.felt[0], dot(push, right), 0.02, 'what is felt is all that changes her course'); ok(one.felt[0] > 0.2 && one.bending > 0.2, `pushed to the right: ${f(one.felt[0])}, ${f(one.bending)}`);
    for (const [what, flight] of [['along her nose', under(0.8, 0, far)], ['with the engine shut', under(0, 60, far)], ['on the fall to a star', under(0.8, 60, (x) => Object.assign(x, { at: times(unit(x.at), 9) }))], ['in a berth', new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 })]]) { flight.step(STEP); flight.step(STEP); ok(flight.bending < 0.01, `${what}: ${f(flight.bending, 3)}`); }
    const berth = await voices(new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 }), 2); ok(berth.every((v) => v.side === 0 && v.gyros === 0 && v.engine === 0), 'and in port nothing of the three is heard');
  });

  // --- All of it ---------------------------------------------------------------------------------------------------

  await test('Sound of her weight: plain to hear out in the open, never clipped or shrill, and all of it at once still under a star’s roar and the wind of a deep air', async () => {
    const far = () => { const flight = alone(); flight.at = times(unit(flight.at), 60); flight.ship.controls.cooling = false; return flight; }, held = (id, depth) => { const flight = arrive(stars, id, { seed: 7 }); flight.bodies = placeBodies(flight.system, flight.dice).slice(0, 1); flight.ship.state.fuel = 0.3; flight.step = hover(flight, { depth, mend: true }); flight.step(1 / 60); return flight; };
    const world = (id, depth) => { const flight = new Flight({ ship: new Ship({ seed: 7 }), stars, seed: 7 }); dropBeside(flight, id); flight.ship.state.fuel = 0.3; flight.step = hover(flight, { depth, mend: true }); flight.step(1 / 60); return flight; };
    const rest = await heard(far(), 5), turning = async (throttle) => { const flight = far(); let lead = null; return heard(flight, 6.5, { each: (t) => { if (t > 1.2) { lead ??= towards(flight, 90); lead(); flight.ship.controls.throttle = throttle; } } }); };
    const turn = await turning(0), all = await turning(1), engine = await (async () => { const flight = far(); return heard(flight, 5, { each: (t) => { if (t > 1.2) flight.ship.controls.throttle = 1; } }); })();
    const roar = { 'Sirius at 0.55': await heard(held('sirius', 0.55), 4), 'Barnard’s Star at 0.55': await heard(held('barnards-star', 0.55), 4), 'Jupiter at 0.8': await heard(world('jupiter', 0.8), 4) };
    const line = [['at rest', rest], ['a hard turn', turn], ['the engine lit and opened', engine], ['both, and her course coming round', all], ...Object.entries(roar)].map(([n, h]) => `${n} ${f(dB(h.loud), 1)} (loudest moment ${f(dB(h.most), 1)}, peak ${f(h.peak)}, ${f(100 * h.high, 1)}% over 2 kHz)`).join('; ');
    for (const h of [turn, engine, all]) ok(h.peak < 0.6 && h.high < 0.12, line);
    ok(turn.most > 1.6 * rest.most, `the thump should be plain: ${line}`); ok(engine.loud > rest.loud * 1.2, line);
    for (const [n, h] of Object.entries(roar)) ok(all.loud < 0.7 * h.loud && Math.max(turn.most, engine.most, all.most) < h.most && turn.loud < 0.5 * h.loud, `${n} should drown it: ${line}`);
    return `${line} dB`;
  });

  await test('The exhibit of her weight: each of the four can be taken away and put back, the same turn and the same run can be flown with and without, and leaving puts every number back', () => {
    const before = JSON.stringify(tuning), told = {};
    for (const id of [null, ...Object.keys(CAUSES)]) {
      const c = stage.enter((s) => weightExhibit(s, { bare: true })), said = listen(c.flight); if (id) ok(toggle(id) === false, `${id} is off`);
      c.play('turn'); const from = nose(c.flight), got = { ninety: null, lean: 0, side: 0 }; for (let t = 0; c.playing() && t < 20; t += 1 / 60) { run(1 / 60); if (got.ninety === null && off(from, nose(c.flight)) > 89) got.ninety = t; got.lean = Math.max(got.lean, Math.abs(c.weight.read().lean[0])); got.side = Math.max(got.side, c.flight.bending); }
      got.thumps = words(said); c.play('run'); got.back = 0; for (let t = 0; c.playing() && t < 40; t += 1 / 60) { run(1 / 60); got.back = Math.max(got.back, c.weight.at.back); } ok(!c.playing() && size(c.flight.velocity) < 0.1, 'the run ends at rest'); told[id ?? 'all'] = got; if (id) { ok(toggle(id) === true, 'and on'); ok(JSON.stringify(tuning) === before, `${id}: put back`); toggle(id); }
    }
    stage.leave(); ok(JSON.stringify(tuning) === before, 'leaving puts every number back');
    const { all, felt, builds, seat: seat_, side } = told; ok(all.thumps === 'start,check' && all.lean > 0.05 && all.side > 0.3 && all.back > 0.2, JSON.stringify(all));
    ok(felt.lean === 0 && Math.abs(felt.ninety - all.ninety) < 0.02, `no lean, the same turn: ${JSON.stringify(felt)}`); ok(builds.ninety < all.ninety - 0.3, `the lighter ship is there sooner: ${f(builds.ninety)} s and ${f(all.ninety)}`); ok(seat_.back === 0 && Math.abs(seat_.ninety - all.ninety) < 0.05, JSON.stringify(seat_)); ok(side.side === 0 && Math.abs(side.ninety - all.ninety) < 0.02, JSON.stringify(side));
    return `the nose is round in ${f(all.ninety)} s, and in ${f(builds.ninety)} as she was before`;
  });
}
