# Flying with a mouse and keyboard

Searched on 2026-12-30, for task 07. No maker publishes its defaults plainly, so most of this comes from guides and players. *Recalled* marks what nobody was found to confirm.

| Game | Mouse | Roll | Yaw | Throttle | Look round |
|---|---|---|---|---|---|
| Elite Dangerous | roll and pitch; forward is nose down (*recalled*; one wiki says the opposite) | mouse sideways | A, D | W, S | a key or middle button |
| Star Citizen | pitch and yaw | Q, E | mouse | W, S | hold Z |
| Everspace 2 | pitch and yaw | Q, E | mouse | W is forward | hold Alt |
| X4 | steers towards the pointer; farther from the middle is faster | Q, E | mouse | wheel, or Z, X | not found |
| Star Wars: Squadrons | pitch and yaw | A, D | mouse | W, S | L |

**How movement becomes stick**
- **A stick that eases back.** Elite, as players describe it: how far you moved from the middle is how hard she turns, and it "decays to zero", so hands off is centred. A "relative mouse" switch makes it turn only while the mouse moves.
- **A pointer that stays.** X4, and War Thunder's mouse joystick: leave it off the middle and she goes on turning.
- **The game flies, you point.** War Thunder's mouse aim. Easy, and not flying: its makers keep it out of simulator mode.

**What we took** (tasks 07 and 13; the mouse has changed since, see below)
- Mouse sideways turns, Q and E tilt. Four of the five put roll on keys, and a newcomer expects sideways to turn. A switch gives Elite's roll on the mouse, with A and D to yaw.
- Down is nose up, for mouse, arrows and touch, because the owner asked for a stick. Each way round has its switch.
- Pitch is quicker than yaw, and tilt quicker than both, so tilting and pulling is the best way round a star, as in Elite (*recalled*).
- The wheel and W, S are the throttle. Holding the right button looks round.
- **The stick eases back,** by about two thirds in 2 s. A simulated hand, seeing 0.2 s late and never quite exact, lined up a star 60° away:

| Eases back over | On target in | Hand movement to hold a turn |
|---|---|---|
| 0.35 s | 7.7 s | 1.4 full throws a second |
| 0.8 s | 6.2 s | 0.7 |
| 1.4 s | 5.1 s | 0.4 |
| 3 s | 4.7 s | 0.2 |
| never | 4.6 s | 0.1 |

Past a second or two it costs almost nothing, and hands off means she steadies. It is a script's hand, not a person's: "Seconds for the stick to ease back" is in the Tune drawer.

- **How far the hand moves.** The owner flew it at 260 pixels for full stick with 4% slack and found it too quick to feel heavy (2026-12-30). Now 420 pixels and a 6% dead spot: a small movement turns her less than half as fast, and full stick is as strong as before.

**The third try: she follows the hand (task 16, 2026-12-31)**

The owner found the staying stick "hard to manage with a mouse". A mouse has no middle to feel, and a stick has to be brought back to its middle. So the mouse now says *where*, not *how fast*: War Thunder's idea, with our weight. She is flown to the mark through the same stick a pilot has, no harder than it can be pushed, by somebody who never overshoots.

A simulated hand (`test/hand.js`: 0.2 s late, strokes a seventh long or short, trembling, 900 pixels of desk and then lifted) did the same things with each habit. *New* does not allow for her weight; *used* does, and knows the button that steadies her. Each figure is the middle of its tries (24 turns, 9 passes, 6 skims), on a screen 1080 high; the test prints a smaller set afresh.

| Hand | Habit | 30° | 90° | 180° | Worst run past | Hand's way, 90° | Off Saturn's edge as it goes by | Off its mark, skimming a star |
|---|---|---|---|---|---|---|---|---|
| New | **mark** | 1.9 s | 4.4 s | 8.0 s | 0.4° | 1,630 px | 9.6° | 0.8° |
| New | stick that stays | 6.7 s | 8.1 s | 11.8 s | 25° | 2,390 px | 4.1° | 2.5° |
| New | stick that springs back | 4.7 s | 11.1 s | 18.9 s | 0.3° | 5,990 px | 28° | 21° |
| Used | **mark** | 1.9 s | 4.4 s | 8.0 s | 0.4° | 1,630 px | 5.1° | 0.7° |
| Used | stick that stays | 3.2 s | 5.2 s | 8.0 s | 4.5° | 1,250 px | 3.3° | 2.2° |
| Used | stick that springs back | 7.2 s | 13.7 s | 21.1 s | 0° | 6,380 px | 30° | 27° |

- **For somebody new, the mark is best at turning and at skimming a star.** The staying stick runs 11° to 18° past as a rule.
- **It is not best at everything.** Keeping the nose on Saturn's edge as it goes by, the staying stick is closer: a stick can hold a turn, a mark has to be moved along. Practice narrows it, and does not close it. For somebody practised the stick is also as quick through half a turn, with less than half the movement.
- **The two numbers that mattered.** How far the mark may lead: under 15° long turns take many strokes, over 25° she is still turning a second and a half after the hand stops. 20° is between. (Since task 17 it is 28°: see Weight.) How promptly she follows (`follow`, 3.8 since task 17): lower feels heavier and is slower to stop; 3.4 stops her as soon as her own weight allows without running past.
- **She is still about a second after the hand:** 0.6 s after a small movement, 1.0 s after 10°, up to 1.4 s from as far as the mark can lead.
- **A trembling hand** moves nothing, because the mark is drawn along on a string of 3 pixels.
- **What the gas does to her nose it does to the mark,** or following would have made the star dive easy.
- **Down is still up.** The owner asked for that for a stick. A mark that goes up as the hand comes down may feel odd to somebody who thinks of it as a pointer; the switch is in the menu.

**Weight (task 17, 2026-12-31)**

She used to come round to a rate of turn all at once and then ever more gently, hardest at the first instant. Now her jets can push only so hard for what she weighs (`ship.pitchPush`, `yawPush`, `rollPush`), so a turn builds evenly, and is paid back: the follower goes no faster than she can still stop from (`brakeAt`).

| Yaw | Fastest | Pushed at most | A mark 1° off | 5° | 20° | 90° | 180° |
|---|---|---|---|---|---|---|---|
| Before, full tank | 32°/s | 58°/s² | 0.26 s | 0.70 | 1.42 | 3.7 | 6.6 |
| **Now, full** | 27°/s | 25, stopping 33 | 0.25 s | 0.78 | 1.67 | 4.3 | 7.7 |
| Before, empty | 32°/s | 86 | 0.17 s | 0.52 | 1.13 | 3.4 | 6.3 |
| **Now, empty** | 27°/s | 37, stopping 49 | 0.18 s | 0.60 | 1.33 | 3.9 | 7.3 |

The simulated hand with the mark, on a screen 1080 high. *Passes* are whole passes of Saturn and Jupiter, low and high, that a scripted pilot wants flown and the hand points for: a hard thing to ask, and good only for comparing.

| Hand | | 30° | 90° | 180° | Hand's way, 90° | Off Saturn's edge | Off its mark, skimming | Lost, of 192 passes |
|---|---|---|---|---|---|---|---|---|
| New | before | 1.9 s | 4.4 s | 8.0 s | 1,630 px | 9.6° | 0.78° | 88 |
| New | **now** | 2.0 s | 4.0 s | 7.4 s | 1,480 px | 9.4° | 0.73° | 65 |
| Used | before | 1.9 s | 4.4 s | 8.0 s | 1,630 px | 5.1° | 0.51° | 80 |
| Used | **now** | 2.0 s | 4.0 s | 7.4 s | 1,480 px | 5.0° | 0.47° | 81 |

- **The number that mattered was the lead.** Heavier, with the mark still leading by 20° at most, the hand lost 112 and 121 of those passes: she was always beginning to stop before the next stroke came. A heavy ship has to be told sooner. At 28° (`markLead`) the hand is quicker through a long turn than it was with the lighter ship, though the ship is slower.
- **The price of it:** put down as far as it can lead, the mark is reached 1.9 s after the hand stops, not 1.4. Up to 10° it is a second, as before.
- **Sticks** hold about as they did. She runs on 11° from a full turn to the side, where it was 9°.

**The browser.** Ask for the mouse before the screen: asking for full screen uses up the click. Right after Esc a request for the mouse fails, so ask again for a few seconds.

Sources: [Elite defaults, Frontier forum](https://forums.frontier.co.uk/threads/simple-controls-needed.299850), [Elite's mouse and relative mouse](https://steamcommunity.com/app/359320/discussions/0/485623406944545478), [Elite guide](https://www.gamepressure.com/elitedangerous/keyboard-and-mouse-controls/z3738a), [Star Citizen](https://starcitizenhelp.com/game-guides/keybinds), [Everspace 2](https://www.magicgameworld.com/?p=125590), [X4 manual](https://egosoft.com:8444/confluence/x/vAGTB) and [X4 steering](https://forum.egosoft.com/viewtopic.php?p=5242975), [Squadrons](https://www.ea.com/games/starwars/squadrons/tips-and-tricks/pc-controls-in-star-wars-squadrons), [War Thunder](https://warthunder.com/en/news/4366-wiki-article-how-the-instructor-works-en), [pointer lock, MDN](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock).
