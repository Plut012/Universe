// The dive by itself: the real game, put down four radii from whichever star you ask for, with room
// in the tank. Nothing here is saved, and nothing you do in it touches the game you have going.
import { game } from '../src/game.js';
import { placeBodies, times } from '../src/world/near-star.js';

const STARS = ['sirius', 'barnards-star', 'alpha-centauri', 'uv-ceti', 'sun'];
let chosen = STARS[0], stabiliser = false;

export function flyExhibit(stage, options = {}) {
  chosen = options.star ?? chosen;
  const cabin = game(stage, { keep: false, seed: 7, habits: { sound: false, invert: false } }), { flight, ship } = cabin, system = flight.systems.get(chosen);
  const way = [Math.sin(1), 0, -Math.cos(1)];
  Object.assign(flight, { system, bodies: placeBodies(system, flight.dice), at: times(way, -(options.distance ?? 4)), velocity: times(way, 0.06), heading: [0, Math.sin(-0.5), 0, Math.cos(-0.5)], turning: [0, 0, 0] });
  ship.state.fuel = 0.3;
  ship.controls.stabiliser = stabiliser;
  ship.step(1 / 120);
  if (options.bare) return cabin;
  const bar = Object.assign(document.createElement('div'), { className: 'strip' });
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, on, does) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: () => { does(); stage.enter(flyExhibit); } }); if (on) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; };
  bar.append(...STARS.map((id) => button(flight.systems.get(id).name, id === chosen, () => { chosen = id; })), button('Stabiliser on', stabiliser, () => { stabiliser = !stabiliser; }),
    Object.assign(document.createElement('p'), { textContent: 'Drag on the glass or use the arrow keys; W and S are the throttle; M turns the sound on.' }));
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  const { dispose } = cabin;
  cabin.dispose = () => { bar.remove(); dispose(); };
  return cabin;
}
