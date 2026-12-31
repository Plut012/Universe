// The star's power by itself, and a world's air: the real game, held at whatever depth you drag it to. Nothing is scripted: she is put at
// that depth, going round, and the ship, the cabin, the outside and the sound all make of it what they would in a dive.
import { game } from '../src/game.js';
import { placeBodies } from '../src/world/near-star.js';
import { dropBeside, hover } from '../test/pilots.js';

const STARS = ['sirius', 'barnards-star', 'uv-ceti', 'alpha-centauri', 'sun'], WORLDS = ['venus', 'jupiter', 'saturn', 'mars'];
const kept = { star: STARS[0], depth: -1, hurt: false };

export function powerExhibit(stage, options = {}) {
  Object.assign(kept, options.star && { star: options.star }, options.depth !== undefined && { depth: options.depth }, options.hurt !== undefined && { hurt: options.hurt });
  const cabin = game(stage, { keep: false, seed: 7, habits: { sound: false } }), { flight, ship } = cabin, real = (dt) => Object.getPrototypeOf(flight).step.call(flight, dt);
  const world = WORLDS.includes(kept.star), system = world ? flight.system : flight.systems.get(kept.star), names = Object.fromEntries(flight.worlds.map((w) => [w.id, w.name]));
  // A star alone, so that it is this star's depth and no other's; or beside a world, as a crossing would leave her.
  if (world) dropBeside(flight, kept.star);
  else Object.assign(flight, { system, bodies: placeBodies(system, flight.dice).slice(0, 1), worlds: [], beside: null, port: false, crossing: null, pass: null, away: true });
  ship.state.fuel = 0.3;
  const hold = hover(flight, { depth: kept.depth, mend: !kept.hurt });
  // Destroyed, she wakes at home as she would; a moment later she is back at the star, far out.
  let back = 0;
  flight.step = (dt) => {
    if (flight.phase === 'destroyed') return real(dt);
    if (flight.system !== system || (world && flight.beside?.id !== kept.star)) { if ((back += dt) > 3) stage.enter((s) => powerExhibit(s, { depth: -1 })); return; }
    hold(dt);
  };
  cabin.pilot.update = () => {}; // nobody is flying: the depth is the slider's
  hold(1 / 60);
  cabin.hold = hold;
  if (options.bare) return cabin;

  const bar = Object.assign(document.createElement('div'), { className: 'strip' });
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const button = (text, on, does) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: does }); if (on) b.style.boxShadow = 'inset 0 -3px #23201c'; return b; };
  const again = (change) => () => { change(); stage.enter(powerExhibit); };
  const slider = Object.assign(document.createElement('input'), { type: 'range', min: -1, max: 1.15, step: 0.005, value: kept.depth, title: 'Depth: far out on the left, the top of the gas a little left of the middle, the depth that kills near the right' });
  slider.style.cssText = 'width:min(34vw,420px);accent-color:#23201c';
  slider.setAttribute('aria-label', 'Depth');
  slider.oninput = () => { hold.depth = kept.depth = Number(slider.value); };
  const sound = button('Sound', false, () => { cabin.pilot.onSound(); sound.style.boxShadow = cabin.habits.sound ? 'inset 0 -3px #23201c' : ''; });
  bar.append(...[...STARS, ...WORLDS].map((id) => button(names[id] ?? flight.systems.get(id).name, id === kept.star, again(() => { kept.star = id; }))), sound,
    Object.assign(document.createElement('p'), { textContent: 'Far' }), slider, Object.assign(document.createElement('p'), { textContent: 'Deep' }),
    button('Let it hurt her', kept.hurt, again(() => { kept.hurt = !kept.hurt; })), button('Mend', false, () => ship.refit()));
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  const { dispose } = cabin;
  cabin.dispose = () => { bar.remove(); dispose(); };
  return cabin;
}
