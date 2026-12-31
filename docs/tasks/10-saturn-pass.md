# 10 The Saturn pass

**Goal.** One planet, one close pass, and you want to fly it a tenth time. If it is dull, stop and say so: the new vision rests on it.

**Read:** `docs/vision.md`, `docs/worlds.md`, `conventions.md`, the first playtest in `docs/inspiration/notes.md`.

**Things in a system.** A system holds a list of things: stars, planets, moons. Each is plain data with a place, a size, a mass and its facts. Saturn, its moons and Earth come from `data/worlds.json`; nothing is retyped. The star dive must feel exactly as it does now: its tests stay as they are and pass.

**Gears.** Today's top speed takes 23 minutes to Saturn and crosses Earth in a hundredth of a second.
- The pilot picks the gear, and it is seen, heard and felt. Fast between places, slow beside them.
- Nothing slows her by itself. Too fast at Saturn means you miss it, or hit it.
- No crossing takes more than about a minute. If true distances can't do that, squeeze them and say so in the header of the file, as `near-star.js` does.

**The pass**
- Saturn grows from a dot to more than fills the glass. Rings are true in size and tilt. Real rings are mostly gaps up close: decide what flying through them does, from facts with sources.
- The recorder starts and stops itself. Lower, slower and steadier fills it faster; gravity and thin air push back. One gauge shows it. No button, no aiming.
- Leaving, you know how good the pass was without reading a number.

**Not in this task:** selling, credits, Earth as a port, other planets, a tablet page.

**Prove:** scripted pilots: a careful pass, a bold one and a reckless one end differently, and bold records more than careful. The same inputs give the same pass. Old saves still load. Frame time no worse than in the Sirius dive.

**Gate:** the owner flies it ten times.
