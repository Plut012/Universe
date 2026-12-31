# Vision

Working name: space-console. Agreed on 2026-12-30, replacing the first vision (in git history). Lines marked **(open)** are not settled.

## The game
A complete space exploration sim in our real universe. That is the core requirement: **every star, planet and moon in the game exists.** You own a ship. You fly it to real stars, find out what is there, get paid for it, and buy your way into better ships that take you farther.

**The feeling:** warm inside, enormous outside, and the ship is yours.

**The test:** do you arrive somewhere new, see something on the glass, and turn towards it without being told to?

## The loop
1. **Choose** a system, for a reason: a job, a sign seen from afar, or a world nobody has seen up close.
2. **Jump**, and arrive at speed with a star in the window.
3. **Notice.** The ship chimes by itself and marks what she senses, where it truly lies: a direction and a rough class, not the answer. There is no scan screen.
4. **Make a pass.** Pick one, cross to it, and fly by. The recorders run themselves while you are close: lower, slower and steadier records more, and gravity, heat and rough air push back. The flying is the survey.
5. **Risk it.** Findings not yet sent are lost with the ship. Fuel, heat and hull say how much farther you can go.
6. **Send and sell** from wherever you are; data never has to be carried back. Findings become credits, and some point to somewhere new. Only things you can hold, if there ever are any, would need bringing home. *(Agreed 2026-12-31. How sending works is open; today recordings still go ashore at Earth.)*
7. **Spend** on parts, or on another ship.

## Focus now
- **Flight.** Heavy, with real momentum, and you do it yourself. The star dive stays as it is.
- **Exploration.** Systems with several places worth reaching, and short crossings between them. **(open)**
- **Immersion.** A simple UI that belongs to the ship.
- **Progression.** Credits, parts and ships.

**Not now, but never blocked:** taking off from and landing at a port, with an intense, vibey garage; mining, combat, walking round the ship, trade, landing, other people.

## The world
- **No invented entities.** If no catalogue lists it, it is not in the game. A star with no known planets has none here.
- **What nobody knows about a real thing may be imagined,** such as the face of a planet never seen. It fits what is measured, comes from a fixed seed so it is the same every time, and is marked.
- Every fact is *measured*, *estimated* or *imagined*, and the survey page says which. How that is kept true: `docs/worlds.md`.
- Known facts are not hidden. Discovery is being the first to see a real place up close.
- Astronomers' doubts are part of the world: a disputed planet is listed as a claim, and you may fly there and find nothing.
- Earth is the only port, because no other exists. The long jump home stays.
- No leg between two places should take more than about a minute of waiting. **(open)**

## The UI: three layers, and nothing else
- **The glass** is the world. It marks only what you have chosen and what you have just noticed.
- **The dash** is the ship: the few gauges that keep you alive.
- **The tablet** is everything else: chart, findings, jobs, port. One device, one page at a time.

Looking aside: **left is engineering** (where the power goes, and what she is made of) and **right is survey** (what she has found, and would lose). Each is a wide window over one working station. Whatever is in the cabin is real or it is not there; no part of it waits for a feature.

A new feature may add one page to the tablet and one instrument to the cabin. If it needs more, simplify it. No teaching text in the cockpit; hints live on the tablet.

## Progression
- **Credits** come from findings. New, distant, dangerous and carefully done pays more; repeating yourself pays little.
- **Parts** fit slots and are seen, heard and felt in the cabin. A part should let you do something new, not only raise a number.
- **The next ships:** the Surveyor (far-going, great window, slow to turn), then the Diver (sheds heat, heavy, slit windows). Reasons in `docs/reviews/2026-12-31-flight-realness.md`.
- **Ships** differ in character: handling, window, slots, sound and cabin. A dearer ship is better at something and worse at something else.
- Money never buys away the danger of a star.
- Destroyed, you keep your ship, parts and credits, and lose what you had not sold.

## Built to extend
A small core, with each activity plugged into it.

| Core piece | Knows about |
|---|---|
| **World** | systems, and the things in them: stars, planets, moons. Each is plain data with a place, a size and where its facts came from |
| **Ship** | a hull and its parts, both as data; heat, power, fuel, hull |
| **Flight** | moving a ship among things |
| **Ledger** | credits, findings, ships owned; the only place money changes |
| **Events** | how the pieces tell each other what happened |

**The rule:** an activity may use the core, but the core never knows an activity exists. Exploration is the first activity and follows the same rule.

**The check:** take the exploration folder out, and the game still starts and flies. A test proves it.

How later ideas would fit:
- **Mining:** a new kind of thing, a part, and findings with weight.
- **Combat:** things that have a hull and a pilot.
- **Walking about:** another way to be aboard the same ship. The simulation does not change.

**Restraint:** no plugin framework and no code for features we are not building. Only the seams above, each used by something real today.

## What stays, and what must change
**Stays:** the flight model, the living ship simulation, the star dive, the cabin and its controls, the real sky, no build step, simulation separate from graphics.

**Must change**
- **Only stars exist.** A system is a star and its companions, and all lengths are in that star's radii. Planets and moons need to be things too.
- **The Sun is built in as home.** Repair, refuelling and the long jump home sit inside `flight.js`. These become what Earth does.
- **There is one ship.** Its numbers are global in `tuning.json`, and parts can only multiply them. Ships become data.
- **One speed does not fit a system.** At today's top speed and true distances, Earth is about two and a half minutes from the Sun, which is good, but Saturn is about 23 and Neptune over 70. Yet the same speed would cross Earth's whole width in about a hundredth of a second. She needs gears the pilot chooses: a fast one between places and a slow one near them. Chosen, never forced, or it becomes the invisible wall of the first playtest. Squeezing the outer distances is the fallback. **(open)**

## Order of work
Each step ends with the owner flying it.
1. **A system worth flying round: our own.** First only one planet, Saturn, and one pass, flown ten times. If that is dull, stop and rethink. Then the other planets, the gears finished, and Earth as a port. The solar system comes first because everything in it is measured. *Works when you fly the tenth pass because you want to.*
2. **Something to find.** Three nearby systems with confirmed planets; notice, make a pass, sell. A short job board on the tablet gives each trip a reason. *Works when you go to a second system out of curiosity.*
3. **Something to buy.** Parts that change what you can do, and a second ship. *Works when you save up for a ship and miss the old one.*
4. **Many systems.** Every system within reach, holding exactly what is known to be there. What keeps them different is real: flare stars, close pairs, white dwarfs, planets skimming their star. *Works when the 20th system can still surprise.*

Step 1 carries the most risk: if flying between planets is dull, nothing after it matters.

## What it isn't
- A game about operating instruments.
- A game with made-up planets, stations, wrecks or aliens.
- A survival game that punishes, or a list of chores.
