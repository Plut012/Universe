// Proves what the first two reviews asked for: that the controls do what a hand expects, that a pause
// stops everything, and that the card and the lamps never give bad advice.
import * as THREE from 'three';
import { game } from '../src/game.js';
import { Guide } from '../src/guide.js';
import { Ship } from '../src/ship/ship.js';
import { Sound } from '../src/sound.js';
import { Flight } from '../src/world/flight.js';
import { tuning } from '../src/tuning.js';
import { arrive, dive, GOOD, GREEDY, obey, pass } from './pilots.js';

const RAD = Math.PI / 180, f = (v, n = 1) => v.toFixed(n);

export async function handsAndCard({ test, ok, near, stars, stage, run }) {
  const key = (k, down = true, more = {}) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true, ...more }));
  const pointer = (type, p, kind = 'mouse') => stage.canvas.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 1, pointerType: kind, button: 0, bubbles: true }));
  const seat = (options = {}) => { stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false, invert: false }, ...options })); run(0.2); return c; };
  const glass = () => { const b = stage.canvas.getBoundingClientRect(); return { x: b.left + b.width * 0.6, y: b.top + b.height * 0.25 }; };
  const spot = (o) => stage.hands.project(o);
  /** Points the nose `off` degrees from the target, so that the target lies towards (x, y) of it on the glass. */
  const aside = (flight, off, x, y) => {
    const aim = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0)));
    const n = Math.hypot(x, y), heading = aim.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-y / n, x / n, 0), off * RAD)).toArray();
    Object.assign(flight, { heading, turning: [0, 0, 0], velocity: [0, 0, 0] });
  };

  // --- Lining up ---------------------------------------------------------------------------------------

  const arrows = (x, y, down) => { if (x) key(x > 0 ? 'ArrowRight' : 'ArrowLeft', down); if (y) key(y > 0 ? 'ArrowUp' : 'ArrowDown', down); };
  const drags = (kind) => { const to = (x, y) => { const p = glass(); return { x: p.x + x * 170, y: p.y - y * 170 }; }; return { on: (x, y) => { pointer('pointerdown', glass(), kind); pointer('pointermove', to(x, y), kind); }, off: (x, y) => pointer('pointerup', to(x, y), kind) }; };
  const ways = { keys: { on: (x, y) => arrows(x, y, true), off: (x, y) => arrows(x, y, false) }, mouse: drags('mouse'), touch: drags('touch') };

  await test('Let go a fifth of a second late, from any side, by keys, mouse or finger, and her target still comes to rest in the ring', () => {
    const { flight } = seat(), ring = tuning.flight.alignedDegrees, lines = [];
    flight.choose('sirius');
    for (const [how, hand] of Object.entries(ways)) {
      let farthest = 0, worst = 0;
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
        aside(flight, 60, x, y); run(1 / 60);
        hand.on(x, y);
        for (let i = 0; i < 400 && flight.offTarget > ring; i++) run(1 / 60);
        run(0.2); hand.off(x, y);
        for (let i = 0; i < 210; i++) { run(1 / 60); farthest = Math.max(farthest, flight.offTarget); }
        worst = Math.max(worst, flight.offTarget);
      }
      lines.push(`${how}: ran on ${f(farthest)}° past at most, came to rest ${f(worst)}° off`);
      ok(farthest > 10, `${how}: she should still coast like something heavy: ${f(farthest)}°`);
      ok(worst < 1, lines.at(-1));
    }
    return lines.join('; ');
  });

  await test('Turning away from a target is never sticky, however gently, and the edge of a star keeps its own, smaller hold', () => {
    const { flight, ship } = seat(), { settleDegrees } = tuning.flight, off = () => flight.offTarget;
    flight.choose('sirius');
    // A tap away, from dead on target: she drifts to a stop and stays where she was put.
    aside(flight, 0.1, 1, 0); run(1 / 60);
    key('ArrowRight'); run(0.25); key('ArrowRight', false); run(1);
    const put = off(); run(4);
    ok(put > 3 && put < settleDegrees && Math.abs(off() - put) < 0.5, `turned ${f(put)}° away and let go; four seconds later ${f(off())}° off`);
    // One nudge back towards it, and she settles again.
    key('ArrowLeft'); run(0.15); key('ArrowLeft', false); run(4);
    ok(off() < 0.5, `nudged back towards it: ${f(off())}°`);
    // The lightest lean of the stick the other way still turns her away.
    aside(flight, 10, 1, 0); // the target is 10 degrees to the right
    const p = glass(); pointer('pointerdown', p); pointer('pointermove', { x: p.x - 28, y: p.y }); run(4);
    const { yaw } = ship.controls, leaned = off();
    pointer('pointerup', p); run(0.5);
    ok(yaw < 0 && yaw > -0.12 && leaned > 13, `leaning ${f(yaw, 2)} away for four seconds went from 10° to ${f(leaned)}°`);
    // Choosing it again asks for it again.
    aside(flight, 0.1, 1, 0); key('ArrowRight'); run(0.25); key('ArrowRight', false); run(1);
    flight.choose('sirius'); run(4);
    ok(off() < 0.5, `chosen again: ${f(off())}°`);
    // Hands off over a star: the nose is drawn to the edge from 10 degrees above it, and left alone from 17.
    const drawn = (above) => {
      const low = arrive(stars, 'sirius'), nose = Math.asin(1 / 2.1) + above * RAD;
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(0, -Math.cos(nose), -Math.sin(nose)), new THREE.Vector3(0, 1, 0));
      Object.assign(low, { at: [0, 2.1, 0], velocity: [0, 0, 0], turning: [0, 0, 0], heading: new THREE.Quaternion().setFromRotationMatrix(m).toArray() });
      low.ship.controls.stabiliser = true;
      let most = 0; pass(low, (t) => t > 0.3, () => { most = Math.min(most, low.turning[0]); });
      return -most;
    };
    const inside = drawn(10), outside = drawn(17);
    ok(inside > 0.05 && outside < inside * 0.35, `pulled to the edge at ${f(inside, 3)} from 10° over it, ${f(outside, 3)} from 17°`);
    return `stayed ${f(put)}° away; leaning ${f(-yaw * 100, 0)}% on the stick left it at ${f(leaned)}°`;
  });

  // --- The head, and what a press lands on ---------------------------------------------------------------

  await test('The head keeps still while a button or finger is down and while a mouse rests on a control, and a press lands on what was under the pointer', () => {
    const c = seat(), box = stage.canvas.getBoundingClientRect(), eye = () => new THREE.Vector2(stage.head.x.value, stage.head.y.value); // the head alone: the seat shakes and is pushed back too
    const slid = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    // It does follow the mouse, over the glass.
    pointer('pointermove', { x: box.left + 20, y: box.top + 20 }); run(1.5);
    const pace = (seconds) => { let most = 0, last = eye(); for (let i = 0; i < seconds * 60; i++) { run(1 / 60); const now = eye(); most = Math.max(most, now.distanceTo(last) * 60); last = now; } return most; };
    const there = eye(); pointer('pointermove', { x: box.right - 40, y: box.top + 20 }); const freely = pace(1.5);
    ok(there.distanceTo(eye()) > 0.4, 'the head should follow the mouse');
    // Cross the cabin to each control, stop on its very edge, and wait: it must still be there, and be what a press takes.
    const names = ['throttle', 'charge', 'lever', 'homeKey', 'signLeft', 'signRight'], drift = [];
    for (const name of names) {
      pointer('pointermove', { x: box.left + 30, y: box.top + 40 }); run(1.5);
      const part = c.parts[name];
      let at = null;
      for (let i = 0; i < 30; i++) { // a hand arriving, slowing as it gets there
        const p = spot(part.grip ?? part.body), k = 1 - (1 - (i + 1) / 30) ** 2, from = { x: box.left + 30, y: box.top + 40 };
        at = { x: from.x + (p.x - from.x) * k, y: from.y + (p.y - from.y) * k };
        pointer('pointermove', at); run(1 / 60);
      }
      while (stage.hands.pick(at.x + 1, at.y) === part) at.x += 1; // to the last pixel of it
      pointer('pointermove', at);
      const before = spot(part.body);
      run(1.5);
      drift.push(slid(before, spot(part.body)));
      ok(drift.at(-1) < 6, `${name} slid ${f(drift.at(-1))} px from under a resting mouse`);
      pointer('pointerdown', at);
      const taken = [...stage.hands.held.values()][0], held = eye();
      ok(taken === part, `a press on the edge of ${name} took ${taken?.name}`);
      // Held down and dragged about, nothing moves.
      if (name === 'throttle') { pointer('pointermove', { x: at.x - 200, y: at.y }); run(0.5); ok(eye().distanceTo(held) === 0, `the head moved ${eye().distanceTo(held)} during a drag`); }
      stage.hands.letGo(); pointer('pointerup', at); c.gaze('forward', true); c.flight.choose(null);
    }
    // A mouse flung straight on to the edge of something, with the head still on its way there.
    for (const name of ['lever', 'charge', 'homeKey']) {
      const part = c.parts[name], corner = { x: box.left + 20, y: box.top + 20 };
      pointer('pointermove', corner); run(1.5);
      const at = spot(part.grip ?? part.body); while (stage.hands.pick(at.x, at.y + 1) === part) at.y += 1;
      pointer('pointermove', at); run(1.5); pointer('pointerdown', at);
      const taken = [...stage.hands.held.values()][0]; stage.hands.letGo(); pointer('pointerup', at); c.gaze('forward', true); c.flight.choose(null); c.ship.controls.charge = false;
      ok(taken === part, `flung on to the edge of ${name}, a press took ${taken?.name}`);
    }
    // Let go after a long drag on the glass: it catches up, gently.
    pointer('pointermove', { x: box.left + 40, y: box.top + 60 }); run(1.5);
    pointer('pointerdown', { x: box.left + 200, y: box.top + 60 }); run(0.1);
    const from = eye(); pointer('pointermove', { x: box.right - 40, y: box.top + 60 }); run(1);
    ok(eye().distanceTo(from) === 0, 'still, while steering by the glass');
    pointer('pointerup', { x: box.right - 40, y: box.top + 60 });
    const fastest = pace(4);
    ok(eye().distanceTo(from) > 0.4 && fastest < freely * 0.7, `caught up ${f(eye().distanceTo(from), 2)} at up to ${f(fastest, 2)} a second, against ${f(freely, 2)} when following freely`);
    return `slid at most ${f(Math.max(...drift))} px under a resting mouse; caught up at up to ${f(fastest, 2)} a second, against ${f(freely, 2)} when following freely`;
  });

  // --- The throttle ----------------------------------------------------------------------------------------

  await test('The whole throttle slot takes a press or a drag, by mouse or finger, both ends take hold, and 0 shuts it', () => {
    const c = seat(), h = c.parts.throttle, open = () => c.ship.controls.throttle, set = (v) => { c.ship.controls.throttle = v; run(0.6); };
    const place = (v) => { const now = h.spring.value; h.pose(v); const p = spot(h.grip); h.pose(now); return p; };
    let a, b; const along = (v) => { a = place(0); b = place(1); return { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v }; }; // looked up afresh: an open throttle pushes the seat back
    for (const kind of ['mouse', 'touch']) {
      for (const v of [0.35, 0.6, 0.85]) { set(0); const p = along(v); pointer('pointerdown', p, kind); run(0.1); pointer('pointerup', p, kind); near(open(), v, 0.05, `${kind}: a press ${v} of the way up`); run(0.6); near(h.spring.value, open(), 0.01, 'and the handle goes there'); }
      // Taken by the head, it does not jump; and it follows from there.
      set(0.5); along(0); const head = spot(h.head); pointer('pointerdown', head, kind); run(0.1); near(open(), 0.5, 1e-9, `${kind}: taking hold of the handle`);
      const by = { x: (b.x - a.x) * 0.3, y: (b.y - a.y) * 0.3 }; pointer('pointermove', { x: head.x + by.x, y: head.y + by.y }, kind); run(0.1); near(open(), 0.8, 0.02, 'dragged three tenths up');
      pointer('pointermove', { x: head.x + by.x * 1.55, y: head.y + by.y * 1.55 }, kind); run(0.1); ok(open() === 1, `near the top is all the way: ${open()}`);
      pointer('pointermove', { x: head.x - by.x * 1.55, y: head.y - by.y * 1.55 }, kind); run(0.1); ok(open() === 0, `near the bottom is shut: ${open()}`);
      pointer('pointerup', head, kind);
    }
    set(0.8); key('0'); run(0.1); key('0', false); ok(open() === 0, `0 should shut the throttle: ${open()}`);
    stage.canvas.dispatchEvent(new WheelEvent('wheel', { clientX: glass().x, clientY: glass().y, deltaY: -100, bubbles: true, cancelable: true })); ok(open() > 0.05, 'the wheel over the glass opens it');
    return `the slot is ${f(Math.hypot(b.x - a.x, b.y - a.y), 0)} px long here`;
  });

  // --- Pausing: the real page ---------------------------------------------------------------------------------

  await test('Paused by the menu or by P, nothing at all moves or sounds, no key gets through, and going on carries on from there', async () => {
    const was = localStorage.getItem('space-console.game'), frame = Object.assign(document.createElement('iframe'), { src: '../index.html', style: 'width:960px;height:540px' });
    try {
      localStorage.removeItem('space-console.game');
      document.body.append(frame);
      const page = frame.contentWindow, until = performance.now() + 20000;
      while (!page.game && performance.now() < until) await new Promise((r) => setTimeout(r, 50));
      const { stage: s, pause } = page.game, doc = page.document, $ = (id) => doc.getElementById(id), c = s.cockpit, { ship, flight } = c;
      s.frozen = true; s.canvas.setPointerCapture = () => {};
      const go = (seconds) => { for (let i = 0; i < seconds * 60; i++) s.step(1 / 60, false); };
      const press = (k, down = true, repeat = false) => doc.body.dispatchEvent(new page.KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, repeat, bubbles: true, cancelable: true }));
      const point = (type, p) => s.canvas.dispatchEvent(new page.PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true }));
      const everything = () => JSON.stringify({ ship: ship.save(), flight: flight.save(), guide: c.guide.save(), looking: c.state().turned, eye: s.camera.matrixWorld.elements, at: s.time });
      go(3); // past the slow start
      const calls = []; s.sound.context = { currentTime: 0, resume: () => calls.push('on'), suspend: () => calls.push('off'), close: () => {} }; s.sound.master = { gain: { cancelScheduledValues() {}, setTargetAtTime: (v) => calls.push(v) } }; s.sound.on = true; c.noise.update = () => {};
      const calm = $('paused').hidden && !$('cabin').inert && !s.paused;
      ok(calm, 'it should not begin paused');

      // The menu, opened in the middle of a turn with the throttle opening and a finger on the charge switch.
      press('w'); press('ArrowRight'); go(0.5);
      const grip = s.hands.project(c.parts.charge.grip); point('pointerdown', grip); go(0.05);
      ok(ship.controls.yaw > 0.9 && ship.controls.throttle > 0.2, 'turning, throttle opening');
      $('menu').click();
      ok(!$('drawer').hidden && !$('paused').hidden && $('paused').textContent.includes('Paused') && $('cabin').inert && s.paused, 'the menu is open, and a sign says it is paused');
      await new Promise((r) => setTimeout(r, 150));
      ok(calls.includes(0) && calls.at(-1) === 'off', `the sound should fade and stop: ${calls}`);
      go(0.1); const still = everything();
      for (const k of ['t', 'h', 'c', ' ', 'z', 'q', 'ArrowLeft', 's', 'm']) press(k);
      go(5);
      ok(everything() === still, `something moved or answered while paused:\n${still.slice(0, 400)}\n${everything().slice(0, 400)}`);
      s.sound.setOn(true); ok(calls.at(-1) === 0 || calls.at(-1) === 'off', `sound switched on while paused must wait: ${calls}`);

      // Going on, with W, the arrow and the left key still held: their repeats must do nothing until pressed afresh.
      const open = ship.controls.throttle, before = [...flight.heading]; calls.length = 0;
      $('menu').click();
      ok($('drawer').hidden && $('paused').hidden && !$('cabin').inert && !s.paused, 'shut, it goes on');
      ok(calls.includes('on') && calls.includes(0.8), `and the sound comes back: ${calls}`);
      s.step(1 / 60, false);
      const jolt = 2 * Math.acos(Math.min(1, Math.abs(before.reduce((t, v, i) => t + v * flight.heading[i], 0)))) / RAD;
      ok(jolt < 0.6, `the first frame turned her ${f(jolt, 2)}°`);
      for (let i = 0; i < 30; i++) { for (const k of ['w', 'ArrowRight']) press(k, true, true); go(1 / 30); }
      near(ship.controls.throttle, open, 1e-9, 'throttle, with W held since before the pause');
      ok(Math.abs(ship.controls.yaw) < 0.01 && flight.target === null && flight.phase === 'cruise' && ship.controls.charge === false && c.parts.lever.state === 0, `a held key or a half-pressed switch went off: yaw ${ship.controls.yaw}, charging ${ship.controls.charge}`);
      for (const k of ['w', 'ArrowRight', 'ArrowLeft', 's']) press(k, false);
      press('w'); go(0.5); press('w', false); ok(ship.controls.throttle > open + 0.2, 'pressed afresh, W works');

      // P, and the ways back.
      press('p'); press('p', false); ok(s.paused && !$('paused').hidden && $('drawer').hidden, 'P pauses, without the menu');
      go(0.1); const quiet = everything(); go(2); ok(everything() === quiet, 'and holds everything');
      press('p'); press('p', false); ok(!s.paused && $('paused').hidden, 'P goes on');
      press('p'); press('p', false); $('paused').click(); ok(!s.paused, 'a press on the sign goes on');
      $('menu').click(); press('Escape'); press('Escape', false); ok(!s.paused && $('drawer').hidden, 'Esc shuts the menu and goes on');
      press('p'); press('p', false); $('menu').click(); $('menu').click(); ok(s.paused && !$('paused').hidden, 'paused by P, opening and shutting the menu leaves it paused');
      pause.goOn();
      const keys = $('keys').textContent; for (const word of ['Wheel', 'throttle shut', 'pause']) ok(keys.includes(word), `the menu's list of keys should mention '${word}'`);
      $('menu').click(); $('over').click(); $('over').click(); ok(!s.paused && s.cockpit !== c, 'starting over goes on at once, with a new ship');
      s.sound.context = null;
    } finally { frame.remove(); await new Promise((r) => setTimeout(r, 100)); if (was === null) localStorage.removeItem('space-console.game'); else localStorage.setItem('space-console.game', was); }
  });

  await test('Sound held for two reasons comes back only when both are gone', async () => {
    const sound = new Sound(), calls = []; let gain = null;
    sound.context = { currentTime: 0, resume: () => calls.push('on'), suspend: () => calls.push('off') }; sound.master = { gain: { cancelScheduledValues() {}, setTargetAtTime: (v) => { gain = v; } } };
    sound.setOn(true); ok(gain === 0.8, 'on');
    sound.hold('paused', true); sound.hold('hidden', true); sound.hold('hidden', false);
    await new Promise((r) => setTimeout(r, 120));
    ok(gain === 0 && calls.at(-1) === 'off', `coming back to a hidden, paused game: ${gain}, ${calls}`);
    sound.hold('paused', false); ok(gain === 0.8 && calls.at(-1) === 'on', 'and going on');
  });

  // --- The card ---------------------------------------------------------------------------------------------------

  /** One of every card the trips below bring up, warnings and all. */
  const everyCard = () => {
    const seen = new Map(), keep = (card) => seen.set(card.title + card.text, card);
    for (const [id, under, hull] of [['sirius', 0], ['sirius', 5, 0.15], ['barnards-star', 0], ['uv-ceti', 5]]) for (const touch of [false, true]) {
      const { flight, guide } = thrown(id, 9, touch, keep);
      if (hull) flight.ship.state.hull = hull;
      obey(flight, guide, { under, limit: 330, done: () => flight.system.id === 'sun' && flight.phase === 'cruise' }).said.forEach(keep);
      for (let i = 0; i < 60; i++) keep(guide.step(1 / 30));
    }
    return seen;
  };
  const NEAR = ['sirius', 'barnards-star', 'uv-ceti', 'alpha-centauri'];
  /** Dives greedily until thrown clear, with the card watching. */
  const thrown = (id, seed, touch = false, see = () => {}) => { const flight = arrive(stars, id, { seed }), guide = new Guide({ ship: flight.ship, flight, touch }); dive(flight, { ...GREEDY, watch: () => see(guide.step(1 / 30)) }); return { flight, guide }; };

  await test('Thrown clear, a bad pilot who does just what the card says cools first, is never sent in hot or thrown again, and gets home', () => {
    const lines = [];
    for (const id of NEAR) for (const [seed, under, hull] of [[7, 0], [8, 5], [9, 5, 0.15]]) {
      const { flight, guide } = thrown(id, seed), { ship } = flight;
      if (hull) ship.state.hull = hull;
      let again = 0, hottest = 0; ship.on('tripped', () => again++);
      const step = guide.step.bind(guide); guide.step = (dt) => { const card = step(dt); if (card.id === 'approach') hottest = Math.max(hottest, ship.state.core); return card; };
      const { said, seconds } = obey(flight, guide, { under, limit: 330, done: () => flight.system.id === 'sun' && flight.phase === 'cruise' }), ids = said.map((s) => s.id), what = `${id}, seed ${seed}${hull ? ', hull nearly gone' : ''}`;
      ok(flight.system.id === 'sun' && !guide.state.towed && !again, `${what}: ended at ${flight.system.id}, thrown clear ${again} more times, after ${f(seconds, 0)} s: ${said.map((s) => s.title).join(' / ').slice(0, 600)}`);
      const first = ids.find((k) => k !== 'thrown' && k !== 'out');
      ok(first === 'cool', `${what}: the first advice after being thrown clear was '${first}'`);
      ok(hottest < 0.45, `${what}: sent in with the core at ${f(hottest, 2)}`);
      const outs = ids.filter((k) => k === 'leave' || k === 'hot').length; ok(outs <= 3, `${what}: told to get out ${outs} times`);
      if (id === 'sirius') lines.push(`Sirius${hull ? ', hull nearly gone' : ''}: home in ${f(seconds, 0)} s by ${said.map((s) => s.title).join(' / ')}`);
    }
    return lines.join('\n      ');
  });

  await test('The card speaks up before the hull is hurt, with seconds to spare', () => {
    const lines = [];
    for (const id of ['barnards-star', 'uv-ceti']) {
      const flight = arrive(stars, id), { ship } = flight, guide = new Guide({ ship, flight });
      let told = null, over = null;
      ship.on('tripped', () => { over ??= ship.state.time; });
      dive(flight, { ...GREEDY, watch: () => { const card = guide.step(1 / 30); if (over === null && ['ease', 'leave'].includes(card.id)) told ??= { at: ship.state.time, hull: ship.readings.hull, title: card.title }; } });
      lines.push(`${id}: '${told?.title}' at ${f((told?.hull ?? 0) * 100, 0)}% of the hull, ${f(over - told?.at)} s before she was thrown clear`);
      ok(told && told.hull > 0.95 && over - told.at > 5, lines.at(-1));
    }
    return lines.join('; ');
  });

  await test('HOME, OR ONWARD is not taken back: heat still on its way in is counted first', () => {
    let dives = 0, sent = 0, hottest = 0;
    // Leaving at all sorts of moments, with the cooling on or forgotten: in some of these it used to change its mind within a second.
    for (const id of NEAR) for (const how of [{}, { cooling: false }, { throttle: 1 }]) for (const leave of [16, 20, 24, 28, 40]) {
      const flight = arrive(stars, id), guide = new Guide({ ship: flight.ship, flight }), ids = [];
      const look = () => { const card = guide.step(1 / 30); if (card.id !== ids.at(-1)) ids.push(card.id); if (ids.includes('home')) hottest = Math.max(hottest, flight.ship.readings.core); };
      dive(flight, { ...GOOD, ...how, leave: (r, t) => r.fuel > 0.995 || t > leave, watch: look });
      pass(flight, (t) => t > 60, look);
      const from = ids.indexOf('home');
      dives++;
      if (from < 0) continue; // left too soon to have the fuel for it
      ok(ids.slice(from).every((k) => k === 'home'), `${id}, leaving after ${leave} s, ${JSON.stringify(how)}: ${ids}`);
      sent++;
    }
    ok(hottest < 0.53, `told HOME, and then the core rose to ${f(hottest, 2)}`);
    ok(sent > dives * 0.7, `only ${sent} of ${dives} dives were told they may go home`);
    return `${dives} dives, ${sent} told HOME, none of them told otherwise afterwards; the core never passed ${f(hottest, 2)} after that`;
  });

  await test('ALL WELL is out while a flare gathers or strikes, and whenever the card is warning', () => {
    const c = seat(), { flight, ship, guide } = c, well = () => c.state().well, real = guide.step;
    run(1); ok(well() > 0.5, `at rest it is lit: ${f(well(), 2)}`);
    ship.step = () => {}; // so that only the flare and the card can put it out
    for (const flare of [0.02, 0.29, 1, 0.4]) { flight.step = () => { flight.flare = flare; }; run(1.5); ok(well() < 0.05 && Object.values(ship.warnings).every((l) => l === 'ok'), `with a flare at ${flare}: ${f(well(), 2)}`); flight.step = () => { flight.flare = 0; }; run(1); ok(well() > 0.5, 'and lit again after it'); }
    const kinds = new Map([...everyCard().values()].map((card) => [card.id, card])), lit = [], out = [];
    for (const card of kinds.values()) { guide.step = () => card; run(1.5); (well() > 0.4 ? lit : out).push(card.id); }
    // Too little fuel to go anywhere: the blind above the chart must not send her in while the card says to cool.
    ship.readings.fuel = ship.readings.rangeLy = ship.readings.rangeHomeLy = 0.01; flight.reach = () => [];
    for (const [id, sends] of [['cool', false], ['approach', true]]) { const card = kinds.get(id); guide.step = () => card; run(1); flight.choose(null); run(0.1); ok(c.forward.chart.says.includes('SKIM FOR FUEL') === sends, `with the card saying '${card.title}', the blind says '${c.forward.chart.says}'`); }
    guide.step = real;
    for (const id of ['thrown', 'leave', 'ease', 'hot', 'cool', 'flare']) ok(out.includes(id), `the card said '${id}' with ALL WELL lit. Lit: ${lit}; out: ${out}`);
    for (const id of ['skim', 'approach', 'home', 'turn']) ok(lit.includes(id), `'${id}' is no warning, yet ALL WELL was out`);
    return `lit for ${lit.join(', ')}; out for ${out.join(', ')}`;
  });

  await test('No card is cut off, for any star’s name, with keys or by touch, and nor is the name on the glass', () => {
    const c = seat(), { guide, flight } = c, real = guide.step, seen = everyCard();
    // Every card that names a star, for every star there is, and the ones that name keys as a finger sees them.
    const asked = (touch, id, more = {}) => { const x = new Flight({ ship: new Ship({ seed: 2 }), stars, seed: 2 }), g = new Guide({ ship: x.ship, flight: x, touch }); x.target = x.systems.get(id); Object.assign(x, more); const card = g.step(0); seen.set(card.title + card.text, card); return card; };
    const all = [...flight.systems.values()].filter((s) => s.id !== 'sun');
    for (const s of all) { for (const touch of [false, true]) ok(asked(touch, s.id).id === 'turn', 'should ask for a turn'); asked(false, s.id, { phase: 'jumping', trip: { from: flight.systems.get('sun'), to: s } }); }
    let smallest = 9, tightest = '';
    for (const card of seen.values()) {
      guide.step = () => card; run(1 / 60);
      const { words } = c.forward.typed;
      ok(words.map((w) => w.text).join(' ') === `${card.title} ${card.text}`, `the card shows '${words.map((w) => w.text).join(' ')}'`);
      for (const w of words) ok(w.left > 0.05 && w.right < 2.2 - 0.05 && w.bottom < 2.62 - 0.05, `'${w.text}' runs off the card '${card.title}': ${[w.left, w.right, w.bottom].map((v) => f(v, 2))}`);
      const x = words.at(-1).bottom; if (2.62 - x < smallest) { smallest = 2.62 - x; tightest = card.title; }
    }
    guide.step = real;
    for (const s of all) { flight.target = s; run(1 / 60); const { called, name } = c.sight.read(); ok(called === s.name.toUpperCase() && name.words.every((w) => w.left > 0 && w.right < name.width), `the glass cuts off ${called}`); }
    return `${seen.size} cards for ${all.length} systems; the fullest, '${tightest}', leaves ${f(smallest, 2)} of 2.62`;
  });

  await test('No label on a dial runs into another or under the bezel, and no screw covers one', () => {
    const c = seat(), dials = [...c.look.print].filter((t) => t.words?.length && t.image.width === t.image.height && t.words.some((w) => ['HEAT', 'FUEL', 'POWER', 'BUS', 'LOAD', 'SOUND', 'STRAIN'].includes(w.text)));
    ok(dials.length === 7, `${dials.length} dials with names`);
    for (const { words, image } of dials) {
      const r = image.width / 250 / 2, title = words.map((w) => w.text).join(', ');
      for (const [i, a] of words.entries()) {
        for (const x of [a.left, a.right]) for (const y of [a.top, a.bottom]) ok(Math.hypot(x - r, y - r) < 0.9 * r, `'${a.text}' runs under the bezel (${title})`);
        for (const b of words.slice(i + 1)) ok(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top, `'${a.text}' runs into '${b.text}'`);
      }
    }
    let tags = 0;
    const at = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const { cover } of c.left.slots) {
      const screws = cover.children.find((o) => o.isInstancedMesh);
      for (const tag of cover.children) {
        const print = tag.material?.uniforms?.uPrint?.value; if (!print?.words) continue;
        const w = print.image.width / 240, h = print.image.height / 240;
        for (const word of print.words) for (let i = 0; i < screws.count; i++) {
          screws.getMatrixAt(i, m); at.setFromMatrixPosition(m);
          const left = tag.position.x - w / 2 + word.left, right = tag.position.x - w / 2 + word.right, top = tag.position.y + h / 2 - word.top, bottom = tag.position.y + h / 2 - word.bottom;
          const gap = Math.hypot(Math.max(left - at.x, 0, at.x - right), Math.max(bottom - at.y, 0, at.y - top));
          ok(gap > 0.07, `a screw covers '${word.text}'`);
        }
        tags += print.words.length;
      }
    }
    ok(tags === 8, `${tags} words on the four covers`);
  });
  stage.leave();
}
