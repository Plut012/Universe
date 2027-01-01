// The outside, with no cabin in the way. A real Flight holds the ship; this bench only puts it
// where you ask, so what is drawn is always a true `flight.view`.
import * as THREE from 'three';
import { Look } from '../src/look/look.js';
import { makeSpace } from '../src/space/space.js';
import { Ship } from '../src/ship/ship.js';
import { Flight } from '../src/world/flight.js';
import { arriveAt, arriveSpeed, placeBodies, plus, times, unit } from '../src/world/near-star.js';
import { PUBLISHED } from '../src/world/star-facts.js';
import { tuning } from '../src/tuning.js';
import { dive, GOOD } from '../test/pilots.js';

const CSS = `
.bench { position: absolute; left: 12px; bottom: 12px; display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; max-width: calc(100% - 24px);
  padding: 8px 12px; background: rgba(12, 14, 24, .82); color: #e8e2d0; font: 13px/1.3 system-ui, sans-serif; border: 1px solid #3a4160; border-radius: 4px; }
.bench label { display: flex; gap: 6px; align-items: center; }
.bench select, .bench button { font: inherit; color: inherit; background: #1c2136; border: 1px solid #4a5278; border-radius: 3px; padding: 3px 8px; }
.bench button:hover { background: #2a3152; }
.bench input[type=range] { width: 190px; }
.bench output { min-width: 9.5em; font-variant-numeric: tabular-nums; }
@media (max-height: 500px) { .bench { top: 6px; bottom: auto; left: 6px; gap: 3px 8px; font-size: 11px; padding: 3px 6px; } .bench input[type=range] { width: 90px; } .bench output { min-width: 7em; }
  .bench select, .bench button { padding: 1px 4px; } }`;
const FAR = 40, NEAREST = 1.04;
const DEG = Math.PI / 180;

export function spaceBench(stage) {
  const look = new Look({ ink: '#0b0a10', key: '#ffffff', shade: '#404a60', from: [0.3, 1, 0.4], lamps: 0 });
  const space = makeSpace(stage.renderer, stage.stars);
  const flight = new Flight({ ship: new Ship({ seed: 5 }), stars: stage.stars, seed: 5 });
  const places = [...flight.systems.values()].filter((s) => PUBLISHED[s.facts.name]).sort((a, b) => a.ly - b.ly);

  // Where the bench holds the ship: on a circle round the star, `distance` out, `around` along it.
  const at = { distance: 8, around: 0, u: [0, 0, 1], v: [1, 0, 0], yaw: 0, pitch: 0, moving: true };
  let playing = null; // a recorded dive: { views, t }
  let flareAt = null; // seconds since a flare was asked for
  const around = flight.worlds; // the Sun's planets
  let jumping = false;
  const aim = new THREE.Quaternion(), now = new THREE.Quaternion(0, 0, 0, 1), m = new THREE.Matrix4();

  function go(id, distance = at.distance) {
    const system = flight.systems.get(id);
    Object.assign(flight, { system, worlds: id === 'sun' ? around : [], bodies: placeBodies(system, flight.dice), phase: 'cruise', trip: null, target: null, flare: 0, visit: flight.visit + 1 });
    Object.assign(at, { distance, yaw: 0, pitch: 0, arrived: null });
    playing = flareAt = null;
    jumping = false;
    hold(0, true);
    sync();
  }

  /** Puts the ship where the bench says and turns it to look. */
  function hold(dt, snap = false) {
    if (at.arrived) {
      // Just out of a jump: the ship hangs as it came, until you move it. You can still look about.
      const q = at.arrived.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(at.pitch, -at.yaw, 0, 'YXZ')));
      flight.heading = [q.x, q.y, q.z, q.w];
      return;
    }
    const h = at.distance - 1;
    if (at.moving && !stage.calm.matches) at.around += (Math.min(0.7, (h + 0.1) * 0.3) * dt) / at.distance;
    const up = plus(times(at.u, Math.cos(at.around)), at.v, Math.sin(at.around)), along = plus(times(at.u, -Math.sin(at.around)), at.v, Math.cos(at.around));
    Object.assign(flight, { beside: null, pass: null, port: false, at: times(up, at.distance) }); // the star is what this bench is for, at the Sun as well
    // Far off you look at the star. Close in you look along it, with the horizon low in the window.
    const dip = Math.acos(1 / at.distance), near = 1 - Math.min(1, Math.max(0, (at.distance - 2.2) / 4)) ** 0.6;
    const down = (90 * DEG) * (1 - near) + (dip - 9 * DEG) * near;
    const ahead = unit(plus(times(along, Math.cos(down)), up, -Math.sin(down)));
    m.lookAt(new THREE.Vector3(), new THREE.Vector3(...ahead), new THREE.Vector3(...up));
    aim.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(at.pitch, -at.yaw, 0, 'YXZ')));
    if (snap) now.copy(aim); else now.slerp(aim, 1 - Math.exp(-dt / 0.25));
    flight.heading = [now.x, now.y, now.z, now.w];
    flight.velocity = [0, 0, 0];
    flight.speed = at.moving && !stage.calm.matches ? 0.75 : 0;
  }

  /** The same warning, strike and fade the simulation gives, for stars that never flare by themselves. */
  function flareNow(t) {
    const { flareWarningSeconds: warned, flareSeconds } = tuning.flight, after = t - warned;
    if (after < 0) return 0.3 * (t / warned) ** 2;
    if (after < 0.4) return 0.3 + 0.7 * (after / 0.4);
    if (after < flareSeconds) return 1;
    return after > flareSeconds + 9 ? 0 : Math.exp(-(after - flareSeconds) / 3);
  }

  function jump(id) {
    if (jumping || id === flight.system.id) return;
    playing = flareAt = null;
    flight.flare = 0;
    const way = unit(plus(flight.systems.get(id).position, flight.system.position, -1));
    m.lookAt(new THREE.Vector3(), new THREE.Vector3(...way), new THREE.Vector3(0, 1, 0));
    now.setFromRotationMatrix(m);
    flight.heading = [now.x, now.y, now.z, now.w];
    flight.target = flight.systems.get(id);
    // The bench's ship is always fuelled and charged; everything after the lever is the real jump.
    Object.assign(flight.ship.state, { fuel: 1, charge: 1, core: 0.1, frame: 0.1, skin: 0.05, hull: 1, battery: 1 });
    Object.assign(flight.ship.readings, { fuel: 99, charge: 1, rangeHomeLy: 99 });
    Object.assign(flight.ship.controls, { throttle: 0, pitch: 0, yaw: 0 });
    const said = id === 'sun' ? flight.goHome() : flight.pullLever();
    if (said) { console.warn(`The lever says ${said}`); return; }
    jumping = true;
  }

  /** Records a good pilot's dive at this star with the real ship, then plays it back. */
  function fly() {
    if (jumping) return;
    const trial = new Flight({ ship: new Ship({ seed: 9 }), stars: stage.stars, seed: 9 }), system = flight.system;
    const way = unit(times(flight.at, -1));
    Object.assign(trial, { system, beside: null, pass: null, port: false, worlds: flight.worlds, bodies: flight.bodies, at: times(way, -arriveAt(system.facts)), velocity: times(way, arriveSpeed(system.facts)), heading: [...flight.heading], visit: flight.visit });
    trial.ship.state.fuel = 0.3; // as after a long jump, so there is something to dive for
    trial.ship.step(1e-3);
    const views = [];
    dive(trial, { ...GOOD, watch: () => views.push(trial.view) });
    playing = { views, t: 0 };
    at.arrived = null;
    flareAt = null;
  }

  function between(a, b, k) {
    const q = new THREE.Quaternion(...a.heading).slerp(new THREE.Quaternion(...b.heading), k);
    const body = (p, n) => ({ ...p, distance: p.distance + (n.distance - p.distance) * k, direction: unit(plus(times(p.direction, 1 - k), n.direction, k)) });
    return { ...a, heading: [q.x, q.y, q.z, q.w], star: body(a.star, b.star), companions: a.companions.map((c, i) => body(c, b.companions[i])),
      flare: a.flare + (b.flare - a.flare) * k, speed: a.speed + (b.speed - a.speed) * k };
  }

  // --- The few things to do, on a strip that is plainly not part of any ship ----------------------
  const style = Object.assign(document.createElement('style'), { textContent: CSS });
  const panel = Object.assign(document.createElement('form'), { className: 'bench' });
  panel.onsubmit = (e) => e.preventDefault();
  const options = (list, chosen) => list.map((s) => `<option value="${s.id}"${s.id === chosen ? ' selected' : ''}>${s.name}</option>`).join('');
  panel.innerHTML = `
    <label>Star <select name="star">${options(places, 'sirius')}</select></label>
    <label>Distance <input name="distance" type="range" min="0" max="1" step="0.001"> <output name="said"></output></label>
    <label><input name="moving" type="checkbox" checked> Flying past</label>
    <button type="button" name="flare">Flare</button>
    <label>Jump to <select name="to">${options(places, 'sun')}</select></label> <button type="button" name="jump">Jump</button>
    <button type="button" name="dive">Fly a dive</button>`;
  const f = panel.elements;
  const toSlider = (d) => Math.log(FAR / d) / Math.log(FAR / NEAREST), fromSlider = (v) => FAR / (FAR / NEAREST) ** v;
  const sync = () => {
    f.star.value = flight.system.id;
    f.distance.value = toSlider(at.distance);
    f.moving.checked = at.moving;
  };
  f.star.onchange = () => go(f.star.value);
  f.distance.oninput = () => { if (!jumping) { playing = null; at.arrived = null; at.distance = fromSlider(Number(f.distance.value)); } };
  f.moving.onchange = () => (at.moving = f.moving.checked);
  f.flare.onclick = () => { if (!jumping && !playing) flareAt = 0; };
  f.jump.onclick = () => jump(f.to.value);
  f.dive.onclick = fly;
  stage.holder.append(style, panel);

  // Drag to look about.
  let drag = null;
  const down = (e) => { if (e.target === stage.canvas) drag = { x: e.clientX, y: e.clientY }; };
  const move = (e) => {
    if (!drag) return;
    at.yaw += (e.clientX - drag.x) * 0.004;
    at.pitch = Math.min(1.5, Math.max(-1.5, at.pitch + (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY };
  };
  const up = () => (drag = null);
  stage.canvas.addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);

  go('sirius', 8);

  let view = flight.view;
  return {
    look, sky: space, space, flight,
    view: () => ({ pitch: 0, fov: 45, width: 10, reach: 9, at: [0, 0, 0] }),
    state: () => ({ star: flight.system.id, distance: view.star.distance, phase: view.phase, phaseT: view.phaseT, flare: view.flare, playing: !!playing, jumping,
      // Where each companion is, in the ship's own frame (-Z ahead).
      companions: view.companions.map((c) => ({ name: c.facts.name, distance: c.distance, local: new THREE.Vector3(...c.direction).applyQuaternion(new THREE.Quaternion(...view.heading).invert()).toArray() })),
      light: { direction: space.light.direction.toArray(), colour: space.light.colour.toArray(), strength: space.light.strength } }),
    // For tools and tests.
    set(o) { if ('star' in o) go(o.star, o.distance ?? at.distance); if ('distance' in o) at.arrived = null; Object.assign(at, o); sync(); },
    flare(t = 0) { flareAt = t; }, jump, fly,
    update(dt) {
      space.calm = stage.calm.matches;
      if (jumping) {
        flight.step(dt);
        if (flight.phase === 'cruise') {
          // Arrived: the bench takes the ship back where the jump left it.
          jumping = false;
          const d = Math.hypot(...flight.at), upNow = unit(flight.at), ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(now.set(...flight.heading)).toArray();
          const along = unit(plus(ahead, upNow, -(ahead[0] * upNow[0] + ahead[1] * upNow[1] + ahead[2] * upNow[2])));
          Object.assign(at, { distance: d, around: 0, u: upNow, v: along, yaw: 0, pitch: 0, arrived: now.clone() });
          Object.assign(flight.ship.state, { fuel: 1 });
          sync();
        }
        view = flight.view;
      } else if (playing) {
        playing.t += dt * 30;
        const i = Math.floor(playing.t), list = playing.views;
        if (i >= list.length - 1) { view = list.at(-1); playing = null; at.distance = view.star.distance; hold(0, true); sync(); }
        else {
          view = between(list[i], list[i + 1], playing.t - i);
          // The pilot's nose is where it truly was; dragging turns your head from there.
          const q = new THREE.Quaternion(...view.heading).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(at.pitch, -at.yaw, 0, 'YXZ')));
          view.heading = [q.x, q.y, q.z, q.w];
        }
      } else {
        if (flareAt !== null) {
          flareAt += dt;
          flight.flare = flareNow(flareAt);
          if (flareAt > tuning.flight.flareWarningSeconds + tuning.flight.flareSeconds + 9) flareAt = null;
        } else flight.flare = 0;
        hold(dt);
        view = flight.view;
      }
      f.said.textContent = view.phase === 'cruise' ? `${view.star.distance.toFixed(2)} radii${playing ? ' (a real dive)' : ''}` : `jumping ${Math.round(view.phaseT * 100)}%`;
      space.update(dt, view);
      return false;
    },
    dispose() {
      stage.canvas.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      panel.remove();
      style.remove();
      look.dispose();
      space.dispose();
    },
  };
}
