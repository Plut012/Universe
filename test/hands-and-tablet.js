// Proves that the controls do what a hand expects, that a pause stops everything, and that the tablet
// never gives bad advice, never runs off its own edge, and stops telling you what you have already done.
import * as THREE from 'three';
import { game } from '../src/game.js';
import { Guide } from '../src/guide.js';
import { Ship } from '../src/ship/ship.js';
import { Sound } from '../src/sound.js';
import { Flight } from '../src/world/flight.js';
import { swing } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { arrive, dive, GOOD, GREEDY, obey, pass } from './pilots.js';

const RAD = Math.PI / 180, f = (v, n = 1) => v.toFixed(n);

export async function handsAndTablet({ test, ok, near, stars, stage, run }) {
  const key = (k, down = true, more = {}) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true, ...more }));
  const pointer = (type, p, kind = 'mouse') => stage.canvas.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 1, pointerType: kind, button: 0, bubbles: true }));
  const seat = (options = {}) => { stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false }, ...options })); run(0.2); return c; };
  const glass = () => { const b = stage.canvas.getBoundingClientRect(); return { x: b.left + b.width * 0.6, y: b.top + b.height * 0.25 }; };
  const spot = (o) => stage.hands.project(o);
  /** Points the nose `off` degrees from the target, so that the target lies towards (x, y) of it on the glass. */
  const aside = (flight, off, x, y) => {
    const aim = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0)));
    const n = Math.hypot(x, y), heading = aim.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-y / n, x / n, 0), off * RAD)).toArray();
    Object.assign(flight, { heading, turning: [0, 0, 0], velocity: [0, 0, 0] });
  };

  // --- Lining up ---------------------------------------------------------------------------------------

  const arrows = (x, y, down) => { if (x) key(x > 0 ? 'ArrowRight' : 'ArrowLeft', down); if (y) key(y > 0 ? 'ArrowDown' : 'ArrowUp', down); }; // y: the way the nose is to go
  const drags = (kind) => { const to = (x, y) => { const p = glass(); return { x: p.x + x * 170, y: p.y + y * 170 }; }; return { on: (x, y) => { pointer('pointerdown', glass(), kind); pointer('pointermove', to(x, y), kind); }, off: (x, y) => pointer('pointerup', to(x, y), kind) }; };
  const ways = { keys: { on: (x, y) => arrows(x, y, true), off: (x, y) => arrows(x, y, false) }, mouse: drags('mouse'), touch: drags('touch') };
  /** The mouse the game holds: thrown over, and brought back to the middle. */
  const thrown_ = (x, y) => { for (let i = 0; i < 4; i++) stage.canvas.dispatchEvent(new PointerEvent('pointermove', { movementX: x / 4, movementY: y / 4, pointerId: 1, pointerType: 'mouse', bubbles: true })); }; // in steps, as a hand goes: one leap is cut short
  ways.stick = { on: (x, y) => { stage.cockpit.habits.mouse = 'stays'; stage.held = true; const k = stage.cockpit.pilot.reach / Math.hypot(x, y); thrown_(x * k, y * k); }, off: (x, y) => { const h = stage.cockpit.pilot.hand, k = stage.cockpit.pilot.reach; thrown_(-h.x * k, -h.y * k); stage.held = false; } };

  await test('Let go a fifth of a second late, from any side, by keys, mouse, finger or held stick, and her target still comes to rest in the ring', () => {
    const { flight } = seat(), ring = tuning.flight.alignedDegrees, lines = [];
    flight.choose('sirius');
    for (const [how, hand] of Object.entries(ways)) {
      let farthest = 0, worst = 0;
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
        aside(flight, 60, x * tuning.flight.yawRate, y * tuning.flight.pitchRate); run(1 / 60); // she turns and pitches at different rates, and a slanting push goes by both
        hand.on(x, y);
        for (let i = 0; i < 400 && flight.offTarget > ring; i++) run(1 / 60);
        run(0.2); hand.off(x, y);
        for (let i = 0; i < 210; i++) { run(1 / 60); farthest = Math.max(farthest, flight.offTarget); }
        worst = Math.max(worst, flight.offTarget);
      }
      lines.push(`${how}: ran on ${f(farthest)}° past at most, came to rest ${f(worst)}° off`);
      ok(farthest > 10 || how === 'stick', `${how}: she should still coast like something heavy: ${f(farthest)}°`);
      ok(worst < 1, lines.at(-1));
    }
    return lines.join('; ');
  });

  await test('Turning away from a target is never sticky, however gently', () => {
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
    const names = ['throttle', 'charge', 'lever', 'tablet', 'signLeft', 'signRight'], drift = [];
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
      stage.hands.letGo(); pointer('pointerup', at); c.gaze('forward', true); c.flight.choose(null); c.tablet.raise(false); run(0.5);
    }
    // A mouse flung straight on to the edge of something, with the head still on its way there.
    for (const name of ['lever', 'charge', 'tablet', 'throttle', 'signRight', 'signLeft']) {
      const part = c.parts[name], corner = { x: box.left + 20, y: box.top + 20 };
      pointer('pointermove', corner); run(1.5);
      const at = spot(part.grip ?? part.body); while (stage.hands.pick(at.x, at.y + 1) === part) at.y += 1;
      pointer('pointermove', at); run(1.5); pointer('pointerdown', at);
      const taken = [...stage.hands.held.values()][0]; stage.hands.letGo(); pointer('pointerup', at); c.gaze('forward', true); c.flight.choose(null); c.tablet.raise(false); c.ship.controls.charge = false;
      ok(taken === part, `flung on to the edge of ${name}, a press took ${taken?.name}`);
    }
    // Should the view have crept a little since the mouse came to rest, the press is still for what it rested on.
    {
      const part = c.parts.lever; pointer('pointermove', { x: box.left + 20, y: box.top + 20 }); run(1.5);
      const at = spot(part.grip); while (stage.hands.pick(at.x, at.y + 1) === part) at.y += 1;
      pointer('pointermove', at); run(0.5);
      const was = spot(part.body); let crept = 0;
      for (let i = 0; i < 400 && (crept < 6.5 || stage.hands.pick(at.x, at.y, 5) === part); i++) { stage.head.y.value -= 0.002; stage.head.y.target = stage.head.y.value; stage.placeCamera(0); crept = slid(was, spot(part.body)); }
      ok(crept < 9.5 && stage.hands.pick(at.x, at.y, 5) !== part, `the lever should have crept out from under the pointer: ${f(crept)} px`);
      pointer('pointerdown', at); const taken = [...stage.hands.held.values()][0]; stage.hands.letGo(); pointer('pointerup', at); c.flight.choose(null); run(1);
      ok(taken === part, `with the view crept ${f(crept)} px since the mouse came to rest on the lever, a press took ${taken?.name}`);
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

  await test('She waits until you step aboard; paused by the menu, by P or by letting go, nothing at all moves or sounds, no key gets through, and going on carries on from there', async () => {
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
      const everything = () => JSON.stringify({ ship: ship.save(), flight: flight.save(), guide: c.guide.save(), looking: c.state().turned, tablet: c.tablet.up, eye: s.camera.matrixWorld.elements, at: s.time });
      // Nobody aboard yet: she waits, and asks for nothing. The browser's own answers are played by hand here, because a test may not have the mouse.
      ok(s.paused && !$('paused').hidden && $('paused').textContent.includes('Step aboard') && $('cabin').inert, 'it should begin by waiting to be boarded');
      go(0.1); const ashore = JSON.stringify(flight.save()); go(3); ok(JSON.stringify(flight.save()) === ashore, 'and nothing should move meanwhile');
      const asked = [], tick = (ms = 40) => new Promise((done) => setTimeout(done, ms)), says = (type) => doc.dispatchEvent(new page.Event(type));
      let locked = null, refusals = 0, wide = null;
      page.matchMedia = (q) => ({ matches: q.includes('any-pointer: fine') });
      Object.defineProperty(doc, 'pointerLockElement', { get: () => locked, configurable: true }); Object.defineProperty(doc, 'fullscreenElement', { get: () => wide, configurable: true });
      s.canvas.requestPointerLock = () => { asked.push('mouse'); if (refusals-- > 0) { says('pointerlockerror'); return Promise.reject(new Error('no')); } locked = s.canvas; says('pointerlockchange'); return Promise.resolve(); };
      doc.exitPointerLock = () => { locked = null; says('pointerlockchange'); };
      doc.documentElement.requestFullscreen = () => { asked.push('screen'); wide = doc.documentElement; says('fullscreenchange'); return Promise.resolve(); };
      $('paused').click(); await tick();
      ok(asked.join() === 'mouse,screen' && !s.paused && s.held && $('paused').hidden && doc.body.classList.contains('held') && page.getComputedStyle($('menu')).display === 'none', `one click: asked for ${asked}, paused ${s.paused}, held ${s.held}`);
      // Esc is the browser's: it takes the mouse and the screen back, and she waits. The next click is refused for a while.
      locked = null; says('pointerlockchange'); ok(s.paused, 'the mouse alone taken back should pause her'); wide = null; says('fullscreenchange');
      ok(s.paused && !s.held && !$('paused').hidden && $('paused').textContent.includes('Paused'), 'letting go should pause her');
      asked.length = 0; refusals = 3; $('paused').click(); await tick(60); ok(s.paused, 'refused, she still waits'); await tick(900);
      ok(!s.paused && s.held && asked.join() === 'mouse,mouse,mouse,mouse,screen', `asked again until the mouse was given: ${asked}`);
      // P lets go of the mouse too, or the menu could not be pressed; and takes hold again.
      press('p'); press('p', false); ok(s.paused && !s.held && locked === null, 'P pauses and lets go of the mouse'); press('p'); press('p', false); await tick(); ok(!s.paused && s.held, 'P takes hold again');
      // A browser that never gives either: the game goes on without, with a mouse that points and drags.
      press('p'); press('p', false); wide = null; refusals = 1e9; doc.documentElement.requestFullscreen = () => Promise.reject(new Error('no'));
      $('paused').click(); await tick(120); if (s.paused) await tick(3000); ok(!s.paused && !s.held && page.getComputedStyle($('menu')).display !== 'none', 'refused for good, she flies all the same');
      go(3); // past the slow start
      const calls = []; s.sound.context = { currentTime: 0, resume: () => calls.push('on'), suspend: () => calls.push('off'), close: () => {} }; s.sound.master = { gain: { cancelScheduledValues() {}, setTargetAtTime: (v) => calls.push(v) } }; s.sound.on = true; c.noise.update = () => {}; s.sound.hit = () => {}; // the engine's thud and the like, which this stand-in has no way to play
      const calm = $('paused').hidden && !$('cabin').inert && !s.paused;
      ok(calm, 'and nothing is left over from all that');

      // The menu, opened in the middle of a turn with the throttle opening and a finger on the charge switch.
      press('w'); press('ArrowRight'); go(0.5);
      const grip = s.hands.project(c.parts.charge.grip); point('pointerdown', grip); go(0.05);
      ok(ship.controls.yaw > 0.9 && ship.controls.throttle > 0.2, 'turning, throttle opening');
      $('menu').click();
      ok(!$('drawer').hidden && !$('paused').hidden && $('paused').textContent.includes('Paused') && $('cabin').inert && s.paused, 'the menu is open, and a sign says it is paused');
      await new Promise((r) => setTimeout(r, 150));
      ok(calls.includes(0) && calls.at(-1) === 'off', `the sound should fade and stop: ${calls}`);
      go(0.1); const still = everything();
      for (const k of ['t', 'h', 'c', ' ', 'z', 'q', '1', 'ArrowLeft', 's', 'm', 'Escape']) press(k);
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
      press('p'); press('p', false); await tick(); if (s.paused) await tick(3000); ok(!s.paused && $('paused').hidden, 'P goes on');
      press('p'); press('p', false); $('paused').click(); await tick(); ok(!s.paused, 'a press on the sign goes on');
      press('Escape'); press('Escape', false); ok(s.paused, 'Esc pauses, held or not'); press('Escape'); press('Escape', false); ok(s.paused, 'and never goes on: it could not take hold of the mouse'); $('paused').click(); await tick(); ok(!s.paused, 'a press does');
      press('p'); press('p', false); $('menu').click(); $('menu').click(); ok(s.paused && !$('paused').hidden, 'paused by P, opening and shutting the menu leaves it paused');
      pause.goOn();
      const keys = $('keys').textContent; for (const word of ['Tab', 'Wheel', 'throttle shut', 'pause', 'tilt', 'brakes', 'Right button', 'tablet']) ok(keys.includes(word), `the menu's list of keys should mention '${word}'`);
      $('menu').click(); ok($('mouseRolls').disabled && $('mouse').querySelector(':checked').value === 'follow' && c.pilot.follows, 'the mouse points, to begin with, and so cannot tilt her');
      for (const way of ['returns', 'stays']) { $('mouse').querySelector(`[value=${way}]`).click(); ok(c.habits.mouse === way && c.pilot.habits.mouse === way && !$('mouseRolls').disabled, `the choice of '${way}' should reach the pilot`); }
      for (const [id, habit] of [['flipMouse', 'flipMouse'], ['flipKeys', 'flipKeys'], ['mouseRolls', 'mouseRolls']]) { ok(!$(id).checked, `${id} starts off`); $(id).click(); ok(c.habits[habit] === true && c.pilot.habits[habit] === true, `the switch for ${habit} should reach the pilot`); $(id).click(); }
      $('over').click(); $('over').click(); await tick(); ok(!s.paused && s.cockpit !== c, 'starting over goes on at once, with a new ship');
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

  // --- The tablet's hints ---------------------------------------------------------------------------------------------------

  /** Dives until she is hot, hurt and all but empty, and pulls away, with the guide watching. */
  const spent = (id, seed, touch = false, see = () => {}) => {
    const flight = arrive(stars, id, { seed }), guide = new Guide({ ship: flight.ship, flight, touch });
    dive(flight, { ...GOOD, depth: 0.8, leave: (r, t) => t > 7 || r.hull < 0.7, watch: () => see(guide.step(1 / 30)) });
    Object.assign(flight.ship.state, { core: 0.62, frame: 0.75, fuel: 0.15 }); flight.ship.step(1 / 120);
    return { flight, guide };
  };
  const NEAR = ['sirius', 'barnards-star', 'uv-ceti', 'alpha-centauri'];
  /** One of every hint the trips below bring up, warnings and all. */
  const everyCard = () => {
    const seen = new Map(), keep = (card) => seen.set(card.title + card.text, card);
    for (const [id, off, hull] of [['sirius', 10], ['sirius', 7, 0.35], ['barnards-star', 6], ['uv-ceti', 8]]) for (const touch of [false, true]) {
      const { flight, guide } = spent(id, 9, touch, keep);
      if (hull) flight.ship.state.hull = hull;
      const step = guide.step.bind(guide); guide.step = (dt) => { const card = step(dt); keep(card); return card; };
      obey(flight, guide, { off, limit: 330, done: () => flight.system.id === 'sun' && flight.phase === 'cruise' });
      for (let i = 0; i < 60; i++) guide.step(1 / 30);
    }
    for (const how of [{ ...GREEDY }, { ...GOOD, depth: 0.7, leave: (r) => r.core > 0.8 }]) { const flight = arrive(stars, 'sirius'), guide = new Guide({ ship: flight.ship, flight }); dive(flight, { ...how, watch: () => keep(guide.step(1 / 30)) }); pass(flight, (t) => t > 6, () => keep(guide.step(1 / 30))); }
    return seen;
  };

  await test('Hot, hurt and all but empty after a dive, a bad pilot who does just what the tablet says cools first, is never sent in hot or lost, and gets home', () => {
    const lines = [];
    for (const id of NEAR) for (const [seed, off, hull] of [[7, 0.4], [8, -0.3], [9, 0.3, 0.35]]) {
      const { flight, guide } = spent(id, seed), { ship } = flight;
      if (hull) ship.state.hull = hull;
      let hottest = 0, lost = ''; ship.on('destroyed', (e) => (lost = e.why));
      const step = guide.step.bind(guide); guide.step = (dt) => { const card = step(dt); if (card.id === 'approach') hottest = Math.max(hottest, ship.state.core); return card; };
      const { said, seconds } = obey(flight, guide, { off, limit: 330, done: () => lost || (flight.system.id === 'sun' && flight.phase === 'cruise') }), ids = said.map((s) => s.id), what = `${id}, seed ${seed}${hull ? ', hull a third' : ''}`;
      ok(flight.system.id === 'sun' && !guide.state.towed && !lost, `${what}: ended at ${flight.system.id}, ${lost && `destroyed by ${lost}, `}after ${f(seconds, 0)} s: ${said.map((s) => s.title).join(' / ').slice(0, 600)}`);
      const first = ids.find((k) => k !== 'leave' && k !== 'out' && k !== 'hot');
      ok(first === 'cool', `${what}: the first advice once away was '${first}'`);
      ok(hottest < 0.45, `${what}: sent in with the core at ${f(hottest, 2)}`);
      const outs = ids.filter((k) => k === 'leave' || k === 'hot').length; ok(outs <= 3, `${what}: told to get out ${outs} times`);
      if (id === 'sirius') lines.push(`Sirius${hull ? ', hull a third' : ''}: home in ${f(seconds, 0)} s by ${said.map((s) => s.title).join(' / ')}`);
    }
    return lines.join('\n      ');
  });

  await test('The tablet speaks up before the hull is hurt, with seconds to spare for whoever is sinking', () => {
    const lines = [];
    for (const id of ['barnards-star', 'lalande-21185', 'sirius']) {
      const flight = arrive(stars, id), { ship } = flight, guide = new Guide({ ship, flight });
      let told = null, over = null;
      ship.on('destroyed', () => { over ??= ship.state.time; });
      dive(flight, { ...GOOD, depth: 1.2, throttle: 0.65, leave: () => false, watch: () => { const card = guide.step(1 / 30); if (over === null && ['ease', 'leave'].includes(card.id)) told ??= { at: ship.state.time, hull: ship.readings.hull, title: card.title }; } });
      lines.push(`${id}: '${told?.title}' at ${f((told?.hull ?? 0) * 100, 0)}% of the hull, ${f(over - told?.at)} s before the end`);
      ok(told && over && told.hull > 0.95 && over - told.at > 1.2,  lines.at(-1));
    }
    return lines.join('; ');
  });

  await test('HOME, OR ONWARD is not taken back: heat still on its way in is counted first', () => {
    let dives = 0, sent = 0, hottest = 0;
    // Leaving at all sorts of moments, with the cooling on or forgotten: in some of these it used to change its mind within a second.
    for (const id of NEAR) for (const how of [{}, { cooling: false }, { throttle: 0.8 }]) for (const leave of [8, 11, 14, 18, 24]) {
      const flight = arrive(stars, id), guide = new Guide({ ship: flight.ship, flight }), ids = [];
      let going = false;
      const look = () => { const card = guide.step(1 / 30); if (going && card.id !== ids.at(-1)) ids.push(card.id); if (ids.includes('home')) hottest = Math.max(hottest, flight.ship.readings.core); };
      dive(flight, { ...GOOD, ...how, leave: (r, t) => (going = r.fuel > 0.995 || t > leave), watch: look });
      pass(flight, (t) => t > 60, look);
      const from = ids.indexOf('home');
      dives++;
      if (from < 0) continue; // left too soon to have the fuel for it
      ok(ids.slice(from).every((k) => k === 'home' || k === 'flare'), `${id}, leaving after ${leave} s, ${JSON.stringify(how)}: ${ids}`);
      sent++;
    }
    // Cool inside but hot all round, high above the star and with the fuel to go: it will not be cool inside for long.
    const soaked = arrive(stars, 'sirius'), said = new Guide({ ship: soaked.ship, flight: soaked }); Object.assign(soaked.ship.state, { fuel: 1, core: 0.35, frame: 0.95, skin: 0.6 }); soaked.ship.step(1 / 120); soaked.velocity = [0, 0, 0];
    ok(said.step(1 / 30).id === 'cool', `with heat still on its way in, the card says '${said.step(1 / 30).title}'`);
    ok(hottest < 0.57, `told HOME, and then the core rose to ${f(hottest, 2)}`);
    ok(sent > dives * 0.6, `only ${sent} of ${dives} dives were told they may go home`);
    return `${dives} dives, ${sent} told HOME, none of them told otherwise afterwards; the core never passed ${f(hottest, 2)} after that`;
  });

  await test('No hint is cut off on the tablet, for any star’s name, with keys or by touch, unasked or raised, and nor is the name on the glass', () => {
    const c = seat(), { guide, flight, tablet } = c, real = guide.step, seen = everyCard();
    // Every hint that names a star, for every star there is, and the ones that name keys as a finger sees them; and what it says when raised.
    const asked = (touch, id, more = {}, raised = false) => { const x = new Flight({ ship: new Ship({ seed: 2 }), stars, seed: 2 }), g = new Guide({ ship: x.ship, flight: x, touch }); g.raised = raised; x.target = id && x.systems.get(id); if (x.target && !more.phase) x.heading = swing([0, 0, -1], x.view.aim.map((v) => -v)); Object.assign(x, more); const card = g.step(0); seen.set(card.title + card.text, card); return card; };
    const all = [...flight.systems.values()].filter((s) => s.id !== 'sun');
    for (const s of all) { for (const touch of [false, true]) ok(asked(touch, s.id).id === 'turn', 'should ask for a turn'); asked(false, s.id, { phase: 'jumping', trip: { from: flight.systems.get('sun'), to: s } }); }
    for (const touch of [false, true]) for (const raised of [false, true]) ok(asked(touch, null, {}, raised).id === 'pick', 'should ask for a star');
    // With a word about Tab in it, the first time a switch is wanted by somebody whose hand is on the controls.
    { const x = new Flight({ ship: new Ship({ seed: 2 }), stars, seed: 2 }), g = new Guide({ ship: x.ship, flight: x }), keep = (want) => { g.hand = 'flying'; const card = g.step(0); ok(card.id === want && /Tab/.test(card.text), `${card.id}: ${card.text}`); seen.set(card.title + card.text, card); };
      for (const w of x.worlds) if (w.id !== 'earth') { x.bound = w; x.heading = swing([0, 0, -1], x.toWorld(w).direction); keep('ahead'); }
      x.target = x.systems.get('sirius'); x.heading = swing([0, 0, -1], x.view.aim); keep('charge'); }
    // And everything it says among the planets: at each of them, coming, passing, too low and leaving; and about the port.
    for (const touch of [false, true]) for (const { id } of flight.worlds) {
      const x = new Flight({ ship: new Ship({ seed: 2 }), stars, seed: 2 }), g = new Guide({ ship: x.ship, flight: x, touch }), w = x.worlds.find((k) => k.id === id), say = (want, more, took = false) => { Object.assign(x, more); g.took = took; const card = g.step(0); ok(card.id === want, `${id} should say '${want}': ${card.id}`); seen.set(card.title + card.text, card); };
      const film = { id, frames: [], taking: 0, low: false, height: 9, depth: 0, closing: 0 }, here = { crossing: null, beside: w, pass: film, away: true, port: false, at: [0, 9, 0], velocity: [0, 0, 0] }, by = id === 'earth' ? 'berth' : 'slip';
      say('cross', { crossing: 'on', beside: null, bound: w }); say(by, here); say(by, { ...here, pass: { ...film, height: 1 } }); say('leave', { ...here, pass: { ...film, height: 0.05, depth: 0.9, closing: 1 } });
      if (id !== 'earth') say('away', here, true); else { x.ship.state.hull = 0.5; x.ship.step(1 / 120); say('port', { ...here, port: true }); x.ship.state.fuel = 0.01; x.ship.step(1 / 120); say('earth', { crossing: null, beside: null, pass: null, port: false, bound: null, skim: { height: 400, depth: 0, closing: 0 } }); }
      if (id !== 'earth') { const y = new Flight({ ship: new Ship({ seed: 2 }), stars, seed: 2 }), h = new Guide({ ship: y.ship, flight: y, touch }); y.bound = y.worlds.find((k) => k.id === id); y.heading = swing([0, 0, -1], y.toWorld(y.bound).direction); const card = h.step(0); ok(card.id === 'ahead', `${id} ahead: ${card.id}`); seen.set(card.title + card.text, card); h.state.trips = 2; y.heading = swing([0, 0, -1], y.toWorld(y.bound).direction.map((v) => -v)); const next = h.step(0); ok(next.id === 'pick', next.id); seen.set(next.title + next.text, next); }
    }
    const [W, H] = tablet.read().size, foot = tablet.read().foot;
    let fullest = 0, tightest = '';
    for (const raised of [false, true]) for (const card of seen.values()) {
      tablet.raise(raised); guide.step = () => ({ ...card, offer: true }); run(1 / 60);
      const words = tablet.read().words.filter((w) => w.top > H - foot), lines = new Set(words.slice(1).map((w) => Math.round(w.top * 100)));
      ok(words[0]?.text === card.title && words.slice(1).map((w) => w.text).join(' ') === card.text, `the tablet shows '${words.map((w) => w.text).join(' ')}' for '${card.title}. ${card.text}'`);
      for (const w of words) ok(w.left > 0.05 && w.right < W - 0.05 && w.bottom < H - 0.02, `'${w.text}' runs off the tablet under '${card.title}': ${[w.left, w.right, w.bottom].map((v) => f(v, 2))}`);
      ok(lines.size <= 3, `'${card.text}' takes ${lines.size} lines`);
      const x = words.at(-1).bottom; if (x > fullest) { fullest = x; tightest = card.title; }
      // Unasked, only the foot of it shows, and all of the hint is in that.
      run(0.8); const { raised: shown, offered } = tablet.read();
      if (!raised) ok(offered?.title === card.title && shown * H > foot && shown < 0.3 && words.every((w) => w.top > H * (1 - shown)), `unasked, ${f(shown * H, 2)} of ${H} shows for '${card.title}'`);
    }
    // Everything else printed on the sheet stays on it too, at 6 lit stars.
    tablet.raise(true); guide.step = real; run(0.3);
    for (const w of tablet.read().words) ok(w.left > 0.02 && w.right < W - 0.02 && w.top > 0.02, `'${w.text}' runs off the tablet`);
    tablet.raise(false);
    for (const s of all) { flight.target = s; run(1 / 60); const { called, name } = c.sight.read(); ok(called === s.name.toUpperCase() && name.words.every((w) => w.left > 0 && w.right < name.width), `the glass cuts off ${called}`); }
    return `${seen.size} hints for ${all.length} systems; the fullest, '${tightest}', comes to ${f(fullest, 2)} of ${H}`;
  });

  await test('The tablet offers a hint only while it is news: once a thing is done it is quiet, unless she is stuck, and being destroyed is being stuck', () => {
    const flight = new Flight({ ship: new Ship({ seed: 4 }), stars, seed: 4 }), guide = new Guide({ ship: flight.ship, flight }), look = (seconds = 1 / 30) => { let s; for (let t = 0; t < seconds; t += 1 / 30) s = guide.step(1 / 30); return s; };
    ok(look().id === 'pick' && look().offer, 'a newcomer is offered the first thing to do');
    flight.choose('sirius'); ok(look().id === 'turn' && look().offer, 'and the next');
    flight.choose(null); const again = look();
    ok(again.id === 'pick' && !again.offer && guide.state.done.pick, 'having chosen a star once, they are not told how again');
    ok(look(30).offer, 'unless half a minute goes by with nothing chosen');
    flight.choose('sirius'); ok(look().id === 'turn' && look().offer, 'turning has not been done yet, so it is still offered');
    // It is kept with the game.
    const kept = new Guide({ ship: flight.ship, flight, state: JSON.parse(JSON.stringify(guide.save())) }); flight.choose(null);
    ok(!kept.step(1 / 30).offer, 'what has been learnt should be saved with the game');
    // A whole dive learnt, and then lost with the ship.
    const there = arrive(stars, 'barnards-star'), deep = new Guide({ ship: there.ship, flight: there }), offered = new Set();
    dive(there, { ...GOOD, watch: () => { const s = deep.step(1 / 30); if (s.offer) offered.add(s.id); } });
    ok(offered.has('approach') && offered.has('skim') && deep.state.done.approach && deep.state.done.skim, `a first dive: offered ${[...offered]}, done ${Object.keys(deep.state.done)}`);
    const second = arrive(stars, 'barnards-star'), wiser = new Guide({ ship: second.ship, flight: second, state: deep.save() }), twice = new Set();
    dive(second, { ...GREEDY, watch: () => { const s = wiser.step(1 / 30); if (s.offer) twice.add(s.id); } });
    ok(!twice.has('approach') && !twice.has('skim'), `a second dive was offered ${[...twice]}`);
    pass(second, () => second.system.id === 'sun', () => wiser.step(1 / 30));
    ok(second.phase === 'cruise' && !wiser.state.done.approach && !wiser.state.done.skim && wiser.step(1 / 30).id === 'lost' && wiser.step(1 / 30).offer, `destroyed, she should be told what became of her and be shown the dive again: ${Object.keys(wiser.state.done)}`);
  });

  await test('No label on a dial runs into another or under the bezel, and no screw covers one', () => {
    const c = seat(), dials = [...c.look.print].filter((t) => t.words?.length && t.image.width === t.image.height && t.words.some((w) => ['HEAT', 'HULL', 'FUEL', 'POWER', 'SPEED', 'SECONDS', 'HEIGHT', 'ENGINE', 'COOL', 'FILM', 'LOAD', 'STRAIN'].includes(w.text)));
    ok(dials.length === 11, `${dials.length} dials with names`);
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
    ok(tags === 4, `${tags} names on the four covers`);
    // The left bay's panel: no dial, glass, lamp or switch stands on a word, and no word on another.
    const { words, stands } = c.left.lettering();
    ok(words.length >= 9 && stands.length >= 12, `${words.length} words and ${stands.length} things on the left panel`);
    for (const [i, a] of words.entries()) {
      for (const b of words.slice(i + 1)) ok(a.right < b.left || b.right < a.left || a.bottom > b.top || b.bottom > a.top, `'${a.text}' runs into '${b.text}' on the left panel`);
      for (const s of stands) {
        const dx = Math.max(a.left - s.x, 0, s.x - a.right), dy = Math.max(a.bottom - s.y, 0, s.y - a.top);
        const clear = s.round ? Math.hypot(dx, dy) - s.w / 2 : Math.max(dx - s.w / 2, dy - s.h / 2);
        ok(clear > 0.02, `'${a.text}' on the left panel is ${f(clear, 2)} from something standing on it at ${s.x}, ${s.y}`);
      }
    }
  });
  stage.leave();
}
