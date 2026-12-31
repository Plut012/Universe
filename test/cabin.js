// Proves the cabin: that most of what you see forward is glass, that nothing in it teaches, that the chart
// is true and its names do not collide, that every instrument follows the ship, and that hands on the real
// page do what they look as if they do.
import * as THREE from 'three';
import { makeCabin } from '../src/cabin/cabin.js';
import { begin, game } from '../src/game.js';
import { planChart } from '../src/cabin/chart-plan.js';
import { plainSpace } from '../src/cabin/plain-space.js';
import { Ship } from '../src/ship/ship.js';
import { Flight } from '../src/world/flight.js';
import { plus, unit } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { steer, sunward } from './pilots.js';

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

  await test('Chart lamps are the flight’s own answer, and names never collide at 6 stars or at 44', () => {
    const counts = [];
    for (const [ly, lit, named] of [[9, 6, 6], [16, 44, 24]]) withRange(ly, () => {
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

  await test('Tablet: a press on the lens raises it; a press on a lit star sets her course and it falls away; a press on an unlit one does nothing', () => {
    const { cabin, flight } = seated(), { tablet } = cabin, lens = () => stage.hands.project(tablet.lens);
    run(0.5);
    ok(!tablet.up && !tablet.read().shows, 'it begins down, and with nothing to say it shows nothing');
    click(lens()); run(0.6);
    ok(tablet.up && tablet.read().raised > 0.9, `a press on the lens should raise it: ${JSON.stringify(tablet.read().raised)}`);
    const unlit = tablet.marks.find((m) => !m.lamp && m.ly > 10.5 && m.ly < 12.5);
    click(tablet.place(unlit.id)); run(0.3);
    ok(flight.target === null && tablet.up, `an unlit star (${unlit.name}) was chosen, or the tablet fell: ${flight.target?.id}, ${tablet.up}`);
    click(tablet.place('sirius')); run(0.6);
    ok(flight.target?.id === 'sirius' && !tablet.up && tablet.read().raised < 0.1, `pressed Sirius: target ${flight.target?.id}, raised ${tablet.read().raised}`);
    click(lens()); run(0.5); click(tablet.place('alpha-centauri')); run(0.3);
    ok(flight.target?.id === 'alpha-centauri' && !tablet.up, 'pressing another lit star changes the choice');
    // The ring on it is how far she will jump, on the chart's own scale.
    click(lens()); run(1.5);
    const rim = Math.max(tuning.cabin.chartLy, tuning.ship.maxJumpLy + 1), sirius = tablet.marks.find((m) => m.id === 'sirius');
    near(tablet.read().ring / Math.hypot(sirius.x, sirius.y), Math.min(flight.ship.readings.rangeLy, rim) / stars.get('Sirius').ly, 0.01, 'the ring, against Sirius, as her range is to its distance');
    // A second press on the lens lets it fall, and changes nothing.
    click(lens()); run(0.3);
    ok(!tablet.up && flight.target?.id === 'alpha-centauri', 'a second press on the lens should let it fall');
    // By keyboard, reached with Tab: arrows go through the lit stars, nearest first, and Enter sets.
    const el = cabin.parts.tablet.element, press = (key) => { el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); run(0.1); };
    press('ArrowRight');
    ok(tablet.up && tablet.read().picked === 'barnards-star' && flight.target?.id === 'alpha-centauri', `arrow right from Alpha Centauri marks ${tablet.read().picked}, and sets nothing yet`);
    press('Enter');
    ok(flight.target?.id === 'barnards-star' && !tablet.up, `Enter should set it: ${flight.target?.id}`);
    // It is not there to be raised in a jump.
    flight.phase = 'jumping'; tablet.raise(true); ok(!tablet.up, 'it should stay down in a jump'); flight.phase = 'cruise';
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
    ok(cabin.sight.read().locked, 'the ring on the glass should say she is lined up');
    refusedAs(2, 'not charged');
    cabin.parts.charge.press();
    ok(ship.controls.charge === true, 'the charge switch should set the ship charging');
    run(7);
    const ready = state().locks;
    ok(ready.length === 3 && ready.every((l) => l > 0.5), `all three lamps by the lever should be lit when ready: ${ready}`);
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
    // Home, this far out on what is left in the tank, is refused on the fuel's own lamp: she must skim first.
    ok(cabin.home() === 'fuel', 'home should be refused for want of fuel'); run(0.3);
    ok(flight.target === null && state().refused[3] && state().refused.filter(Boolean).length === 1 && state().lamps.fuel > 0.5, `home without the fuel for it: target ${flight.target?.id}, lamps ${state().refused}, the fuel lamp ${state().lamps.fuel}`);
    // With a full tank it sets her course for the Sun.
    ship.state.fuel = 1; run(1.8);
    cabin.home(); run(0.3);
    ok(flight.target?.id === 'sun', `home should aim for the Sun: ${flight.target?.id}`);
  });

  await test('Cabin: needles and lamps follow the ship, and everything lit dims with the bus', () => {
    const { cabin, ship } = seated(sunward(fresh())); // not in port, where she would mend
    run(1);
    const calm = cabin.state();
    // Nothing on the dash says that all is well: at rest every lamp on it is dark.
    ok(Object.keys(calm.lamps).length === 8 && Object.values(calm.lamps).every((l) => l < 0.05) && calm.locks.every((l) => l < 0.05), `at rest no lamp should be lit: ${JSON.stringify(calm.lamps)}, ${calm.locks}`);
    near(calm.fuel, 1, 0.03, 'the fuel needle, full');
    Object.assign(ship.state, { core: 0.9, frame: 0.9, skin: 1.5, fuel: 0.4, hull: 0.45 });
    run(1.5);
    const hot = cabin.state();
    near(hot.core, ship.readings.core, 0.04, 'thick heat needle against the core reading');
    near(hot.skin, ship.readings.skin, 0.06, 'thin heat needle against the skin reading');
    near(hot.fuel, ship.readings.fuel, 0.03, 'fuel needle'); near(hot.bus, ship.readings.bus, 0.05, 'power needle');
    near(hot.hull, ship.readings.hull, 0.04, 'hull needle');
    ok(hot.lamps.heat > 0.4 && hot.lamps.hull > 0.4 && hot.lamps.fuel < 0.05, `the heat and hull lamps should be lit, and the fuel's dark: ${JSON.stringify(hot.lamps)}`);
    Object.assign(ship.state, { battery: 0.04 });
    Object.assign(ship.controls, { cooling: true, stabiliser: true });
    run(1.5);
    const sagged = cabin.state();
    near(sagged.bus, ship.readings.bus, 0.05, 'the power needle against the bus'); near(cabin.left.read().load, ship.readings.load, 0.06, 'the load, in the left bay');
    ok(ship.readings.bus > 0.02 && ship.readings.bus < 0.4 && sagged.power < 0.45 && sagged.lit < hot.lit - 0.25, `bus ${ship.readings.bus}: lamp power ${sagged.power}, dial light ${hot.lit} then ${sagged.lit}`);
    ok(cabin.parts.cooling.state === 1 && cabin.parts.stabiliser.state === 1, 'switches should move to match the ship');
    return `lamp power ${sagged.power.toFixed(2)} at bus ${ship.readings.bus.toFixed(2)}`;
  });

  await test('Cabin: speed, height and the ball tell the truth, near a star, near a world and between them', () => {
    const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false } })), { flight } = c, read = () => c.state(), at = (h) => Math.log(h / 0.03) / Math.log(1000);
    const place = (o) => { Object.assign(flight, { turning: [0, 0, 0], ...o }); flight.ship.controls.throttle = 0; };
    const look = (way, up) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...way), new THREE.Vector3(...up))).toArray();
    const over = (h, way, up, v) => { for (let i = 0; i < 90; i++) { place({ at: [0, 1 + h, 0], velocity: v, heading: look(way, up) }); run(1 / 60); } return read(); };
    // Level, wings level: sky above, the pole of the ball straight up, and the height its own.
    const level = over(4, [0, 0, -1], [0, 1, 0], [0, 0, -0.9]);
    ok(level.down && level.sky[1] > 0.99, `level: ${level.sky}`); near(level.height, at(4), 0.02, 'height'); near(level.speed, 0.9 / 1.5 / 1.2, 0.03, 'speed'); near(level.asked, 0, 0.02, 'nothing asked of the engine');
    // Nose down, more of what is below shows; rolled right, the sky leans left, as it does in the window.
    const dive = over(4, [0, -0.6, -0.8], [0, 1, 0], [0, 0, -0.9]); ok(dive.sky[2] < -0.5, `nose down, the sky goes over the back: ${dive.sky}`);
    const lift = over(4, [0, 0.6, -0.8], [0, 1, 0], [0, 0, -0.9]); ok(lift.sky[2] > 0.5, `nose up, it comes to the front: ${lift.sky}`);
    const rolled = over(4, [0, 0, -1], [0.7, 0.7, 0], [0, 0, -0.9]); ok(rolled.sky[0] < -0.6, `right side down, the sky leans left: ${rolled.sky}`);
    // Falling, the thin needle runs ahead of the thick one.
    const sinking = over(4, [0, 0, -1], [0, 1, 0], [0, -0.8, 0]); ok(sinking.soon < sinking.height - 0.05, `sinking: ${sinking.soon} under ${sinking.height}`);
    // Far from anything, and crossing: no ball, and the card counts seconds.
    place({ at: [0, 400, 0], velocity: [0, 0, -1], skim: { height: 400, depth: 0, closing: 0 } }); run(1); ok(!read().down && read().over === null, 'nothing below out there');
    const to = flight.toWorld(flight.worlds.find((w) => w.id === 'saturn')).direction; place({ heading: look(to, [0, 1, 0]) }); ok(flight.cross(true) === null, 'crossing'); flight.ship.controls.throttle = 1; run(6);
    ok(Math.abs(read().seconds - flight.toWorld(flight.worlds.find((w) => w.id === 'saturn')).seconds) < 0.5 && read().speed > 0, `seconds: ${read().seconds}`);
    // Beside Saturn: the ice light comes on before the ice does.
    const saturn = flight.worlds.find((w) => w.id === 'saturn'), { pole } = saturn.facts, out = unit([pole[1], -pole[0], 0]);
    place({ crossing: null, beside: saturn, pass: { id: 'saturn', frames: [], taking: 0, low: false, height: 1, depth: 0, closing: 0 }, at: out.map((v, i) => v * 1.8 + pole[i] * 1.2), velocity: pole.map((v) => -v * 0.3) }); run(0.5);
    ok(flight.iceAhead.seconds > 2.5 && flight.iceAhead.seconds < 4 && read().lamps.ice > 0.4, `ice in ${flight.iceAhead.seconds} s, its light at ${read().lamps.ice}`);
    place({ velocity: pole.map((v) => v * 0.3) }); run(1.5); ok(!flight.iceAhead && read().lamps.ice < 0.1, 'and goes out when she turns away');
    ok(read().down, 'and Saturn is what is below');
  });

  await test('Cabin: the head turns left and right and comes back, with the forward window still in the corner of the eye', () => {
    const { cabin } = seated();
    stage.pointer = { x: 0, y: 0 }; // the head's own small movement follows the mouse; put it back in the middle
    run(1);
    const yaw = () => new THREE.Euler().setFromQuaternion(stage.camera.quaternion, 'YXZ').y * deg;
    near(yaw(), 0, 1.5, 'looking forward');
    const seen = (x, y, z) => new THREE.Vector3(x, y, z).project(stage.camera);
    for (const [way, sign] of [['left', 1], ['right', -1]]) {
      cabin.gaze(way);
      run(0.25);
      ok(Math.abs(yaw()) > 12, `a quarter of a second after looking ${way} the head has turned only ${yaw().toFixed(1)}°`);
      run(1.0);
      near(yaw(), sign * tuning.cabin.lookDegrees, 1.5, `settled looking ${way}`);
      const pane = seen(-sign * 6.2, 1.5, -13.4); // the outer half of the forward window's pane on that side
      ok(Math.abs(pane.x) < 1 && Math.abs(pane.y) < 1 && pane.z < 1, `looking ${way}, the forward window has left the view: ${pane.x.toFixed(2)}`);
      cabin.gaze('forward');
      run(1.0);
      near(yaw(), 0, 1.5, `back from ${way} within a second`);
    }
  });

  await test('Looking forward, the glass is three quarters of the screen’s height, on a wide screen and on a phone, and over half of everything in view', () => {
    const room = stage.holder, was = [room.style.width, room.style.height], lines = [];
    /** How much of the picture is glass: of all of it, and of its height up the middle. Whatever the cabin paints is not glass. */
    const glass = () => {
      stage.step(1 / 60, true);
      const t = stage.inker.target, w = t.width, h = t.height, px = new Uint8Array(w * h * 4), col = Math.floor(w / 2);
      stage.renderer.readRenderTargetPixels(t, 0, 0, w, h, px);
      let all = 0, mid = 0;
      for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] < 255) all++;
      for (let y = 0; y < h; y++) if (px[(y * w + col) * 4 + 3] < 255) mid++;
      return { area: all / (w * h), height: mid / h };
    };
    try {
      for (const [w, h] of [[1920, 1080], [1280, 720], [844, 390]]) {
        room.style.width = `${w}px`; room.style.height = `${h}px`; stage.resize();
        seated(); stage.pointer = { x: 0, y: 0 }; run(1);
        const { area, height } = glass();
        lines.push(`${w}×${h}: ${(100 * height).toFixed(0)}% of the height, ${(100 * area).toFixed(0)}% of the picture`);
        ok(height > 0.745 && height < 0.86, `the glass should be about three quarters of the height: ${lines.at(-1)}`);
        ok(area > 0.5, `ribs, posts and dash should leave half the picture or more to the glass, with the bays at its sides: ${lines.at(-1)}`);
      }
    } finally { [room.style.width, room.style.height] = was; stage.resize(); }
    return lines.join('; ');
  });

  await test('No teaching text in the cabin: nothing is printed in it but short engraved names, the log and the clock’s numerals', () => {
    const NAMES = ['FUEL', 'E', 'F', 'HEAT', 'HULL', 'POWER', 'SKIN', 'CORE', 'COOLING', 'STEADY', 'DRIVE', 'BUS', 'LOAD', 'SOUND', 'STRAIN', 'SPEED', 'SECONDS', 'HEIGHT', '.1', 'LOW', 'ICE', 'FLARE', 'REC', 'CROSS', 'COOL', 'CHARGE', 'COURSE', 'ALIGN', 'READY', 'DRIVE COIL', 'COOLING FINS', 'GYRO', 'CAMERA FILTERS', 'CAMERA', 'UT', '▼', '▲', 'POWER TO', 'ENGINE', 'FILM', 'RECORDINGS'];
    stage.pointer = { x: 0, y: 0 };
    const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false } })), seen = new Set();
    for (const raised of [false, true]) {
      c.tablet.raise(raised); c.flight.choose(raised ? 'sirius' : null); run(0.6);
      const sheet = c.tablet.read().words, named = c.sight.read().called;
      for (const print of c.look.print) {
        const words = (print.words ?? []).map((w) => w.text);
        if (print.words === sheet || words.includes('SHIP’S LOG') || (words.length === 2 && !words[0])) continue; // the tablet is where teaching lives; the log is a book
        if (words.length === 1 && words[0] === named) continue; // the star's own name, on the glass beside its mark
        for (const text of words.filter(Boolean)) { ok(NAMES.includes(text) || /^\d{1,2}$/.test(text), `'${text}' is printed in the cabin`); seen.add(text); }
      }
    }
    for (const text of ['FUEL', 'HEAT', 'HULL', 'SPEED', 'HEIGHT']) ok(seen.has(text), `the forward dash should still name ${text}`);
    return `${seen.size} different marks: ${[...seen].join(' ')}`;
  });

  await test('The spare power goes where the selector says, and the ship is different for it: the engine as ever, or cooler, or a better film, but never all three', () => {
    // The ship by herself, first.
    const settle = (feed) => { const flight = new Flight({ ship: new Ship({ seed: 2 }), stars, seed: 2 }); flight.ship.controls.feed = feed; for (let i = 0; i < 600; i++) flight.ship.step(1 / 120); return flight.ship; };
    const engine = settle('engine'), cool = settle('cooling'), film = settle('film');
    ok(engine.push === 1 && cool.push < 0.6 && film.push < 0.6, `push: ${engine.push}, ${cool.push}, ${film.push}`);
    const hot = (ship) => { Object.assign(ship.state, { core: 0.7, frame: 0.7, skin: 0.1, battery: 1 }); ship.controls.cooling = true; for (let i = 0; i < 1200; i++) ship.step(1 / 120); return ship.readings.core; };
    ok(hot(cool) < hot(engine) - 0.05, 'fed, the pumps cool her sooner');
    // It is not there at once: half a second after the switch it is still on its way.
    const ship = settle('engine'); ship.controls.feed = 'film'; for (let i = 0; i < 30; i++) ship.step(1 / 120); ok(ship.push < 0.95 && ship.push > 0.65, `a quarter of a second on: ${ship.push}`);
    const back = Ship.load(JSON.parse(JSON.stringify(film.save()))); ok(back.controls.feed === 'film' && Math.abs(back.push - film.push) < 1e-9, 'and it is kept in a saved game');
    // Then in the cabin, by key and by hand, and told on the dash.
    const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false } })), key = (type) => document.body.dispatchEvent(new KeyboardEvent(type, { key: 'v', bubbles: true }));
    run(1); ok(c.left.read().feed === 0 && c.left.read().shares[0] > 0.8, 'it begins with the engine');
    key('keydown'); key('keyup'); run(2); ok(c.ship.controls.feed === 'cooling' && c.left.read().feed === 1 && c.left.read().shares[1] > 0.8 && c.left.read().shares[0] < 0.2, `V: ${c.ship.controls.feed}, ${c.left.read().shares}`);
    c.gaze('left', true); run(0.2); const p = stage.hands.project(c.parts.feed.body); mouse('pointerdown', p); run(0.1); mouse('pointerup', p); run(0.4);
    ok(c.ship.controls.feed === 'film', `a press turns it on: ${c.ship.controls.feed}`); c.gaze('forward', true);
  });

  await test('What she has found is there to be seen: a can for each world aboard, the film with true pictures in it, and in port the rack empties into the book', () => {
    const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false } })), { flight, right, ledger } = c, [mars, jupiter] = ['mars', 'jupiter'].map((id) => flight.worlds.find((w) => w.id === id));
    run(0.5); ok(right.read().cans.length === 0 && right.read().film.of === null, 'a new ship has nothing');
    /** Low over a world, going round it over its daylit side. */
    const low = (world, seconds) => {
      const sun = unit(world.at.map((v) => -v)), { pole } = world.facts, side = unit([pole[1] * sun[2] - pole[2] * sun[1], pole[2] * sun[0] - pole[0] * sun[2], pole[0] * sun[1] - pole[1] * sun[0]]);
      flight.pass = { id: world.id, frames: [], taking: 0, low: false, height: 1, depth: 0, closing: 0 };
      for (let t = 0; t < seconds; t += 1 / 30) { const a = -0.7 + t * 0.5, up = sun.map((v, i) => v * Math.cos(a) + side[i] * Math.sin(a)); Object.assign(flight, { beside: world, crossing: null, port: false, away: true, at: up.map((v) => v * 1.3), velocity: side.map((v, i) => (v * Math.cos(a) - sun[i] * Math.sin(a)) * 0.6), turning: [0, 0, 0] }); run(1 / 30); }
    };
    low(mars, 3); const film = right.read().film;
    ok(film.of === 'mars' && film.count >= 3 && film.taken >= film.count - 1 && right.read().caption[0] === 'MARS', `the film: ${JSON.stringify(film)}`);
    // Not a drawing: the picture is of Mars, so it is red, and of Jupiter it is not.
    const colour = () => { const t = right.film.target, w = t.width / 4, px = new Uint8Array(w * w * 4); stage.renderer.readRenderTargetPixels(t, w, t.height - w, w, w, px); let r = 0, b = 0; for (let i = 0; i < px.length; i += 4) { r += px[i]; b += px[i + 2]; } return { r: r / (w * w), ratio: r / b }; };
    const red = colour(); ok(red.r > 60 && red.ratio > 2, `Mars: ${JSON.stringify(red)}`);
    flight.at = flight.at.map((v) => v * 3); run(0.3); run(1);
    ok(right.read().cans.length === 1 && right.read().cans[0].of === 'mars' && right.read().cans[0].best > 0, `a can of Mars: ${JSON.stringify(right.read().cans)}`);
    low(jupiter, 3); ok(right.read().film.of === 'jupiter' && right.read().caption[1] === 'CLOUDS IMAGINED', 'the next pass is a new film'); const pale = colour(); ok(pale.r > 60 && pale.ratio < red.ratio * 0.75, `Jupiter: ${JSON.stringify(pale)}`);
    flight.at = flight.at.map((v) => v * 3); run(1.3); ok(right.read().cans.map((k) => k.of).join() === 'mars,jupiter', 'and another can');
    // Ashore: the ledger hears that she is in port, the wells empty, and the book has them.
    const ashore = begin(stars, { ship: flight.ship.save(), flight: flight.save(), log: [], ledger: ledger.save() }, 1); ok(Object.keys(ashore.ledger.aboard).length === 2, 'they are kept in a saved game');
    Object.assign(ledger, { ashore: { ...ledger.aboard }, aboard: {} }); run(1.5);
    ok(right.read().cans.length === 0 && c.parts.log.describe().includes('Mars, safe ashore'), `in port: ${JSON.stringify(right.read().cans)}, ${c.parts.log.describe()}`);
  });

  await test('Leaving the cabin frees everything it made', () => {
    const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures, ${stage.shelf.children.length} controls`; };
    const visit = () => { const { cabin } = seated(); for (const way of ['left', 'right', 'forward']) { cabin.gaze(way, true); run(0.1, true); } };
    visit(); stage.leave();
    const first = count();
    for (let i = 0; i < 3; i++) visit();
    stage.leave();
    ok(count() === first, `after one visit ${first}; after four ${count()}`);
    return first;
  });
}
