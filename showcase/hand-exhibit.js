// The three habits of the mouse, side by side: the real game in its harbour, and five stars to bring into the ring, one after another. The strip
// keeps the time for each habit, so that a minute with each is enough to choose by. Nothing here is saved.
import { game } from '../src/game.js';
import { MOUSE } from '../src/pilot.js';
import { dot, plus, turned, unit } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';

const NAMES = { follow: 'Points', stays: 'Stick that stays', returns: 'Stick that springs back' }, SAYS = { follow: 'Move the mouse to where you want the nose: she comes round to the mark and stops.', stays: 'Push the stick and she goes on turning; bring it back to the middle, or click, and she stops.', returns: 'She turns while the mouse moves, and stops with it.' };
const HOW_MANY = 5, best = {};
let habit = 'follow';

export function handExhibit(stage, options = {}) {
  habit = options.habit ?? habit;
  const cabin = game(stage, { keep: false, seed: 11, habits: { sound: false, mouse: habit } }), { flight } = cabin;
  if (options.bare) return cabin;
  const bar = Object.assign(document.createElement('div'), { className: 'strip' }), said = document.createElement('p');
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, does, on) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: does }); b.style.height = '30px'; if (on) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; };
  const held = () => { stage.held = document.pointerLockElement === stage.canvas; };
  document.addEventListener('pointerlockchange', held);
  // Stars well apart, so that each is a turn of its own. The same five for every habit.
  const ways = flight.reach().map(({ id }) => ({ id, way: unit(plus(flight.systems.get(id).position, flight.system.position, -1)) })), course = [];
  for (let from = turned([0, 0, -1], flight.heading); course.length < Math.min(HOW_MANY, ways.length);) {
    const next = ways.filter((w) => !course.includes(w)).sort((a, b) => Math.abs(dot(a.way, from)) - Math.abs(dot(b.way, from)))[0];
    course.push(next); from = next.way;
  }
  let at = 0, seconds = 0, still = 0, going = false;
  const tell = () => { said.textContent = `${going ? `${at + 1} of ${course.length}, ${seconds.toFixed(0)} s. ` : SAYS[habit]} ${Object.entries(best).map(([k, v]) => `${NAMES[k]}: ${v.toFixed(1)} s`).join(', ')}`; };
  flight.choose(course[0].id); tell();
  const { update, dispose } = cabin;
  let shown = 0;
  cabin.update = (dt, t) => {
    const moving = update(dt, t), spin = Math.hypot(...flight.turning.slice(0, 2));
    if (!going && at < course.length && spin > 0.02) going = true; // the clock starts with the first movement
    if (going) {
      seconds += dt;
      still = flight.target?.id === course[at].id && flight.offTarget < tuning.flight.alignedDegrees && spin < 0.05 ? still + dt : 0;
      if (still > 0.4) { at++; still = 0; if (at < course.length) flight.choose(course[at].id); else { going = false; best[habit] = Math.min(best[habit] ?? Infinity, seconds); flight.choose(null); tell(); } }
    }
    if ((shown += dt) > 0.25 && going) { shown = 0; tell(); }
    return moving;
  };
  bar.append(...MOUSE.map((m) => button(NAMES[m], () => { habit = m; stage.enter(handExhibit); }, m === habit)), button('Again', () => stage.enter(handExhibit)), button('Hold the mouse', () => { stage.canvas.requestPointerLock()?.catch?.(() => {}); }), said);
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  cabin.dispose = () => { document.removeEventListener('pointerlockchange', held); if (stage.held) document.exitPointerLock(); stage.held = false; bar.remove(); dispose(); };
  cabin.course = () => ({ at, seconds, going, of: course.length });
  return cabin;
}
