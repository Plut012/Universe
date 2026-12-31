# 03 The cabin

**Goal.** A ship you want to own. You sit in it, look left, forward and right, and every part answers to the simulation.

**Read:** `docs/vision.md`, `conventions.md`, `src/cockpits/star-sight.js` (the seat they loved), `src/cockpits/long-wave.js` (the panel they liked), and `highfleet_ui.jpg`, `elite_dangerous_ui.jpg` and `cockpit_ui_retro.jpg` in `~/rig/docs/art_inspiration/`.

**Build** `src/cabin/cabin.js`: `makeCabin(stage, { ship, flight, sky })`, returning what `Stage` expects of a cockpit. One continuous room, not three screens.

## Three views, one job each
- **Forward: flying.** (Changed in 08.) Three quarters window over a low, slim dash: the fuel glass, heat, hull, each with one lamp; throttle; the drive lever with its switch and three lamps. No chart, card, signs or plaques. The power gauge is in the left bay only; forward, a sagging bus is the lamps dimming.
- **Left: the ship.** "How is she holding up?" Skin and core heat side by side so the lag can be seen, power bus and what draws on it, fuel, hull. Cooling and stabiliser switches. Slots for drive coil, fins, gyro and camera filters under covers shaped like the missing part. A window onto the wing and its cooling fins, which glow, with the star beyond.
- **Right: the trip and your life aboard.** A place for the camera, an empty plate rack, a logbook that lists the real systems visited, an empty wall waiting for photographs, and a few personal things. Honest emptiness that wants filling.
- **Forward says something is wrong; the sides say why.** Never required to look away to survive.

`cabin.gaze('left' | 'forward' | 'right')` (was `cabin.look`; the stage uses that name for the paint); quick, weighty, and returns easily. Since 08: `cabin.home()` is the one long jump home, or why not; `cabin.tablet` is the tablet (`up`, `raise(on)`, `toggle()`, `move(dx, dy)`, `step(way)`, `set()`, `offered`, `hint`, `marks`, `place(id)`, `read()`); `cabin.parts` has `tablet`, `lever`, `throttle`, `charge`, `cooling`, `stabiliser`, `signLeft`, `signRight`, `log`, `sound`, `stick`, and no longer `chart`, `homeKey` or `card`. While looking aside, a sliver of the forward window stays in the corner of the eye if it can.

## Alive
- Trouble is felt before it is read: needles tremble with `shake`, lamps dim with `bus`, the hull creaks, then the warning lamp comes on.
- The star outside lights the cabin: colour, direction and hard shadows moving as the ship turns. Warm at rest, and changed utterly in a dive.
- Loose things swing and rattle. The ship is scorched where it was scorched.
- Text readable at 1280×720 from the seat. Every usable part looks usable; nothing else does.

**Chart.** (Since 08 it is on the tablet, `src/cabin/tablet.js`; where things sit is still `chart-plan.js`. Its rim is `cabin.chartLy` or a light-year past her longest jump, whichever is more.) You at the centre, true distance outward with light-year rings, direction by right ascension. Lamps: amber for there and back, red for "you must skim to get home", unlit for out of reach. A ring at `rangeLy` that can move. Pressing a lit star calls `flight.choose`, and the tablet falls away. Names readable without crowding at 6 stars and at 46.

**Hints** (08): `guide.step(dt)` returns `{ id, title, text, light, urgent, warns, offer }`. `offer` is true while the hint is news: never done before, or stuck on it, or one of `lost`, `tow`, `back`. `guide.raised` is set by the tablet, and a raised tablet is told more. `guide.save()` keeps `done`.

**Exhibits** `#cabin`: play recorded states (at rest, charging, deep in a dive, power sag, tripped) and look around in each. `#chart`: slide the range from 5 to 16 ly.

**Out:** what is outside the windows (use the existing sky and a plain disc), flight rules, sound, working camera and parts.

**Uses (pinned):** `ship.controls`, `ship.readings`, `ship.warnings`, `ship.on`, `flight.view`, `flight.reach`, `flight.choose`, `flight.offTarget`, `flight.pullLever`, `flight.goHome`, exactly as in `01-living-ship.md` and the code. Since 07 also `ship.on('hurt')`, `ship.on('destroyed')`, `flight.skim` and `flight.view.felt`; `cabin.log` loses a trip she did not come back from. Since 09 `ship.readings.scoop`, `worn` and `soot`, `ship.on('broke')`, `ship.on('scoop')` and `light.fire`; `cabin.harm` (`src/cabin/harm.js`) draws every mark from those readings, and `cabin.state().harm` says what is showing. Since 17 `flight.twist`, `flight.jets`, `flight.on('jets')` and `ship.on('engine')`; `cabin.weight` (`src/cabin/weight.js`) is the seat, the lean and the jets that can be seen. The star's light arrives as `{ direction, colour, strength }`; feed it from `flight.view` until task 04 passes `space.light`.
