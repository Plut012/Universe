# space-console (working name)

A small ship with an analog console for exploring real space.

    ./run.sh            serve on localhost and open the showcase in your browser
    ./test.sh           prove the claims that can be proven, in headless Chrome
    ./test.sh --prove   also break the code on purpose, to check the tests notice (about 15 minutes)

- `docs/vision.md`: what this is (draft)
- `docs/showcase.md`: the three cockpit directions

## Where things are
- `src/` is the project. `showcase/` is only a front door to it, and `showcase/exhibits.js` lists what it shows.
- `src/cockpits/`: one module per cockpit, each with its facts beside it (`stations.js`, `sighting.js`, `spectra.js`).
- `src/stage.js`: the seat. One renderer, one loop, the pilot's head. `stage.enter(cockpit)` swaps what is in front of it.
- `src/sky/`: the arithmetic of the sky, the catalogue, and how it is painted.
- `src/ship/`: the ship as a simulation: heat, power, fuel and hull, with its parts as data. No graphics.
- `src/world/`: stars as places. Their facts with sources, the systems, space near a star, and flight between them. No graphics either.
- `src/controls/`: knob, lever, switch, key, needle, lamp and counter, with their physics. `hands.js` joins them to mouse, touch and keyboard.
- `src/look/`: flat paint, ink outlines, shapes and lettering.
- `src/tuning.json`: every feel number. The showcase's Tune drawer copies out a whole replacement for it.

There is no build step. Any static file server will do.

## Data and code from others
- Stars: HYG 4.4 by David Nash, CC BY-SA 4.0, https://codeberg.org/astronexus/hyg. `data/` is a packed subset made by `tools/bake_sky.py`, under the same licence.
- three.js 0.188.0, MIT, in `vendor/three/`.
- Fonts from Google Fonts, SIL Open Font License, in `vendor/fonts/` with their licences: Jost, Grand Hotel, Courier Prime, Barlow Condensed, Saira Stencil One, Federo.
