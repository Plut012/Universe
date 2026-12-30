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
import { arrive, hover } from './pilots.js';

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
      Object.assign(flight, { system: flight.systems.get(id), bodies: placeBodies(flight.systems.get(id), flight.dice).slice(0, 1) });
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
        let sum = 0, most = 0, slow = 0, n = 0, was = null;
        for (let i = 0; i < 60 * 8; i++) {
          stage.step(1 / 60, false);
          const v = c.view(stage), tilt = Math.hypot(v.pitch + 0.058, v.yaw, v.roll) * 57.3;
          sum += tilt ** 2; most = Math.max(most, tilt); n++;
          if (was !== null) slow += Math.abs(tilt - was); was = tilt;
        }
        return { rms: Math.sqrt(sum / n), most, pace: slow / n / (Math.sqrt(sum / n) || 1) };
      } finally { stage.calm = keep; }
    };
    const depths = [-0.5, 0.2, 0.5, 0.8, 1], got = depths.map((d) => swing(d));
    ok(got[0].rms < 0.02, `above the gas she should be all but still: ${f(got[0].rms, 3)}°`);
    ok(rising(got.map((g) => g.rms)), `the swing of the view should grow with depth: ${got.map((g, i) => `${depths[i]}: ${f(g.rms, 3)}°`).join(', ')}`);
    ok(got.at(-1).rms > 0.25 && got.at(-1).most < 1.6, `at the depth that kills it should be plain, and still under 1.6°: ${f(got.at(-1).rms)}° on average, ${f(got.at(-1).most)}° at most`);
    // Weight: most of the swing is slow. A buzz alone would change by more than its own size from one frame to the next.
    ok(got.at(-1).pace < 0.25, `it should heave, not buzz: it changes by ${f(got.at(-1).pace)} of itself a frame`);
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
    for (let i = 0; i < whole.length; i += 4) if (cracked[i] + cracked[i + 1] + cracked[i + 2] - whole[i] - whole[i + 1] - whole[i + 2] > 300) split++;
    ok(split > 250, `a cracked pane should have pale lines across it where a whole one is dark: ${split} points`);
    stage.leave();
    return `flicker: lowest ${f(hard.low)} at strain ${f(hard.stress)}, ${f(100 * hard.share, 0)}% of the time; loaded with harm 0.7: ${JSON.stringify(was)}; the crack is ${split} pale points`;
  });

  await test('A flat face of the dash under a star is one tone, not speckled', () => {
    const c = seated('sirius', { depth: 0.8, mend: true });
    run(2);
    // A bare patch of the cream plate, between the heat dial and the fuel glass.
    const at = new THREE.Vector3(-1.95, -0.28, 0.13).applyMatrix4(c.forward.desk.matrixWorld).project(stage.camera), W = stage.canvas.width, H = stage.canvas.height;
    const R = Math.round(H / 90), px = new Uint8Array(4 * (2 * R) ** 2);
    stage.step(0, true);
    gl.readPixels(Math.round(((at.x + 1) / 2) * W) - R, Math.round(((at.y + 1) / 2) * H) - R, 2 * R, 2 * R, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const light = []; for (let i = 0; i < px.length; i += 4) light.push(px[i] + px[i + 1] + px[i + 2]);
    const middle = [...light].sort((a, b) => a - b)[light.length >> 1], odd = light.filter((v) => Math.abs(v - middle) > 70).length / light.length;
    ok(middle > 120, `the patch should be lit paint, not ink or shadow: ${middle}`);
    ok(odd < 0.06, `${f(100 * odd, 1)}% of a flat patch differs from the rest of it`);
    stage.leave();
    return `${f(100 * odd, 1)}% of the patch is off its tone (lightness ${middle} of 765)`;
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

  // --- Ten dives ----------------------------------------------------------------------------------------------

  await test('Ten dives to destruction and home again leave nothing behind and take no longer', () => {
    const c = seated(null), { flight, ship } = c, real = (dt) => Object.getPrototypeOf(flight).step.call(flight, dt);
    const count = () => { const { geometries, textures } = stage.renderer.info.memory; return `${geometries} geometries, ${textures} textures, ${stage.renderer.info.programs.length} programs`; };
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
    return `${counts[9]} in flight; a frame of a dive ${f(early)} ms early, ${f(late)} ms late; afterwards ${first}`;
  });
  stage.leave();
}
