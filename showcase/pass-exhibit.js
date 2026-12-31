// The pass by itself: the real game, just let go of the crossing drive beside whichever world you pick. "Again" puts you
// back there at once, so it can be flown ten times in ten minutes. Nothing here is saved.
import { game } from '../src/game.js';
import { swing, times, unit } from '../src/world/near-star.js';

const best = {};
let chosen = 'saturn';

export function passExhibit(stage, options = {}) {
  chosen = options.world ?? chosen;
  const cabin = game(stage, { keep: false, seed: 7, habits: { sound: false } }), { flight } = cabin, world = flight.worlds.find((w) => w.id === chosen);
  // Out on the sunny side, as someone who crossed from nearer the Sun arrives, and let go the usual way.
  const way = unit(world.at);
  Object.assign(flight, { beside: null, pass: null, port: false, at: times(way, Math.hypot(...world.at) - (options.distance ?? 15) * world.radius), velocity: times(way, 1.5 * world.radius), heading: swing([0, 0, -1], way), turning: [0, 0, 0], skim: { height: 1e3, depth: 0, closing: 0 } });
  flight.cross(true); flight.cross(false);
  if (options.bare) return cabin;
  const bar = Object.assign(document.createElement('div'), { className: 'strip' }), said = document.createElement('p');
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, does, on) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: does }); if (on) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; };
  said.textContent = chosen === 'earth' ? 'Into port: go in, shut the throttle, brake. Or make a pass of it, like the others.' : 'Go past it, low and steady. Hold the mouse, and she brings her nose round to where it points, down for up. Wheel or W S throttle, S held brakes, A D tilt, F the crossing drive.';
  const off = [flight.on('port', () => { said.textContent = 'In port.'; }), flight.on('passed', ({ id, share }) => { best[id] = Math.max(best[id] ?? 0, share); said.textContent = `That pass: ${Math.round(share * 100)} in a hundred. Best here: ${Math.round(best[id] * 100)}. (The game itself never says so in numbers.)`; })];
  const held = () => { stage.held = document.pointerLockElement === stage.canvas; };
  document.addEventListener('pointerlockchange', held);
  bar.append(...flight.worlds.map((w) => button(w.name, () => { chosen = w.id; stage.enter(passExhibit); }, w.id === chosen)), button('Again', () => stage.enter(passExhibit)), button('Hold the mouse', () => { stage.canvas.requestPointerLock()?.catch?.(() => {}); }), said);
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  const { dispose } = cabin;
  cabin.dispose = () => { for (const f of off) f(); document.removeEventListener('pointerlockchange', held); if (stage.held) document.exitPointerLock(); stage.held = false; bar.remove(); dispose(); };
  return cabin;
}
