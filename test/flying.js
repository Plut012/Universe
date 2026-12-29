// Proves the game: that a star stays in the forward glass while you skim it, that the ship is easy to
// hold and hard to lose, that the card alone gets a stranger to a star and home by keys or by mouse,
// that nothing is lost by closing the page, and that the ship sounds as it should.
import * as THREE from 'three';
import { glassShows } from '../src/cabin/shell.js';
import { fromSeat, noseInCabin, seatView } from '../src/cabin/seat.js';
import { begin, game, packed } from '../src/game.js';
import { Guide } from '../src/guide.js';
import { forget, recall, remember } from '../src/keep.js';
import { Ship } from '../src/ship/ship.js';
import { ShipSound } from '../src/ship-sound.js';
import { Sound } from '../src/sound.js';
import { Flight } from '../src/world/flight.js';
import { cross, dot, plus, size, times, turned, unit } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { arrive, dive, GOOD, GREEDY, jumpTo, pass, steer } from './pilots.js';

const RAD = Math.PI / 180, f = (v, n = 2) => v.toFixed(n);

/** Whether any of the star's edge can be seen through the forward glass, and how much of the glass the star fills. */
export function inGlass(flight) {
  const view = seatView(flight.view), to = fromSeat(view.star.direction, view), edge = Math.asin(Math.min(1, 1 / view.star.distance));
  const u = unit(cross(to, Math.abs(to[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(to, u);
  let limb = false, seen = 0, all = 0;
  for (let i = 0; i < 120 && !limb; i++) { const a = (i / 60) * Math.PI; limb = glassShows(plus(times(to, Math.cos(edge)), plus(times(u, Math.cos(a)), v, Math.sin(a)), Math.sin(edge))); }
  for (let y = -4; y <= 18; y += 1) for (let x = -34; x <= 34; x += 2) { const d = unit([Math.tan(x * RAD), Math.tan(y * RAD), -1]); if (glassShows(d)) { all++; if (dot(d, to) > Math.cos(edge)) seen++; } }
  return { limb, fills: seen / all };
}

export async function flyingTests({ test, ok, near, stars, stage, run }) {
  const at = (id, state = {}, seed = 7) => { const flight = arrive(stars, id, { seed }); Object.assign(flight.ship.state, id === 'sun' ? { fuel: 0.3 } : {}, state); flight.ship.step(1 / 120); return flight; };
  /** Puts a ship over a star, nose `above` degrees over its edge, rolled by `roll` degrees, sitting still. */
  const over = (id, distance, { above = 0, roll = 0, state = {} } = {}) => {
    const flight = at(id, state), up = [0, 1, 0], nose = (Math.asin(1 / distance) + above * RAD);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(0, -Math.cos(nose), -Math.sin(nose)), new THREE.Vector3(...up));
    const q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll * RAD));
    Object.assign(flight, { at: times(up, distance), velocity: [0, 0, 0], turning: [0, 0, 0], heading: q.toArray() });
    return flight;
  };
  const roll = (flight) => { const [x, y, z, w] = flight.heading, d = turned(flight.view.star.direction, [-x, -y, -z, w]); return Math.atan2(d[0], -d[1]) / RAD; };

  // --- The star in the glass -------------------------------------------------------------------------

  await test('Through a good pilot’s skim the star’s edge is in the forward glass, and the star fills much of it', () => {
    const lines = [];
    for (const id of ['sirius', 'barnards-star', 'sun', 'alpha-centauri', 'uv-ceti']) {
      let ticks = 0, limbs = 0, level = 0, fills = 0;
      dive(at(id), { ...GOOD, watch: (t, flight) => {
        if (flight.ship.readings.fuelFlow < 0.1 || flight.phase !== 'cruise') return;
        const g = inGlass(flight);
        ticks++; limbs += g.limb; fills += g.fills; level += Math.abs(roll(flight)) < 20;
      } });
      lines.push(`${id}: edge in the glass ${f((100 * limbs) / ticks, 0)}% of ${f(ticks / 30, 0)} s, star fills ${f((100 * fills) / ticks, 0)}% of it, upright ${f((100 * level) / ticks, 0)}%`);
      ok(ticks > 200 && limbs / ticks > 0.75, lines.at(-1));
      ok(fills / ticks > 0.25, lines.at(-1));
      ok(level / ticks > 0.85, lines.at(-1));
    }
    return lines.join('\n      ');
  });

  await test('She rolls by herself until the star is under the keel, slowly, and leaves you alone in open space', () => {
    const flight = over('sirius', 2.4, { roll: 170 });
    flight.ship.controls.throttle = 0.4;
    ok(Math.abs(roll(flight)) > 160, `should begin upside down: ${f(roll(flight), 0)}°`);
    let fastest = 0, last = roll(flight);
    const seconds = pass(flight, () => Math.abs(roll(flight)) < 10, () => { const now = roll(flight), step = Math.abs(((now - last + 540) % 360) - 180); fastest = Math.max(fastest, step * 30); last = now; }, 30);
    ok(seconds > 2.5 && seconds < 12, `took ${f(seconds, 1)} s to come upright`);
    ok(fastest < 60, `rolled at up to ${f(fastest, 0)}° a second`);
    const far = over('sirius', 9, { above: 40, roll: 90 });
    pass(far, (t) => t > 5);
    near(roll(far), roll(over('sirius', 9, { above: 40, roll: 90 })), 12, 'roll after five seconds far out');
    // Left alone where a jump puts her, she is still there after ten minutes.
    const left = at('sirius'); pass(left, (t) => t > 10); const parked = left.view.star.distance; pass(left, (t) => t > 600, () => {}, 700);
    near(left.view.star.distance, parked, 0.4, 'radii from Sirius after ten minutes with nobody at the stick');
    return `upright in ${f(seconds, 1)} s, never faster than ${f(fastest, 0)}° a second`;
  });

  await test('Hands off with the edge in the ring she holds her height; under it she sinks, over it she climbs', () => {
    const lines = [];
    for (const [id, distance] of [['sirius', 2.1], ['barnards-star', 1.3], ['sun', 1.6], ['uv-ceti', 1.35]]) {
      const after = (above, seconds) => {
        const flight = over(id, distance, { above, state: { fuel: 0.4 } });
        Object.assign(flight.ship.controls, { throttle: 0.75, stabiliser: true });
        // A steady hand on the stick keeps the nose where it was put, unless it was put on the edge.
        pass(flight, (t) => t > seconds, () => { if (above) flight.ship.controls.pitch = Math.max(-1, Math.min(1, (above - flight.skim.above) / 6)); });
        return (flight.view.star.distance - 1) / (distance - 1);
      };
      const held = after(0, 12), under = after(-10, 6), up = after(15, 6);
      lines.push(`${id} at ${distance}: held to ${f(held)} of its height for 12 s; 10° under, ${f(under)} after 6 s; 15° over, ${f(up)}`);
      ok(held > 0.75 && held < 1.3, lines.at(-1));
      ok(under < 0.85 && up > 1.25, lines.at(-1));
    }
    // It is the keel that carries her nose round, not the settling: without that, it still keeps to the edge.
    const was = tuning.flight.settle;
    tuning.flight.settle = 0;
    try {
      const flight = over('sirius', 2.1, { state: { fuel: 0.4 } });
      Object.assign(flight.ship.controls, { throttle: 0.75, stabiliser: true });
      let round = 0, last = unit(flight.at), off = 0;
      pass(flight, (t) => t > 12, () => { const now = unit(flight.at); round += Math.acos(Math.min(1, dot(now, last))) / RAD; last = now; off = Math.max(off, Math.abs(flight.skim.above)); });
      ok(round > 60 && off < 12, `flew ${f(round, 0)}° round the star with the nose up to ${f(off, 0)}° from its edge`);
      lines.push(`with no settling, ${f(round, 0)}° round Sirius and never more than ${f(off, 0)}° from its edge`);
    } finally { tuning.flight.settle = was; }
    return lines.join('\n      ');
  });

  await test('Pointing at the dark and opening the throttle always gets away, from any attitude', () => {
    const lines = [];
    for (const [id, distance] of [['sirius', 1.9], ['barnards-star', 1.2]]) for (const tilt of [0, 120, 180]) {
      const flight = over(id, distance, { above: -5, roll: tilt, state: { fuel: 0.9 } });
      flight.ship.controls.throttle = 1;
      let tripped = false;
      flight.ship.on('tripped', () => (tripped = true));
      const seconds = pass(flight, () => flight.view.star.distance > 5, () => steer(flight, times(flight.view.star.direction, -1)), 60);
      ok(!tripped && seconds < 30, `${id} rolled ${tilt}°: ${f(seconds, 0)} s, ${tripped ? 'tripped' : 'whole'}`);
      lines.push(f(seconds, 0));
    }
    return `seconds to 5 radii: ${lines.join(', ')}`;
  });

  await test('Close to a target she settles on it by herself; farther off she does not, and the stick always wins', () => {
    const lined = (off) => {
      const flight = new Flight({ ship: new Ship({ seed: 3 }), stars, seed: 3 });
      flight.choose('sirius');
      const way = unit(plus(flight.target.position, flight.system.position, -1)), aside = unit(cross(way, [0, 1, 0]));
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...plus(times(way, Math.cos(off * RAD)), aside, Math.sin(off * RAD))), new THREE.Vector3(0, 1, 0));
      Object.assign(flight, { heading: new THREE.Quaternion().setFromRotationMatrix(m).toArray(), turning: [0, 0, 0] });
      return flight;
    };
    const close = lined(8), far = lined(40), pushed = lined(5);
    near(close.offTarget, 8, 0.01, 'degrees off to begin with');
    pass(close, (t) => t > 5); pass(far, (t) => t > 5);
    pushed.ship.controls.yaw = 1;
    pass(pushed, (t) => t > 2);
    ok(close.offTarget < 1, `from 8° off, ${f(close.offTarget)}° after five seconds`);
    near(far.offTarget, 40, 1, 'from 40° off nothing should happen by itself');
    ok(pushed.offTarget > 25, `held hard over she should turn away: ${f(pushed.offTarget)}°`);
  });

  // --- Keeping ------------------------------------------------------------------------------------------

  await test('A flight comes back from being saved exactly as it was: resting, diving, thrown clear, mid-jump and under tow', () => {
    const cases = {
      resting: () => at('sun'),
      diving: () => { const x = at('uv-ceti'); dive(x, { ...GOOD, leave: (r, t) => t > 14 }); return over('uv-ceti', 1.4); },
      'thrown clear': () => { const x = at('barnards-star'); dive(x, { ...GREEDY, watch: () => {} }); return x; },
      'early in a jump': () => { const x = at('sirius', { fuel: 1 }); jumpAway(x); pass(x, () => x.phaseT > 0.3); return x; },
      'late in a jump': () => { const x = at('sirius', { fuel: 1 }); jumpAway(x); pass(x, () => x.phaseT > 0.7); return x; },
      'under tow': () => { const x = at('wolf-359', { fuel: 0 }); pass(x, () => x.phase === 'towed' && x.phaseT > 0.6); return x; },
    };
    function jumpAway(x) {
      Object.assign(x.ship.controls, { charge: true });
      x.choose('sun');
      const way = unit(times(x.system.position, -1));
      pass(x, () => x.offTarget < 1.5 && x.ship.readings.charge === 1, () => steer(x, way), 60);
      ok(x.goHome() === null, 'should jump');
    }
    for (const [name, make] of Object.entries(cases)) {
      const flight = make(), data = JSON.parse(JSON.stringify({ ship: flight.ship.save(), flight: flight.save() }));
      const twin = Flight.load(data.flight, { ship: Ship.load(data.ship), stars });
      ok(JSON.stringify(twin.view) === JSON.stringify(flight.view), `${name}: a different view after loading`);
      for (const x of [flight, twin]) { Object.assign(x.ship.controls, { throttle: 0.5, yaw: 0.2 }); pass(x, (t) => t > 25); }
      ok(JSON.stringify(twin.view) === JSON.stringify(flight.view) && JSON.stringify(twin.ship.save()) === JSON.stringify(flight.ship.save()), `${name}: went a different way within 25 seconds`);
    }
    return Object.keys(cases).join(', ');
  });

  await test('A game left mid-jump or mid-dive is still there, log and all; a spoiled save is a new game, not a crash', () => {
    const was = localStorage.getItem('space-console.game'), warn = console.warn, warned = [];
    try {
      const world = begin(stars, null, 5);
      Object.assign(world.ship.state, { charge: 1 });
      jumpTo(world.flight, 'alpha-centauri');
      world.log.push({ name: 'Alpha Centauri', ly: 4.32 });
      dive(world.flight, { ...GOOD, leave: (r, t) => t > 12 });
      ok(remember(packed(world, { sound: false, invert: true })), 'the browser should store it');
      const saved = recall(), again = begin(stars, saved, 99);
      ok(again.resumed && again.flight.system.id === 'alpha-centauri' && again.log.length === 2, 'place and log');
      near(again.ship.readings.fuel, world.ship.readings.fuel, 1e-9, 'fuel');
      ok(JSON.stringify(again.flight.view) === JSON.stringify(world.flight.view) && saved.habits.invert === true, 'the view and the habits');
      const older = recall(); delete older.flight.aiming; older.guide = { trips: 2, leaving: true };
      ok(begin(stars, older, 99).resumed, 'a game saved before task 06 should still open');
      console.warn = (m) => warned.push(m);
      for (const spoil of [(d) => delete d.flight.at, (d) => (d.flight.system = 'nowhere'), (d) => (d.flight.heading = [null, 0, 0, 1]), (d) => (d.flight.phase = 'jumping'), (d) => (d.ship = {})]) {
        const bad = recall(); spoil(bad);
        const fresh = begin(stars, bad, 3);
        ok(!fresh.resumed && fresh.flight.system.id === 'sun' && fresh.ship.readings.fuel === 1, `a spoiled save gave ${fresh.flight.system.id}`);
      }
      localStorage.setItem('space-console.game', '{half a');
      ok(recall() === null, 'unreadable');
      forget();
      ok(recall() === null, 'forgotten');
    } finally { console.warn = warn; if (was === null) localStorage.removeItem('space-console.game'); else localStorage.setItem('space-console.game', was); }
    ok(warned.length === 5, `each spoiled save should be mentioned in the console: ${warned.length}`);
  });

  // --- The card -------------------------------------------------------------------------------------------

  await test('The card names trouble as it happens: a flare, heat, being thrown clear, a tow', () => {
    const seen = (flight, during) => { const guide = new Guide(flight), ids = new Set(); flight.ship.on('tripped', () => {}); during((dt = 1 / 30) => { const s = guide.step(dt); ids.add(s.id); return s; }); guide.dispose(); return ids; };
    const hot = at('sirius'), a = seen({ ship: hot.ship, flight: hot }, (look) => { dive(hot, { ...GREEDY, watch: () => look() }); pass(hot, (t) => t > 3, () => look()); });
    for (const id of ['skim', 'hot', 'leave', 'thrown']) ok(a.has(id), `greedy at Sirius should have been told '${id}': ${[...a]}`);
    const flares = over('uv-ceti', 1.5), b = seen({ ship: flares.ship, flight: flares }, (look) => { flares.nextFlare = 6; flares.ship.controls.throttle = 0.7; pass(flares, (t) => t > 5, () => look()); });
    ok(b.has('flare'), `a gathering flare: ${[...b]}`);
    const dry = at('wolf-359', { fuel: 0 }), c = seen({ ship: dry.ship, flight: dry }, (look) => pass(dry, () => dry.system.id === 'sun', () => look()));
    ok(c.has('tow'), `a tow: ${[...c]}`);
    // Home with a tank too empty to go anywhere: the Sun is a star like any other.
    const empty = at('sun', { fuel: 0.2 }), d = seen({ ship: empty.ship, flight: empty }, (look) => { look(); dive(empty, { ...GOOD, watch: () => look() }); pass(empty, (t) => t > 25, () => look()); });
    ok(d.has('approach') && d.has('skim') && d.has('pick'), `low on fuel at home: ${[...d]}`);
  });

  // --- The real game, by real events -----------------------------------------------------------------------

  const D = (v) => v / RAD;
  const key = (k, down = true) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true }));
  const mouse = (type, p) => stage.canvas.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true }));
  const seat = (options = {}) => { stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false, invert: false }, ...options })); run(0.2); return c; };
  const click = (p) => { mouse('pointerdown', p); run(0.1); mouse('pointerup', p); run(0.1); };
  /** Two ways of doing the same few things. Neither touches the simulation. */
  const hands = {
    keys: (c) => {
      const held = new Set(), hold = (list) => { for (const k of [...held]) if (!list.includes(k)) { key(k, false); held.delete(k); } for (const k of list) if (!held.has(k)) { key(k); held.add(k); } };
      const tap = (k) => { hold([]); key(k); run(0.1); key(k, false); run(0.2); };
      return {
        push: (x, y) => hold([x > 0.3 && 'ArrowRight', x < -0.3 && 'ArrowLeft', y > 0.3 && 'ArrowUp', y < -0.3 && 'ArrowDown'].filter(Boolean)),
        throttle: (v) => { for (let i = 0; i < 40 && Math.abs(c.ship.controls.throttle - v) > 0.05; i++) { hold([v > c.ship.controls.throttle ? 'w' : 's']); run(1 / 30); } hold([]); },
        choose: (id) => { for (let i = 0; i < 12 && c.flight.target?.id !== id; i++) tap('t'); }, charge: () => tap('c'), lever: () => tap(' '), home: () => tap('h'),
      };
    },
    mouse: (c) => {
      const from = { x: 0, y: 0 }; let holding = false;
      const box = () => stage.canvas.getBoundingClientRect();
      const up = () => { if (holding) { mouse('pointerup', from); holding = false; } };
      const drag = (grip, to) => { up(); const a = stage.hands.project(grip); mouse('pointerdown', a); for (let i = 1; i <= 8; i++) { mouse('pointermove', { x: a.x + (to.x * i) / 8, y: a.y + (to.y * i) / 8 }); run(1 / 30); } mouse('pointerup', { x: a.x + to.x, y: a.y + to.y }); run(0.1); };
      return {
        push: (x, y) => {
          if (!x && !y) return up();
          if (!holding) { const b = box(); Object.assign(from, { x: b.left + b.width * 0.6, y: b.top + b.height * 0.28 }); mouse('pointerdown', from); holding = true; }
          mouse('pointermove', { x: from.x + x * 150, y: from.y - y * 150 });
        },
        throttle: (v) => { const h = c.parts.throttle, now = h.spring.value, p = (k) => { h.pose(k); return stage.hands.project(h.grip); }, a = p(0), b = p(1); h.pose(now); const k = v - c.ship.controls.throttle; drag(h.grip, { x: (b.x - a.x) * k, y: (b.y - a.y) * k }); },
        choose: (id) => { up(); click(c.forward.chart.place(id)); }, charge: () => { up(); click(stage.hands.project(c.parts.charge.grip)); },
        lever: () => drag(c.parts.lever.grip, { x: -10, y: -150 }), home: () => { up(); click(stage.hands.project(c.parts.homeKey.body)); },
      };
    },
  };
  const clip = (v) => Math.max(-1, Math.min(1, v));
  /** A stranger who does what the card says and looks at nothing but the glass and the card. */
  function follow(c, hand, star, limit = 260) {
    const { flight, ship } = c, told = [], aimed = (way) => { const [x, y, z, w] = flight.heading, l = turned(way, [-x, -y, -z, w]), off = D(Math.acos(clip(-l[2]))), k = Math.hypot(l[0], l[1]) || 1; return [(l[0] / k) * off, (l[1] / k) * off]; };
    const nudge = (v, slack, full) => (Math.abs(v) > slack ? clip(v / full) : 0);
    let away = false, t = 0;
    for (; t < limit; t += 1 / 15) {
      const step = c.forward.step, r = ship.readings;
      if (step.title !== told.at(-1)?.title) told.push({ title: step.title, id: step.id, t });
      if (flight.phase !== 'cruise') { hand.push(0, 0); away = true; }
      else if (away && flight.system.id === 'sun') break;
      else if (step.id === 'pick') hand.choose(star);
      else if (step.id === 'turn') { const [x, y] = aimed(flight.view.aim); hand.push(nudge(x, 3, 16), nudge(y, 3, 16)); }
      else if (step.id === 'charge') { hand.push(0, 0); hand.charge(); }
      else if (step.id === 'hold') hand.push(0, 0);
      else if (step.id === 'pull') hand.lever();
      else if (step.id === 'approach') { if (ship.controls.throttle < 0.7) hand.throttle(0.75); const [x, y] = aimed(flight.view.star.direction); hand.push(nudge(x, 4, 14), nudge(y, 4, 14)); }
      else if (step.id === 'edge' || step.id === 'skim') { if (ship.controls.throttle < 0.6) hand.throttle(0.75); hand.push(0, nudge(-5 - flight.skim.above, 3, 10)); }
      else if (['full', 'hot', 'leave', 'flare'].includes(step.id)) { if (ship.controls.throttle < 0.9) hand.throttle(1); hand.push(0, flight.skim.above < 25 ? 1 : 0); }
      else if (step.id === 'cool') { if (flight.view.star.distance > 7 && ship.controls.throttle > 0.1) hand.throttle(0); else hand.push(0, 0); }
      else if (step.id === 'home') hand.home();
      ok(r.hull > 0.2, 'the hull should survive a careful stranger');
      run(1 / 15);
    }
    hand.push(0, 0);
    return { told, seconds: t };
  }

  for (const [how, star] of [['keys', 'sirius'], ['mouse', 'alpha-centauri']]) {
    await test(`A stranger who only follows the card goes from the Sun to a star, skims it and comes home, by ${how} alone`, () => {
      const c = seat(), heard = [];
      for (const e of ['tripped', 'scorched']) c.ship.on(e, () => heard.push(e));
      let most = 0;
      const { step } = c.flight; c.flight.step = (dt) => { step.call(c.flight, dt); if (c.flight.system.id === star) most = Math.max(most, c.ship.readings.fuel); };
      const { told, seconds } = follow(c, hands[how](c), star), ids = told.map((s) => s.id);
      ok(c.flight.system.id === 'sun' && c.guide.state.trips === 1, `ended at ${c.flight.system.id} after ${f(seconds, 0)} s: ${ids}`);
      for (const id of ['pick', 'turn', 'charge', 'hold', 'pull', 'jump', 'approach', 'skim', 'home']) ok(ids.includes(id), `the card never said '${id}': ${ids}`);
      ok(!heard.includes('tripped') && most > 0.55, `thrown clear, or little fuel: ${heard}, ${f(most)}`);
      ok(c.log.map((e) => e.name).join() === `Sun,${c.flight.systems.get(star).name},Sun`, `the log: ${c.log.map((e) => e.name)}`);
      return `${f(seconds, 0)} s, filled to ${f(most)}. ${told.map((s) => s.title).join(' / ')}`;
    });
  }

  await test('Dragging on the glass steers; pressing any part of the cabin never does; keys steer even after a click on the chart', () => {
    const c = seat(), stick = () => Math.hypot(c.ship.controls.pitch, c.ship.controls.yaw), b = stage.canvas.getBoundingClientRect(), glass = { x: b.left + b.width * 0.62, y: b.top + b.height * 0.2 };
    mouse('pointerdown', glass); run(0.2);
    ok(stick() === 0, 'a press alone should not turn her');
    mouse('pointermove', { x: glass.x + 140, y: glass.y - 60 }); run(0.5);
    ok(c.ship.controls.yaw > 0.5 && c.ship.controls.pitch > 0.05, `right and up: yaw ${c.ship.controls.yaw}, pitch ${c.ship.controls.pitch}`);
    c.gaze('left'); run(0.8);
    ok(c.ship.controls.yaw > 0.5, 'looking aside should not take the stick out of your hand');
    c.gaze('forward'); run(0.8);
    mouse('pointerup', glass); run(0.7);
    ok(stick() === 0, 'let go, the stick centres');
    for (const [name, part] of [['throttle', c.parts.throttle.grip], ['charge', c.parts.charge.grip], ['lever', c.parts.lever.grip], ['sign', c.parts.signLeft.body], ['HOME', c.parts.homeKey.body], ['chart', c.forward.chart.glass]]) {
      const p = stage.hands.project(part);
      mouse('pointerdown', p); mouse('pointermove', { x: p.x + 60, y: p.y - 40 }); run(0.3);
      ok(stick() === 0, `dragging from the ${name} steered her`);
      mouse('pointerup', p); run(0.3);
      c.gaze('forward', true); c.ship.controls.throttle = 0; run(0.2);
    }
    click(c.forward.chart.place('sirius'));
    ok(c.flight.target?.id === 'sirius', 'Sirius chosen');
    key('ArrowRight'); run(0.4);
    ok(c.flight.target?.id === 'sirius' && c.ship.controls.yaw > 0.8, `the arrow key should steer, not step the chart: ${c.flight.target?.id}, yaw ${c.ship.controls.yaw}`);
    key('ArrowRight', false); run(0.5);
    // Reached with Tab, though, the chart keeps its arrows.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    c.parts.chart.element.blur(); c.parts.chart.element.focus();
    c.parts.chart.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); run(0.2);
    ok(c.flight.target?.id !== 'sirius' && stick() === 0, 'with the keyboard on the chart, arrows step through the stars');
  });

  await test('Looking aside: a tap stays, a held key or sign is a glance that comes back', () => {
    const c = seat();
    key('q'); run(0.1); key('q', false); run(0.5);
    ok(c.looking === 'left', `tapped Q: ${c.looking}`);
    key('e'); run(0.1); key('e', false);
    ok(c.looking === 'forward', 'E comes back');
    key('e'); run(1); ok(c.looking === 'right', 'held E'); key('e', false);
    ok(c.looking === 'forward', 'let go after a second, the head comes back');
    run(1);
    const sign = () => stage.hands.project(c.parts.signLeft.body);
    click(sign()); run(1); ok(c.looking === 'left', `the SHIP sign: ${c.looking}`);
    click(sign()); run(1); ok(c.looking === 'forward', `the same sign, now FLY: ${c.looking}`);
    const p = sign(); mouse('pointerdown', p); run(1); ok(c.looking === 'left', 'held sign'); mouse('pointerup', p); run(0.1); ok(c.looking === 'forward', 'let go');
  });

  await test('The sight: ring on the nose, diamond on the target when the glass shows it, an arrow the right way when it does not', () => {
    const c = seat(), { flight } = c, read = () => c.sight.read();
    flight.choose('sirius'); run(0.2);
    const way = () => { const [x, y, z, w] = flight.heading; return turned(flight.view.aim, [-x, -y, -z, w]); };
    const turnTo = (deg) => { const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0))); flight.heading = q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -deg * RAD)).toArray(); flight.turning = [0, 0, 0]; run(1 / 60); };
    turnTo(0.5); ok(read().mark && !read().arrow && read().locked, `lined up: ${JSON.stringify(read())}`);
    turnTo(18); ok(read().mark && !read().arrow && !read().locked, `18° off, still in the glass: ${JSON.stringify(read())}`);
    turnTo(-100); ok(!read().mark && read().arrow && way()[0] > 0 && read().pointing > 0.7, `off the right shoulder: ${JSON.stringify(read())}`);
    turnTo(100); ok(!read().mark && read().arrow && way()[0] < 0 && read().pointing < -0.7, `behind the left shoulder: ${JSON.stringify(read())}`);
    const n = noseInCabin();
    near(D(Math.asin(n[1])), tuning.cabin.seatDegrees, 1e-6, 'the nose, degrees above the seat’s line of sight');
    ok(glassShows(n), 'the ring must be on the glass');
    flight.turning = [0, 0, 0];
    const ahead = fromSeat(turned([0, 0, -1], flight.heading), seatView(flight.view));
    ok(dot(ahead, n) > 0.99999, `the ring is not where the nose is: nose at ${ahead.map((v) => f(v))}, ring at ${n.map((v) => f(v))}`);
  });

  await test('In a dive the cabin is seen by the star: blue and hard-lit at Sirius, ember red at Barnard’s Star, and by her own warm lamp in the dark', () => {
    const c = seat(), { flight } = c, u = c.look.shared, lines = [];
    const tints = () => ({ shade: u.uShadeTint.value.clone(), key: u.uKeyTint.value.clone(), from: u.uKeyDirection.value.clone() });
    const say = (what, t) => lines.push(`${what}: shade ${t.shade.toArray().map((v) => f(v))}, key ${t.key.toArray().map((v) => f(v))} from ${t.from.toArray().map((v) => f(v))}`);
    /** Sits her still over the star she is at, nose on its edge. */
    const hang = (distance) => {
      const nose = Math.asin(1 / distance), m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(0, -Math.cos(nose), -Math.sin(nose)), new THREE.Vector3(0, 1, 0));
      Object.assign(flight, { at: [0, distance, 0], velocity: [0, 0, 0], turning: [0, 0, 0], heading: new THREE.Quaternion().setFromRotationMatrix(m).toArray() });
      flight.step(1 / 120); flight.step = () => {}; run(0.6); delete flight.step;
      return tints();
    };
    const home = tints(); say('at rest', home);
    ok(home.key.r > home.key.b && home.shade.b > home.shade.r && home.from.z > 0.5, lines.at(-1));
    jumpTo(flight, 'sirius');
    const sirius = hang(2.15); say('Sirius', sirius);
    ok(sirius.shade.b > 1.5 * sirius.shade.r && sirius.key.b >= sirius.key.r, lines.at(-1));
    ok(sirius.from.y > 0.5 && sirius.from.z < 0, `Sirius’s glare should come down through the canopy from ahead: ${lines.at(-1)}`);
    // The ring is how you steer, so it must read against a star too bright to look at.
    const gl = stage.renderer.getContext(), n = new THREE.Vector3(...noseInCabin()).multiplyScalar(40).add(stage.camera.position).project(stage.camera);
    const [cx, cy] = [(n.x + 1) / 2 * stage.canvas.width, (n.y + 1) / 2 * stage.canvas.height], perDegree = stage.canvas.height / stage.camera.fov, px = new Uint8Array(4);
    stage.step(1 / 60, true);
    let dark = 0, most = 0;
    for (let r = 2.5 * perDegree; r < 5.5 * perDegree; r++) {
      gl.readPixels(Math.round(cx + r * 0.7071), Math.round(cy + r * 0.7071), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const lightness = px[0] + px[1] + px[2];
      most = Math.max(most, lightness); if (lightness < 330) dark++;
    }
    ok(most > 600 && dark / perDegree > 0.12, `the ring’s line should be ${f(0.12)}° of dark on white: ${f(dark / perDegree)}° dark, brightest ${most}`);
    lines.push(`the ring’s dark line on Sirius is ${f(dark / perDegree)}° wide`);
    Object.assign(flight.ship.state, { fuel: 0.95, charge: 1 }); flight.ship.step(1 / 120);
    jumpTo(flight, 'sun'); jumpTo(flight, 'barnards-star');
    const ember = hang(1.23); say('Barnard’s Star', ember);
    ok(ember.shade.r > 2.5 * ember.shade.b && ember.shade.r > 0.15, lines.at(-1));
    ok(ember.from.y < 0.2, `an ember has no glare overhead; its light comes from where it is: ${lines.at(-1)}`);
    const out = hang(9); say('9 radii out', out);
    ok(out.key.r > out.key.b && out.from.z > 0.5 && out.shade.r < ember.shade.r * 0.75, lines.at(-1));
    return lines.join('\n      ');
  });

  await test('Ten jumps and ten more leave nothing behind, nobody comes out at a star flat out, and leaving the game frees everything', () => {
    const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures`; };
    const flown = (jumps) => {
      const c = seat(), { flight, ship } = c, counts = [];
      c.pilot.update = () => {};
      for (let i = 0; i < jumps; i++) {
        Object.assign(ship.state, { fuel: 1, charge: 1, core: 0.1, frame: 0.1, battery: 1, hull: 1 }); ship.controls.charge = true; ship.step(1 / 120);
        const to = flight.system.id === 'sun' ? ['sirius', 'barnards-star', 'alpha-centauri'][(i / 2) % 3 | 0] : 'sun';
        flight.choose(to);
        flight.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0))).toArray();
        ship.controls.throttle = 1;
        ok(flight.pullLever() === null, `jump ${i + 1} to ${to}`);
        for (let n = 0; n < 40; n++) stage.step(0.25, n % 5 === 0);
        ok(flight.system.id === to, `should be at ${to}`);
        ok(ship.controls.throttle === 0, 'the throttle should have closed itself for the jump');
        counts.push(count());
      }
      return counts;
    };
    const counts = flown(21); // the first few make things that are kept: companions, loops of fire, an arrow on the glass
    ok(counts[20] === counts[10], `after eleven jumps ${counts[10]}, after twenty-one ${counts[20]}`);
    stage.leave(); const first = count(), listening = stage.shelf.children.length;
    flown(1); stage.leave();
    ok(count() === first && listening === 0, `after one game ${first}, after two ${count()}`);
    return `${counts[20]} in flight; ${first} afterwards`;
  });

  // --- Sound -----------------------------------------------------------------------------------------------

  await test('Sound: heard when it should be, never clipped or shrill, lower when the bus sags, silent when switched off', async () => {
    const RATE = 24000;
    /** Plays `seconds` of a flight into memory. `each(t)` is called ten times a second. */
    async function heard(flight, seconds, each = () => {}, on = true) {
      const context = new OfflineAudioContext(1, RATE * seconds, RATE), sound = new Sound(), noise = new ShipSound(sound, { ship: flight.ship, flight });
      sound.on = on; sound.start(context); sound.master.gain.value = on ? 0.8 : 0;
      for (let t = 0; t < seconds - 0.05; t += 0.1) context.suspend(t).then(() => { each(t, flight); flight.step(0.1); noise.update(0.1); context.resume(); });
      const d = (await context.startRendering()).getChannelData(0).subarray(RATE); // the first second is everything fading up
      noise.dispose();
      let peak = 0, sum = 0, high = 0, low1 = 0, low2 = 0;
      const k = 1 - Math.exp((-2 * Math.PI * 2000) / RATE);
      for (let i = 0; i < d.length; i++) {
        peak = Math.max(peak, Math.abs(d[i])); sum += d[i] ** 2;
        low1 += (d[i] - low1) * k; low2 += (low1 - low2) * k; high += (d[i] - low2) ** 2;
      }
      /** How much of the sound is a tone of about this pitch. */
      const tone = (hz) => { let most = 0; for (let at = hz - 1; at <= hz + 1; at += 0.25) { let re = 0, im = 0; for (let i = 0; i < d.length; i++) { const a = (2 * Math.PI * at * i) / RATE; re += d[i] * Math.cos(a); im += d[i] * Math.sin(a); } most = Math.max(most, re * re + im * im); } return most / (sum || 1) / d.length; };
      return { peak, loud: Math.sqrt(sum / d.length), high: high / (sum || 1), tone };
    }
    const says = {}, note = (name, h) => { says[name] = h; ok(h.peak < 0.98, `${name} clips: ${h.peak}`); ok(h.high < 0.12, `${name}: ${f(100 * h.high)}% of its energy is above 2,000 Hz`); return h; };
    const rest = note('at rest', await heard(at('sun'), 5));
    ok(rest.loud > 0.01, `at rest there should be a hum: ${f(rest.loud, 4)}`);
    const flat = at('sun'); const sagged = note('sagging', await heard(flat, 5, () => { flat.ship.state.battery = 0.12; }));
    ok(rest.tone(52) > 0.05 && sagged.tone(52) < rest.tone(52) * 0.2, `a sagging bus should drag the hum down off its 52 Hz: ${f(rest.tone(52), 3)} of the sound, then ${f(sagged.tone(52), 3)}`);
    const charging = at('sun'); charging.ship.controls.charge = true;
    ok(note('charging', await heard(charging, 8)).loud > rest.loud * 1.1, 'charging should be louder than rest');
    const low = at('sirius'); const skim = over('sirius', 1.9, { above: -3 }); Object.assign(skim.ship.controls, { throttle: 0.8 });
    ok(note('skimming', await heard(skim, 8)).loud > rest.loud * 1.8, `gas over the hull should be plain to hear: ${f(says.skimming.loud, 3)} against ${f(rest.loud, 3)}`);
    const trip = over('barnards-star', 1.06, { above: -20 }); trip.ship.controls.throttle = 1;
    note('thrown clear', await heard(trip, 8));
    low.ship.state.fuel = 1; Object.assign(low.ship.state, { charge: 1 }); low.ship.controls.charge = true; low.ship.step(1 / 120); low.choose('sun');
    low.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...low.view.aim), new THREE.Vector3(0, 1, 0))).toArray();
    ok(low.pullLever() === null, 'should jump');
    note('a jump', await heard(low, 6));
    ok(says['a jump'].loud > rest.loud * 1.8, 'a jump should be loud');
    const after = await heard(low, 3); // just arrived
    const off = await heard(over('sirius', 1.9), 3, () => {}, false);
    ok(off.peak === 0, `switched off, there is still ${off.peak}`);
    return `${Object.entries(says).map(([k, h]) => `${k} ${f(h.loud, 3)} (peak ${f(h.peak)}, ${f(100 * h.high, 1)}% above 2 kHz)`).join('; ')}; after arriving ${f(after.loud, 3)}`;
  });
  stage.leave();
}
