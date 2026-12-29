# 06 Gate 1 fixes

**Goal.** The controls do what a hand expects, and the cabin never gives bad advice. Fixes only: how the dive looks and builds waits for the owner's playtest notes.

**Read:** `docs/vision.md`, `conventions.md`, `gate-1-review.md`, and `04-flying.md` for how the controls came to be.

**Controls** (from a review against Elite Dangerous and others)
1. **Lining up overshoots and sticks.** She coasts about 13.6° after release but only settles within 14°, so letting go 0.2 s after the diamond touches the ring ends about 16° off. Widen it to 24° for a target. `flight.settleDegrees` also decides how she holds a star's edge (`src/world/flight.js`), so give the edge its own number and leave the dive as it is. She must still feel flown: a player pushing the stick always wins, and turning away from a target is never sticky.
2. **No pause.** The menu being open pauses everything: ship, flight, sound, touch and keys. Add a pause key too, and a plain sign that it is paused. Coming back must not lurch or fire a held key.
3. **The view moves while you aim.** The head follows the pointer, so controls slide under it by up to 28 x 19 px. Hold the head still while a button or finger is down, let it catch up gently after, and make sure a press lands on what was under the pointer.
4. **The throttle is poor by mouse and finger.** The whole slot takes a press or drag, with a soft catch at zero and full. Add a key for zero. Name the wheel and the new keys in the menu's key list, and wherever the card tells you how to use the throttle.

**Bugs** (numbered in `gate-1-review.md`)
5. After being thrown clear with a hot core, the card says to cool first, and never sends her in circles.
6. The card speaks up about hull damage while there is still time to act.
7. ALL WELL is out while a flare is coming or striking, and whenever the card is warning.
8. No card is ever cut off, for any star's name, at any size.
9. HOME, OR ONWARD does not flip to LET HER COOL a moment later: allow for the heat still soaking in.
10. The hard square step in the star rays.
11. Labels that collide: NOT FITTED under a screw, the cut STRAIN caption, E, F and 0 running into dial names.

**Prove:** each fix has a test that fails without it, with sabotage entries where the project uses them. The late release ends inside the ring, from several directions and by mouse, keys and touch. A bad pilot who obeys the card to the letter after being thrown clear at Sirius gets home. The timid, good and greedy pilots give the figures they gave before. Frame time no worse.

**Out:** gamepad, rebinding, split invert switches, key positions on other keyboards, and everything under "Falls short" in the gate 1 review.
