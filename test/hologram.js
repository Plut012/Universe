// Proves the hologram: that every place on it is the true one at every scale, that it lies as the sky in the window lies, that a press takes what is
// under the pointer, that names never touch, that every system can be got to by mouse, by the ship's own pointer, by keys and by a finger, that it is
// lit by what was flown and by nothing else, and that put away it leaves nothing behind.
import * as THREE from 'three';
import { hologramExhibit } from '../showcase/hologram-exhibit.js';
import { career } from '../showcase/career.js';
import { Journal } from '../src/world/journal.js';
import { Ship } from '../src/ship/ship.js';
import { Flight } from '../src/world/flight.js';
import { HOME } from '../src/world/systems.js';
import { turned } from '../src/world/near-star.js';
import { seatView } from '../src/cabin/seat.js';
import { AU_IN_LY, direction, separation } from '../src/sky/coords.js';
import { ARMS, armRadius, galacticAxes, inPlane, middle } from '../src/holo/galaxy.js';
import { jumpTo, sunward } from './pilots.js';

const TICK = 1 / 60, f = (v, n = 1) => v.toFixed(n), SUN_LY = (695700 / 149597870.7) * AU_IN_LY; // the Sun's radius, which is what the flight counts in beside it
const minus = (a, b) => a.map((v, i) => v - b[i]), far = (a) => Math.hypot(...a);

export async function hologramTests({ test, ok, near, stars, stage, run }) {
  const seat = (options = {}) => { stage.held = false; stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => hologramExhibit(s, { bare: true, trips: 0, where: HOME, take: 'lantern', ...options })); run(1.6); return c; };
  const mouse = (type, more = {}) => stage.canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true, ...more }));
  const key = (k, down = true, more = {}) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true, ...more }));
  const tap = (k, more) => { key(k, true, more); run(TICK * 2); key(k, false, more); run(TICK); };
  const wheel = (steps, at, shiftKey = false) => stage.canvas.dispatchEvent(new WheelEvent('wheel', { shiftKey, deltaY: -100 * steps, bubbles: true, cancelable: true, clientX: at.x, clientY: at.y }));
  const touches = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  /** A few trips of the scripted pilot, flown here and now by the real rules. */
  let flownBefore = null;
  const flown = (trips = 7) => { if (!flownBefore) { const fly = career(stars.named, { seed: 18, day: 9861 }); flownBefore = []; for (let i = 0; i < trips; i++) flownBefore.push(fly()); } return flownBefore.at(-1); };
  const give = (cabin, kept) => { cabin.journal.load(kept.journal); Object.assign(cabin.ledger, { ashore: structuredClone(kept.ledger.ashore), aboard: {} }); run(0.3); };

  await test('The galaxy is where the papers put it: its axes are square, the Sun is 8.15 kpc from the middle, and the arms pass where their spirals say', () => {
    const { centre, turns, pole } = galacticAxes(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const [a, b] of [[centre, turns], [centre, pole], [turns, pole]]) near(dot(a, b), 0, 1e-9, 'square');
    // The way the galaxy turns is towards Cygnus: galactic longitude 90, which is right ascension 318.0, declination +48.3.
    const cygnus = separation(new THREE.Vector3(...turns), direction(318.0, 48.33)); ok(cygnus < 0.2, `longitude 90 lies ${f(cygnus, 2)}° from where it should`);
    near(far(middle().centre), 8.15 * 3261.56, 1, 'light-years to the middle');
    // Perseus, straight out from the Sun: ln(R / 8.87) = (40° in radians) x tan 10.3°, worked here by hand.
    const perseus = ARMS.find((a) => a.name === 'Perseus'), r = 8.87 * Math.exp((40 * Math.PI / 180) * Math.tan(10.3 * Math.PI / 180)); near(armRadius(perseus, 0), r, 1e-9, 'Perseus at the Sun’s side'); near(r, 10.07, 0.01, 'by hand');
    near(far(inPlane(r, 0)), (r - 8.15) * 3261.56, 0.5, 'and that is so far beyond the Sun');
    // A quarter of the way round from the Sun, the way the galaxy turns, is on Cygnus's side of the line to the middle: the near end of the bar is on that side too.
    const side = (at) => dot(minus(at, middle().centre), direction(318.0, 48.33).toArray()); ok(side(inPlane(5, 90)) > 4.9 * 3261.56 && side(middle().bar[0]) > 0 && side(middle().bar[1]) < 0, 'the galaxy is drawn the right way round');
    return `Perseus passes ${f((r - 8.15) * 3.26156, 2)} thousand light-years outside the Sun`;
  });

  await test('The journal keeps every star arrived at and every leg flown, from the flight alone, and what it kept can be taken up again', () => {
    const flight = sunward(new Flight({ ship: new Ship({ seed: 5 }), stars, seed: 5 })), journal = new Journal({ flight });
    ok(journal.been(HOME) && !journal.been('alpha-centauri') && journal.legs.length === 0, 'nothing yet');
    jumpTo(flight, 'alpha-centauri'); ok(journal.been('alpha-centauri') && journal.legs.length === 1 && journal.legs[0].from === HOME && journal.legs[0].to === 'alpha-centauri', 'one leg out');
    flight.ship.state.fuel = 1; jumpTo(flight, 'sun'); ok(journal.legs.length === 1 && journal.legs[0].times === 2, 'the same leg back is the same thread, twice');
    const again = new Journal({ flight, saved: { ...journal.save(), legs: [...journal.save().legs, { from: 'sun', to: 'no-such-star', times: 3 }] } });
    ok(again.legs.length === 1 && again.been('alpha-centauri') && again.stars === 1, 'kept, and a star that is no longer in the sky is left out');
    journal.dispose(); again.dispose();
  });

  await test('Every direction and distance on the hologram matches the data at every scale: worlds, systems, the stars beyond and the galaxy, from home and from another star', () => {
    const lines = [];
    for (const where of [HOME, 'alpha-centauri']) {
      const c = seat({ where }), h = c.holo, fl = c.flight;
      ok(fl.system.id === where, `she is at ${fl.system.id}`);
      const here = fl.system.position.map((v, i) => v + fl.fromStar[i] * fl.system.facts.radius * SUN_LY);
      let worst = 0, seen = 0;
      const check = (id, truly, what) => { const got = h.where(id); ok(got && !got.pinned, `${what} is not on it`); const off = far(minus(got.ly, minus(truly, here))) / h.read().span; worst = Math.max(worst, off); ok(off < 1e-5, `${what} is drawn ${f(off * 100, 4)} hundredths of the hologram from where it is`); seen++; };
      for (const span of [...h.read().rests.map((r) => 10 ** r), 3, 60, 2500]) {
        h.put({ span }); run(0.1);
        near(h.read().span, span, span * 1e-9, 'the span asked for');
        for (const s of fl.systems.values()) { const d = far(minus(s.position, here)); if (s.id !== fl.system.id && d < span * 0.99 && span < 2000) check(s.id, s.position, s.name); }
        if (where === HOME && span < 0.003) for (const w of fl.worlds) { const at = w.at.map((v) => v * SUN_LY); if (far(minus(at, here)) < span) check(w.id, at, w.name); }
        if (span > 100 && span < 3000) for (const name of ['Vega', 'Arcturus', 'Capella']) { const s = stars.get(name), at = s.direction.toArray().map((v) => v * s.ly); if (far(minus(at, here)) < span * 0.95 && far(minus(at, here)) > span * 0.12) check(`star:${name}`, at, name); }
        if (span > 40000) check('arm:Local', inPlane(armRadius(ARMS.find((a) => a.name === 'Local'), 14), 14), 'the Local arm');
        // And on the page: where it is drawn is where the eye would see that place in the cabin.
        const r = h.read(), [x, y, z, w] = seatView(fl.view).heading, box = stage.canvas.getBoundingClientRect();
        for (const sp of r.spots.filter((s) => s.kind === 'system' && s.id !== HOME).slice(0, 6)) {
          const s = fl.systems.get(sp.id), inCabin = turned(minus(s.position, here).map((v) => v / span), [-x, -y, -z, w]);
          const v = new THREE.Vector3(...inCabin).multiplyScalar(r.radius).add(new THREE.Vector3(...r.centre)).project(stage.camera);
          ok(Math.hypot(box.left + ((v.x + 1) / 2) * box.width - sp.x, box.top + ((1 - v.y) / 2) * box.height - sp.y) < 0.5, `${s.name} is drawn off its place on the page`);
        }
      }
      ok(seen > 40, `only ${seen} places were checked`);
      lines.push(`from ${fl.system.name}: ${seen} places, the worst ${f(worst * 1e6, 2)} in a million off`);
    }
    return lines.join('; ');
  });

  await test('At rest it lies as the window does, for any heading: every star in it is the way its star is outside, and pulled all round the seat it stands over that star in the glass; turned by hand and let go, it swings back', () => {
    const cabin = seat(), { holo, flight } = cabin, sky = cabin.sky.sky; let worst = 0, over = 0;
    holo.put({ span: 14 });
    const headings = [[0, 0, 0, 1], [0.3, -0.5, 0.2, 0.79], [-0.6, 0.1, 0.7, 0.37], [0.1, 0.99, 0, 0.1], [0.5, 0.5, -0.5, 0.5]];
    for (const q of headings) {
      const n = Math.hypot(...q); Object.assign(flight, { heading: q.map((v) => v / n), turning: [0, 0, 0] }); flight.ship.controls.mark = null;
      holo.put({ size: 0 }); run(0.1);
      const here = holo.read().here, [x, y, z, w] = seatView(flight.view).heading;
      for (const s of flight.systems.values()) {
        if (s.id === HOME) continue;
        const way = minus(s.position, here), d = far(way), unit = way.map((v) => v / d), want = turned(unit, [-x, -y, -z, w]), got = holo.lies(unit);
        const off = separation(new THREE.Vector3(...want), new THREE.Vector3(...got)); worst = Math.max(worst, off); ok(off < 0.01, `${s.name} lies ${f(off, 3)}° from the way it is outside`);
      }
      // All round the seat: on the page, each is where the sky's own camera puts that direction.
      holo.put({ size: 1 }); run(0.1);
      const box = stage.canvas.getBoundingClientRect();
      for (const sp of holo.read().spots.filter((s) => s.kind === 'system')) {
        const s = flight.systems.get(sp.id), v = new THREE.Vector3(...minus(s.position, here)).normalize().applyQuaternion(sky.camera.quaternion.clone().invert()).applyMatrix4(sky.camera.projectionMatrix);
        const px = Math.hypot(box.left + ((v.x + 1) / 2) * box.width - sp.x, box.top + ((1 - v.y) / 2) * box.height - sp.y); ok(px < 1.5, `${s.name} stands ${f(px)} pixels from its star in the glass`); over++;
      }
    }
    ok(over >= 4, `only ${over} stars were in the glass to check`);
    holo.put({ size: 0, turned: [0.6, -0.9, 0.2] }); run(0.1); ok(holo.read().turned > 50, 'turned by hand');
    holo.released(true); run(8); ok(holo.read().turned < 0.3, `let go, it is still ${f(holo.read().turned, 2)}° out of line after eight seconds`);
    // With a real hand: let go, it stays turned for as long as the hand goes on pointing at it, and not a moment after the hand has left it or come to rest on nothing.
    for (const how of ['gone elsewhere', 'left lying']) {
      const m = holo.middle(), at = (x, y) => ({ clientX: m.x + x, clientY: m.y + y }), corner = stage.canvas.getBoundingClientRect();
      mouse('pointermove', at(0, 0)); mouse('pointerdown', at(0, 0)); run(0.05); for (let i = 1; i <= 8; i++) { mouse('pointermove', at(i * 9, i * 3)); run(0.02); } mouse('pointerup', at(72, 24)); run(0.05);
      const left = holo.read().turned; ok(left > 15, `dragged, it turned ${f(left)}°`);
      for (let i = 0; i < 40; i++) { mouse('pointermove', at(40 * Math.cos(i / 4), 40 * Math.sin(i / 4))); run(0.1); }
      near(holo.read().turned, left, 0.01, 'the hand still moving over it, the degrees it is turned');
      if (how === 'gone elsewhere') { mouse('pointermove', { clientX: corner.right - 4, clientY: corner.top + 4 }); run(2.5); } else run(6);
      ok(holo.read().turned < 1, `the hand ${how}, it is still ${f(holo.read().turned)}° out of line`);
    }
    return `never more than ${f(worst, 4)}° out; ${over} stars checked against the glass`;
  });

  await test('While she turns it stays with the sky, as the head leans and the cabin moves: small, every star in it goes on lying the way it lies outside; all round the seat, each goes on standing over its own star', () => {
    const cabin = seat(), { holo, flight } = cabin, sky = cabin.sky.sky; holo.put({ span: 14 }); holo.raise(false); run(1); // the hand is back on the stick, and it stays alight
    let leant = 0, through = 0, worst = 0, off = 0, over = 0;
    for (const size of [0, 1]) for (const turn of ['ArrowRight', 'ArrowUp', 'd']) {
      holo.put({ size }); run(1); let was = [...flight.heading];
      for (let i = 0; i < 150; i++) {
        if (i === 0) key(turn); if (i === 80) key(turn, false); stage.step(TICK, false);
        leant = Math.max(leant, ...cabin.weight.read().lean.map(Math.abs)); through += 2 * Math.acos(Math.min(1, Math.abs(was.reduce((sum, v, j) => sum + v * flight.heading[j], 0)))) * 180 / Math.PI; was = [...flight.heading];
        const here = holo.read().here, [x, y, z, w] = seatView(flight.view).heading, box = stage.canvas.getBoundingClientRect();
        for (const sp of holo.read().spots.filter((s) => s.kind === 'system' && s.id !== HOME)) {
          const way_ = minus(flight.systems.get(sp.id).position, here), d = far(way_), unit = way_.map((v) => v / d); over++;
          worst = Math.max(worst, separation(new THREE.Vector3(...turned(unit, [-x, -y, -z, w])), new THREE.Vector3(...holo.lies(unit))));
          if (size) { const v = new THREE.Vector3(...unit).applyQuaternion(sky.camera.quaternion.clone().invert()).applyMatrix4(sky.camera.projectionMatrix); off = Math.max(off, Math.hypot(box.left + ((v.x + 1) / 2) * box.width - sp.x, box.top + ((1 - v.y) / 2) * box.height - sp.y)); }
        }
      }
    }
    ok(through > 200 && leant > 0.04 && over > 2000, `she turned ${f(through)}°, the head leant ${f(leant, 3)}, ${over} stars were looked at: too little to tell by`);
    ok(worst < 0.01 && off < 1.5, `in the turn it was ${f(worst, 3)}° out, and a star stood ${f(off)} pixels from its own`);
    return `${f(through, 0)}° turned, the head leaning up to ${f(leant, 2)}: never more than ${f(worst, 4)}° out, nor ${f(off, 2)} pixels from the star in the glass`;
  });

  await test('A press picks what is under the pointer: over every system in sight the star swells and is the one pointed at, and a press sets her course there if she can go', () => {
    const cabin = seat(), { holo, flight } = cabin; let set = 0, pointed = 0;
    for (const turned_ of [[0, 0, 0], [0.4, 0.8, 0]]) {
      holo.put({ span: 14, turned: turned_ }); run(0.1);
      const spots = holo.read().spots.filter((s) => s.kind === 'system');
      for (const sp of spots) {
        if (spots.some((o) => o !== sp && Math.hypot(o.x - sp.x, o.y - sp.y) < 8)) continue; // two in one place: turned, they come apart
        flight.choose(null);
        mouse('pointermove', { clientX: sp.x, clientY: sp.y }); run(TICK * 3);
        ok(holo.read().picked === sp.id, `over ${sp.id} it points at ${holo.read().picked}`); pointed++;
        mouse('pointerdown', { clientX: sp.x, clientY: sp.y }); run(TICK * 2); mouse('pointerup', { clientX: sp.x, clientY: sp.y }); run(TICK * 2);
        const can = flight.reach().some((r) => r.id === sp.id);
        ok((flight.target?.id ?? null) === (can ? sp.id : null), `a press on ${sp.id} set her course for ${flight.target?.id}`); set += can;
        if (turned_[1]) { holo.put({ turned: turned_ }); run(TICK); }
      }
    }
    ok(pointed > 20 && set >= 6, `${pointed} pointed at, ${set} set`);
    return `${pointed} pointed at, ${set} courses set`;
  });

  await test('Names never overlap, at any scale, turned any way, small or all round the seat, on the first day or after trips', () => {
    let most = 0, looked = 0;
    for (const trips of [0, 7]) {
      const cabin = seat(), { holo } = cabin; if (trips) give(cabin, flown());
      for (const size of [0, 0.45, 1]) for (const span of [...holo.read().rests.map((r) => 10 ** r), 4, 20, 150, 9000]) for (const turned_ of [[0, 0, 0], [0.7, 0.4, 0], [-0.5, 1.6, 0.3]]) {
        holo.put({ span, size, turned: turned_ }); run(TICK * 2);
        const names = holo.read().names, box = stage.canvas.getBoundingClientRect();
        for (let i = 0; i < names.length; i++) { ok(names[i].x >= box.left && names[i].x + names[i].w <= box.right && names[i].y >= box.top && names[i].y + names[i].h <= box.bottom, `${names[i].text} runs off the glass`); for (let j = i + 1; j < names.length; j++) ok(!touches(names[i], names[j]), `${names[i].text} is on ${names[j].text} at ${f(span, 4)} light-years`); }
        most = Math.max(most, names.length); looked++;
      }
    }
    ok(most >= 8, `never more than ${most} names at once`);
    return `${looked} views, at most ${most} names`;
  });

  await test('Every system can be reached and chosen by every kind of input: keys alone, a mouse, the ship’s own pointer and a finger', () => {
    // Keys: T brings the hand, right goes from star to star through all of them, Enter sets one she can go to.
    let cabin = seat({ raised: false }), { holo, flight } = cabin;
    tap('t'); run(1.5); ok(holo.raised && holo.up, 'T lights it and brings the hand');
    const all = [...flight.systems.keys()].filter((id) => id !== HOME), met = new Set();
    for (let i = 0; i < all.length; i++) { tap('ArrowRight'); met.add(holo.read().picked); if (i === 2) { tap('Enter'); ok(flight.target?.id === holo.read().picked && !holo.up && holo.raised, 'Enter sets it, and the hand is given back with it still alight'); tap('t'); } }
    ok(all.every((id) => met.has(id)), `keys reached ${met.size} of ${all.length}`);
    run(1.5); const last = holo.read(); ok(last.spots.some((s) => s.id === last.picked), 'and it leant back until the farthest was in sight');
    tap('ArrowUp'); run(1); ok(holo.read().span > last.span * 1.5, 'up leans back'); tap(']'); run(1); ok(holo.read().size > 0.15, '] pulls it larger'); tap('t'); run(1); ok(!holo.raised, 'T again puts it out');

    // A mouse and a finger, by what a hand can do and nothing else: lean back (the wheel; a finger twists the rim) until the system is in sight, drag
    // if others lie in the same place, pull it larger if that is not enough, let go, go to it and press. However she is turned, the crowded ones can be had too.
    const box = stage.canvas.getBoundingClientRect(), spotOf = (id) => { const s = holo.spot(id); return s && s.x > box.left + 4 && s.x < box.right - 4 && s.y > box.top + 4 && s.y < box.bottom - 4 ? s : null; }, crowded = (id, at, by = 12) => holo.read().spots.some((s) => s.id !== id && Math.hypot(s.x - at.x, s.y - at.y) < by);
    const wait = (seconds) => { for (let i = 0; i < seconds * 10; i++) stage.step(1 / 10, false); };
    const by = (kind, ids, heading = null) => {
      cabin = seat(); ({ holo, flight } = cabin); let got = 0, most = 0;
      if (heading) { const n = Math.hypot(...heading); Object.assign(flight, { heading: heading.map((v) => v / n), turning: [0, 0, 0] }); flight.ship.controls.mark = null; run(0.1); }
      const at_ = (at) => ({ clientX: at.x, clientY: at.y, pointerType: kind }); let middle, rim;
      const look = () => { const r = holo.read(); middle = holo.middle(); rim = (r.radius * box.height) / 2 / Math.tan((stage.camera.fov * Math.PI) / 360) / new THREE.Vector3(...r.centre).distanceTo(stage.camera.position); };
      const go = (from, to, seconds = 0.15) => { for (let i = 1; i <= 6; i++) { mouse('pointermove', at_({ x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6 })); stage.step(seconds / 6, false); } };
      const stroke = (from, to) => { mouse('pointerdown', at_(from)); run(TICK * 2); go(from, to); mouse('pointerup', at_(to)); run(TICK * 2); };
      const larger = () => { if (kind === 'mouse') { mouse('pointermove', at_(middle)); wheel(2, middle, true); } else stroke({ x: middle.x + rim * 0.95, y: middle.y }, { x: middle.x + rim * 1.4, y: middle.y }); wait(1.2); look(); };
      const back = () => { if (kind === 'mouse') { mouse('pointermove', at_(middle)); wheel(-1, middle); } else stroke({ x: middle.x + rim * 0.95, y: middle.y }, { x: middle.x + rim * 0.95 * Math.cos(0.35), y: middle.y - rim * 0.95 * Math.sin(0.35) }); wait(0.25); };
      if (!ids) { look(); for (let tries = 0; tries < 9 && !all.every(spotOf); tries++) back(); wait(0.9); ids = all.filter((x) => crowded(x, spotOf(x), 7)); ok(ids.length > 3, `only ${ids.length} are crowded`); tap('Home'); wait(0.8); }
      for (const id of ids) {
        look();
        const there = () => spotOf(id) && (wait(0.9), spotOf(id)); // once it has stopped leaning back
        let at = there(), hand = middle; for (let tries = 0; tries < 40 && !at; tries++) { back(); at = there(); }
        ok(at, `${id} never came in sight`);
        for (let tries = 0; tries < 14 && (!at || crowded(id, at)); tries++) { if (tries % 5 === 4) larger(); const a = tries * 2.4, to = { x: middle.x + 70 * Math.cos(a), y: middle.y + 70 * Math.sin(a) }; stroke(middle, to); hand = to; at = spotOf(id); most = Math.max(most, tries + 1); }
        ok(at && !crowded(id, at), `${id} could not be got clear of its neighbours`);
        flight.choose(null);
        // An unhurried hand: what was turned clear must still be there when it arrives.
        const turned_ = hand !== middle, clear = holo.read().turned; if (kind === 'mouse') { go(hand, at, turned_ ? 0.9 : 0.1); if (turned_) { wait(0.5); const now = spotOf(id); ok(now && Math.abs(holo.read().turned - clear) < 0.1, `${id} did not stay where it had been turned to`); go(at, now, 0.1); at = now; } } else if (turned_) wait(0.8); // it sees where the star is, as the head moves
        mouse('pointerdown', at_(at)); run(TICK * 2); mouse('pointerup', at_(at)); run(TICK * 2);
        ok(holo.read().picked === id, `${kind}: meant ${id}, got ${holo.read().picked}`); ok(holo.read().names.some((n) => n.id === id), `${id}, pointed at, does not say its name`);
        if (flight.reach().some((x) => x.id === id)) { ok(flight.target?.id === id, `${kind}: ${id} was not set`); got++; }
        holo.raise(true); tap('Home'); wait(0.8);
      }
      return { got, most, tried: ids.length };
    };
    const { got: m, most } = by('mouse', all), { got: t } = by('touch', all);
    ok(m >= 6 && t >= 6, `set by mouse ${m}, by finger ${t}`);
    let crowds = 0; for (const heading of [[0.3, -0.5, 0.2, 0.79], [-0.6, 0.1, 0.7, 0.37], [0.5, 0.5, -0.5, 0.5]]) crowds += by('mouse', null, heading).tried;

    // The ship's own pointer, with the mouse held: T puts it on the hologram, and it works it as it works the cabin.
    cabin = seat({ raised: false }); ({ holo, flight } = cabin); stage.held = true; run(0.2);
    tap('t'); run(1.6); ok(stage.freed && holo.up, 'T frees the hand and puts the pointer on it');
    const moved = (x, y) => { for (let i = 0; i < 6; i++) { mouse('pointermove', { movementX: x / 6, movementY: y / 6 }); run(TICK); } };
    let set = 0, behind = 0;
    for (const { id } of flight.reach().filter((r) => r.id !== HOME)) {
      if (!stage.freed) { tap('t'); run(0.5); }
      for (let i = 0; i < 4; i++) { const at = holo.spot(id); moved(at.x - stage.brass.x, at.y - stage.brass.y); }
      // Two that stand one before the other from the seat have to be turned apart first. That is proven above; here it is only the pointer.
      if (holo.read().picked !== id && crowded(id, holo.spot(id), 16)) { behind++; continue; }
      ok(holo.read().picked === id, `the pointer is over ${id} and it points at ${holo.read().picked}`);
      mouse('pointerdown'); run(0.1); mouse('pointerup'); run(0.2);
      ok(flight.target?.id === id && stage.flies && holo.raised, `pressed, her course is ${flight.target?.id}, and the hand is ${stage.flies ? 'back on the stick' : 'still free'}`); set++;
    }
    ok(set >= 5 && behind <= 1, `${set} set with the pointer, ${behind} behind another`);
    stage.held = false;
    return `keys reached all ${all.length}; a mouse and a finger pointed at all ${all.length}; courses set: mouse ${m}, finger ${t}, pointer ${set}; the most crowded took ${most} turn${most === 1 ? '' : 's'} of the hand; turned three other ways, ${crowds} more out of a crowd`;
  });

  await test('It is lit by what was flown and nothing else: on the first day only home burns, and after trips a thread for every leg, a burning star for every one visited and a bead for every world recorded; her reach is told apart', () => {
    const cabin = seat(), { holo, flight } = cabin; holo.put({ span: 25 }); run(0.2);
    const first = holo.read().lit; ok(first.threads === 0 && first.stars === 1 && first.beads === 0 && first.specks > 30, `on the first day: ${JSON.stringify(first)}`);
    const kept = flown(); give(cabin, kept); holo.put({ span: 25 }); run(0.2);
    const lit = holo.read().lit, legs = kept.journal.legs.length, been = Object.keys(kept.journal.visits).length - 1, worlds = Object.keys(kept.ledger.ashore).length;
    ok(legs >= 4 && been >= 4 && worlds >= 1, `the pilot did too little to tell by: ${legs} legs, ${been} stars, ${worlds} worlds`);
    ok(lit.threads === legs && lit.stars === been + 1 && lit.beads === worlds && lit.specks === first.specks - been, `after trips: ${JSON.stringify(lit)}, of ${legs} legs, ${been} stars, ${worlds} worlds`);
    // Reach: what the flight says can be reached is what wears a lamp, there and back or not.
    const reach = flight.reach().filter((r) => r.id !== HOME); ok(reach.some((r) => r.there === 'return') && reach.some((r) => r.there === 'skim'), 'both kinds are in reach');
    for (const s of holo.read().spots.filter((x) => x.kind === 'system' && x.id !== HOME)) ok((s.lamp ?? null) === (reach.find((r) => r.id === s.id)?.there ?? null), `${s.id} wears ${s.lamp}`);
    return `${lit.threads} threads, ${lit.stars} stars, ${lit.beads} beads`;
  });

  await test('Put away it leaves nothing behind, lit it costs little, and leaving frees all of it', async ({ quiet }) => {
    const cabin = seat({ raised: false }), { holo } = cabin, info = stage.renderer.info, gl = stage.renderer.getContext();
    const calls = () => { stage.step(TICK, true); return info.render.calls; };
    give(cabin, flown()); run(0.5); const dark = calls();
    holo.raise(true); run(2); const litCalls = calls(); ok(litCalls > dark, 'alight, it is drawn'); holo.put({ size: 1 }); run(0.2); calls(); holo.put({ size: 0 });
    holo.light(false); run(1.5); ok(!holo.raised && !holo.root.visible && holo.control.away && holo.read().names.length === 0 && holo.read().spots.length === 0, 'put out');
    ok(calls() === dark, `put away, ${calls()} things are drawn where ${dark} were`);
    ok(stage.hands.pick(holo.middle().x, holo.middle().y) !== holo.control, 'and nothing of it is left to press');

    // What a frame takes: without it, with it and all round the seat, in turn, five times over, with nothing else running. How fast the graphics card goes
    // changes from one second to the next, and changes all three alike; so each is held against the frame without it a moment before, and the middle one of the five counts.
    await quiet();
    const px = new Uint8Array(4), drawn = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits until the card has truly done it
    const time = (frames = 40) => { for (let i = 0; i < 5; i++) stage.step(TICK, true); drawn(); const t = performance.now(); for (let i = 0; i < frames; i++) stage.step(TICK, true); drawn(); return (performance.now() - t) / frames; };
    const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1], took = { dark: [], lit: [], round: [], more: [], roundMore: [] };
    for (let i = 0; i < 5; i++) {
      holo.light(false); run(1.5); const d = time(); holo.raise(true); run(2); const l = time(); holo.put({ size: 1 }); run(0.2); const r = time(); holo.put({ size: 0 }); run(0.2);
      took.dark.push(d); took.lit.push(l); took.round.push(r); took.more.push(l - d); took.roundMore.push(r - d);
    }
    const ms = Object.fromEntries(Object.entries(took).map(([k, list]) => [k, middle(list)])), said = `a frame: ${f(ms.dark, 2)} ms dark, ${f(ms.lit, 2)} alight, ${f(ms.round, 2)} all round the seat`;
    ok(ms.more < 5 && ms.roundMore < 6 && ms.round < 16.7, `${said}; each time it was lit it took ${took.more.map((v) => f(v, 2))} more, and all round the seat ${took.roundMore.map((v) => f(v, 2))}`);

    const count = () => { const { geometries, textures } = info.memory; return `${geometries} geometries, ${textures} textures, ${stage.shelf.children.length} controls`; };
    stage.leave(); const before = count();
    for (let i = 0; i < 2; i++) { const c = seat(); give(c, flown()); for (const span of [1e-4, 14, 420, 48000]) { c.holo.put({ span }); run(0.1, true); } }
    stage.leave(); ok(count() === before, `before ${before}; after two more visits ${count()}`);
    return `${said}; ${litCalls - dark} more things drawn`;
  }, { alone: true });
}
