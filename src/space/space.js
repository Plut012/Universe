// Everything outside the windows: the real sky from wherever the ship is, the star it is beside,
// that star's companions, the gas it flies through and the jump between stars.
//
// It is all painted along lines of sight from the pilot's eye, in the sky's own frame, so it is
// right through any number of windows facing any way. Only what `flight.view` says is shown:
// nothing out here keeps a state of its own that the ship could disagree with.
//
// TRUE    where the stars are and how bright from here; each body's direction, size and colour.
// BENT    the jump, and the streaks of the stars during it: their directions and relative lengths
//         are the real parallax, drawn as if the shutter stayed open far too long.
// PAINTED the face of every star (see star-look.js), the corona, the loops, the tunnel.
import * as THREE from 'three';
import { Sky } from '../sky/sky.js';
import { unpack } from '../sky/catalogue.js';
import { bands, gasDepth } from '../world/near-star.js';
import { airAt, heightOver } from '../world/worlds.js';
import { tuning } from '../tuning.js';
import { bakeCells, RAY_VERTEX } from './cells.js';
import { Flames } from './flames.js';
import { lookFor } from './star-look.js';
import { Motes } from './motes.js';
import { Gas, fireAt } from './gas.js';
import { ICE, Planet } from './planet.js';
import { Tunnel } from './tunnel.js';
import { STAR_FRAGMENT } from './star.glsl.js';

const NIGHT = { deep: '#04071a', ground: '#0b1a3a', band: '#24406a', bandLight: '#7f9bb4', mark: 'spark', rays: 0 };
const FAINT = new URL('../../data/sky-faint.bin', import.meta.url);
const NEAR_LY = 0.3; // catalogue stars this close are bodies of the system the ship is in, drawn by hand
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TURNS = [[0, 0, 0], [1.1, 2.3, 0.7]].map((e) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...e)));
const DRIFT = [new THREE.Vector3(0.3, 1, 0.1).normalize(), new THREE.Vector3(-0.5, 0.6, 0.6).normalize()];
const m4 = new THREE.Matrix4(), drift = new THREE.Matrix4();

/** A number from 0 to 1 that depends only on what it is given. */
function chance(seed, salt = 0) {
  let t = (Math.imul(seed | 0, 0x9e3779b1) + Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const dotted = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nameNumber = (name) => [...name].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7);

/** Paints one star or companion. Kept and reused from visit to visit. */
class Body {
  constructor(cells, scene) {
    const v3 = () => ({ value: new THREE.Vector3() });
    this.uniforms = {
      uCells: { value: cells.texture }, uSpin: { value: [new THREE.Matrix3(), new THREE.Matrix3()] },
      uCentre: v3(), uHot: v3(), uBody: v3(), uLimb: v3(), uDeep: v3(), uGlow: v3(), uInk: v3(), uFlareAt: { value: new THREE.Vector3(0, 1, 0) },
      uRayU: v3(), uRayV: v3(), uCellWeight: v3(),
      uTime: { value: 0 }, uBoil: { value: 1 }, uLevel: { value: 3 }, uLimbDark: { value: 1 }, uSpots: { value: 0 }, uReach: { value: 1 },
      uVeil: { value: 0 }, uRays: { value: 0 }, uRayLength: { value: 0 }, uRound: { value: 1 }, uShow: { value: 1 }, uCosExtent: { value: -1 },
      uGasDepth: { value: 0 }, uShimmer: { value: 0 }, uFlare: { value: 0 }, uFlash: { value: 0 }, uGrain: { value: 900 }, uIslands: { value: 0 }, uWash: { value: 0 }, uPixel: { value: 0.001 }, uInkEdge: { value: 0.8 }, uClose: { value: 1 }, uBands: { value: new THREE.Vector2(0.12, 0.36) }, uFlecks: { value: 0 },
      uHalo: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uHaze: v3(),
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: RAY_VERTEX, fragmentShader: STAR_FRAGMENT,
      transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material); // while it is small in the sky
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), this.material); // once its light is everywhere
    for (const m of [this.card, this.dome]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
    this.flames = new Flames(scene);
    this.name = null;
    this.look = null;
  }

  /** Becomes a particular star, turned its own way for this visit. */
  become(facts, seed) {
    const u = this.uniforms, look = (this.look = lookFor(facts));
    this.name = facts.name;
    this.facts = facts;
    u.uHot.value.set(...look.hot); u.uBody.value.set(...look.body); u.uLimb.value.set(...look.limb);
    u.uDeep.value.set(...look.deep); u.uGlow.value.set(...look.glow);
    u.uInk.value.set(...look.deep).multiplyScalar(mix(0.35, 0.75, look.fierce));
    u.uCellWeight.value.set(...look.cells);
    look.halo.forEach((c, i) => u.uHalo.value[i].set(...c));
    u.uHaze.value.set(...look.haze);
    Object.entries({ uBoil: look.boil, uLevel: look.level, uLimbDark: look.darkening, uSpots: look.spots, uVeil: look.veil,
      uRays: look.rays, uRayLength: look.rayLength, uIslands: look.islands, uInkEdge: look.edgeInk, uFlecks: look.flecks }).forEach(([k, v]) => (u[k].value = v));
    const salt = nameNumber(facts.name) ^ seed;
    const own = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(chance(salt, 1) * 6.28, chance(salt, 2) * 6.28, chance(salt, 3) * 6.28));
    this.own = own;
    this.flames.grow(look, (n) => chance(salt, 100 + n));
    this.flames.uniforms.uOwn.value.setFromMatrix4(own);
    this.flames.uniforms.uInk.value.copy(u.uInk.value);
    this.depth = gasDepth(facts);
    // Its light is its gas: the outermost band ends where the gas does, and the two inside it where the scoop is full and where it kills.
    const { top, full, kill } = bands(facts);
    this.reach = top / 0.7; u.uReach.value = this.reach; u.uBands.value.set(0.7 * kill / top, 0.7 * full / top);
    this.flaring = false;
    this.flash = this.struck = 0;
  }

  /** Places it for this frame. `pixel` is the angle one pixel covers. Returns how much it dazzles, 0 to 1. */
  place({ direction, distance }, { time, pixel, flare, calm, dt, seed }) {
    const u = this.uniforms, look = this.look;
    const round = Math.max(1, distance * pixel * 1.3);
    u.uCentre.value.set(...direction).multiplyScalar(distance);
    u.uRound.value = round;
    u.uTime.value = time;
    u.uPixel.value = pixel;
    // The two layers of cells creep past each other.
    TURNS.forEach((turn, i) => u.uSpin.value[i].setFromMatrix4(m4.multiplyMatrices(turn, drift.makeRotationAxis(DRIFT[i], time * 0.004 * (i ? -1 : 1))).multiply(this.own)));
    u.uWash.value = look.veil * smooth(2.5, 7, distance);
    u.uClose.value = tuning.space.glare;
    u.uRayLength.value = look.rayLength * smooth(2, 6, distance); // its rays are for being seen from afar: close in they would hide the edges
    const toCentre = new THREE.Vector3(...direction);
    u.uRayU.value.set(0.3, 1, 0.2).cross(toCentre).normalize();
    u.uRayV.value.crossVectors(toCentre, u.uRayU.value);

    // Flares: the knot is put where the pilot can see it gather, off to one side of the nearest ground.
    if (flare > 0 && !this.flaring) {
      const cap = Math.min(0.9, Math.acos(Math.min(1, 1 / distance)) * 0.72), around = chance(seed, 11 + Math.floor(time)) * 6.283;
      const tilt = new THREE.Vector3().copy(u.uRayU.value).multiplyScalar(Math.cos(around)).addScaledVector(u.uRayV.value, Math.sin(around));
      u.uFlareAt.value.copy(toCentre).multiplyScalar(-Math.cos(cap)).addScaledVector(tilt, Math.sin(cap)).normalize();
    }
    this.flaring = flare > 0;
    const strike = clamp((flare - 0.3) / 0.7);
    // The white-out leaps with the strike and is gone in a moment; the fire it leaves stays.
    if (strike > this.struck && strike < 1) this.flash = Math.max(this.flash, strike * (calm ? 0.3 : 1));
    else this.flash *= Math.exp(-dt / 0.3);
    this.struck = strike;
    u.uFlare.value = flare;
    u.uFlash.value = this.flash < 0.004 ? 0 : this.flash * Math.exp(-Math.max(0, distance - 1) / 6);

    const gas = Math.exp(-Math.max(0, distance - 1) / this.depth);
    u.uShimmer.value = calm || round > 1 || gas < 0.06 ? 0 : 0.006 * gas * tuning.space.shimmer;
    u.uGasDepth.value = round > 1 || distance * pixel > 0.03 ? 0 : this.depth;

    // How far its light reaches across the sky decides whether a small card will do.
    const jet = flare > 0.3 ? 4.5 : 0;
    const reach = this.reach * tuning.space.glare;
    const extent = round * (1 + Math.max(reach * 3.1, reach * 1.9 * Math.log(Math.max(1, look.veil * 20)), look.rayLength * 1.5, jet));
    const whole = extent > distance * 0.8 || this.flash > 0.004;
    this.dome.visible = whole;
    this.card.visible = !whole;
    if (!whole) {
      const half = Math.asin(extent / distance);
      u.uCosExtent.value = Math.cos(half);
      this.card.position.copy(toCentre).multiplyScalar(10);
      this.card.lookAt(0, 0, 0);
      this.card.scale.setScalar(10 * Math.tan(half) * 1.02);
    } else u.uCosExtent.value = -2;
    const across = Math.asin(Math.min(1, round / distance)); // its disc, middle to edge
    const f = this.flames.uniforms, big = across / pixel; // flames are too fine to draw on a small disc
    this.flames.mesh.visible = round === 1 && big > 14 && this.flames.count > 0;
    f.uCentre.value.copy(u.uCentre.value);
    f.uTime.value = time;
    f.uShow.value = clamp((big - 14) / 20);
    f.uFlareAt.value.copy(u.uFlareAt.value);
    f.uFlare.value = clamp(flare / 0.3);
    return look.veil * clamp(across / 0.1) ** 0.6;
  }

  hide() { this.card.visible = this.dome.visible = this.flames.mesh.visible = false; this.name = null; }

  dispose() {
    this.card.geometry.dispose();
    this.dome.geometry.dispose();
    this.material.dispose();
    this.flames.dispose();
    this.card.removeFromParent();
    this.dome.removeFromParent();
  }
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {object} stars  from catalogue.js
 * @returns the outside, with the contract the stage expects of a cockpit's `sky`, plus:
 *   update(dt, view)   show what `flight.view` says
 *   light              { direction, colour, strength } of the light it throws into a cabin.
 *                      `direction` points at the light in the cabin's own frame (-Z ahead, +Y up);
 *                      `strength` is 0 in the dark and 1 when the cabin should be flooded.
 *                      Also `fills`, 0 to 1: how much of the sky its disc takes, whatever its heat;
 *                      `shade`, the colour it throws into shadows; `glare`, 0 to 1: how much of its
 *                      light stands in the sky round it instead of on its face; `flash`, a flare striking;
 *                      `fire`, 0 to a little over 1: how high the burning gas stands on her bow, which lights her from below.
 *   calm               set true for reduced motion: no shimmer, no rush, a gentler flash
 *   renderThrough(renderer, camera, target)   the same outside through another eye
 */
export function makeSpace(renderer, stars) {
  const sky = new Sky(stars, NIGHT);
  const cells = bakeCells(renderer);
  const bodies = [], planets = new Map(), motes = new Motes(sky.scene), tunnel = new Tunnel(sky.scene), gust = new Gas(sky.scene);
  const way = new THREE.Vector3(), at = new THREE.Vector3();
  let travelled = false;
  const heading = new THREE.Quaternion(), tilt = new THREE.Quaternion();
  let time = 0, slow = 0, pixel = 0.001, disposed = false, dazzle = 0;
  sky.starUniforms.uNear.value = NEAR_LY;

  // The fainter stars arrive a moment later. Without them the sky is merely sparser.
  fetch(FAINT).then((r) => (r.ok ? r.arrayBuffer() : null)).then((buffer) => {
    if (buffer && !disposed) sky.addStars(unpack(buffer, []));
  }).catch(() => {});

  const space = {
    sky,
    calm: false,
    light: { direction: new THREE.Vector3(0, 0, -1), colour: new THREE.Color(0, 0, 0), strength: 0, fills: 0, shade: new THREE.Color(0, 0, 0), glare: 0, flash: 0, fire: 0 },

    update(dt, view) {
      time += dt;
      heading.set(...view.heading);
      sky.ship.set(...view.origin);
      sky.starUniforms.uSunHidden.value = sky.ship.length() < NEAR_LY ? 1 : 0;

      const shown = [view.star, ...view.companions];
      while (bodies.length < shown.length) bodies.push(new Body(cells, sky.scene));
      // Nearer bodies are painted over farther ones.
      const order = shown.map((b, i) => i).sort((a, b) => shown[b].distance * shown[b].facts.radius - shown[a].distance * shown[a].facts.radius);
      let most = 0, lit = null, best = 0;
      bodies.forEach((body, i) => {
        const b = shown[i];
        if (!b) return body.hide();
        if (body.name !== b.facts.name) body.become(b.facts, view.seed);
        const glare = body.place(b, { time, pixel, flare: i === 0 ? view.flare : 0, calm: space.calm, dt, seed: view.seed });
        body.card.renderOrder = body.dome.renderOrder = 3 + 2 * order.indexOf(i);
        body.flames.mesh.renderOrder = 4 + 2 * order.indexOf(i);
        most = Math.max(most, glare);
        // What it does to the cabin: hotter and nearer is stronger, and a flare floods it.
        const power = (b.facts.temperature / 5772) ** 1.5 * (b.facts.radius < 0.05 ? 0.02 : 1) / b.distance ** 1.1 + (body.flash * 1.5 + body.struck * 0.6) * Math.exp(-(b.distance - 1) / 4);
        if (power > best) { best = power; lit = { body, b }; }
      });
      // Planets: behind the star while they are farther off than it is, and in front of it beside one.
      let world = null;
      for (const planet of planets.values()) planet.hide();
      for (const w of view.worlds ?? []) {
        if (!planets.has(w.id)) planets.set(w.id, new Planet(w.facts, sky.scene));
        planets.get(w.id).place(w, { pixel, order: view.beside === w.id ? 14 : w.far < view.star.distance ? 13 : 2 });
        if (!world || w.distance < world.distance) world = w;
      }
      // How much of the sky its lit side takes: a big bright world drowns the faint stars, and lights the cabin.
      const day = world ? clamp(0.5 - 0.5 * dotted(world.direction, world.away) * 1.15) : 0, looms = world && !view.crossing ? smooth(0.08, 0.75, Math.asin(Math.min(1, 1 / world.distance))) * day : 0;
      most = Math.max(most, 0.45 * looms);
      // Eyes adjust: beside a fierce star only the brightest others are left.
      // Blinded at once, and slow to get the dark back: the stars come out one by one after a dive.
      dazzle += (most - dazzle) * (1 - Math.exp(-dt / (most > dazzle ? 0.6 : 2.6)));

      // Down in the gas, sparks of it go by.
      const main = bodies[0], cruising = view.phase === 'cruise';
      const gas = cruising && !space.calm ? Math.exp(-Math.max(0, view.star.distance - 1) / main.depth) : 0;
      // Gas thick enough to take fuel from is thick enough to see go by: that is how fast she is going.
      if (view.beside && world) {
        // Beside a world: its high air, and ice glittering by the rings.
        const { facts } = world, high = dotted(view.at, facts.pole), out = Math.sqrt(Math.max(0, dotted(view.at, view.at) - high * high)), ring = facts.rings.find((r) => out >= r.from && out < r.to);
        const ice = ring ? clamp(ring.thick * 2.5) * smooth(0.12, 0.01, Math.abs(high)) : 0, air = airAt(facts, heightOver(facts, view.at));
        motes.move(at.set(...view.at), space.calm ? 0 : clamp(Math.max(ice, (air / (air + 0.12)) * 1.4 * (0.3 + 0.7 * view.speed)) * tuning.space.sparks), Math.max(ice, air) > 0.05 ? 0.14 : 0.3, space.calm ? 0 : 0.85 * Math.min(1, view.speed * 1.5), dt, ice > 0.05 ? ICE : planets.get(world.id).look);
      } else if (view.crossing) motes.move(at.set(...view.at), 0, Math.max(0.1, view.pace * 0.35), space.calm ? 0 : 0.5 + 0.5 * view.crossing, dt, ICE); // dust again, drawn wider apart the faster she goes
      else motes.move(at.set(...view.star.direction).multiplyScalar(-view.star.distance), clamp((gas / (gas + 0.12)) * 1.5 * (0.3 + 0.7 * view.speed) * tuning.space.sparks), Math.min(0.35, (view.star.distance - 0.9) * 0.12),
        cruising && !space.calm ? 0.85 * Math.min(1, view.speed * 1.5) : 0, dt, main.look);

      // Fuel going in under the nose, and the fire on her bow. With reduced motion they are there, and all but still.
      slow += dt * (space.calm ? 0.1 : 1);
      // Beside a world it is that world's air she takes and rams, in that world's colours and with no white heat in it; crossing, there is neither.
      const place = view.beside && world ? planets.get(world.id).look : null, down = cruising && !view.crossing;
      gust.show({ heading, course: view.course && way.set(...view.course), flow: down ? view.flow ?? 0 : 0, fire: !down ? 0 : place ? 0.6 * fireAt(view.air ?? 0, view.speed) : fireAt(view.depth ?? 0, view.speed),
        look: place ?? main.look, air: !!place, time: slow, pixel, dt });

      // The jump.
      const travelling = !cruising && !!view.from && !!view.to;
      let go = 0;
      if (travelling) {
        const t = view.phaseT, towed = view.phase === 'towed', home = Math.hypot(...view.to) < 1e-6;
        way.set(view.to[0] - view.from[0], view.to[1] - view.from[1], view.to[2] - view.from[2]);
        if (way.lengthSq() < 1e-12) way.set(0, 0, -1).applyQuaternion(heading);
        way.normalize();
        // Strain, go, and a hard stop: the last of it is over in a blink.
        const held = smooth(0, 0.1, t) * (1 - smooth(0.9, 0.985, t));
        go = towed ? 0 : held;
        tunnel.show({ way, go, home, dt, pace: space.calm ? 0.1 : towed ? 0.3 : 0.3 + tuning.space.rush * go, hoops: home ? (towed ? 0.8 * held : go) : 0,
          open: mix(0.07, 0.3, smooth(0.6, 0.95, t)), own: [21, 22, 23, 24].map((k) => chance(view.seed, k)) });
        sky.starUniforms.uStreak.value.copy(way).multiplyScalar(go * (space.calm ? 0.3 : tuning.space.streak));
      } else {
        if (travelled && !space.calm) tunnel.pop = 1;
        // Before the lever: as the drive charges the stars begin to lean the way she will go.
        const strain = view.aim && view.charge ? view.charge ** 3 : 0;
        if (strain) way.set(...view.aim); else if (view.crossing && view.course) way.set(...view.course);
        tunnel.show({ way, go: 0.07 * strain, home: !!strain && Math.hypot(...view.origin) > NEAR_LY && way.dot(at.set(...view.origin).normalize()) < -0.999, dt, pace: 0.25 * strain, hoops: 0, open: 0.3, own: strain ? [21, 22, 23, 24].map((k) => chance(view.seed + 1, k)) : null });
        sky.starUniforms.uStreak.value.copy(way).multiplyScalar(space.calm ? 0 : 0.5 * strain + 0.35 * (view.crossing ?? 0));
      }
      tunnel.pop *= Math.exp(-dt / 0.22);
      travelled = travelling;
      sky.starUniforms.uLongest.value = 54 + 320 * go;
      // In the rush only the brighter stars leave a streak.
      sky.starUniforms.uFaintest.value = Math.min(mix(8.3, 2.2, dazzle), mix(8.3, 5.4, go));

      const light = space.light;
      if (lit) {
        light.direction.set(...lit.b.direction).applyQuaternion(tilt.copy(heading).invert());
        light.colour.setRGB(...lit.body.look.body).lerp(new THREE.Color(...lit.body.look.hot), 0.5 + 0.5 * clamp(lit.body.flash));
        light.strength = clamp(best ** 0.8);
        light.fills = smooth(0.2, 0.45, Math.asin(Math.min(1, 1 / lit.b.distance)));
        light.shade.setRGB(...lit.body.look.cast);
        light.glare = lit.body.look.veil;
        light.flash = clamp(lit.body.flash);
      }
      if (looms > light.strength) {
        const { look } = planets.get(world.id);
        light.direction.set(...world.direction).applyQuaternion(tilt.copy(heading).invert());
        light.colour.setRGB(...look.body);
        light.shade.setRGB(...look.cast);
        Object.assign(light, { strength: looms * 0.75, fills: looms * 0.8, glare: 0, flash: 0 });
      }
      light.fire = gust.level;
      if (go * 0.3 > light.strength) {
        light.direction.copy(way).applyQuaternion(tilt.copy(heading).invert());
        light.colour.copy(tunnel.pale);
        light.strength = go * 0.3;
        light.fills = light.glare = light.flash = light.fire = 0;
      }
    },

    /** Settles when the maps of every planet shown so far are here. */
    get mapped() { return Promise.all([...planets.values()].map((p) => p.ready)); },
    /** How thickly sparks of gas are going by, 0 to 1. */
    get sparks() { return motes.points.visible ? motes.uniforms.uShow.value : 0; },
    /** How much gas is seen going into the scoop, 0 to 1, and how high the fire stands on her bow, 0 to a little over 1. */
    get streams() { return gust.ribbons.visible ? gust.flow : 0; },
    get fire() { return gust.fire.visible ? gust.level : 0; },
    /** Whether what stands on her bow is a world's air, in its colours, and not a star's fire. */
    get airy() { return gust.sheath.uAir.value === 1; },
    /** How plainly the dust shows that tells the pilot which way she is going, 0 to 1. */
    get dust() { return motes.points.visible ? motes.uniforms.uDust.value : 0; },

    /** Lines the outside up with the cabin camera. */
    follow(camera, width, height) {
      sky.attitude.copy(heading);
      sky.follow(camera, width, height);
      pixel = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height;
      motes.uniforms.uFrame.value.set(width, height);
    },

    render(renderer) { sky.render(renderer); },

    /** Draws the outside through a second eye, such as the ship's camera. That eye is turned in the sky's own frame. */
    renderThrough(renderer, camera, target, { dust = true, ...options } = {}) {
      const shown = motes.points.visible; motes.points.visible = shown && dust; // a camera is focused far beyond the dust
      const hid = gust.hide(); // and what is on her own bow is not what a recorder is pointed at
      sky.renderThrough(renderer, camera, target, options);
      motes.points.visible = shown;
      hid();
    },

    dispose() {
      disposed = true;
      for (const body of bodies) body.dispose();
      for (const planet of planets.values()) planet.dispose();
      motes.dispose();
      gust.dispose();
      tunnel.dispose();
      cells.dispose();
      sky.dispose();
    },
  };
  return space;
}
