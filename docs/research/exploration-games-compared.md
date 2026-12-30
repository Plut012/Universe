# How other space games make exploration work
Research date: 2026-12-30. Research only. Companion to `exploration-game-design.md`, which already covers Outer Wilds' curiosity design, Dredge, Sunless Sea and photography games.

**Claim tags:** **[S]** search-result summary only · **[M]** my memory, unchecked · **[I]** my inference or proposal. There are **no [R] claims**: two hosts (`elite-dangerous.fandom.com`, `steamcommunity.com`) did not resolve under this session's network settings, the fetch tool said to stop trying sites, and I did. Treat every [S] as unconfirmed, and check any number before building on it.

## 1. What should most change our design

1. **The thing we lack is Elite's middle.** Elite is: arrive at a star, find out what is there, fly to some of it, bring the record home [M]. We have the arrival and the way home. [I] Add bodies to go to and a reason to choose between them.
2. **Don't copy Elite's Full Spectrum Scanner (FSS).** It is the sit-still tuning task you already rejected, and some players call it a chore done in every system, with no decision in it [S] https://forums.frontier.co.uk/goto/post?id=8335113 . Others like it [S] https://forums.frontier.co.uk/goto/post?id=8336826 . [I] Let the ship report what is there by itself, and make *confirming* it a matter of flying.
3. **Sameness comes from repeated templates, not from small size.** Starfield's repeated outposts [S] https://pcgamer.com/starfields-down-to-mixed-reviews-on-steam-while-the-community-laments-the-magic-is-just-missing-from-starfield and No Man's Sky's look-alike planets [S] https://digitaltrends.com/gaming/no-mans-sky-review are the recurring complaints. A former Starfield designer says about two dozen systems would have served exploration better than the huge galaxy [S] https://www.gamesradar.com/former-starfield-lead-agrees-the-space-rpg-couldve-focused-more-on-fewer-planets-and-exploration-didnt-come-through-as-well-as-a-result-of-its-scope . [I] We have 45 stars within 16 light-years (old vision). That is few enough to make each one by hand.
4. **Real planets cannot carry the game alone.** Some nearby stars have confirmed planets (Barnard's Star has four [S] https://www.dlr.de/en/wr/about-us/departments-1/extrasolar-planets-and-atmospheres/news-from-our-department-epa/barnards-star-actually-hosts-four-planets ; Proxima and Teegarden's Star have some too [S] https://wikiwand.com/en/articles/List_of_nearest_exoplanets ). Many have none known, and what any of them looks like is unknown [M]. [I] We need a clearly marked invented layer. **This is your decision to make**, since the old vision says never show invented detail as real.
5. **What makes a ship feel like a different ship is view, sound and handling.** Explorers praise the Asp's canopy first [S] https://elitedangerous.com/equipment/starships/asp-explorer and advise choosing by view, sound and handling [S] https://forums.frontier.co.uk/threads/ship-presentation-the-asp-explorer.598135/latest ; a complaint is that all Elite ships run the same cockpit software [S] (thin: one thread, https://steamcommunity.com/app/359320/discussions/0/2248929785822015720/ ).
6. **Unsold data is a ready-made source of tension.** In Elite, destruction loses unsold exploration data [S] https://forums.frontier.co.uk/goto/post?id=8006293 . It fits what we already do with plates.

## 2. Comparison

| Game | Finds things by | Confirms by | Invented vs real | What exploring pays | Main staleness complaint | Evidence |
|---|---|---|---|---|---|---|
| Elite Dangerous | One-button pulse, then a tuning screen | Fly there, fire probes | Catalogue stars plus generated galaxy, blended | Credits for data, first-finder bonus, lost on death | Same scan routine everywhere | Medium |
| No Man's Sky | Seen from space, scanner | Land, point scanner | All invented | Small upload fees; money mostly elsewhere [I] | Planets from the same templates | Thin |
| Outer Wilds | Sight, sound (signalscope), rumours | Go there on foot or ship | All invented | Nothing but knowledge | Little replay once solved [M] | Medium |
| SpaceEngine | Search, map, click | Look | Real plus generated; naming hints which | No economy | Nothing to do [M] | Thin |
| Noctis | Looking out, pick a star | Fly, land | All invented | Nothing; you name things | Not found | Very thin |
| Kerbal | Map, telescopes, contracts | Fly, land, run experiment | Invented system | Science and funds | Repeating experiments | Medium, old forums |
| Starfield | Menu star map, orbit scan | Land, walk, hand scanner | Invented; few real nearby stars [M] | Survey data sold | Repeated outposts, menu travel | Medium |
| Starsector | Sensors, ping | Fly there, survey | All invented | Survey data is a trade good | Not found | Thin |

## 3. Notes per game

### Elite Dangerous
Exploration rebuilt in update 3.3, December 2018 [S] https://steamcommunity.com/games/elitedangerous/announcements/detail/1711828601535410336

**First five minutes** (order [M], parts [S]):
1. Drop out of the jump facing the star; turn away, scoop if needed.
2. Hold one button (the "honk"). The system's bodies now exist for you [S] https://crewman6elitedangerous.blogspot.com/2025/04/elite-dangerous-scanning-guide-by-grok.html (weak: AI-written blog).
3. Throttle down, open the FSS, tune across a signal band, zoom on each blob to identify it [M].
4. Pick a body worth money, supercruise to it.
5. Aim and fire mapping probes; gravity bends them round the far side, and using few earns a bonus [S] https://www.pcgamer.com/im-really-into-probing-planets-in-elite-dangerous

**Detect, approach, confirm:** pulse is a button; identify is a minigame; approach is flying; mapping is a light aiming game. On foot, biological sampling came with Odyssey (2021) [M].

**The 50th system:** players report views and the long shot at something rare [S] https://forums.frontier.co.uk/threads/why-do-people-explore.535239 , personal checklists [S] https://forums.frontier.co.uk/threads/what-motivates-an-elite-v-explorer-to-keep-exploring.619558 . Stale: the mandatory scan routine [S] (above). Long supercruise legs are a joke in themselves: one outpost is about an hour and a half out [S] https://www.pcgamer.com/i-survived-elites-most-gruelling-and-boring-rite-of-passage

**Real and invented:** about 160,000 catalogue star systems, the rest generated [S] https://www.space.com/31366-elite-dangerous-stellar-forge-interview.html ; Hipparcos and Gliese seed them [S] https://80.lv/articles/generating-the-universe-in-elite-dangerous/ . I found no sign the game marks which is which [I]. Some catalogue stars come out wrong [S] https://forums.frontier.co.uk/goto/post?id=5935112

**Pay:** data sold to Universal Cartographics [S] https://forums.frontier.co.uk/goto/post?id=8006293 ; separate "first discovered" and "first mapped" credit [S] https://elite-dangerous.fandom.com/wiki/Explorer . Forum opinion is that cartography pays less than trading or mining, and that biological sampling pays far more [S] https://forums.frontier.co.uk/threads/have-vista-genomics-gone-mad.611324/page-5 . Rates have been rebalanced often; current values not verified.

**Ships:** money buys hulls and modules; hull price is only part of the cost of fitting one [S] https://steamcommunity.com/app/359320/discussions/0/595135824845151989 . Explorers buy jump range and view. Some players say ships feel like variants differing by role and stats [S] https://www.gamersdecide.com/pc-game-news/elite-dangerous-review-it-worth-playing

**UI:** Frontier's guide says holograms sit in the game world, not on the screen, to keep the main view clear [S] https://www.scribd.com/doc/236560722/Elite-Dangerous-pilots-guide-manual-tutorial .

### No Man's Sky (up to Voyagers 6.0, August 2025)
**First five minutes** [M]: warp in; planets are already visible; point at one and engage the pulse drive; random events can interrupt; fly into the atmosphere without a loading screen; land; scan creatures and plants; upload from a menu.

**Detect and confirm** [M]: flying and looking does most of it, which is its great strength. Confirming is holding a visor on a thing.

**The 50th system:** templates show through [S] (above); a reviewer felt most content had been seen early [S] https://giantbomb.com/reviews/no-mans-sky-review/1900-748/ . Much of this predates years of updates; I found nothing reliable on the current state.

**Pay:** small fees per discovery, more for completing a planet [S] https://gamerant.com/no-mans-sky-best-ways-earn-units/ ; one player found them too small to reach a bigger ship [S] https://www.gameskinny.com/?p=43702 (one opinion).

**Ships:** Voyagers added large walkable, buildable Corvettes [S] https://www.pcgamesn.com/no-mans-sky/voyagers-update-corvettes . Older ship classes were criticised as barely mattering [S] https://inverse.com/article/19827-no-man-s-sky-ship-roles-are-basically-meaningless (2016).

### Outer Wilds (only what is new)
The **signalscope** picks up sounds (friends' instruments, beacons, odd frequencies); you follow one to its source [S] https://www.ludo.guide/guide/outer-wilds/walkthrough/signalscope-frequencies-uses . It was meant to make you find a signal and then investigate, and much of the story was built around it [S] https://www.mobiusdigitalgames.com/news/separating-the-signal-from-the-noise . [I] This is the best detection tool found: it works while flying, gives direction and not the answer, and has no screen. First minutes, real and invented, and ships: nothing new or not applicable.

### SpaceEngine
Not a game. You search by name or nearest star, click and go or fly freely, and read built-in wiki text [S] https://store.steampowered.com/app/314650 . Real data: Hipparcos stars, NGC/IC, known exoplanets; the rest generated [S] https://wikipedia.com/wiki/SpaceEngine . Generated objects usually carry an "RS" name [S] (community post) https://forum.spaceengine.org/viewtopic.php%3Ft=79&start=765.html . No pay, no ships that matter. [I] Lesson: beauty and real data alone make a tour, not a loop. Its quiet naming mark is too subtle for us. Player opinions on staleness: not found.

### Noctis (IV, about 2000 onwards)
An instant interstellar drive, first-person, in an invented galaxy [S] https://en.wikipedia.org/wiki/Noctis_(video_game) . Players name planets and add notes to a shared GUIDE, last updated October 2023 [S] (same). **First five minutes** [M]: choose a distant point of light, jump, pick a planet, approach, drop to the surface in a capsule, walk. Fuel is lithium [M]. [I] Lesson: your own name in a logbook is a real reward and costs very little. Staleness and pay: not found.

### Kerbal Space Program
One invented system, so "a new system" is a first trip to a new body [M]: plan on the map, build, burn, arrive, run experiments by clicking parts, then transmit or bring them home. Science unlocks parts; contracts give funds [M]. Repeat science pays less, and players have long argued about grind, contracts crowding out science, and points as too abstract [S] https://forum.kerbalspaceprogram.com/topic/179191-poll-whats-wrong-with-stock-science (old posts). [I] Lessons: getting there *is* the game, so the confirm step needs no minigame; bringing data home can pay more than sending it; a new ship feels different because you chose what is in it.

### Starfield (2023; Free Lanes update 7 April 2026)
**First five minutes, at launch** [M]: open the star map, pick a system, watch the jump, scan planets from orbit, pick a landing spot on a globe, load, walk to markers, hold the scanner on things.

Critics: space was only a container, travel was menus [S] https://www.pcgamer.com/starfields-over-reliance-on-fast-travel-makes-it-feel-tiny-but-its-just-part-of-a-larger-problem ; a handful of repeated structures, plainly marked [S] https://rpgamer.com/review/starfield-review/ . Bethesda said many worlds are empty on purpose, for loneliness [S] https://gamesradar.com/todd-howard-says-starfields-barren-planets-are-boring-on-purpose . Free Lanes added free flight between planets, with mixed-to-warmer reaction [S] https://screenrant.com/starfield-free-lanes-update-more-pois/

**Pay:** survey data is sold; the best buyer sits behind story progress [S] https://www.gamesradar.com/starfield-survey-data-sell . I found no rate comparison. **Ships:** a deep builder, which the same former designer says drew focus from exploration [S] https://www.inverse.com/gaming/starfield-bruce-nesmith-interview-exploration-map-size

### Starsector (added: clearest example of survey results as a plain good to carry and sell)
Finds are not on the map until your sensors pick them up, then stay [S] https://fractalsoftworks.com/2016/07/17/exploration-salvage/ (2016). Detection depends on sensor strength and the target's size [S] https://starsector.wiki.gg/wiki/Exploration . Survey data comes in five value classes and is sold at markets [S] https://starsector.wiki.gg/wiki/Survey_Data . [I] Lessons: a better sensor visibly finds more; value classes are an honest, simple way to price a result. It is 2D and top-down, so nothing to learn here on immersion.

## 4. Patterns to reuse, traps to avoid

**Reuse**
- **One action reveals the system** (Elite's pulse) [M]. For us it can be automatic.
- **Direction without answer** (signalscope) [S].
- **Flight is the instrument** (Kerbal [M]; No Man's Sky's seamless approach [M]).
- **Data is cargo**: it has a value, is carried, can be lost, is sold (Elite, Starsector) [S].
- **A first-time bonus** (Elite) [S]. Solo, this means "first in your logbook".
- **Naming** (Noctis) [S].
- **World-anchored holograms, clear centre view** (Elite) [S].

**Avoid**
- A compulsory scan screen in every system (FSS) [S].
- Long straight waits between bodies (Elite supercruise) [S]. [I] Keep any leg under about a minute.
- Travel by menu (Starfield) [S].
- Repeated set pieces (Starfield) [S].
- Pay so small the next ship feels out of reach (No Man's Sky, one opinion) [S].
- Ships that differ only in numbers [S] (thin).
- Hiding known facts to make progress (your own rule).

## 5. Three candidate loops

All three keep catalogue facts visible before you go. Invented things are drawn and printed differently (for example a second ink, with "UNCATALOGUED" on the plate) [I]. Cost is relative, not a schedule.

### A. The flyby survey
**First visit** [I]
- **0:00** Arrive; the star fills the window. Dive and scoop as now.
- **1:00** Climbing out, the ship chimes. Small holograms appear in the window at true bearings: two planets and a companion. Each has a value class.
- **1:30** You pick one. Line up, short fast cruise (under a minute).
- **2:30** The planet grows. Recorders run by themselves inside range. The flying *is* the survey: a lower, steadier, slower pass records more, but gravity, heat or debris make that dangerous. One pass, one strip of record; swing round for another if you dare.
- **3:30** A gauge shows how complete the record is; the lamp goes steady.
- **4:00** Choose: next body (fuel and heat allowing) or go.
- **5:00** Jump home or onward.

**Pays:** records sold at home by class and completeness, with a first-survey bonus. Lost if destroyed. Money buys scoops, fins, sensors (pick up fainter bodies), drive, record store; later, ships.

**50th system:** real differences in the star (flare star, white dwarf, close double [M]) change how you fly; bodies add rings, moons, thick air, tight orbits.

**Cost:** medium. Bodies with gravity, a short in-system cruise, pass scoring, selling, a parts shop. Reuses the flight model, heat and hull.

**Biggest risk:** the pass is thrilling once and routine by the tenth, and most bodies are invented.

### B. Signals
**First visit** [I]
- **0:00** Arrive and scoop.
- **1:00** Static, then a repeating tone. A needle gives direction only.
- **1:30** Fly toward it; the tone sharpens.
- **3:00** Something resolves: a dead probe, a drifting hull, an old buoy. Match its motion, a piloting task.
- **4:00** Hold close while the log is pulled, or hook a part.
- **5:00** The log hints at another star.

**Pays:** salvage and logs; some parts only found this way.
**50th system:** hand-written finds and trails across stars.
**Cost:** high and ongoing. Every find is authored.
**Biggest risk:** content runs out, and invented wrecks weaken "our universe".

### C. Commissions
**First visit** [I]
- **0:00** At home, three jobs on the tablet: "Transit timing at Teegarden's b", "Flare record at Proxima".
- **1:00** Jump, arrive, scoop.
- **2:00** Fly to the spot the job names (behind a planet, inside a flare zone, above a pole).
- **4:00** Hold it through the event while conditions bite.
- **5:00** Take the plate or record home; a second job appears.

**Pays:** fixed fee plus quality bonus; reputation opens better jobs and ships.
**50th system:** the question changes even when the place does not.
**Cost:** low to medium at first; a few job templates on real stars.
**Biggest risk:** feels like errands, and templates repeat (the Kerbal contract complaint [S]).

### Recommendation [I]
**Build A as the core, with a thin piece of C on top. Keep B for later.**

A is the only one that puts the reward inside flying, which is what you enjoyed. C's job board answers "why this star?" and keeps new players from stalling. B can arrive later as another kind of thing the same "chime, fly there, record" steps find, and mining or combat can hang off the same bodies.

Module shape: **bodies** (things in a system) · **sensors** (what you pick up) · **recorders** (what a pass yields) · **market** (what it pays) · **ship** (what you fit).

**Prove first:** one star, one planet, one pass. Fly it ten times. If it is dull, no economy will save it.

**Pacing to test, not evidence:** first part after one or two trips; second ship after eight to twelve. A new ship should change the view, the sounds, one handling trait and what it is good at (long reach, low passes, big record store).

## 6. Not found or not verified
- Nothing was read in full. No developer talk or interview was watched or read.
- No developer statement explaining why Elite's FSS is designed as it is.
- Current Elite payout values, first-discovery multipliers and credits per hour.
- No solid account of Elite ship handling differences, or of the first-new-ship moment.
- No Man's Sky's current state on sameness, and its ship price pacing.
- Starfield survey pay against other income; first-five-minutes after Free Lanes.
- SpaceEngine player opinion; Noctis first-hand mechanics.
- A count of stars within 16 light-years with confirmed planets. Check against the NASA Exoplanet Archive and our own data before designing around it.
- Player opinion throughout is a few forum posts, often old, from people who bother to post. It does not show what players in general think.
- No playtest evidence for any loop above.
