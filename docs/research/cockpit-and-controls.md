# The cockpit and the controls

2026-12-30. A proposal; no code was changed. Builds on `flight-controls.md`. Nobody flew anything for this: the evidence is the screenshots, the code and arithmetic. The owner said only "the cockpit ui and controls are bad", so **every "why" below is inference** [I], with how sure I am.

Tags: [R] read in the repository, [S] search summary, [M] memory, [I] inference. Figures are for 1280×720 (camera 45° high, 73° wide, focal length 869 px). Turn figures are from my own simulation of `pilot.js` and `flight.js`, full tank (mass 1.2).

## 1. Diagnosis

### Controls, worst first

**C1. She goes on turning long after your hand stops.** *Very sure of the numbers, fairly sure it is the main complaint.*
The mouse pushes a virtual stick that eases back with `stickRest` 2 s (`pilot.js`, `update`). Hands off after holding the stick over:

| Stick held at | Mouse travel | She turns on, yaw | Still turning for |
|---|---|---|---|
| full | 420 px | 58° | 4.5 s |
| half | 210 px | 19° | 3.2 s |
| quarter | 105 px | 5° | 1.7 s |

Pitch is about a third more. The jump window is 4° (`alignedDegrees`). The aim help, which would catch her, counts the hand as still pushing until the stick falls below 0.125 (`#aim`), 2.7 s after a full push. To stop, the pilot has to push the mouse the other way by an amount they cannot feel.

**C2. It is a stick that neither holds nor stops.** *Sure of the behaviour.* Holding a full turn means pushing the mouse about 210 px every second, so the desk runs out; a half turn takes 6.3 s in yaw. A joystick, which the owner asked for, stays where you put it. The test in `flight-controls.md` used a script that corrects perfectly, which is probably why it scored the easing stick well [I].

**C3. Small movements do nearly nothing, then add up.** *Sure of numbers, less sure it bothers.* Yaw rate by mouse travel: 30 px 0.1°/s, 50 px 0.8°/s, 100 px 3°/s, 210 px 11°/s, 420 px 31°/s (`stickSlack` 0.06, power 1.35).

**C4. You cannot tell how fast you are going.** *Very sure it is missing.* No instrument forward, left or right shows speed (`forward.js`, `left.js`, `right.js`). The throttle shows what was asked, not what she does. Nor is there height or closing speed near a star or planet, so the pass is flown on the window alone.

**C5. The course lags the nose a long way.** *Sure of numbers; some drift is wanted.* Time constant `topSpeed`/(`thrust`/mass) = 4.3 s. After a 90° turn the course is within 45° at 3 s, 10° at 8 s, 5° at 11 s. At 20% throttle it is twice as slow.

**C6. The crossing drive is a blind, timed trick.** *Fairly sure.* The same lever now means a speed from 0.1 to 75 radii a second, exponential (`#crossOver`): one wheel notch is ×1.7, and W sweeps the whole 750-fold range in 1.3 s. No speed or distance is shown. The hoop only starts closing 12 s out (`sight.js`, `seconds / 12`). Dropping out does not move the throttle, so a crossing setting becomes a manoeuvring one. Overshoot can destroy her.

**C7. No sense of which way is down.** *Fairly sure.* Roll is Q and E only, and nothing shows how she lies to a body once it leaves the glass. The arrow finds a target or a star you need, not the planet under you.

**Keys.** A jump takes T, click, C, Space; a planet F, throttle, F: reasonable. But A and D duplicate the mouse while roll sits off on Q and E.

### Layout, worst first

**L1. Two bolted mullions stand in the middle of the view.** *Sure.* They cross the glass about 14° left and right of the nose (`shell.js`, `pane()`; `saturn-pass.png` shows them cutting across the scene). The clear middle pane is about 31% of the screen's width at mid height.

**L2. The nose is near the top.** *Sure of geometry.* `seatDegrees` 9 puts the ring 24% from the top. You see 10° above where you are going and 24° below. Pull up and you fly into what you cannot see; the winged dot, hidden when off glass, is lost sooner. Done for the star dive (`shell.js`).

**L3. The dash answers only "am I alive?"** *Fairly sure.* Fuel, heat and hull take the middle, the best seat in the house, while they rarely change. Speed, course and height have none. In all the dash has about 15 things to read or work, many tiny.

**L4. The same things are shown twice.** *Sure.* Heat, fuel and hull are forward and again on the left (skin, core, fuel glass, SOUND).

**L5. Text on the glass.** *Fairly sure.* The hint sheet covers the lower left of the window (`saturn-pass.png`, `ui-tablet.png`, `phone.png`). The owner dislikes explaining text in the cockpit.

**Glass today: 48%** of the screen (blue-sky pixels in `ui-setup.png`, side slivers included).

### Keep
The seat and the wrap-round room; the amber fuel glass and its "way home" marker; the big red lever and the T-handle; dials with real needles; the reflector sight with no words; the winged dot; the film beads; the slim dash; three looks; momentum; the spin-up weight (`turnSeconds` 0.45); the star's danger; the loose medal.

## 2. Comparison

| | Instruments against the view | Mouse and flight | Speed | Worth taking |
|---|---|---|---|---|
| Elite Dangerous | low centre; radar in middle, speed beside it [S][M] | eased or relative stick [R]; assist off keeps drift [S] | bar with throttle pin and blue best-turn band [S] | asked and actual speed together; approach by the seconds timer [S] |
| Star Citizen | much on the glass [M] | virtual stick or relative mode; coupled/decoupled [S] | wheel sets a speed limit [S] | the wheel as a set speed |
| No Man's Sky | sparse HUD [M] | free cursor; players report it is hard to stop turning [S] | on HUD [M] | a warning about C1 |
| Outer Wilds | diegetic ship [S] | thrust in all directions, one key matches velocity [S][M] | relative speed on the marker [M] | speed shown *relative to the thing* |
| House of the Dying Sun | very spare [M] | mouse aims, keys thrust, brake, roll [S] | minimal [M] | few keys, visible drift [S] |
| Highfleet | physical knobs and levers [S] | not a first-person flight model [S][M] | analog [M] | touchable parts; its slow dial tuning is criticised [S] |
| Freelancer, Everspace 2 | HUD over a clear view [M] | point to steer [S]; Everspace dead zone complaints [S] | number near reticle [M] | show the stick on the glass |
| Apollo LM | window first; attitude ball at each station [S]; landing scale etched on the window [S] | rate command, holds attitude when let go [S] | altitude and rate tapes [M] | a ball for attitude; letting go stops rotation |
| Glider | most used instruments highest [S] | stick holds by hand [M] | airspeed dial [M] | a yarn on the canopy shows slip without looking down [S] |

Sources: [Elite HUD guide](https://primagames.com/?p=31456), [Elite approach timing](https://forums.frontier.co.uk/goto/post?id=5691428), [Star Citizen keybinds](https://starcitizen.tools/Keybinds), [Star Citizen options](https://starcitizen.tools/Game_Options), [NMS players](https://steamcommunity.com/app/275850/discussions/0/1762482479184534333/?l=greek), [Outer Wilds tips](https://docs.google.com/document/d/1NUiGkgMluaKiBLGc03Fz-Qdsm3OFBN-Pr_rCaVaPykc/export?format=pdf), [Dying Sun](https://pcgamer.com/house-of-the-dying-sun-is-the-stylish-child-of-homeworld-and-battlestar), [Highfleet review](https://www.pcgamer.com/highfleet-review/), [Freelancer manual](https://download.wcnews.com/files/manuals/Freelancer%20-%20Manual.pdf), [Everspace 2](https://www.gog.com/forum/everspace_2/controlling_the_ship), [LM attitude control](https://collaborate.princeton.edu/en/publications/manual-attitude-control-of-the-lunar-module/), [LM window scale](https://apollo11space.com/what-is-the-grid-pattern-in-the-lunar-modules-window-understanding-the-landing-point-designator-lpd), [FDAI](https://www.righto.com/2025/06/), [soaring panel thread](https://groups.google.com/g/rec.aviation.soaring/c/wCCIJQIJByo), [yaw string](https://en.wikipedia.org/wiki/Yaw_string).

## 3. The forward cockpit

One wide pane, the nose a third of the way down, and a dash ordered *fly in the middle, survive beside it, hands at the ends*.

```
+------------------------------------------------------------------------------+
|\                                                                            /|
| \                      (one pane, no mullions)                             / |
|  |                                                                        |  |
|  |                               (  +  )  ring; stick dot inside          |  |
|  |                          -o-  true course        <> SATURN             |  |
|  |                                                                        |  |
|  |                                                                        |  |
|  |                                                                        |  |
|  |                              lip                                   [O] |  |
|--+------------------------------------------------------------------------+--|
| | THROTTLE |  HEAT     |   SPEED    |   BALL    |  FUEL ======    | DRIVE  | |
| |  T-bar   |  (dial)   | (big dial, | (where    |  ^home          | [|||]  | |
| | [cross]  |  hull     |  asked +   |  down is, |                 |  red   | |
| |          |  (small)  |  actual)   |  height)  |                 | lever  | |
+------------------------------------------------------------------------------+
   left hand                      glance here                      right hand
```
[O] is the tablet's lens; its sheet rises at the left as today.

| Shown | How |
|---|---|
| Speed | New big dial: thick needle actual, thin needle asked. While crossing, the card flips to **seconds to arrive**, with a painted 7 to 12 s band; the needle tracks what the pilot does, nothing slows her |
| Course | Glass: winged dot (as now), plus the stick as a small dot inside the ring |
| Down and height | New ball, in the mid-century manner: the nearest body painted on it, a height needle round the rim. Dead and centred in open space |
| Fuel | The same glass and home marker, shorter, right of centre |
| Heat | Dial, keeps both needles; lamp as now |
| Hull | Small dial under heat; lamp as now |
| Crossing drive | Switch at the throttle, lamp as now; the speed card shows which scale the lever means |
| Jump drive | Charge glass and the three lock lamps merged into one three-part window beside the lever: chosen, lined up, charged |

**Removed or moved:** both mullions; the brass turn-pointers (touch only); duplicate fuel glass and SOUND dial on the left; permanent hint text on the glass (the lens pulses; at most the hint's title shows).

**Views.** Left is *why the ship is as she is*: heat detail, power, strain, cooling, stabiliser, parts, wing. Right is *what you have done*: log, photographs, camera, clock. Neither is needed to fly.

**Glass:** 48% today, about **60%** after [I: adds back the mullions (about 5%) and half of each side frame (about 6%)]. The dash keeps its 25% of the height. `seatDegrees` 9 → 3 puts the nose about 37% from the top: 16° seen above it, 18° below. Check the star dive still reads.

**A second ship** fills the same roles (throttle, heat, hull, speed, ball, fuel, drive, sight) from a data sheet: positions, instrument style, pane outlines, seat angle, flight numbers. A military ship might have slit glass, tape gauges and quick turns; a mid-century one a great window and slow ones. Keys never change.

*Alternatives:* speed as a mark on the glass (cheaper, but instruments on glass lose the dash); keep the mullions thin and farther out at ±25°.

## 4. The controls

| Input | Today | Proposed |
|---|---|---|
| Mouse | stick that eases back | **stick that stays**; near the middle it catches and centres |
| Left button (flying) | nothing | centre the stick |
| Wheel | throttle; brake below shut | same; half-size notches while crossing |
| Right button, held | look round | same |
| W, S, S held | throttle, brake | same |
| A, D | turn (repeats the mouse) | **tilt** |
| Q, E | tilt | **look left, right** (tap stays, hold glances) |
| 1, 2, 3 | look | still work, unlisted |
| Arrows | stick without mouse | same (they still turn her) |
| F, C, Space, H, T, 0, Z, X, M, P, Esc | as README | same |

So the flying hand stays on WASD, Q, E, F and Space. The switch that gives roll on the mouse stays.

| Tuning or function | Now | Proposed | Expected effect |
|---|---|---|---|
| `flight.stickRest` (`Pilot.update`) | 2 s | no easing outside the catch | turns hold; no desk running out |
| new `flight.stickCatch` | none | 0.12 of travel; if the mouse rests there 0.2 s, centre over 0.2 s | finding straight ahead needs no skill |
| `flight.stickReach` | 420 px | 0.45 × window height (about 320 px at 720, 490 at 1080) | same feel on any screen; retune by feel |
| `stickSlack`, power 1.35 | 0.06, 1.35 | 0.06, 1.5 | fine aim, same full turn |
| `flight.turnSeconds` | 0.45 | keep | weight: 90% of full rate in 1.3 s, stops in about 0.75 s |
| `pitchRate`, `yawRate` | 43°/s, 31°/s | keep | |
| `rollRate` | 86°/s | 63°/s (1.1) | less twitchy now it is on A, D |
| new `flight.sideGrip` (`#cruise`) | 1 | 2 on the velocity across the nose, engine open, only far from a star (fade with `helpHeight`, as `clear` does) | 90° turn within 5° in about 6 s, not 11; coasting and the dive unchanged |
| `#crossOver` / `cross(false)` | throttle stays | the lever returns to where manoeuvring left it, visibly | no leap after dropping out |
| hoop (`sight.js`) | `seconds / 12` | closes from 30 s on a log scale | time to react |
| aim help (`settle`) | only when hand below 0.125 | keep; a centred stick now reaches it at once | lining up finishes itself far out |

**Release stops her.** With a stick that stays, a centred stick stops rotation in under a second. That is the answer to C1.

**Roll and coming round with no horizon.** The ball first. Then one optional assist, **hold her belly to it**: low over a body, with A and D untouched for a second, she rolls slowly (about 15°/s) until it is underneath. It earns its place because it keeps what you circle in view and makes "pull to go round" always true. It never touches pitch, yaw or speed, so nothing slows or saves her. Menu switch; off in open space.

**Drift** stays, smaller under power and whole when coasting. No "assist off" toggle yet: shutting the throttle is one.

**Crossing drive:** stays manual. Show the seconds, give finer notches, restore the throttle. F stays the only way out.

*Alternatives:* relative mouse (turns only while moving; stops dead but has no joystick and little weight); a shorter `stickRest` of 0.35 s (one number, cuts the overrun from 58° to 22°, but holding a turn gets six times harder).

## 5. Order of work

★ = most effect for least work.

| Step | A script can prove | Only the owner can judge |
|---|---|---|
| 1 ★ Stick stays, catch, click to centre; stick dot on glass | overrun after centring under 3° (today 58°); a held stick holds; rest in the catch reaches zero | does it feel like flying |
| 2 ★ Remove mullions, `seatDegrees` 3 | share of sky pixels at least 58%; nose 35 to 40% down; nothing covers lettering | does the dive still feel right; is it still a ship |
| 3 ★ `sideGrip` | course times after a 90° turn; coasting and orbit tests unchanged | heavy enough |
| 4 Speed dial | needle matches `velocity` and the crossing's seconds | readable at a glance |
| 5 Crossing: notches, throttle restore, hoop | throttle after drop; a script arrives using only the dial | is arriving fun |
| 6 Keys moved; drive window; duplicates removed; hint title only | each key works; refusals light the right part | calmer or not |
| 7 Ball, then belly hold | ball points at the body; hold reaches level and leaves pitch, yaw alone | oriented on a Saturn pass; on by default |
| 8 Cockpit as data | current ship renders the same from data | wait for the second ship |

Step 1 will need the tests' simulated hand changed: make it react late and move coarsely (I did not read those tests).

## 6. Questions for the owner

1. When it felt bad, was it mostly **not stopping where you meant**, **too slow**, or **not knowing what she was doing**?
2. Let go of the mouse: should she keep turning as you set her (joystick held), or stop?
3. Mouse or trackpad, and how big a screen?
4. Is the star dive's view under the nose precious, or may the window move up to show more ahead?

## 7. What I could not verify

- Nothing was flown or run in a browser.
- Why the owner dislikes it: every "why" is a guess, strongest for C1, weakest for the ranking of the layout faults.
- Glass: 48% is a rough colour count, 60% an estimate.
- Instrument positions in other games are mostly memory. Nothing solid turned up on Highfleet's flying, Dying Sun's panel, Outer Wilds' readouts or anyone's current defaults. Real cockpits come from thin summaries; no drawing was opened.
- Small screens beyond `phone.png` were not studied.

## 8. Checked afterwards
By the session that asked for this, with its own runs. Where this and the text above differ, this holds.
- **C1 confirmed:** from a full yaw, hands off, she turns on another 57° over 4.5 s. A shorter `stickRest` helps less than it seems: 25° at 0.5 s, 18° at 0.25 s.
- **C5 confirmed:** after a 90° turn at full throttle her course is within 10° at 7.9 s and within 5° at 10.4 s.
- **`sideGrip` has a price.** Taking sideways speed away as a brake would costs most of her speed: one try turned 1.33 radii a second into 0.54. It must bend her course, not brake it, or it breaks "nothing slows her".
- **Removing the mullions is right, but the glass gains little:** 53% to 55% by the cabin's own test of what is glass (`glassShows`), not 48% to 60%. The gain is an unbroken middle. More glass means moving the side walls and porthole too.
- **Do not lower the nose to 3°.** Mocked up on the Saturn pass, it hides much of what is below, which is what a pass is flown by, and the edge is already in view only about 40% of the time. Keep 9°.
- **A stick that stays is not settled.** The complaint is most likely that she does not stop; a stick that stays never stops until it is centred. It needs its position shown on the glass, and the owner's hand to choose. Offer both in the menu for one playtest.
- **Not raised above:** the dash's cream plates are the brightest thing on the screen, under a dark sky, and pull the eye down.
