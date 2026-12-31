// Proves that the stars a ship can fly to are the ones the catalogue has, where it has them, that what is known
// of each says how well, that a brown dwarf is never passed off as a star, and that games saved before a mend still open.
// data/sources/cns5.csv is read here a second way; tools/near_stars.py, which bakes from it, is not used.
import { begin, packed } from '../src/game.js';
import { factsFor, PUBLISHED } from '../src/world/star-facts.js';
import { gatherSystems, SINCE } from '../src/world/systems.js';
import { plus, size } from '../src/world/near-star.js';
import { arrive, GREEDY, dive, pass } from './pilots.js';

const LY = 3261.56, DAY = 9861;

/** The systems got to from the Sun by jumps of at most `ly`, and how many of them in one. */
function spread(systems, ly) {
  const got = new Set(['sun']), queue = [systems.get('sun')];
  for (const from of queue) for (const s of systems.values()) if (!got.has(s.id) && size(plus(s.position, from.position, -1)) <= ly) { got.add(s.id); queue.push(s); }
  return { hops: got.size - 1, direct: [...systems.values()].filter((s) => s.id !== 'sun' && s.ly <= ly).length };
}

export async function realStars({ test, ok, near, stars }) {
  // Gathered when first asked for: if that fails, a test must say so, not the whole page fall silent.
  let found; const there = () => (found ??= gatherSystems(stars)), all = [...stars.named.values()].filter((s) => s.system);
  const text = await (await fetch('../data/sources/cns5.csv')).text(), [head, ...lines] = text.trim().split('\n').map((l) => l.trim().split(','));
  const rows = lines.map((l) => Object.fromEntries(head.map((h, i) => [h, l[i]]))).map((r) => ({ ...r, ly: LY / r.parallax }));

  await test('Every near star is where the catalogue has it, with the measurement it rests on, and the ones people know are as far as they are', () => {
    const systems = there();
    for (const s of all) {
      near(s.ly, LY / s.parallax, 0.006, `${s.name}, light-years from its own parallax`);
      ok(s.measured && s.parallaxError > 0, `${s.name} says who measured it, and how surely`);
      // By number, then by nothing else: every one of these is in the catalogue at that distance, but for the two a paper measured better.
      ok(rows.some((r) => Math.abs(r.parallax - s.parallax) < 0.001) || ['Alpha Centauri', 'Alpha Centauri B', 'GJ 1005A'].includes(s.name), `${s.name}: nothing in the catalogue has a parallax of ${s.parallax}`);
    }
    // Typed here from the papers and the 10 parsec sample, not read from the source.
    for (const [name, ly, by] of [['Proxima Centauri', 4.246, 0.01], ['Alpha Centauri', 4.344, 0.01], ["Barnard's Star", 5.963, 0.01], ['Wolf 359', 7.856, 0.01], ['Lalande 21185', 8.304, 0.01], ['Sirius', 8.60, 0.03],
      ['UV Ceti', 8.8, 0.08], ['Epsilon Eridani', 10.50, 0.02], ['Tau Ceti', 11.91, 0.02], ['GJ 1061', 11.98, 0.01], ["Teegarden's Star", 12.50, 0.02], ['GJ 3323', 17.53, 0.01], ['GJ 1005A', 19.58, 0.04]]) near(stars.get(name).ly, ly, by, name);
    ok(factsFor(stars.get('EZ Aqr')).distance.unsure, 'EZ Aquarii says that nobody is sure');
    const { distance } = factsFor(stars.get('Sirius B'));
    ok(distance.of === 'Sirius' && distance.ly === stars.get('Sirius').ly && distance.source.includes('Hipparcos'), 'a companion is as far as its star, and says whose distance it is');
    near(factsFor(stars.get("Teegarden's Star")).distance.error, (12.497 * 0.118) / 260.99, 0.003, 'the error on Teegarden’s Star, light-years');
    return `${all.length} stars in ${systems.size - 1} systems`;
  });

  await test('None that belongs within 20 light-years is missing, and what was never near is gone', () => {
    const systems = there();
    const at = (r) => { const t = (2000 - r.epoch) / 3.6e6, dec = +r.dec + (r.pmdec || 0) * t; return [+r.ra + ((r.pmra || 0) * t) / Math.cos(dec * Math.PI / 180), dec]; };
    const off = (s, [ra, dec]) => Math.hypot((((s.ra - ra + 540) % 360) - 180) * Math.cos(dec * Math.PI / 180), s.dec - dec), within = rows.filter((r) => r.ly < 20);
    for (const r of within) ok([...all, ...stars.dark.values()].some((s) => off(s, at(r)) < 0.03), `GJ ${r.gj_id} ${r.component_id}, ${r.ly.toFixed(2)} light-years, is missing`);
    for (const id of ['teegardens-star', 'gj-3323', 'scr-j1845-6357', 'denis-j1048-3956', 'wise-j1540-5101', 'lsr-j1835-3259', 'gl-268']) ok(systems.has(id), `${id} is not there`);
    for (const id of ['hip-58910', 'hip-82724', 'hip-82725', 'hip-83609', 'hip-67593', 'gj-3522', 'gl-300', 'gl-338', 'gl-555', 'gl-644']) ok(!systems.has(id) && !systems.has(`${id}a`) && !systems.has(`${id}b`), `${id} is still there`);
    ok(within.length > 100, `only ${within.length} rows were read`);
  });

  await test('A brown dwarf is in the list and says it is dark; it is no system, nothing is worked out for it, and she cannot be sent there', () => {
    const systems = there();
    const { flight } = begin(stars, null, 5, DAY), ids = new Set(systems.keys());
    near(stars.dark.size, 19, 0, 'brown dwarfs');
    for (const s of stars.dark.values()) {
      const facts = factsFor(s);
      ok(facts.dark && facts.distance.ly < 20 && facts.distance.source, `${s.name} should say it is dark, and how far`);
      for (const made of ['temperature', 'radius', 'luminosity', 'mass', 'colour']) ok(facts[made] === undefined, `${s.name} has a ${made} nobody gave it`);
      ok(!stars.named.has(s.name) && ![...systems.values()].some((x) => x.name === s.name || x.companions.some((c) => c.name === s.name)), `${s.name} is in a system as if it shone`);
      ok(!ids.has(s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')) && !flight.reach().some((r) => r.name === s.name), `${s.name} can be flown to`);
      if (s.system) ok(stars.named.has(s.system), `${s.name} goes round ${s.system}, which is not there`);
    }
    ok(stars.dark.get('Luhman 16').ly < 7 && !flight.choose('luhman-16'), 'Luhman 16, 6.5 light-years');
    ok(all.every((s) => !factsFor(s).dark && factsFor(s).temperature > 1000), 'and every star shines');
    // What is worked out is marked: neither the new ones nor any other but the published are said to be measured.
    for (const s of all) ok(factsFor(s).estimated === !PUBLISHED[s.name], `${s.name} and what is estimated`);
    for (const name of ["Teegarden's Star", 'LSR J1835+3259']) ok(stars.get(name).magEstimated && stars.get(name).colourEstimated, `${name}: its brightness and colour are worked out, and say so`);
  });

  await test('From the Sun: six systems in one jump of 9 light-years, all but one by hops; 8 opens most of them, 7 hardly any', () => {
    const systems = there();
    const lines = [];
    for (const [ly, direct, hops] of [[7, 2, 3], [8, 3, 64], [9, 6, 79], [10, 7, 80], [12, 20, 80]]) {
      const got = spread(systems, ly);
      ok(got.direct === direct && got.hops === hops, `${ly} light-years: ${got.direct} in one jump and ${got.hops} by hops, not ${direct} and ${hops}`);
      lines.push(`${ly}: ${got.direct}, ${got.hops}`);
    }
    return `light-years: in one jump, by hops. ${lines.join('; ')}; of ${systems.size - 1}`;
  });

  await test('A game saved before the stars were mended still opens: at a star that has gone, one that has moved, one with a new name, or bound for one', () => {
    const systems = there();
    const saved = (change) => {
      const world = begin(stars, null, 5, DAY), flight = arrive(stars, 'wolf-359', { seed: 5 });
      const data = JSON.parse(JSON.stringify(packed({ ...world, flight, ship: flight.ship }, {})));
      data.log.push({ name: 'HIP 82724', ly: 12.06 }); data.ledger = { aboard: { saturn: { best: 0.6, passes: 1 } }, ashore: { mars: { best: 0.3, passes: 2 } } };
      data.ship.state.hull = 0.7; data.ship.controls.throttle = 1;
      change(data.flight, data);
      const back = begin(stars, JSON.parse(JSON.stringify(data)), 99, DAY);
      ok(back.resumed && back.log.length === 2, 'the game should go on, log and all');
      return back;
    };
    const home = (what, { flight, ship, ledger }) => {
      ok(flight.system.id === 'sun' && flight.beside?.id === 'earth' && flight.phase === 'cruise' && !flight.trip && !flight.target, `${what}: ${flight.system.id}, ${flight.phase}`);
      pass(flight, (t) => t > 12);
      ok(flight.port && ship.readings.hull === 1 && ledger.ashore.saturn?.best === 0.6 && ledger.ashore.mars.passes === 2 && !Object.keys(ledger.aboard).length, `${what}: she should be in port and mended, with what she had recorded ashore`);
    };
    const gone = Object.keys(SINCE).filter((id) => SINCE[id] === null), trip = { from: 'sun', to: 'hip-82724', way: [0, 0, -1], leftFrom: [0, 0, 9], past: null, seconds: 6, rough: 0.1, bodies: null, arriveAt: null };
    ok(gone.length === 10 && gone.every((id) => !systems.has(id)), 'ten have gone');
    for (const id of gone) home(`at ${id}`, saved((d) => { d.system = id; }));
    home('on the way to one', saved((d) => { d.phase = 'jumping'; d.phaseT = 0.3; d.trip = trip; }));
    home('on the way from one', saved((d) => { d.phase = 'jumping'; d.phaseT = 0.7; d.trip = { ...trip, from: 'hip-82725', to: 'sirius' }; }));
    { // Lost there.
      const lost = arrive(stars, 'wolf-359', { seed: 5 }); dive(lost, GREEDY);
      ok(lost.ship.state.destroyed, 'she should have been lost');
      home('lost at one', saved((d, data) => { d.system = 'hip-83609'; d.phase = 'destroyed'; data.ship = JSON.parse(JSON.stringify(lost.ship.save())); }));
    }
    // Only bound for one: she stays where she is, and has no course.
    const idle = saved((d) => { d.target = 'gj-3522'; }); ok(idle.flight.system.id === 'wolf-359' && idle.flight.target === null, 'a course for a star that has gone is simply dropped');
    const set = saved((d) => { d.target = 'lalande-21185'; }); ok(set.flight.target.id === 'lalande-21185', 'and one for a star that is there is kept');
    // One that has another name now, and a companion the save knows nothing of.
    const named = saved((d) => { d.system = 'gl-661a'; d.bodies = [[0, 0, 0]]; }).flight;
    ok(named.system.id === 'gl-661' && named.bodies.length === 2 && named.bodies[1].at.every(Number.isFinite), `${named.system.id}, ${named.bodies.length} bodies`);
    pass(named, (t) => t > 5); ok(named.at.every(Number.isFinite), 'and she flies on there');
    // One that is two light-years nearer than it was.
    const moved = saved((d) => { d.system = 'gj-1061'; d.bodies = [[0, 0, 0]]; }).flight; near(moved.system.ly, 11.98, 0.01, 'GJ 1061');
  });
}
