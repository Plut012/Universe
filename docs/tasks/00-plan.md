# Plan

Read `conventions.md` with every task.

- [x] **01 The living ship.** The ship and star simulation, no graphics. Depends on: nothing.
- [x] **02 Space outside.** Real stars up close, the dive and the jump, as seen through any window. Depends on: 01.
- [x] **03 The cabin.** One ship, looking left, forward and right, every instrument live. Depends on: 01.
- [x] **04 Flying it.** The real game: chart, line up, jump, skim, pull away, home, sound. Depends on: 02, 03.
- [x] **05 The dive, whole.** A visual and feel pass on the running game. Depends on: 04.
- [x] **06 Gate 1 fixes.** Controls and card bugs the two reviews found. Depends on: 05.

Second stretch, from the owner's playtest (`docs/inspiration/notes.md`, 2026-12-30):
- [x] **07 The real dive.** Momentum, a long fall, a star that can destroy you, and a joystick to fly it with. Depends on: 06.
- [x] **08 A window to look through.** A slim cockpit without words, and the hologram tablet. Depends on: 07.
- [x] **09 The star's power.** Fuel pouring in, roar, rattle, damage; since joined to the planets, so that deep air does the same in its own colours. Depends on: 08.

Third stretch, from the new vision (2026-12-30):
- [x] **10 The Saturn pass.** Planets as things, a crossing drive, one close pass. Depends on: 08. **Built; its gate is not passed until the owner has flown it ten times** (`./run.sh --showcase`, The Saturn pass).
- [x] **11 Real planets.** `tools/worlds.py` and `data/worlds.json`; see `docs/worlds.md`. Not read by the game until 10.
- [x] **12 Real stars.** Check every star within 20 light-years against current distances: add the missing ones (Teegarden's Star, GJ 3323, brown dwarfs), correct the wrong ones, drop any that are not really near. Same line as the planets: catalogues and code, no typing. It changes the chart, so it needs the jump tests. Depends on: nothing.

- [x] **13 Cockpit and controls.** From the owner: "the cockpit ui and controls are bad". The stick, the open window, the panel. Research and reasons in `docs/research/cockpit-and-controls.md`. **Waits for the owner's hand.**

- [x] **14 The other planets, and Earth as the port.** All nine worlds to cross to and pass; a new game, the jump home, a tow and waking all end in orbit of Earth; recordings are safe only there. Depends on: 10, 13. **Waits for the owner's hand** (`./run.sh --showcase`, The pass).

- [x] **19 True sizes, and edges to scoop by.** From the owner's playtest of 2027-01-01. Reasons in `docs/reviews/2027-01-01-fuel-scoop.md`. **Waits for the owner's hand** (`./run.sh --showcase`, Flying).

**Found while building 19**
- A star is flown in its own radii still, so the sums are as they were. What is new is a pace for each star (`paceAt`): speeds go by it and pushes by its square, which leaves every path the same shape and only plays it faster or slower.
- Thin gas needed a slower ship: at the old speed every scripted pilot shot past the star. Near a star she now tops out at 1 of the Sun's radii a second and not 1.5, and half throttle is about the speed of an orbit at the gold line.
- The tablet first said to aim just outside the gold line. Scripts that obeyed it died at every star: the nose is not the way she goes, and gravity bends the way she goes. What is safe, and is now said, is where to keep the winged dot. Kept 6 to 12 degrees above the gold it brings her home from every star.
- The fuel comes in by the cube of the depth, full at 0.9 of the way down. A careful pilot takes three or more times as long as a good one. At the gold line she lasts 8 to 11 seconds, and a tank takes about 6; at the red, 3.
- "GET OUT NOW" comes 1.4 to 2.6 s before the end, by letting her fall for a second in the sums. Looking farther ahead cried wolf on good approaches.
- At the small stars the gold and red lines are in the glass only about a third of the time in a skim, because there is little glass under the nose. The next ship should have a window there.

- [x] **20 The reckoner.** The scoop's hologram, and the crosshair lower. From the owner's second playtest of 2027-01-01. **Waits for the owner's hand.**

**Found while building 20**
- The path is what makes it easy. A script that only kept it in the middle of the gold band came to 0.76 of the way down at every star, every time, and lost no ship. Flown by the winged dot, as before, the same script came to between 0.87 and 0.97.
- The path must reach the star and go past it, however long that takes. Cut off at a few seconds, it said "lower" all the way in and then it was too late.
- At a double star it has to follow the star she is bound for and not the nearer one (`flight.quarry`): passing the companion of UV Ceti, it told her of the main star four seconds before she hit it.
- With the nose let alone the path is right to 0.02 of the star's radius.
- The mark at the sill and the beads round the ring are gone: the hologram has both. The lines on the star itself are fainter, and sweep in as it locks.

**Found while building 14, for the playtest and for selling**
- Crossing from Earth, a script that keeps the world 3 to 5 seconds ahead, over many dates: Venus and Mercury 27 to 51 s, Mars 29 to 54, Jupiter 32 to 50, Saturn 44 to 60, Uranus 51 to 68, Neptune 52 to 70, Pluto 62 to 86. Most of it is slowing down: nerve is worth more than distance. If the far ones still drag, the number is `cross.wayInSeconds`; under 27 it changes Saturn.
- The throttle's range follows from the world she is bound for, so the same place on the lever is a different speed on the way to Mercury and to Pluto. The hoop and the seconds are what to fly by.
- One pass at 0.2 radii up: of 20 scripts one was lost at Venus, one at Saturn, two at Neptune, and none elsewhere, each of them by flying into it. Where there is no air nothing but the ground pushes back, so Mercury, Mars and Pluto are the easy ones. Pay, or something else, will have to know that.
- Jupiter's air is the shallowest of the deep ones (0.08 radii to Venus's 0.22), because its pull is strong: that is true, and it makes Jupiter the hardest place to take on gas.
- Making port takes 10 to 12 s from beside Earth, however clumsily, because she settles by herself once low, slow and shut down (`port` in the tuning). It is the one place where something moves her that is neither engine nor gravity.
- From the outer planets Earth stands within two degrees of the Sun and of its neighbours, so in the ring the port wins. To reach Venus from Neptune, go by way of Earth, or put the nose well to the side of it.
- A planet behind the Sun, or behind the world she is beside, is not named. In orbit of Earth one can be gone for ten seconds or so, and then comes round.
- `src/world/ledger.js` has `aboard` and `ashore`, by world: the best share and how many passes. Selling can read `ashore`; it does not yet know what has been paid for.
- Events: `port` every time she settles, `home` only when she has been away. `ship.mend` fills and mends; `refit` is only for a new hull.
- In software rendering a frame low over any of them costs what the Sirius dive does (290 to 320 ms, against 302). Not measured on a real graphics card.

- [x] **15 The side views.** Left is engineering, right is survey, each a wide window over one working station; nothing in them stands for something that is not there. Depends on: 13, 14.

Fourth stretch, from the owner's playtest of 2026-12-31:
- [x] **16 The hand, the pointer and the harbour.** The nose follows the mouse, Tab frees it for the controls, and Earth stands still when you start. Depends on: 14, 15. **Waits for the owner's hand** (`./run.sh --showcase`, The hand).

**Found while building 16**
- The question to settle by feel: is it still a heavy ship, or does it feel like looking round? If too light, lower `flight.follow` (3.4); if too slow to stop, lower `flight.markLead` (20°). `docs/research/flight-controls.md` has the simulated hand's table.
- The mark is `ship.controls.mark`, a way in the sky, or null. Flight brings the nose to it; the pilot (`src/pilot.js`) only puts it there and takes it away. Anything else that wants to point her can set it.
- Keeping the nose on something that sweeps by is the mark's weak place, and the staying stick's strong one. If passes feel worked, try letting the mark ride along with what is below while she is low.
- Whose the mouse is: `stage.held` (the game has it), `stage.flies` (it steers), `stage.freed` (the ship's pointer is out). Ask those and nothing else.
- Port is anywhere within `port.reach` (9 radii) of Earth, slow and with the engine shut; she is brought to the height of the ring straight up or down, so Earth never slides about. Only new games, jumps, tows and waking put her in the true ring over the equator.
- High over any world `world.thrusters` holds her when slow and shut down: to about 2 radii up at Earth and Saturn, lower at small worlds. `flight.sinking` says how long until it matters, and lights LOW.
- The crossing drive is now refused with a world in the way within 10 radii (`cross.block`), not 4: from the ring, F with Earth dead ahead would have been the end of a new player.
- The boxes that catch a press on the three switches by the throttle overlapped, so pointing at the handle of CROSS worked COOL. Mended.
- Gone from a saved flight: `lying`. New: `tossed`, and `mark` among the controls. The version is 4.

**Found while building 12**
- How it is made, what is still unsure and what is missing: `docs/stars.md`. 80 systems and 105 stars, where there were 83 and 108. HIP 58910, 83609, 82724 and 82725 are 200 to 8,000 light-years away and gone; so are six more. Seven came in, Teegarden's Star and GJ 3323 among them.
- Range is still a cliff: at 7 light-years 3 systems can be reached by hops, at 7.5 60, at 9 (today) 79, at 10 all 80. In one jump from the Sun: 6 at 9, 7 at 10, 10 at 11, 20 at 12. Gl 169.1 is the one that waits for more range.
- GJ 1061 is 12.0 light-years away, not 14.0, and GJ 1005 19.6, not 16.3: the two that moved farthest.
- HN Librae (Gl 555) and its planet went, being 20.4 light-years away; five planets came in, at Teegarden's Star and GJ 3323.
- **She cannot jump to a brown dwarf.** The 19 near ones are in `stars.dark`, with where they are and nothing made up; no part of the game shows them yet. The hologram could, as dark marks: Luhman 16 and WISE J0855-0714 are the nearest things to us after Barnard's Star.
- `facts.distance` of any star has the light-years, the error and who measured it, for a survey page.
- New stars have catalogue names nobody loves (LSR J1835+3259, WISE J1540-5101). A star's name for the dials is in `FAMILIAR` in `src/sky/catalogue.js`.

- [x] **17 Weight you can feel.** Turns are heard, seen and felt, build up instead of snapping, and the seat pushes only when she truly speeds up. Depends on: 16. **Waits for the owner's hand and ears** (`./run.sh --showcase`, Her weight).

**Found while building 17**
- Nobody has heard it or flown it. The questions to settle by feel: heavy, or only slow? Do the thumps carry weight, or clutter? Does the seat letting go at top speed read as arriving, or as the engine failing?
- Three numbers say how heavy she is: `ship.pitchPush`, `yawPush` and `rollPush`, in degrees a second squared for a ship of mass 1, and `checkPush` for stopping. They are read through `ship.number`, so a part can multiply them, and a ship can bring its own. How fast she can turn at most (`flight.pitchRate`, `yawRate`, `rollRate`) is still the same for every ship and will have to move too.
- A heavier ship needs a longer `flight.markLead`, or the hand cannot keep her turning; that is what cost passes, not the push itself. For the Surveyor try it first. Numbers in `docs/research/flight-controls.md`.
- A quarter turn is 4.3 s full and 3.9 empty. There is room to the 4.6 the owner agreed to. More weight in the hand is `yawPush` lower; more in the ear is `cabin.turnFelt`.
- The jets are told from the gyros by how big a change of rate is asked for (`flight.jetsFrom`): under about 2.5 degrees of turning there is no thump. One turn made in several strokes of the hand is one start and one check as long as she does not lose three tenths of her rate between them; a beginner's half turn has about four.
- `flight.felt` now has the side jets' push in it (`bending`), so the medal, the pencil, smoke and the seat all go by it. Anything else that should lag or lean can too.
- The engine has a state of its own, `ship.burn`: cold it takes most of a second to come up, lit it follows the throttle closely. Heat, fuel and push go by it. Only the lamp on the plan at the left and the engine's sound show it.
- What gas does to her nose is as strong as it was, though she turns less hard herself: `THROWN` in `flight.js`.
- Banking into a turn (`cabin.bankDegrees`) was left alone. The review would try 0.
- The scripted pilots of the passes now begin to check a turn a quarter of a second early, as anybody would in something heavy. Flown so, 85 of 480 passes of Saturn are lost where it was 93: fewer of the bold ones (39 for 61 of 120), but more of one kind, 0.4 radii up (17 for 5). The dive at UV Ceti is as it was too (139 of 150 fill the tank, and 142 before), but one flare decides one dive, so that test now flies five.

- [x] **18 The hologram.** A zoomable chart from the worlds beside you to the galaxy, lit by your own travels. First version in the showcase, for the owner to play with. Depends on: 16; true once 12 is in.

**Found while building 18: what the game needs before it can take the hologram over**
- **Built, in the showcase only** (`./run.sh --showcase`, The hologram): `src/holo/`, `src/world/journal.js`, and a scripted pilot's fifty trips (`showcase/career.js`). **Waits for the owner's hand.** The game still has the tablet's chart.
- **The trail.** `Journal` listens to the flight as the ledger does, and has `save()` and `load()`. The game must make one in `begin()`, put it in `packed()`, and dispose of it. Nothing else has to be kept: visited stars and threads are in it, beads are the ledger's, reach is `flight.reach()`.
- **To put it in the cabin:** `buildHologram({ look, stage, flight, ship, ledger, journal, lens })` after the cabin is made, `holo.update(dt)` after the cabin's update, and `cabin.tablet = holo` so that T, the pilot's hand and the lens go to it (the exhibit does exactly this, in a dozen lines). It answers the pilot as the tablet does; `up` means the hand is on it, and it stays alight when the hand goes back to flying. `src/pilot.js` passes it keys (one line); the cabin's `Look` has two more lamps for it.
- **The tablet's other work has nowhere to go yet:** the hint at its foot, the job, and "bound for". Either the sheet stays for those and loses its chart, or the hints move. The owner's call.
- **Lowering it for a jump** is not done: it stays up through one, and she is seen to move along her new thread. Whether that is wanted in a rough jump, or with the bus sagging (it dims with the power already), is for the playtest.
- **A press on a world** does nothing yet: the flight has no way to be told "that one" (the nose chooses). When it has, the bead or ring is already something that can be pointed at.
- **Recordings not yet ashore** look the same as those that are. A bead for one still aboard could be drawn at risk.
- **Other stars' worlds** have no places: the catalogues give a size for each orbit and seldom how it lies. They are dotted rings that face whoever looks. When task 12's kind of work is done for planets (or the game gives them places), `atlas.worldsOf` is the one function to change.
- **Task 12's dark stars** (`stars.dark`) are not drawn. They could be the faintest embers on it; `atlas.js` is where they would be gathered.
- **Stars with no measured distance** are left out of it altogether; beyond a few hundred light-years the catalogue's distances are rough, and it does not say how rough. If the data ever carries that, far stars could be drawn as the smear they are.
- **All round the seat** it is sparse at the near scales (a window shows a fourteenth of the sky, so two or three systems), and best at a few hundred light-years, where names stand on the real stars. It may want its own way of choosing what to name.
- **The mouse rocking it** (`holo.peek`) is off: it moved stars out from under the pointer. Depth is told by stalks to the floor, by size, by dragging, and by the head's own movement.
- The first frame of the game after a cold start compiles every shader, about 20 s in a fresh headless Chrome on this machine with or without the hologram; not new, but it was measured here.

**Found while joining 12, 17 and 18**
- **Turning the hologram was no use for picking:** let go, it swung back before the hand could reach what it had turned clear. It now waits as long as the hand goes on moving over it, and a second and a half more (`holo.letGo`). Two stars in one line of sight come apart with a drag; the nearest pair in the sky, Procyon and Luyten's Star, needs it pulled larger as well.
- **A splinter of a burst lamp could go on tinkling after the end of her.** The end now takes back every small sound that was still to come (`cutShort` in `src/sound.js`).
- **Sitting down in the cabin** takes a quarter of what it did: 0.2 s and not 0.8 of work, before the first picture. What is left of a cold start is the shaders, ten seconds the first time a browser sees them and a third of one afterwards. They are made one after another; asked for all at once, the driver could make several at a time.

**Found while building 15**
- The spare power (`FEEDS` in `src/ship/ship.js`): an unfed engine has 55% of its push. FILM fed is worth about 1.4 times the film, for slightly more ships lost on a bold pass of Saturn (11 of 24 against 9). COOL fed, a good pilot leaves Sirius with 81% of the hull instead of 29%, five seconds later and with a little less fuel; at Barnard's Star the weak engine cannot hold her in the gas and the tank stays half empty. ENGINE is exactly how she flew before. The numbers: `ship.unfedEngine`, `ship.fedCooling`, `world.fedFilm`.
- The film's pictures are taken through `renderThrough` from where she is, straight down, at most five a second. They are not in a saved game; the frames' worth is.
- For selling: `ledger.ashore` is what there is to sell, and the book's right-hand page is where a price would go.
- For parts: the four bays on the left wall already show a part when `ship.parts` has it. Nothing gives one yet.
- For another ship: panes are `SIDE_PANES` in `src/cabin/shell.js`, the rack is `CANS` in `src/cabin/right.js`, the mug and cactus are this ship's own.

**Found while building 13, for the playtest**
- The question to settle by feel: should the stick stay (now) or spring back (menu)? Full turn, then hands off: staying, a click stops her within 12°; springing back, she runs on 22° in 1.5 s. Before, it was 57° in 4.5 s.
- `flight.sideGrip` bends her course after her nose near planets: 4 s for a right angle, not 10, and she loses less speed than before. It is off on the fall to a star, which is as it was. Whether stars should have it too is a question for whoever flies.
- Low and level, Saturn's edge is in the glass only about a quarter of the time. The ball and HEIGHT are there for that. If it is not enough, the next thing to try is letting her roll by herself until what is below is underneath.
- Dials come from `dial` in `src/cabin/kit.js` and caution lights from the list `LIGHTS` in `src/cabin/forward.js`: a new one is a name there and one line saying when. A second ship wants the panel's layout as data; it is one table, `X`, already.

**Found while building 10, for its gate and what follows**
- Gears became one drive: engaged, the throttle picks a speed by ratios, 0.1 to 75 solar radii a second; let go, she stops in about a second beside whatever is near. True distances work: Sun to Saturn is 44 to 70 s, depending on nerve. No squeezing was needed.
- Beside a world all lengths are in its radii (`flight.beside`), so the handling that was tuned for stars is the same there. `flight.fromStar` is where she is whatever she is beside.
- Scripted passes, over 30 years of ring tilts: wide (1.5 radii up) fills about 10 in a hundred of the film and is never lost; low 23, lost about one time in ten; bold 40, lost about half the time, nearly always to the rings. Nobody human has flown it. If the rings kill too readily, the number is `world.ice`, and it is touchy: making one crossing of the B ring certain death, instead of 1% of a hull left, took low passes from 3 lost in 40 to 17; for how much height matters, `world.recordFrom`. Flown level and low, Saturn's edge is in the glass about 40% of the time, as at Sirius: the nose has to dip to see it.
- To add a world: its shape in `src/world/world-facts.js`, its paints in `src/space/planet.js`. Since 14 there is a painter for each kind.
- H does nothing while still in the solar system: the way back to Earth is F.
- Old saves load, and find Saturn there.

**Found while building 07, for 08 and 09**
- Going round a star the nose sits 5° to 15° over its edge, so the star is at the very bottom of today's glass or just under it: at Sirius its edge shows for about a tenth of a skim, at Barnard's Star for most of it. Window below the nose is worth more than window above.
- Hooks: `readings.fuelFlow` (1 at the depth that kills), `flight.skim` and `view.depth`, `view.closing`, `view.felt` (what presses on whoever is aboard), `readings.skin` and `core`; ship events `hurt` (every 4% of hull, and what did it), `full`, `destroyed`. The end is drawn by `fall` in `src/game.js`.
- A hint has one thing to teach at a star: keep a ring's width of dark between the ring and the star, throttle about half. A script that does only that lives, and fills up, everywhere.
- The winged dot on the glass is where she is truly going. Without it, drift looks like a fault.

**Found while building 08, for 09**
- Hooks on the dash: `cabin.forward.readouts` holds the fuel glass (`fuel.tube`, `fuel.column`, `fuel.liquid`, `fuel.level`; the column's width is the tank and nothing else), and every lamp (`warn`, `locks`: `{ level, paint }`) for whatever flickers or bursts them. `FORWARD_PANES` in `src/cabin/shell.js` is the forward glass as the seat sees it, for a crack. `cabin.shell.hang` is the medal on its chain.
- The glass now runs down to a lip 14° under the seat's line, 24° under the nose. Flown as the tablet says (nose 12° off the edge) the star's edge is in the glass about nine tenths of the time or more at every star. The scripted good pilot holds depth by pitching, to 40° and more over the edge at Sirius and Alpha Centauri, where the gas is deep; there the edge shows for only a fifth to a quarter of the rich gas. Gas streaming past (09) has all of the window under the nose to do it in.
- The tablet's hint is the only teaching. `guide.step()` says `offer` when a hint is new to the player or she is stuck; `tablet.offered` is what shows unasked. A burst lamp or a crack must never need words: if 09 wants one, it is a hint.
- The sheet is drawn over everything, in `look.halo`, and is hard to read against Sirius without its dark backing. Smoke or glare in the cabin should go under it or it will vanish.
- Lamps go amber and red and nothing is ever green: no part of the cabin says all is well.
- Not done: the right bay has only its porthole, so from the forward seat its wall is a sixth of a wide screen. Half the whole picture is glass; three quarters of its height in the middle.

**Found while building 09, and joining it to the planets**
- Nobody has heard it. Levels, spectrum and the order of things are measured (`test/star-power.js`); whether the rumble is felt, the howl frightens and the hush is a reward is for ears. `showcase/#power` is the place to judge it: Sound on, drag the depth, at a star and then beside Jupiter.
- Harm is one number, `readings.worn`: the worst of hull lost and core past amber since she was last mended. As it climbs a lamp bursts, she smokes, a cable arcs and the glass cracks, always in that order, whatever did it: a star, deep air or ice. The four sliders "Harm at which..." move the ladder without touching the flight.
- It mends where she mends. In port at Earth `ship.mend` takes the marks away at the pace it mends the hull, so the crack is seen to draw back; a new hull after the end has none.
- Deep air does what a star's gas does, from the same readings: the scoop opens, gold gas winds in, the air she rams stands on her bow in that world's own colours with no white heat in it, she is shaken, and it roars as a wind with almost none of a star's rumble. Mars, Mercury and Pluto are silent and still. `view.air` is to a world what `view.depth` is to a star; beside a world `depth` stays 0, as 14 left it.
- Crossing, there is no gas, no fire and no voice of a star, however near the Sun she passes.
- Recorders: `space.renderThrough` takes her fuel and her fire out of the picture; cabin marks were never in it.
- Fuel coming in shows on the dash as a small light under FUEL and a shiver of its needle. The long fuel glass went with the old dash.
- After the lamp bursts the cabin is dark until port, lit by the dials and whatever is near. That is meant; `EMBER` in `src/cabin/harm.js` is how much of it is left.
- `test/pilots.js` has `hover(flight, { depth })`, which holds a real ship at one depth of a star or of the world she is beside, and `dropBeside(flight, id)`. The exhibit and the sound and picture tests stand on them.
- `./test.sh` gives each group of tests its own page, three at a time, and fails if a group named in `test/tests.js` comes back empty.
- Changed on main's side to make this fit: planets and the catalogue's stars are now painted with the depth test on (they still write none), so that the solid fire on her bow hides what is behind it and pays for itself.
- Not done: smoke does not fog the whole cabin; the sound far out and a third of the way in are the same, by design, so the first sign of a star is to the eye; ice has main's own clatter and nothing of mine added.

**GATE 1B: the dive again.** It works when you can see out, you fly by feel, you know without being told that the star will kill you, and you go in anyway.

**GATE 1: the dive.** Start at the Sun, jump to any of the six nearest systems, skim, pull away, come home. It works when the dive at Sirius is tense, Sirius and Barnard's Star feel like different places, and you go again without being asked.

**Found while building 05, for whoever plays gate 1 and writes what comes after**
- In a dive the cabin is lit by the star, not by her own lamp: `shine` in `src/cabin/cabin.js`, fed by `light.fills`, `shade` and `glare` from `src/space/space.js`. One number sets how deep the colour goes: "A star's colour in the cabin" in the Tune drawer.
- Barnard's Star is the gentle one: a good pilot fills the tank with the core at 0.28 and the hull untouched. Raising `ship.gravityStrain` to 1.1 added no nerve (the pilot only rides higher) and broke the best-height test of task 01, so it is back at 0.95. Nerve there, if wanted, must come from somewhere else.
- Dives at Alpha Centauri are still short, for the same reason as before.
- Sirius's face is still blank, as a star too hot to boil should be. Speed there is shown by the gas going by, which falls down the glass like rain because she flies level while the nose looks down at the edge.
- The flare's white-out is drawn as scattered white dots, and in a still it looks like static. It lasts a third of a second; nobody has judged it in motion.
- The empty WANTED clip now holds a slip that says "Nothing yet." It goes when the card's jobs arrive.

After gate 1, in outline only, to be written once it has been played:
- The photograph: plates of the sky from there, spoiled by heat and drift.
- The card, pay and parts: every upgrade seen and felt, the ring widening.
- Portraits, the wall and the logbook.
- **GATE 2: the whole loop.**
