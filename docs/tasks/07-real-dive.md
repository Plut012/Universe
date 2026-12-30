# 07 The real dive

**Goal.** Flying is the pleasure, and the star is a real danger you choose how close to go to. Nothing holds you back and nothing holds you up.

**Read:** `docs/vision.md`, the playtest at the end of `docs/inspiration/notes.md`, `conventions.md`, and tasks 01 and 04 with their code.

**First, a short look at the best.** How Elite Dangerous and three or four other flight games lay out pitch, roll, yaw, throttle and look on mouse and keyboard, and how each turns mouse movement into stick. Put what you use, with links, in `docs/research/flight-controls.md`, under a page.

**Flying**
- **The mouse is a joystick,** held by the game (pointer lock) in full screen. Pull towards you, down, and the nose comes up. Same for the arrow keys and touch. Menu switches turn it round, one for the mouse and one for keys and touch.
- **Q and E tilt the ship.** Default: mouse sideways turns her, with a little bank she does by herself. A menu switch puts roll on the mouse, as in Elite.
- Decide by trying it how the stick rests: whether it stays where you leave it or eases back. A small, quiet mark on the glass may show it.
- The wheel and W/S are the throttle. Holding the right button looks around, and she keeps flying. Give the left and right bays sensible new keys, since Q and E are taken. Every switch has a key and is seen to move.
- One click steps aboard: full screen, mouse held, sound on. Browsers insist on the click, and on Esc letting go; Esc pauses. If either is refused, the game still plays. While the mouse is held there is no pointer, so nothing may need a click; until the tablet arrives (08), stars are chosen by key.
- Touch still works, by dragging.

**The dive**
- **Momentum.** She goes where she is going until thrust or gravity changes it. Take out speed tied to height, the self-steering on to the star's edge, the keel roll and anything else that slows, holds or saves her. Keep the help lining up a jump. Heavy and smooth, still flyable by anyone.
- **A long way in.** You come out of the jump far off, fast, with the star ahead, and the fall takes about 25 to 40 s of real choices: how fast, how close, when to turn. Expect to rework the squeezed distances in `src/world/near-star.js`. Say what is bent.
- **Bands you can feel:** thin gas and slow fuel; rich gas and fast fuel; and a killing depth, where she is destroyed within a few seconds. Closer always gives more. Reckless is possible, tempting and sometimes works.
- **Gravity pulls harder as you near,** so leaving late is a real mistake.
- **Destroyed:** a short, stark end, then you wake at home with ship and parts whole and full. That trip's fuel and log are lost. Replaces being thrown clear and the hull floor; running dry still gets the tow.
- Stars stay different in how they fly, from their real facts.

**Prove:** rewrite the timid, good and greedy pilots for the new rules. Timid gets little; good fills the tank and leaves hurt but whole; greedy dies, at every star that can kill. From the killing depth, a hands-off ship is destroyed. No force or steering appears near a star that the player did not ask for, apart from gravity and buffeting. A full trip works with real input by mouse and keys, and by touch. Old saves still open. Showcase and tests follow the change.

**Out:** the cockpit's shape, words and tablet (08); new sound and damage effects (09). Leave clean hooks for both: scoop flow, depth, closing speed, heat, damage events.
