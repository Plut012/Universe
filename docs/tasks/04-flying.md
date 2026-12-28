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

**Found while building 01–03, and yours to settle**
- **The star must fill the forward glass while you skim.** This comes first: moving toward the star is what the owner enjoyed most, and today it is hidden. There is no roll in the simulation, so in real dives the star sits 25° to 60° below the nose, or overhead, or to starboard, and the forward glass shows only rays (Sirius) or plain night (Barnard's Star). Suggested: flight eases the ship's roll until the star lies below the belly, heavily, like a ship finding its keel, and the seat pitches down a little as height falls, so the star's curved edge rides across the lower forward glass above the panel. It should feel like the ship, never like a camera trick or a fight with the stick. Bench it at Sirius, Barnard's Star and the Sun, and make it a test: through a good pilot's skim, the limb is in the forward glass most of the time.
- **Being near must not hide the way out.** The player should always be able to tell which way is up and away.
- `Flight` does not save. The ship does. Where you are, and the trip so far, must survive a reload, including a reload mid-jump or mid-dive.
- Dives run short at Alpha Centauri (about 23 s) and Barnard's Star (36 s); the aim is 40 to 90 s. Re-run the pilots after any change to handling: the timid, good and greedy outcomes must still hold.
- `view` carries no charge, so nothing outside strains before the lever. Add it if it helps the hold.
- `cabin.look` is a function whose prototype is the paint, because the stage reads `cockpit.look`. Rename one side and drop the trick.
- There is no lean-in on the chart in the cabin itself; decide whether choosing a star needs it. Small captions do not read on a phone.
- Frame time on the integrated GPU is 27 to 34 ms for cabin and space together at a 1080p window. The cheapest saving on offer: draw the outside at a lower resolution than the cabin.

**Prove:** drive the real game with real input through a full trip, by keyboard alone and by mouse alone. A trip, a tow and a flare each recover properly. No console errors, no leaks after ten jumps, frame rate reported.

**Out:** photographs, pay, parts, the card's jobs. Leave their places visibly empty.
