# Fuel scooping: Elite Dangerous and ours (2027-01-01)

Tags: [R] read in our code or seen in our pictures, [S] search summary (no page could be opened, so none of Elite is first-hand), [M] memory, [I] inference or my own arithmetic.

## 1. What Elite does

**The scoop UI**
- A scoop is a fitted part. Near a scoopable star a notice appears in the middle of the HUD with heat, rate per second and a fuel bar ([Fandom wiki](https://elite-dangerous.fandom.com/wiki/Fuel_Scoop), [S]). Other guides put it on a side panel [S]. Rate is in kg/s, 1,000 kg to a tonne ([Lave Wiki](https://lavewiki.com/fuel-scoop), [S]).
- A voice says "Fuel scooping", and "Fuel scoop disengaged" when it stops ([forum](https://forums.frontier.co.uk/threads/how-to-use-fuel-scoop.244367/), [S]). A loud clunk says full (our notes, 2026-12-30). The scoop's own sound: nothing solid.
- Heat is a percentage. It warns at 100%; one guide says damage starts at 150% ([forum](https://forums.frontier.co.uk/goto/post?id=1920334), [S]).
- The pilot watches two numbers, rate and heat. Common advice: close in until the rate stops climbing, no further ([Steam](https://steamcommunity.com/app/359320/discussions/0/4638239892706503798), [S]).
- **The danger line is drawn on the world:** a thin yellow circle round each body, the exclusion zone. Crossing it throws you out of supercruise with damage ([GameFAQs](https://gamefaqs.gamespot.com/boards/149510-elite-dangerous/72659756), [Steam](https://steamcommunity.com/app/359320/discussions/0/592887273543960227/), [S]). Players say it shows with the orbit lines [S].

**Distances**
- One player measured that heat and scooping start at a fixed multiple of the star's radius, about 1.7 to 1.8, for different classes, so they scale with size ([forum, about 2021](https://forums.frontier.co.uk/threads/fuel-scoop-heating-distances-from-stars.574914/), [S]). I could not tell whether that is from the centre.
- The rate climbs as you near, and reaches its maximum well before the exclusion zone ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=759591884), [S]). Nose angle also affects it.

**Size and speed**
- Frontier says stars and planets are to true scale ([space.com](https://www.space.com/31366-elite-dangerous-stellar-forge-interview.html), [S]).
- Supercruise top speed is capped by nearness to massive bodies ([Steam](https://steamcommunity.com/app/359320/discussions/0/1488861734107047148/), [S]). That lets a red dwarf and a giant both be flown at [I]. Range about 30 km/s to 2,001 times light [M].
- You come out of a jump close to the main star, farther out for a bigger one, so most arrivals fill a good part of the view [M, weak: no source found]. One report for a neutron star: exit 0.72 light-seconds, forced drop at 0.12 ([forum, about 2017](https://elitepve.com/viewtopic.php?t=6860), [S]). White dwarfs have large exclusion zones and cannot be scooped [S]. Arriving at a supergiant is described as terrifying [S].
- Scoopable classes are O B A F G K M, learnt as "KGB FOAM" [S]. I found no account of how players learn sizes.

**What goes wrong for players** [S]: overheating; not knowing whether the gauge moved; exclusion zones, easy to hit round huge or paired stars. Skilled players loop past without slowing. Praise and boredom: nothing solid.

**Worth borrowing:** Elite's circle on the world, and the scale scribed on the Apollo lunar module's window, which turned a number into a place to look ([apollo11space](https://apollo11space.com/what-is-the-grid-pattern-in-the-lunar-modules-window-understanding-the-landing-point-designator-lpd), [S]).

## 2. What is wrong with ours, worst first

1. **A level skim cannot see the star.** In the pictures the glass ends about 24° below the nose [I, from `shell.js`, `seat.js`]. Flying level, the Sun's edge is 70° below level where gas begins and 44° at death. Seeing it means pointing down, and the engine then pushes you in. Likely the root of "very hard to judge" [I]. While I worked, someone changed `seatDegrees` 9 to 3 in `tuning.json` (uncommitted, not mine): about 18° now, so worse.
2. **Nothing in the world says how high you are.** The glow's size comes from temperature, not the gas: Sirius's gas reaches 2.8 radii up, its close glow under half a radius [R, I]. The skimming pictures show fire over a disc, with no edge to aim for.
3. **The height dial is too small to fly by:** about 5° wide, with the whole fuel band in 23% of its sweep [I].
4. **Fuel is barely shown and very uneven:** a small lamp, a shivering needle, streams, a rush. At half speed a tank takes 234 s at the top of the gas, 49 s half way down, 10 s at death. The scoop clunks open where it gives almost nothing, and the best place is the edge of death [R, I].
5. **Every star is the same size:** 3.8° on arrival, under half the sight ring's 8° [R, I].
6. **Streams look much alike at any height** and cover where the edge would be [R].
7. **Words do the teaching:** "Keep a ring's width of dark between the ring and the star" [R].
8. **The crosshair sits a quarter of the way down** in the pictures [R], from that 9° seat.

## 3. Proposal: three edges in the world, one arc on the sight

**Three edges.** Each is the true outline of a sphere round the star, drawn as light on the glass, as the star's own limb would look if the star were that big.

| Edge | Means | Drawn |
|---|---|---|
| amber, dotted, thin | gas begins | while above it |
| gold, solid | full rate from here down | while above it |
| red, solid, thick | death | always, near a star |

Far off they are rings round the star; close in, horizons below you. Passing through one removes it: past the amber fuel starts, past the gold it is full, and only the red is left. As you sink the red edge **rises up the glass**; if it reaches the level, you are there.

**The rule a pilot finds alone:** keep the winged dot (the way you are truly going) out of the red. It is near-exact geometry: a path aimed inside that outline meets the sphere. Gravity bends the path down, so leave a margin. The dot must therefore show whenever a star is near, even with no drift.

**Fuel must change for the gold edge to be true.** Make the rate rise evenly from nothing at the amber edge to full at 70% of the way down; below that only heat and strain grow, and speed no longer changes the rate. This ends "closer is always more", which is an owner's decision. It is also what Elite does [S].

**The arc.** Round the lower half of the sight ring, beads like the film beads: they fill with the intake, turn gold and hold still at full rate, and turn red when three seconds ahead is past the red edge. Shown only while fuel comes in. It fades, dim, once the tank is full.

**When the edges show.** With less than 95% fuel, or within 6 radii. Rings narrower than 3° are left out, except the amber. A full tank leaves only the red, fainter.

**Out of view below the nose.** The highest hidden edge leaves a short bar of its colour at the sill, under the ring, with a small upward notch. The bar thickens as the edge comes nearer the sill, and becomes the edge when that comes into view. In level flight at the full-rate height the red edge is 24° to 28° below level (sizes in part 4): under the sill by 6° to 10° with the seat at 3. It rises into sight low in the full band, or with the nose dipped a little.

**Star filling the view.** The edges always lie outside the disc, against sky. Lines keep their dark backing.

**Companion.** Edges for the nearest body only, plus the red of any other body whose red holds the winged dot.

**The painted glow means gas.** Its outer band ends at the amber edge and its bright inner band at the gold, for every star. Long rays fade out inside about 6 radii.

**Dash.** HEIGHT keeps its needle and red mark, gains a gold band between full rate and death, and keeps amber. LOW stays as the backup. FUEL and its lamp stay; no new instrument.

**Sound.** The rush already rises with intake: keep it, on the new even rate. At full rate, add one steady, warm tone under it: "stay here". A slow beat starts when the three-second point nears the red and quickens, ahead of the howl. Clunk open and clunk full stay. No voice.

**Taken away.** The glow that means nothing; long rays close in; the two hint lines about ring's width and "nearer the edge"; streams cut to about half, kept under the arc.

**A good skim at the gold height, nose dipped about 10°:**

```
 |                                               |
 |            .    the way she goes              |
 |                  ,---.                        |
 |             --- (  +  ) ---    sight ring     |
 |                  `ooo'         arc: gold, full|
 |                                               |
 |..             sky over the star            ..|
 |  ''--..._______________________________..--'' |  red edge, just over the sill
 |        gas streams, low, into the scoop       |
 +----------------------[ dash ]-----------------+
```

## 4. Size and speed

Today every length is in the star's own radii, so all stars are one size. Change three things and keep the rest of the simulation:

- **Arrival:** the same true distance everywhere, D = 10 Sun radii (D = 5R if more; 40R under 0.05 R). Then width on arrival, 2·asin(R/D), shows true size.
- **Speed:** half throttle = 0.5·R^0.75 Sun radii a second (0.5·R^-0.25 of its own radii), full throttle twice that. Arrive at half. Scale thrust and gravity by the same R^-0.25, so turns and falls feel alike. This is how speed answers size: a big star is slow and vast, an ember quick and small, but less so than truly.
- **Gas**, in the star's own radii: g = √(T·R / (5772·M)); begins 0.6g; full rate 0.285g; death 0.15g. This is far thinner than now, and far thicker than the truth [I].

| Star | R (Suns) | Width on arrival | Fall to gas, half / full throttle | Once round at gold, half throttle |
|---|---|---|---|---|
| Sirius | 1.71 | 19.7° | 9 / 5 s | 19 s |
| Sun | 1.00 | 11.5° | 17 / 8 s | 16 s |
| Lalande 21185 | 0.39 | 4.5° | 38 / 19 s | 12 s |
| Barnard's Star | 0.19 | 2.1° | 68 / 34 s | 10 s |
| Wolf 359 | 0.14 | 1.7° | 84 / 42 s | 9 s |

Radii are from `star-facts.js` [R]; times are straight-line sums with no gravity or spin-up [I].

Costs: an ember is a small red point at first, and far. Falling straight, gas to death takes about 1 s at Sirius and 0.4 s at Wolf 359, so the red edge and dot must work. Heat needs retuning. White dwarfs (2.9°) are the exception to the size lesson.

Alternatives: arrive at 10·√R Sun radii (shorter falls, but Sirius looks only 3.5 times Wolf, not 12). Or true distances with speed tied to height, as Elite does (rejected here as a wall in the first playtest).

## 5. Steps

First, decide the crosshair: lowering it by the seat (the change now in `tuning.json`) takes away sight below the nose, which the red edge needs. Lowering the dash and sill keeps both.

| Step | A script proves | Only the owner judges |
|---|---|---|
| 1. Red edge and dot, today's sizes | outline matches the sphere within 0.5°; aimed inside hits, outside with margin misses | can you tell how close you are? |
| 2. Gold, amber, even rate, arc, sill bars | rate by height; what shows at listed heights and pitches; pilots fill the tank | can a first-timer find the good place without reading? |
| 3. Glow matched to gas, fewer streams and hints | band edges match the heights; pictures still order by depth | still beautiful and frightening? |
| 4. True sizes and speeds | the table above; a gold-height lap at every star within her turn rate (tightest at Wolf 359); no dive over 60 s | do stars feel big, and different? |
| 5. Sound tones | levels and onsets | can you skim with eyes on the sky? |

## 6. Not verified

- No Elite page could be opened and no picture or video seen. The HUD's layout, the drawing of the exclusion ring, arrival distances, supercruise figures and the sound are the weakest.
- Nothing found on praise or boredom.
- I did not fly our game. Part 2 is from code, six pictures and arithmetic; the glass angles were not measured on screen.
- The proposed heights and speeds have not been simulated, and heat, gravity and turning at them are untested.

## 7. Checked afterwards
By the session that asked for this. Where it differs from the above, this holds.
- **The geometry is right.** At today's heights the star's edge lies 44 to 70 degrees below level at the Sun. That is the fault to mend, and thinner gas is what mends it.
- **The crosshair goes half way, for now.** How much of a skim has the star's edge in the glass, flown as the tablet says:

| `seatDegrees` | Sirius | Sun | Barnard's Star |
|---|---|---|---|
| 9, as it was | 94% | 95% | 93% |
| **6, now** | 81% | 87% | 64% |
| 3, the middle of the window | 18% | 6% | 0% |

- **Even with the thinner gas the red edge is 24 to 29 degrees below level** at the full-rate height, and the glass ends about 21 below the nose now. In this ship a skim needs the nose dipped or the bars at the sill. A ship with glass under the nose would show it: a reason for the Surveyor's window.
- **One change to the arrival rule:** 10 Suns out, but never more than 40 of the star's own radii. Otherwise Wolf 359 is an 84-second fall at half throttle. So:

| Star | Arrive | Wide | Fall to gas, full / half throttle | Once round, half throttle |
|---|---|---|---|---|
| Procyon | 10 Suns out | 23.6° | 4 / 8 s | 20 s |
| Sirius | 10 | 19.7° | 5 / 9 s | 19 s |
| Sun | 10 | 11.5° | 8 / 17 s | 16 s |
| Lalande 21185 | 10 | 4.5° | 19 / 38 s | 12 s |
| Barnard's Star | 7.5 | 2.9° | 25 / 51 s | 10 s |
| Wolf 359 | 5.8 | 2.9° | 24 / 47 s | 9 s |

  Still arithmetic, not flown. The five-second fall at Sirius may be too short to choose in; the first test should say.

## 8. As it was built
The owner's answer: build it, and "the line between fuel and danger should be quite thin". So it differs from parts 3, 4 and 7:
- Full rate is at 0.9 of the way down, not 0.7, and the rate goes by the cube of the depth, so that thin gas pays little.
- Speed goes as radius to the power 0.8, not 0.75, and no jump lets go more than 36 of a star's own radii out, so the smallest are 3.2 to 3.3 degrees wide.
- The gas is a little deeper than proposed: at the Sun it begins 0.86 radii up, is full at 0.24 and kills at 0.18.
- The beads turn gold at the full rate, and red when she is bound for the red within three seconds. There is no new sound yet.
