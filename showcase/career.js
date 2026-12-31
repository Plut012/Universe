// Somebody's first fifty trips: a scripted pilot with a real ship, flying by the real rules. They jump, refuel in a star's gas when they must,
// come home, and now and then cross to a planet and pass it. Nothing is put into the journal or the ledger by hand: both only listen.
//
// A trip is from port to port. Early ones go to a star and back; later ones go on from star to star, by way of stars already known, to one that is
// new. Nothing here draws or touches the page, so that it can be flown off to one side (career-worker.js) while somebody looks at something else.
import { Flight } from '../src/world/flight.js';
import { Ship } from '../src/ship/ship.js';
import { Ledger } from '../src/world/ledger.js';
import { Journal } from '../src/world/journal.js';
import { HOME } from '../src/world/systems.js';
import { tuning } from '../src/tuning.js';
import { GOOD, crossTo, dive, flyBy, jumpTo, makePort, pass } from '../test/pilots.js';

const PASSES = ['saturn', 'mars', 'jupiter', 'venus', 'saturn', 'neptune', 'mercury', 'uranus', 'jupiter', 'pluto', 'saturn', 'mars'];
const apart = (a, b) => Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1], a.position[2] - b.position[2]);

/**
 * `named` is the catalogue's named stars (stars.named from src/sky/catalogue.js, or a copy of it). Returns a function that flies one more trip at
 * each call, and answers with what has been kept so far: { journal, ledger }, as saved.
 */
export function career(named, { seed = 18, day = 0 } = {}) {
  const ship = new Ship({ seed }), flight = new Flight({ ship, stars: { named }, seed, day }), ledger = new Ledger({ flight }), journal = new Journal({ flight });
  ship.controls.cooling = true;
  let trip = 0, passes = 0;
  const kept = () => ({ journal: journal.save(), ledger: ledger.save() });
  const hands = () => Object.assign(ship.controls, { throttle: 0, brake: 0, yaw: 0, pitch: 0, roll: 0 });
  const inPort = () => pass(flight, () => flight.port && ship.readings.fuel > 0.995 && ship.readings.hull > 0.995, hands, 60);
  /** Into the gas for fuel, until there is `enough`, or it is costing too much. */
  const refuel = (enough = 0.995) => { if (ship.readings.fuel < enough && flight.phase === 'cruise') dive(flight, { ...GOOD, leave: (r) => r.fuel >= enough || r.core > 0.6 || r.hull < 0.55 }); };
  /** Home however it goes: flown, towed, or woken there after the end of her. */
  const getHome = () => {
    for (let tries = 0; tries < 3 && !(flight.system.id === HOME && flight.phase === 'cruise'); tries++) {
      try {
        if (flight.phase !== 'cruise') { pass(flight, () => flight.phase === 'cruise', undefined, 60); continue; }
        refuel(Math.min(0.995, flight.system.ly * ship.fuelPerLyHome + 0.04));
        if (flight.phase === 'cruise' && flight.system.id !== HOME) jumpTo(flight, 'sun');
      } catch { /* try again */ }
    }
    // Stranded: she burns what is left, and is towed.
    if (flight.system.id !== HOME && flight.phase === 'cruise') pass(flight, () => flight.phase !== 'cruise', () => { ship.controls.throttle = 1; }, 1200);
    if (flight.phase !== 'cruise') pass(flight, () => flight.phase === 'cruise' && flight.system.id === HOME, undefined, 400);
    if (!flight.port) { try { if (flight.beside?.id !== 'earth') crossTo(flight, 'earth'); makePort(flight); } catch { /* she is beside Earth, and that will do */ } }
    inPort();
  };
  /** The way to a star she has not been to, by no more than `most` jumps, each within her range: a list of systems, or null. */
  const route = (most) => {
    const range = tuning.ship.maxJumpLy - 0.3, all = [...flight.systems.values()], found = [];
    let edge = [[flight.system]];
    const seen = new Set([flight.system.id]);
    for (let hops = 1; hops <= most && !found.length; hops++) {
      const next = [];
      for (const path of edge) for (const s of all) {
        if (seen.has(s.id) || apart(path.at(-1), s) > range) continue;
        seen.add(s.id);
        if (!journal.been(s.id)) found.push([...path, s]); else next.push([...path, s]);
      }
      edge = next;
    }
    if (found.length) return found.sort((a, b) => a.at(-1).ly - b.at(-1).ly)[(trip * 5) % Math.min(found.length, 3)].slice(1);
    // Nothing new within reach of so few jumps: an old friend, then.
    const old = all.filter((s) => s.id !== HOME && journal.been(s.id) && apart(flight.system, s) <= range);
    return old.length ? [old[(trip * 7) % old.length]] : null;
  };
  return function fly() {
    trip++;
    fly.said = '';
    try {
      inPort();
      if (trip % 4 === 2) { // a planet, for a change
        const world = PASSES[passes++ % PASSES.length];
        if (crossTo(flight, world) !== null) { flyBy(flight, { height: [1.5, 0.5, 0.25][passes % 3] }); if (flight.phase === 'cruise') { crossTo(flight, 'earth'); makePort(flight); } }
      } else {
        const way = route(trip < 5 ? 1 : trip < 14 ? 2 : trip < 30 ? 3 : 4) ?? [];
        for (const to of way) {
          if (flight.phase !== 'cruise') break;
          // Fuel for the jump, and she will want more when she is there: into the gas first, if she is fit for it.
          if (ship.readings.fuel < apart(flight.system, to) * ship.fuelPerLy + 0.03) { if (flight.system.id === HOME || ship.readings.hull < 0.7) break; refuel(); }
          if (ship.readings.fuel < apart(flight.system, to) * ship.fuelPerLy + 0.01) break;
          jumpTo(flight, to.id);
        }
      }
    } catch (error) { fly.said = `trip ${trip}: ${error.message}`; }
    getHome();
    fly.where = `${flight.system.id} ${flight.phase}${flight.port ? ' in port' : ''}`;
    return kept();
  };
}
