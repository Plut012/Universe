# Worlds: how systems are made

The game shows our real universe. **No entity is ever invented.** What nobody knows about a real thing may be imagined, and is marked so.

## Three kinds of fact
| | What | Where it comes from |
|---|---|---|
| **Measured** | that a planet exists; its orbit, mass, size | `data/sources/`, copied unchanged from catalogues |
| **Estimated** | a size from a mass, a temperature from an orbit | formulas in code, with their paper beside them |
| **Imagined** | the look of a world nobody has seen | code, from the first two and a fixed seed; never typed by hand |

Only the first two decide what a thing *is*. The third only decides how it is painted.

## The line
```
NASA + Open Exoplanet Catalogue ──gather──> data/sources/ ──bake──> data/worlds.json
                                                  │                      ↑
                             only where they disagree ──brief──> agent ──check──> data/reviews/
```
All of it is `tools/worlds.py`. **NASA's Exoplanet Archive decides** which planets exist and which are in doubt. The Open Exoplanet Catalogue holds our own planets and moons, and is the second opinion elsewhere. Where NASA is content and it is not, a review settles it: an agent reads the papers.

**A review can doubt a planet, strike it out or clear it. It cannot add one or change a number.** The checker refuses names no catalogue lists, fields it does not know, and rulings without a paper.

**Verdicts.** *Confirmed* is a place you can fly to. *Disputed* is listed on the tablet as a claim, and is not there when you look. *Refuted* is not in the game. Until a contested planet is reviewed it counts as disputed.

## Refreshing, or running a team
1. `python3 tools/worlds.py gather DIR`, with DIR a clone of the Open Exoplanet Catalogue.
2. `python3 tools/worlds.py todo` lists what needs judgement. Give each Sonnet agent up to six systems and this prompt, nothing more:

   > In the repository run `python3 tools/worlds.py brief "A" "B" "C"` and do exactly what it prints. Load WebSearch with ToolSearch. Do not explore the repository, spawn agents, commit, or edit any file outside data/reviews/. When the check passes for your files, reply in under 80 words: the verdicts, and anything unclear.

   No two agents share a file, so any number can work at once.
3. `python3 tools/worlds.py check --online` compares every arXiv number with its real title. A made-up reference fails here.
4. `python3 tools/worlds.py bake`, then `./test.sh`.

**What it costs.** The first agent judged three systems (nine planets) for about 73,000 tokens in 41 seconds, most of it an agent's fixed overhead rather than the brief, which is about 500 tokens. So the saving is in not needing agents: of 29 systems with planets, two needed one. The pilot's three were judged before NASA's list was in, and NASA's list bears its verdicts out.

## Our own nine, close to
`data/worlds.json` says where they are and what goes round them. Three more things make one a place:
- **`src/world/world-facts.js`**: shape, lean, turning, air, rings, how bright its moons are, each with the sheet it was read from. A world not in it is not in the game.
- **`src/space/planet.js`**: one painter, a hand for each `kind`. Its header says what is true, painted and bent. A known face is built from real places, never from memory.
- **`data/faces/`**: maps for the four whose ground is known, about 850 KB, baked by `tools/bake_faces.py`, whose header says which parts are real. Pluto south of 38° S was dark when New Horizons passed, and is left plain.

How they fly follows from the facts by rule, and nothing is set by hand for one world:
- **Pull** is true gravity, with the differences toned down (`flight.gravityContrast`).
- **Air** (`airOf` in `worlds.js`): how fast it thins for the world's size, against Saturn, differences toned down (`world.airContrast`), and spread as far too high as Saturn's is. How thick it is at the bottom is true, so Mars, Pluto and Mercury have none to feel.
- **Rings** hurt by their true thickness. Only Saturn's, and Uranus's Epsilon, are thick enough.

**Known limits.** Places are within about a degree, seen from the Sun: Uranus is 1.0° out, Neptune 0.7°, Earth 0.4°, the rest under a third, checked against astropy. Pluto could not be checked that way. The planets stand still while you fly. Of the moons only ours is where it truly is; the small tilts of the others' orbits are left out, all but Triton's, which goes round backwards.

## Adding more kinds of real things
Each is a new source and a few lines in `read_sources`, then the same line: dust discs and belts, brown dwarfs missing from our star list, comets, spacecraft such as Voyager. If no catalogue lists it, it is not in the game.

## Known gaps
- **Our star list has holes and errors**, and a planet needs a star. Teegarden's Star (three planets, 12.5 light-years) and GJ 3323 are missing, and so are the brown dwarfs. `worlds.py check` lists the planets with nowhere to go. See task 12.
- **No distance is taken from one catalogue alone.** NASA's table has Lalande 21185 at 18.5 light-years and Luyten's Star at 19.3; our list and the Open Exoplanet Catalogue agree on 8.3 and 12.4. For GJ 1061 it is ours that stands alone: 14.0, against 12.0 in both others. Only planets are taken from NASA, never a star's place.
- NASA's sizes for these planets are nearly all worked out from mass, so they are left out here and will be estimated in code.
- A review ages. `reviewed` says when; look again after a year or so.
