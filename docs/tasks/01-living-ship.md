# 01 The living ship

**Goal.** A simulation of one ship among real stars that makes skimming a judgement call every time. No graphics.

**Read:** `docs/vision.md`, `conventions.md`, `docs/research/exploration-game-design.md` (sections on tension and the verdict).

## The world
- Extend `tools/bake_sky.py` so every catalogue star within 20 light-years is packed, however faint, and catalogue names (such as Gl 65A) are kept for unnamed ones. The source file is `/tmp/claude-1001/s/977916750719/scratchpad/hyg-dl/hyg.csv.gz`. Companions belong to one system: from the Sun there must be 1 system within 5 ly, 2 within 7 and 6 within 9.
- `src/world/star-facts.js`: temperature, radius and luminosity for any star. Use published values, with sources, for the six systems within 9 ly and for Procyon, Epsilon Eridani, Altair and Vega; estimate the rest from colour and brightness and mark them estimated. Include real companions (Sirius B, Alpha Centauri B) and real flare stars (Proxima, Wolf 359, UV Ceti).

## The ship
Four things that push on each other: **heat, power, fuel, hull.**
- **Heat has two parts.** Skin heats fast; core follows late. Core keeps rising after you pull away, so you must leave before it looks necessary. That lag is the heart of the tension.
- **Closer gives fuel faster than it gives heat, then the reverse.** No fixed sweet spot: it moves with the star, the core heat you arrived with, fuel aboard (weight) and power left.
- **Power is one bus.** Cooling, stabilising and charging the drive all draw on it. When it sags, everything on it weakens together.
- **Hull** feels stress from gravity, turbulence near the star and hard turns on a hot hull. It creaks before it is hurt.
- **The jump** charges over a few seconds, draws heavily and dumps heat. The state you are in when you pull the lever decides how rough it is.
- **Stars differ.** Sirius: fierce, hot far out, a second mass nearby. Barnard's Star: dim, so you must go very close and gravity is the problem. Flare stars: calm, then a flare with a few seconds of honest warning.
- **Failure is a setback.** No fuel: a slow tow home. (Changed in 07: core past its limit, or no hull left, destroys her, and you wake at home whole. That trip's fuel and log are gone.)
- Parts change the numbers (drive coil, fins, gyro), read from data, though none are earned yet. The first ship jumps 9 ly.

A dive should take about 40–90 seconds from arrival to pulling away. Forgiving to a careful novice, with real reward for nerve.

## Interfaces (pinned)
```js
// src/ship/ship.js
const ship = new Ship({ parts = [], seed });
ship.controls   // written by the player: { throttle: 0..1, brake: 0..1, pitch: -1..1, yaw: -1..1, roll: -1..1 (1: right side down), cooling: bool, stabiliser: bool, charge: bool }   (brake and roll added in 07)
ship.step(dt, surroundings)   // surroundings come from Flight
ship.readings   // all 0..1 unless noted: skin, core, fuel, fuelFlow, bus, load, charge, hull, stress, shake, finGlow; rangeLy (light-years); rangeHomeLy
                // since 09: scoop (bool, open), worn (the worst harm since she was last home: hull lost, or core past its amber line), soot (0..4, scorchings)
ship.warnings   // { heat, power, fuel, hull }: 'ok' | 'watch' | 'bad'
ship.on(event, fn)   // returns an unsubscribe. 'creak','sag','charged','scorched','warning', and since 07: 'full' (tank),
                     // 'hurt' { lost, hull, by: 'depth'|'heat'|'strain' } for every 4% of hull gone, 'destroyed' { why: 'heat'|'hull'|'surface' }. 'tripped' is gone.
                     // Since 09: 'scoop' { open }, and 'broke' { what: 'lamp'|'smoke'|'sparks'|'glass', by: 'heat'|'hull' } once each as `worn` passes
                     // tuning.ship.lampBursts, smokeFrom, sparksFrom and glassCracks, always in that order (BREAKS in ship.js). mend() takes them away as it mends her, in port; refit() clears them.
                     // Since 17: 'engine' { on, hard }, as it lights and as it dies; `hard` is what it was giving.
ship.burn            // since 17: how hard the engine truly burns, 0..1; it lags the throttle. Push, heat and fuel go by this
ship.turnPush        // since 17: the most she can be pushed round, [pitch, yaw, roll] rad/s2: tuning.ship.pitchPush, yawPush and rollPush (degrees, for a ship of mass 1) over her mass
ship.checkPush       // since 17: how much harder she can be stopped than started
ship.save() / Ship.load(data)

// src/world/flight.js
const flight = new Flight({ ship, stars, seed });
flight.step(dt)      // steps the ship too
flight.phase         // 'cruise' | 'jumping' | 'towed' | 'destroyed'   (the last since 07: a few seconds, then 'cruise' at home)
flight.phaseT        // 0..1 through a jump, a tow or the end
flight.system        // where we are: { id, name, ly, facts, companions }
flight.target        // the chosen system, or null
flight.choose(id)    // false if out of reach. 'sun' can be chosen when home is in reach (the tablet does, since 08); null clears
flight.reach()       // every system in range: [{ id, name, ly, there: 'return' | 'skim' }]
flight.pullLever()   // jumps if chosen, lined up and charged; otherwise returns the reason as a short id
flight.goHome()      // same, for the one long jump home
flight.offTarget     // degrees between heading and target; null without one
flight.view          // for the renderer, plain numbers:
// flight.skim: { height: radii over the nearest star's face, depth: 0 above its gas, 1 where it kills, more below, closing: radii/s towards it }   (added in 04, changed in 07)
// flight.save() / Flight.load(data, { ship, stars })   (added in 04)
// { origin: [x,y,z] ly, heading: quaternion [x,y,z,w], star: { direction: [x,y,z], distance (in star radii), facts },
//   companions: [same], speed: 0..1, flare: 0..1, phase, phaseT, from, to, seed,
//   turning: [pitch, yaw, roll] rad/s, charge: 0..1, aim: unit vector to the target or null,   (this line added in 04)
//   course: unit vector she is truly going, or null; depth, closing: as in skim; felt: [right, up, back] radii/s2, what presses on those aboard,   (this line added in 07)
//   flow: 0..1, gas going into the scoop, 0 while it is shut or she is crossing; air: 0..1 and over, how deep she is in the air of the world she is beside }   (added in 09)
// Since 17: flight.twist, [pitch, yaw, roll] rad/s2, how hard her own jets and gyros are turning or stopping her; flight.jets.firing, 'start' | 'check' | null;
//   flight.bending, 0..1, how hard her side jets are bringing her course round after her nose. `felt` has that push in it too.
//   Event 'jets' { check, hard: 0..1, twist } once as a real turn starts, and once more, with `check`, as she is stopped.
flight.on(event, fn) // 'arrived','departed','flareWarning','flare','clear','home' { towed, destroyed }
```
Axes match `src/sky/coords.js`. Near-star distances are compressed for play; say how in a comment.

## Prove
- A scripted timid pilot, a good pilot and a greedy pilot, at Sirius, Barnard's Star and UV Ceti: timid gets little fuel, good gets a full tank, greedy trips. Print the numbers.
- The best distance differs between stars and between a cool and a hot arrival.
- Core peaks measurably after pull-away.
- Same seed, same run. Save and load round-trips. Star counts by range match the plan.

**Out:** graphics, sound, photographs, money.
