// Proves what can be proven about the outside: that what is drawn is what `flight.view` says.
// How beautiful it is cannot be tested; that is what the #space exhibit and a pair of eyes are for.
import * as THREE from 'three';
import { makeSpace } from '../src/space/space.js';
import { factsFor } from '../src/world/star-facts.js';

const SIZE = 480, FIELD = 40, DEG = Math.PI / 180;

export async function spaceOutside({ test, ok, near, stars, renderer }) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE);
  const eye = new THREE.PerspectiveCamera(FIELD, 1, 0.1, 100);
  eye.updateMatrixWorld();
  const scale = SIZE / 2 / Math.tan((FIELD / 2) * DEG); // pixels per unit of tangent
  const facts = (name) => factsFor(name === 'Sun' ? 'Sun' : stars.get(name));
  const AHEAD = [0, 0, -1];
  const view = (name, distance, more = {}) => ({ origin: [0, 0, 0], heading: [0, 0, 0, 1], star: { direction: AHEAD, distance, facts: facts(name) },
    companions: [], speed: 0, flare: 0, phase: 'cruise', phaseT: 0, from: null, to: null, seed: 4, ...more });

  /** Draws the outside as a view says, after letting `seconds` pass, and hands back a way to read it. */
  function picture(space, v, seconds = 0.5) {
    for (let i = 0; i < seconds * 30; i++) space.update(1 / 30, v);
    space.update(0, v);
    space.follow(eye, SIZE, SIZE);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    space.render(renderer);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    const px = new Uint8Array(SIZE * SIZE * 4);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
    // x runs right and y runs up, in pixels from the middle. Averaged over a small square.
    const at = (x, y, reach = 1) => {
      const sum = [0, 0, 0];
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
        const o = ((Math.round(SIZE / 2 + y) + j) * SIZE + Math.round(SIZE / 2 + x) + i) * 4;
        for (let k = 0; k < 3; k++) sum[k] += px[o + k] / (2 * reach + 1) ** 2;
      }
      return sum;
    };
    return { px, at };
  }
  const with_ = async (run) => { const space = makeSpace(renderer, stars); try { return await run(space); } finally { space.dispose(); } };
  const differing = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; };
  /** Where the dark line round a disc is, in pixels out along a ray from (cx, cy) heading (dx, dy). */
  const inkedEdge = (pic, cx, cy, dx, dy, expected) => {
    let best = 0, darkest = Infinity;
    for (let r = expected * 0.88; r <= expected * 1.12; r += 0.5) {
      const [red, green, blue] = pic.at(cx + dx * r, cy + dy * r, 0), light = red + green + blue;
      if (light < darkest) { darkest = light; best = r; }
    }
    return best;
  };

  await test('A star is as wide as its distance says, and stands where the view says', () => with_((space) => {
    // From 5 radii a disc is asin(1/5) from middle to edge. A sun-like star has an inked edge to find.
    const wanted = Math.tan(Math.asin(1 / 5)) * scale;
    const straight = picture(space, view('Sun', 5));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0.6, -0.8]]) near(inkedEdge(straight, 0, 0, dx, dy, wanted), wanted, 4, `edge along ${dx}, ${dy}`);
    // 12 degrees right and 6 up of dead ahead.
    const way = [Math.sin(12 * DEG) * Math.cos(6 * DEG), Math.sin(6 * DEG), -Math.cos(12 * DEG) * Math.cos(6 * DEG)];
    const aside = picture(space, view('Sun', 9, { star: { direction: way, distance: 9, facts: facts('Sun') } }));
    const cx = (way[0] / -way[2]) * scale, cy = (way[1] / -way[2]) * scale, small = Math.tan(Math.asin(1 / 9)) * scale;
    near(inkedEdge(aside, cx, cy, 1, 0, small), small, 4, 'edge of the star off to one side');
    near(inkedEdge(aside, cx, cy, -1, 0, small), small, 4, 'its other edge');
    return `edge at ${wanted.toFixed(1)} px from 5 radii, ${small.toFixed(1)} px from 9`;
  }));

  await test('The nose turning right carries the star left: heading is the ship’s, in the sky’s frame', () => with_((space) => {
    // Nose 15 degrees right is a turn of -15 degrees about +Y (see flight.js).
    const half = (-15 * DEG) / 2, heading = [0, Math.sin(half), 0, Math.cos(half)];
    const pic = picture(space, view('Sun', 9, { heading })), small = Math.tan(Math.asin(1 / 9)) * scale;
    const cx = -Math.tan(15 * DEG) * scale;
    near(inkedEdge(pic, cx, 0, 0, 1, small), small, 4, 'the star, 15 degrees left of the middle');
  }));

  await test('Sirius is blue-white and floods the sky; Barnard’s Star is a red ember that leaves it dark', () => with_((space) => {
    const far = (name) => picture(space, view(name, 2e4), 2).px;
    const emptyB = far("Barnard's Star"), barnard = picture(space, view("Barnard's Star", 8), 2);
    const dimmestB = space.sky.starUniforms.uFaintest.value;
    const emptyS = far('Sirius'), sirius = picture(space, view('Sirius', 8), 2);
    const dimmestS = space.sky.starUniforms.uFaintest.value;
    const [rs, gs, bs] = sirius.at(0, 0, 6), [rb, gb, bb] = barnard.at(0, 0, 6);
    ok(bs >= rs && rs + gs + bs > 600, `Sirius should be blue-white: ${[rs, gs, bs].map(Math.round)}`);
    ok(rb > 2 * bb && rb > gb, `Barnard’s Star should be red: ${[rb, gb, bb].map(Math.round)}`);
    const floodS = differing(sirius.px, emptyS) / SIZE ** 2, floodB = differing(barnard.px, emptyB) / SIZE ** 2;
    ok(floodS > 2 * floodB && floodS > 0.5 && floodB < 0.32, `share of the window changed: Sirius ${floodS.toFixed(2)}, Barnard ${floodB.toFixed(2)}`);
    ok(dimmestS < dimmestB - 3, `faintest star still shown: beside Sirius ${dimmestS.toFixed(1)}, beside Barnard’s Star ${dimmestB.toFixed(1)}`);
    return `Sirius changes ${(floodS * 100).toFixed(0)}% of the window from 8 radii, Barnard’s Star ${(floodB * 100).toFixed(0)}%`;
  }));

  await test('The rays of a fierce star run on unbroken past a right angle from it', () => with_((space) => {
    // Looking square past Sirius from inside its rays, the right angle lies along the middle row.
    const unlike = [];
    for (const distance of [2.2, 4.5]) {
      const { px } = picture(space, view('Sirius', distance, { star: { direction: [0, -1, 0], distance, facts: facts('Sirius') } }), 3);
      const row = (y) => Array.from({ length: SIZE / 8 }, (_, k) => { let sum = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { const o = ((y + j) * SIZE + k * 8 + i) * 4; sum += px[o] + px[o + 1] + px[o + 2]; } return sum / 48; });
      const between = (y) => { const a = row(y), b = row(y + 8); return a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / a.length; };
      const across = between(SIZE / 2 - 7), elsewhere = Math.max(...[60, 120, 180, 300, 360].map(between));
      unlike.push(`${across.toFixed(0)} against ${elsewhere.toFixed(0)}`);
      ok(across < elsewhere * 1.4, `from ${distance} radii, a step across the right angle: ${unlike.at(-1)} elsewhere`);
    }
    return `rows differ by ${unlike.join(' and ')} at most elsewhere`;
  }));

  await test('A companion hangs at its true size and colour', () => with_((space) => {
    // Alpha Centauri B seen from 9 of its own radii, 14 degrees left of A, which is 30 radii off.
    const way = [-Math.sin(14 * DEG), 0, -Math.cos(14 * DEG)], b = facts('Alpha Centauri B');
    const pic = picture(space, view('Alpha Centauri', 30, { companions: [{ direction: way, distance: 9, facts: b }] }));
    const cx = -Math.tan(14 * DEG) * scale, wanted = Math.tan(Math.asin(1 / 9)) * scale;
    near(inkedEdge(pic, cx, 0, 0, 1, wanted), wanted, 4, 'edge of the companion');
    const [r, g, bl] = pic.at(cx, 0, 4), [ar, ag, ab] = pic.at(0, 0, 2);
    ok(r > bl * 1.3 && bl / r < ab / ar, `B is the cooler and should be the oranger: B ${[r, g, bl].map(Math.round)}, A ${[ar, ag, ab].map(Math.round)}`);
  }));

  await test('The light it throws is given in the cabin’s own frame, and grows with heat and nearness', () => with_((space) => {
    const half = (-90 * DEG) / 2, noseRight = [0, Math.sin(half), 0, Math.cos(half)];
    space.update(1 / 30, view('Sirius', 4, { heading: noseRight }));
    const d = space.light.direction;
    // The star is dead ahead in the sky; with the nose swung 90 degrees right it is off the left side.
    ok(d.x < -0.99 && Math.abs(d.z) < 0.05, `direction ${d.toArray().map((v) => v.toFixed(2))} should be -1, 0, 0`);
    const strength = (name, distance) => { space.update(1 / 30, view(name, distance)); return space.light.strength; };
    const s8 = strength('Sirius', 8), s2 = strength('Sirius', 2), b8 = strength("Barnard's Star", 8), b2 = strength("Barnard's Star", 2);
    ok(s2 > s8 && b2 > b8 && s8 > 2 * b8 && s2 <= 1 && b8 > 0, `Sirius ${s8.toFixed(2)} then ${s2.toFixed(2)}; Barnard’s Star ${b8.toFixed(3)} then ${b2.toFixed(2)}`);
    ok(space.light.colour.r > space.light.colour.b * 1.5, 'Barnard’s light should be red');
    strength('Sirius', 4);
    ok(space.light.colour.b >= space.light.colour.r, 'Sirius’s light should be blue-white');
    return `Sirius ${s8.toFixed(2)} at 8 radii and ${s2.toFixed(2)} at 2; Barnard’s Star ${b8.toFixed(3)} and ${b2.toFixed(2)}`;
  }));

  await test('A star says how much of the sky it fills, whatever its heat, and what colour it throws into shadows', () => with_((space) => {
    const light = (name, distance) => { space.update(1 / 30, view(name, distance)); return { ...space.light, shade: space.light.shade.clone() }; };
    const near_ = light("Barnard's Star", 1.25), far = light("Barnard's Star", 8), sirius = light('Sirius', 2.15);
    ok(near_.fills > 0.9 && far.fills < 0.05 && sirius.fills > 0.9, `fills: Barnard’s Star ${near_.fills.toFixed(2)} close and ${far.fills.toFixed(2)} far, Sirius ${sirius.fills.toFixed(2)}`);
    ok(near_.strength < 0.6, `an ember is still feeble close to: ${near_.strength.toFixed(2)}`);
    ok(near_.shade.r > 3 * near_.shade.b, `Barnard’s shadows should be red: ${near_.shade.toArray().map((v) => v.toFixed(2))}`);
    ok(sirius.shade.b > 1.5 * sirius.shade.r, `Sirius’s shadows should be blue: ${sirius.shade.toArray().map((v) => v.toFixed(2))}`);
    ok(sirius.glare > 0.8 && near_.glare < 0.2, `glare: Sirius ${sirius.glare.toFixed(2)}, Barnard’s Star ${near_.glare.toFixed(2)}`);
    return `Barnard’s Star fills ${near_.fills.toFixed(2)} at strength ${near_.strength.toFixed(2)}; Sirius glares ${sirius.glare.toFixed(2)}`;
  }));

  await test('Wherever fuel can be taken sparks of gas go by, and the stars are slow to come back after a blaze', () => with_((space) => {
    const sparks = (name, distance, speed = 0.6) => { for (let i = 0; i < 6; i++) space.update(1 / 30, view(name, distance, { speed })); return space.sparks; };
    // Heights a good pilot fills the tank from (see the pilots in living-ship.js).
    const said = [['Sirius', 1.33], ["Barnard's Star", 1.22], ['Sun', 1.27]].map(([name, d]) => { const s = sparks(name, d); ok(s > 0.4, `${name} at ${d}: sparks ${s.toFixed(2)}`); return `${name} ${s.toFixed(2)}`; });
    ok(sparks('Sirius', 5) < 0.05 && sparks("Barnard's Star", 4) < 0.05, 'no sparks up in the dark');
    ok(space.dust > 0.2, `but a little dust, to be moving through: ${space.dust}`);
    space.update(1 / 30, view('Sirius', 8, { speed: 0 })); ok(space.dust === 0, 'and none that shows when she is still');
    const faintest = () => space.sky.starUniforms.uFaintest.value;
    for (let i = 0; i < 90; i++) space.update(1 / 30, view('Sirius', 1.33));
    const blind = faintest();
    for (let i = 0; i < 15; i++) space.update(1 / 30, view("Barnard's Star", 8));
    const soon = faintest();
    for (let i = 0; i < 300; i++) space.update(1 / 30, view("Barnard's Star", 8));
    ok(blind < 3 && soon < 5 && faintest() > 7.5, `faintest star shown: ${blind.toFixed(1)} beside Sirius, ${soon.toFixed(1)} half a second after, ${faintest().toFixed(1)} in the end`);
    return `sparks: ${said.join(', ')}; faintest magnitude ${blind.toFixed(1)}, ${soon.toFixed(1)} half a second on, ${faintest().toFixed(1)} at last`;
  }));

  await test('A flare is seen gathering before it strikes', () => with_((space) => {
    const calm = picture(space, view('Wolf 359', 2.5), 1).px;
    // Well into the warning (flight.view.flare is still under 0.3), at the same instant: the star never stops moving.
    const gathering = picture(space, view('Wolf 359', 2.5, { flare: 0.2 }), 0).px;
    const struck = picture(space, view('Wolf 359', 2.5, { flare: 0.9 }), 0.1).px;
    const bright = (px) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 560) n++; return n / SIZE ** 2; };
    const seen = differing(gathering, calm) / SIZE ** 2;
    ok(seen > 0.035, `the gathering flare changed only ${(seen * 100).toFixed(1)}% of the window`);
    ok(bright(gathering) < 0.05, `the warning should not itself be blinding: ${(bright(gathering) * 100).toFixed(1)}% bright`);
    ok(bright(struck) > bright(gathering) + 0.15, `the strike should whiten the window: ${(bright(struck) * 100).toFixed(0)}% bright against ${(bright(gathering) * 100).toFixed(0)}%`);
    return `warning changes ${(seen * 100).toFixed(1)}% of the window; the strike whitens ${(bright(struck) * 100).toFixed(0)}%`;
  }));

  await test('In a jump the stars streak, and the way home is gold', () => with_((space) => {
    const sirius = stars.get('Sirius'), there = sirius.direction.clone().multiplyScalar(sirius.ly).toArray(), half = there.map((v) => v / 2);
    const jump = (from, to) => view('Sirius', 6e4, { phase: 'jumping', phaseT: 0.5, from, to, origin: half });
    const warmth = (px) => { let w = 0; for (let i = 0; i < px.length; i += 4) w += px[i] - px[i + 2]; return w / SIZE ** 2; };
    const still = picture(space, view('Sirius', 6e4, { origin: half }), 1);
    ok(space.sky.starUniforms.uStreak.value.length() === 0, 'stars should not streak at rest');
    const out = picture(space, jump([0, 0, 0], there), 1), streak = space.sky.starUniforms.uStreak.value.clone();
    const back = picture(space, jump(there, [0, 0, 0]), 1);
    // Streaks lie along the way the ship is going.
    const along = streak.clone().normalize().dot(sirius.direction);
    ok(streak.length() > 1 && along > 0.999, `streak of ${streak.length().toFixed(1)} light-years, ${along.toFixed(3)} along the way`);
    ok(warmth(back.px) > warmth(still.px) + 6 && warmth(out.px) < warmth(still.px) - 3, `red less blue: at rest ${warmth(still.px).toFixed(1)}, outbound ${warmth(out.px).toFixed(1)}, homeward ${warmth(back.px).toFixed(1)}`);
    return `red less blue across the window: outbound ${warmth(out.px).toFixed(1)}, homeward ${warmth(back.px).toFixed(1)}`;
  }));

  await test('The outside frees everything it made', async () => {
    const count = () => { const { geometries, textures } = renderer.info.memory; return `${geometries} geometries, ${textures} textures`; };
    const visit = async (wait) => {
      const space = makeSpace(renderer, stars);
      picture(space, view('Sirius', 3, { companions: [{ direction: [1, 0, 0], distance: 900, facts: facts('Sirius B') }] }), 0.1);
      if (wait) await new Promise((done) => setTimeout(done, 400)); // long enough for the faint stars to arrive
      picture(space, view('Sirius', 3), 0.1);
      space.dispose();
    };
    await visit(true);
    const first = count();
    await visit(true);
    await visit(false);
    ok(count() === first, `after one visit ${first}; after three ${count()}`);
    target.dispose();
    return first;
  });
}
