// The dive by itself: the real game, just out of a jump at whichever star you ask for, with room in the
// tank. Nothing here is saved, and nothing you do in it touches the game you have going.
import { game } from '../src/game.js';
import { arriveAt, arriveSpeed, placeBodies, times } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';

const STARS = ['sirius', 'barnards-star', 'alpha-centauri', 'uv-ceti', 'sun'];
let chosen = STARS[0], stabiliser = false;

export function flyExhibit(stage, options = {}) {
  chosen = options.star ?? chosen;
  const cabin = game(stage, { keep: false, seed: 7, habits: { sound: false } }), { flight, ship } = cabin, system = flight.systems.get(chosen);
  const way = [Math.sin(1), 0, -Math.cos(1)];
  Object.assign(flight, { system, beside: null, pass: null, port: false, bodies: placeBodies(system, flight.dice), at: times(way, -(options.distance ?? arriveAt(system.facts))), velocity: times(way, arriveSpeed(system.facts)), heading: [0, Math.sin(-0.5), 0, Math.cos(-0.5)], turning: [0, 0, 0] });
  ship.state.fuel = 0.3;
  ship.controls.stabiliser = stabiliser;
  ship.step(1 / 120);
  if (options.bare) return cabin;
  const bar = Object.assign(document.createElement('div'), { className: 'strip' });
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, on, does) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: does }); if (on) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; };
  const again = (change) => () => { change(); stage.enter(flyExhibit); };
  // The game's own page takes hold of the mouse as you step aboard; here it is asked for, because the strip needs a pointer.
  const held = () => { stage.held = document.pointerLockElement === stage.canvas; };
  document.addEventListener('pointerlockchange', held);
  bar.append(...STARS.map((id) => button(flight.systems.get(id).name, id === chosen, again(() => { chosen = id; }))), button('Stabiliser on', stabiliser, again(() => { stabiliser = !stabiliser; })),
    button('Hold the mouse', false, () => { stage.canvas.requestPointerLock()?.catch?.(() => {}); }),
    Object.assign(document.createElement('p'), { textContent: 'Hold the mouse, and she brings her nose round to where it points, down for up. Wheel or W S throttle, S held brakes, A D tilt, Tab frees the mouse, T the tablet. Esc lets go.' }));
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  const { dispose } = cabin;
  cabin.dispose = () => { document.removeEventListener('pointerlockchange', held); if (stage.held) document.exitPointerLock(); stage.held = false; bar.remove(); dispose(); };
  return cabin;
}
