# 02 Space outside

**Goal.** What you see through the windows: beautiful, frightening and true. Arriving at Sirius should make someone say something out loud.

**Read:** `docs/vision.md`, `conventions.md`, `src/sky/`, `src/look/`, and the vision images `watchtower.webp` and `green_future_spaceship.webp` in `~/rig/docs/art_inspiration/`.

**Build** `src/space/space.js`: `makeSpace(renderer, stars)` with the same contract the stage expects of a cockpit's `sky` (`follow(camera, w, h)`, drawing, `dispose()`), plus `update(dt, view)`, where `view` is `flight.view`.

- **The star, up close.** From a bright point to a wall that fills the window, one continuous approach. Size, colour and brightness come from its facts: Sirius blue-white and fierce, Barnard's Star a small deep ember you must almost touch. Inked and flat like the cabin, but alive: slow boiling cells, limb, corona, prominences you pass between. Surface pattern is illustration, not data; keep it plainly painterly.
- **The dive has speed.** Streaming gas, heat shimmer, parallax between layers, the horizon curving under you.
- **Flares** build visibly before they strike.
- **Companions** hang at a true relative size and colour.
- **The jump.** Line up, strain, go: stars stretch and the real star field runs past, because you are truly crossing it, then a hard, quiet arrival. 5–8 seconds, slightly different each time. The way home is recognisable.
- **The sky** is the real one from wherever you are, richer than the showcase's sparse far sky if that can be done honestly.
- Export the light it casts into a cabin: `space.light` = `{ direction, colour, strength }`.
- It must look right through several windows facing different ways at once.

**Exhibit** `#space`: scrub distance from far to skimming, pick among the ten stars with published facts, trigger a flare, play a jump.

**Performance:** smooth at 1080p on an integrated GPU, with the existing resolution fallback as the last resort.

**Out:** cabin, controls, flight rules. Drive it with scripted `view` values.

**Uses (pinned)** `flight.view`: `{ origin: [x,y,z] ly, heading: quaternion [x,y,z,w], star: { direction: [x,y,z], distance (star radii), facts }, companions: [same], speed: 0..1, flare: 0..1, phase: 'cruise'|'jumping'|'towed'|'destroyed', phaseT: 0..1, from, to, seed }`, and since 09 `depth`, `speed`, `course` and `flow` for the gas going into the scoop and the fire on her bow (`src/space/gas.js`; `space.streams`, `space.fire`, `space.light.fire`). Facts come from `src/world/star-facts.js`.
