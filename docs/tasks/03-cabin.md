# 03 The cabin

**Goal.** A ship you want to own. You sit in it, look left, forward and right, and every part answers to the simulation.

**Read:** `docs/vision.md`, `conventions.md`, `src/cockpits/star-sight.js` (the seat they loved), `src/cockpits/long-wave.js` (the panel they liked), and `highfleet_ui.jpg`, `elite_dangerous_ui.jpg` and `cockpit_ui_retro.jpg` in `~/rig/docs/art_inspiration/`.

**Build** `src/cabin/cabin.js`: `makeCabin(stage, { ship, flight, sky })`, returning what `Stage` expects of a cockpit. One continuous room, not three screens.

## Three views, one job each
- **Forward: flying.** Large main window. Round glass chart, a clip for a paper card (blank for now), a needle pointing to the target, throttle, drive lever, and only the gauges that keep you alive: heat, fuel, power.
- **Left: the ship.** "How is she holding up?" Skin and core heat side by side so the lag can be seen, power bus and what draws on it, fuel, hull. Cooling and stabiliser switches. Slots for drive coil, fins, gyro and camera filters under covers shaped like the missing part. A window onto the wing and its cooling fins, which glow, with the star beyond.
- **Right: the trip and your life aboard.** A place for the camera, an empty plate rack, a logbook that lists the real systems visited, an empty wall waiting for photographs, and a few personal things. Honest emptiness that wants filling.
- **Forward says something is wrong; the sides say why.** Never required to look away to survive.

`cabin.gaze('left' | 'forward' | 'right')` (was `cabin.look`; the stage uses that name for the paint); quick, weighty, and returns easily. While looking aside, a sliver of the forward window stays in the corner of the eye if it can.

## Alive
- Trouble is felt before it is read: needles tremble with `shake`, lamps dim with `bus`, the hull creaks, then the warning lamp comes on.
- The star outside lights the cabin: colour, direction and hard shadows moving as the ship turns. Warm at rest, and changed utterly in a dive.
- Loose things swing and rattle. The ship is scorched where it was scorched.
- Text readable at 1280×720 from the seat. Every usable part looks usable; nothing else does.

**Chart.** You at the centre, true distance outward with light-year rings, direction by right ascension. Lamps: amber for there and back, red for "you must skim to get home", unlit for out of reach. A brass ring at `rangeLy` that can move. Clicking a lit star calls `flight.choose`. Names readable without crowding at 6 stars and at 46.

**Exhibits** `#cabin`: play recorded states (at rest, charging, deep in a dive, power sag, tripped) and look around in each. `#chart`: slide the range from 5 to 16 ly.

**Out:** what is outside the windows (use the existing sky and a plain disc), flight rules, sound, working camera and parts.

**Uses (pinned):** `ship.controls`, `ship.readings`, `ship.warnings`, `ship.on`, `flight.view`, `flight.reach`, `flight.choose`, `flight.offTarget`, `flight.pullLever`, `flight.goHome`, exactly as in `01-living-ship.md` and the code. Since 07 also `ship.on('hurt')`, `ship.on('destroyed')`, `flight.skim` and `flight.view.felt`; `cabin.log` loses a trip she did not come back from. The star's light arrives as `{ direction, colour, strength }`; feed it from `flight.view` until task 04 passes `space.light`.
