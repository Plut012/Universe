# 04 Flying it

**Goal.** The real game. Someone who has never seen it goes from the Sun to a star, skims it and comes home, without being told how outside the cabin.

**Read:** `docs/vision.md`, `conventions.md`, tasks 01–03 and their code.

**Build**
- `index.html` at the project root and `src/game.js`: ship, flight, space and cabin together. `./run.sh` opens the game; `./run.sh --showcase` opens the showcase.
- **Handling:** heavy, smooth, some drift. Easy to fly, hard to fly beautifully. Mouse, keyboard and touch. Steering must not fight clicking on controls, and looking left and right must be natural mid-dive.
- **The whole trip:** choose, line up (needle and a gentle settle when close), charge, hold while it strains, pull, arrive, dive, skim, pull away, cool, go home. Tow and safety trip included.
- **First minute:** no tutorial screens. One lit choice at a time, a placard or typed card in the cabin naming the next step, and lamps that draw the eye.
- **Sound, from the simulation:** drive hum and strain, sagging pitch when power sags, gas over the hull, creaks, relays, the quiet after a jump. On after the first click, with a switch. Never shrill, never a constant alarm.
- **Tune drawer** for the feel numbers, and the game saved in the browser between visits, with a way to start over.

**Prove:** drive the real game with real input through a full trip, by keyboard alone and by mouse alone. A trip, a tow and a flare each recover properly. No console errors, no leaks after ten jumps, frame rate reported.

**Out:** photographs, pay, parts, the card's jobs. Leave their places visibly empty.
