# 05 The dive, whole

**Goal.** Take the running game and make the dive unforgettable. Up to now, parts were made apart; this is the first look at all of it together.

**Read:** `docs/vision.md`, `conventions.md`, `docs/inspiration/notes.md`. Then play it, and look hard at a frame-by-frame run of a full trip at Sirius and at Barnard's Star.

**Do**
- Judge it as the user will: is it a real ship, a real star, real nerve? List what falls short, worst first, and fix in that order.
- Cabin and space must look like one picture: light, colour, ink weight, shadow, scale.
- Make the best moments land: first sight on arrival, the point where you should leave, the second after pulling away, coming home.
- Sirius, Barnard's Star, Alpha Centauri and UV Ceti must be told apart at a glance and by how the dive goes.
- Check that a newcomer always knows what to do next. Remove anything that confuses.

**Found while building 04**
- She rides a star's edge: ring on the edge holds her height, and the star stays in the forward glass (`src/world/flight.js`, HANDLING). The feel numbers are the first seven in the game's Tune list.
- Nobody has heard the sound. Levels, pitch and brightness are measured in the tests; whether it is any good is not known.
- Sirius is a white field in the glass. It is fierce, but its surface gives little sense of speed; Barnard's Star gives much more.
- Dives at Alpha Centauri are still short (about 25 s for a good pilot, against 37 to 48 s elsewhere), because you arrive with the tank two thirds full.
- Barnard's Star is now easy to hold. If it lacks nerve, look at `ship.gravityStrain` before anything else.
- In a fierce dive the desk is lit only by what is thrown back at it, and looks a little dull beside the glass.

Change feel numbers freely. Don't change pinned interfaces or add features. Keep the pilots' tests in task 01 true.
