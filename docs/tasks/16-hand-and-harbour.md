# 16 The hand, the pointer and the harbour

**Goal.** In the first minute, someone who has never flown her points her where they want, works a switch with the mouse, and leaves Earth, without once wondering what she is doing.

**Read:** `docs/vision.md`, the last playtest in `docs/inspiration/notes.md`, `conventions.md`, `docs/research/flight-controls.md`, `docs/research/cockpit-and-controls.md`, `src/pilot.js`, `src/aboard.js`, `src/controls/hands.js`, `src/world/flight.js`.

**1. She follows your hand (the new default for the mouse)**
- The mouse moves a mark on the glass: where you want the nose. She comes round to it, heavy, and stops there. Hand still: she finishes the turn and settles. There is no middle to find.
- It keeps the owner's way up: mouse down, nose up. The menu's flip still works.
- Weight is in how she comes round: slow to start, no snap, a clean stop with next to no overshoot. The mark can lead her only so far, so a long turn is a few easy strokes and never runs out of desk.
- Small movements are small and exact: putting the ring on a star must be easy. A trembling hand moves nothing.
- The mark is plain to see while it leads and gone when she has caught it. It must not be mistaken for the winged dot or the target.
- Gusts, gravity and harm still push her about; the mark does not hide them.
- The two sticks already there stay in the menu: one choice of three, not a pile of switches. Keys, touch and tilt (A, D) keep working.
- The aim help for a target must still never fight the hand.

**2. Tab frees the hand**
- Tab: the mouse leaves the controls at once, she steadies, flies on, and a pointer appears. Tab again, or a click on the open glass: back to flying, with no twitch. It must be plain at a glance which of the two you are in.
- Held rather than tapped, it frees the hand only while held.
- The pointer belongs to this ship: small, quiet, warm, mid-century, made of the same light as the sight or of brass; drawn by us, never the system arrow. It changes subtly over something that can be worked, and that thing answers with its own soft glow. No words.
- Everything that can be worked can be clicked, dragged or wheeled with it: throttle, switches, lever, feed, tablet, side bays, film and book.
- The tablet uses the same pointer: raising it with T frees the hand, setting a star gives the mouse back. One idea, not two.
- Keep the browser's hold on the mouse throughout, so nothing pauses and nothing is asked for again. Keyboard-only players still need a way to step through the controls.
- The tablet offers one hint about Tab, once, at a moment it is useful.

**3. A harbour that stands still**
- You begin, and make port, in the one place where a ship truly stands still over Earth: the geostationary ring, about 5.6 radii up. Earth hangs steady in the window, large enough to be home, and touching the stick or the throttle never sets it swinging.
- Leaving is: point, open the throttle, go. Coming home must be no harder than now. Repair, filling, the log and saved games all still work; an old save in the low berth wakes in the new one.
- High over a world her thrusters hold her against its weak pull: throttle shut and slow, she stays where she is. Lower, the pull beats them and gravity is as it is now, growing as she sinks. Model it as thrusters that can only push so hard, not as gravity switched off, and only when they are not needed to change a pass. Stars stay as they are.
- She can always tell she is being pulled before it matters.

**Not in this task:** the star dive's feel, new instruments, selling.

**Prove**
- A simulated hand with a person's faults (0.2 s late, coarse, trembling, now and then lifted off the desk) does the same things with all three mouse habits: turn 30, 90 and 180 degrees to a star and stop inside the ring, follow Saturn's edge, skim a star. Report time, overshoot and hand travel. The new default must be clearly best for a beginner, or say so.
- Hands off after any movement, she is still within about a second and stays still.
- From a new game: hands off for five minutes, Earth has not moved in the window. One touch of the stick: only the nose moves.
- A script that plays from a new game with mouse and Tab alone, never a key but Tab, crosses to a planet, passes it and comes home.
- Tab, T, Esc, P, losing focus and clicks at every awkward moment never leave the mouse in the wrong mode.
- Pictures of both modes, and of the pointer at rest and over a control. Frame time no worse.
