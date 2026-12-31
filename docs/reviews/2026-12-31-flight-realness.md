# How real is her flying?

2026-12-31, `universe` at main (a428e79). Evaluation only: nothing in the repo was changed. A `compare` review; it is here and not in `docs/reviews/` for that reason.

Tags: **[M]** measured here (scripts beside this file), **[C]** read in the code, **[S]** sourced, **[R]** recalled, **[J]** my judgement. Nobody flew anything by hand. I saw stills and ran the simulation; I heard nothing. How it feels is yours to say.

## Verdict
**The flight model has weight; the ship does not show it.** She lags, runs on, drifts, and a full tank is half again as sluggish. But the nose turns far harder than any crewed spacecraft, the start of a turn is its hardest instant, and almost nothing in the cabin reacts: no sound, no seat, no needle for turning. [J, from M and C]

## First impression (from stills, before judging)
A lovely room that the sky slides across. Between the picture at rest and the one mid-turn at 30°/s, the cabin is the same picture; only the planet moved and the medal leaned a little. [M]

## 1. What a real one would be like
A 30-ton-class crewed ship (Apollo's command and service module, fully fuelled, was about that [R]) with a drive that can cross a solar system.

**The pilot would not fire thrusters by hand. They would tell a computer what attitude or turn rate they want.**
- The Lunar Module's usual mode was rate command with attitude hold: deflect to ask for a turn rate, let go and she holds. Top rate 20°/s, deadband selectable 0.3° or 5°. A **pulse mode** gave one small shot per flick. It worked well with control power of the order of **10°/s²**; with much less, rate command overshot [S: [NASA TN D-4131](https://www.ibiblio.org/apollo/Documents/TN-D-4131%20Lunar%20Module%20Pilot%20Control%20Considerations.pdf), text extracted]. A finer 4°/s maximum existed [S, search summary: [R-567](http://www.ibiblio.org/apollo/NARA-SW/R-567-sec3-rev4.pdf)].
- The Shuttle's hand-controller rate commands in vernier mode were capped at 2°/s, with separate discrete-rate and pulse modes [S, search summary: [FCS review](https://www.ibiblio.org/apollo/Shuttle/A%20Review%20of%20the%20Space%20Shuttle%20Orbiter%20Flight%20Control%20System%20(FCS).pdf)].
- Gemini, Soyuz and Dragon likewise offer computer-held attitude and slow manual rates. [R; I found no official Soyuz or Dragon figures]
- Big craft add **gyros** (reaction or control-moment wheels): smooth and propellant-free, but weak, and they fill up and must be emptied with jets. A **gimballed main engine** steers while it burns. [R]

So **your mouse mark is the realistic control**: an attitude command flown by a computer that never overshoots. Keep it. [J]

**The drive is the invention.** At a steady 1 g, flip and burn, Earth to Saturn takes about 8 days [computed]. Ours takes under a minute. Treat main thrust and crossing as licence, and spend realism on turning, where it is cheap and felt. [J]

**Heavy things people steer** share one habit: you act, wait, and act again to stop it. A helmsman anticipates the delay and counter-steers to check the swing [S: [Helmsman](https://en.wikipedia.org/wiki/Helmsman)]. Large aircraft are judged partly by how long a bank takes to start and reach [R; MIL-F-8785C Class III]. Submarines lean, groan and answer late [R].

| Cue | Physics or convention | Ours |
|---|---|---|
| Delay, then a steady build | Physics: constant torque gives a straight ramp of rate | Delay yes; ramp no (hardest at the first instant) [C, M] |
| Must be stopped, runs on | Physics | Yes [M] |
| Bangs and thumps through the hull as jets fire | Physics; reported by crews [S, secondary: [Clavius](https://www.clavius.org/techengine.html)] | None [C] |
| Gyro whine rising with rate | Physics | None [C] |
| Pushed in the seat **only while speed or heading changes** | Physics; people sense roughly 0.01 g [S, search summary: [motion cueing](https://ntrs.nasa.gov/api/citations/20050180246/downloads/20050180246.pdf)] and well under 1°/s² of rotation [S: [study](https://link.springer.com/article/10.3758/BF03203219)] | Seat follows the throttle lever [C] |
| Loose things lag | Physics | Medal, pencil, cactus [C]. Good |
| Banking into a turn | Aeroplane convention: nothing in space does it | 3.5° of picture bank [C] |
| A top speed; engine needed to hold it | Convention | Yes [C] |
| Engine heard continuously | Partly real (through the structure) | Yes [C] |

## 2. Ours, measured
Full tank mass 1.2, empty 0.8. [M]

| Held stick, then released | Yaw full | Yaw empty | Pitch full | Roll full |
|---|---|---|---|---|
| Top rate, °/s | 32 | 32 | 43 | 63 |
| Peak angular acceleration, °/s² (at the first instant) | 58 | 86 | 79 | 116 |
| 90% of top rate, s | 1.25 | 0.83 | 1.25 | 1.25 |
| Stopped (2%), s | 1.17 | 0.77 | 1.17 | 1.17 |
| Runs on, ° | 9 | 6 | 13 | 18 |

Peak acceleration is **6 to 12 times** the LM's order of 10°/s². At a seat 3 m from the centre of mass (my assumption), full yaw is about 0.3 g sideways, arriving all at once.

| Mouse mark | 1° | 5° | 20° | 90° | 180° |
|---|---|---|---|---|---|
| Settled within 0.5°, full tank, s | 0.26 | 0.70 | 1.42 | 3.7 | 6.6 |
| Empty, s | 0.17 | 0.52 | 1.13 | 3.4 | 6.3 |

No overshoot; first visible movement in about 0.1 s. In a long turn the lever of weight is gone: full and empty differ by 0.35 s, because top rate ignores mass.

- **Course behind nose** (90° yaw at cruise, full tank): within 10° in 5.3 s, 5° in 6.2 s; with `sideGrip` 0 it is 10.4 and 13.2 s. Near low worlds and falling to a star the help is off. [M]
- **Speeding up from rest:** 63% of top speed in 4.3 s, 95% in 12.8 s (empty 2.8 and 8.5). Brakes stop her in 4.4 s (empty 3.0). Unfed engine: 95% in 23 s. [M]
- **Thrust against surface gravity:** Earth 2.3 full, 3.5 empty; Sun 1.75, 2.6. In true units the thrust is absurd (about 2,000 km/s² beside Earth), which is the licence above. [M, computed]
- **What turning costs:** nothing. 60 s of hard reversing used no fuel, no power, no heat, no hull (strain peak 0.06, hurt starts at 0.55). Full throttle burns 6% of the tank a minute. [M]
- **Hurt, battery flat, core at 0.9:** turning is identical, 1.25 s to rate. [M]
- **Bent course is free and unfelt:** `sideGrip` rotates the velocity directly, so it never reaches `felt`, the medal or any sound. [C]
- **Seat push is false at cruise:** it is `throttle * 0.25`, so you stay pressed back at top speed while `felt` reads -0.02 instead of -0.19 during the run-up. [C, M]
- **Sound while turning:** none. `ship-sound.js` never reads `turning`. The only thruster sound is the hover over a world. No thruster is visible anywhere. [C]
- **Sight of turning:** the sky, the mark and its thread, a little bank, loose things. No instrument shows turn rate. [C, M]

**Real:** momentum, drift and the winged dot, mass slowing her, attitude command, loose objects, standing still over Earth from the true ring.
**Bent well:** brakes, hover, crossing drive, port settle, settling on a far target, speed streaks.
**Feels fake or weightless (to check by hand):** silent turns; the snap at the start; seat tied to the lever; free invisible course-bending; hurt that changes nothing in the hands.

### Against the inspirations
- **Lives up to it, protect:** Elite's "sitting in your own ship" in the frame and dash; Highfleet's reach-for-it controls; the drift dot; the sky standing still when you do.
- **Gap 1:** turning has no body (Elite's bar for being in the seat; Frontier's "sense of speed, acceleration and mass" in your notes). No thump, whine, lean or rate needle.
- **Gap 2:** weight is a soft lag, not a shove that must be spent and then paid back.
- **Gap 3:** the vision asks for parts seen, heard and felt. Nothing in handling can yet be seen, heard or changed by a part.
- **One change:** make every change of rotation audible and felt.
- **Cut or postpone:** the banking into turns (try 0); any damage that pulls her to one side.

## 3. What to change, by effect for effort

### 1. Let the cabin feel the turn (most effect, small effort)
- Drive everything from angular acceleration α (change in `turning`, gas tossing left out).
- **Jets:** a dull thump through the hull when |α| first passes 8°/s², and another, softer, when she checks the turn. Loudness grows with α. No more than one per 0.25 s; none below 8°/s², so a resting hand is quiet.
- **Gyros:** a whine, silent at rest, pitch 180 to 420 Hz with rate, very low level.
- **Lean:** head shifts against α, up to 0.12 cabin units (the shake is 0.06, pointer head movement 0.42), spring speed 4, damping 0.6. One frame creak when a hard turn starts.
- **Rate needles** on the ball, as on Apollo's attitude ball [R].
- *Script:* a 20° mark gives exactly one start and one stop thump; 60 s untouched gives none; a 1° correction none.
- *You judge:* weight or clutter; whether lean makes aiming harder.
- *Ease:* no change to the path. Lean slightly moves the sight against the dash; halve it if so.

### 2. A ramp, not a snap (large effect, medium effort)
Limit angular acceleration, scaled by 1.2/mass, braking 1.3 times harder than starting, and have the mark-follower brake in time: `rate = min(top, sqrt(1.4 a × error), 2.5 × error)`. I ran a patched copy of `flight.js`, served in memory [M]:

| Full tank, yaw | Today | A | **B (suggested)** | C |
|---|---|---|---|---|
| Top rate pitch/yaw/roll, °/s | 43/32/63 | same | **34/25/50** | 25/20/40 |
| Acceleration limit, °/s² | none | 45/32/70 | **34/25/50** | 18/14/28 |
| Peak yaw acceleration | 58 | 32 | **25** | 14 |
| Stick released, runs on, ° | 9.2 | 12.0 | **9.7** | 11.0 |
| Mark 1° / 5°, s | 0.26 / 0.70 | 0.33 / 0.87 | **0.33 / 0.92** | 0.34 / 1.07 |
| Mark 20° / 90°, s | 1.42 / 3.7 | 1.67 / 4.0 | **1.82 / 4.6** | 2.30 / 5.9 |
| Overshoot | 0 | 0 | **0** | 0 |

B halves the shove and keeps the mouse's no-overshoot. **It does trade some ease: a quarter-turn takes 0.9 s longer.** It is still 2.5 times the LM's control power, which I think is right for a game [J].
- *Script:* peak α ≤ limit; overshoot < 0.5°; `test/hand.js` 30°, 90° and pass figures no more than 25% worse (**not run by me**).
- *You judge:* heavy or merely slow. Put `accel` in the Tune drawer.
- *Ease:* risk in passes, where the mark is already weakest.

### 3. Seat push from real acceleration (small effort)
`pressed.target` from `felt` (back = up to 0.35, side likewise), keeping a trace (0.05) with the throttle open. Add 0.5 s for the engine to come up, with a thud at ignition and cut-off.
- *Script:* push at least 0.25 one second after full throttle, under 0.08 at cruise, forward under brakes.
- *You judge:* does "letting go" at top speed read as arriving, or as the engine failing?
- *Ease:* none, though the delay slightly softens the throttle.

### 4. Make course-bending something she does (small effort)
Keep `sideGrip` 2. Add its acceleration to `felt`, and give it a side-jet hiss scaled to it. The medal then swings out and you hear why she comes round. *Script:* `felt[0]` non-zero and hiss on only while course and nose differ. *Ease:* none.

### 5. Later: hurt you can feel
Past "a cable arcs", turn acceleration ×0.75 (not top rate, never one-sided), and one quad's thump goes missing. *Script:* settle time up, overshoot still 0. *Ease:* real, at the worst moment; try last.

### Leave alone
The mouse mark, `follow`, `markLead` 20°, `markSlack`; down is up; momentum and the winged dot; standing still over Earth; no nose-steering near stars or worlds; the crossing drive's licence; `fuelMass` (already a 50% difference in spin-up). **Do not charge fuel for ordinary turning**: it adds chores and risks a tow. Real jets use propellant; this is a bend worth keeping.

## 4. Parts
**What `parts` can say today** [C]: `multiplies` on `tuning.ship` numbers read through `ship.number()`, which covers jump range, charge draw, cooling and the stabiliser. It **cannot** touch mass (`ship.mass` reads tuning directly), burn or scoop, anything in `tuning.flight` or `world`, or grant an ability, sound or look. The left wall has a **`filters` bay with no entry in `PARTS`: fitting that id would throw.** Missing: `adds` (mass, inertia), flight and world multipliers, `grants` (a named ability), `looks` and `voice`, one part per slot.

Numbers are first guesses [J].

| Slot | Options and trade | Numbers | First flight: see, hear, feel |
|---|---|---|---|
| **Drive coil** (ring round the jump core) | *Long coil:* farther, hungrier, heavy. *Snap coil:* quick to charge, hot, shorter | range 9→12, draw ×1.15, mass +0.05; or charge 5→3 s, charge heat ×2, range 8 | Fatter copper ring; deeper or quicker rising note; lamps dip harder |
| **Attitude** (today's gyro bay) | *Big gyros:* quiet, fine, can **hold her on what is below** during a pass; draw power, fill up after long hard turning. *Jet quads:* snappy, loud, work with a flat battery, burn a little fuel | gyros: accel ×0.8, steadying ×1.25, draw +0.1; jets: accel ×1.4, burn 0.0003 per thump | Spinning drum and a whine, or brass valves and sharper bangs; a gyro-full lamp; quad nozzles on the wing tip puffing |
| **Cooling fins** | *Wide fins:* cool more, more to swing and to break. *Folding radiator:* a lever: out cools twice as fast but she turns like a barge and it strips in gas | cooling ×1.5, roll accel ×0.85; folding ×2 out | Fins visibly longer outside, slower roll; a motor grinding them out, red glow spreading |
| **Camera filters** | *Night glass:* records dark ground. *Long lens:* records from higher, needs her steadier | world: `recordFrom` 2.5→3.5, shake penalty ×2; dark patches count | Filter wheel clunks; film shows the night side; bead ring fills from higher up |
| **Engine** (missing) | *Big chamber:* hard shove, thirsty, slow to light. *Fine drive:* gentle, sips | thrust ×1.35, burn ×1.8, spool 0.8 s; or ×0.8, ×0.5 | Gauge face changes; lower, rougher note; seat push you notice |
| **Tank** (missing) | *Long tank:* more jumps, sluggish full. *Armoured tank:* less fuel, takes ice | capacity ×1.6 with `fuelMass` to match; or ×0.8, ice damage ×0.6 | New marks on the fuel dial; heavier ramp when full |

Mount engine and tank outside, where the left window already looks, so the four wall bays stay.

## 5. Ships
Causes first: acceleration is thrust over mass; turning is torque (jet size × arm) over mass spread out. A long ship is slow to pitch and yaw but can still roll.

| | **Tender** (today) | **Courier**: short, light, jets wide | **Surveyor**: long, big tank | **Diver**: shield and engine |
|---|---|---|---|---|
| Mass (dry) | 1 | 0.6 | 1.7 | 1.4 |
| Turn acceleration pitch/yaw | 1 | 1.6 | 0.55 | 0.75 |
| Roll acceleration | 1 | 1.7 | 0.8 | 0.7 |
| Top turn rate | 1 | 1.2 | 0.75 | 0.85 |
| Main push ÷ mass | 1 | 1.35 | 0.7 | 1.0 |
| Range / tank | 1 | 0.7 | 1.7 | 0.9 |
| Heat it sheds | 1 | 0.7 | 1.0 | 1.6 |
| Thrown about by gas | 1 | 1.5 | 0.9 | 0.6 |
| Window | wide | small bubble, high | great, with room below | slits, thick |
| Sound | thumps, hum | sharp cracks, high whine | slow deep thuds, long creaks | muffled, engine-heavy |

- **Courier:** you miss the big window and her steadiness.
- **Surveyor:** you miss answering quickly; passes must be planned.
- **Diver:** you miss the view, which is what you went there for.
- **Buys no safety:** the depth that kills, the surface, ice and the harm order are the same for all. The Diver lasts longer in heat, not deeper.
- **Same in every ship:** the mark stops without overshoot; lead and mouse travel; down is up; first movement within 0.15 s; a 1° correction under 0.5 s; keys, Tab, winged dot, the meaning and order of gauges and lamps. A script can fly all ships through these.

## 6. What to do first
1. Thumps, whine, lean. A sound switch for A against B. Fly the same three turns.
2. Acceleration slider at today, then B. Fly Saturn's edge with each.
3. Seat push and engine thud.
4. Side-jet hiss for the course.
5. One real choice: gyros against jets, fitted by a button on the showcase, before any shop.

**A or B, a minute each:** (1) turns silent, or with thumps; (2) B's ramp, or today's; (3) bank 7 or 0 (slider exists).

## Questions for you
1. Should every correction be heard as a jet, or small ones be quiet gyros and only big ones bang?
2. Is a quarter-turn taking 4.6 s instead of 3.7 s a fair price for weight?
3. At top speed with the throttle open, should the seat let go (true) or keep pressing (today)?
4. Which second ship would you save for: the quick Courier or the far-going Surveyor?

## Not checked
Anything by ear or hand; a real graphics card; B with the simulated hand, in passes or star skims; the thump, lean and seat numbers (untried); Soyuz, Dragon, Gemini, gyro, ship and submarine handling beyond the tags above; ship and part numbers in play.

## Files
`measure.html`, `measured.txt`, `trial.html`, `trial.txt`, `look.html`, `1-berth.png` to `6-hurt.png`, run with `python3 run.py <page>` (port 8240 and up, its own headless Chrome).
