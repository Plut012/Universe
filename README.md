# space-console (working name)

A small ship with an analog console for exploring real space.

    ./run.sh              serve on localhost and open the game in your browser
    ./run.sh --showcase   the same, opening the showcase
    ./test.sh             prove the claims that can be proven, in headless Chrome (about a minute)
    ./test.sh --prove     also break the code on purpose, to check the tests notice

## Flying
One click steps aboard: full screen, the mouse held, sound on. Esc lets go and pauses. Nothing in the cockpit explains itself: the tablet does, a faint sheet of light over the left end of the dash. It shows one small hint by itself while a thing is new to you, and stops once you have done it.
- **Mouse:** a joystick that stays where you put it, so a turn holds with the hand still. Pull it back and the nose comes up; sideways turns her. The bead in the ring is the stick: near the middle it centres itself, and the left button centres it from anywhere. The wheel is the throttle, and holding the right button looks round while she flies on. The menu has another habit for it: it springs back, and she stops turning when the mouse stops.
- **Keys:** A D tilt, Q E look left and right (hold for a glance), F the crossing drive, W S throttle, 0 shuts it, S held after that brakes. Arrow keys are the stick without a mouse. T the tablet, C charge, space the lever, H home, Z X cooling and stabiliser, M sound, P pause.
- **The tablet:** T raises it. Move the mouse to a lit star and click, or use the arrow keys and Enter, and it falls away. Amber: there and back. Red: you must refuel there. The ring is how far she jumps. While it is raised the mouse is on the chart, not the stick, and she flies on.
- **The dash:** seven instruments, with caution lights over them that are dark unless something is up. In the middle SPEED (thick: how fast; thin: what you asked; crossing, it counts seconds to go), the ball (pale is sky, brown is what is below) and HEIGHT (thin: where you will be in three seconds; amber mark: gas; red mark: death). Outside them HEAT (thick inside her, thin her skin), HULL, FUEL (brass mark: enough to get home) and POWER. Three lights by the lever come on as she has a course, points along it and is charged.
- **Touch:** drag on the glass to steer, down for nose up. Press or drag anything else: the brass lens on the dash is the tablet, the brass pointers on the posts turn your head. The throttle held hard down brakes.
- **She has momentum.** Shut the throttle and she coasts for ever. Open, her course comes round after her nose, late near planets and very late falling to a star; the small winged dot on the glass is where she is truly going.
- **Near a star:** keep the nose a little off its edge with the engine on, and she swings round it. Nearer the edge, or slower, is deeper: more fuel, more heat, and at last a depth that kills in about three seconds. Nothing will stop you. Destroyed, you wake at home, whole, without that trip.
- **To Saturn:** at home, put the nose on SATURN and press F (or the switch by the throttle). The throttle now sets a speed from a crawl to Saturn in half a minute. The hoop round its diamond is how long you have; ease the throttle to keep it open, and press F again as it shuts. Nothing stops you if you don't.
- **The pass:** the recorders run by themselves close over Saturn, a bead of light round the ring for each patch of ground, brighter for lower, slower and steadier. Rings are ice: thick ones destroy her, thin ones hurt. The gap between the rings and the clouds is clear.
- **Menu**, top right while paused: the keys, which way up the mouse and the arrows are, roll on the mouse as in Elite, start over, and the feel numbers. The game keeps itself in the browser.

- `docs/vision.md`: what this is
- `docs/worlds.md`: how real planets get in, and invented ones don't
- `docs/showcase.md`: the three cockpit directions, and the exhibits of the ship that came of them
- `docs/research/flight-controls.md`: how other games fly with a mouse, and why this one does as it does

## Where things are
- `index.html` and `src/game.js` are the game: one ship, one flight, the outside and the cabin, joined up. `src/pilot.js` is your hands, `src/aboard.js` how the game takes hold of the mouse and the screen, `src/guide.js` what the tablet's hint says and when it is worth saying, `src/ship-sound.js` what she sounds like, `src/keep.js` the saved game, `src/pause.js` stopping and going on.
- `src/` is the project. `showcase/` is only a front door to it, and `showcase/exhibits.js` lists what it shows.
- `src/cockpits/`: one module per cockpit, each with its facts beside it (`stations.js`, `sighting.js`, `spectra.js`).
- `src/stage.js`: the seat. One renderer, one loop, the pilot's head. `stage.enter(cockpit)` swaps what is in front of it.
- `src/sky/`: the arithmetic of the sky, the catalogue, and how it is painted.
- `src/ship/`: the ship as a simulation: heat, power, fuel and hull, with its parts as data. No graphics.
- `src/world/`: stars as places. Their facts with sources, the systems, space near a star, and flight between them. No graphics either.
- `src/controls/`: knob, lever, switch, key, needle, lamp and counter, with their physics. `hands.js` joins them to mouse, touch and keyboard.
- `src/look/`: flat paint, ink outlines, shapes and lettering.
- `src/cabin/`: the room you sit in. `shell.js` is the canopy and where the dash's lip is, `forward.js` the dash, `tablet.js` the tablet and its chart, `seat.js` how the seat lies to the nose, `sight.js` the ring on the glass.
- `src/space/`: everything outside the windows.
- `src/tuning.json`: every feel number. The Tune drawer copies out a whole replacement for it.

There is no build step. Any static file server will do.

## Data and code from others
- Stars: HYG 4.4 by David Nash, CC BY-SA 4.0, https://codeberg.org/astronexus/hyg. `data/` is a packed subset made by `tools/bake_sky.py`, under the same licence.
- Planets and moons: Open Exoplanet Catalogue, MIT, in `data/sources/oec/` with its licence. `data/worlds.json` is made from it by `tools/worlds.py`.
- three.js 0.188.0, MIT, in `vendor/three/`.
- Saturn's shape, rings and moons' brightness: NASA's planetary fact sheets, cited in `src/world/world-facts.js`.
- Fonts from Google Fonts, SIL Open Font License, in `vendor/fonts/` with their licences: Jost, Grand Hotel, Courier Prime, Barlow Condensed, Saira Stencil One, Federo.
