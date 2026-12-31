# space-console (working name)

A small ship with an analog console for exploring real space.

    ./run.sh              serve on localhost and open the game in your browser
    ./run.sh --showcase   the same, opening the showcase
    ./test.sh             prove the claims that can be proven, in headless Chrome, three pages at a time (about two minutes)
    ./test.sh --prove     also break the code on purpose, to check the tests notice

## Flying
One click steps aboard: full screen, the mouse held, sound on. Esc lets go and pauses. Nothing in the cockpit explains itself: the tablet does, a faint sheet of light over the left end of the dash. It shows one small hint by itself while a thing is new to you, and stops once you have done it.
- **Mouse:** it moves a small amber mark on the glass, which is where you want the nose. She comes round to it, heavy, and stops there. Pull back and it goes up. It can lead her only so far, so a long turn is a few strokes. The left button steadies her, the wheel is the throttle, and holding the right button looks round while she flies on. The menu has two other habits for it, both sticks: one stays where you put it, so a turn holds with the hand still, and one springs back.
- **Tab** takes your hand off the controls: she steadies and flies on, the sight dims, and a small brass pointer comes up. Its eye lights over anything that can be worked. Tab again, or a press on the open glass, and the mouse is flying her. Held, Tab frees it only while you hold it.
- **Keys:** A D tilt, Q E look left and right (hold for a glance), F the crossing drive, W S throttle, 0 shuts it, S held after that brakes. Arrow keys are a stick without a mouse. T the tablet, C charge, space the lever, H home, Z X cooling and stabiliser, V where the spare power goes, M sound, P pause. By keys alone, Shift with Tab goes from one control in view to the next; arrows, Enter and space work it, and Tab lets go of it.
- **The tablet:** T raises it and frees the mouse, with the same brass pointer. Click a lit star, or use the arrow keys and Enter, and it falls away and the mouse is flying her again. Amber: there and back. Red: you must refuel there. The ring is how far she jumps.
- **The dash:** seven instruments, with caution lights over them that are dark unless something is up. In the middle SPEED (thick: how fast; thin: what you asked; crossing, it counts seconds to go), the ball (pale is sky, brown is what is below) and HEIGHT (thin: where you will be in three seconds; amber mark: gas; red mark: death). Outside them HEAT (thick inside her, thin her skin), HULL, FUEL (brass mark: enough to get home) and POWER. Three lights by the lever come on as she has a course, points along it and is charged.
- **Left, Q: engineering.** One heavy switch says where the spare power goes, or V from anywhere. ENGINE is how she flies as a rule. COOL keeps her cooler for longer and FILM makes better recordings, and either leaves the engine little more than half its push. It takes a second to come over, so choose before you need it. The POWER dial in front carries the name of what is fed. Her parts are on the wall, the wing is outside, and the plan lights up where she is hurt.
- **Right, E: survey.** The widest window aboard, for a pass: roll her until the world is out of it. Under it a can for each world you have recorded and not yet brought home, as full of beads as the film is good; the film from your last pass, in true pictures; and the book, with what is safe ashore. Press the film or the book to lean in. The cans are what you lose if you lose her, and they leave the rack when you make port.
- **Touch:** drag on the glass to steer, down for nose up. Press or drag anything else: the brass lens on the dash is the tablet, the brass pointers on the posts turn your head. The throttle held hard down brakes.
- **She has momentum.** Shut the throttle and she coasts for ever. Open, her course comes round after her nose, late near planets and very late falling to a star; the small winged dot on the glass is where she is truly going.
- **Near a star:** keep the nose a little off its edge with the engine on, and she swings round it. Nearer the edge, or slower, is deeper: more fuel, more heat, and at last a depth that kills in about three seconds. Nothing will stop you. Destroyed, you wake at Earth, whole, without that trip.
- **How deep you are,** without a gauge: a rumble before there is any gas; the scoop clunks open and gold gas winds in under the nose, with a rush that rises as more comes; then a roar, fire standing on the bow and climbing the glass, the cabin heaving, fittings rattling, lamps flickering, and near the bottom a howl. Climbing out, everything goes quiet. In the deep air of Venus and the giants it is the same, in that world's colours and without the star's rumble; where there is no air there is no sound.
- **What breaks, always in this order:** the lamp overhead bursts; she smokes; a cable shakes loose and arcs; the glass cracks, farther with every bit of harm. Harm is what the hull has lost or how far the core has gone past amber, whichever is worse. Ice does it as surely as a star. The marks stay until she is in port at Earth, and go as she is mended there.
- **To a planet:** the glass names the one your nose is nearest. Put it in the ring and press F (or the switch by the throttle). The throttle now sets a speed, from a crawl beside that world to being there in half a minute. The hoop round its diamond is how long you have; ease the throttle to keep it open, and press F again as it shuts. Nothing stops you if you don't. If she will not start, the world below you is in the way.
- **The pass:** the recorders run by themselves close over a world, a bead of light round the ring for each patch of ground, brighter for lower, slower and steadier. Venus and the giants have deep air, with fuel in it; Mercury, Mars and Pluto have none to warn you of the ground. Saturn's rings are ice: thick ones destroy her, thin ones hurt, and the gap between the rings and the clouds is clear. The other giants' rings are threads and dust.
- **Port is Earth.** You begin there, and the jump home, a tow and waking after the worst all end there, in the geostationary ring 5.6 radii up, the one place where a ship truly stands still over Earth. To leave, point, open the throttle and go. From another planet, cross to it, go in, shut the throttle and brake: anywhere near, she is stopped and brought to the height of the ring by herself. There, and nowhere else, she fills and mends, and what you have recorded goes ashore. Until then it is lost if she is.
- **A world's pull.** High over one, slow and with the engine shut, her thrusters hold her where she is. They can only push so hard. Lower, the pull beats them: LOW lights, the winged dot goes to where she is falling, and it grows as she sinks.
- **Menu**, top right while paused: what the mouse is, the keys, which way up the mouse and the arrows are, roll on a stick as in Elite, start over, and the feel numbers. The game keeps itself in the browser.

- `docs/vision.md`: what this is
- `docs/stars.md`: which stars are near and how far, from what, and how sure
- `docs/worlds.md`: how real planets get in, and invented ones don't
- `docs/showcase.md`: the three cockpit directions, and the exhibits of the ship that came of them
- `docs/research/flight-controls.md`: how other games fly with a mouse, and why this one does as it does

## Where things are
- `index.html` and `src/game.js` are the game: one ship, one flight, the outside and the cabin, joined up. `src/pilot.js` is your hands, `src/aboard.js` how the game takes hold of the mouse and the screen, `src/guide.js` what the tablet's hint says and when it is worth saying, `src/ship-sound.js` what she sounds like (its head lists every layer and what drives it), `src/keep.js` the saved game, `src/pause.js` stopping and going on.
- `src/` is the project. `showcase/` is only a front door to it, and `showcase/exhibits.js` lists what it shows.
- `src/cockpits/`: one module per cockpit, each with its facts beside it (`stations.js`, `sighting.js`, `spectra.js`).
- `src/stage.js`: the seat. One renderer, one loop, the pilot's head. `stage.enter(cockpit)` swaps what is in front of it.
- `src/sky/`: the arithmetic of the sky, the catalogue, and how it is painted.
- `src/ship/`: the ship as a simulation: heat, power, fuel and hull, with its parts as data. No graphics.
- `src/world/`: stars and planets as places. Their facts with sources, the systems, space near a star or a world, flight between them, and the ledger of what she has recorded (`ledger.js`). No graphics either.
- `src/controls/`: knob, lever, switch, key, needle, lamp and counter, with their physics. `hands.js` joins them to mouse, touch and keyboard, and `pointer.js` is the ship's own pointer.
- `src/look/`: flat paint, ink outlines, shapes and lettering.
- `src/cabin/`: the room you sit in. `shell.js` is the canopy and where the dash's lip is, `forward.js` the dash, `tablet.js` the tablet and its chart, `seat.js` how the seat lies to the nose, `sight.js` the ring on the glass, `harm.js` everything a star breaks or marks, drawn from the ship's own readings.
- `src/holo/`: the hologram, so far only in the showcase (`showcase/#hologram`). `atlas.js` gathers what there is to show from the other modules, `galaxy.js` is the galaxy's measured shape, `plan.js` what shows at each scale and where names go, `draw.js` the light it is drawn with, `hologram.js` the thing itself and the hand on it. `src/world/journal.js` keeps where she has been.
- `src/space/`: everything outside the windows. `gas.js` is the fuel going into the scoop and the fire on her bow.
- `src/tuning.json`: every feel number. The Tune drawer copies out a whole replacement for it.

There is no build step. Any static file server will do.

## Data and code from others
- Stars: HYG 4.4 by David Nash, CC BY-SA 4.0, https://codeberg.org/astronexus/hyg. `data/sky.bin`, `sky-faint.bin`, `stars.json` and `dark.json` are a packed subset made by `tools/bake_sky.py`, changed as the next line says, under the same licence.
- Which stars are within 20 light-years, and how far: the Fifth Catalogue of Nearby Stars (CNS5), Golovin, Reffert, Just, Jordan, Vani and Jahreiß 2023, A&A 670, A19, CC BY 4.0, from the GAVO Data Center, https://dc.g-vo.org/tableinfo/cns5.main. Its near part is in `data/sources/cns5.csv`. Most of its distances are from the ESA mission Gaia, processed by the Gaia DPAC. Two distances are from papers, named in `tools/near_stars.py`.
- Checked against, and not kept: the 10 parsec sample, Reylé and others 2021, A&A 650, A201; and Gaia DR4 (ESA/Gaia/DPAC), both through the GAVO Data Center.
- Planets and moons: Open Exoplanet Catalogue, MIT, in `data/sources/oec/` with its licence. `data/worlds.json` is made from it by `tools/worlds.py`.
- The galaxy on the hologram (`src/holo/galaxy.js`): the spiral arms, the Sun's distance from the centre (8.15 kpc) and its height over the plane are the fitted numbers of Reid et al. 2019, ApJ 885, 131 (arXiv:1910.03357), Table 2; the bar's length and angle are from Wegg, Gerhard & Portail 2015, MNRAS 450, 4050 (arXiv:1504.01401). Only numbers were taken, typed into the file with their source; no picture or data file of anyone's is used. An arm is drawn plain only between its first and last measured maser, and dotted, fading, for 70 degrees beyond: that part is an estimate, and so is the bar.
- three.js 0.188.0, MIT, in `vendor/three/`.
- The planets' shapes, air, rings and moons' brightness: NASA's planetary fact sheets, and how they turn: the IAU's reports, both cited in `src/world/world-facts.js`.
- The faces in `data/faces/`, made by `tools/bake_faces.py`: Earth from Natural Earth 5, public domain; Mars from NASA's Viking colour map, free and without copyright, github.com/nasa/NASA-3D-Resources; Mercury and Pluto drawn from the places in the IAU/USGS Gazetteer of Planetary Nomenclature (`data/sources/craters.json`), public domain.
- Fonts from Google Fonts, SIL Open Font License, in `vendor/fonts/` with their licences: Jost, Grand Hotel, Courier Prime, Barlow Condensed, Saira Stencil One, Federo.
