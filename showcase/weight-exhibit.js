// Her weight, a cause at a time. The real game out beside Saturn, and four switches: what the cabin makes of a turn, a turn that builds, the seat, and
// the side jets. Off, each is as it was before there was any of it. "The turn" and "The run" fly the same thing every time, by the ship's own mark and
// throttle, so that what differs is only the switches; or hold the mouse and fly it yourself. Nothing here is saved, and leaving puts every number back.
import { game } from '../src/game.js';
import { COLD } from '../src/world/flight.js';
import { cross, plus, size, swing, times, turned, unit } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { dropBeside } from '../test/pilots.js';

const RAD = Math.PI / 180;
/** The four, and the numbers that take each of them away. */
export const CAUSES = {
  felt: ['The cabin feels the turn', { cabin: { turnFelt: 0 } }],
  builds: ['A turn builds', { flight: { pitchRate: 0.75, yawRate: 0.55, rollRate: 1.1, markLead: 20 }, ship: { pitchPush: 95, yawPush: 70, rollPush: 140, checkPush: 1.8 } }],
  seat: ['The seat tells the truth', { cabin: { pushFelt: 0 }, ship: { engineUp: 0.001, engineFollow: 0.001 } }],
  side: ['Coming round is work', { flight: { sidePush: 0 } }],
};
const off = new Map(); // which are off, with the numbers to put back

export function toggle(id) {
  const put = (numbers) => { const was = {}; for (const [group, list] of Object.entries(numbers)) { was[group] = {}; for (const [k, v] of Object.entries(list)) { was[group][k] = tuning[group][k]; tuning[group][k] = v; } } return was; };
  if (off.has(id)) { put(off.get(id)); off.delete(id); } else off.set(id, put(CAUSES[id][1]));
  return !off.has(id);
}

export function weightExhibit(stage, options = {}) {
  const cabin = game(stage, { keep: false, seed: 11, habits: { sound: false } }), { flight, ship, pilot } = cabin, c = ship.controls;
  dropBeside(flight, 'saturn', 14);
  const { pole } = flight.beside.facts, to = unit(times(flight.at, -1)), side = unit(cross(to, pole)), seat = { at: flight.at, heading: swing([0, 0, -1], unit(plus(side, to, -0.15))) };
  /** Back where it begins: clear of Saturn, which lies off to one side, at rest or going along at a steady pace. */
  const begin = (throttle) => {
    const nose = turned([0, 0, -1], seat.heading), warm = throttle > 0;
    Object.assign(flight, { at: [...seat.at], heading: [...seat.heading], turning: [0, 0, 0], tossed: [0, 0, 0], twist: [0, 0, 0], velocity: times(nose, throttle * tuning.flight.topSpeed), jets: { ...COLD } });
    Object.assign(ship.state, { fuel: 1, burn: throttle, warm: warm ? 1 : 0, lit: warm }); Object.assign(c, { throttle, brake: 0, pitch: 0, yaw: 0, roll: 0, mark: null });
  };
  let script = null, t = 0;
  const real = pilot.update;
  pilot.update = (dt) => { if (!script) return real.call(pilot, dt); t += dt; script(t); if (!script) Object.assign(c, { mark: null, brake: 0 }); };
  const scripts = {
    // A quarter turn to the right under power, then hands off while her course comes round after her.
    turn: () => { begin(0.8); const from = [...flight.heading], way = (deg) => turned([Math.sin(deg * RAD), 0, -Math.cos(deg * RAD)], from), goal = way(90);
      return (at) => { if (at < 0.8) return; const nose = turned([0, 0, -1], flight.heading), [x, , z] = turned(nose, [-from[0], -from[1], -from[2], from[3]]), done = Math.atan2(x, -z) / RAD; c.mark = done + tuning.flight.markLead < 90 ? way(done + tuning.flight.markLead) : goal; if (at > 13) script = null; }; },
    // From rest to all she has, on until she is steady, shut, and the brakes.
    run: () => { begin(0); return (at) => { c.throttle = at > 0.8 && at < 15 ? 1 : 0; c.brake = at > 17 && size(flight.velocity) > 0.02 ? 1 : 0; if (at > 24) script = null; }; },
  };
  const play = (id) => { t = 0; script = null; script = scripts[id](); };
  begin(0);
  const { dispose } = cabin, leave = () => { for (const id of [...off.keys()]) toggle(id); };
  Object.assign(cabin, { play, playing: () => !!script });
  if (options.bare) { cabin.dispose = () => { leave(); dispose(); }; return cabin; }

  const bar = Object.assign(document.createElement('div'), { className: 'strip' });
  bar.style.cssText = 'background:#e2dac8;height:30px;font-size:13px';
  const lit = (b, on) => { b.style.boxShadow = on ? 'inset 0 -3px #23201c' : ''; b.setAttribute('aria-pressed', String(on)); };
  const button = (text, does) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text }); b.style.height = '30px'; b.onclick = () => does(b); return b; };
  const held = () => { stage.held = document.pointerLockElement === stage.canvas; if (stage.held) script = null; };
  document.addEventListener('pointerlockchange', held);
  const four = Object.entries(CAUSES).map(([id, [name]]) => { const b = button(name, () => lit(b, toggle(id))); lit(b, !off.has(id)); return b; });
  const sound = button('Sound', (b) => { pilot.onSound(); lit(b, cabin.habits.sound); }); lit(sound, false);
  bar.append(button('The turn', () => play('turn')), button('The run', () => play('run')), sound, ...four, button('Hold the mouse', () => { stage.canvas.requestPointerLock()?.catch?.(() => {}); }));
  (document.getElementById('strip') ?? document.body.firstElementChild).after(bar);
  cabin.dispose = () => { document.removeEventListener('pointerlockchange', held); if (stage.held) document.exitPointerLock(); stage.held = false; bar.remove(); leave(); dispose(); };
  return cabin;
}
