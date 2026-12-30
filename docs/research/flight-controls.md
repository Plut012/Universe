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

**What we took**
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

**The browser.** Ask for the mouse before the screen: asking for full screen uses up the click. Right after Esc a request for the mouse fails, so ask again for a few seconds.

Sources: [Elite defaults, Frontier forum](https://forums.frontier.co.uk/threads/simple-controls-needed.299850), [Elite's mouse and relative mouse](https://steamcommunity.com/app/359320/discussions/0/485623406944545478), [Elite guide](https://www.gamepressure.com/elitedangerous/keyboard-and-mouse-controls/z3738a), [Star Citizen](https://starcitizenhelp.com/game-guides/keybinds), [Everspace 2](https://www.magicgameworld.com/?p=125590), [X4 manual](https://egosoft.com:8444/confluence/x/vAGTB) and [X4 steering](https://forum.egosoft.com/viewtopic.php?p=5242975), [Squadrons](https://www.ea.com/games/starwars/squadrons/tips-and-tricks/pc-controls-in-star-wars-squadrons), [War Thunder](https://warthunder.com/en/news/4366-wiki-article-how-the-instructor-works-en), [pointer lock, MDN](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock).
