// The game: one ship, one flight, the real sky outside and the cabin round you.
import { Stage } from './stage.js';
import { loadCatalogue } from './sky/catalogue.js';
import { dayNow } from './sky/coords.js';
import { loadFonts } from './look/print.js';
import { makeCabin } from './cabin/cabin.js';
import { seatView } from './cabin/seat.js';
import { makeSpace } from './space/space.js';
import { Ship } from './ship/ship.js';
import { Flight } from './world/flight.js';
import { Ledger } from './world/ledger.js';
import { Guide } from './guide.js';
import { HABITS, habitsFrom, Pilot } from './pilot.js';
import { CURSORS } from './controls/pointer.js';
import { Aboard } from './aboard.js';
import { ShipSound } from './ship-sound.js';
import { forget, recall, remember } from './keep.js';
import { Pause } from './pause.js';
import { tuning } from './tuning.js';

const HOME_PORT = { name: 'Earth', ly: 0, note: 'home port' };

/** A new ship and flight, or the ones that were saved. */
export function begin(stars, saved, seed, day = dayNow()) {
  const touch = matchMedia('(pointer: coarse)').matches;
  if (saved) try {
    const ship = Ship.load(saved.ship), flight = Flight.load(saved.flight, { ship, stars, day });
    if (![...flight.at, ...flight.heading, ship.readings.fuel, ship.readings.core].every(Number.isFinite)) throw new Error('not numbers');
    return { ship, flight, ledger: new Ledger({ flight, saved: saved.ledger }), log: saved.log, guide: new Guide({ ship, flight, touch, state: saved.guide }), resumed: true };
  } catch (error) { console.warn(`The saved game could not be read, so this is a new one: ${error.message}`); }
  const ship = new Ship({ seed });
  ship.controls.cooling = true; // left on by whoever parked her, as anyone would
  const flight = new Flight({ ship, stars, seed, day }); // the planets are where they are today
  return { ship, flight, ledger: new Ledger({ flight }), log: [{ ...HOME_PORT }], guide: new Guide({ ship, flight, touch }), resumed: false };
}

/** Everything worth keeping, as plain data. */
export const packed = ({ ship, flight, ledger, log, guide }, habits) => ({ version: 1, ship: ship.save(), flight: flight.save(), ledger: ledger?.save(), log, guide: guide.save(), habits: { ...habits } });

/**
 * The game as something to put on a stage. `habits` (see HABITS in src/pilot.js) outlive a new start.
 * `keep` is false for tests that must not touch what the browser remembers; `day` is today, unless a test wants the planets where they were.
 */
export function game(stage, { saved = null, habits: own = {}, keep = true, seed = 1 + Math.floor(Math.random() * 1e9), day } = {}) {
  const habits = Object.assign(own, { ...HABITS, ...own }), world = begin(stage.stars, saved, seed, day), { ship, flight, ledger, guide, log } = world;
  const pilot = new Pilot({ ship, flight, habits }), space = makeSpace(stage.renderer, stage.stars);
  const save = () => { if (keep) remember(packed(world, habits)); };
  const sound = { get on() { return habits.sound; }, set(on) { habits.sound = on; stage.sound.setOn(on); save(); } };
  const cabin = makeCabin(stage, { ship, flight, sky: space, light: () => space.light, log, guide, pilot, sound, ledger });
  const noise = new ShipSound(stage.sound, { ship, flight, parts: { ...cabin.parts, harm: cabin.harm } });
  pilot.attach(cabin, stage);
  stage.hands.cursors = CURSORS;
  pilot.onSound = () => sound.set(!habits.sound);
  // Browsers allow sound only after a press or a key; for a finger, only once it is lifted.
  const wake = () => { if (habits.sound && !stage.sound.on && (navigator.userActivation?.isActive ?? true)) stage.sound.setOn(true); }, WAKING = ['pointerdown', 'pointerup', 'keydown'];
  const hidden = () => { if (document.hidden) save(); stage.sound.hold('hidden', document.hidden); };
  for (const type of WAKING) addEventListener(type, wake, true);
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', hidden);
  const off = [flight.on('departed', save), flight.on('arrived', save), flight.on('port', save)];

  // The end of her: white at once, with no sound; the white goes out; and home comes up out of the dark. Nothing of it is drawn unless it is happening.
  const veil = Object.assign(document.createElement('div'), { className: 'veil', hidden: true });
  stage.holder.append(veil);
  let dark = 0;
  const fall = (dt) => {
    const lost = flight.phase === 'destroyed', t = flight.phaseT * tuning.flight.lostSeconds;
    dark = lost ? 1 : Math.max(0, dark - dt / 2);
    veil.hidden = dark === 0;
    if (!dark) return;
    const white = lost && !space.calm ? Math.max(0, 1 - Math.max(0, t - 0.35) / 0.7) ** 2 : 0;
    veil.style.background = `rgb(${[255, 250, 240].map((v) => Math.round(v * white))})`;
    veil.style.opacity = lost ? (space.calm ? Math.min(1, t / 0.4) : 1) : dark ** 1.5;
  };

  const { update, dispose } = cabin;
  let since = 0, awake = world.resumed ? 0 : 1; // a saved flight comes back slowly, so nobody lands in a dive with their hands off
  cabin.skyScale = tuning.space.detail;
  cabin.mostPixels = 2.1e6; // one sample a pixel at 1080p: a steady flight matters more here than the finest line
  cabin.update = (dt, t) => {
    awake = Math.min(1, awake + dt / 2.5);
    pilot.update(dt);
    guide.hand = stage.flies ? 'flying' : stage.freed && !cabin.tablet.up ? 'free' : null;
    flight.step(dt * awake ** 2);
    space.calm = stage.calm.matches;
    space.update(dt, seatView(flight.view));
    const moving = update(dt, t);
    noise.update(dt);
    fall(dt);
    if ((since += dt) > 2) { since = 0; save(); }
    return moving;
  };
  // Going on from a pause, time picks up over a second or so: long enough to find the stick again.
  cabin.paused = (on) => { if (on) pilot.rest(); else awake = Math.min(awake, 0.35); };
  cabin.dispose = () => {
    save();
    veil.remove();
    for (const type of WAKING) removeEventListener(type, wake, true);
    removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hidden);
    for (const f of off) f();
    noise.dispose(); guide.dispose(); ledger.dispose(); pilot.dispose(); dispose();
  };
  return Object.assign(cabin, { world, ship, flight, ledger, guide, pilot, habits, noise, save, start: () => { keep = false; forget(); } });
}

/** Opens the game in a page: `holder` gets the canvas, `sign` is shown while it is paused, as it is to begin with. Returns { stage, habits, pause, aboard, startOver }. */
export async function open(holder, sign) {
  const [stars] = await Promise.all([loadCatalogue(), loadFonts()]);
  const stage = new Stage(holder, stars), saved = recall(), pause = new Pause(stage, holder, sign); // before the game, so that it hears keys first
  const habits = habitsFrom(saved?.habits);
  stage.enter((s) => game(s, { saved, habits }));
  const aboard = new Aboard(stage, pause, document.documentElement);
  pause.set('ashore', true); // a browser gives nothing away without a click
  return { stage, habits, pause, aboard, startOver() { stage.cockpit.start(); stage.enter((s) => game(s, { habits })); } };
}
