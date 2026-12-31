# 12 Real stars

**Goal.** Every star you can fly to within 20 light-years is really there, and none that belongs there is missing.

**Read:** `docs/worlds.md` (the same line as for planets: catalogues and code, no typing), `docs/vision.md` ("No invented entities"), `conventions.md`, `tools/bake_sky.py`, `tools/worlds.py`, `src/sky/catalogue.js`, `src/world/systems.js`, `src/world/star-facts.js`, `docs/reviews/2026-12-31-knowing-the-region.md`.

- Check every star within 20 light-years, and those just outside, against current measured distances (Gaia, and what covers the stars Gaia misses). The owner's list of suspects: HIP 58910, 83609, 82724, 82725.
- Correct what is wrong, take out what is not near, and add what is missing: Teegarden's Star, GJ 3323, the nearest brown dwarfs, and whatever else the catalogues list.
- Which measurement was used, and how sure it is, stays with each star. A brown dwarf is dark and says so in its facts; decide whether she can jump to one, what is there, and leave it out rather than fake it.
- Companions stay with their star. Names people know are kept.
- It is a tool that can be run again, with its sources and licences in the repo and the README. No download while the game runs.
- Old saves still load, also when they name a star that has gone or moved.

**Prove:** every distance against a second source; the jump, chart, crossing and pilot tests on the new set; how far each jump range reaches by hops, before and after. Report every star added, moved or taken out.
