# Exploration game design: what to reuse, and photos from real data
Research date: 2026-12-28. Research only; nothing was built. Companion to `space-datasets.md`.

## How to read the claim tags
- **[R]** I read the page (through a fetch tool that summarises, so quoted phrases should be checked before being repeated publicly)
- **[S]** search-result summary only; I did not open the page, or it would not open
- **[T]** tested by me with a small live request today
- **[I]** my inference
- **[M]** my memory of a game or a technique; unsourced

## 0. Findings that change the plan
1. **The failed cockpits have a known cousin.** Elite's Full Spectrum Scanner is a sit-still, zoom-and-pan instrument task, and a vocal part of its players dislike it for replacing flying [S] https://steamcommunity.com/app/359320/discussions/0/2806204039997320360/ . Others defend it for helping choose what to visit. [I] An instrument that *informs* a decision is tolerated; one that *is* the activity is not.
2. **Flying closer to stars does not improve a deep-sky photo.** [I] Orion's nebula is about 1,300 ly away [M]. A 30 ly jump toward it enlarges it by about 2% and leaves its surface brightness unchanged. "Reach farther to see better" is not true for nebulae and galaxies within this game's range.
3. **Skimmed-star surface pictures would be mostly invented.** Only a handful of stars have ever had their disks imaged (section 9). Temperature, luminosity and so rough radius follow from the catalogue; spots and granulation do not.
4. **Survey imagery has baked-in limits** [T]: saturated nebula cores, a featureless frame at Vega, an all-white ultraviolet frame on Orion. Targets must be chosen and tuned by hand.
5. **What travel truly changes, from the data:** nearby stars shift (parallax), constellations shear, the Sun becomes a faint star, and each star's size, colour and heat differ. [I] These are the honest rewards of going somewhere.

## 1. Loops: going, looking, coming back

**Curiosity needs a named question before departure.**
- Outer Wilds' team removed collectibles and upgrades so curiosity was the only reason to explore; Beachum: "the only possible reason you could have to explore was for the sake of curiosity" [R] https://www.gamedeveloper.com/design/live-die-repeat-how-i-outer-wilds-i-piques-curiosity-in-an-ambivalent-solar-system
- They planned four big questions, each behind three clues; the final structure was more complex [R] https://www.theexaminedgame.com/were-all-going-to-die-creating-outer-wilds-alex-beachum-creative-director/
- Players could not be made curious about a new arrival before they knew the familiar surroundings [R] (first link). Characters refer to distant places you can then visit [R] https://www.gamedeveloper.com/design/road-to-the-igf-alex-beachum-s-i-outer-wilds-i-
- Subnautica "added structure to a sandbox through radio signals" (talk listing) [S] https://gdconf.com/article/dive-deep-into-the-design-of-subnautica-at-gdc-2019/

**Push-your-luck works when the thing at risk is what you went to get, and you choose when to turn back.**
- Elite exploration data is lost on death until sold [S] https://steamcommunity.com/app/359320/discussions/0/405691491124329884/ . Players describe the standing chance of disaster as what keeps exploration alive, and others call it plain boring [S] https://steamcommunity.com/app/359320/discussions/0/357286663688083080/
- Dredge: go out, catch, sell, upgrade, get caught at night. Travel itself advances the clock, so distance is the risk [R] https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-
- Dredge tried fuel first and found it "tedious": cheap refuelling was "a nothing transaction", forgetting it was punishing without being interesting [R] (same link). **This is the main warning against fuel as a chore.**

**A good return home.**
- Sunless Sea was built so players felt "relief when you saw London's lights in the distance" [R] https://www.gamedeveloper.com/audio/postmortem-failbetter-games-i-sunless-sea-i-
- The same studio later found outbound exploration "much more enticing than the return journey", and long backtracking took its toll after 20+ hours. Sunless Skies moved to several regional ports [R] https://www.gamedeveloper.com/design/generating-the-world-of-sunless-skies (pre-production post).
- Dredge's spatial hold replaced a list that "didn't really contribute to gameplay" [R]. [I] What you bring back should be a physical object you handle.

**Meaningful destination choice.** Needs partial information before you commit: enough to want it, not enough to know the outcome. Dredge's distant zones trade reward against daylight [R]. FTL's forward-only jump map with a pursuing fleet is the classic form [M]; its hunger-clock design is discussed in a 2012 interview I did not open [S] http://www.roguelikeradio.com/2012/12/episode-56-interview-with-ftl.html

## 2. Instruments and tension

What works, by source:
- **Weight you learn to use.** Highfleet's clunky, inertial handling is deliberate; the designer argues mastering mass makes the craft feel like an extension of yourself, and he rejected an aim-lead hint because it removed that physical sense [R] https://www.gamedeveloper.com/design/designing-i-highfleet-i-a-strategy-game-with-heavy-machinery-and-twirling-knobs . Menus as physical equipment: "a small museum where you are allowed to touch and twist everything". He also says the tutorial was too short.
- **Partial, costly information.** Alien: Isolation's tracker is a clunky, imperfect box: proximity not position, blind to a still target, and its sound draws the creature [S] https://www.thesoundarchitect.co.uk/articlesandreviews/alienisolationpreview/ , https://www.avpgalaxy.net/2014/02/05/develops-audience-alien-isolation/
- **A barrier that matches the fiction.** Duskers' command line puts a "wonderful barrier between me and the machine"; under panic, the gap between intent and execution causes disasters [R] https://www.pcgamesn.com/duskers/how-indie-community-banded-together-save-survival-game-duskers-studio-and-dream
- **Seeing is itself an act.** Iron Lung's window is sealed; you navigate by readouts and a single-shot exterior camera [S] https://en.wikipedia.org/wiki/Iron_Lung_(video_game)
- **A trade-off dial, not a puzzle.** Subnautica's big submarine was tedious until reframed from "fun and gameplay-rich" to "tense": speed against noise, lights against hiding, move or power down and wait [R] https://www.charliecleveland.com/reframing-the-cyclops/
- Objects in Space borrowed submarine sims for players who dislike twitch action; the team was "terrified of how complicated" the ships became [R] https://www.gamedeveloper.com/design/how-submarine-sims-shaped-the-design-of-i-objects-in-space-i-
- In Other Waters drew on period radios and synthesisers and was tuned by watching players at shows [S] https://www.pastemagazine.com/games/in-other-waters/in-other-waters-developer-interview

**Why the three cockpits failed** [I]: operating the instrument was the whole goal; each had one right answer; nothing was at stake; nothing changed once learned; the ship did not react. The working examples are mostly the reverse: you glance at instruments while doing something else, they disagree or lag, using them costs something, and they describe *your ship's condition*.

## 3. Travel

- **Elite's rhythm** (line up, charge, jump, arrive at a star, scoop) [M]. Scooping is faster closer in, heat rises with it, and players hold the point where the rate stops climbing [S] https://www.gamepur.com/guides/how-to-fuel-scoop-in-elite-dangerous . Heat sinks are the escape when misjudged. I could not read the wiki or any Frontier design statement.
- **Slowness carries distance.** Failbetter refused to speed up its ship because speed would weaken tension and distance, while admitting faster might be more fun [R] (postmortem).
- **Speed you sense but cannot see.** Outer Wilds aimed for "going so very fast, but it doesn't feel like it", with Apollo and 1960s NASA as references and "realism without simulation" [R] (examinedgame link).
- **Calm is a valid goal.** SCS's chief describes Euro Truck players wanting to zone out, with engine and road sound and mirror checks [S] https://english.radio.cz/scs-softwares-ceo-pavel-sebor-success-flagship-title-euro-truck-simulator-and-8178896
- **Avoiding repetition** [I]: each jump should differ because the destination's true data differ (a blue giant that must be skimmed wide, a red dwarf you can hug, a double), and the way home should be shorter than the way out. Test the jump sequence at trip 40, not trip 1.

## 4. Photography

| Game | How a photo is judged | Lesson |
|---|---|---|
| Pokémon Snap (1999, 2021) | Size, pose, direction, placement; the sequel separates how rare the moment is from how well it is framed [S] https://www.serebii.net/newpokemonsnap/photorating.shtml . Research level changes what appears on a revisited course [S] https://bulbapedia.bulbagarden.net/wiki/Research_level_(New_Pok%C3%A9mon_Snap) | Grade **subject** and **craft** separately |
| Umurangi Generation | Briefed subjects, then free framing and correction; ISO, shutter and aperture held back behind bonus objectives [R] https://www.gamedeveloper.com/design/using-photography-to-document-the-end-of-the-world-in-i-umurangi-generation-i- | Introduce one control at a time |
| Alba | Logging species; reviewers report no reward or penalty for composition [S] https://www.pcgamer.com/uk/alba-a-wildlife-adventure-is-a-conservationists-pokemon-snap/ | A collection can carry photography without scores |
| Firewatch | Under two dozen exposures, players could order real prints [S] https://www.inverse.com/article/11322-holy-shit-this-firewatch-game-is-goddamn-gorgeous , https://gamerant.com/firewatch-camera-photo/ | Scarce frames make each one matter; a print is a trophy |

I found no game that makes exposure, noise and stacking a skill. That may be open ground, or my search was too shallow.

## 5. Ownership
- **Care is reciprocal.** Pacific Drive: look after the car and it looks after you; upgrades and restocking were moved out of menus into the world [R] https://www.gamedeveloper.com/business/how-pacific-drive-uses-a-diegetic-ui-to-help-players-fall-in-love-with-a-car-
- **Quirks make a character**, some harmless, some harmful, some helpful, diagnosed by the player [R] (same). Sourced from real owners' stories (a window that sticks unless it rains); moving equipment collides with muscle memory [R] https://www.gamedeveloper.com/design/the-secret-sauce-of-pacific-drive-s-spooky-vibes-maintaining-your-car
- **Effort plus risk.** My Summer Car's developer wanted painstaking assembly to change the player's relationship with the car, and fear of losing it [R] https://www.inverse.com/article/24082-my-summer-car-developer-johannes-rojola-intervie
- **Built things are valued more**, but the effect disappears if the build is destroyed or unfinished (Norton, Mochon, Ariely) [S] https://dash.harvard.edu/bitstream/handle/1/12136084/norton%20mochon%20ariely%20third%20round[1].pdf . This is a consumer study, not a game study.
- **Handling is identity.** See Highfleet's mass [R].
- [I] For the planned ships: share the loop and controls, vary quirks, sounds, gauge styles and one handling trait each. Never wipe an installed instrument.

## 6. Knowledge as progress
- Outer Wilds: only knowledge carries between loops, so it is the only lasting possession [R]. Its log tracks clues in "curiosity webs" solvable in any order [S] https://podcasts.apple.com/us/podcast/outer-wilds-alex-beachums-cool-weird-emotional-prototypes/id1671350556?i=1000702968300
- Pacific Drive's keyword diagnosis of quirks [R]; Obra Dinn confirming deductions in batches [M].
- Noctis: no win condition; players name and annotate worlds into a shared GUIDE [R] https://en.wikipedia.org/wiki/Noctis_(video_game)
- [I] For this game: knowledge should let you do something (read colour to know how close you can skim; use two plates to get a distance), and the logbook should be written by your measurements, not by cards of facts.

## 7. Failure modes and fixes
| Failure | Evidence | Fix seen |
|---|---|---|
| Vast, samey content | No Man's Sky, the "10,000 bowls of oatmeal" framing [S] https://www.challies.com/articles/no-mans-sky-and-10000-bowls-of-plain-oatmeal/ ; Elite players seeing everything after a few systems [S] | Hand-chosen landmarks, depth over sprawl (Outer Wilds) [R] |
| Upkeep as chore | Dredge's fuel prototype [R] | Change the resource (time), or remove it |
| Gate that is only tedium | Cyclops [R] | Reframe around tension |
| Task that replaces flying | Elite scanner [S] | None confirmed |
| Backtracking | Sunless Sea [R] | Several ports |
| Unclear genre (gentle explorer or harsh roguelike) | Failbetter: source of "very nearly everything" wrong [R] | Decide early |
| Complexity before comfort | Highfleet, Objects in Space [R] | Introduce one system at a time |

## 8. Verdict on the draft loop

**Keep:** choose, jump, skim, return; new physical instruments on the hull; heat against closeness; photographs as the thing brought home.

**Change:**
1. Split fuel from photography. Skim for fuel (hot, loud, bright); expose plates afterward, parked in the cold and dark. One trip then has two moods. A single "closer is better" slider has one sweet spot, found once [I].
2. Let distance from home buy what it truly buys: parallax baseline, new skies, stars unknown from home. Not sharper nebulae (finding 2).
3. Put the risk on the plates (heat fogs undeveloped ones; they count only when developed at home), not on running dry.
4. New instruments should open a new kind of plate (red, blue, infrared, spectrum), not just a bigger number. An instrument that only adds range or cooling erodes the tension it sits on.
5. Every plate answers a question posted before you leave.

**Drop:** automatic photo quality from closeness; refuelling as a required routine when the tank is not in doubt; any aim-by-crank minigame.

### Alternative loops
- **A. Survey plates (parallax).** Photograph a star field, jump, photograph it again, and blink the two plates on a comparator: stars that leap are near, and you write their distances into your own atlas. Longer jumps measure farther stars, so progression is physically true. Risk: blinking becomes another sit-still instrument task, and catalogue errors show for faint distant stars.
- **B. Night run.** A chain of jumps out with a limited plate magazine; each skim refuels but threatens the undeveloped plates; you choose when to turn for home. (Elite data loss, Dredge's clock.) Risk: losing plates feels cruel in a calm game.
- **C. Commissions and rumours.** An observatory or old logbook poses real puzzles ("a star here wobbles"), each needing a trip, the right plate and a deduction. (Outer Wilds, Obra Dinn.) Risk: hand-written content runs out, and it is the most work for a solo developer.

[I] Recommendation: B as the moment-to-moment loop, A as the progression truth, with a small dose of C for direction.

## 9. Photos from real data

### How real imaging works
- Signal grows with exposure time, noise with its square root, so 4 times the frames halves the noise. Signal too faint against read noise is lost however many short frames are stacked [S] https://siril.org/tutorials/signal-to-noise/ , https://www.skyatnightmagazine.com/astrophotography/astrophoto-tips/a-guide-to-astrophotography-stacking/
- Dark frames remove thermal signal and need matching temperature and exposure; bias frames remove readout offset; flats remove vignetting and dust [S] https://www.skyatnightmagazine.com/astrophotography/astrophoto-tips/understanding-using-dark-frames-astrophotography/
- Colour is combined from separate filtered exposures; long exposures blur unless the mount tracks and guides [M].
- A 1960s camera uses film or glass plates, not CCDs: heat raises fog, and faint light records less efficiently over long exposures (reciprocity failure) [M]. Check before teaching either.

### Which skills are understandable
| Skill | Include? | Why |
|---|---|---|
| Exposure time | Yes | Grain clearing is visible and obvious |
| Holding the ship still | Yes | Uses the drifting flight feel; blur is instantly legible. Make it "settle, open shutter, correct now and then", not continuous cranking |
| Heat | Yes | Ties the skim to the photo |
| Filter choice | Yes | Changes what you see, and is the best teaching moment |
| Stacking | Automatic | "Two plates of one target make a cleaner print"; no interface needed |
| Darks, flats, bias | No | Bookkeeping |

### Proposed design [I]
- Each target is a hand-baked set of 2 or 3 monochrome images from real surveys.
- The print shown = survey image, degraded by grain (falls with total exposure), trail (from the ship's actual drift during exposure) and fog (from actual heat). The survey is the ceiling.
- Three filters printed together make a colour picture; say on the print which band went to which colour.
- Judge on separate, visible things: grain, trail, fog, framing. A loupe or contrast strip shows each. No single mystery score.
- Honesty plate in the cabin: "The sky in this picture is real, taken by the named survey. The grain and blur are your camera's."

**Does the data support it?** For degrading and revealing: yes. For revealing *more than the survey holds*: no. It also cannot recover a saturated core with a short exposure, and survey noise and plate defects remain at "perfect". Survey colour is a mapping, not what an eye would see [M].

### Tests [T]
`hips2fits`, 300×300 px, 1° on M42 (ra 83.822, dec −5.391). All returned HTTP 200: DSS2 red, DSS2 blue, 2MASS colour, AllWISE colour, GALEX colour, SDSS9 colour, PanSTARRS. 64×64 FITS also returned for 2MASS J, AllWISE W3, Finkbeiner H-alpha, VTSS H-alpha and NVSS radio (availability of the file, not proof of useful signal there; I did not view them).

What the pictures showed:
- Red plate, infrared and mid-infrared are strikingly different: the same target in several wavelengths works.
- DSS red core is a solid white blob; SDSS core turns flat green; AllWISE has a flat cyan hole; GALEX is entirely white at default stretch (cause not established).
- DSS colour of M51 at 0.2° looks excellent. DSS colour at Vega, 0.2°, is featureless speckle.
- `hips2fits` offers percentile cuts and linear, sqrt, log, asinh stretches, up to 50 million pixels; no rate limit is stated on its page [R] https://alasky.cds.unistra.fr/hips-image-services/hips2fits . Bake the files in advance regardless.

### What to photograph
- **Galaxies and nebulae:** M31, M51, M42, M8, M16, M1. **Clusters:** M45, M13. All suggestions [I]; test each before committing.
- **Sun:** multi-wavelength SDO images exist; the latest-image file answered 200 with no CORS header [T], so bake it in. Terms not checked here (NASA media rules per `space-datasets.md`).
- **Resolved stars:** a showpiece, not a category. Betelgeuse, Antares, R Doradus, π¹ Gruis have published reconstructions [S] https://www.nature.com/articles/s41586-024-07836-9 ; Altair [M]. ESO website images are CC BY 4.0 unless an item says otherwise [R] https://www.eso.org/public/outreach/copyright/ ; journal figures may not be.
- **Licence:** DSS is non-commercial (see `space-datasets.md`), acceptable for a never-sold project.
- **Honesty limit:** all survey images are the view from Earth. Within ~100 ly of the Sun that is near enough for distant objects [I]; foreground stars inside the picture should in principle shift and will not.

## 10. Not found or thinly sourced
- Not watched or read: the Outer Wilds, FTL and Subnautica GDC talks themselves.
- Elite: no developer statement on jumps, scooping or heat; wiki refused the fetch; evidence is guides and forum posts.
- No Man's Sky: no developer account of which updates fixed sameness.
- No first-hand design interview for Iron Lung, Pokémon Snap, Firewatch's camera or Alba's scoring.
- Noctis: thin (Wikipedia plus a review summary); one blog would not load.
- Hardspace: the article read says little about satisfaction or ownership; nothing is relied on from it. Its modular, carefully-dismantled ships are at https://www.gamedeveloper.com/production/inside-the-twisting-turning-development-of-i-hardspace-shipbreaker-i- [R].
- Euro Truck Simulator: no source on attachment to a particular truck. Voices of the Void (a signal-catching and processing loop, a likely near neighbour): only forum scraps; worth playing [M].
- No playtest or performance evidence for any adaptation proposed here.

## Test hygiene
Requests used a generic User-Agent and sent no user or project details. Downloads were small cutouts in the session scratchpad.
