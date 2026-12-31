// Proves the star's power: that fuel is seen and heard going in, that what she sees, hears and is shaken by all grow
// with depth so that depth can be told without a gauge, that harm breaks things in one order and the marks are the
// ship's own, saved with her and mended at home, and that none of it costs memory dive after dive.
import * as THREE from 'three';
import { game, packed } from '../src/game.js';
import { Ship, BREAKS } from '../src/ship/ship.js';
import { ShipSound } from '../src/ship-sound.js';
import { Sound } from '../src/sound.js';
import { makeSpace } from '../src/space/space.js';
import { seatView } from '../src/cabin/seat.js';
import { placeBodies } from '../src/world/near-star.js';
import { tuning } from '../src/tuning.js';
import { arrive, dropBeside, hover } from './pilots.js';
import { Flight } from '../src/world/flight.js';
import { swing, unit } from '../src/world/near-star.js';

const f = (v, n = 2) => v.toFixed(n), RATE = 24000;
const rising = (list) => list.every((v, i) => !i || v > list[i - 1]);

export async function starPower({ test, ok, near, stars, stage, run }) {
  /** A flight alone with one star, and the means to hold it at a depth. */
  const beside = (id, how = {}, seed = 7) => {
    const flight = arrive(stars, id, { seed });
    flight.bodies = placeBodies(flight.system, flight.dice).slice(0, 1);
    flight.ship.state.fuel = 0.3;
    const hold = hover(flight, how);
    flight.step = hold; hold(1 / 60);
    return { flight, ship: flight.ship, hold };
  };
  /** The real game, seated, with her held at a depth of a star. */
  const seated = (id, how = {}, options = {}) => {
    stage.pointer = { x: 0, y: 0 };
    const c = stage.enter((s) => game(s, { keep: false, seed: 11, habits: { sound: false }, ...options })), { flight, ship } = c;
    c.pilot.update = () => {};
    if (id) {
      Object.assign(flight, { system: flight.systems.get(id), bodies: placeBodies(flight.systems.get(id), flight.dice).slice(0, 1), worlds: [], beside: null, port: false, crossing: null, pass: null, away: true });
      ship.state.fuel = 0.3;
      c.hold = hover(flight, how);
      flight.step = c.hold;
    }
    run(0.2);
    return c;
  };

  // --- The ship: scoop and harm -----------------------------------------------------------------------

  await test('The scoop opens to gas worth taking and shuts when she is full; shut, nothing is seen or heard going in', () => {
    const { flight, ship, hold } = beside('sirius', { depth: -0.3, mend: true }), heard = [];
    ship.on('scoop', ({ open }) => heard.push(open ? 'open' : 'shut')); ship.on('full', () => heard.push('full'));
    for (let i = 0; i < 120; i++) hold(1 / 60);
    ok(!ship.readings.scoop && flight.view.flow === 0 && !heard.length, `above the gas the scoop should be shut: ${heard}`);
    hold.depth = 0.5;
    for (let i = 0; i < 60; i++) hold(1 / 60);
    ok(ship.readings.scoop && heard.join() === 'open', `in the gas it should have opened, once: ${heard}`);
    near(flight.view.flow, ship.readings.fuelFlow, 1e-9, 'what is seen going in is what is going in');
    ok(flight.view.flow > 0.15, `at half depth a good deal should be coming in: ${f(flight.view.flow)}`);
    hold.mend = false; // mending holds the tank down; now let it fill
    for (let i = 0; i < 60 * 40 && ship.readings.fuel < 1; i++) { Object.assign(ship.state, { hull: 1, core: 0.2, frame: 0.2 }); hold(1 / 60); }
    for (let i = 0; i < 120; i++) { Object.assign(ship.state, { hull: 1, core: 0.2, frame: 0.2 }); hold(1 / 60); }
    ok(heard.join() === 'open,full,shut', `full should be said once, and then the scoop shuts and stays shut: ${heard}`);
    ok(!ship.readings.scoop && flight.view.flow === 0 && ship.readings.fuelFlow > 0.15, `shut in thick gas, nothing goes in to be seen: flow ${f(flight.view.flow)}`);
    return heard.join(', ');
  });

  await test('Harm breaks things in one order whatever does it, a lamp, smoke, sparks, the glass; it never mends by itself, it is saved with her, and home clears it', () => {
    const order = BREAKS.map(([what]) => what), lines = [];
    ok(order.join() === 'lamp,smoke,sparks,glass' && rising(BREAKS.map(([, key]) => tuning.ship[key])), `the order should be lamp, smoke, sparks, glass, each later than the last: ${BREAKS.map(([w, k]) => `${w} ${tuning.ship[k]}`)}`);
    // The hull's way: held deep at a red dwarf until she is nearly gone.
    const { ship, hold } = beside('barnards-star', { depth: 0.93 }), broke = [];
    ship.on('broke', (e) => broke.push(e));
    for (let i = 0; i < 60 * 30 && ship.readings.hull > 0.2; i++) hold(1 / 60);
    ok(broke.map((e) => e.what).join() === order.join() && broke.every((e) => e.by === 'hull'), `crushed, she should break in order, by the hull: ${broke.map((e) => `${e.what} by ${e.by}`)}`);
    near(ship.readings.worn, 1 - ship.readings.hull, 0.02, 'harm is what the hull has lost');
    lines.push(`crushed at Barnard’s Star: ${broke.map((e) => e.what).join(', ')}`);
    // Heat's way: no gas at all, only light, until her core is nearly at its limit.
    const hot = new Ship({ seed: 3 }), cooked = [];
    hot.on('broke', (e) => cooked.push(e));
    for (let i = 0; i < 120 * 200 && hot.readings.core < 0.93; i++) hot.step(1 / 120, { light: 1.3 });
    ok(cooked.map((e) => e.what).join() === order.join() && cooked.every((e) => e.by === 'heat') && hot.readings.hull === 1, `cooked, she should break in the same order, by heat, with her hull whole: ${cooked.map((e) => `${e.what} by ${e.by}`)}, hull ${hot.readings.hull}`);
    // It does not mend in the dark. (What is in her frame goes on into the core for a while first, and harm with it.)
    hot.controls.cooling = true;
    let worst = 0;
    for (let i = 0; i < 120 * 40; i++) { hot.step(1 / 120, {}); worst = Math.max(worst, hot.readings.worn); }
    const worn = hot.readings.worn;
    ok(worn === worst && worn > 0.8, `her harm should stand at the worst it has been, ${f(worst)}: ${f(worn)}`);
    for (let i = 0; i < 120 * 120; i++) hot.step(1 / 120, {});
    ok(hot.readings.core < 0.5 && hot.readings.worn === worn && cooked.length === 4, `cooled to ${f(hot.readings.core)}, her harm should still be ${f(worn)}: ${f(hot.readings.worn)}`);
    lines.push(`cooked: ${cooked.map((e) => e.what).join(', ')}; harm ${f(worn)} kept after cooling to ${f(hot.readings.core)}`);
    // Saved and loaded, it is the same; a game saved before there was any such thing has none.
    hot.state.soot = 1.2;
    const again = Ship.load(hot.save()), old = hot.save();
    delete old.state.worn; delete old.state.soot; delete old.state.scoop;
    ok(again.readings.worn === worn && again.readings.soot === 1.2, `loaded, harm should be ${f(worn)}: ${f(again.readings.worn)}`);
    ok(Ship.load(old).readings.worn === 0 && Ship.load(old).readings.soot === 0, 'an old save has no marks, and opens');
    again.refit();
    ok(again.readings.worn === 0 && again.readings.soot === 0 && !again.readings.scoop, 'home should clear every mark');
    return lines.join('\n      ');
  });

  // --- Outside --------------------------------------------------------------------------------------------

  await test('Gas is seen going into the scoop and fire standing on her bow, more of both the deeper she is, none far out, and the fire lights her from below', () => {
    const space = makeSpace(stage.renderer, stars), lines = [];
    try {
      for (const id of ['sirius', 'barnards-star']) {
        const { flight, hold } = beside(id, { depth: -1, mend: true }), seen = [];
        for (const depth of [-1, -0.2, 0.15, 0.4, 0.6, 0.8, 1]) {
          hold.depth = depth;
          for (let i = 0; i < 240; i++) { hold(1 / 60); space.update(1 / 60, seatView(flight.view)); }
          seen.push({ depth, streams: space.streams, fire: space.fire, light: space.light.fire });
        }
        ok(seen[0].streams === 0 && seen[0].fire === 0 && seen[1].streams === 0 && seen[1].fire === 0, `${id}: above the gas there should be neither: ${JSON.stringify(seen.slice(0, 2))}`);
        ok(rising(seen.slice(1).map((s) => s.streams)) && rising(seen.slice(2).map((s) => s.fire)), `${id}: both should grow all the way down: ${seen.map((s) => `${s.depth}: ${f(s.streams)} ${f(s.fire)}`).join('; ')}`);
        ok(seen[2].streams > 0.03 && seen.at(-1).fire > 0.7 && seen.at(-1).light === seen.at(-1).fire, `${id}: fuel should show from the first of the gas, and the fire fill the glass at the bottom: ${f(seen[2].streams)}, ${f(seen.at(-1).fire)}`);
        lines.push(`${id}: ${seen.map((s) => `${s.depth} gas ${f(s.streams)} fire ${f(s.fire)}`).join('; ')}`);
      }
      // A full tank in thick gas: the scoop is shut, so nothing is drawn going in. The fire is there all the same.
      const full = beside('sirius', { depth: 0.6 });
      full.ship.state.fuel = 1;
      for (let i = 0; i < 240; i++) { Object.assign(full.ship.state, { hull: 1, core: 0.2, frame: 0.2 }); full.hold(1 / 60); space.update(1 / 60, seatView(full.flight.view)); }
      ok(space.streams === 0 && space.fire > 0.2, `full, nothing should be seen going in: streams ${f(space.streams)}, fire ${f(space.fire)}`);
      // With reduced motion they are there, and all but still.
      space.calm = true;
      const low = beside('sirius', { depth: 0.6, mend: true });
      for (let i = 0; i < 90; i++) { low.hold(1 / 60); space.update(1 / 60, seatView(low.flight.view)); }
      ok(space.streams > 0.1 && space.fire > 0.2, 'with reduced motion both are still shown');
    } finally { space.dispose(); }
    return lines.join('\n      ');
  });

  // --- The cabin: with the gauges covered ---------------------------------------------------------------------

  const gl = stage.renderer.getContext();
  /** The top two thirds of the picture, which is glass and ribs and nothing with a needle on it. */
  const glass = () => { const W = stage.canvas.width, H = stage.canvas.height, h = Math.round(H * 0.68), px = new Uint8Array(W * h * 4); stage.step(1 / 60, true); gl.readPixels(0, Math.round(H * 0.3), W, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };

  await test('With the dash covered, pictures at eight depths can be put in order by what is in the glass alone, at three stars', () => {
    const lines = [], depths = [-1, -0.4, 0.1, 0.3, 0.5, 0.7, 0.85, 1];
    for (const id of ['sirius', 'barnards-star', 'alpha-centauri']) {
      const scores = depths.map((depth) => {
        seated(id, { depth, mend: true });
        run(2.5);
        // How much of the glass is lit, and how much of it is different a twelfth of a second later.
        let moved = 0, bright = 0, n = 0, a = glass();
        for (let k = 0; k < 6; k++) {
          run(4 / 60);
          const b = glass();
          for (let i = 0; i < a.length; i += 16) { if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90) moved++; bright += b[i] + b[i + 1] + b[i + 2]; n++; }
          a = b;
        }
        return (100 * moved) / n + (0.3 * bright) / n / 7.65;
      });
      ok(rising(scores), `${id}: the pictures should come out in order of depth: ${scores.map((s, i) => `${depths[i]}: ${f(s, 1)}`).join(', ')}`);
      ok(scores.at(-1) > 2.2 * scores[0], `${id}: the bottom should look nothing like far out: ${f(scores[0], 1)} to ${f(scores.at(-1), 1)}`);
      lines.push(`${id}: ${scores.map((s) => f(s, 1)).join(' < ')}`);
    }
    stage.leave();
    return lines.join('\n      ');
  });

  await test('She is shaken with weight, more the deeper she is, never so that the ring cannot be held on the star’s edge, and a fifth as much with reduced motion', () => {
    const swing = (depth, calm = false) => {
      const c = seated('barnards-star', { depth, mend: true }), keep = stage.calm;
      if (calm) stage.calm = { matches: true };
      try {
        run(2);
        let sum = 0, most = 0, slow = 0, nod = 0, n = 0, was = null;
        for (let i = 0; i < 60 * 8; i++) {
          stage.step(1 / 60, false);
          const v = c.view(stage), tilt = Math.hypot(v.pitch + 0.058, v.yaw, v.roll) * 57.3;
          sum += tilt ** 2; most = Math.max(most, tilt); n++;
          const pitch = (v.pitch + 0.058) * 57.3;
          if (was !== null) slow += Math.abs(pitch - was); was = pitch; nod += pitch ** 2;
        }
        return { rms: Math.sqrt(sum / n), most, pace: slow / n / (Math.sqrt(nod / n) || 1) };
      } finally { stage.calm = keep; }
    };
    const depths = [-0.5, 0.2, 0.5, 0.8, 1], got = depths.map((d) => swing(d));
    ok(got[0].rms < 0.02, `above the gas she should be all but still: ${f(got[0].rms, 3)}°`);
    ok(rising(got.map((g) => g.rms)), `the swing of the view should grow with depth: ${got.map((g, i) => `${depths[i]}: ${f(g.rms, 3)}°`).join(', ')}`);
    ok(got.at(-1).rms > 0.25 && got.at(-1).most < 1.6, `at the depth that kills it should be plain, and still under 1.6°: ${f(got.at(-1).rms)}° on average, ${f(got.at(-1).most)}° at most`);
    // Weight: most of the swing is slow. A buzz alone would change by more than its own size from one frame to the next. Judged on the nod of the nose.
    ok(got.at(-1).pace < 0.3, `it should heave, not buzz: it changes by ${f(got.at(-1).pace)} of itself a frame`);
    const calm = swing(1, true);
    ok(calm.rms < 0.25 * got.at(-1).rms, `with reduced motion: ${f(calm.rms, 3)}° against ${f(got.at(-1).rms, 3)}°`);
    stage.leave();
    return `${got.map((g, i) => `${depths[i]}: ${f(g.rms)}°`).join(', ')}; at most ${f(got.at(-1).most)}°; reduced motion ${f(calm.rms, 3)}°`;
  });

  await test('The marks are the ship’s: lamps flicker under strain, a hurt ship loaded from a save has her lamp out, cable hanging, glass cracked and soot on it, and waking at home she is whole', () => {
    // Flicker: lit things drop out while her frame is being worked, and not otherwise.
    const dips = (depth, calm = false) => {
      const c = seated('barnards-star', { depth, mend: true }), keep = stage.calm;
      if (calm) stage.calm = { matches: true };
      try { let low = 1, n = 0; for (let i = 0; i < 60 * 6; i++) { stage.step(1 / 60, false); const lit = c.state().alight / c.state().power; if (lit < 0.6) n++; low = Math.min(low, lit); } return { low, share: n / 360, stress: c.ship.readings.stress }; } finally { stage.calm = keep; }
    };
    const easy = dips(-0.5), hard = dips(0.9), gentle = dips(0.9, true);
    ok(easy.low > 0.99, `at ease nothing should flicker: ${f(easy.low)} with strain ${f(easy.stress)}`);
    ok(hard.low < 0.4 && hard.share > 0.03 && hard.share < 0.6, `strained to ${f(hard.stress)}, lamps should drop out now and then: lowest ${f(hard.low)}, ${f(100 * hard.share, 0)}% of the time`);
    ok(gentle.low > 0.85, `with reduced motion they only dim a little: ${f(gentle.low)}`);

    // Fuel coming in has its own small light on the dash, under FUEL: dark above the gas, lit in it.
    const taking = seated('barnards-star', { depth: 0.5, mend: true }); run(1.5);
    const lit = taking.forward.read().scoop;
    taking.hold.depth = -0.5; run(2);
    ok(lit > 0.3 && taking.forward.read().scoop < 0.05, `the light under FUEL should be on while fuel comes in and off above the gas: ${f(lit)}, then ${f(taking.forward.read().scoop)}`);

    const c = seated('barnards-star', { depth: -0.6, mend: false });
    let h = c.state().harm;
    ok(h.dome === 1 && !h.cable && h.crack === 0 && h.soot === 0 && h.smoke === 0, `a whole ship shows nothing: ${JSON.stringify(h)}`);
    Object.assign(c.ship.state, { hull: 0.3, hurtFrom: 0.3, worn: 0.7, soot: 1.2 });
    run(1.5);
    h = c.state().harm;
    ok(h.dome < 0.2 && h.cable && h.crack > 0.3 && h.soot === 1.2 && h.smoke > 0.03, `hurt to 0.7, every mark should show: ${JSON.stringify(h)}`);
    // The same ship, saved and opened again in a new cabin: nothing happens to tell it, and it shows all the same.
    const saved = structuredClone(packed(c.world, c.habits)), was = h;
    stage.leave();
    const again = seated(null, {}, { saved });
    run(1.5);
    h = again.state().harm;
    ok(h.dome === was.dome && h.cable && h.crack === was.crack && h.soot === 1.2, `loaded, the marks should be as they were: ${JSON.stringify(h)} against ${JSON.stringify(was)}`);
    // The glass really is drawn cracked: the pane has light lines on it that a whole one has not.
    again.flight.step = () => {}; // held where she is, in the dark, so that little but the glass differs
    const cracked = glass();
    again.ship.refit(); run(2.5);
    h = again.state().harm;
    ok(h.dome === 1 && !h.cable && h.crack === 0 && h.soot === 0 && h.smoke < 0.03, `mended at home, nothing should show: ${JSON.stringify(h)}`);
    const whole = glass();
    let split = 0;
    // Counted in the middle pane only: the tablet's sheet, to the left of it, says different things to a hurt ship and a whole one.
    const wide = stage.canvas.width;
    for (let i = 0; i < whole.length; i += 4) { const x = (i / 4) % wide; if (x > wide * 0.36 && x < wide * 0.64 && cracked[i] + cracked[i + 1] + cracked[i + 2] > 600 && whole[i] + whole[i + 1] + whole[i + 2] < 240) split++; }
    ok(split > 250, `a cracked pane should have pale lines across it where a whole one is dark: ${split} points`);
    stage.leave();
    return `flicker: lowest ${f(hard.low)} at strain ${f(hard.stress)}, ${f(100 * hard.share, 0)}% of the time; loaded with harm 0.7: ${JSON.stringify(was)}; the crack is ${split} pale points`;
  });

  await test('A flat face of the dash under a star is one tone, not speckled', () => {
    const lines = [];
    for (const [id, depth] of [['sirius', 0.8], ['sirius', 0.3], ['barnards-star', 0.8]]) {
      seated(id, { depth, mend: true });
      run(2);
      // Specks are single points that differ from the points on both sides of them, which agree with each other. Drawn
      // things have edges, and an edge has a neighbour like itself. Counted over the dash: the bottom fifth of the picture.
      const W = stage.canvas.width, H = stage.canvas.height, h = Math.round(H * 0.2), px = new Uint8Array(W * h * 4);
      stage.step(0, true);
      gl.readPixels(0, Math.round(H * 0.03), W, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const light = (i) => px[i] + px[i + 1] + px[i + 2];
      let specks = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = (y * W + x) * 4, here = light(i), left = light(i - 4), right = light(i + 4), up = light(i - W * 4), down = light(i + W * 4);
        if (Math.abs(left - right) < 24 && Math.abs(up - down) < 24 && Math.abs(left - up) < 24 && Math.abs(here - left) > 70) specks++;
      }
      const share = specks / (W * h);
      ok(share < 0.0006, `${id} at ${depth}: ${f(100 * share, 3)}% of the dash is single specks`);
      lines.push(`${id} at ${depth}: ${f(100 * share, 3)}%`);
    }
    stage.leave();
    return `specks on the dash: ${lines.join('; ')}`;
  });

  await test('The end is white at once, short, and then home; with reduced motion it is not white', () => {
    const end = (calm) => {
      const c = seated('barnards-star', { depth: 0.9 }), keep = stage.calm, veil = stage.holder.querySelector('.veil');
      if (calm) stage.calm = { matches: true };
      try {
        run(1);
        ok(veil.hidden, 'nothing is drawn over her while she lives');
        c.flight.step = (dt) => Object.getPrototypeOf(c.flight).step.call(c.flight, dt);
        c.ship.destroy('hull');
        stage.step(1 / 60, false); stage.step(1 / 60, false);
        const first = { opacity: Number(veil.style.opacity), colour: veil.style.background };
        let t = 0; for (; t < 10 && c.flight.phase === 'destroyed'; t += 1 / 60) stage.step(1 / 60, false);
        ok(c.flight.system.id === 'sun' && c.ship.readings.hull === 1, `she should wake at home, whole: ${c.flight.system.id}`);
        let clear = 0; for (; clear < 10 && !veil.hidden; clear += 1 / 60) stage.step(1 / 60, false);
        return { ...first, t, clear };
      } finally { stage.calm = keep; }
    };
    const stark = end(false), gentle = end(true);
    ok(!stark.colour.includes('rgb(0, 0, 0)') && stark.colour.includes('255') && stark.opacity === 1, `the first thing should be white, all of it: ${stark.colour} at ${stark.opacity}`);
    ok(stark.t > 1.5 && stark.t < 3.6 && stark.clear < 2.6, `it should be short: ${f(stark.t, 1)} s gone, ${f(stark.clear, 1)} s for home to come up`);
    ok(gentle.colour.includes('rgb(0, 0, 0)') && gentle.opacity < 0.3, `with reduced motion it goes dark, gently: ${gentle.colour} at ${f(gentle.opacity)}`);
    stage.leave();
    return `white at once, ${f(stark.t, 1)} s, then ${f(stark.clear, 1)} s for home to come up`;
  });

  // --- Sound -------------------------------------------------------------------------------------------------

  /** Plays `seconds` of a flight into memory; `each(t)` is called twenty times a second. Returns the sound from `from` seconds on, measured. */
  async function heard(flight, seconds, { each = () => {}, from = 1, parts = {} } = {}) {
    const context = new OfflineAudioContext(1, RATE * seconds, RATE), sound = new Sound(), noise = new ShipSound(sound, { ship: flight.ship, flight, parts });
    sound.on = true; sound.start(context); sound.master.gain.value = 0.8;
    for (let t = 0; t < seconds - 0.04; t += 0.05) context.suspend(t).then(() => { each(t); flight.step(0.05); noise.update(0.05); context.resume(); });
    const all = (await context.startRendering()).getChannelData(0);
    noise.dispose();
    return measure(all.subarray(Math.round(RATE * from)));
  }
  function measure(d) {
    let peak = 0, sum = 0, high = 0, low = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0, jump = 0, before = 0;
    const k = 1 - Math.exp((-2 * Math.PI * 2000) / RATE), kl = 1 - Math.exp((-2 * Math.PI * 120) / RATE), W = RATE / 20;
    for (let i = 0; i < d.length; i++) {
      peak = Math.max(peak, Math.abs(d[i])); sum += d[i] ** 2;
      a1 += (d[i] - a1) * k; a2 += (a1 - a2) * k; high += (d[i] - a2) ** 2;
      b1 += (d[i] - b1) * kl; b2 += (b1 - b2) * kl; low += b2 ** 2;
    }
    // The loudest twentieth of a second, and the biggest step up from one twentieth to the next.
    let most = 0;
    for (let i = 0; i + W <= d.length; i += W) { let e = 0; for (let j = 0; j < W; j++) e += d[i + j] ** 2; e = Math.sqrt(e / W); most = Math.max(most, e); if (i) jump = Math.max(jump, e - before); before = e; }
    return { peak, loud: Math.sqrt(sum / d.length), high: high / (sum || 1), low: low / (sum || 1), most, jump };
  }
  const dB = (v) => 20 * Math.log10(Math.max(v, 1e-6));

  await test('Sound over depth: louder at every step from far out to the bottom, by more than four times; a red dwarf deeper in pitch than Sirius; never clipped, shrill or sudden', async () => {
    const depths = [-1, -0.15, 0.15, 0.35, 0.55, 0.75, 1], lines = [], at = {};
    for (const id of ['sirius', 'barnards-star']) {
      const levels = [];
      for (const depth of depths) {
        const { flight } = beside(id, { depth, mend: true }), h = await heard(flight, 4.5);
        ok(h.peak < 0.95, `${id} at ${depth} is all but clipped: peak ${f(h.peak)}`);
        ok(h.high < 0.12, `${id} at ${depth}: ${f(100 * h.high)}% of its energy is above 2,000 Hz`);
        levels.push(h);
      }
      const loud = levels.map((h) => h.loud);
      ok(rising(loud) && loud[1] > 1.1 * loud[0], `${id}: every step down should be louder, and the star heard before its gas is reached: ${loud.map((v, i) => `${depths[i]}: ${f(dB(v), 1)} dB`).join(', ')}`);
      ok(loud.at(-1) > 4 * loud[0], `${id}: from far out to the bottom should be more than four times: ${f(dB(loud.at(-1)) - dB(loud[0]), 1)} dB`);
      at[id] = levels;
      lines.push(`${id}: ${loud.map((v, i) => `${depths[i]} ${f(dB(v), 1)}`).join(', ')} dB; peak at the bottom ${f(levels.at(-1).peak)}; ${f(100 * levels.at(-1).high, 1)}% above 2 kHz`);
    }
    // Stars differ to the ear: at the same depth, far more of an ember's sound is under 120 Hz.
    const deep = (id) => at[id][5].low;
    ok(deep('barnards-star') > 1.3 * deep('sirius'), `Barnard’s Star should be the deeper sound: ${f(100 * deep('barnards-star'), 1)}% under 120 Hz against ${f(100 * deep('sirius'), 1)}%`);
    lines.push(`under 120 Hz at 0.75: Barnard’s Star ${f(100 * deep('barnards-star'), 1)}%, Sirius ${f(100 * deep('sirius'), 1)}%`);
    return lines.join('\n      ');
  });

  await test('Sound of the scoop, of climbing out and of the end: fuel is heard coming in and not when the scoop is shut; out of the gas it is quieter than before she went in; arriving is a blow and not a blast; the end is silence', async () => {
    const lines = [];
    // The same depth with the scoop open and shut.
    const open = beside('sirius', { depth: 0.5, mend: true }), shut = beside('sirius', { depth: 0.5, mend: true });
    shut.ship.state.fuel = 1; shut.hold.mend = false;
    const taking = await heard(open.flight, 4), full = await heard(shut.flight, 4, { each: () => Object.assign(shut.ship.state, { hull: 1, core: 0.2, frame: 0.2, fuel: 1 }) });
    ok(open.ship.readings.scoop && !shut.ship.readings.scoop && taking.loud > 1.12 * full.loud, `fuel coming in should be plain to hear: ${f(dB(taking.loud), 1)} dB open, ${f(dB(full.loud), 1)} dB shut`);
    lines.push(`scoop open ${f(dB(taking.loud), 1)} dB, shut ${f(dB(full.loud), 1)} dB`);
    // The clunks: heard, and nowhere near full level.
    const going = beside('sirius', { depth: -0.05, mend: true });
    const clunk = await heard(going.flight, 2.5, { each: (t) => { if (t > 1) going.hold.depth = 0.12; }, from: 0.9 });
    ok(going.ship.readings.scoop && clunk.most > 2 * full.loud * 0.2 && clunk.peak < 0.8, `the scoop opening should be a clunk, not a bang: peak ${f(clunk.peak)}`);
    // Down, then out: the quiet afterwards is deeper than the quiet before.
    const before = beside('sirius', { depth: -0.6, mend: true }), calm = await heard(before.flight, 4);
    const dive = beside('sirius', { depth: 0.85, mend: true });
    const after = await heard(dive.flight, 7, { each: (t) => { if (t > 2.5) dive.hold.depth = -0.6; }, from: 4 });
    ok(after.loud < 0.75 * calm.loud, `climbing out should be into a hush: ${f(dB(after.loud), 1)} dB after, ${f(dB(calm.loud), 1)} dB before going in`);
    const later = await heard(dive.flight, 16, { from: 13 });
    ok(later.loud > 0.8 * calm.loud, `and she comes back to herself: ${f(dB(later.loud), 1)} dB a quarter of a minute on`);
    lines.push(`far out ${f(dB(calm.loud), 1)} dB; just out of a dive ${f(dB(after.loud), 1)} dB; later ${f(dB(later.loud), 1)} dB`);
    // Arriving at a star: a blow, bigger at Sirius, and no sample near full level.
    const blow = {};
    for (const id of ['sirius', 'barnards-star']) {
      const flight = arrive(stars, 'sun', { seed: 5 });
      Object.assign(flight.ship.controls, { cooling: true, charge: true }); flight.choose(id);
      const way = flight.view.aim;
      flight.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...way), new THREE.Vector3(0, 1, 0))).toArray();
      for (let i = 0; i < 120 * 8 && flight.ship.readings.charge < 1; i++) flight.step(1 / 120);
      ok(flight.pullLever() === null, `should jump to ${id}`);
      let landed = null;
      blow[id] = await heard(flight, 12, { each: (t) => { if (landed === null && flight.phase === 'cruise') landed = t; }, from: 0 });
      ok(flight.system.id === id && landed !== null, `should have arrived at ${id}`);
      ok(blow[id].peak < 0.85, `arriving at ${id} peaks at ${f(blow[id].peak)}`);
    }
    lines.push(`arriving: peak ${f(blow.sirius.peak)} at Sirius, ${f(blow['barnards-star'].peak)} at Barnard’s Star`);
    // The end: one crack, and within half a second nothing.
    const doomed = beside('barnards-star', { depth: 0.9, mend: true });
    let died = null;
    const gone = await heard(doomed.flight, 3, { each: (t) => { if (t > 1.2 && died === null) { died = t; doomed.flight.step = (dt) => Object.getPrototypeOf(doomed.flight).step.call(doomed.flight, dt); doomed.ship.destroy('hull'); } }, from: 1.85 });
    ok(doomed.flight.phase === 'destroyed' && gone.loud < 0.002, `half a second after the end there should be silence: ${f(gone.loud, 4)}`);
    lines.push(`after the end ${f(gone.loud, 4)}`);
    return lines.join('\n      ');
  });

  // --- Planets, crossings, port and recorders ----------------------------------------------------------------

  await test('In the deep air of Venus and Jupiter the scoop, the gas going in, the air torn past and the shake follow the real readings, as that world’s air and not as a star’s fire; at Mars there is nothing; crossing there is nothing', () => {
    const space = makeSpace(stage.renderer, stars), lines = [];
    const sirius = beside('sirius', { depth: 1, mend: true });
    for (let i = 0; i < 240; i++) { sirius.hold(1 / 60); space.update(1 / 60, seatView(sirius.flight.view)); }
    const starFire = space.fire;
    ok(!space.airy && starFire > 0.7, `at a star it is fire: ${f(starFire)}`);
    try {
      for (const id of ['venus', 'jupiter']) {
        const flight = new Flight({ ship: new Ship({ seed: 7 }), stars, seed: 7 }), { ship } = flight, seen = [];
        ok(dropBeside(flight, id), `should be beside ${id}`);
        ship.state.fuel = 0.3;
        const hold = hover(flight, { depth: -0.6, mend: true });
        for (const depth of [-0.6, 0.2, 0.5, 0.8, 1]) {
          hold.depth = depth;
          for (let i = 0; i < 240; i++) { hold(1 / 60); space.update(1 / 60, seatView(flight.view)); }
          const v = flight.view;
          ok(v.depth === 0 && Math.abs(v.air - Math.max(0, depth)) < 0.02, `${id} at ${depth}: the view should say air ${depth} and no depth in a star: air ${f(v.air)}, depth ${f(v.depth)}`);
          seen.push({ depth, streams: space.streams, fire: space.fire, shake: ship.readings.shake, scoop: ship.readings.scoop });
        }
        ok(!seen[0].scoop && seen[0].streams === 0 && seen[0].fire === 0, `${id}: above its air, nothing: ${JSON.stringify(seen[0])}`);
        ok(seen.slice(1).every((s) => s.scoop) && rising(seen.map((s) => s.streams)) && rising(seen.slice(1).map((s) => s.fire)) && rising(seen.map((s) => s.shake)), `${id}: gas, torn air and shake should all grow with depth: ${seen.map((s) => `${s.depth}: ${f(s.streams)} ${f(s.fire)} ${f(s.shake)}`).join('; ')}`);
        ok(space.airy && seen.at(-1).fire < 0.75 * starFire, `${id}: it should be air, in that world’s colours, and lower than a star’s fire: ${f(seen.at(-1).fire)} against ${f(starFire)}`);
        lines.push(`${id}: ${seen.map((s) => `${s.depth} gas ${f(s.streams)} air ${f(s.fire)} shake ${f(s.shake)}`).join('; ')}`);
        // The crossing drive, from down in it: at once there is nothing going in and nothing on her bow to show.
        hold.depth = 0.5; for (let i = 0; i < 60; i++) hold(1 / 60);
        delete flight.step;
        flight.heading = swing([0, 0, -1], unit(flight.at)); // nose to the sky, so that the world is not in the way
        const why = flight.cross(true);
        ok(why === null, `${id}: the crossing drive should start: ${why}`);
        flight.step(1 / 30);
        ok(flight.view.flow === 0 && flight.view.air === 0 && flight.view.depth === 0, `${id}: crossing, the view should have no gas and no air in it: ${JSON.stringify([flight.view.flow, flight.view.air])}`);
        for (let i = 0; i < 300; i++) { flight.step(1 / 60); space.update(1 / 60, seatView(flight.view)); }
        ok(space.streams === 0 && space.fire === 0, `${id}: crossing, nothing should be drawn of either: ${f(space.streams)}, ${f(space.fire)}`);
      }
      const flight = new Flight({ ship: new Ship({ seed: 7 }), stars, seed: 7 });
      ok(dropBeside(flight, 'mars'), 'should be beside Mars');
      const hold = hover(flight, { depth: 1 }), broke = [];
      flight.ship.on('broke', (e) => broke.push(e.what));
      for (let i = 0; i < 600; i++) { hold(1 / 60); space.update(1 / 60, seatView(flight.view)); }
      const r = flight.ship.readings;
      ok(flight.pass.height < 0.05 && !r.scoop && r.fuelFlow < 0.01 && r.shake < 0.08 && r.worn === 0 && !broke.length && space.streams === 0 && space.fire === 0, `low over Mars nothing should happen to her: height ${f(flight.pass.height, 3)}, shake ${f(r.shake)}, harm ${f(r.worn)}, streams ${f(space.streams)}`);
      lines.push(`Mars, ${f(flight.pass.height, 3)} radii up: shake ${f(r.shake)}, nothing going in, nothing on her bow`);
    } finally { space.dispose(); }
    return lines.join('\n      ');
  });

  await test('Ice breaks her in the same order as a star; in port at Earth her marks go as she is mended and nothing breaks again; a recorder’s picture has neither her fuel nor her fire in it', () => {
    const ship = new Ship({ seed: 4 }), broke = [];
    ship.on('broke', (e) => broke.push(`${e.what} by ${e.by}`));
    ship.strike(0.55, 'ice'); ship.step(1 / 120, {});
    ok(broke.join() === 'lamp by hull,smoke by hull,sparks by hull,glass by hull' && Math.abs(ship.readings.worn - 0.55) < 0.01, `a blow from the rings should break her in order: ${broke}, harm ${f(ship.readings.worn)}`);
    ship.state.soot = 1.8;
    // Mended as a port mends her.
    const seen = [];
    for (let t = 0; t < tuning.port.mendSeconds * 1.3; t += 1 / 60) { ship.mend(1 / 60); ship.step(1 / 60, {}); seen.push(ship.readings.worn); }
    ok(seen.every((v, i) => !i || v <= seen[i - 1]) && seen[30] < 0.55 && seen[30] > 0.3 && ship.readings.worn === 0 && ship.readings.soot === 0 && ship.readings.hull === 1, `her harm should go steadily, with the mending: ${f(seen[30])} after half a second, ${f(ship.readings.worn)} at the end, soot ${f(ship.readings.soot)}`);
    ok(broke.length === 4, `nothing should break while she is being mended: ${broke}`);
    // And in the game: hurt, in port at Earth, she is whole in a few seconds, and it shows.
    const c = seated(null);
    ok(c.flight.port && c.flight.beside?.id === 'earth', 'a new game is in port at Earth');
    Object.assign(c.ship.state, { hull: 0.35, hurtFrom: 0.35, worn: 0.65, soot: 1.2 }); c.ship.mend(0);
    run(0.3);
    const hurt = c.state().harm;
    ok(hurt.dome < 0.2 && hurt.cable && hurt.crack > 0, `hurt, it should show: ${JSON.stringify(hurt)}`);
    run(tuning.port.mendSeconds + 3);
    const whole = c.state().harm;
    ok(c.ship.readings.worn === 0 && whole.dome === 1 && !whole.cable && whole.crack === 0 && whole.soot === 0, `mended in port, nothing should show: ${JSON.stringify(whole)}`);
    stage.leave();
    // A recorder looks through its own eye: her bow is not in it.
    const space = makeSpace(stage.renderer, stars), target = new THREE.WebGLRenderTarget(64, 64), eye = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    try {
      const { flight, hold } = beside('sirius', { depth: 0.9, mend: true });
      for (let i = 0; i < 120; i++) { hold(1 / 60); space.update(1 / 60, seatView(flight.view)); }
      ok(space.fire > 0.5 && space.streams > 0.3, 'she should have fire on her bow and gas going in');
      const through = space.sky.renderThrough.bind(space.sky), mine = () => space.sky.scene.children.filter((m) => m.visible && (m.renderOrder === 24 || m.renderOrder === -10)).length;
      let inPicture = null;
      space.sky.renderThrough = (...all) => { inPicture = mine(); return through(...all); };
      ok(mine() === 2, `both should be in the pilot’s own view: ${mine()}`);
      space.renderThrough(stage.renderer, eye, target);
      ok(inPicture === 0 && mine() === 2, `neither should be in a recorder’s picture, and both back afterwards: ${inPicture} in it, ${mine()} after`);
    } finally { target.dispose(); space.dispose(); }
    return `ice: ${broke.join(', ')}; mended from 0.55 over ${tuning.port.mendSeconds} s`;
  });

  await test('Sound at the planets: deep air is a wind that grows with depth, with far less under 120 Hz than a star; over Mars and while crossing past the Sun nothing of a star is heard', async () => {
    const lines = [], depths = [0.2, 0.5, 0.8, 1], at = [];
    const world = (id, depth) => { const flight = new Flight({ ship: new Ship({ seed: 7 }), stars, seed: 7 }); ok(dropBeside(flight, id), `should be beside ${id}`); flight.ship.state.fuel = 0.3; const hold = hover(flight, { depth, mend: true }); flight.step = hold; hold(1 / 60); return flight; };
    const quiet = await heard(world('jupiter', -0.8), 4);
    for (const depth of depths) at.push(await heard(world('jupiter', depth), 4));
    const loud = [quiet, ...at].map((h) => h.loud);
    ok(rising(loud) && loud.at(-1) > 3 * loud[0], `Jupiter’s air should be louder at every step down: ${loud.map((v) => f(dB(v), 1)).join(', ')} dB`);
    for (const h of at) ok(h.peak < 0.95 && h.high < 0.12, `never clipped or shrill: peak ${f(h.peak)}, ${f(100 * h.high)}% above 2 kHz`);
    const star = await heard(beside('barnards-star', { depth: 0.8, mend: true }).flight, 4);
    ok(at[2].low < 0.6 * star.low, `a world’s air should have little of a star’s rumble in it: ${f(100 * at[2].low, 1)}% under 120 Hz against ${f(100 * star.low, 1)}% at Barnard’s Star`);
    lines.push(`Jupiter: ${loud.map((v) => f(dB(v), 1)).join(', ')} dB; ${f(100 * at[2].low, 1)}% under 120 Hz at 0.8, against ${f(100 * star.low, 1)}% at a star`);
    const mars = await heard(world('mars', 1), 4);
    ok(mars.loud < 1.1 * quiet.loud, `low over Mars she should sound as she does far from anything: ${f(dB(mars.loud), 1)} dB against ${f(dB(quiet.loud), 1)}`);
    // Crossing close past the Sun, and beside a world: the voices that are a star's are at nothing.
    const levels = async (flight) => {
      const context = new OfflineAudioContext(1, RATE, RATE), sound = new Sound(), noise = new ShipSound(sound, { ship: flight.ship, flight });
      sound.on = true; sound.start(context);
      for (let i = 0; i < 20; i++) { flight.step(0.05); noise.update(0.05); }
      const got = { rumble: noise.rumble.level, weight: noise.weight.level, roar: noise.roar.level, howl: noise.howl.level };
      noise.dispose(); await context.startRendering();
      return got;
    };
    const crossing = new Flight({ ship: new Ship({ seed: 7 }), stars, seed: 7 });
    ok(dropBeside(crossing, 'venus', 8), 'beside Venus');
    crossing.heading = swing([0, 0, -1], unit(crossing.at)); ok(crossing.cross(true) === null, 'crossing drive on');
    Object.assign(crossing, { at: [0, 0, 5], velocity: [3, 0, 0] }); crossing.ship.controls.throttle = 0.2; // five of the Sun's radii from its middle
    const past = await levels(crossing);
    ok(crossing.crossing && Object.values(past).every((v) => v === 0), `crossing five radii from the Sun, nothing of a star should sound: ${JSON.stringify(past)}`);
    const near = await levels(world('mars', 1));
    ok(Object.values(near).every((v) => v === 0), `over Mars, nothing of a star should sound: ${JSON.stringify(near)}`);
    // Deep in a world's air there is some thunder under the wind, and far less of it than a star has at the same depth.
    const windy = await levels(world('jupiter', 0.8)), fiery = await levels(beside('barnards-star', { depth: 0.8, mend: true }).flight);
    ok(windy.roar > 0.1 && windy.rumble > 0 && windy.rumble < 0.4 * fiery.rumble && windy.weight < 0.4 * fiery.weight, `Jupiter’s air against Barnard’s Star, both at 0.8: rumble ${f(windy.rumble)} against ${f(fiery.rumble)}, roar ${f(windy.roar)} against ${f(fiery.roar)}`);
    const falling = beside('sirius', { depth: -0.15, mend: true }), fall = await levels(falling.flight);
    ok(fall.rumble > 0.05, `and falling to a star, its rumble is there: ${f(fall.rumble)}`);
    lines.push(`Mars ${f(dB(mars.loud), 1)} dB, far out ${f(dB(quiet.loud), 1)} dB; star voices crossing past the Sun ${JSON.stringify(past)}`);
    return lines.join('\n      ');
  });

  // --- Ten dives ----------------------------------------------------------------------------------------------

  await test('Ten dives to destruction and home again leave nothing behind and take no longer', () => {
    const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures, ${stage.renderer.info.programs.length} programs`; };
    seated(null); run(0.3, true); stage.leave(); // what the stage itself keeps is made the first time anything is drawn
    const before = count(), c = seated(null), { flight, ship } = c, real = (dt) => Object.getPrototypeOf(flight).step.call(flight, dt);
    const counts = [], times = [];
    for (let i = 0; i < 10; i++) {
      const id = ['sirius', 'barnards-star'][i % 2];
      delete flight.step; flight.step = real;
      Object.assign(ship.state, { fuel: 1, charge: 1 }); ship.controls.charge = true; ship.step(1 / 120);
      ok(flight.choose(id), `dive ${i + 1}: ${id} should be in reach`);
      flight.heading = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...flight.view.aim), new THREE.Vector3(0, 1, 0))).toArray();
      ok(flight.pullLever() === null, `dive ${i + 1}: should jump`);
      for (let n = 0; n < 200 && flight.phase !== 'cruise'; n++) stage.step(0.1, n % 10 === 0);
      // Down through every depth, hurt as she goes, to the end; then whatever the game does about it.
      const hold = hover(flight, { depth: -0.5 });
      flight.step = (dt) => (flight.phase === 'cruise' && flight.system.id === id ? hold(dt) : real(dt));
      const t0 = performance.now(); let frames = 0;
      for (let n = 0; n < 60 * 40 && flight.system.id === id; n++) { hold.depth = Math.min(1.1, -0.5 + n / 240); stage.step(1 / 60, n % 4 === 0); frames++; }
      times.push((performance.now() - t0) / frames);
      ok(flight.system.id === 'sun' && ship.readings.hull === 1 && ship.readings.worn === 0, `dive ${i + 1}: she should have been destroyed and woken at home, whole: at ${flight.system.id}, hull ${f(ship.readings.hull)}`);
      for (let n = 0; n < 60; n++) stage.step(1 / 20, n % 10 === 0);
      ok(c.state().harm.dome === 1 && c.state().harm.crack === 0 && !c.state().harm.cable, `dive ${i + 1}: home should show no mark: ${JSON.stringify(c.state().harm)}`);
      counts.push(count());
    }
    ok(counts[9] === counts[2], `after three dives ${counts[2]}; after ten ${counts[9]}`);
    const early = (times[1] + times[2] + times[3]) / 3, late = (times[7] + times[8] + times[9]) / 3;
    ok(late < early * 1.35 + 0.3, `a frame of a dive took ${f(early)} ms early on and ${f(late)} ms by the end`);
    const first = (stage.leave(), count());
    ok(first === before, `leaving should free all of it, the cracked glass and the soot with the rest: ${before} before, ${first} after`);
    return `${counts[9]} in flight; a frame of a dive ${f(early)} ms early, ${f(late)} ms late; afterwards ${first}`;
  });
  stage.leave();
}
