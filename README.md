# space-console (working name)

A small ship with an analog console for exploring real space.

    ./run.sh              serve on localhost and open the game in your browser
    ./run.sh --showcase   the same, opening the showcase
    ./test.sh             prove the claims that can be proven, in headless Chrome (about a minute)
    ./test.sh --prove     also break the code on purpose, to check the tests notice

## Flying
The card on the canopy says what to do next. Everything in the cabin can be pressed or dragged.
- **Steer:** drag on the glass, or the arrow keys. Put the ring where you want to go: on a star, on its edge, or on the dark. Let go near your target and she settles on it, even from a little past it; turn her away and she stays away.
- **Throttle:** press or drag anywhere along its slot, turn the wheel over the glass, or W and S. 0 shuts it.
- **Near a star:** its edge in the ring holds her height. A little under it is lower, with more fuel and more heat; over it climbs.
- **Keys:** W S throttle, 0 throttle shut, T next star, C charge, space the lever, H home, Q E look aside (hold for a glance), Z X cooling and stabiliser, M sound, P pause.
- **Menu**, top right: the keys, sound, pull back to climb, start over, and the feel numbers. The game is paused while it is open. The game keeps itself in the browser.

- `docs/vision.md`: what this is
- `docs/showcase.md`: the three cockpit directions

## Where things are
- `index.html` and `src/game.js` are the game: one ship, one flight, the outside and the cabin, joined up. `src/pilot.js` is your hands, `src/guide.js` the card, `src/ship-sound.js` what she sounds like, `src/keep.js` the saved game, `src/pause.js` stopping and going on.
- `src/` is the project. `showcase/` is only a front door to it, and `showcase/exhibits.js` lists what it shows.
- `src/cockpits/`: one module per cockpit, each with its facts beside it (`stations.js`, `sighting.js`, `spectra.js`).
- `src/stage.js`: the seat. One renderer, one loop, the pilot's head. `stage.enter(cockpit)` swaps what is in front of it.
- `src/sky/`: the arithmetic of the sky, the catalogue, and how it is painted.
- `src/ship/`: the ship as a simulation: heat, power, fuel and hull, with its parts as data. No graphics.
- `src/world/`: stars as places. Their facts with sources, the systems, space near a star, and flight between them. No graphics either.
- `src/controls/`: knob, lever, switch, key, needle, lamp and counter, with their physics. `hands.js` joins them to mouse, touch and keyboard.
- `src/look/`: flat paint, ink outlines, shapes and lettering.
- `src/cabin/`: the room you sit in. `seat.js` says how the seat lies to the nose, `sight.js` draws the ring on the glass.
- `src/space/`: everything outside the windows.
- `src/tuning.json`: every feel number. The Tune drawer copies out a whole replacement for it.

There is no build step. Any static file server will do.

## Data and code from others
- Stars: HYG 4.4 by David Nash, CC BY-SA 4.0, https://codeberg.org/astronexus/hyg. `data/` is a packed subset made by `tools/bake_sky.py`, under the same licence.
- three.js 0.188.0, MIT, in `vendor/three/`.
- Fonts from Google Fonts, SIL Open Font License, in `vendor/fonts/` with their licences: Jost, Grand Hotel, Courier Prime, Barlow Condensed, Saira Stencil One, Federo.
