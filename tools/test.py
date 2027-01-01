#!/usr/bin/env python3
"""Run test/tests.js in headless Chrome and report. Exits 0 only if everything passed.

  test.py            run the tests
  test.py --prove    also break the code in known ways, in memory, and check that a test notices
  test.py --pages 2  with so many browsers at once, whatever the machine has free
  test.py --dice 2   with chance falling another way than it always does: a test that then fails hangs on luck
  test.py --times    also say which browser ran each test, when, and for how long

Several browsers work through one list, the longest tests first, each taking the next when it is done; how many is decided by
what the machine has free, and looked at again before each one is started. A test that measures time comes last, in a browser of
its own, and has the machine to itself while it measures. Every test must come back with an answer, or the run fails.

Each browser has its own throwaway profile, and only those started here are ever stopped. They cannot outlive this program,
however it ends (see `KEEPER`). All that is kept is what the graphics driver made of the shaders, in the system's temporary folder
(`space-console-shaders`, a few megabytes): a browser that has to make them itself stands still for ten seconds first. It is the
browser's own cache and goes by the text of each shader, so a changed one is always made anew. Delete it whenever you like. Set CHROME to use a particular browser.
"""
import atexit, json, os, re, shutil, signal, subprocess, sys, tempfile, threading, time
from pathlib import Path
from urllib.parse import quote

sys.dont_write_bytecode = True
from serve import Handler, open_server

ROOT = Path(__file__).resolve().parent.parent
WINDOWS_CHROME = "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"
FLAGS = ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
         "--enable-unsafe-swiftshader", "--window-size=1000,800",
         "--shader-disk-cache-size-kb=65536", "--gpu-program-cache-size-kb=65536"]  # room for every shader of the game: six megabytes are not enough
FASTER = ["--force_high_performance_gpu"]  # where there are two graphics cards, the one that does not also draw the desktop
SILENT = 180  # seconds without a word from a browser before it is given up
MOST_PAGES = 4  # of this run and any others on the machine together: a fifth wins a twentieth, and takes half a gigabyte
# What one more browser takes, and what is always left to whoever else uses the machine, in gigabytes: of the memory itself, and of what the system can
# promise altogether, with its page file (a browser asks for twice what it uses, and when that runs out programs fail, whoever they belong to).
TAKES, SPARE = (0.5, 1.3), (1.2, 2.0)
PATIENCE = 300  # seconds to wait for room for the very first browser, if others have taken it all: another run, perhaps
SETTLE = 2  # seconds until a browser has taken most of its memory, and there is any sense in looking how much is left
EARLY = 30  # with so many tests left, the browser for those that measure time is started: it takes some seconds to get ready

DICE = f"&dice={quote(sys.argv[sys.argv.index('--dice') + 1])}" if "--dice" in sys.argv else ""

# The tests that take longest, so that none of them is begun last. Only the order hangs on this.
LONGEST = ["With the dash covered", "Ten dives to destruction", "She waits until you step", "Tab, T, Esc, P, losing", "Passes: wide is safe", "By keys alone, doing what",
           "Every system can be reached", "Ten jumps and ten more", "Mars has Syrtis", "Cabin: speed, height", "HOME, OR ONWARD", "In the cabin: F and the switch", "Falling in, the star",
           "No hint is cut off", "Any of them can be crossed", "Leaving a cockpit frees", "The exhibit of her weight"]

# (what goes wrong, file, text, replacement, words from the test that must fail)
SABOTAGE = [
    ("the selector is only for show", "src/ship/ship.js", "return 1 - tuning.ship.unfedEngine", "return 1 - 0 * tuning.ship.unfedEngine", "The spare power goes"),
    ("feeding the pumps does nothing", "src/ship/ship.js", "(1 + t.fedCooling * s.feed.cooling)", "1", "The spare power goes"),
    ("power comes over at once", "src/ship/ship.js", "dt, t.feedSeconds)", "dt, 0.001)", "The spare power goes"),
    ("feeding the film does nothing", "src/world/flight.js", "** (1 + t.fedFilm * fed)", "** 1", "Fed, the film"),
    ("cans stay in the rack in port", "src/cabin/right.js", "{ can.of = null; can.in.target = 0; }", "{ can.in.target = 0; }", "What she has found"),
    ("the pictures are of nothing", "src/cabin/film.js", "to = flight.toWorld(flight.beside).direction", "to = flight.toWorld(flight.beside).direction.map((v) => -v)", "What she has found"),
    ("the stick will not hold a turn", "src/pilot.js", "caught ? 0.07 : Infinity", "caught ? 0.07 : 2", "The held mouse"),
    ("a click does not centre the stick", "src/pilot.js", "else if (e.button === 0 && this.stage.flies) this.steady();", "", "The held mouse"),
    ("the bead does not follow the stick", "src/cabin/sight.js", "dir[0] + h.x * 3.4 * RAD", "dir[0]", "The held mouse"),
    ("turning brakes her", "src/world/flight.js", "Math.min(off, most))), pace);", "Math.min(off, most))), pace * 0.985);", "Out in the open"),
    ("her course is helped on the fall to a star", "src/world/flight.js", "clamp((here.height - t.openHeight) / 4)", "1", "Out in the open"),
    ("the ball is upside down", "src/cabin/forward.js", "up.set(up.x, up.y, -up.z)", "up.set(up.x, -up.y, -up.z)", "Cabin: speed, height"),
    ("the ball pitches the wrong way", "src/cabin/forward.js", "up.set(up.x, up.y, -up.z)", "up.set(up.x, up.y, up.z)", "Cabin: speed, height"),
    ("the speed dial shows what was asked", "src/cabin/forward.js", "secondsAt(crossingTo) : pace +", "secondsAt(crossingTo) : ship.throttle +", "Cabin: speed, height"),
    ("no warning of ice", "src/cabin/forward.js", "say(lights.ice, ice?.seconds < 2.5, ice?.seconds < 6);", "", "Cabin: speed, height"),
    ("a planet turned the wrong way round", "src/world/worlds.js", "cross(pole, node), Math.sin(turned)", "cross(pole, node), -Math.sin(turned)", "Each has the right side"),
    ("Uranus upright", "src/world/world-facts.js", "ra: 257.311, dec: -15.175", "ra: 257.311, dec: 75", "Each has the right side"),
    ("every world's air like Saturn's", "src/world/worlds.js", "** tuning.world.airContrast", "** 0", "Air by one rule"),
    ("Mars as thick as Earth", "src/world/world-facts.js", "bars: 0.00636", "bars: 1", "Air by one rule"),
    ("dust stops a ship", "src/world/world-facts.js", "to: 128940, thick: 5e-6", "to: 128940, thick: 0.5", "Ground kills"),
    ("ground is only a picture", "src/world/worlds.js", "touching: height < 0.003 || !!moon", "touching: false", "Ground kills"),
    ("the lever creeps no slower for a small world", "src/world/flight.js", "slow: t.slow * (bound?.radius ?? 0.08)", "slow: 0.1", "The throttle: shut"),
    ("the outer planets at Saturn's speed", "src/world/flight.js", "/ t.wayInSeconds : 0)", "/ 1e9 : 0)", "The throttle: shut"),
    ("the sight points through Earth", "src/world/flight.js", "|| here !== null;", ";", "The sight marks one"),
    ("the sight dithers", "src/world/flight.js", "best.off > 0.6 * now.off", "false", "The sight marks one"),
    ("no preference for the port", "src/world/flight.js", "w.id === PORT && off < ring", "false", "The sight marks one"),
    ("bound for whatever drifts by", "src/world/flight.js", "now.off < 2 * ring) return;", "false) return;", "The sight marks one"),
    ("she starts through the world below", "src/world/flight.js", "return 'blocked';", "void 0;", "She will not start"),
    ("she does not settle by herself", "src/world/flight.js", "if (!this.port && (this.calling += dt) > t.settleSeconds) this.#moor(false, false);", "", "A new game begins"),
    ("in port at any speed", "src/world/flight.js", "size(this.velocity) > t.pace * slack", "false", "A new game begins"),
    ("mended in a blink", "src/tuning.json", '"mendSeconds": 5', '"mendSeconds": 0.2', "In port, and"),
    ("any planet is a port", "src/world/flight.js", "this.beside.id === PORT) this.#harbour", "true) this.#harbour", "In port, and"),
    ("recordings survive her", "src/world/ledger.js", "flight.ship.on('destroyed', () => { this.aboard = {}; }),", "", "The ledger:"),
    ("recordings never come ashore", "src/world/ledger.js", "enter(this.ashore, this.aboard); this.aboard = {};", "", "The ledger:"),
    ("the ledger is not saved", "src/game.js", "ledger: ledger?.save(), ", "", "The ledger:"),
    ("the jump goes through Earth", "src/world/flight.js", "        if (trip.past) {", "        if (false) {", "Earth to a star"),
    ("nobody is told to bring it home", "src/guide.js", "return ['away', 'RECORDED',", "return ['slip', 'RECORDED',", "By keys alone, doing"),
    ("Earth's map mirrored", "src/space/planet.js", "vec2(turn / 6.28318 + .5,", "vec2(.5 - turn / 6.28318,", "Earth is painted"),
    ("no lights at night", "src/space/planet.js", "colour += gLamps *", "colour += 0. * gLamps *", "Earth is painted"),
    ("every world painted by the same hand", "src/space/planet.js", "if (uKind == 0) return", "if (uKind < 9) return", "Mars has"),
    ("no night on the planets", "src/space/planet.js", "colour = mix(night, day, lit);", "colour = day;", "Each is drawn"),
    ("Saturn in the wrong place", "src/world/worlds.js", "w = (periapsis - node) * RAD", "w = periapsis * RAD", "Saturn is where"),
    ("the crossing drive slows for a planet", "src/world/flight.js", "    const from = this.at;\n    this.velocity = times(way, next);", "    const from = this.at;\n    this.velocity = times(way, this.worlds.some((w) => size(plus(w.at, from, -1)) < 40) ? Math.min(next, 5) : next);", "Nothing slows her for"),
    ("one step jumps clean over a planet", "src/world/flight.js", "return size(plus(to, way, -along)); };", "return size(plus(at, this.at, -1)); };", "Nothing slows her for"),
    ("the crossing drive starts anywhere", "src/world/flight.js", "return 'deep';", "void 0;", "crossing drive will not start"),
    ("rings are only a picture", "src/world/flight.js", "ship.strike(1.1", "void (1.1", "Passes:"),
    ("a slant through the ice is no worse", "src/world/worlds.js", "Math.max(0.12, Math.abs(q - p) / (size(step) || 1))", "1", "Rings:"),
    ("height does not matter to the film", "src/world/flight.js", "1 - (1 - near * clamp(", "1 - (1 - 0.6 * clamp(", "The film:"),
    ("the film forgets in a saved game", "src/world/flight.js", "pass: d.pass ?? null });", "pass: null });", "The same hands"),
    ("the crossing switch sticks", "src/cabin/forward.js", "() => flight.crossing === 'on']", "() => crossing.state === 1]", "In the cabin: F"),
    ("mirror the sky", "src/sky/coords.js", "Math.sin(dec * RAD), -c *", "Math.sin(dec * RAD), c *", "East is left"),
    ("mirror only the drawing", "src/sky/sky.js", "(to / ly), 1.);\n  vec3 past", "(to / ly * vec3(1., 1., -1.)), 1.);\n  vec3 past", "Orion"),
    ("mirror the Milky Way", "src/sky/sky.js", "textureCube(uCloud, d)", "textureCube(uCloud, vec3(-d.x, d.yz))", "Milky Way"),
    ("wrong law of distance", "src/sky/coords.js", "absolute + 5 * Math.log10", "absolute + 2.5 * Math.log10", "inverse-square"),
    ("stars ignore the ship", "src/sky/sky.js", "vec3 to = position - uShip;", "vec3 to = position;", "changes with the ship"),
    ("year off by one", "src/sky/coords.js", "Math.floor(now - ly)", "Math.ceil(now - ly)", "year on the card"),
    ("error not compared with the truth", "src/cockpits/sighting.js", "Math.abs(sighted - real)", "Math.abs(a.off - b.off)", "error arithmetic"),
    ("guard does nothing", "src/cockpits/star-sight.js", "allow: () => guard.state === 1", "allow: () => true", "MARK"),
    ("sodium in the wrong place", "src/cockpits/spectra.js", "[[589.0, 1]]", "[[598.0, 1]]", "lamps light"),
    ("helium in Sirius", "src/cockpits/spectra.js", "shows: { H: 0.92 }", "shows: { H: 0.92, He: 0.4 }", "lamps light"),
    ("lever ignores the lock", "src/cockpits/long-wave.js", "signal > 0.6 && !trip.going : true", "true : true", "needs a lock"),
    ("textures leak", "src/look/look.js", "for (const t of this.print) t.dispose();", "", "frees everything"),
    ("companions counted as systems", "src/world/systems.js", "groups.has(star.system)", "groups.has(star.name)", "Six systems"),
    ("wrong radius for Sirius", "src/world/star-facts.js", "radius: 1.7144", "radius: 2.7144", "agree with one another"),
    ("heat arrives at once", "src/ship/ship.js", "s.frame, dt, t.coreSeconds / leak", "s.skin, dt, 0.5", "after pulling away"),
    ("every star the same", "src/world/near-star.js", "(temperature / SUN_K) ** t.lightContrast", "1", "Stars differ"),
    ("cooling ignores the bus", "src/ship/ship.js", "(1 + t.fedCooling * s.feed.cooling) * s.bus ** 2", "(1 + t.fedCooling * s.feed.cooling)", "One bus"),
    ("fuel weighs nothing", "src/ship/ship.js", "tuning.ship.fuelMass * this.state.fuel", "0", "full ship"),
    ("flares without warning", "src/world/flight.js", "if (before > warned && this.nextFlare <= warned) this", "if (false) this", "warned of"),
    ("flares are harmless", "src/world/flight.js", "flare: burst * near", "flare: 0", "warned of"),
    ("lever ignores the aim", "src/world/flight.js", "return 'align'", "void 0", "lever"),
    ("rough state, smooth jump", "src/ship/ship.js", "t.jumpHeat * (1 + 2 * rough)", "0", "rough"),
    ("no tow", "src/world/flight.js", "ship.readings.fuel <= 0", "false", "Out of fuel"),
    ("stick reversed", "src/world/flight.js", "-w[1] * dt * 0.5", "w[1] * dt * 0.5", "Pulling back lifts"),
    ("tilting the wrong way", "src/world/flight.js", "-w[2] * dt * 0.5", "w[2] * dt * 0.5", "Pulling back lifts"),
    ("chance not from the seed", "src/world/random.js", "constructor(seed = 1) { this.state = seed >>> 0; }", "constructor() { this.state = Math.random() * 1e9 >>> 0; }", "Same seed"),
    ("save forgets the frame's heat", "src/ship/ship.js", "Object.assign(ship.state, state);", "Object.assign(ship.state, state, { frame: 0 });", "save"),
    ("star drawn the wrong size", "src/space/space.js", "u.uCentre.value.set(...direction).multiplyScalar(distance);", "u.uCentre.value.set(...direction).multiplyScalar(distance * 1.2);", "as wide as its distance"),
    ("outside ignores the heading", "src/space/space.js", "sky.attitude.copy(heading);", "", "nose turning right"),
    ("every star painted alike", "src/space/star-look.js", "const kelvin = facts.temperature, p", "const kelvin = 5772, p", "blue-white"),
    ("cabin light in the sky's frame", "src/space/space.js", "light.direction.set(...lit.b.direction).applyQuaternion(tilt.copy(heading).invert());", "light.direction.set(...lit.b.direction);", "cabin’s own frame"),
    ("flares gather unseen", "src/space/star.glsl.js", "float build = clamp(uFlare / .3, 0., 1.)", "float build = 0.", "gathering"),
    ("home looks like anywhere", "src/space/tunnel.js", "const tones = home ? HOME", "const tones = !home ? HOME", "way home"),
    ("chart mirrored", "src/cabin/chart-plan.js", "y: Math.sin(ra) * rho,", "y: -Math.sin(ra) * rho,", "true distance and right ascension"),
    ("chart lights what is out of reach", "src/cabin/chart-plan.js", "lamp: lamps.get(s.id) ?? null,", "lamp: lamps.get(s.id) ?? (ly < 12 ? 'return' : null),", "Chart lamps"),
    ("names printed over one another", "src/cabin/chart-plan.js", "if (!inside || placed.some((p) => hits(box, p))) continue;", "if (!inside) continue;", "names never collide"),
    ("lever refuses in silence", "src/cabin/forward.js", "if (why in WHY) flash[WHY[why]] = 1.5;", "if (false) flash[WHY[why]] = 1.5;", "lever says why not"),
    ("needle shows the wrong heat", "src/cabin/forward.js", "heat.needles[1].update(dt, r.core", "heat.needles[1].update(dt, r.skin", "needles and lamps follow"),
    ("lamps ignore the bus", "src/cabin/cabin.js", "power += (fed * gutter - power)", "power += (1 - power)", "dims with the bus"),
    ("something slows her near a star", "src/world/flight.js", "this.at = plus(this.at, this.velocity, dt);\n    this.speed", "this.at = plus(this.at, this.velocity, dt * Math.min(1, 0.2 + here.height / 5));\n    this.speed", "Near a star nothing"),
    ("something holds her off a star", "src/world/flight.js", "push = plus(push, here.pull);", "push = plus(push, here.pull, Math.min(1, here.height));", "Near a star nothing"),
    ("the help with a target reaches down to a star", "src/world/flight.js", "clear = clamp((here.height - t.helpHeight) / 2)", "clear = 1", "Near a star nothing"),
    ("space drags on her", "src/world/flight.js", "    if (pace > 0) push = plus(push", "    push = plus(push, this.velocity, -0.05);\n    if (pace > 0) push = plus(push", "She has momentum"),
    ("no depth that kills", "src/ship/ship.js", "around.depth ** t.pressPower * t.pressStrain", "0", "depth that kills"),
    ("the hull has a floor again", "src/ship/ship.js", "s.hull = Math.max(0, s.hull - (strained", "s.hull = Math.max(0.15, s.hull - (strained", "depth that kills"),
    ("the star itself does nothing", "src/world/flight.js", "if (here.touching) ship.destroy('surface');", "", "depth that kills"),
    ("the scoop is full before the bottom", "src/ship/ship.js", "(around.gas / tuning.flight.killGas) *", "Math.min(0.2, around.gas / tuning.flight.killGas) *", "Closer always"),
    ("nobody wakes", "src/world/flight.js", "if (this.phaseT < 1) return;", "return;", "Destroyed: she"),
    ("home is only the Sun again", "src/world/flight.js", "if (system.id === HOME) this.#berth(trip);", "", "Destroyed: she"),
    ("a jump lets go too near", "src/tuning.json", '"arriveDistance": 30', '"arriveDistance": 9', "A jump takes"),
    ("an old game wakes in a star", "src/world/flight.js", "if (d.version < 2) {", "if (false) {", "A game left"),
    ("no settling on the target", "src/world/flight.js", "pull = t.settle *", "pull = 0 *", "settles on it"),
    ("a saved flight forgets its chances", "src/world/flight.js", "    flight.dice.state = d.dice;\n", "", "exactly as it was"),
    ("a spoiled save is believed", "src/ship/ship.js", "if (!state || !controls || !Number.isInteger(dice))", "if (false)", "spoiled save"),
    ("the seat looks along the nose", "src/cabin/seat.js", "[Math.sin(down), 0, 0, Math.cos(down)]", "[0, 0, 0, 1]", "The sight"),
    ("the arrow points the wrong way", "src/cabin/sight.js", "turn = pointing = Math.atan2(y, to.x);", "turn = pointing = Math.atan2(y, -to.x);", "The sight"),
    ("the stick is the wrong way up", "src/pilot.js", "ArrowUp: ['y', -1], ArrowDown: ['y', 1]", "ArrowUp: ['y', 1], ArrowDown: ['y', -1]", "The held mouse"),
    ("the mouse is the wrong way up", "src/pilot.js", "y: keys.y + hand.y,", "y: keys.y - hand.y,", "The held mouse"),
    ("the stick stays where it was left", "src/pilot.js", "caught ? 0.07 : Infinity", "Infinity", "The held mouse"),
    ("a tremble of the hand steers her", "src/tuning.json", '"stickSlack": 0.06', '"stickSlack": 0', "The held mouse"),
    ("looking round steers her", "src/pilot.js", "    } else if (this.stage.freed) this.stage.brass.by(x, y);\n    else if", "    }\n    if", "The right button"),
    ("the screen is asked for before the mouse", "src/aboard.js", "if (matchMedia('(any-pointer: fine)').matches) await this.#take();", "", "She waits until"),
    ("refused once, the mouse is given up", "src/aboard.js", "if (performance.now() > until ||", "if (true ||", "She waits until"),
    ("letting go does not pause", "src/aboard.js", "this.#lost = performance.now(); pause.set('let go', true);", "", "She waits until"),
    ("the mark for her course sits on the nose", "src/cabin/sight.js", "put(course, going)", "put(course, dir)", "The sight"),
    ("arrows go to whatever was last clicked", "src/pilot.js", "find((c) => c.focused && !c.backdrop)", "find((c) => c === this.cabin.parts.tablet)", "steers by dragging on the glass"),
    ("a glance never comes back", "src/pilot.js", "if (this.glanced > 0.6)", "if (false)", "Looking aside"),
    ("the card says nothing of flares", "src/guide.js", "gathering = flight.flare > (state.struck ? 0.3 : 0)", "gathering = false", "names trouble"),
    ("arriving with the throttle open", "src/ship/ship.js", "    this.controls.throttle = 0; //", "    //", "flat out"),
    ("splinters of a lamp go on tinkling after the end", "src/ship-sound.js", "sound.cutShort(); ", "", "Sound: heard"),
    ("the hum ignores the bus", "src/ship-sound.js", "sag = 0.6 + 0.4 * bus;", "sag = 1;", "Sound: heard"),
    ("a star too cool to glare never reaches the cabin", "src/cabin/cabin.js", "t = Math.max(clamp((strength - 0.3) / 0.6), fills * open)", "t = clamp((strength - 0.3) / 0.6)", "In a dive the cabin"),
    ("every star throws the same shadows", "src/space/star-look.js", "cast: blend(p.body, p.limb, fierce).map((v) => v ** 1.4)", "cast: [0.5, 0.5, 0.5]", "what colour it throws"),
    ("the sight is lost against a white star", "src/cabin/sight.js", "[[width + 0.28, INK], [width, colour]]", "[[width, colour]]", "In a dive the cabin"),
    ("sparks only in the thickest gas", "src/space/space.js", "clamp((gas / (gas + 0.12)) * 1.5 *", "clamp(gas * 1.6 *", "sparks of gas"),
    ("the stars are back at once", "src/space/space.js", "most > dazzle ? 0.6 : 2.6", "most > dazzle ? 0.6 : 0.1", "sparks of gas"),
    ("she only settles from close by, as before", "src/tuning.json", '"settleDegrees": 35', '"settleDegrees": 14', "Let go a fifth"),
    ("a target pulls her back however she is turned", "src/world/flight.js", "&& !this.aiming.away", "", "never sticky"),
    ("a light hand loses to the settling", "src/world/flight.js", "steer[i] * to < 0 ? clamp(1 - Math.abs(steer[i]) * 50) : idle[i]", "idle[i]", "never sticky"),
    ("the head moves under a pressing hand", "src/stage.js", "if (this.fingers.size) {", "if (false) {", "head keeps still"),
    ("the head drifts on under a resting mouse", "src/stage.js", "const wait = this.hands.resting && this.rested > 0 ? 1 : 0;", "const wait = 0;", "head keeps still"),
    ("a press goes to whatever slid under the pointer", "src/controls/hands.js", "this.#meant(e, at) ?? ", "", "head keeps still"),
    ("only the handle of the throttle can be pressed", "src/cabin/forward.js", "hit: throat, ", "", "whole throttle slot"),
    ("the throttle never quite shuts", "src/controls/slide.js", "v < CATCH ? 0 : v > 1 - CATCH ? 1 : v", "v", "whole throttle slot"),
    ("the world goes on while paused", "src/stage.js", "if (this.paused) dt = 0;", "", "She waits until"),
    ("the sound goes on while paused", "src/stage.js", "this.sound?.hold('paused', on);", "", "She waits until"),
    ("a key held through a pause fires", "src/pause.js", "else if (e.repeat && this.#spent.has(key)) { e.preventDefault(); e.stopImmediatePropagation(); }", "", "She waits until"),
    ("keys reach the cabin while paused", "src/pause.js", "this.#spent.add(key); e.stopImmediatePropagation(); } // the", "this.#spent.add(key); } // the", "She waits until"),
    ("pausing lets go of a lever as if it had been tapped", "src/controls/hands.js", "control.cancel();", "control.release?.();", "She waits until"),
    ("the card sends her in hot", "src/guide.js", "if (ship.coreAhead > bar) {", "if (!dry && ship.coreAhead > bar) {", "Hot, hurt and"),
    ("the card says nothing of the hull", "src/guide.js", "if (low && state.hurting && !state.leaving)", "if (false)", "names trouble"),
    ("the card forgets the heat still coming", "src/guide.js", "if (ship.coreAhead > bar) {", "if (ship.readings.core > bar) {", "not taken back"),
    ("type on the tablet is one size", "src/cabin/tablet.js", "lines.every((l) => pen.width(l, body) <= wide)) || k2 < 0.6) break;", "false) || true) break;", "No hint is cut"),
    ("long names run off the glass", "src/cabin/sight.js", "how.size *= Math.min(1, 8.2 / pen.width(called, how));", "", "No hint is cut"),
    ("rays swap sides at a right angle", "src/space/star.glsl.js", "vec3 flat_ = d - toCentre * dot(d, toCentre);", "vec3 flat_ = close - toCentre * dot(close, toCentre);", "run on unbroken"),
    ("E and F run into FUEL", "src/cabin/kit.js", "(i ? 0.55 : -0.55) * r, r * 0.12,", "(i ? 0.3 : -0.3) * r, r * 0.42,", "No label"),
    ("a screw through a cover's name", "src/cabin/left.js", "pen.text(name, 0.17, 0.24,", "pen.text(name, 0.02, 0.24,", "No label"),
    ("a glass standing on its name", "src/cabin/left.js", "word(pen, NAMES[i], x, -1.1,", "word(pen, NAMES[i], x, -0.8,", "No label"),
    ("the dash is as high as it was", "src/cabin/shell.js", "export const DASH = { y: -3.18,", "export const DASH = { y: -2.0,", "three quarters"),
    ("ribs as thick as they were", "src/cabin/shell.js", "panes: pane(FOOT), rim: 0.13 });", "panes: pane(FOOT), rim: 2.4 });", "three quarters"),
    ("a plaque comes back", "src/cabin/forward.js", "engraved(pen, 'CHARGE',", "engraved(pen, 'CHARGE FIRST',", "No teaching text"),
    ("a lamp that says all is well", "src/cabin/forward.js", "w[l.name] === 'watch' ? steady : 0, no", "w[l.name] === 'watch' ? steady : 0.6, no", "needles and lamps follow"),
    ("the fuel gauge shows something else", "src/cabin/forward.js", "fuel.needles[0].update(dt, r.fuel", "fuel.needles[0].update(dt, r.charge", "needles and lamps follow"),
    ("the tablet stays up once a star is set", "src/cabin/tablet.js", "      flight.choose(picked.id);\n      tablet.raise(false);", "      flight.choose(picked.id);", "The tablet uses the same"),
    ("a press on an unlit star is taken", "src/cabin/chart-plan.js", "    if (!m.lamp) continue;\n", "", "Tablet: a press"),
    ("what is learnt is told again", "src/guide.js", "const offer = ALWAYS.has(id) || this.tells || !s.done[id] ||", "const offer = true ||", "A returning player"),
    ("the tablet offers nothing", "src/guide.js", "const offer = ALWAYS.has(id) || this.tells || !s.done[id] ||", "const offer = false && !s.done[id] ||", "A stranger who only reads the tablet"),
    ("a lost ship has learnt it all", "src/guide.js", "for (const id of DIVING) delete this.state.done[id];", "", "only while it is news"),
    ("nobody is told she is adrift", "src/guide.js", "if (this.adrift > 4) return ['back',", "if (false) return ['back',", "names trouble"),
    ("the tablet shows all of itself unasked", "src/cabin/tablet.js", "raised.target = up ? 1 : offer ? (FOOT + 0.02) / H : 0;", "raised.target = up || offer ? 1 : 0;", "No hint is cut"),
    ("the scoop never shuts", "src/ship/ship.js", "const open = s.fuel < (s.scoop ? 1 : 0.99) &&", "const open = true &&", "The scoop opens"),
    ("gas is drawn going in though the scoop is shut", "src/world/flight.js", "flow: this.ship.readings.scoop && !this.crossing ? this.ship.readings.fuelFlow : 0", "flow: this.ship.readings.fuelFlow", "The scoop opens"),
    ("harm mends by itself", "src/ship/ship.js", "if (harm <= s.worn) return;", "if (harm <= s.worn) { s.worn = harm; return; }", "Harm breaks"),
    ("home leaves the marks", "src/ship/ship.js", "Object.assign(this.state, structuredClone(NEW), { time: this.state.time, feed: this.state.feed });", "Object.assign(this.state, structuredClone(NEW), { time: this.state.time, feed: this.state.feed, worn: this.state.worn });", "Harm breaks"),
    ("heat breaks nothing", "src/ship/ship.js", "heat = clamp((s.core - t.heatWatch) / (1 - t.heatWatch)), harm", "heat = 0, harm", "Harm breaks"),
    ("the fire is as high at the top of the gas as at the bottom", "src/space/gas.js", "Math.min(1.25, Math.max(0, depth - 0.12) / 0.88) ** 1.7", "Math.min(1.25, Math.max(0, Math.sign(depth)) * 0.6) ** 1.7", "Gas is seen going"),
    ("nothing stands on her bow", "src/space/space.js", "place ? 0.6 * fireAt(view.air ?? 0, view.speed) : fireAt(view.depth ?? 0, view.speed)", "0", "Gas is seen going"),
    ("the view is thrown about", "src/cabin/cabin.js", "view.pitch += (wander(t * 3.4, 3, 7) * 0.011", "view.pitch += (wander(t * 3.4, 3, 7) * 0.08", "She is shaken"),
    ("a buzz with no weight in it", "src/cabin/cabin.js", "view.pitch += (wander(t * 3.4, 3, 7) * 0.011", "view.pitch += (wander(t * 55, 3, 7) * 0.011", "She is shaken"),
    ("reduced motion shakes as hard", "src/cabin/cabin.js", "slow = heave * tuning.cabin.shake * k;", "slow = heave * tuning.cabin.shake;", "She is shaken"),
    ("a burst lamp goes on lighting her", "src/cabin/harm.js", "      dome = has('lampBursts') ? EMBER : 1;", "      dome = 1;", "The marks are"),
    ("the crack is not drawn", "src/cabin/harm.js", "cracked.visible = split >= 0;", "cracked.visible = false;", "The marks are"),
    ("lamps never flicker", "src/cabin/harm.js", "const trouble = gone() ? 0 :", "const trouble = true ? 0 :", "The marks are"),
    ("snow on the dash", "src/look/look.js", "float curved = clamp(length(fwidth(n)) * 40., 0., 1.), speck", "float curved = 1., speck", "A flat face"),
    ("the end fades in", "src/game.js", "veil.style.opacity = lost ? (space.calm ? Math.min(1, t / 0.4) : 1)", "veil.style.opacity = lost ? Math.min(1, t / 0.4)", "The end is white"),
    ("the end drags on", "src/tuning.json", '"lostSeconds": 3', '"lostSeconds": 6', "The end is white"),
    ("a star sounds the same at every depth", "src/ship-sound.js", ": clamp(skim.depth, 0, 1.3), deep = clamp(depth);", ": 0.5, deep = clamp(depth);", "Sound over depth"),
    ("every star sounds alike", "src/ship-sound.js", "this.voice = { fierce: lookFor(facts).fierce,", "this.voice = { fierce: 0.5,", "Sound over depth"),
    ("the roar is a hiss", "src/sound.js", "(-2 * Math.PI * 500) / c.sampleRate", "(-2 * Math.PI * 9000) / c.sampleRate", "Sound over depth"),
    ("the scoop is heard though it is shut", "src/ship-sound.js", "const flow = r.scoop && cruising ? clamp(r.fuelFlow) : 0;", "const flow = cruising ? clamp(r.fuelFlow) : 0;", "Sound of the scoop"),
    ("no hush after a dive", "src/ship-sound.js", "if (cruising) this.hush = Math.max(this.hush, Math.min(1, this.deepest * 1.15));", "", "Sound of the scoop"),
    ("the end is a long boom", "src/ship-sound.js", "hit({ pitch: 150, fall: 0.3, decay: 0.09, loud: 0.5, noise: 0.7, cut: 650 }); this.hush = 1; }),", "hit({ pitch: 150, fall: 0.3, decay: 2.5, loud: 0.5, noise: 0.85, cut: 1100 }); }),", "Sound of the scoop"),
    ("the crack on the glass is never freed", "src/cabin/harm.js", "  look.print.add(crack);\n", "", "Ten dives"),
    ("a world's air rumbles like a star", "src/ship-sound.js", "low = world ? 0.3 : 1;", "low = 1;", "Sound at the planets"),
    ("a star is heard on a crossing", "src/ship-sound.js", "const cruising = flight.phase === 'cruise' && !flight.crossing, skim", "const cruising = flight.phase === 'cruise', skim", "Sound at the planets"),
    ("a world's air is drawn as a star's fire", "src/space/space.js", "look: place ?? main.look, air: !!place,", "look: place ?? main.look, air: false,", "In the deep air"),
    ("beside a world nothing stands on her bow", "src/world/flight.js", "air: !trip && this.beside && !this.crossing ? this.air : 0 };", "air: 0 };", "In the deep air"),
    ("port leaves her marks", "src/ship/ship.js", "    s.worn = Math.max(harm, s.worn - up);\n", "", "Ice breaks"),
    ("her fire is in the recorder's picture", "src/space/space.js", "      const hid = gust.hide();", "      const hid = () => {};", "Ice breaks"),
    ("no light for fuel coming in", "src/cabin/forward.js", "lampTo(scoop, dt, flow > 0.01 ?", "lampTo(scoop, dt, false ?", "The marks are"),
    # The hand, the pointer and the harbour.
    ("the nose snaps to the mark", "src/world/flight.js", "    return own.map((w, i) => w + this.twist[i] * dt);", "    return together ? wanted : own.map((w, i) => w + this.twist[i] * dt);", "She follows the hand"),
    ("she runs past the mark", "src/tuning.json", '"brakeAt": 0.7', '"brakeAt": 3', "She follows the hand"),
    ("she is as quick full as empty", "src/ship/ship.js", "/ 180 / this.mass);", "/ 180);", "She follows the hand"),
    ("the mark leads without end", "src/pilot.js", "lead = Math.min(wide, t.markLead) * RAD", "lead = wide * RAD", "She follows the hand"),
    ("the mark goes the wrong way up", "src/pilot.js", "(this.habits.flipMouse ? -by.y : by.y)", "(this.habits.flipMouse ? by.y : -by.y)", "She follows the hand"),
    ("the mark never goes", "src/pilot.js", "(this.quiet > 0.12 && this.#caught())", "false", "She follows the hand"),
    ("the mark shakes with the hand", "src/tuning.json", '"markSlack": 3', '"markSlack": 0', "A trembling hand"),
    ("the button does not steady her", "src/pilot.js", "else if (e.button === 0 && this.stage.flies) this.steady();", "", "A trembling hand"),
    ("the mark holds her steady in the gas", "src/world/flight.js", "    if (follows && loose) c.mark = ", "    if (false) c.mark = ", "The mark steadies nothing"),
    ("the help drags her off the mark", "src/world/flight.js", "a.away = wide > near ||", "a.away = false && wide > near ||", "The help with a target never fights"),
    ("the help pulls while the hand leads", "src/world/flight.js", "a.away = wide > near || wide > a.nearest + (a.from - a.nearest > 1 ? near : 0.2);", "a.away = false;", "The help with a target never fights"),
    ("she comes round to the mark like a barge", "src/tuning.json", '"follow": 3.8', '"follow": 1', "The same faulty hand"),
    ("the pointer does not follow the mouse", "src/pilot.js", "} else if (this.stage.freed) this.stage.brass.by(x, y);", "}", "Tab frees the hand"),
    ("she goes on turning when the hand is freed", "src/pilot.js", "free(at = null) { this.steady(); this.stage.free(true, at); }", "free(at = null) { this.stage.free(true, at); }\n  get follows() { return true; }", "Tab frees the hand"),
    ("the hand coming back twitches her", "src/pilot.js", "HOLD = 0.35, BACK = 0.3", "HOLD = 0.35, BACK = 0", "Tab frees the hand"),
    ("Tab held is the same as Tab tapped", "src/pilot.js", "if (tab?.t > HOLD && stage.freed) this.fly(); return", "return", "Tab frees the hand"),
    ("nothing glows under the pointer", "src/controls/control.js", "this.pointed ? 0.75 : 0", "0", "Tab frees the hand"),
    ("the pointer does not light", "src/controls/hands.js", "this.pointer?.is(this.held.size > 0 || this.resting,", "this.pointer?.is(false,", "Tab frees the hand"),
    ("a press meant for one switch throws the next", "src/cabin/kit.js", "0.76 * size, 0.8 * size)", "1.0 * size, 0.8 * size)", "Tab frees the hand"),
    ("the glass does not give the mouse back", "src/controls/hands.js", "if (control?.backdrop && at === this.pointer) return this.onGlass?.();", "", "Tab frees the hand"),
    ("the wheel is dead over the glass with the hand free", "src/pilot.js", "wheel(steps) { this.pilot.notch(steps); }", "wheel(steps) {}", "Tab frees the hand"),
    ("the tablet leaves the hand on the controls", "src/pilot.js", "if (stage.flies) { this.free(tablet.middle()); this.lent = true; }", "", "The tablet uses the same"),
    ("a star set leaves the hand free", "src/pilot.js", "(this.lent || tablet.chose)", "this.lent", "The tablet uses the same"),
    ("putting the tablet away always takes the hand back", "src/pilot.js", "(this.lent || tablet.chose)", "true", "The tablet uses the same"),
    ("nothing can be stepped to by keys", "src/pilot.js", "if (e.shiftKey) return stage.hands.step();", "if (e.shiftKey) return;", "By keys alone every control"),
    ("Tab is taken from a page that needs it", "src/pilot.js", "    if (!stage.held) return;\n", "", "By keys alone every control"),
    ("a pause leaves the hand free", "src/stage.js", "  set held(on) {\n    this.free(false);", "  set held(on) {", "Tab, T, Esc, P"),
    ("a mouse the browser has locked is captured", "src/controls/hands.js", "if (!this.mouseGone) this.canvas.setPointerCapture", "if (true) this.canvas.setPointerCapture", "Tab, T, Esc, P"),
    ("the tablet can be up with the mouse flying her", "src/pilot.js", "this.cabin?.tablet?.raise(false); this.stage.free(false); }", "this.stage.free(false); }", "The tablet uses the same"),
    ("a chosen habit is forgotten", "src/pilot.js", "now.mouse = kept?.stickReturns ? 'returns' : now.mouseRolls ? 'stays' : HABITS.mouse", "now.mouse = HABITS.mouse", "What the mouse was before"),
    ("nobody is told of Tab", "src/guide.js", "if (this.hand !== 'flying' || this.state.tab >= TAB) return key;", "return key;", "The tablet tells of Tab"),
    ("Tab is told of for ever", "src/guide.js", "if (this.tells) s.tab += dt;", "", "The tablet tells of Tab"),
    ("the ring at the wrong height", "src/world/flight.js", "RING = 35786 / 6371", "RING = 20200 / 6371", "The harbour stands still"),
    ("the berth over any latitude", "src/world/flight.js", "noon = unit(plus(sun, pole, -dot(sun, pole)))", "noon = unit(sun)", "The harbour stands still"),
    ("a planet behind Earth to begin with", "src/world/flight.js", "slips.find(clear) ?? slips[0]", "slips[0]", "The harbour stands still"),
    ("she is not stopped in port", "src/world/flight.js", "if (idle) this.velocity = between(this.velocity, times(unit(this.at)", "if (idle && !this.port) this.velocity = between(this.velocity, times(unit(this.at)", "Leaving is point"),
    ("port is only at the ring", "src/world/flight.js", "if (here.height > t.reach * slack || here.height <", "if (Math.abs(here.height - RING) > 1 || here.height <", "Leaving is point"),
    ("an old save wakes in the low berth", "src/world/flight.js", "if (d.version === 3 && flight.port)", "if (false)", "Leaving is point"),
    ("home from far off its equator, Earth is out of sight", "src/world/flight.js", "    if (trip.gaze) {", "    if (false) {", "Leaving is point"),
    ("her thrusters hold her anywhere", "src/tuning.json", '"thrusters": 0.02', '"thrusters": 0.2', "High over a world"),
    ("she has no thrusters", "src/tuning.json", '"thrusters": 0.02', '"thrusters": 0.0001', "High over a world"),
    ("her thrusters change a pass", "src/world/flight.js", "|| pace > t.still || Math.max(ship.throttle, ship.burn) > 0.02 || ship.brake > 0.02) return [0, 0, 0];", "|| ship.brake > 0.02) return [0, 0, 0];\n    pace = 0;", "High over a world"),
    ("nobody is told she is falling", "src/cabin/forward.js", " || (cruising && flight.sinking < 14)", "", "In the cabin LOW"),
    ("she starts for a planet through Earth", "src/tuning.json", '"block": 10', '"block": 4', "In the cabin LOW"),
    ("the crossing switch cannot be pressed by the pointer", "src/controls/hands.js", "if (e.button || !at) return;", "if (e.button || !at || at === this.pointer) return;", "With the mouse and Tab"),
    ("the hologram lies the wrong way round", "src/holo/hologram.js", "q.sky.set(-x, -y, -z, w);", "q.sky.set(x, y, z, w);", "At rest it lies as the window does"),
    ("lengths on the hologram are bent", "src/holo/hologram.js", "const local = (at, span) => [(at[0] - here[0]) / span,", "const local = (at, span) => [(at[0] - here[0]) / span * 1.02,", "Every direction and distance on the hologram"),
    ("the galaxy is drawn the other way round", "src/holo/galaxy.js", "y = kpc * Math.sin(beta * RAD) * KPC;", "y = -kpc * Math.sin(beta * RAD) * KPC;", "The galaxy is where the papers put it"),
    ("names may lie on one another", "src/holo/plan.js", "      if (placed.some((p) => hits(box, p, 3))) continue;\n", "", "Names never overlap"),
    ("a press takes whatever was pointed at last", "src/holo/hologram.js", "if (under) { point(under.id); if (under.kind === 'system') holo.set(under.id); }", "if (under) { point(under.id); if (under.kind === 'system') holo.set(spots[0].id); }", "A press picks what is under the pointer"),
    ("let go, the hologram swings back before a hand can press what it turned clear", "src/holo/hologram.js", "turn.wait = T().letGo;\n      if (cancelled", "turn.wait = 0;\n      if (cancelled", "Every system can be reached and chosen"),
    ("a star in a crowd does not say its name", "src/holo/plan.js", "if (sure && placed", "if (false && placed", "Every system can be reached and chosen"),
    ("in a turn the hologram is a moment behind the sky", "src/holo/hologram.js", "const [x, y, z, w] = seatView(flight.view).heading;\n    q.sky", "const [x, y, z, w] = globalThis.was_ ?? seatView(flight.view).heading; globalThis.was_ = seatView(flight.view).heading;\n    q.sky", "While she turns it stays with the sky"),
    ("turned once, the hologram never swings back", "src/holo/hologram.js", "!moved ? turn.wait - dt", "!moved ? turn.wait", "At rest it lies as the window does"),
    ("keys do not lean back for a star past the rim", "src/holo/hologram.js", "if (far > 10 ** zoom.target * 0.96 || far < 10 ** zoom.target * 0.05) zoom.target", "if (false) zoom.target", "Every system can be reached and chosen"),
    ("stars burn that she has never been to", "src/holo/hologram.js", "const visited = (id) => (journal ? journal.been(id) : id === HOME)", "const visited = (id) => (journal ? journal.been(id) || id.length % 5 === 0 : id === HOME)", "It is lit by what was flown"),
    ("the journal drops a leg flown twice", "src/world/journal.js", "    leg.times++;\n", "", "The journal keeps every star"),
    ("put out, it is still drawn", "src/holo/hologram.js", "const was = root.visible; root.visible = show > 0.001;", "const was = root.visible; root.visible = true;", "Put away it leaves nothing behind"),
    # Real stars.
    ("a star two light-years out of place", "data/stars.json", '"ly": 11.98,', '"ly": 14.0,', "Every near star is"),
    ("a companion does not say whose distance it has", "src/world/star-facts.js", "...(of && { of }), ", "", "Every near star is"),
    ("Teegarden's Star is not in the game", "data/stars.json", '"system": "Teegarden\'s Star"', '"system": ""', "None that belongs"),
    ("a brown dwarf taken for a star", "src/world/star-facts.js", "  if (star.dark) return { name, dark: true, estimated: false, distance, source: star.measured };\n", "", "A brown dwarf is"),
    ("a guess at brightness passed off as measured", "data/stars.json", '"magEstimated": true', '"magEstimated": false', "A brown dwarf is"),
    ("the neighbourhood spread out by a tenth", "src/world/systems.js", "position: [x * lead.ly, y * lead.ly, z * lead.ly]", "position: [x * lead.ly * 1.1, y * lead.ly * 1.1, z * lead.ly * 1.1]", "From the Sun: six"),
    ("a game saved at a star that has gone is lost", "src/world/flight.js", "return flight.#ashore(d);", "throw new Error('gone');", "A game saved before the stars"),
    ("brought to Earth, but what she recorded is not", "src/world/flight.js", "{ port: false, away: true, visit", "{ port: true, away: true, visit", "A game saved before the stars"),
    ("a companion found since has no place", "src/world/flight.js", "at: list[i] ?? b.at", "at: list[i]", "A game saved before the stars"),
    ("a star's new name is not known", "src/world/systems.js", "'gl-661a': 'gl-661', ", "", "A game saved before the stars"),
    ("nothing limits how hard she is pushed", "src/world/flight.js", "this.twist = asked.map((a, i) => a / Math.max(1, over[i]));", "this.twist = asked;", "No turn is pushed"),
    ("a full ship is pushed round like an empty one", "src/ship/ship.js", "/ 180 / this.mass);", "/ 180);", "No turn is pushed"),
    ("she is stopped as hard as anybody likes", "src/world/flight.js", "(a * own[i] < 0 ? checkPush : 1)", "(a * own[i] < 0 ? 9 : 1)", "No turn is pushed"),
    ("she brakes too late", "src/world/flight.js", "Math.sqrt(brake * (2 * far - near))", "k * far", "A quarter turn takes longer"),
    ("a quarter turn as quick as it was", "src/tuning.json", '"yawPush": 30', '"yawPush": 90', "A quarter turn takes longer"),
    ("every correction bangs", "src/tuning.json", '"jetsFrom": 9', '"jetsFrom": 1', "Jets: one thump"),
    ("no thump as she is stopped", "src/world/flight.js", "if (jets.owed && slows && spin < jets.peak * 0.7) tell(true, jets.peak);\n    else if", "if", "Jets: one thump"),
    ("every slackening of the hand bangs", "src/world/flight.js", "spin < jets.peak * 0.7) tell(true", "spin < jets.peak * 0.999) tell(true", "Jets: one thump"),
    ("the gyros whine at rest", "src/ship-sound.js", "turn > 0.015 ? 0.026 * turn ** 0.7", "true ? 0.026 * (0.2 + turn)", "The gyros whine"),
    ("the head leans with the push and not against it", "src/cabin/weight.js", "clamp(-v * k, most)", "clamp(v * k, most)", "The gyros whine"),
    ("a rate needle goes the wrong way", "src/cabin/forward.js", "'yawRate', 1]", "'yawRate', -1]", "The gyros whine"),
    ("the wrong jet is seen", "src/cabin/weight.js", "[0, 0, 0.8], ([, yaw]) => yaw]", "[0, 0, 0.8], ([, yaw]) => -yaw]", "The gyros whine"),
    ("the head leans for somebody who asked it not to", "src/cabin/weight.js", "l = calm ? 0 : 1", "l = 1", "The gyros whine"),
    ("the seat follows the lever", "src/cabin/weight.js", "give(SEAT.back, back) * pushFelt", "0.25 * flight.ship.controls.throttle", "The seat goes by"),
    ("the engine is there at once", "src/tuning.json", '"engineUp": 0.4', '"engineUp": 0.001', "The engine lights"),
    ("the engine burns in a jump", "src/ship/ship.js", "around.adrift ? 0 : this.throttle", "this.throttle", "The engine lights"),
    ("an old game wakes with its engine cold", "src/ship/ship.js", "if (state.burn === undefined)", "if (false)", "The engine lights"),
    ("a turn put away is forgotten", "src/world/flight.js", "jets: { ...COLD, ...d.jets }", "jets: { ...COLD, wait: 9 }", "The engine lights"),
    ("coming round is not felt", "src/world/flight.js", "inShip(plus(push, bent), this.heading)", "inShip(push, this.heading)", "While her course"),
    ("the side jets hiss for ever", "src/ship-sound.js", "flown && !flight.crossing && flight.bending > 0.01 ? 0.15 * flight.bending ** 0.8 * open : 0", "flown ? 0.1 : 0", "While her course"),
    ("her weight drowns a star", "src/ship-sound.js", "const k = tuning.cabin.turnFelt *", "const k = 6 * tuning.cabin.turnFelt *", "Sound of her weight"),
    ("the exhibit leaves her light", "showcase/weight-exhibit.js", "put(off.get(id)); off.delete(id);", "off.delete(id);", "The exhibit of her weight"),
    ("head turns the wrong way", "src/cabin/cabin.js", "const WAYS = { left: 1, forward: 0, right: -1 };", "const WAYS = { left: -1, forward: 0, right: 1 };", "head turns"),
]


# Runs on Windows for as long as this program does, and starts and stops the browsers. It puts itself in a job that Windows ends with it, and everything
# started from inside a job belongs to it: so if this program is cut off, even without warning, its browsers go too, and nobody else's can.
KEEPER = r"""
$ErrorActionPreference = 'Stop'
Add-Type -Name Job -Namespace Keeper -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr CreateJobObject(IntPtr a, string name);
[DllImport("kernel32.dll")] public static extern bool SetInformationJobObject(IntPtr job, int kind, byte[] info, int length);
[DllImport("kernel32.dll")] public static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
[DllImport("kernel32.dll")] public static extern IntPtr GetCurrentProcess();
[DllImport("kernel32.dll")] public static extern bool GlobalMemoryStatusEx(byte[] status);
'@
$limits = New-Object byte[] 144; [BitConverter]::GetBytes(0x2000).CopyTo($limits, 16)  # end everything in it when the last handle is closed
$job = [Keeper.Job]::CreateJobObject([IntPtr]::Zero, $null)
$held = [Keeper.Job]::SetInformationJobObject($job, 9, $limits, 144) -and [Keeper.Job]::AssignProcessToJobObject($job, [Keeper.Job]::GetCurrentProcess())
$mine = @{}
function Gone($folder) { for ($i = 0; $i -lt 20 -and (Test-Path $folder); $i++) { try { Remove-Item $folder -Recurse -Force -ErrorAction Stop } catch { Start-Sleep -Milliseconds 250 } } }
# What the driver made of the shaders, brought along from earlier runs; and the browser that ends up with the most of them leaves them for the next.
$shaders = Join-Path $env:TEMP 'space-console-shaders'
function Count-Of($cache) {
  if (-not (Test-Path "$cache\index")) { return 0 }
  for ($i = 0; $i -lt 12; $i++) { try { return [BitConverter]::ToInt32([IO.File]::ReadAllBytes("$cache\index"), 8) } catch { Start-Sleep -Milliseconds 250 } }  # the browser is still letting go of it
  0
}
function Keep-Shaders($cache, $n) {
  if ((Count-Of $cache) -le (Count-Of $shaders)) { return }
  try { Copy-Item $cache "$shaders-k$PID-$n" -Recurse; if (Test-Path $shaders) { Remove-Item $shaders -Recurse -Force }; Rename-Item "$shaders-k$PID-$n" 'space-console-shaders' } catch { Remove-Item "$shaders-k$PID-$n" -Recurse -Force -ErrorAction SilentlyContinue }
}
function End-It($p) { if (-not $p.HasExited) { & cmd.exe /c "taskkill /T /F /PID $($p.Id) >nul 2>nul" } }
function Stop-Mine($n) { if (-not $mine[$n]) { return }; $p, $folder = $mine[$n]; $mine.Remove($n); End-It $p; Gone $folder }
# Profiles left by a keeper that was itself cut off: the number in the name is the keeper's.
Get-ChildItem $env:TEMP -Directory -Filter 'space-console-test-k*' | Where-Object { $_.Name -match '-k(\d+)-' -and -not (Get-Process -Id $Matches[1] -ErrorAction SilentlyContinue) } | ForEach-Object { Remove-Item $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
[Console]::Out.WriteLine("ready $held")
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $word, $n, $rest = $line.Split([char]9)
  try {
    if ($word -eq 'start') {
      $folder = Join-Path $env:TEMP "space-console-test-k$PID-$n"
      if (Test-Path $shaders) { New-Item "$folder\Default" -ItemType Directory -Force | Out-Null; Copy-Item $shaders "$folder\Default\GPUCache" -Recurse -ErrorAction SilentlyContinue }
      $p = Start-Process -FilePath $exe -ArgumentList ($rest + "--user-data-dir=$folder") -PassThru
      $mine[$n] = $p, $folder
      [Console]::Out.WriteLine("ok $($p.Id)")
    } elseif ($word -eq 'stop') { if ($rest -and $mine[$n]) { End-It $mine[$n][0]; Keep-Shaders "$($mine[$n][1])\Default\GPUCache" $n }; Stop-Mine $n; [Console]::Out.WriteLine('ok') }
    elseif ($word -eq 'free') {
      $m = New-Object byte[] 64; $m[0] = 64; [void][Keeper.Job]::GlobalMemoryStatusEx($m)
      [Console]::Out.WriteLine("ok $([int]([BitConverter]::ToInt64($m, 16) / 1MB)) $([int]([BitConverter]::ToInt64($m, 32) / 1MB)) $(@(Get-ChildItem $env:TEMP -Directory -Filter 'space-console-test-k*').Count)")
    }
  } catch { [Console]::Out.WriteLine("no $($_.Exception.Message -replace '\s+', ' ')") }
}
foreach ($n in @($mine.Keys)) { End-It $mine[$n][0] }
foreach ($n in @($mine.Keys)) { Stop-Mine $n }
"""


class WindowsBrowsers:
    def __init__(self, chrome):
        exe = subprocess.check_output(["wslpath", "-w", chrome], text=True).strip().replace("'", "''")
        self.lock, self.count = threading.Lock(), 0
        self.keeper = subprocess.Popen(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", f"$exe = '{exe}'\n{KEEPER}"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, cwd="/mnt/c",
                                       start_new_session=True)  # Ctrl-C is for this program, which then tells the keeper
        if (said := self.keeper.stdout.readline().strip()) != "ready True":
            print(f"  (the browsers could not be tied to this run: {said or 'no answer'})", file=sys.stderr)

    def ask(self, *words):
        with self.lock:
            self.keeper.stdin.write("\t".join(words) + "\n")
            self.keeper.stdin.flush()
            word, _, rest = self.keeper.stdout.readline().strip().partition(" ")
        if word != "ok":
            raise SystemExit(f"FAIL  the browser could not be worked: {rest or 'its keeper is gone'}")
        return rest

    def start(self, url, plain=False):
        self.count += 1
        self.ask("start", str(self.count), *FLAGS, *([] if plain else FASTER), url)
        return str(self.count)

    def stop(self, browser, keep=False): self.ask("stop", browser, *(["keep"] if keep else []))

    def free(self):
        """Gigabytes free, gigabytes that can still be promised, and how many test browsers there are, those of other runs with them."""
        memory, promise, browsers = map(int, self.ask("free").split())
        return memory / 1024, promise / 1024, browsers

    def close(self):
        self.keeper.stdin.close()  # which is how it is told to stop them all
        try: self.keeper.wait(30)
        except subprocess.TimeoutExpired: self.keeper.kill()


class LinuxBrowsers:
    def __init__(self, chrome): self.chrome, self.mine = chrome, {}

    def start(self, url, plain=False):
        profile = tempfile.mkdtemp(prefix="space-console-test-")
        end_with_me = lambda: __import__("ctypes").CDLL(None).prctl(1, signal.SIGTERM)
        process = subprocess.Popen([self.chrome, *FLAGS, *([] if plain else FASTER), f"--user-data-dir={profile}", url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=end_with_me)
        self.mine[process.pid] = process, profile
        return process.pid

    def stop(self, browser, keep=False):
        process, profile = self.mine.pop(browser, (None, None))
        if process:
            process.terminate()
            process.wait()
            shutil.rmtree(profile, ignore_errors=True)

    def free(self): return (int(re.search(r"MemAvailable:\s+(\d+)", Path("/proc/meminfo").read_text())[1]) / 2**20, 99, len(self.mine))
    def close(self): [self.stop(b) for b in list(self.mine)]


def open_browsers():
    chrome = os.environ.get("CHROME") or next((c for c in [WINDOWS_CHROME, *map(shutil.which, ("google-chrome", "chromium", "chrome"))] if c and Path(c).exists()), None)
    if not chrome:
        raise SystemExit("No Chrome found. Set CHROME to its path.")
    return (WindowsBrowsers if chrome.endswith(".exe") else LinuxBrowsers)(chrome)


class Crew:
    """Several browsers and the work for them. What the work is, the two kinds below say:
    `first(page)` the address a browser begins at, or None if there is nothing for it; `heard(page, said)` what it is told next; `lost(page)` it went silent; `done()`."""

    parent = None  # who started this run, if it is to end with them
    sound = False  # whether the shaders its browsers made are worth keeping: not those of code that was broken on purpose

    def __init__(self, browsers, pages=None):
        self.browsers, self.asked = browsers, pages
        self.change = threading.Condition()
        self.pages = {}  # page -> [browser, when it was last heard]
        self.over = set()  # pages with nothing more to do
        self.short, self.told = None, False  # since when there has been no room even for one browser, and whether that was said
        self.leaving = 0  # browsers on their way out
        self.most, self.fault, self.began = 0, None, time.time()
        self.swaps = {}  # name of a breakage -> (file, text, replacement)
        crew = self

        class Answers(Handler):
            def do_GET(self):
                # A page under /b12/ is served with breakage 12 in place.
                if m := re.match(r"/(b\d+)(/.*)", self.path):
                    self.path, (file, text, other) = m[2], crew.swaps[m[1]]
                    if self.path.split("?")[0] == "/" + file:
                        body = (ROOT / file).read_text().replace(text, other).encode()
                        self.send_response(200)
                        self.send_header("Content-Type", self.guess_type(file))
                        self.send_header("Content-Length", str(len(body)))
                        self.end_headers()
                        return self.wfile.write(body)
                super().do_GET()

            def do_POST(self):
                said = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                body = json.dumps(crew.hear(said)).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        self.server = open_server(8180, Answers)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def hear(self, said):
        with self.change:
            page = said["page"]
            if page not in self.pages:
                return {}  # given up, and back from the dead
            self.pages[page][1] = time.time()
            try:
                answer = self.heard(page, said)
            except Exception as e:  # this is not the thread that can end the run
                answer, self.fault = None, self.fault or e
            self.pages[page][1] = time.time()
            if not answer:
                self.over.add(page)
            self.change.notify_all()
            return answer or {}

    def room(self):
        """Whether the machine has room for one more browser."""
        if self.asked:
            return len(self.pages) < self.asked
        # The first may take half of what is spared. With no room even for that it waits, but not for ever.
        *free, running = self.browsers.free()
        share = 1 if self.pages else 0.5
        if running < min(MOST_PAGES, max(1, (os.cpu_count() or 2) // 2)) and all(f > takes + spare * share for f, takes, spare in zip(free, TAKES, SPARE)):
            return True
        if self.pages:
            return False
        self.short = self.short or time.time()
        if time.time() - self.short > PATIENCE:
            return True
        if not self.told:
            self.told = True
            print(f"waiting for room: {running} test browsers are at work already, and {free[0]:.1f} GB of memory is free", file=sys.stderr, flush=True)
        return False

    def work(self):
        number, looked = 0, 0
        try:
            while True:
                with self.change:
                    for page in [p for p, (_, last) in self.pages.items() if time.time() - last > SILENT]:
                        self.lost(page)
                        self.over.add(page)
                    gone, self.over = [self.pages.pop(p)[0] for p in self.over], set()
                    self.leaving = len(gone)
                for browser in gone:
                    self.browsers.stop(browser, keep=self.sound)
                with self.change:
                    self.leaving = 0
                    self.change.notify_all()
                if self.fault:
                    raise self.fault
                if self.parent and os.getppid() != self.parent:
                    raise RuntimeError("cut off: whoever started this run is gone")
                if self.done():
                    return
                if (not self.pages or time.time() - looked > SETTLE) and self.room():
                    with self.change:
                        page = str(number := number + 1)
                        if path := self.first(page):
                            self.pages[page] = [None, time.time()]
                    if path:
                        self.pages[page][0] = self.browsers.start(f"http://localhost:{self.server.server_address[1]}{path}", plain="&alone" in path)
                        self.most, looked = max(self.most, len(self.pages)), time.time()
                with self.change:
                    self.change.wait(0.5)
        finally:
            for browser, _ in self.pages.values():
                self.browsers.stop(browser, keep=self.sound and self.done())
            self.server.shutdown()


class Suite(Crew):
    """Every test once, each in whichever browser is free."""
    tests, gl, sound = None, "unknown", True

    def __init__(self, *args):
        self.queue, self.timed, self.timer, self.way_made, self.running, self.results, self.tries = [], [], None, False, {}, {}, {}
        super().__init__(*args)

    def first(self, page):
        if self.timed and not self.timer and len(self.queue) < EARLY:
            self.timer = page
            return f"/test/?page={page}{DICE}&alone"
        if self.tests is None or self.queue:
            return f"/test/?page={page}{DICE}"

    def room(self): return super().room() or (self.way_made and not self.timer and len(self.pages) < self.most)

    def heard(self, page, said):
        if "tests" in said:
            if self.tests is None:
                self.tests, self.gl = said["tests"], said["gl"]
                order = lambda t: next((i for i, words in enumerate(LONGEST) if words in t["name"]), len(LONGEST))
                self.queue = sorted((i for i, t in enumerate(self.tests) if not t["alone"]), key=lambda i: order(self.tests[i]))
                self.timed = [i for i, t in enumerate(self.tests) if t["alone"]]
                for broken in said["unread"]:
                    self.results[broken["name"]] = broken
            elif self.tests != said["tests"]:
                raise RuntimeError("two browsers read different lists of tests")
        if "result" in said:
            self.results[self.running.pop(page)] = {**said["result"], "page": page, "ended": time.time() - self.began}
        if "quiet" in said:
            self.change.wait_for(lambda: (len(self.pages) == 1 and not self.leaving) or self.fault)
            return {"quiet": True}
        if self.timed and not self.timer and not self.way_made and len(self.queue) < EARLY and len(self.pages) > 1:
            self.way_made = True  # this one's place is taken by the browser for the tests that measure time
            return None
        mine = self.timed if page == self.timer else self.queue
        if not mine:
            return None
        self.running[page] = mine.pop(0)
        return {"run": self.running[page]}

    def lost(self, page):
        test = self.running.pop(page, None)
        if test is None:
            self.tries[None] = self.tries.get(None, 0) + 1
            if self.tries[None] > 3:
                raise RuntimeError(f"no browser answered within {SILENT} s. Open /test/ in one to see why.")
        elif self.tries.setdefault(test, 0):
            self.results[test] = {"name": self.tests[test]["name"], "passed": False, "seconds": SILENT, "note": f"no answer in {SILENT} s, twice"}
        else:
            self.tries[test] = 1
            (self.timed if self.tests[test]["alone"] else self.queue).insert(0, test)
        if page == self.timer:
            self.timer = None

    def done(self): return self.tests is not None and not self.queue and not self.timed and not self.running

    def report(self):
        """The results in the order of the files, and whatever is missing as a failure."""
        results = [self.results.get(i, {"name": t["name"], "passed": False, "note": "it was never run"}) for i, t in enumerate(self.tests)] + [r for k, r in self.results.items() if isinstance(k, str)]
        fail = lambda name, note: results.append({"name": name, "passed": False, "note": note})
        # What the files say there should be, counted without running them.
        text = (ROOT / "test" / "tests.js").read_text()
        files = dict(re.findall(r"^import \{ (\w+) \} from '\./([\w-]+)\.js';$", text, re.M))
        listed = dict.fromkeys(re.findall(r"^  (\w+): \(\) => \w+\(", text, re.M))
        for path in (ROOT / "test").glob("*.js"):
            if "await test(" in path.read_text() and path.stem not in [*files.values(), "tests"]:
                fail(f"test/{path.name} is run", "test/tests.js does not import it")
        for group, source in [("own", "tests"), *files.items()]:
            wanted, got = len(re.findall(r"^\s*(?:for \(.*\) )?await test\(", (ROOT / "test" / f"{source}.js").read_text(), re.M)), len([t for t in self.tests if t["group"] == group])
            if group not in listed and group != "own" or not wanted or got < wanted:
                fail(f"Every test in test/{source}.js is run", f"there are {wanted} in the file and {got} were run")
        names = [t["name"] for t in self.tests]
        for name in {n for n in names if names.count(n) > 1}:
            fail(name, "two tests have this name")
        return results


class Breakages(Crew):
    """Each breakage in place, one after another, and the tests that ought to notice it."""

    def __init__(self, sabotage, *args):
        self.list, self.queue, self.at, self.found, self.tries, self.said = sabotage, list(range(len(sabotage))), {}, {}, {}, 0
        super().__init__(*args)
        self.swaps = {f"b{i}": s[1:4] for i, s in enumerate(sabotage)}

    def first(self, page):
        if not self.queue:
            return None
        self.at[page] = i = self.queue.pop(0)
        return f"/b{i}/test/?page={page}&only={quote(self.list[i][4])}"

    def heard(self, page, said):
        self.settle(self.at.pop(page), said["results"])
        path = self.first(page)
        return path and {"go": path}

    def settle(self, i, results):
        # A browser that gave no results is not a breakage that was noticed, and not one that was missed: it is asked once more.
        if not results and not self.tries.get(i):
            self.tries[i] = 1
            self.queue.append(i)
            return
        self.found[i] = [r["name"] for r in results if not r["passed"]]
        while self.said in self.found:
            what, caught = self.list[self.said][0], self.found[self.said]
            print(f"{'caught' if caught else 'MISSED'}  {what}" + (f" -> {'; '.join(caught)}" if caught else ""), flush=True)
            self.said += 1

    def lost(self, page): self.settle(self.at.pop(page), [])
    def done(self): return not self.queue and not self.at


def work(crew):
    try:
        crew.work()
    except RuntimeError as e:
        raise SystemExit(f"FAIL  {e}")


def main():
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(1))
    if signal.getsignal(signal.SIGHUP) != signal.SIG_IGN:  # under nohup it is meant to go on alone; otherwise it ends with whoever started it
        signal.signal(signal.SIGHUP, lambda *_: sys.exit(1))
        Crew.parent = os.getppid()
    pages = int(sys.argv[sys.argv.index("--pages") + 1]) if "--pages" in sys.argv else None
    began, browsers = time.time(), open_browsers()
    atexit.register(browsers.close)
    suite = Suite(browsers, pages)
    work(suite)
    results = suite.report()
    failed = [r for r in results if not r["passed"]]
    for r in results:
        print(f"{'pass' if r['passed'] else 'FAIL'}  {r['name']}" + (f"\n      {r['note']}" if r["note"] else ""))
    print(f"\n{len(results) - len(failed)} of {len(results)} passed on {suite.gl}, in {time.time() - began:.0f} s with {suite.most} browser{'s' * (suite.most > 1)}")
    if "--times" in sys.argv:
        for r in sorted((r for r in results if "ended" in r), key=lambda r: (int(r["page"]), r["ended"])):
            print(f"browser {r['page']}  from {r['ended'] - r['seconds']:5.1f}  {r['seconds']:5.1f} s  {r['name'][:90]}")
    missed = 0
    if "--prove" in sys.argv and not failed:
        print("\nBreaking things on purpose:")
        for what, file, text, other, expect in SABOTAGE:
            if text not in (ROOT / file).read_text():
                raise SystemExit(f"FAIL  cannot '{what}': the text to change is no longer in {file}")
            if not any(expect in r["name"] for r in results):
                raise SystemExit(f"FAIL  '{what}' expects a test called '{expect}', and there is none")
        proof = Breakages(SABOTAGE, browsers, pages)
        work(proof)
        missed = len(SABOTAGE) - sum(map(bool, proof.found.values()))
        print(f"\n{len(SABOTAGE) - missed} of {len(SABOTAGE)} breakages caught")
    sys.exit(bool(failed or missed))


if __name__ == "__main__":
    main()
