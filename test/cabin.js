// Proves the cabin: that the chart is true, that names do not collide, that every instrument
// follows the ship, and that hands on the real page do what they look as if they do.
import * as THREE from 'three';
import { makeCabin } from '../src/cabin/cabin.js';
import { planChart } from '../src/cabin/chart-plan.js';
import { plainSpace } from '../src/cabin/plain-space.js';
import { Ship } from '../src/ship/ship.js';
import { Flight } from '../src/world/flight.js';
import { plus, unit } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { steer } from './pilots.js';

export async function cabinTests({ test, ok, near, stars, stage, run }) {
  const deg = 180 / Math.PI;
  const fresh = () => new Flight({ ship: new Ship({ seed: 5 }), stars, seed: 5 });
  /** Seats a cabin on a real flight that steps with the stage. `fly(flight)` is called before every step. */
  const seated = (flight = fresh()) => {
    const sky = plainSpace(stars), hooks = { fly: () => {} };
    const cabin = stage.enter((s) => {
      const c = makeCabin(s, { ship: flight.ship, flight, sky }), update = c.update;
      c.update = (dt, t) => { hooks.fly(flight); flight.step(dt); sky.update(dt, flight.view); return update(dt, t); };
      return c;
    });
    return { cabin, flight, ship: flight.ship, hooks };
  };
  const plan = (flight, radius = 1) => planChart({ here: flight.system, systems: flight.systems.values(), reach: flight.reach(), chartLy: 17, radius, measure: (text) => text.length * 0.036 * radius, line: 0.0875 * radius });
  const withRange = (ly, work) => { const was = tuning.ship.maxJumpLy; tuning.ship.maxJumpLy = ly; try { return work(); } finally { tuning.ship.maxJumpLy = was; } };
  // The page's own events, through the same listeners a mouse reaches. Only the capture of a made-up pointer is stubbed.
  const mouse = (type, at) => stage.canvas.dispatchEvent(new PointerEvent(type, { clientX: at.x, clientY: at.y, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true }));
  const click = (at) => { mouse('pointerdown', at); run(0.05); mouse('pointerup', at); run(0.05); };
  stage.canvas.setPointerCapture = () => {};

  await test('The chart puts each system at its true distance and right ascension from where the ship is', () => {
    const flight = fresh(), marks = plan(flight);
    for (const name of ['Sirius', "Barnard's Star", 'Wolf 359']) {
      const star = stars.get(name), m = marks.find((k) => k.name === name.toUpperCase());
      near(Math.hypot(m.x, m.y) * 17, star.ly, 1e-6, `${name}, light-years from the centre`);
      near(((Math.atan2(m.y, m.x) * deg) % 360 + 360) % 360, star.ra, 1e-4, `${name}, angle round the glass against catalogue right ascension`);
    }
    // From Sirius, home is as far as Sirius was, and the opposite way.
    const sirius = flight.systems.get('sirius'), there = planChart({ here: sirius, systems: flight.systems.values(), reach: [], chartLy: 17, radius: 1, measure: () => 0.1, line: 0.05 });
    const home = there.find((m) => m.home);
    near(Math.hypot(home.x, home.y) * 17, stars.get('Sirius').ly, 1e-6, 'home from Sirius');
    near((((Math.atan2(home.y, home.x) * deg - stars.get('Sirius').ra - 180) % 360) + 540) % 360 - 180, 0, 1e-4, 'home is the opposite way');
    return `${marks.length} systems within 17 light-years of the Sun`;
  });

  await test('Chart lamps are the flight’s own answer, and names never collide at 6 stars or at 45', () => {
    const counts = [];
    for (const [ly, lit, named] of [[9, 6, 6], [16, 45, 24]]) withRange(ly, () => {
      const flight = fresh(), marks = plan(flight), reach = flight.reach(), on = marks.filter((m) => m.lamp), labels = marks.filter((m) => m.label);
      near(on.length, lit, 0, `lit at ${ly} light-years`);
      for (const r of reach) ok(marks.find((m) => m.id === r.id).lamp === r.there, `${r.name} should be lit '${r.there}'`);
      ok(marks.every((m) => m.lamp || !reach.some((r) => r.id === m.id)), 'nothing out of reach is lit');
      ok(labels.length >= named, `only ${labels.length} of ${on.length} names fitted at ${ly} light-years`);
      const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      labels.forEach((a, i) => labels.forEach((b, j) => ok(i >= j || !hits(a.label, b.label), `${a.name} is printed over ${b.name}`)));
      for (const a of labels) for (const b of on) ok(a === b || !hits(a.label, { x: b.x - 0.02, y: b.y - 0.02, w: 0.04, h: 0.04 }), `${a.name} is printed over the lamp of ${b.name}`);
      counts.push(`${labels.length} of ${on.length} named at ${ly} ly`);
    });
    return counts.join(', ');
  });

  await test('Cabin: a press on a lit star chooses it; a press on an unlit one does nothing', () => {
    const { cabin, flight } = seated();
    run(0.5);
    const chart = cabin.forward.chart, unlit = chart.marks.find((m) => !m.lamp && m.ly > 11);
    click(chart.place(unlit.id));
    ok(flight.target === null, `an unlit star (${unlit.name}) was chosen`);
    click(chart.place('sirius'));
    ok(flight.target?.id === 'sirius', `pressed Sirius on the glass, target is ${flight.target?.id}`);
    click(chart.place('alpha-centauri'));
    ok(flight.target?.id === 'alpha-centauri', 'pressing another lit star changes the choice');
    // By keyboard: arrows step through the lit stars, nearest first.
    const el = cabin.parts.chart.element;
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    ok(flight.target?.id === 'barnards-star', `arrow right from Alpha Centauri gave ${flight.target?.id}`);
  });

  await test('Cabin: the lever says why not on its own lamps, then jumps, and the handles follow the ship', () => {
    const { cabin, flight, ship, hooks } = seated();
    run(0.3);
    const lever = cabin.parts.lever, state = () => cabin.state();
    const refusedAs = (i, what) => { lever.press(); run(0.1); const s = state(); ok(s.refused[i] && s.refused.filter(Boolean).length === 1 && flight.phase === 'cruise' && s.lever === 0, `${what}: lamps ${s.refused}, phase ${flight.phase}`); run(1.6); };
    refusedAs(0, 'no target');
    flight.choose('sirius');
    refusedAs(1, 'not lined up');
    const way = unit(plus(flight.target.position, flight.system.position, -1));
    hooks.fly = () => steer(flight, way);
    run(8);
    ok(flight.offTarget < 2, `lined up to ${flight.offTarget}`);
    const cross = state().cross;
    ok(Math.hypot(...cross) < 0.1, `the cross should sit in the ring when lined up: ${cross}`);
    refusedAs(2, 'not charged');
    cabin.parts.charge.press();
    ok(ship.controls.charge === true, 'the charge switch should set the ship charging');
    run(7);
    const ready = state().locks;
    ok(ready.every((l) => l > 0.5), `all four lamps should be lit when ready: ${ready}`);
    // A real drag of the knob, from back to forward.
    const from = stage.hands.project(lever.grip);
    mouse('pointerdown', from);
    for (let i = 1; i <= 10; i++) { mouse('pointermove', { x: from.x, y: from.y - i * 22 }); run(0.03); }
    mouse('pointerup', { x: from.x, y: from.y - 220 });
    run(0.2);
    ok(flight.phase === 'jumping', `dragging the lever forward should jump: ${flight.phase}`);
    ok(state().lever === 1 && cabin.parts.charge.state === 0, 'lever stays forward for the jump and the charge switch lets go');
    hooks.fly = () => {};
    run(9);
    ok(flight.phase === 'cruise' && flight.system.id === 'sirius' && state().lever === 0, `arrived at ${flight.system.id}, lever ${state().lever}`);
    ok(cabin.log.at(-1).name === 'Sirius', `the log should end with Sirius: ${cabin.log.map((e) => e.name)}`);
    // HOME, this far out on what is left in the tank, is refused on the FUEL lamp: she must skim first.
    cabin.parts.homeKey.press(); run(0.3);
    ok(flight.target === null && state().refused[3] && state().refused.filter(Boolean).length === 1, `HOME without the fuel for it: target ${flight.target?.id}, lamps ${state().refused}`);
    // With a full tank it aims the destination at the Sun, and the cross-pointer with it.
    ship.state.fuel = 1; run(1.8);
    cabin.parts.homeKey.press(); run(0.3);
    ok(flight.target?.id === 'sun', `HOME should aim for the Sun: ${flight.target?.id}`);
  });

  await test('Cabin: needles and lamps follow the ship, and everything lit dims with the bus', () => {
    const { cabin, ship } = seated();
    run(1);
    const calm = cabin.state();
    ok(calm.well > 0.5 && Object.values(calm.lamps).every((l) => l < 0.05), `at rest ALL WELL alone should be lit: ${JSON.stringify(calm.lamps)}`);
    near(calm.fuel, 1, 0.03, 'fuel needle, full');
    Object.assign(ship.state, { core: 0.9, frame: 0.9, skin: 1.5, fuel: 0.4 });
    run(1.5);
    const hot = cabin.state();
    near(hot.core, ship.readings.core, 0.04, 'thick heat needle against the core reading');
    near(hot.skin, ship.readings.skin, 0.06, 'thin heat needle against the skin reading');
    near(hot.fuel, ship.readings.fuel, 0.03, 'fuel needle');
    ok(hot.lamps.heat > 0.4 && hot.well < 0.1, `HEAT should be lit and ALL WELL out: ${hot.lamps.heat}, ${hot.well}`);
    Object.assign(ship.state, { battery: 0.04 });
    Object.assign(ship.controls, { cooling: true, stabiliser: true });
    run(1.5);
    const sagged = cabin.state();
    near(sagged.bus, ship.readings.bus, 0.05, 'power needle against the bus');
    ok(ship.readings.bus > 0.02 && ship.readings.bus < 0.4 && sagged.power < 0.45 && sagged.lit < hot.lit - 0.25, `bus ${ship.readings.bus}: lamp power ${sagged.power}, dial light ${hot.lit} then ${sagged.lit}`);
    ok(cabin.parts.cooling.state === 1 && cabin.parts.stabiliser.state === 1, 'switches should move to match the ship');
    return `lamp power ${sagged.power.toFixed(2)} at bus ${ship.readings.bus.toFixed(2)}`;
  });

  await test('Cabin: the head turns left and right and comes back, with the forward window still in the corner of the eye', () => {
    const { cabin } = seated();
    stage.pointer = { x: 0, y: 0 }; // the head's own small movement follows the mouse; put it back in the middle
    run(1);
    const yaw = () => new THREE.Euler().setFromQuaternion(stage.camera.quaternion, 'YXZ').y * deg;
    near(yaw(), 0, 1.5, 'looking forward');
    const seen = (x, y, z) => new THREE.Vector3(x, y, z).project(stage.camera);
    for (const [way, sign] of [['left', 1], ['right', -1]]) {
      cabin.look(way);
      run(0.25);
      ok(Math.abs(yaw()) > 12, `a quarter of a second after looking ${way} the head has turned only ${yaw().toFixed(1)}°`);
      run(1.0);
      near(yaw(), sign * tuning.cabin.lookDegrees, 1.5, `settled looking ${way}`);
      const pane = seen(-sign * 6.2, 1.5, -13.4); // the outer half of the forward window's pane on that side
      ok(Math.abs(pane.x) < 1 && Math.abs(pane.y) < 1 && pane.z < 1, `looking ${way}, the forward window has left the view: ${pane.x.toFixed(2)}`);
      cabin.look('forward');
      run(1.0);
      near(yaw(), 0, 1.5, `back from ${way} within a second`);
    }
  });

  await test('Leaving the cabin frees everything it made', () => {
    const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures, ${stage.shelf.children.length} controls`; };
    const visit = () => { const { cabin } = seated(); for (const way of ['left', 'right', 'forward']) { cabin.look(way, true); run(0.1, true); } };
    visit(); stage.leave();
    const first = count();
    for (let i = 0; i < 3; i++) visit();
    stage.leave();
    ok(count() === first, `after one visit ${first}; after four ${count()}`);
    return first;
  });
}
