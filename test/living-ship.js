// Proves the ship and flight simulation: that every dive is a judgement, and that nothing in it cheats.
import * as THREE from 'three';
import { direction, facing } from '../src/sky/coords.js';
import { Ship } from '../src/ship/ship.js';
import { Flight, RING } from '../src/world/flight.js';
import { arriveAt, bands, conditions, paceAt, dot, plus, size, times, unit } from '../src/world/near-star.js';
import { factsFor, PUBLISHED } from '../src/world/star-facts.js';
import { gatherSystems } from '../src/world/systems.js';
import { arrive, sunward, dive, GOOD, GREEDY, jumpTo, NOVICE, pass, RECKLESS, TIMID } from './pilots.js';
import { tuning } from '../src/tuning.js';

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const f = (v, n = 2) => v.toFixed(n);
/** Every star a first ship can reach, and the Sun. */
export const REACHED = ['alpha-centauri', 'barnards-star', 'wolf-359', 'lalande-21185', 'uv-ceti', 'sirius', 'sun'];
/** Lets a ship at home fall at the Sun as at any other star, with room in the tank. */
export function falling(flight) {
  const { arriveDistance, arriveSpeed } = tuning.flight, up = unit(flight.at);
  Object.assign(flight, { at: plus(times(up, arriveDistance), unit([up[1], -up[0], 0]), 0.5), velocity: times(up, -arriveSpeed) });
  flight.ship.state.fuel = 0.3; flight.ship.step(1 / 120);
  return flight;
}

export async function livingShip({ test, ok, near, stars }) {
  const fresh = (seed = 3) => new Flight({ ship: new Ship({ seed }), stars, seed });
  /** Brings the ship to a star, then sets the state it arrived in. */
  const arrivedAt = (id, seed = 7) => (id === 'sun' ? falling(arrive(stars, id, { seed })) : arrive(stars, id, { seed }));
  /** Leaves her going round, far enough out that nothing happens to her. */
  const aloft = (flight) => { flight.at = [0, 20, 0]; flight.velocity = [Math.sqrt(size(conditions(flight.bodies, flight.at).pull) * 20), 0, 0]; return flight; };
  const arrived = (id, state = {}, seed = 3) => { const flight = arrive(stars, id, { seed }); Object.assign(flight.ship.state, state); return flight; };

  await test('Six systems within 9 light-years of the Sun, companions counted with their star', () => {
    const systems = [...gatherSystems(stars).values()].filter((s) => s.id !== 'sun');
    const within = (ly) => systems.filter((s) => s.ly <= ly).length;
    near(within(5), 1, 0, 'within 5'); near(within(7), 2, 0, 'within 7'); near(within(9), 6, 0, 'within 9');
    const names = (name) => systems.find((s) => s.name === name).companions.map((c) => c.name).sort().join();
    ok(names('Alpha Centauri') === 'Alpha Centauri B,Proxima Centauri', `with Alpha Centauri: ${names('Alpha Centauri')}`);
    ok(names('Sirius') === 'Sirius B' && names('UV Ceti') === 'BL Ceti' && names("Barnard's Star") === '', 'companions of Sirius, UV Ceti and Barnard’s Star');
    // From the Sun a full first ship sees exactly those six, and the way home decides the lamp.
    const reach = fresh().reach(), lamps = reach.map((r) => `${r.name} ${r.there}`).join(', ');
    ok(reach.length === 6 && reach[0].there === 'return' && reach.find((r) => r.id === 'sirius').there === 'skim', lamps);
    return `within 5, 7, 9, 12, 16, 20 light-years: ${[5, 7, 9, 12, 16, 20].map(within).join(', ')}. ${lamps}`;
  });

  await test('Every star within 20 light-years is there, however faint, under its catalogue name', () => {
    const near20 = [...stars.named.values()].filter((s) => s.ly && s.ly < 20);
    near(near20.length, 105, 0, 'stars'); // counted from the sources separately: 108 before task 12, less 11 that are farther off or were never near, and 8 that were missing
    for (const [name, mag] of [['Gl 752B', 17.52], ['UV Ceti', 12.7], ['Gl 234B', 14.6]]) near(stars.get(name).mag, mag, 1e-9, `${name}, magnitude`);
  });

  await test('Published temperatures, sizes and brightnesses agree with one another', () => {
    // A star shines by its area and the fourth power of its temperature. The three were measured in different ways.
    for (const [name, s] of Object.entries(PUBLISHED)) {
      near(s.luminosity / (s.radius ** 2 * (s.temperature / 5772) ** 4), 1, 0.08, `${name}, light against size and heat`);
      ok(s.source, `${name} needs a source`);
      ok(!factsFor(name === 'Sun' ? 'Sun' : stars.get(name)).estimated, `${name} should not say it is estimated`);
    }
    // The estimate used for every other star, tried on the ones we have measurements for.
    let worst = 0, whose = '';
    for (const [name, real] of Object.entries(PUBLISHED)) {
      if (name === 'Sun' || name === 'Sirius B') continue; // hotter than the table of ordinary stars goes
      const guess = factsFor({ ...stars.get(name), name: 'someone else' });
      ok(guess.estimated, 'a guess should say so');
      const off = Math.max(Math.abs(Math.log(guess.temperature / real.temperature)), Math.abs(Math.log(guess.radius / real.radius)) / 2);
      if (off > worst) { worst = off; whose = `${name}: ${guess.temperature} K for ${real.temperature}, radius ${f(guess.radius, 3)} for ${real.radius}`; }
    }
    ok(worst < 0.2, `estimates should be within about 20% in temperature and 40% in size. ${whose}`);
    for (const [name, flares] of [['Proxima Centauri', true], ['Wolf 359', true], ['UV Ceti', true], ["Barnard's Star", false], ['Sirius', false]]) ok(factsFor(stars.get(name)).flares === flares, `${name} and flares`);
    return `worst estimate, ${whose}`;
  });

  await test('Timid gets little; good fills the tank and leaves hurt but whole; greedy is destroyed, at every star that can kill', () => {
    const lines = [], say = (name, who, d) => `${name.padEnd(16)}${who.padEnd(9)}gas after ${f(d.firstGas ?? 0, 0)} s, ${f(d.inGas, 0).padStart(2)} s in it, deepest ${f(d.deepest)}, closest ${f(d.closest)} radii, fuel ${f(d.from)} to ${f(d.fuelMost)}, hull ${f(d.hull)}, core ${f(d.peak)} at most${d.destroyed ? `, DESTROYED by ${d.destroyed} at ${f(d.seconds, 0)} s, ${f(d.beyond, 1)} s below the line` : ''}`;
    let hurt = 0;
    for (const id of REACHED) {
      const [timid, good, greedy] = [TIMID, GOOD, GREEDY].map((pilot) => dive(arrivedAt(id), pilot)), again = [8, 9, 10, 11].map((seed) => dive(arrivedAt(id, seed), GOOD)), name = gatherSystems(stars).get(id).name;
      for (const [who, d] of [['timid', timid], ['good', good], ['greedy', greedy]]) lines.push(say(name, who, d));
      ok(!timid.destroyed && timid.hull > 0.95 && timid.fuelMost - timid.from < 0.3, lines.at(-3));
      // A flare can catch the best of them, so the good pilot goes down five times: always back, and full at least four times of the five.
      const all = [good, ...again]; ok(all.every((d) => !d.destroyed) && good.hull > 0.25 && good.deepest < 1 && all.filter((d) => d.fuelMost > 0.95).length >= 4, `${lines.at(-2)}; and again: ${again.map((d) => `fuel ${f(d.fuelMost)}, hull ${f(d.hull)}, deepest ${f(d.deepest)}${d.destroyed ? ', DESTROYED' : ''}`).join('; ')}`);
      ok(good.fuelMost - good.from > 2 * (timid.fuelMost - timid.from), `good at ${name} should bring much more than timid`);
      ok(greedy.destroyed && greedy.to === 0, lines.at(-1));
      for (const d of [timid, good, greedy]) ok(d.firstGas > 5 && d.firstGas < 50, `the fall at ${name} took ${f(d.firstGas, 0)} s`);
      hurt += all.reduce((sum, d) => sum + d.hull, 0) / all.length < 0.99; // as a rule, over the five
    }
    ok(hurt >= 3, `only ${hurt} of the good pilots had a scratch on them`);
    return lines.join('\n      ');
  });

  await test('Reckless is only that: a cut below the line that kills sometimes comes back, and brings nothing that the full line would not have', () => {
    let lived = 0, lost = 0, below = 0, best = 0;
    for (const id of REACHED) for (let seed = 1; seed <= 4; seed++) {
      const d = dive(arrivedAt(id, seed), RECKLESS);
      if (d.beyond > 0) { below++; if (d.destroyed) lost++; else { lived++; best = Math.max(best, (d.fuelMost - d.from) / d.inGas); } }
    }
    ok(below > 10 && lived >= 4 && lost >= 2, `${below} went below the line; ${lived} came back and ${lost} did not`);
    const { scoopPerSecond, flareSurge } = tuning.ship; ok(best <= scoopPerSecond * (1 + flareSurge) * 1.01, `it took ${f(100 * best, 0)}% of a tank a second`);
    return `${below} went below the line: ${lived} came back, ${lost} did not. At best ${f(100 * best, 0)}% of a tank a second`;
  });

  await test('The depth that kills is there: from it, a ship with nobody flying is destroyed within a few seconds, at every star', () => {
    const lines = [];
    for (const id of REACHED) {
      const flight = arrivedAt(id), { top, kill } = bands(flight.system.facts), { ship } = flight;
      let why = '';
      ship.on('destroyed', (e) => (why = e.why));
      // Put there going round just fast enough not to fall: her own momentum is all that could save her.
      Object.assign(flight, { at: [0, 1 + kill, 0], velocity: [Math.sqrt(size(conditions(flight.bodies.slice(0, 1), [0, 1 + kill, 0]).pull) * (1 + kill)), 0, 0], turning: [0, 0, 0] });
      const seconds = pass(flight, () => flight.phase !== 'cruise', () => {}, 30);
      ok(flight.phase === 'destroyed' && seconds < 6, `${id}: ${flight.phase} after ${f(seconds, 1)} s`);
      // Held at exactly that depth, so that only the depth is at work.
      const held = arrivedAt(id), stay = pass(held, () => held.phase !== 'cruise', () => Object.assign(held, { at: [0, 1 + kill, 0], velocity: [0.5, 0, 0], turning: [0, 0, 0] }), 30);
      ok(stay > 1 && stay < 5, `${id}: held at the line she lasts ${f(stay, 1)} s`);
      // Nothing is behind the last of it but the star, and that is the end at once, however whole she is.
      const dash = arrivedAt(id), ends = []; dash.ship.on('destroyed', (e) => ends.push(e.why));
      Object.assign(dash, { at: [0, 1.04, 0], velocity: [0, -1.4, 0] }); dash.step(0.05);
      ok(ends.join() === 'surface', `${id}: flown into, it did ${ends.join() || 'nothing'}`);
      // And from where a jump lets go, never touching anything, she falls all the way.
      const idle = arrivedAt(id), fall = pass(idle, () => idle.phase !== 'cruise', () => {}, 90);
      ok(idle.phase === 'destroyed' && fall > 7 && fall < 60, `${id}: left alone, ${idle.phase} after ${f(fall, 0)} s`);
      lines.push(`${id}: gas from ${f(top)} radii up, kills at ${f(kill)}. ${f(seconds, 1)} s with nobody flying (${why}), ${f(stay, 1)} s held at the line, ${f(fall, 0)} s from the jump if never touched`);
    }
    return lines.join('\n      ');
  });

  await test('A careful novice who leaves when a lamp comes on is never destroyed, and goes home better off', () => {
    const brought = [];
    for (const id of ['alpha-centauri', 'barnards-star', 'wolf-359', 'lalande-21185', 'uv-ceti', 'sirius']) for (let seed = 1; seed <= 6; seed++) {
      const d = dive(arrive(stars, id, { seed }), NOVICE);
      ok(!d.destroyed, `${id}, seed ${seed}: destroyed by ${d.destroyed}`);
      ok(d.to > d.from, `${id}, seed ${seed}: fuel ${f(d.from)} to ${f(d.to)}`);
      brought.push(d.to - d.from);
    }
    // A flare can send them home early, so not every dive pays; between them they do.
    ok(mean(brought) > 0.4, `they brought ${f(mean(brought))} of a tank on average`);
    return `${brought.length} dives, ${f(mean(brought))} of a tank each on average, ${f(Math.min(...brought))} at least`;
  });

  await test('The core goes on rising after pulling away', () => {
    const d = dive(arrive(stars, 'sirius'), GOOD);
    ok(d.peak > d.coreLeaving + 0.1 && d.peakAfter > 3, `left at ${f(d.coreLeaving)}, peaked at ${f(d.peak)} after ${d.peakAfter} s`);
    const late = dive(arrive(stars, 'sirius'), { ...GOOD, depth: 0.7, leave: (r) => r.core > 0.9 });
    ok(late.destroyed === 'heat' && late.seconds < 60, `leaving at 0.9, before the limit, should already be too late: ${late.destroyed}`);
    return `left at ${f(d.coreLeaving)}, peaked at ${f(d.peak)} ${f(d.peakAfter, 0)} s later`;
  });

  await test('Closer gives more fuel down to the full line, nothing more below it, and always costs more; the full line is just above the one that kills', () => {
    for (const id of REACHED) {
      const { bodies, system } = arrivedAt(id), { top, kill } = bands(system.facts), took = [];
      for (let d = 0.1; d <= 1.2; d += 0.1) {
        const ship = new Ship(), here = conditions([bodies[0]], [0, 1 + top - (top - kill) * d, 0]);
        near(here.depth, d, 1e-9, `${id}, depth`);
        ship.state.fuel = 0.1; ship.controls.stabiliser = true;
        for (let i = 0; i < 30; i++) ship.step(1 / 60, { light: here.light, gas: here.gas, depth: here.depth, gravity: here.gravity / (tuning.flight.thrust * paceAt(system.facts) ** 2), speed: 0.6 });
        took.push({ fuel: ship.state.fuel - 0.1, skin: ship.state.skin, stress: ship.state.stress, flow: ship.readings.fuelFlow });
      }
      for (let i = 1; i < took.length; i++) ok((i < 9 ? took[i].fuel > took[i - 1].fuel * 1.15 : Math.abs(took[i].fuel - took[i - 1].fuel) < 1e-9) && took[i].skin > took[i - 1].skin && took[i].stress > took[i - 1].stress, `${id}: a step lower, ${JSON.stringify([took[i - 1], took[i]])}`);
      ok(took[8].flow > 5 * took[2].flow, `${id}: rich gas should be a rush and thin gas a trickle: ${f(took[2].flow, 3)} and ${f(took[8].flow, 3)}`);
    }
  });

  await test('Stars differ: heat ends it at Sirius and the hull at Barnard’s Star, and arriving hot leaves less time', () => {
    /** Seconds she lasts at a depth, and what ends her. */
    const lasts = (id, depth, state = {}) => {
      const flight = arrived(id, state), { top, kill } = bands(flight.system.facts), { ship } = flight;
      ship.controls.cooling = true;
      let why = '';
      ship.on('destroyed', (e) => (why = e.why));
      return { seconds: pass(flight, () => flight.phase !== 'cruise', () => Object.assign(flight, { at: [0, 1 + top - (top - kill) * depth, 0], velocity: [0.6, 0, 0], turning: [0, 0, 0] }), 120), why };
    };
    const sirius = lasts('sirius', 0.75), hot = lasts('sirius', 0.75, { core: 0.5, frame: 0.6 }), barnard = lasts('barnards-star', 0.7), deep = lasts('barnards-star', 0.9);
    ok(sirius.why === 'heat' && sirius.seconds < 60, `Sirius at 0.75: ${f(sirius.seconds, 0)} s, ${sirius.why}`);
    ok(barnard.seconds > sirius.seconds * 1.4 && deep.why === 'hull', `Barnard's Star at 0.7: ${f(barnard.seconds, 0)} s; at 0.9: ${f(deep.seconds, 0)} s, ${deep.why}`);
    ok(hot.seconds < sirius.seconds * 0.9, `Sirius, arriving hot: ${f(hot.seconds, 0)} s against ${f(sirius.seconds, 0)} s`);
    const band = (id) => bands(arrived(id).system.facts);
    ok(band('sirius').top > 1.4 * band('barnards-star').top, 'a hot star’s gas should reach much farther up');
    return `held at three quarters and 0.7 of the way to the line: Sirius ${f(sirius.seconds, 0)} s (${sirius.why}), ${f(hot.seconds, 0)} s arriving hot; Barnard's Star ${f(barnard.seconds, 0)} s (${barnard.why || 'still whole'}); at 0.9 there, ${f(deep.seconds, 0)} s (${deep.why})`;
  });

  await test('One bus: when it sags, cooling, stabiliser and drive charge all weaken', () => {
    const after = (battery) => {
      const ship = new Ship();
      Object.assign(ship.state, { battery, core: 0.6, frame: 0.6, skin: 0.6 });
      let sagged = 0;
      ship.on('sag', () => sagged++);
      Object.assign(ship.controls, { cooling: true, stabiliser: true, charge: true });
      for (let i = 0; i < 180; i++) ship.step(1 / 60);
      return { bus: ship.readings.bus, core: ship.readings.core, charge: ship.readings.charge, steady: ship.steadiness, sagged };
    };
    const full = after(1), flat = after(0.2);
    ok(flat.bus < full.bus - 0.2 && flat.sagged === 1 && !full.sagged, `bus ${f(full.bus)} and ${f(flat.bus)}`);
    ok(flat.core > full.core + 0.01, `cooling: core ${f(full.core, 3)} and ${f(flat.core, 3)}`);
    ok(flat.charge < full.charge * 0.7 && flat.steady < full.steady * 0.7, 'charge and stabiliser');
    const loads = [{}, { cooling: true }, { cooling: true, stabiliser: true }, { cooling: true, stabiliser: true, charge: true }].map((c) => { const s = new Ship(); Object.assign(s.controls, c); for (let i = 0; i < 60; i++) s.step(1 / 60); return s.readings; });
    for (let i = 1; i < 4; i++) ok(loads[i].bus < loads[i - 1].bus && loads[i].load > loads[i - 1].load, 'each switch should load the bus');
  });

  await test('A full ship is harder to get away', () => {
    const climb = (fuel) => {
      const flight = arrived('barnards-star', { fuel });
      flight.at = [0, 2.3, 0]; flight.velocity = [0, 0, 0];
      flight.heading = facing(new THREE.Vector3(0, 1, 0.001)).toArray();
      flight.ship.controls.throttle = 1;
      return pass(flight, () => flight.view.star.distance > 4);
    };
    const light = climb(0.2), full = climb(1);
    ok(full > light * 1.1, `${f(light, 1)} s light, ${f(full, 1)} s full`);
    return `Barnard's Star, from 2.3 to 4 radii: ${f(light, 1)} s nearly empty, ${f(full, 1)} s full`;
  });

  await test('Every flare is warned of a few seconds before, and ignoring it costs', () => {
    const flight = aloft(arrived('uv-ceti')), log = [];
    let t = 0;
    for (const e of ['flareWarning', 'flare', 'clear']) flight.on(e, () => log.push([e, t, flight.view.flare]));
    pass(flight, (now) => (t = now) > 180);
    ok(log.length >= 9, `only ${log.length} events in three minutes`);
    for (let i = 0; i + 2 < log.length; i += 3) {
      ok(log[i][0] === 'flareWarning' && log[i + 1][0] === 'flare' && log[i + 2][0] === 'clear', log.map((l) => l[0]).join());
      const warning = log[i + 1][1] - log[i][1];
      ok(warning > 3 && warning < 8, `${f(warning)} s of warning`);
    }
    const calm = aloft(arrived('barnards-star'));
    calm.on('flareWarning', () => ok(false, 'Barnard’s Star is not one of the flare stars'));
    pass(calm, (now) => now > 60);
    // The same flare, met down where a good pilot skims, and from as high as five seconds of warning will take her.
    const cost = (depth) => {
      const met = arrived('uv-ceti'), { top, kill } = bands(met.system.facts);
      const hold = () => Object.assign(met, { at: [0, 1 + top - (top - kill) * depth, 0], velocity: [0.6, 0, 0], turning: [0, 0, 0] });
      const lose = (flares) => { met.nextFlare = flares ? 0.5 : 99; met.flare = 0; Object.assign(met.ship.state, { hull: 1, core: 0.2, frame: 0.2, skin: 0.3, stress: 0 }); pass(met, (now) => now > 6, hold); return 1 - met.ship.readings.hull; };
      return lose(true) - lose(false);
    };
    const [stayed, climbed] = [cost(0.7), cost(-0.9)];
    ok(stayed > 0.15 && climbed < 0.05, `a flare took ${f(stayed)} of the hull down in the gas, ${f(climbed)} high above it`);
    return `one flare at UV Ceti takes ${f(100 * stayed, 0)}% of the hull down in the gas, ${f(100 * climbed, 0)}% from well above it`;
  });

  await test('Destroyed: she is gone, and then you wake at home with her whole, every part fitted, and that trip’s fuel lost', () => {
    const flight = arrive(stars, 'uv-ceti', { parts: ['fins'] }), { ship } = flight, heard = [];
    for (const e of ['hurt', 'destroyed']) ship.on(e, (d) => heard.push([e, d.why ?? d.by]));
    flight.on('home', (e) => heard.push(['home', e.destroyed, e.towed]));
    const d = dive(flight, GREEDY);
    ok(d.destroyed && flight.phase === 'destroyed', `greedy should be destroyed: ${flight.phase}`);
    ok(ship.readings.hull === 0 && ship.readings.bus === 0 && flight.pullLever() === 'busy' && flight.goHome() === 'busy' && flight.reach().length === 0 && !flight.choose('sun'), 'nothing aboard works any more');
    ok(heard.at(-1)[0] === 'destroyed' && heard.some(([e]) => e === 'hurt'), `the hull should have been hurt on the way: ${JSON.stringify(heard)}`);
    const seconds = pass(flight, () => flight.phase === 'cruise', () => Object.assign(ship.controls, { throttle: 1, pitch: 1 }), 20);
    const r = ship.readings;
    ok(seconds > 2 && seconds < 7, `the end should be short: ${f(seconds, 1)} s`);
    ok(flight.system.id === 'sun' && r.fuel === 1 && r.hull === 1 && r.core < 0.2 && ship.parts.join() === 'fins', `home whole: ${flight.system.id}, ${JSON.stringify(r)}`);
    ok(heard.at(-1).join() === 'home,true,false' && heard.filter(([e]) => e === 'destroyed').length === 1, JSON.stringify(heard));
    // Nobody is woken up falling into Earth.
    pass(flight, (t) => t > 600, () => Object.assign(ship.controls, { throttle: 0, pitch: 0 }), 700);
    ok(flight.port && flight.beside.id === 'earth', 'in port, round Earth');
    near(size(flight.at), 1 + RING, 0.02, 'radii from the middle of Earth after ten minutes with nobody at the stick');
    return `${f(seconds, 1)} s from the end to waking`;
  });

  await test('Out of fuel is not the end: a slow tow, and home mended and full', () => {
    const flight = aloft(arrived('uv-ceti', { fuel: 0 })), { ship } = flight, home = [];
    flight.on('home', (e) => home.push(e.towed));
    flight.step(0.1);
    ok(flight.phase === 'towed', `dry, but not towed home: ${flight.phase}`);
    ok(flight.pullLever() === 'busy' && flight.reach().length === 0, 'nothing to choose under tow');
    const seconds = pass(flight, () => flight.phase === 'cruise');
    ok(flight.system.id === 'sun' && home.join() === 'true' && flight.port && ship.readings.fuel < 0.1, 'in port at Earth, and still empty');
    pass(flight, (t) => t > tuning.port.mendSeconds + 1);
    ok(ship.readings.fuel === 1 && ship.readings.hull === 1, 'and some seconds later mended and full');
    return `a tow takes ${f(seconds, 0)} s`;
  });

  await test('The lever says why not, then jumps; the one long jump home works', () => {
    const flight = fresh(), { ship } = flight, heard = [];
    for (const e of ['departed', 'arrived', 'home']) flight.on(e, () => heard.push(e));
    ok(flight.pullLever() === 'target' && flight.goHome() === 'home' && flight.offTarget === null, 'no target yet');
    ok(flight.choose('procyon') === false && flight.target === null, 'Procyon is too far');
    ok(flight.choose('sirius') === true && flight.target.name === 'Sirius', 'Sirius');
    flight.heading = facing(stars.get('Sirius').direction.clone().negate()).toArray();
    near(flight.offTarget, 180, 0.01, 'facing away');
    ok(flight.pullLever() === 'align', 'facing away');
    flight.heading = facing(stars.get('Sirius').direction).toArray();
    near(flight.offTarget, 0, 0.01, 'facing it');
    ok(flight.pullLever() === 'charge', 'not charged');
    jumpTo(flight, 'sirius');
    ok(flight.system.name === 'Sirius' && heard.join() === 'departed,arrived', heard.join());
    near(ship.readings.fuel, 1 - (0.765 / 9) * 8.6, 0.01, 'fuel left');
    ok(flight.goHome() === 'fuel' && !flight.reach().some((r) => r.id === 'sun'), 'too little to get home without skimming');
    ship.state.fuel = 0.5;
    ship.step(1 / 60);
    ok(flight.reach().some((r) => r.id === 'sun'), 'now home is in reach');
    jumpTo(flight, 'sun');
    ok(flight.system.id === 'sun' && heard.join() === 'departed,arrived,departed,arrived,home', heard.join());
  });

  await test('A jump takes 5 to 8 seconds, crosses the real space between, and never blinks', () => {
    const times = [];
    for (const [id, seed] of [['alpha-centauri', 1], ['barnards-star', 2], ['sirius', 3], ['sirius', 4]]) {
      const flight = fresh(seed), way = direction(stars.get(flight.systems.get(id).facts.name).ra, stars.get(flight.systems.get(id).facts.name).dec);
      let began = 0, last = null, t = 0;
      flight.on('departed', () => (began = t));
      flight.on('arrived', () => times.push(t - began));
      const { step } = flight;
      flight.step = (dt) => {
        step.call(flight, dt);
        t += dt;
        const v = flight.view;
        if (last && v.phase === 'jumping') {
          ok(v.phaseT >= last.phaseT, 'time runs forward');
          near(Math.hypot(...v.origin) + 1e-9, new THREE.Vector3(...v.origin).dot(way), 0.02, 'light-years along the line to the star');
        }
        // The disc of the star must not pop as it leaves or arrives.
        if (last) near(Math.asin(Math.min(1, 1 / v.star.distance)), Math.asin(Math.min(1, 1 / last.star.distance)), 0.05, `size of the star at ${v.phase} ${f(v.phaseT)}`);
        last = v;
      };
      jumpTo(flight, id);
      near(Math.hypot(...flight.view.origin), stars.get(flight.system.facts.name).ly, 0.01, 'light-years from home on arrival');
      const towards = -flight.velocity.reduce((t, v, i) => t + v * flight.at[i], 0) / size(flight.at);
      const meant = arriveAt(flight.system.facts); ok(flight.view.star.distance > meant * 0.8 && flight.view.star.distance < meant * 1.02 && towards > 0.2, `should come out far off and falling: ${f(flight.view.star.distance)} radii, ${f(towards)} a second towards it`);
    }
    ok(times.every((s) => s > 5 && s < 8) && new Set(times.map((s) => f(s))).size > 2, `seconds: ${times.map((s) => f(s))}`);
    return times.map((s) => `${f(s, 1)} s`).join(', ');
  });

  await test('A jump made hot, sagging and strained is a rough one', () => {
    const jump = (state) => {
      const flight = fresh(5), { ship } = flight;
      flight.choose('barnards-star');
      Object.assign(ship.state, state, { charge: 1 });
      ship.controls.charge = true;
      flight.heading = facing(stars.get("Barnard's Star").direction).toArray();
      ship.step(1 / 120);
      let rough = 0, shake = 0;
      flight.on('departed', (e) => (rough = e.rough));
      ok(flight.pullLever() === null, 'should go');
      pass(flight, () => flight.phase === 'cruise', () => (shake = Math.max(shake, ship.readings.shake)));
      return { rough, shake, hull: ship.readings.hull, distance: flight.view.star.distance, frame: ship.state.frame };
    };
    const easy = jump({}), hard = jump({ core: 0.85, frame: 0.85, skin: 0.8, battery: 0.3, bus: 0.45 });
    ok(easy.rough < 0.15 && hard.rough > 0.6, `rough ${f(easy.rough)} and ${f(hard.rough)}`);
    ok(hard.shake > easy.shake + 0.2 && hard.hull < easy.hull - 0.03 && hard.distance < easy.distance - 1, 'shaken, hurt, and thrown out closer');
    ok(easy.frame > 0.08, `even an easy jump should leave the frame warmer than its usual 0.06: ${f(easy.frame, 3)}`);
  });

  await test('Stars are their true size: each jump lets go at the same true distance, so a great star fills the sky and an ember is a bead', () => {
    const size_ = (id) => { const d = arrivedAt(id).view.star; return { id, radius: d.facts.radius, wide: 2 * Math.asin(1 / d.distance) * 180 / Math.PI }; };
    const list = REACHED.map(size_).sort((a, b) => b.radius - a.radius);
    for (let i = 1; i < list.length; i++) ok(list[i].wide < list[i - 1].wide + 0.25, `${list[i].id} is smaller than ${list[i - 1].id} and looks ${f(list[i].wide, 1)} degrees wide against ${f(list[i - 1].wide, 1)}`);
    const the = (id) => list.find((x) => x.id === id); near(the('sirius').wide / the('sun').wide, the('sirius').radius, 0.3, 'Sirius against the Sun');
    ok(the('sun').wide > 3 * the('wolf-359').wide, 'the Sun against an ember');
    // And a great one takes longer to go round, though she is flown faster there in miles.
    const lap = (r) => r / r ** tuning.flight.paceContrast; ok(lap(1.7) > lap(1) && lap(0.14) < 0.75, 'laps');
    return list.map((x) => `${x.id} ${f(x.wide, 1)}°`).join(', ');
  });

  await test('Out in the open her course comes round after her nose in seconds, and it costs her no speed; coasting, or down at a star, it does not', () => {
    const turnedAway = (height, throttle) => {
      const flight = sunward(fresh()); Object.assign(flight, { at: [0, height + 1, 0], velocity: [0, 0, -0.95], heading: [0, Math.SQRT1_2, 0, Math.SQRT1_2], turning: [0, 0, 0] }); // moving north, nose to the west
      flight.ship.controls.throttle = throttle;
      const off = () => Math.acos(Math.min(1, dot(unit(flight.velocity), [-1, 0, 0]))) * 180 / Math.PI;
      let slowest = 9; const least = () => { slowest = Math.min(slowest, size(flight.velocity)); };
      const t = pass(flight, () => off() < 5, least, 30); return { t, slowest, off: off() };
    };
    const open = turnedAway(400, 1); ok(open.t < 5 && open.slowest > 0.65, `in the open: ${f(open.t, 1)} s, never under ${f(open.slowest)}`);
    ok(turnedAway(400, 0).off > 80, 'with the engine shut she goes on as she was');
    const { sideGrip } = tuning.flight; let without; try { tuning.flight.sideGrip = 0; without = [turnedAway(400, 1), turnedAway(3, 1)]; } finally { tuning.flight.sideGrip = sideGrip; }
    ok(without[0].t > 1.8 * open.t, `without it: ${f(without[0].t, 1)} s`);
    near(turnedAway(3, 1).t, without[1].t, 1e-9, 'down at a star nothing has changed');
    return `${f(open.t, 1)} s against ${f(without[0].t, 1)} without`;
  });

  await test('Pulling back lifts the nose, yaw right turns right, and tilting right puts the right side down', () => {
    for (const [control, axis] of [['pitch', new THREE.Vector3(0, 1, 0)], ['yaw', new THREE.Vector3(1, 0, 0)]]) {
      const flight = fresh(), before = new THREE.Quaternion(...flight.heading);
      flight.ship.controls[control] = 1;
      pass(flight, (t) => t > 1); // a turn builds: there is little to see of it sooner
      const nose = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(...flight.heading)).applyQuaternion(before.invert());
      ok(nose.dot(axis) > 0.15, `${control}: the nose went to ${nose.toArray().map((v) => f(v))}`);
    }
    const flight = fresh(), before = new THREE.Quaternion(...flight.heading);
    flight.ship.controls.roll = 1;
    pass(flight, (t) => t > 0.8);
    const turn = new THREE.Quaternion(...flight.heading).premultiply(before.invert()), wing = new THREE.Vector3(1, 0, 0).applyQuaternion(turn), nose = new THREE.Vector3(0, 0, -1).applyQuaternion(turn);
    ok(wing.y < -0.3 && nose.z < -0.999, `tilted right, her right side points to ${wing.toArray().map((v) => f(v))} and her nose to ${nose.toArray().map((v) => f(v))}`);
  });

  await test('Same seed, same run, at any frame rate; another seed differs', () => {
    const run = (seed) => { const flight = arrive(stars, 'uv-ceti', { seed }); return JSON.stringify([dive(flight, GOOD), flight.view, flight.ship.readings]); };
    ok(run(11) === run(11), 'two runs of seed 11 differ');
    ok(run(11) !== run(12), 'seeds 11 and 12 are the same');
    const at = (rate) => { const flight = arrived('sirius'); flight.ship.controls.throttle = 0.6; for (let i = 0; i < rate * 12; i++) flight.step(1 / rate); return flight.view.star.distance; };
    near(at(24), at(120), 0.01, 'distance after 12 s at 24 and 120 frames a second');
  });

  await test('A saved ship comes back the same and carries on the same', () => {
    const flight = arrived('sirius');
    dive(flight, { ...GOOD, leave: (r) => r.core > 0.3 });
    const { ship } = flight, twin = Ship.load(JSON.parse(JSON.stringify(ship.save())));
    ok(JSON.stringify(twin.readings) === JSON.stringify(ship.readings) && JSON.stringify(twin.warnings) === JSON.stringify(ship.warnings), 'readings after loading');
    const near = { light: 0.4, gas: 0.1, depth: 0.75, speed: 0.7, gravity: 0.2 }, creaks = [0, 0];
    [ship, twin].forEach((s, i) => { s.on('creak', () => creaks[i]++); Object.assign(s.controls, { cooling: true, throttle: 0.5, charge: true }); });
    for (let i = 0; i < 1200; i++) { ship.step(1 / 60, near); twin.step(1 / 60, near); }
    ok(JSON.stringify(twin.save()) === JSON.stringify(ship.save()) && creaks[0] === creaks[1], 'twenty seconds later');
  });

  await test('Listeners can leave, and parts change the numbers', () => {
    const ship = new Ship({ parts: ['drive-coil', 'fins'] });
    let heard = 0;
    const off = ship.on('charged', () => heard++);
    ship.controls.charge = true;
    const charge = () => { ship.state.charge = 0.99; for (let i = 0; i < 30; i++) ship.step(1 / 60); };
    charge(); off(); charge();
    near(heard, 1, 0, 'times heard');
    near(ship.readings.rangeLy, 12, 1e-9, 'light-years with a drive coil');
    near(new Ship().readings.rangeLy, 9, 1e-9, 'light-years without');
    const peak = (parts) => {
      const flight = arrive(stars, 'alpha-centauri', { parts }), { top, kill } = bands(flight.system.facts);
      flight.ship.controls.cooling = true;
      pass(flight, (t) => t > 40, () => { flight.nextFlare = 99; Object.assign(flight, { at: [0, 1 + top - (top - kill) * 0.6, 0], velocity: [0.6, 0, 0] }); });
      return flight.ship.readings.core;
    };
    ok(peak(['fins']) < peak([]) - 0.05, `fins should keep the core cooler: ${f(peak(['fins']))} against ${f(peak([]))}`);
  });

  await test('The simulation needs no graphics and no page', async () => {
    const seen = new Set(), look = async (url) => {
      if (seen.has(url)) return;
      seen.add(url);
      const text = await (await fetch(url)).text();
      ok(!/\b(document|window|navigator|localStorage|requestAnimationFrame|Math\.random|Date|performance)\b(?!')/.test(text.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), `${url} reaches outside the simulation`);
      for (const [, from] of text.matchAll(/from '([^']+)'/g)) { ok(from.startsWith('.'), `${url} imports ${from}`); await look(new URL(from, url).href); }
    };
    for (const file of ['ship/ship.js', 'world/flight.js']) await look(new URL(`../src/${file}`, import.meta.url).href);
    return `${seen.size} files`;
  });
}
