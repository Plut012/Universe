// The hologram by itself: the real game, with the hologram where the tablet's chart is. Nothing here is saved.
//
// The strip sets three things and nothing else: how many trips have been flown (by a scripted pilot with a real ship, showcase/career.js, who
// starts flying off to one side as the page opens and has done fifty in a minute or so), which star she is at (any she has been to by then),
// and how far she jumps.
import { game } from '../src/game.js';
import { Journal } from '../src/world/journal.js';
import { HOME } from '../src/world/systems.js';
import { conditions, cross, placeBodies, size, swing, times, unit } from '../src/world/near-star.js';
import { gatherWorlds } from '../src/world/worlds.js';
import { TAKES, buildHologram } from '../src/holo/hologram.js';
import { tuning } from '../src/tuning.js';

const MOST = 50, NAMES = { lantern: 'Lantern', scope: 'Scope' };
const kept = { take: 'lantern', trips: 0, where: HOME, reach: null };
let flown = null; // the pilot's trips so far: kept while the page is open, so that Restart need not fly them again

/** Sets the pilot flying, off the page's own thread. `flown.kept[n]` is what they had after n trips; whoever is in `flown.waiting` is told of each. */
function sendPilot(stars, day) {
  flown = { stars, kept: [{ journal: null, ledger: null }], waiting: new Set() };
  const named = new Map([...stars.named].map(([name, s]) => [name, { ...s, direction: { x: s.direction.x, y: s.direction.y, z: s.direction.z } }]));
  const worker = new Worker(new URL('./career-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { if (data.ready) return worker.postMessage({ named, seed: 18, day, trips: MOST }); flown.kept[data.trip] = data.kept; for (const tell of flown.waiting) tell(); if (data.trip >= MOST) worker.terminate(); };
  worker.onerror = (e) => { flown.failed = e.message ?? 'the pilot could not start'; };
}

/** Leaves her going round a star far out, looking a little to one side of it, as if she had been there a while. */
function park(flight, id) {
  const system = flight.systems.get(id), way = unit([0.39, 0.12, -0.92]), at = times(way, -26);
  Object.assign(flight, { system, beside: null, pass: null, port: false, away: true, crossing: null, bodies: placeBodies(system, flight.dice), worlds: gatherWorlds(system, flight.day, flight.seed), at, turning: [0, 0, 0],
    heading: swing([0, 0, -1], unit([0.6, 0.2, -0.78])) });
  flight.velocity = times(unit(cross(times(way, -1), [0.3, 1, 0.2])), Math.sqrt(size(conditions(flight.bodies.slice(0, 1), at).pull) * 26));
}

/** `options`, for tools: { trips, where, reach, take, raised, bare }. */
export function hologramExhibit(stage, options = {}) {
  for (const k of ['take', 'trips', 'where', 'reach']) if (options[k] !== undefined) kept[k] = options[k];
  const original = tuning.ship.maxJumpLy;
  const cabin = game(stage, { keep: false, seed: 18, habits: { sound: false } }), { flight, ship, ledger } = cabin;
  if (options.bare) flown ??= { stars: stage.stars, kept: [{ journal: null, ledger: null }], waiting: new Set() }; else if (flown?.stars !== stage.stars || !flown.sent) { sendPilot(stage.stars, flight.day); flown.sent = true; }
  const journal = new Journal({ flight });
  const sheet = cabin.tablet, holo = buildHologram({ look: cabin.look, stage, flight, ship, ledger, journal, lens: sheet.lens, take: kept.take });
  // It takes the place of the tablet's chart: T and the lens light it, and the pilot's hand goes to it as it went to the chart.
  cabin.tablet = holo;
  cabin.parts.tablet.tablet = { toggle: () => holo.lens(), raise: (on) => holo.raise(on), set: () => holo.set(), step: (way) => holo.step(way), says: () => holo.says() };

  const bar = Object.assign(document.createElement('div'), { className: 'strip' }), said = document.createElement('p');
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, does, on) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: does }); b.style.height = '30px'; if (on) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; };
  const slider = (min, max, step, value, title) => { const s = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value, title }); s.style.cssText = 'width:150px;accent-color:#23201c'; s.setAttribute('aria-label', title); return s; };
  const words = (text) => Object.assign(document.createElement('p'), { textContent: text });
  const trips = slider(0, MOST, 1, kept.trips, 'Trips flown'), reach = slider(5, 16, 0.5, kept.reach ?? original, 'How far she jumps, in light-years'), where = document.createElement('select');
  where.setAttribute('aria-label', 'Where she is');

  /** Puts what the pilot had after so many trips into her journal and her ledger. */
  const show = (n) => {
    const had = flown.kept[n];
    journal.load(had.journal); journal.at = flight.system.id;
    Object.assign(ledger, { ashore: structuredClone(had.ledger?.ashore ?? {}), aboard: {} });
    const been = [...flight.systems.values()].filter((s) => journal.been(s.id)).sort((a, b) => a.ly - b.ly);
    where.replaceChildren(...been.map((s) => Object.assign(document.createElement('option'), { value: s.id, textContent: s.id === HOME ? 'At Earth' : `At ${s.name}`, selected: s.id === flight.system.id })));
    said.textContent = n === 0 ? 'The first day.' : `After ${n} trip${n > 1 ? 's' : ''}: ${journal.stars} star${journal.stars === 1 ? '' : 's'}, ${Object.keys(ledger.ashore).length} worlds recorded.`;
  };
  /** Shows her after `n` trips, or after as many as the pilot has flown yet. */
  const fly = (n = kept.trips) => {
    kept.trips = n;
    const done = flown.kept.length - 1;
    show(Math.min(n, done));
    if (done < n) said.textContent = `The pilot is on trip ${done + 1} of ${MOST}. ${said.textContent}`;
  };
  const more = () => { if (flown.kept.length - 1 <= kept.trips) fly(); };
  flown.waiting.add(more);
  const again = (change) => () => { change(); stage.enter(hologramExhibit); };
  trips.oninput = () => fly(Number(trips.value));
  where.onchange = again(() => { kept.where = where.value; });
  reach.oninput = () => { kept.reach = tuning.ship.maxJumpLy = Number(reach.value); ship.state.fuel = 1; };
  if (kept.reach) tuning.ship.maxJumpLy = kept.reach;
  // The game's own page takes hold of the mouse as you step aboard; here it is asked for, because the strip needs a pointer.
  const held = () => { stage.held = document.pointerLockElement === stage.canvas; };
  document.addEventListener('pointerlockchange', held);

  if (kept.where !== HOME && flight.systems.has(kept.where) && (options.bare || flown.kept[Math.min(kept.trips, flown.kept.length - 1)]?.journal?.visits[kept.where])) { park(flight, kept.where); ship.state.fuel = 1; } else kept.where = HOME;
  fly();
  if (!options.bare) {
    bar.append(words('First day'), trips, words('fifty trips'), where, words('Reach'), reach, ...Object.keys(TAKES).map((t) => button(NAMES[t], again(() => { kept.take = t; }), t === kept.take)),
      button('Hold the mouse', () => { stage.canvas.requestPointerLock()?.catch?.(() => {}); }), said);
    (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  }

  const { update, dispose } = cabin;
  cabin.update = (dt, t) => { const moving = update(dt, t); sheet.root.visible = false; return holo.update(dt) || moving; };
  cabin.dispose = () => { flown.waiting.delete(more); document.removeEventListener('pointerlockchange', held); if (stage.held) document.exitPointerLock(); stage.held = false; bar.remove(); tuning.ship.maxJumpLy = original; journal.dispose(); holo.dispose(); dispose(); };
  if (options.raised !== false) holo.raise(true);
  /** For tools and tests: shows her after `n` trips, once they have been flown. */
  cabin.trips = async (n) => { trips.value = n; kept.trips = n; while (flown.kept.length <= n) await new Promise((done) => setTimeout(done, 50)); fly(n); };
  /** How many trips the pilot has flown so far, and what went wrong if they could not start. */
  cabin.pilot2 = () => ({ flown: flown.kept.length - 1, failed: flown.failed ?? null });
  return Object.assign(cabin, { holo, journal });
}
