// Proves the ship and flight simulation: that every dive is a judgement, and that nothing in it cheats.
import * as THREE from 'three';
import { direction, facing } from '../src/sky/coords.js';
import { Ship } from '../src/ship/ship.js';
import { Flight } from '../src/world/flight.js';
import { conditions } from '../src/world/near-star.js';
import { factsFor, PUBLISHED } from '../src/world/star-facts.js';
import { gatherSystems } from '../src/world/systems.js';
import { arrive, DEAF, dive, GOOD, GREEDY, jumpTo, NOVICE, pass, TIMID } from './pilots.js';

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const f = (v, n = 2) => v.toFixed(n);

export async function livingShip({ test, ok, near, stars }) {
  const fresh = (seed = 3) => new Flight({ ship: new Ship({ seed }), stars, seed });
  /** Brings the ship to a star, then sets the state it arrived in. */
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
    near(near20.length, 108, 0, 'stars'); // counted from the source file separately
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

  await test('Timid gets little, good fills the tank, greedy trips, at three very different stars', () => {
    const lines = [];
    for (const [id, name] of [['sirius', 'Sirius'], ['barnards-star', "Barnard's Star"], ['uv-ceti', 'UV Ceti']]) {
      const [timid, good, greedy] = [TIMID, GOOD, GREEDY].map((pilot) => dive(arrive(stars, id), pilot));
      for (const [who, d] of [['timid', timid], ['good', good], ['greedy', greedy]]) {
        lines.push(`${name.padEnd(15)}${who.padEnd(7)} fuel ${f(d.from)} to ${f(d.to)}  ${f(d.seconds, 0).padStart(3)} s  closest ${f(d.closest)} radii  core ${f(d.coreLeaving)} leaving, ${f(d.peak)} at most  bus ${f(d.leastBus)}  hull ${f(d.hull)}  ${d.trips.length ? `TRIPPED: ${d.trips}` : ''}`);
      }
      ok(!timid.trips.length && timid.to - timid.from < 0.12, `timid at ${name}: ${lines.at(-3)}`);
      ok(!good.trips.length && good.to > 0.96 && good.seconds > 30 && good.seconds < 90, `good at ${name}: ${lines.at(-2)}`);
      ok(greedy.trips.length === 1 && greedy.to < 0.4, `greedy at ${name}: ${lines.at(-1)}`);
    }
    return lines.join('\n      ');
  });

  await test('A careful novice who leaves when a lamp comes on is never thrown clear, and goes home better off', () => {
    let n = 0;
    for (const id of ['alpha-centauri', 'barnards-star', 'wolf-359', 'lalande-21185', 'uv-ceti', 'sirius']) for (let seed = 1; seed <= 6; seed++) {
      const d = dive(arrive(stars, id, { seed }), NOVICE);
      ok(!d.trips.length, `${id}, seed ${seed}: tripped by ${d.trips}`);
      ok(d.to > d.from + 0.1, `${id}, seed ${seed}: fuel only ${f(d.from)} to ${f(d.to)}`);
      n++;
    }
    return `${n} dives`;
  });

  await test('The core goes on rising after pulling away', () => {
    const d = dive(arrive(stars, 'sirius'), GOOD);
    ok(d.peak > d.coreLeaving + 0.1 && d.peakAfter > 5, `left at ${f(d.coreLeaving)}, peaked at ${f(d.peak)} after ${d.peakAfter} s`);
    const late = dive(arrive(stars, 'sirius'), { ...GOOD, leave: (r) => r.core > 0.9 });
    ok(late.trips.join() === 'heat', 'leaving at 0.9, before the limit, should already be too late');
    return `left at ${f(d.coreLeaving)}, peaked at ${f(d.peak)} ${f(d.peakAfter, 0)} s later`;
  });

  await test('Closer gives fuel faster than heat, then the reverse', () => {
    const lines = [];
    for (const id of ['sirius', 'barnards-star', 'uv-ceti']) {
      const { bodies } = arrived(id), heights = [2.4, 1.8, 1.4, 1.1, 0.85, 0.65, 0.5, 0.38, 0.29, 0.22, 0.16, 0.1, 0.05];
      const worth = heights.map((h) => {
        const ship = new Ship(), here = conditions([bodies[0]], [0, 1 + h, 0]);
        ship.state.fuel = 0.1;
        for (let i = 0; i < 600; i++) ship.step(1 / 60, { light: here.light, gas: here.gas, speed: 0.8 });
        return (ship.readings.fuel - 0.1) / ship.state.skin;
      });
      const best = worth.indexOf(Math.max(...worth));
      ok(best > 1 && best < heights.length - 2, `${id} should have a turning point: ${worth.map((w) => f(w, 3))}`);
      ok(worth[0] < worth[best] * 0.5 && worth.at(-1) < worth[best] * 0.9, `${id} should be worse on both sides: ${worth.map((w) => f(w, 3))}`);
      lines.push(`${id} turns at height ${heights[best]}`);
    }
    return lines.join(', ');
  });

  await test('The best height differs between stars, and is higher when you arrive hot', () => {
    // For each height, the longest stay that can still be got away from within a minute, and the fuel it brings.
    const most = (id, height, state) => {
      let low = 0, high = 60, fuel = 0;
      for (let stay = 60; high - low > 1.5; stay = (low + high) / 2) {
        // The tank is drawn off as it fills, or every height that fills it would look as good as another.
        const flight = arrived(id, { fuel: 0.1, ...state }), { state: s } = flight.ship;
        let drawn = 0;
        const d = dive(flight, { height, leave: (r, t) => t > stay, watch: () => { if (s.fuel > 0.5) { drawn += s.fuel - 0.5; s.fuel = 0.5; } } });
        if (d.trips.length) high = stay; else { low = stay; fuel = d.to + drawn - 0.1; if (stay === 60) break; }
      }
      return fuel;
    };
    const best = (id, heights, state) => {
      const fuel = heights.map((h) => most(id, h, state)), top = Math.max(...fuel);
      return { height: mean(heights.filter((_, i) => fuel[i] > top * 0.95)), top, fuel };
    };
    const hot = { core: 0.5, frame: 0.6 }, high = [0.7, 0.85, 1, 1.15, 1.3, 1.5, 1.75], low = [0.08, 0.11, 0.14, 0.17, 0.2, 0.25, 0.3, 0.4];
    const sirius = best('sirius', high, {}), siriusHot = best('sirius', high, hot), barnard = best('barnards-star', low, {}), barnardHot = best('barnards-star', low, hot);
    ok(sirius.height > barnard.height * 1.8, `Sirius ${f(sirius.height)}, Barnard's Star ${f(barnard.height)}`);
    ok(siriusHot.height > sirius.height + 0.05 && siriusHot.top < sirius.top - 0.03, `Sirius cool ${f(sirius.height)} (${sirius.fuel.map((v) => f(v))}), hot ${f(siriusHot.height)} (${siriusHot.fuel.map((v) => f(v))})`);
    ok(barnardHot.height > barnard.height + 0.03, `Barnard's Star cool ${f(barnard.height)} (${barnard.fuel.map((v) => f(v))}), hot ${f(barnardHot.height)} (${barnardHot.fuel.map((v) => f(v))})`);
    return `radii above the surface: Sirius ${f(sirius.height)} cool, ${f(siriusHot.height)} hot; Barnard's Star ${f(barnard.height)} cool, ${f(barnardHot.height)} hot`;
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
      flight.at = [0, 1.25, 0]; flight.velocity = [0, 0, 0];
      flight.heading = facing(new THREE.Vector3(0, 1, 0.001)).toArray();
      flight.ship.controls.throttle = 1;
      return pass(flight, () => flight.view.star.distance > 2.5);
    };
    const light = climb(0.2), full = climb(1);
    ok(full > light * 1.2, `${f(light, 1)} s light, ${f(full, 1)} s full`);
    return `Barnard's Star, from 1.25 to 2.5 radii: ${f(light, 1)} s nearly empty, ${f(full, 1)} s full`;
  });

  await test('Every flare is warned of a few seconds before, and ignoring it costs', () => {
    const flight = arrived('uv-ceti'), log = [];
    let t = 0;
    for (const e of ['flareWarning', 'flare', 'clear']) flight.on(e, () => log.push([e, t, flight.view.flare]));
    pass(flight, (now) => (t = now) > 180);
    ok(log.length >= 9, `only ${log.length} events in three minutes`);
    for (let i = 0; i + 2 < log.length; i += 3) {
      ok(log[i][0] === 'flareWarning' && log[i + 1][0] === 'flare' && log[i + 2][0] === 'clear', log.map((l) => l[0]).join());
      const warning = log[i + 1][1] - log[i][1];
      ok(warning > 3 && warning < 8, `${f(warning)} s of warning`);
    }
    const calm = arrived('barnards-star');
    calm.on('flareWarning', () => ok(false, 'Barnard’s Star is not one of the flare stars'));
    pass(calm, (now) => now > 60);
    const seeds = [1, 2, 3, 4, 5, 6], [heeded, ignored] = [GOOD, DEAF].map((p) => mean(seeds.map((seed) => dive(arrive(stars, 'uv-ceti', { seed }), p).hull)));
    ok(ignored < heeded - 0.15, `hull ${f(heeded)} for those who back off, ${f(ignored)} for those who don't`);
    return `hull left at UV Ceti: ${f(heeded)} backing off, ${f(ignored)} staying`;
  });

  await test('Failure is a setback: thrown clear, or towed home, and always able to go on', () => {
    const flight = arrive(stars, 'uv-ceti'), { ship } = flight, home = [];
    flight.on('home', (e) => home.push(e.towed));
    const first = dive(flight, GREEDY);
    ok(first.trips.length === 1 && flight.view.star.distance > 5 && ship.readings.hull >= 0.15 && ship.readings.core < 0.7, 'thrown well clear, cooler, still whole');
    for (let i = 0; i < 12 && flight.phase === 'cruise'; i++) dive(flight, GREEDY);
    ok(flight.phase === 'towed', `kept being greedy, but was not towed home: ${flight.phase}, fuel ${ship.readings.fuel}`);
    ok(flight.pullLever() === 'busy' && flight.reach().length === 0, 'nothing to choose under tow');
    const seconds = pass(flight, () => flight.phase === 'cruise');
    ok(flight.system.id === 'sun' && home.join() === 'true' && ship.readings.fuel === 1 && ship.readings.hull === 1, 'home, mended and full');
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
      ok(flight.view.star.distance < 10, 'close enough to fill the window');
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

  await test('Pulling back lifts the nose, and yaw right turns right', () => {
    for (const [control, axis] of [['pitch', new THREE.Vector3(0, 1, 0)], ['yaw', new THREE.Vector3(1, 0, 0)]]) {
      const flight = fresh(), before = new THREE.Quaternion(...flight.heading);
      flight.ship.controls[control] = 1;
      pass(flight, (t) => t > 0.8);
      const nose = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(...flight.heading)).applyQuaternion(before.invert());
      ok(nose.dot(axis) > 0.15, `${control}: the nose went to ${nose.toArray().map((v) => f(v))}`);
    }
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
    const near = { light: 0.6, gas: 0.2, speed: 0.7, gravity: 0.2 }, creaks = [0, 0];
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
    const peak = (parts) => { const flight = arrive(stars, 'sirius', { parts }); return dive(flight, { height: 1.2, leave: (r, t) => t > 35 }).peak; };
    ok(peak(['fins']) < peak([]) - 0.05, 'fins should keep the core cooler');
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
