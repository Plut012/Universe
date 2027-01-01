// Proves the hand, the pointer and the harbour: that she comes round to where the mouse points and stops there, that this is the habit
// a beginner does best with, that Tab gives and takes the hand and nothing ever leaves it in the wrong mode, that the harbour stands still, and that the
// whole of it can be played with a mouse and Tab.
import * as THREE from 'three';
import { game, packed, begin } from '../src/game.js';
import { Guide } from '../src/guide.js';
import { habitsFrom } from '../src/pilot.js';
import { Ship } from '../src/ship/ship.js';
import { Flight, RING } from '../src/world/flight.js';
import { cross, dot, plus, size, swing, times, turned, unit } from '../src/world/near-star.js';
import { conditionsNear } from '../src/world/worlds.js';
import { dayNow } from '../src/sky/coords.js';
import { tuning } from '../src/tuning.js';
import { byTheEdge, keepOn, MouseDiver, MouseHand, NEW, offNose, turnTo, USED } from './hand.js';
import { handExhibit } from '../showcase/hand-exhibit.js';
import { arrive, crossTo, dive, dropBeside, GOOD, pass, sunward } from './pilots.js';

const RAD = Math.PI / 180, TICK = 1 / 60, f = (v, n = 1) => v.toFixed(n), DAY = dayNow(new Date(Date.UTC(2026, 11, 31)));
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const off = (a, b) => Math.atan2(size(cross(a, b)), dot(a, b)) / RAD;

export async function mouseHand({ test, ok, near, stars, stage, run }) {
  const fresh = (seed = 3, day = DAY) => new Flight({ ship: new Ship({ seed }), stars, seed, day });
  const the = (flight, id) => flight.worlds.find((w) => w.id === id);
  const nose = (flight) => turned([0, 0, -1], flight.heading), spin = (flight) => Math.hypot(flight.turning[0], flight.turning[1]) / RAD;
  /** Where a way in the sky lies in her own frame. */
  const inShip = (flight, way) => { const [x, y, z, w] = flight.heading; return turned(way, [-x, -y, -z, w]); };
  const key = (k, down = true, more = {}) => document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true, ...more }));
  const mouse = (type, more = {}) => stage.canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true, ...more }));
  const wheel = (steps) => stage.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 * steps, bubbles: true, cancelable: true }));
  /** The mouse moved by so many pixels, over so many frames. */
  const moved = (x, y, frames = 6) => { let gx = 0, gy = 0; for (let i = 1; i <= frames; i++) { const wx = Math.round((x * i) / frames), wy = Math.round((y * i) / frames); mouse('pointermove', { movementX: wx - gx, movementY: wy - gy }); gx = wx; gy = wy; run(TICK); } };
  const seat = (options = {}) => { stage.held = false; stage.pointer = { x: 0, y: 0 }; const c = stage.enter((s) => game(s, { keep: false, seed: 11, day: DAY, habits: { sound: false }, ...options })); stage.held = true; run(0.2); return c; };
  const place = (part) => stage.hands.project(part.grip ?? part.body);
  /** The ship's own pointer brought to a place, as a hand brings it: looking again as it nears, because the head follows a little. */
  const reach = (where) => { for (let i = 0; i < 5; i++) { const p = where(); if (Math.hypot(p.x - stage.brass.x, p.y - stage.brass.y) < 2) break; moved(p.x - stage.brass.x, p.y - stage.brass.y, 6); } run(0.1); };
  const press = () => { mouse('pointerdown'); run(0.1); mouse('pointerup'); run(0.05); };
  const tap = (k, more) => { key(k, true, more); run(0.05); key(k, false, more); run(TICK); };
  const alone = (seed = 3, how = {}) => { const flight = sunward(fresh(seed)); return { flight, hand: new MouseHand(flight, 'follow', { tremble: 0, ...how }) }; };
  /** The mouse of a hand that is only a pair of pixels. */
  const push = (hand, x, y, frames) => { let gx = 0, gy = 0; for (let i = 1; i <= frames; i++) { const wx = Math.round((x * i) / frames), wy = Math.round((y * i) / frames); window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: wx - gx, movementY: wy - gy })); gx = wx; gy = wy; hand.pilot.update(TICK); hand.flight.step(TICK); } };
  const rest = (hand, seconds) => { for (let t = 0; t < seconds; t += TICK) { hand.pilot.update(TICK); hand.flight.step(TICK); } };

  // --- She follows the hand ------------------------------------------------------------------------------------

  await test('She follows the hand: pulled back the nose comes up, she comes round to the mark, slowly at first, stops on it without running past, and is still about a second after the hand is', () => {
    const lines = []; let longest = 0, worst = 0;
    for (const fuel of [1, 0.1]) for (const [x, y, frames] of [[30, 0, 6], [110, 0, 8], [0, 110, 8], [0, -110, 8], [300, 0, 14], [0, 300, 14], [600, 0, 24], [-500, 500, 30], [900, 0, 60]]) {
      const { flight, hand } = alone(); flight.ship.state.fuel = fuel;
      const from = [...flight.heading], px = tuning.flight.markPixels * hand.pilot.screen;
      const early = [Math.round((x * 2) / frames), Math.round((y * 2) / frames)]; push(hand, ...early, 2); const first = spin(flight); ok(first < 5, `no snap: turning at ${f(first)}° a second after two frames`);
      push(hand, x - early[0], y - early[1], frames - 2);
      const { mark } = flight.ship.controls, lead = Math.hypot(hand.pilot.lead.x, hand.pilot.lead.y); ok(mark && lead <= tuning.flight.markLead + 0.01, `the mark leads her by ${f(lead)}°`);
      let still = null, past = 0; const start = nose(flight), axis = unit(cross(start, mark));
      for (let t = 0; t < 4; t += TICK) { hand.pilot.update(TICK); flight.step(TICK); if (spin(flight) > 1.5) still = null; else still ??= t; const n = nose(flight); past = Math.max(past, Math.atan2(dot(cross(mark, n), axis), dot(mark, n)) / RAD); }
      ok(still !== null && still < (lead > 12 ? 2.1 : 1.05), `${x}, ${y} with ${fuel * 100}% fuel: still after ${f(still ?? 9, 2)} s, having ${f(lead)}° to go`);
      ok(off(nose(flight), mark) < 0.2 && past < 0.1, `she stopped ${f(off(nose(flight), mark), 2)}° off the mark, and went ${f(past, 2)}° past it`);
      ok(flight.ship.controls.mark === null, 'and it is gone when she has it');
      const was = nose(flight); rest(hand, 4); ok(off(was, nose(flight)) < 0.05, 'and there she stays');
      if (Math.hypot(x, y) <= 110) { const string = 1 - tuning.flight.markSlack / Math.hypot(x, y), [wx, wy] = [x, y].map((v) => (v * string) / px), [ax, ay, az] = turned(nose(flight), [-from[0], -from[1], -from[2], from[3]]), gx = Math.atan2(ax, -az) / RAD, gy = Math.asin(ay) / RAD; ok(Math.abs(gx - wx) < 0.25 && Math.abs(gy - wy) < 0.25, `${x}, ${y} pixels should turn her ${f(wx)}° right and ${f(wy)}° up: ${f(gx)}, ${f(gy)}`); }
      longest = Math.max(longest, still); worst = Math.max(worst, past); hand.dispose();
    }
    lines.push(`still at most ${f(longest, 2)} s after the hand, never more than ${f(worst, 2)}° past`);
    // The other way up, by the menu; and she is slower at it full than empty.
    const { flight, hand } = alone(); hand.pilot.habits.flipMouse = true; const level = flight.heading; push(hand, 0, 90, 8); rest(hand, 2); ok(turned(nose(flight), [-level[0], -level[1], -level[2], level[3]])[1] < -0.1, 'turned round, pulling back puts the nose down'); hand.dispose();
    const after = [1, 0.1].map((fuel) => { const a = alone(); a.flight.ship.state.fuel = fuel; push(a.hand, 200, 0, 4); rest(a.hand, 0.25); a.hand.dispose(); return spin(a.flight); }); ok(after[1] > after[0] * 1.2, `heavier when full: ${after.map((v) => f(v))}° a second a moment in`);
    return lines.join('; ');
  });

  await test('A trembling hand moves nothing, a small movement is small and exact, and the button steadies her', () => {
    const { flight, hand } = alone(), was = nose(flight);
    const shaken = (t) => [Math.round(1.8 * Math.sin(t * 55)), Math.round(1.8 * Math.sin(t * 47))]; let [px, py] = [0, 0];
    for (let t = 0; t < 10; t += TICK) { const [x, y] = shaken(t); window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: x - px, movementY: y - py })); [px, py] = [x, y]; hand.pilot.update(TICK); flight.step(TICK); }
    ok(off(was, nose(flight)) < 0.02 && !flight.ship.controls.mark, `ten seconds of trembling turned her ${f(off(was, nose(flight)), 3)}°`);
    push(hand, 14, 0, 10); rest(hand, 1.5); const small = off(was, nose(flight)); ok(small > 0.2 && small < 14 / (tuning.flight.markPixels * hand.pilot.screen), `fourteen pixels: ${f(small, 2)}°`);
    push(hand, 220, 0, 10); window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0 })); const left = nose(flight); rest(hand, 2); ok(!flight.ship.controls.mark && off(left, nose(flight)) < 9 && spin(flight) < 0.1, `steadied, she ran on ${f(off(left, nose(flight)))}°`);
    hand.dispose(); return `14 pixels is ${f(small, 2)}°`;
  });

  await test('The mark steadies nothing: gas throws her nose as far with one as without', () => {
    const swung = (mark) => { const flight = arrive(stars, 'sirius', { seed: 7 }); Object.assign(flight, { at: [0, 1.3, 0], velocity: [0, 0, 0], turning: [0, 0, 0] }); if (mark) flight.ship.controls.mark = nose(flight); const from = nose(flight), at = [...flight.at]; let most = 0; for (let t = 0; t < 6; t += TICK) { flight.step(TICK); Object.assign(flight, { at: [...at], velocity: [0, 0, 0] }); most = Math.max(most, off(from, nose(flight))); } return { most, apart: mark ? off(flight.ship.controls.mark, nose(flight)) : 0 }; };
    const bare = swung(false), marked = swung(true); ok(bare.most > 1.5, `the gas should throw her about: ${f(bare.most)}°`); ok(marked.most > bare.most * 0.7 && marked.apart < 0.5, `with a mark, ${f(marked.most)}° against ${f(bare.most)}°, and the mark is thrown with her: ${f(marked.apart, 2)}° apart`);
    return `${f(bare.most)}° without, ${f(marked.most)}° with`;
  });

  await test('The help with a target never fights the mark: put down away from it she stays where she was put, put down on it she settles, and from any side it is easily brought into the ring', () => {
    const { flight, hand } = alone(), px = tuning.flight.markPixels * hand.pilot.screen; flight.choose('sirius');
    const aim = (deg) => { const way = flight.view.aim, side = unit(cross(way, [0, 1, 0])); Object.assign(flight, { heading: swing([0, 0, -1], turned(way, [...times(side, 0), 1])), turning: [0, 0, 0] }); flight.heading = swing([0, 0, -1], unit(plus(way, side, Math.tan(deg * RAD)))); flight.choose('sirius'); };
    // From dead on, moved off by a little and by more: she stays there. Four seconds is long enough for any pull to show.
    for (const deg of [2, 5, 12, 25]) { aim(0.05); rest(hand, 0.3); for (let left = deg; left > 0; left -= 8) { push(hand, Math.min(left, 8) * px, 0, 8); rest(hand, 0.7); } rest(hand, 1.5); const put = flight.offTarget; rest(hand, 4); ok(put > deg * 0.7 && Math.abs(flight.offTarget - put) < 0.4, `moved ${deg}° off it: ${f(put)}°, and four seconds later ${f(flight.offTarget)}°`); }
    // Brought nearer but not to it: that is where it was wanted.
    aim(30); const [ax] = inShip(flight, flight.view.aim); push(hand, Math.sign(ax) * 12 * px, 0, 10); rest(hand, 1.5); const short = flight.offTarget; rest(hand, 4); ok(short > 14 && Math.abs(short - flight.offTarget) < 0.4, `brought to ${f(short)}° of it, and left there: ${f(flight.offTarget)}°`);
    // Put down within a ring's width and a half of it, she takes the last of it herself.
    push(hand, Math.sign(inShip(flight, flight.view.aim)[0]) * (flight.offTarget - 4.5) * px, 0, 12); rest(hand, 4); ok(flight.offTarget < 0.6, `put down 4.5° from it, she settles: ${f(flight.offTarget, 2)}°`);
    hand.dispose();
  });

  await test('The same faulty hand with each habit of the mouse: turning to a star, keeping on Saturn’s edge and skimming a star, the mark is best for somebody new to her', () => {
    const lines = [], sum = {}, said = { follow: 'mark', stays: 'stick that stays', returns: 'stick that springs back' };
    for (const [who, how] of [['new', NEW], ['used', USED]]) for (const habit of ['follow', 'stays', 'returns']) {
      const row = (sum[`${who} ${habit}`] = {});
      for (const degrees of [30, 90, 180]) { const r = []; for (const round of [0, 90, 215, 300]) for (const seed of [1, 2]) r.push(turnTo(sunward(fresh(seed)), habit, degrees, round, { ...how, seed })); row[degrees] = { seconds: middle(r.map((x) => x.seconds)), slowest: Math.max(...r.map((x) => x.seconds)), past: Math.max(...r.map((x) => x.past)), travel: middle(r.map((x) => x.travel)), done: r.every((x) => x.done) }; }
      const edge = [[1, 0.6], [2, 0.7], [3, 0.8]].map(([seed, pace]) => { const flight = fresh(seed); dropBeside(flight, 'saturn'); const { pole } = flight.beside.facts, along = unit(cross(pole, [1, 0, 0])); Object.assign(flight, { at: plus(times(pole, 1.9), along, -3.5), velocity: times(along, pace), turning: [0, 0, 0] }); flight.heading = swing([0, 0, -1], byTheEdge(flight)); flight.ship.controls.throttle = 0; return keepOn(flight, habit, 9, (x) => byTheEdge(x), { ...how, seed }); });
      row.edge = { off: middle(edge.map((x) => x.mean)), travel: middle(edge.map((x) => x.travel)) };
      const skims = ['sirius', 'barnards-star'].map((star) => { const flight = arrive(stars, star, { seed: 7 }); flight.ship.state.fuel = 0.4; const hands = new MouseDiver(flight, habit, { ...how, seed: 7 }), r = flight.ship.readings; let gas = 0; flight.ship.controls.stabiliser = flight.ship.controls.cooling = true; pass(flight, () => flight.phase !== 'cruise' || gas > 14 || r.fuel > 0.99, () => { hands.dot('full', 8); flight.ship.controls.throttle = 0.6; if (flight.skim.depth > 0) gas += 1 / 30; }, 90); const lived = flight.phase === 'cruise', { hull } = r; hands.dispose(); return { lived, off: middle(hands.off), hull, travel: hands.hand.travel / hands.hand.t }; });
      row.skim = { lived: skims.every((x) => x.lived), off: Math.max(...skims.map((x) => x.off)), hull: Math.min(...skims.map((x) => x.hull)), travel: middle(skims.map((x) => x.travel)) };
      lines.push(`${who}, ${said[habit]}: ${[30, 90, 180].map((d) => `${d}° in ${f(row[d].seconds)} s, at worst ${f(row[d].slowest)}, ${f(row[d].past)}° past, ${f(row[d].travel, 0)} px`).join('; ')}; Saturn's edge ${f(row.edge.off)}° off, ${f(row.edge.travel, 0)} px a second; skims ${f(row.skim.off)}° off, hull ${f(row.skim.hull, 2)}${row.skim.lived ? '' : ', LOST'}, ${f(row.skim.travel, 0)} px a second`);
    }
    // She never runs past a mark (see above): what there is of it here is the hand's, whose last stroke may put the mark down up to a degree beyond the star.
    const mark = sum['new follow'];
    for (const other of ['stays', 'returns']) {
      const it = sum[`new ${other}`];
      for (const d of [30, 90, 180]) ok(mark[d].done && mark[d].seconds < it[d].seconds * 0.8 && mark[d].past < 1, `${d}°, somebody new: ${f(mark[d].seconds)} s and ${f(mark[d].past)}° past with the mark, ${f(it[d].seconds)} s and ${f(it[d].past)}° with the ${said[other]}`);
      ok(mark.skim.lived && mark.skim.off < it.skim.off && mark.skim.hull > 0.6, `skimming, ${mark.skim.lived ? 'whole' : 'LOST'}, hull ${f(mark.skim.hull, 2)}, the nose was ${f(mark.skim.off)}° off with the mark, ${f(it.skim.off)}° with the ${said[other]}`);
    }
    ok(mark[30].seconds < 2.5 && mark[180].seconds < 10, `${f(mark[30].seconds)} s for 30°, ${f(mark[180].seconds)} for 180`);
    return lines.join('\n      ');
  });

  // --- Tab ---------------------------------------------------------------------------------------------------------

  await test('Tab frees the hand: she steadies and flies on, the ship’s own pointer comes up, and throttle, switches, lever, feed, tablet, side bays, film and book are all worked by it; Tab again, or a press on the glass, and she is flown, without a twitch', () => {
    const c = seat(), { ship, flight, parts } = c, open = () => ship.controls.throttle, flies = () => stage.flies && !stage.brass.shown && !stage.hands.pointer;
    ok(flies(), 'it begins with the hand on the controls'); moved(260, 0, 10); ok(ship.controls.mark && c.sight.read().aimed && spin(flight) > 3, 'and the mouse moves the mark, which shows');
    ok(Math.hypot(...c.sight.read().aimed.at) > 1 && !c.sight.read().bead, 'and there is no stick to be seen');
    ship.controls.throttle = 0.5; tap('Tab'); run(0.7);
    ok(stage.held && !stage.flies && stage.brass.shown && !ship.controls.mark && !c.sight.read().aimed && spin(flight) < 1 && open() === 0.5, `the hand is free and she steadies: turning at ${f(spin(flight))}° a second`); ok(c.sight.read().dim < 0.5, 'and the sight is dimmed');
    const was = nose(flight), at = [...flight.at]; moved(-90, 40); moved(60, -20); run(0.8); ok(off(was, nose(flight)) < 0.4 && size(plus(flight.at, at, -1)) > 0.1 && !ship.controls.mark, 'the mouse no longer steers her, and she flies on');
    ship.controls.throttle = 0; run(0.5);
    // The eye of the pointer lights over what can be worked, and that thing glows; over nothing neither does.
    const lit = () => stage.brass.element.classList.contains('over');
    reach(() => ({ x: innerWidth * 0.5, y: 60 })); run(0.3); ok(!lit(), 'over the glass it is at rest');
    reach(() => place(parts.charge)); run(0.4); ok(lit() && parts.charge.hot > 0.5 && parts.lever.hot < 0.1, `over the switch it lights, and the switch glows: ${f(parts.charge.hot, 2)}`);
    press(); run(0.3); ok(ship.controls.charge === true, 'pressed, it is thrown'); press(); run(0.3); ok(!ship.controls.charge && !stage.flies, 'and back, and the hand is still free');
    for (const [id, on] of [['crossing', () => null], ['cooling', () => ship.controls.cooling], ['stabiliser', () => ship.controls.stabiliser]]) { reach(() => place(parts[id])); ok(stage.hands.hover.control === parts[id], `pointing at the ${id} switch finds ${stage.hands.hover.control?.name}`); if (id === 'crossing') continue; const now = on(); press(); run(0.2); ok(on() !== now, `${id}`); }
    // The throttle: dragged, wheeled over, and wheeled from anywhere else.
    reach(() => place(parts.throttle)); mouse('pointerdown'); run(0.05); moved(20, -50, 10); mouse('pointerup'); const dragged = open(); ok(dragged > 0.15 && dragged < 0.95, `dragged open to ${f(dragged, 2)}`); reach(() => place(parts.throttle)); wheel(1); run(0.1); ok(open() > dragged, `and wheeled: ${f(dragged, 2)} to ${f(open(), 2)}, over ${stage.hands.hover?.control?.name}`); reach(() => ({ x: innerWidth * 0.5, y: 60 })); const before = open(); wheel(-1); ok(open() < before, 'the wheel over the glass is the throttle'); ship.controls.throttle = 0; run(0.2);
    reach(() => place(parts.lever)); press(); run(0.1); ok(c.state().refused[0], 'the lever, with no course set, says so'); run(1.6);
    // Round to each side by the brass pointers, and what is there.
    reach(() => stage.hands.project(parts.signLeft.body)); press(); run(1); ok(c.looking === 'left', 'the left bay'); const fed = ship.controls.feed; reach(() => place(parts.feed)); press(); run(0.3); ok(ship.controls.feed !== fed, `the feed: ${ship.controls.feed}`); c.gaze('forward', true); run(0.3);
    reach(() => stage.hands.project(parts.signRight.body)); press(); run(1); ok(c.looking === 'right', 'the right bay');
    for (const id of ['film', 'log']) { reach(() => stage.hands.project(parts[id].body)); press(); run(0.6); ok(stage.leaningOn === parts[id], `the ${id} is leant in to`); press(); run(0.8); ok(!stage.leaningOn && !stage.flies, 'and sat back from'); }
    c.gaze('forward', true); run(0.5);
    // Back by a press on the glass: nothing twitches, whatever the hand does in the moment after.
    reach(() => ({ x: innerWidth * 0.5, y: 60 })); const facing = nose(flight); mouse('pointerdown'); ok(flies(), 'the press gives her back at once'); moved(60, 30, 6); mouse('pointerup'); run(0.4); ok(off(facing, nose(flight)) < 0.02 && !ship.controls.mark && ship.controls.yaw === 0, `and she does not twitch: ${f(off(facing, nose(flight)), 3)}°`);
    moved(100, 0); ok(ship.controls.mark, 'and a moment later the mouse is hers again'); run(3);
    tap('Tab'); run(0.2); const again = nose(flight); tap('Tab'); moved(50, 0, 4); run(0.4); ok(flies() && off(again, nose(flight)) < 0.02, 'Tab gives her back as quietly');
    // Held, it is free only for as long as it is held.
    key('Tab'); run(0.6); for (let i = 0; i < 5; i++) { key('Tab', true, { repeat: true }); run(0.03); } ok(!stage.flies && stage.brass.shown, 'held, it frees the hand'); reach(() => place(parts.cooling)); const cool = ship.controls.cooling; press(); ok(ship.controls.cooling !== cool, 'to work something'); key('Tab', false); run(0.1); ok(flies(), 'and gives it back when it comes up');
    // The sticks steady her as well.
    for (const habit of ['stays', 'returns']) { c.habits.mouse = habit; run(0.4); moved(300, 0, 6); run(0.05); ok(ship.controls.yaw > 0.1, habit); tap('Tab'); run(1); ok(!ship.controls.yaw && !c.pilot.hand.x && spin(flight) < 1, `${habit}: steadied`); tap('Tab'); run(0.5); ok(!ship.controls.yaw, 'and still in the middle'); }
    c.habits.mouse = 'follow'; stage.held = false; ok(!stage.brass.shown && !stage.freed, 'and with no mouse held there is no pointer of ours');
  });

  await test('The tablet uses the same pointer: T frees the hand with the pointer on the chart, a star set gives the mouse back, and put away it leaves the hand as it was', () => {
    const c = seat(), { tablet, flight, ship } = c, on = (id) => reach(() => tablet.place(id));
    moved(300, 0, 6); tap('t'); run(0.6); ok(tablet.up && !stage.flies && stage.brass.shown && !ship.controls.mark && spin(flight) < 1.5, 'T: the tablet is up, the hand is free, she steadies');
    const mid = tablet.middle(); ok(Math.hypot(stage.brass.x - mid.x, stage.brass.y - mid.y) < 12, 'and the pointer is on the chart');
    on('barnards-star'); ok(tablet.read().picked === 'barnards-star' && !flight.target, 'the star under it is hooped, and nothing is set yet'); moved(9, -7); run(0.1); ok(tablet.read().picked === 'barnards-star', 'near enough is near enough');
    const was = nose(flight); press(); moved(80, 60, 4); run(0.5); ok(flight.target?.id === 'barnards-star' && !tablet.up && stage.flies && off(was, nose(flight)) < 0.05, `one press: bound for ${flight.target?.id}, and the mouse is hers again without a twitch`);
    tap('t'); run(0.5); tap('t'); run(0.4); ok(!tablet.up && stage.flies && flight.target?.id === 'barnards-star', 'T and T again changes nothing');
    tap('Tab'); run(0.2); tap('t'); run(0.5); tap('t'); run(0.4); ok(!tablet.up && !stage.flies, 'freed by Tab before, the hand is still free after'); tap('t'); run(0.6); on('sirius'); press(); run(0.4); ok(flight.target?.id === 'sirius' && stage.flies, 'but a star set gives the mouse back');
    tap('t'); run(0.5); tap('Tab'); run(0.4); ok(!tablet.up && stage.flies, 'Tab, with the tablet up, puts it away and flies'); tap('t'); run(0.5); reach(() => ({ x: innerWidth * 0.6, y: 60 })); press(); run(0.3); ok(!tablet.up && stage.flies, 'and so does a press on the glass');
    tap('t'); run(0.4); tap('ArrowRight'); tap('Enter'); run(0.4); ok(!tablet.up && stage.flies && flight.target, 'by arrows and Enter it is the same');
    // Raised by hand, from the lens.
    tap('Tab'); reach(() => stage.hands.project(tablet.lens)); press(); run(0.6); ok(tablet.up && !stage.flies, 'the lens raises it'); on('alpha-centauri'); press(); run(0.4); ok(flight.target?.id === 'alpha-centauri' && stage.flies, 'and a star set flies');
    // It falls by itself in a jump, and takes nothing with it.
    tap('t'); run(0.4); flight.phase = 'jumping'; flight.trip ??= { from: flight.system, to: flight.target, way: [0, 0, -1], leftFrom: flight.at, past: null, seconds: 99, rough: 0, bodies: null, worlds: [] }; run(0.4); ok(!tablet.up && stage.flies, 'a jump puts it away, and the hand is back'); stage.held = false;
  });

  await test('By keys alone every control in view can still be stepped to and worked, and Tab lets go of it', () => {
    const c = seat(), { ship } = c, names = [], shift = () => tap('Tab', { shiftKey: true }), now = () => stage.hands.controls.find((x) => x.focused);
    for (let i = 0; i < 30; i++) { shift(); if (!now()) break; names.push(now().name); ok(stage.flies, 'stepping does not free the mouse'); if (now() === c.parts.cooling) { const was = ship.controls.cooling; now().element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); run(0.2); ok(ship.controls.cooling !== was, 'Enter works it'); } }
    ok(!now() && names.length >= 9 && new Set(names).size === names.length && ['Throttle', 'Cooling', 'Drive lever', 'Charge the drive'].every((n) => names.includes(n)), `stepped through ${names.join(', ')}`); ok(!names.some((n) => n.startsWith('Chart')), 'and not to a chart that is not there');
    shift(); ok(now(), 'and round again'); key('ArrowUp'); run(0.1); key('ArrowUp', false); ok(!ship.controls.pitch, 'its arrows are its own'); tap('Tab'); ok(!now() && stage.flies, 'Tab lets go of it'); key('ArrowDown'); run(0.4); ok(ship.controls.pitch > 0.9, 'and the arrows are the stick again'); key('ArrowDown', false);
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); stage.held = false; document.body.dispatchEvent(e); ok(!e.defaultPrevented && !stage.freed, 'where the game does not hold the mouse, Tab is the browser’s');
    return `${names.length} in view from the seat`;
  });

  await test('Tab, T, Esc, P, losing the window and clicks, in any order and at every awkward moment, never leave the mouse in the wrong mode, and Tab never lets go of it', async () => {
    const kept = localStorage.getItem('space-console.game'), frame = Object.assign(document.createElement('iframe'), { src: '../index.html', style: 'width:960px;height:540px' });
    try {
      localStorage.removeItem('space-console.game'); document.body.append(frame);
      const page = frame.contentWindow, until = performance.now() + 20000; while (!page.game && performance.now() < until) await new Promise((r) => setTimeout(r, 50));
      const { stage: s, pause } = page.game, doc = page.document, $ = (id) => doc.getElementById(id), c = s.cockpit; s.frozen = true; c.save = () => {};
      const tick = (ms = 0) => new Promise((done) => setTimeout(done, ms)), says = (type) => doc.dispatchEvent(new page.Event(type)); let locked = null, wide = null, lost = 0, asked = 0;
      page.matchMedia = (q) => ({ matches: q.includes('any-pointer: fine') });
      Object.defineProperty(doc, 'pointerLockElement', { get: () => locked, configurable: true }); Object.defineProperty(doc, 'fullscreenElement', { get: () => wide, configurable: true });
      s.canvas.requestPointerLock = () => { asked++; locked = s.canvas; says('pointerlockchange'); return Promise.resolve(); }; doc.exitPointerLock = () => { lost++; locked = null; says('pointerlockchange'); };
      doc.documentElement.requestFullscreen = () => { wide = doc.documentElement; says('fullscreenchange'); return Promise.resolve(); };
      s.canvas.setPointerCapture = () => { throw new Error('a browser refuses to capture a mouse it has locked'); };
      const go = (n) => { for (let i = 0; i < n; i++) s.step(TICK, false); }, on = (type, k, more) => doc.body.dispatchEvent(new page.KeyboardEvent(type, { key: k, code: k, bubbles: true, cancelable: true, ...more })), m = (type, more = {}) => s.canvas.dispatchEvent(new page.PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true, ...more }));
      $('paused').click(); await tick(20); ok(s.flies && !s.paused, 'aboard, she is flown');
      // A switch can be pressed though the browser will not have a locked mouse captured.
      on('keydown', 'Tab'); on('keyup', 'Tab'); go(20); for (let i = 0; i < 4; i++) { const q = s.hands.project(c.parts.charge.grip); s.brass.to(q.x, q.y); m('pointermove', { movementX: 0, movementY: 0 }); go(6); } m('pointerdown'); go(3); m('pointerup'); go(3); ok(c.ship.controls.charge, 'the pointer throws a switch'); m('pointerdown'); go(3); m('pointerup'); on('keydown', 'Tab'); on('keyup', 'Tab'); go(20); ok(s.flies && !c.ship.controls.charge, 'and back');
      let seed = 5; const roll = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; }, down = new Set(), counts = { flying: 0, free: 0, paused: 0 }, trail = [];
      const acts = {
        tab: () => { on('keydown', 'Tab'); go(1); on('keyup', 'Tab'); }, holdTab: () => { on('keydown', 'Tab'); down.add('Tab'); go(roll(40)); }, upTab: () => { on('keyup', 'Tab'); down.delete('Tab'); }, t: () => { on('keydown', 't'); on('keyup', 't'); },
        p: async () => { on('keydown', 'p'); on('keyup', 'p'); await tick(5); }, esc: () => { if (locked) { locked = null; says('pointerlockchange'); } wide = null; says('fullscreenchange'); }, blur: () => { page.dispatchEvent(new page.Event('blur')); if (roll(2)) acts.esc(); },
        press: () => { m('pointerdown'); go(roll(4)); m('pointerup'); }, half: () => m('pointerdown'), lift: () => m('pointerup'), move: () => m('pointermove', { movementX: roll(300) - 150, movementY: roll(240) - 120 }), look: () => { m('pointerdown', { button: 2, buttons: 2 }); m('pointermove', { movementX: roll(200) - 100, buttons: 2 }); if (roll(2)) m('pointerup', { button: 2 }); },
        star: () => { const lit = c.tablet.marks.filter((k) => k.lamp); if (c.tablet.up && lit.length && s.freed) { const at = c.tablet.place(lit[roll(lit.length)].id); s.brass.to(at.x, at.y); m('pointermove', { movementX: 0, movementY: 0 }); go(1); acts.press(); } }, step: () => { on('keydown', 'Tab', { shiftKey: true }); on('keyup', 'Tab', { shiftKey: true }); },
        aside: () => { const k = 'qe'[roll(2)]; on('keydown', k); go(roll(50)); on('keyup', k); }, time: () => go(roll(30)), enter: () => { on('keydown', 'Enter'); on('keyup', 'Enter'); }, menu: async () => { if (!s.held) { $('menu').click(); if (!$('drawer').hidden) $('menu').click(); await tick(2); } },
      };
      const names = Object.keys(acts);
      for (let i = 0; i < 700; i++) {
        const name = names[roll(names.length)], was = lost, held = s.held, hush = s.paused; await acts[name](); go(1); trail.push(name); if (trail.length > 8) trail.shift();
        const say = () => `after ${trail.join(', ')}: paused ${s.paused}, held ${s.held}, free ${s.freed}, tablet ${c.tablet.up}`;
        ok(s.held === (locked === s.canvas), say()); ok(s.brass.shown === s.freed && (s.hands.pointer === s.brass) === s.freed && s.hands.mouseGone === s.held, `the pointer and the mode disagree ${say()}`);
        if (['tab', 'holdTab', 'upTab', 't', 'press', 'half', 'star', 'step', 'move'].includes(name)) ok(lost === was && s.held === held && s.paused === hush, `the mouse was let go ${say()}`);
        if (s.paused) { counts.paused++; ok(!s.held && !s.freed && !s.hands.held.size && !c.ship.controls.mark && !$('paused').hidden, `paused, but not at rest ${say()}`); if (roll(3)) { on('keyup', 'Tab'); down.clear(); $('paused').click(); await tick(5); go(1); ok(!s.paused && s.held && s.flies === !c.tablet.up, `going on, she is flown, unless the tablet was up ${say()}`); } continue; }
        ok(!(c.tablet.up && s.flies), `the tablet is up and the mouse flies her ${say()}`); counts[s.flies ? 'flying' : 'free']++;
        // What the mouse does now is what the mode says.
        if (roll(4) === 0) { m('pointerup'); m('pointerup', { button: 2 }); go(25); if (s.paused || !s.held) continue; const { x, y } = s.brass, flies = s.flies; m('pointermove', { movementX: -40, movementY: 30 }); if (c.pilot.look.on) continue; ok(flies ? !!c.ship.controls.mark || c.flight.phase !== 'cruise' : !c.ship.controls.mark && (s.brass.x !== x || s.brass.y !== y || x < 2 || y > page.innerHeight - 3), `the mouse does not do what it should ${say()}`); }
      }
      ok(counts.flying > 60 && counts.free > 60 && counts.paused > 30, JSON.stringify(counts));
      if (s.paused) { $('paused').click(); await tick(5); } if (s.freed) acts.tab(); go(30); ok(s.flies, 'and from wherever it was, one Tab flies her'); s.sound.context = null;
      return `700 things done: ${counts.flying} times left flying, ${counts.free} free, ${counts.paused} paused; asked for the mouse ${asked} times`;
    } finally { frame.remove(); await new Promise((r) => setTimeout(r, 100)); if (kept === null) localStorage.removeItem('space-console.game'); else localStorage.setItem('space-console.game', kept); }
  });

  await test('What the mouse was before is kept if it was chosen, and the mark is for everybody else', () => {
    ok(habitsFrom(undefined).mouse === 'follow' && habitsFrom({ stickReturns: false, flipMouse: true }).mouse === 'follow' && habitsFrom({ stickReturns: false, flipMouse: true }).flipMouse, 'a new player, and one who never chose');
    ok(habitsFrom({ stickReturns: true }).mouse === 'returns' && habitsFrom({ mouseRolls: true }).mouse === 'stays' && habitsFrom({ mouse: 'stays' }).mouse === 'stays' && habitsFrom({ mouse: 'wings' }).mouse === 'follow' && !('stickReturns' in habitsFrom({ stickReturns: true })), 'and one who did');
  });

  await test('The tablet tells of Tab once, when a switch is wanted and the hand is on the controls, and never again once it has been used or read', () => {
    const at = (hand, state = {}) => { const flight = fresh(), guide = new Guide({ ship: flight.ship, flight, state }); guide.hand = hand; flight.choose('sirius'); flight.heading = swing([0, 0, -1], flight.view.aim); return { flight, guide }; }, tells = (g) => /Tab/.test(g.step(TICK).text);
    const a = at('flying'); ok(a.guide.step(TICK).id === 'charge' && tells(a.guide) && a.guide.step(TICK).offer, 'with a switch to throw, it says so'); let t = 0; while (tells(a.guide) && t < 30) t += TICK; ok(t > 4 && t < 12, `for ${f(t)} s in all`); ok(!tells(at('flying', a.guide.save()).guide), 'and not in the next game either');
    const b = at('flying'); b.guide.step(TICK); b.guide.hand = 'free'; b.guide.step(TICK); b.guide.hand = 'flying'; ok(!tells(b.guide), 'found, it is not told'); ok(!tells(at(null).guide), 'nor to somebody with no mouse held');
    const old = at('flying', { done: { charge: true, pick: true, turn: true }, trips: 4 }); ok(old.guide.step(TICK).offer && tells(old.guide), 'a player from before it was there is told, once, unasked');
  });

  // --- The harbour ---------------------------------------------------------------------------------------------------

  await test('The harbour stands still: from a new game, hands off for five minutes, Earth has not moved in the window; a touch of the stick moves only the nose; and whatever is done, Earth is never set swinging', () => {
    const flight = fresh(), { ship } = flight, earth = the(flight, 'earth'), seen = () => inShip(flight, times(unit(flight.at), -1)), first = seen(), at = [...flight.at]; flight.step(TICK);
    // The ring: where a thing goes round once in a sidereal day. Kepler, in kilometres: GM of Earth 398600.44.
    near(size(flight.at) * 6371, Math.cbrt(398600.44 * (86164.09 / (2 * Math.PI)) ** 2), 15, 'kilometres from the middle of Earth'); near(dot(unit(flight.at), earth.facts.pole), 0, 1e-6, 'over the equator'); near(flight.pass.height, RING, 0.01, 'height');
    const across = 2 * Math.asin(1 / size(flight.at)) / RAD, wide = Math.atan2(first[0], -first[2]) / RAD, up = Math.asin(first[1]) / RAD; ok(across > 15 && Math.abs(wide) < 20 && up < 0 && up > -8, `Earth is ${f(across)}° across, ${f(wide)}° to the right and ${f(-up)}° below the nose`);
    ok(dot(unit(flight.at), unit(times(earth.at, -1))) > 0.4, 'with most of what is seen in daylight'); for (const w of flight.worlds) if (w !== earth) ok(off(flight.toWorld(w).direction, times(unit(flight.at), -1)) > 10, `${w.id} is behind Earth`);
    pass(flight, (t) => t > 300, () => {}, 400); ok(off(first, seen()) < 0.05 && size(plus(flight.at, at, -1)) < 0.02 && flight.port, `five minutes later it has moved ${f(off(first, seen()), 3)}°, and she ${f(size(plus(flight.at, at, -1)), 4)} radii`);
    const hand = new MouseHand(flight, 'follow', { tremble: 0 }); push(hand, 60, 20, 6); rest(hand, 3); const turned_ = off(first, seen()); ok(turned_ > 3 && size(plus(flight.at, at, -1)) < 0.02, `a touch turned her nose ${f(turned_)}°, and moved her ${f(size(plus(flight.at, at, -1)), 4)} radii`); const now = seen(); rest(hand, 20); ok(off(now, seen()) < 0.05, 'and it stays there'); hand.dispose();
    // The throttle, touched and shut again: she goes a little way and is stopped. Earth moves only as she does.
    ship.controls.throttle = 0.3; pass(flight, (t) => t > 1.5); ship.controls.throttle = 0; pass(flight, (t) => t > 12); const stopped = seen(), there = [...flight.at]; ok(flight.port && size(flight.velocity) < 0.02 && off(now, stopped) < 8, `after a touch of the throttle: ${f(off(now, stopped))}°, at ${f(size(flight.velocity), 3)}`); pass(flight, (t) => t > 60); ok(off(stopped, seen()) < 0.3 && size(plus(flight.at, there, -1)) < 0.1, 'and she is not set swinging');
    // Every day of the year, at any hour.
    for (let i = 0; i < 40; i++) { const x = fresh(1, DAY + i * 9.37), to = times(unit(x.at), -1); for (const w of x.worlds) if (w.id !== 'earth') ok(off(x.toWorld(w).direction, to) > 9, `day ${i}: ${w.id} behind Earth`); ok(Math.abs(off(inShip(x, to), first)) < 1, 'and Earth is in the same place in the window'); }
    return `Earth is ${f(across)}° across; after five minutes it had moved ${f(off(first, first), 3)}°`;
  });

  await test('Leaving is point, throttle, go; making port is no harder than it was, from low, high or either side; and an old save in the low berth wakes in the new one', () => {
    const flight = fresh(), way = nose(flight); flight.ship.controls.throttle = 1; const gone = pass(flight, () => !flight.port, () => {}, 30); ok(gone < 8 && off(unit(flight.velocity), way) < 3, `out of port in ${f(gone)} s, going where she points`); ok(crossTo(flight, 'mars') !== null, 'and away');
    const took = []; for (const [high, side, pace] of [[8, [1, 0.2, 0], 0.5], [5, [0, 1, 0.1], 0.6], [2, [0, 0.3, 1], 0.4], [1, [1, 0, 1], 0.3], [3, [0, -1, 0.2], 0.65]]) {
      const x = fresh(), at = times(unit(side), 1 + high), level = unit(cross(at, [0.3, 1, 0.2])); Object.assign(x, { port: false, away: true, calling: 0, at, velocity: times(level, pace), pass: { ...x.pass, resting: false } }); let slid = 0; const from = unit(at), t = pass(x, () => x.port, () => {}, 10); ok(x.port && t < 3, `${high} radii up at ${pace}: in port after ${f(t)} s`); took.push(t);
      pass(x, (s) => s > 20, () => { slid = Math.max(slid, off(from, unit(x.at))); }); ok(slid < 25 && Math.abs(x.pass.height - RING) < 0.1 && size(x.velocity) < 0.02, `brought straight to the ring: ${f(x.pass.height)} up, ${f(slid)}° round on the way, at ${f(size(x.velocity), 3)}`);
    }
    // The jump home, a tow and waking all end in the ring too, with Earth in the window where it always is.
    for (const how of ['alpha-centauri', 'sirius', 'barnards-star']) { const x = arrive(stars, how, { seed: 4 }); x.ship.state.fuel = 0; pass(x, () => x.phase === 'towed', () => {}, 5); pass(x, () => x.phase === 'cruise', () => {}, 30); const to = inShip(x, times(unit(x.at), -1)); ok(x.port && Math.abs(size(x.at) - 1 - RING) < 0.02 && Math.atan2(to[0], -to[2]) / RAD > 5 && Math.atan2(to[0], -to[2]) / RAD < 24 && Math.abs(Math.asin(to[1])) / RAD < 8, `home from ${how}: Earth ${f(Math.atan2(to[0], -to[2]) / RAD)}° right, ${f(Math.asin(to[1]) / RAD)}° up`); }
    // A game saved by the version before this one, in the low berth.
    const world = begin(stars, null, 5, DAY), old = JSON.parse(JSON.stringify(packed(world, {}))); Object.assign(old.flight, { version: 3, lying: true, at: [0, 1.75, 0], velocity: [0.29, 0, 0], turning: [0, 0.1, 0], heading: [0, 0, 0, 1] }); delete old.flight.tossed; old.ship.state.fuel = 0.5; delete old.ship.controls.mark; old.habits = { sound: false, stickReturns: false, flipMouse: true };
    const woken = begin(stars, old, 9, DAY); ok(woken.resumed && woken.flight.port && Math.abs(size(woken.flight.at) - size(world.flight.at)) < 1e-6 && size(woken.flight.velocity) === 0, `it wakes ${f(size(woken.flight.at) - 1)} radii up`); pass(woken.flight, (t) => t > 8); ok(woken.flight.port && woken.flight.ship.readings.fuel === 1 && size(woken.flight.velocity) < 0.01, 'filled, and standing still');
    return `in port ${f(Math.max(...took))} s after shutting the throttle, at most`;
  });

  await test('High over a world her thrusters hold her; lower, the pull beats them, and it is told before it matters; moving or under power, nothing is changed', () => {
    const over = (id, high, more = {}) => { const flight = fresh(), w = the(flight, id), side = unit(cross(w.facts.pole, [1, 0, 0])); Object.assign(flight, { crossing: null, port: false, away: true, beside: w, at: times(side, 1 + high), velocity: [0, 0, 0], turning: [0, 0, 0], pass: { id, frames: [], taking: 0, low: false, resting: false, height: high, depth: 0, closing: 0 }, ...more }); return flight; }, fallen = (flight, seconds) => { const from = size(flight.at); pass(flight, (t) => t > seconds || flight.phase !== 'cruise'); return from - size(flight.at); };
    for (const id of ['mars', 'saturn', 'venus', 'neptune']) { const drop = fallen(over(id, 6), 60); ok(Math.abs(drop) < 0.02, `6 radii over ${id}, a minute later she has sunk ${f(drop, 3)}`); }
    const slow = over('saturn', 6); slow.velocity = [0.12, 0.05, 0]; pass(slow, (t) => t > 25); ok(size(slow.velocity) < 0.02, `and slow, she comes to rest: ${f(size(slow.velocity), 3)}`);
    // They can only push so hard: they weaken as the pull nears it, and under that she falls exactly as anything does.
    const g = (flight) => conditionsNear(flight.beside, flight.at).gravity, first = (high) => { const flight = over('saturn', high), pull = g(flight); flight.step(TICK); return size(flight.velocity) / TICK / pull; };
    ok(first(6) < 0.01 && first(2) > 0.05 && first(2) < 0.98 && Math.abs(first(1) - 1) < 1e-3 && Math.abs(first(0.4) - 1) < 1e-3, `share of the pull she feels, at 6, 2, 1 and 0.4 radii: ${[6, 2, 1, 0.4].map((h) => f(first(h), 2))}`);
    // Going by, or with the engine on, it is as it always was: the pull and nothing else.
    const by = over('saturn', 3, { velocity: [0.4, 0, 0] }), before = [...by.velocity], pull = conditionsNear(by.beside, by.at).pull; by.step(1 / 120); ok(size(plus(plus(by.velocity, before, -1), pull, -1 / 120)) < 1e-9, 'moving, only gravity');
    const on = over('saturn', 6); on.ship.controls.throttle = 0.1; on.step(1 / 120); ok(on.holding === 0, 'under power, no thrusters');
    // She can tell. The light under LOW is on, and the winged dot shows which way, long before she is in the air; and nothing is lit where she is held.
    const lines = []; for (const [id, high] of [['saturn', 1.7], ['mars', 1.2], ['venus', 1.8]]) { const flight = over(id, high); let warned = null, end = null; const t0 = pass(flight, (t) => { if (flight.sinking < 14) warned ??= t; if (flight.pass?.depth > 0.05 || flight.phase !== 'cruise') end ??= t; return end !== null; }, () => {}, 120); ok(warned !== null && t0 - warned > 5, `${id}: told ${f(t0 - (warned ?? t0))} s before`); lines.push(`${id} ${f(t0 - warned)} s`); } ok(over('mars', 6).sinking === Infinity && fresh().sinking === Infinity, 'and not where she is held, or in port');
    return `told before the air or the ground: ${lines.join(', ')}`;
  });

  await test('In the cabin LOW lights for a ship left to fall, and she cannot start for a planet straight through Earth from her berth', () => {
    const c = seat(), { flight } = c, w = the(flight, 'mars'); Object.assign(flight, { port: false, away: true, beside: w, at: times(unit(cross(w.facts.pole, [1, 0, 0])), 2.3), velocity: [0, 0, 0], pass: { id: 'mars', frames: [], taking: 0, low: false, resting: false, height: 1.3, depth: 0, closing: 0 } });
    run(1); let t = 1; while (c.state().lamps.low < 0.4 && t < 20 && flight.phase === 'cruise') { run(0.1); t += 0.1; } ok(c.state().lamps.low > 0.4 && flight.pass.height > 1, `lit after ${f(t)} s, ${f(flight.pass.height)} radii up`); flight.ship.controls.throttle = 1; run(1); ok(c.state().lamps.low < 0.2, 'and out with the engine on'); stage.held = false;
    const x = fresh(); x.heading = swing([0, 0, -1], times(unit(x.at), -1)); ok(x.cross(true) === 'blocked' && !x.crossing && x.beside, 'through Earth, no'); const y = fresh(); ok(y.cross(true) === null, 'past it, yes');
  });

  // --- All of it -------------------------------------------------------------------------------------------------------

  await test('With the mouse and Tab and nothing else, a trembling late hand goes from a new game to a planet, passes it, and comes home into port', () => {
    const c = seat(), { flight, ship, ledger, parts } = c, keys = [], hears = (e) => { if (e.isTrusted === false) keys.push(e.key); }; window.addEventListener('keydown', hears, true);
    const hand = new MouseHand(flight, 'follow', { seed: 3, cabin: c, tick: () => run(TICK) }), wants = (v) => { if (Math.abs(ship.controls.throttle - v) > 0.05) wheel(ship.controls.throttle < v ? 0.6 : -0.6); };
    /** Flies towards a way for a moment, with the wheel on a throttle. */
    const fly = (way, throttle = null, seconds = 0.1) => { for (let t = 0; t < seconds; t += TICK) hand.step(way); if (throttle !== null) wants(throttle); };
    const free = () => { if (stage.flies) tap('Tab'); ok(!stage.flies, 'freed'); }, back = () => { if (!stage.flies) tap('Tab'); ok(stage.flies, 'flying'); };
    let where = 'start';
    try {
      const across = (id) => {
        const w = the(flight, id), way = () => flight.toWorld(w).direction; let t = 0; where = `to ${id}`;
        for (; t < 60 && !(off(nose(flight), way()) < 2.5 && spin(flight) < 3 && flight.heeded === w); t += 0.1) fly(way(), flight.beside && !flight.port ? 0.7 : null); ok(flight.heeded === w, `${id} is pointed out: ${flight.heeded?.id}`);
        // The switch, by hand; then the hand stays on it, she holds on the world, and the wheel keeps the hoop open.
        for (let i = 0; i < 20 && !flight.crossing; i++) { free(); reach(() => place(parts.crossing)); press(); run(0.2); if (!flight.crossing) { back(); run(0.35); for (let k = 0; k < 12; k++) fly(way(), 0.8); } } ok(flight.crossing === 'on', `crossing to ${id}: ${flight.crossing}`);
        // Out of the ring on the way: the hand goes back to flying until she is on it again.
        for (; t < 160 && flight.crossing === 'on'; t += 0.1) { const { distance, seconds } = flight.toWorld(w); if (distance > 90 && off(nose(flight), way()) > 2) { back(); fly(way()); } else if (stage.flies) { free(); reach(() => place(parts.crossing)); } else run(0.1); if (distance < 14) { reach(() => place(parts.crossing)); press(); break; } wheel(seconds > 5 ? 0.7 : -0.7); }
        run(1.2); ok(flight.beside === w, `${id}: ${flight.phase}, ${flight.crossing}, beside ${flight.beside?.id} after ${f(t)} s, ${f(flight.toWorld(w).distance, 0)} of its radii off, ${f(off(nose(flight), way()))}° off the nose, throttle ${f(ship.controls.throttle, 2)}, ${stage.flies ? 'flying' : 'free'}, over ${stage.hands.hover?.control?.name}`); back(); run(0.35); return t;
      };
      const there = across('mars'); where = 'the pass'; let low = false, t = 0;
      for (; t < 90 && flight.phase === 'cruise' && !(low && flight.pass.height > 3.2); t += 0.1) { const up = unit(flight.at), h = flight.pass.height; let level = plus(flight.velocity, up, -dot(flight.velocity, up)); if (size(level) < 0.05) level = cross(up, [0.3, 1, 0.2]); low ||= h < 1.7; fly(low ? unit(plus(up, unit(level), 1.2)) : unit(plus(times(up, -size(flight.at)), unit(level), 2.2)), low ? 0.8 : 0.5); }
      ok(low && flight.phase === 'cruise' && ledger.aboard.mars?.passes === 1, `a pass of Mars: ${flight.phase}, ${JSON.stringify(ledger.save())}`);
      const home = across('earth'); where = 'into port'; for (t = 0; t < 60 && !flight.port && flight.phase === 'cruise'; t += 0.1) { if (flight.pass.height > tuning.port.reach - 1) fly(times(unit(flight.at), -1), 0.5); else { if (ship.controls.throttle > 0 || size(flight.velocity) > 0.5) wheel(-1); run(0.1); } } ok(flight.port && ledger.ashore.mars?.passes === 1, `in port: ${flight.phase}, ${f(flight.pass?.height ?? 0)} up`); run(7);
      ok(ship.readings.fuel === 1 && ship.readings.hull === 1, 'whole again'); ok(keys.length >= 4 && keys.every((k) => k === 'Tab'), `keys pressed: ${[...new Set(keys)]}`);
      return `Mars in ${f(there, 0)} s, home in ${f(home, 0)} s, into port in ${f(t, 0)} s; Tab ${keys.length} times`;
    } catch (e) { e.message = `${where}: ${e.message}`; throw e; } finally { window.removeEventListener('keydown', hears, true); stage.held = false; }
  });

  await test('The exhibit of the three habits: five stars into the ring with each, the same five, and it keeps the time', () => {
    const took = {}; let first = null;
    for (const habit of ['follow', 'stays', 'returns']) {
      stage.held = false; const c = stage.enter((s) => handExhibit(s, { habit })); stage.held = true; run(0.5); const { flight } = c, order = []; ok(c.habits.mouse === habit && !c.course().going, 'the clock waits for the hand');
      const hand = new MouseHand(flight, habit, { seed: 2, ...USED, cabin: c, tick: () => run(TICK) }); let t = 0;
      for (; t < 150 && c.course().at < c.course().of; t += TICK) { if (order.at(-1) !== flight.target?.id) order.push(flight.target?.id); hand.step(flight.view.aim ?? nose(flight)); }
      ok(c.course().at === 5, `${habit}: only ${c.course().at} of ${c.course().of} after ${f(t, 0)} s`); took[habit] = c.course().seconds; first ??= order.join(); ok(order.join() === first && document.body.textContent.includes(`${took[habit].toFixed(1)} s`), `the same course, and its time on the strip: ${order}`);
    }
    stage.held = false; return Object.entries(took).map(([k, v]) => `${k} ${f(v)} s`).join(', ');
  });
  stage.leave();
}
