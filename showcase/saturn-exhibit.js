// The pass by itself: the real game, just let go of the crossing drive beside Saturn. "Again" puts you back there at once,
// so it can be flown ten times in ten minutes. Nothing here is saved.
import { game } from '../src/game.js';
import { swing, times, unit } from '../src/world/near-star.js';

let best = 0;

export function saturnExhibit(stage, options = {}) {
  const cabin = game(stage, { keep: false, seed: 7, habits: { sound: false } }), { flight } = cabin, saturn = flight.worlds.find((w) => w.id === 'saturn');
  // Out on the sunny side, as someone who crossed from the Sun arrives, and let go the usual way.
  const way = unit(saturn.at);
  Object.assign(flight, { at: times(way, Math.hypot(...saturn.at) - (options.distance ?? 15) * saturn.radius), velocity: times(way, 0.13), heading: swing([0, 0, -1], way), turning: [0, 0, 0], skim: { height: 1e3, depth: 0, closing: 0 } });
  flight.cross(true); flight.cross(false);
  if (options.bare) return cabin;
  const bar = Object.assign(document.createElement('div'), { className: 'strip' }), said = document.createElement('p');
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, does) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: does });
  said.textContent = 'Go past it, low and steady. Mouse or a drag on the glass: the stick, down for nose up. W S throttle, S held brakes, A D tilt, F the crossing drive.';
  const off = [flight.on('passed', ({ share }) => { best = Math.max(best, share); said.textContent = `That pass: ${Math.round(share * 100)} in a hundred. Best: ${Math.round(best * 100)}. (The game itself never says so in numbers.)`; })];
  const held = () => { stage.held = document.pointerLockElement === stage.canvas; };
  document.addEventListener('pointerlockchange', held);
  bar.append(button('Again', () => stage.enter(saturnExhibit)), button('Hold the mouse', () => { stage.canvas.requestPointerLock()?.catch?.(() => {}); }), said);
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  const { dispose } = cabin;
  cabin.dispose = () => { for (const f of off) f(); document.removeEventListener('pointerlockchange', held); if (stage.held) document.exitPointerLock(); stage.held = false; bar.remove(); dispose(); };
  return cabin;
}
