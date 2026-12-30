// The cabin and the tablet, as exhibits. Each brings its own small strip of buttons, which is
// plainly not part of the ship, and takes it away again when you leave.
import { makeCabin } from '../src/cabin/cabin.js';
import { seatView } from '../src/cabin/seat.js';
import { plainSpace } from '../src/cabin/plain-space.js';
import { makeSpace } from '../src/space/space.js';
import { Flight } from '../src/world/flight.js';
import { Ship } from '../src/ship/ship.js';
import { Guide } from '../src/guide.js';
import { tuning } from '../src/tuning.js';
import { STATES } from './cabin-states.js';

const remembered = { state: 'rest', gaze: 'forward' };
const STEER = { a: ['yaw', -1], d: ['yaw', 1], w: ['pitch', -1], s: ['pitch', 1] };

function strip(...parts) {
  const bar = Object.assign(document.createElement('div'), { className: 'strip' });
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  bar.append(...parts);
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  return bar;
}
const button = (text, onclick, title = '') => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick, title });
const words = (text) => Object.assign(document.createElement('p'), { textContent: text });

/** Seats a cabin on a simulation and keeps both running. `sim` is { ship, flight, step, log }. */
function seat(stage, sim, tidy = () => {}, real = false, guide = null) {
  // `real` puts the painted outside of src/space/ behind the glass, and lets it light the cabin.
  const sky = real ? makeSpace(stage.renderer, stage.stars) : plainSpace(stage.stars);
  const cabin = makeCabin(stage, { ship: sim.ship, flight: sim.flight, sky, log: sim.log, light: real ? () => sky.light : null, guide });
  const update = cabin.update, dispose = cabin.dispose;
  cabin.update = (dt, t) => { sim.step(dt); sky.calm = stage.calm.matches; sky.update(dt, seatView(sim.flight.view)); return update(dt, t); };
  cabin.dispose = () => { tidy(); guide?.dispose(); dispose(); };
  cabin.sim = sim;
  return cabin;
}

/** `#cabin`: five recorded states, and looking round in each. `options` are for tools: { state, gaze, bare }. */
export function cabinExhibit(stage, options = {}) {
  const state = STATES.find((s) => s.id === (options.state ?? remembered.state)) ?? STATES[0];
  const sim = state.make(stage.stars), off = [];
  const real = !!options.real, again = (change) => { Object.assign(remembered, change); stage.enter((s) => cabinExhibit(s, { real })); };
  const bar = options.bare ? null : strip(
    ...STATES.map((s) => { const b = button(s.title, () => again({ state: s.id })); if (s === state) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; }),
    words(sim.live ? 'Live: press the brass lens for the chart, then a lit star; steer with W A S D; charge, pull the lever.' : `A real flight, recorded: ${sim.seconds.toFixed(0)} s, looping.`),
    button('◀ Left', () => turn(1), 'Q'), button('Forward', () => turn(0)), button('Right ▶', () => turn(-1), 'E'));
  const cabin = seat(stage, sim, () => { bar?.remove(); off.forEach((f) => f()); }, real);
  const turn = (way) => { const now = { left: 1, forward: 0, right: -1 }[cabin.looking], to = way === 0 ? 0 : Math.max(-1, Math.min(1, now + way)); remembered.gaze = ['right', 'forward', 'left'][to + 1]; cabin.gaze(remembered.gaze); };
  cabin.gaze(options.gaze ?? remembered.gaze, true);
  const key = (e, down) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (down && !e.repeat && (k === 'q' || k === 'e')) turn(k === 'q' ? 1 : -1);
    if (sim.live && STEER[k]) sim.ship.controls[STEER[k][0]] = down ? STEER[k][1] : 0;
  };
  const down = (e) => key(e, true), up = (e) => key(e, false);
  addEventListener('keydown', down); addEventListener('keyup', up);
  off.push(() => { removeEventListener('keydown', down); removeEventListener('keyup', up); });
  return cabin;
}

/** `#ship`: the same cabin and the same five states, with the real outside behind the glass. */
export const shipExhibit = (stage, options = {}) => cabinExhibit(stage, { ...options, real: true });

/** `#chart`: the tablet, raised, with its hints as a newcomer gets them; slide the ship's range from 5 to 16 light-years. */
export function chartExhibit(stage, options = {}) {
  const flight = new Flight({ ship: new Ship({ seed: 7 }), stars: stage.stars, seed: 7 }), original = tuning.ship.maxJumpLy;
  const range = Object.assign(document.createElement('input'), { type: 'range', min: 5, max: 16, step: 0.1, value: options.range ?? original });
  range.style.cssText = 'width:240px;accent-color:#23201c';
  const said = words('');
  const set = () => { tuning.ship.maxJumpLy = Number(range.value); said.textContent = `Range ${Number(range.value).toFixed(1)} light-years. Press a lit star to set her course; the lens raises it again.`; };
  range.oninput = set;
  set();
  const bar = options.bare ? null : strip(words('How far she jumps'), range, said);
  const lower = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Raise or lower', onclick: () => cabin.tablet.toggle() });
  bar?.append(lower);
  const cabin = seat(stage, { ship: flight.ship, flight, step: (dt) => flight.step(dt), log: undefined }, () => { bar?.remove(); tuning.ship.maxJumpLy = original; }, false, new Guide({ ship: flight.ship, flight, touch: matchMedia('(pointer: coarse)').matches }));
  if (options.raised !== false) cabin.tablet.raise(true);
  cabin.range = (ly) => { range.value = ly; set(); };
  return cabin;
}
