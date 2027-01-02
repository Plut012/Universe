# Showcase: three cockpits

Three directions for one project, built to be compared. The user will play each and give feedback, so each must be a strong, distinct answer, not one design in three colours. Later they may choose one or mix them.

**The bar:** a seat in a small ship you want to stay in. A hand on a control that feels heavy and real. Something true learned by using it.

## Shared by all three
- **You are seated in a 3D cabin,** looking over a console and out through a window. Moving the pointer shifts your head slightly, so depth is felt. The console has thickness, and parts sit at different depths.
- **Look:** flat colour, dark ink outlines, hard-edged shadows, one warm key light with cool shadows. Lamps light what is near them. No photoreal textures, neon glow, soft app cards or clean blue-and-white sci-fi.
- **Mid-century:** 1950s and 60s equipment. No LCDs, no pixels.
- **Few controls, each one works.** Nothing decorative that looks usable. Knobs have weight and overshoot a little, switches snap, needles swing and settle, lamps warm up and fade.
- **No overlays.** Everything the user learns is on an object in the cabin: a dial, card, counter, lamp or paper tape. Text on objects must be readable at 1280×720.
- **Sound** is made in the browser and starts off, with a physical switch in each cabin. It carries information: static clears as you tune, clicks on detents.
- **The sky is real.** Star directions, distances and brightness come from `data/`. When the ship moves, recompute brightness from the new distance so constellations truly come apart. Draw the Sun when away from it. Milky Way art may be drawn, but must follow the real galactic plane.
- **First sight matters.** Each opens on a composed, beautiful view that already shows Orion, with something already alive.

## 1. Long Wave: the lounge
A 1960s hi-fi that happens to fly. Walnut, cream enamel, brass, amber dial glow; a wide rounded window on deep blue night. Cosy inside, vast outside.
- **Instrument:** a long lit radio dial with star names where old radios printed cities. Light-years along the top; the year that light left along the bottom. Three band keys: near (4–28 ly), middle (30–150), far (200–2,000), each a log scale. One large flywheel tuning knob, a magic-eye tuning tube that closes on a lock, and a drive lever.
- **Play:** turn through static. Close to a station the tone rises, the eye closes, and the sky swings to that star. Pull the lever and travel there through the real star field, stopping just short. Push it back to come home.
- **Learn:** distance is time. A typed card gives the star's distance, the year its light left, one true sentence, and after arrival how bright the Sun looks from there.
- **Opens** on the far band, tuned to Rigel, with Orion in the window.
- **Notice:** does turning the knob feel good with nothing else happening?

## 2. Star Sight: the flight deck
A working ship. Worn grey-green enamel, stencilled labels, bolts, heavy switches, amber lamps. The closest to Highfleet and Elite.
- **Instrument:** a big round periscope with a reticle, aimed by two cranks with mechanical number counters: right ascension and declination. A guarded MARK button, a proximity needle, and a paper tape printer.
- **Play:** aim at a listed star, press MARK, then do a second. The tape prints the angle between your two sightings, the true angle, and the error. Clear and try to beat it.
- **Learn:** two known stars tell a ship which way it points. Apollo crews did this with a numbered star list. Use these with their Apollo codes (octal): 11 Aldebaran, 12 Rigel, 13 Capella, 15 Sirius, 16 Procyon. A paper finder card shows how Orion's belt points to Sirius one way and Aldebaran the other.
- **Honesty:** this finds the ship's orientation, not its position. Say it that way.
- **Opens** on Orion in the scope, near but not on Rigel.
- **Notice:** does lining up a star by hand feel like skill?

## 3. Prism: the atomic observatory
Optimistic atomic age. Turquoise, coral, cream, mustard; sunburst rays and a round window ringed by roundels. The most Mucha and the most whimsical, with some of the grave dark outside.
- **Instrument:** a knob sweeps through a star's light from 380 to 750 nm. A long spectrum strip shows its colours and dark lines, and a pen draws brightness on moving graph paper. The roundels are element lamps. Piano keys choose the star, and a temperature gauge swings to match.
- **Stars and temperatures (K, rounded):** Rigel 12,100; Sirius 9,900; Sun 5,772; Arcturus 4,300; Betelgeuse 3,600.
- **Lines (nm):** hydrogen 656.3, 486.1, 434.0, 410.2; helium 587.6, 447.1; sodium 589.0; magnesium 517.3; iron 527.0, 438.3; calcium 393.4, 396.8, 422.7; titanium oxide, broad bands near 616, 665 and 705.
- **Pattern to respect:** hydrogen is strongest in Sirius; helium shows only in Rigel; calcium, iron, sodium and magnesium matter from the Sun downwards; titanium oxide only in Betelgeuse. Smooth brightness follows the Planck curve for the temperature.
- **Honesty:** line positions are real; depths are simplified. Say so on a small plate in the cabin.
- **Learn:** dark lines are how we know what a star is made of without going there.
- **Opens** on Betelgeuse, with the needle just off a line.
- **Notice:** does a lamp lighting as you cross a line feel like a discovery?

## Space: the outside, with no cabin in the way (`#space`)
Everything seen through the windows, from `src/space/`, drawn from a true `flight.view` held by a real `Flight`.
- **Do:** pick any of the ten stars with published facts; scrub the distance from far off down to skimming; drag to look about; set off a flare; jump to another star or home; "Fly a dive" plays a good pilot's real dive, nose where the pilot's truly was.
- **Notice:** could you ever mistake Barnard's Star for Sirius? Does arriving at Sirius make you say something out loud? Is the jump home known at a glance?
- **Tune:** glare, heat shimmer, sparks of gas, star streaks and tunnel speed, in the drawer.
- **Honesty:** star places, sizes, colours and companions are true; the face of each star, the corona and the tunnel are painted. `src/space/star-look.js` says which is which.

## The ship outside (`#ship`)
The cabin of `#cabin`, in the same five states, with the outside of `#space` behind the glass and lighting the cabin. **Notice:** does the star light the cabin from where it truly is, and can you see enough of it from the seat? Deep in the dive at Sirius the cabin should be blue and hard-shadowed, with only the lamps still amber.

## The hand (`#hand`)
The real game in its harbour, with five stars to bring into the ring, one after another, and a button for each of the three habits of the mouse.
- **Do:** press "Hold the mouse", bring the five into the ring, press Esc, pick another habit and do it again. The strip keeps your best time for each. Tab frees the mouse in the middle of it, as in the game.
- **Notice:** which habit do you stop thinking about? Does she still feel heavy? With Tab, can you tell at a glance whose the mouse is?
- **Tune:** the four lines that begin "Following the mark".

## Her weight (`#weight`)
The real game, clear of Saturn, with a switch for each of the four things that make her feel heavy: the cabin feels the turn, a turn builds, the seat tells the truth, coming round is work. Off, each is as it was before there was any of it.
- **Do:** press Sound, then "The turn": the same quarter turn under power every time, flown by the ship. "The run" is from rest to all she has, then shut, then the brakes. Take one of the four away and press it again. Or hold the mouse and fly it yourself.
- **Notice:** with your eyes half shut, do you know that something heavy started, carried, and had to be stopped? Is she heavy, or only slow? On the run, does the seat letting go read as arriving, or as the engine failing? Are any of the thumps too many?
- **Tune:** "Weight in a turn", "How big a change of turning fires the jets", "A turn heard and felt", "Pressed in the seat", "How much her side jets are felt and heard".
- **Honesty:** what pushes her is what the flight says pushes her. How loud it is, and how far a head moves, are invented.

## Flying (`#fly`)
The real game, coming out of a jump at Sirius, Barnard's Star, Alpha Centauri, UV Ceti or the Sun, with room in the tank. Nothing in it is saved. Press "Hold the mouse" to fly with it; Esc lets go. T raises the tablet. **Notice:** do the stars feel big, and different from one another? Sirius is ten seconds of falling and Barnard's Star forty: is either wrong? Bring the hologram's path into its gold band: does she swing round the star like something heavy? Does the hologram feel like her working something out? Then lower: do you know when you are too low? Go in too deep once, on purpose.

## The pass (`#pass`)
The real game, beside whichever of the nine worlds you pick, just let go of the crossing drive. "Again" puts you back. Earth is there too, to practise making port. **Notice:** do you want to go round again, and would you know each world without its name?

## The star's power (`#power`)
The real game held at whatever depth you drag it to, at Sirius, Barnard's Star, UV Ceti, Alpha Centauri or the Sun, or beside Venus, Jupiter, Saturn or Mars. She is put there, going round; the ship, the cabin, the outside and the sound make of it what they would in a dive.
- **Do:** press Sound, then drag the slider from Far to Deep and back. The left half is the approach, from where a jump lets go down to the top of the gas; the rest is the gas, and the right end is just past the depth that kills. "Let it hurt her" stops mending her, so the lamp bursts, she smokes, a cable arcs, the glass cracks and at the bottom she is destroyed and wakes at Earth. Mend puts her right.
- **Notice:** with a hand over the dash, could you say how deep she is? Is the quiet far out a relief after the bottom? Can you hear the fuel coming in? Does Barnard's Star sound heavier than Sirius, and Jupiter's air like air and not like a star? Is Mars silent? Is anything shrill, or a wall of noise?
- **Tune:** "Cabin shake", and under the ship's numbers the four harms at which things break.
- **Honesty:** the fire, the streams of gas and every sound are invented. Only where she is and what the ship says of herself are true.

## The hologram (`#hologram`)
The real game with the hologram where the tablet's chart is: one model of everything round her, from the worlds beside her to the galaxy, lit by what has been flown. A first version, to be played with and changed. The game itself still has the chart.
- **Do:** T or the brass lens lights it. Point at a star, press to set her course. Drag it round; let go and it swings back. Wheel to lean back as far as the galaxy and in as far as the planets. Its rim is a ring: twist it to do the same, stretch it to pull the whole thing larger until it stands all round the seat, push it in to put it out. Keys with the hand on it: left and right from star to star, up and down, `[` and `]` for size, Shift with an arrow to turn, Enter to set, Home. On the strip: drag from the first day to fifty trips (a scripted pilot flies them by the real rules, off to one side, in about a minute), choose which star she is at, and how far she jumps. Hold the mouse and fly with it up: it keeps to the sky as she turns.
- **Notice:** would you raise it for no reason? After fifty trips, does it feel like yours? Which way is home, what can you reach, where are you: at a glance? Leaning back, do you keep hold of where you are? Turned in the hand, can you see how deep it is? Pulled all round the seat at the far scales, the names stand on the real stars in the window: is that worth having?
- **Tune:** the lines that begin "Hologram". Two looks, Lantern and Scope, on the strip.
- **Honesty:** every place and length is from the data, at every scale. Dotted means estimated: an arm of the galaxy past its last measured place, the bar, the orbit of a world round another star (its size is known, how it lies is not, so its ring faces whoever looks). Stars with no measured distance are left out. The light, the glass and the hum are invented.

## The page
- One quiet strip switches between the three, gives the one line to notice, and offers restart. It stays out of the way, can be hidden, and is plainly not part of the ship.
- Each exhibit has its own link (`#long-wave`, `#star-sight`, `#prism`) and is one entry in a list.
- **Tune:** a small drawer, closed by default, for the feel numbers that matter: knob weight, detent strength, needle damping, head movement, travel time. "Copy" gives JSON that can be pasted into the project's one tuning file.
- Works with mouse, touch and keyboard. Phone landscape should be usable.
- With reduced motion on, nothing drifts by itself and travel cuts to arrival.

## The cabin (task 03)
- `#cabin` **The cabin.** The one ship of this iteration: look left, forward and right in one room. Since task 08 forward is three quarters window over a slim dash with no words that teach. Five states, each a real flight by a scripted pilot, taped and looped: at rest (live, and flyable with W A S D), charging, deep in a dive at Sirius, power sag at Barnard's Star, destroyed there. Q and E turn the head. **Notice:** is it mostly window? Glancing down, can you tell fuel, heat and hull without reading a word?
- `#chart` **The tablet** (task 08; it replaced the round glass chart). Raised, with the hints a newcomer gets; press a lit star and it falls away, and the brass lens or "Raise or lower" brings it back. A slider takes the ship's range from 5 to 16 light-years, through the real ship and flight. **Notice:** is it faint enough to forget and plain enough to read? Is it plain which stars you can reach, at 5 light-years and at 16?
- Both bring their own second strip of buttons and take it away on leaving. Outside the windows is a stand-in (the catalogue sky and a plain disc) until task 02's space is joined on.
