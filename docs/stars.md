# Stars: which are near, and how far

Every star a ship can fly to is real, is where it is measured to be, and says how well that is known. The same line as for the planets (`docs/worlds.md`): catalogues and code, no typing.

## The line
```
CNS5 ──gather──> data/sources/cns5.csv ─┐
                                        ├─ tools/bake_sky.py ──> data/sky.bin, sky-faint.bin, stars.json, dark.json
HYG 4.4 (downloaded, not kept) ─────────┘
        the 10 parsec sample, Gaia DR4 ──check --online──> agree, or a fault. Nothing of them is kept
```
- **CNS5**, the Fifth Catalogue of Nearby Stars, decides which stars are near and how far. Most of its distances are from Gaia; for what Gaia cannot measure (the very bright, close pairs, the darkest dwarfs) it takes the best other one.
- **HYG** gives names, brightness, colour and type, and everything beyond.
- **A star HYG puts near and CNS5 does not know is not near.** CNS5 is complete far beyond our edge for anything that shines. Its distance then counts as unknown.
- **Two distances come from papers** (`PAPERS` in `tools/near_stars.py`), because CNS5 has only a satellite's old figure, upset by the pair's own motion: Alpha Centauri and GJ 1005.
- **A companion is as far as its star**, unless it stands well off in the sky, as Proxima does. Measured one by one, two halves of a pair come out light-years apart by chance.

## What stays with each star
In `stars.named`, and as `distance` in its facts: `parallax`, `parallaxError`, `measured` (by whom), `distanceOf` (for a companion, whose distance it has), `unsure` (where good catalogues disagree). `magEstimated` and `colourEstimated` mark what was worked out: the five stars HYG lacks have their brightness from Gaia's bands (Riello et al. 2021) and no spectral type. Temperature, size and mass are published or estimated, as `src/world/star-facts.js` says.

## Brown dwarfs
There are 19 entries within 20 light-years, in `data/dark.json` and `stars.dark`. **She cannot jump to one.** Their facts say `dark`, where they are and how that is known, and nothing else. A dive needs a star: light, heat, and gas to skim. Everything the game works out for a star comes from rules for stars, and for these it would be made up. They are not in the sky either, being far too faint to see. When there is something true to do at one, they are ready.

Told apart by brightness in Gaia's light: the faintest stars here reach about magnitude 16 at ten parsecs, the brightest of these 20.

## Doing it again
1. `python3 tools/near_stars.py gather` fetches CNS5 again.
2. Download HYG (the address is in `tools/bake_sky.py`) to a folder outside the repository, and `python3 -I tools/bake_sky.py path/to/hyg_v44.csv.gz data/`.
3. `python3 tools/near_stars.py check --online` compares every distance and every absence with the 10 parsec sample and Gaia DR4, and looks up the names given to stars HYG lacks.
4. `python3 tools/worlds.py check`: does every planet still have its star? Then `bake`.
5. If a system's id has gone or changed, add it to `SINCE` in `src/world/systems.js`, so that saved games still open. Then `./test.sh`.

## Licences
- CNS5, and so `data/sources/cns5.csv`: CC BY 4.0. HYG: CC BY-SA 4.0, which `data/` as baked is under too.
- **Gaia's own archive is CC BY-NC**, and the 10 parsec sample's table states no licence. So neither is kept: they are asked, compared and dropped. The same goes for the Gaia Catalogue of Nearby Stars (CC BY-NC).

## How sure
Checked 2026-12-31. Of 124, 123 were found in the 10 parsec sample at their place, and 77 also in Gaia DR4. The last, WISE J0855-0714, is in the sample under its name at the same distance, but a little to one side: it moves faster than the check allows. Half agree within 0.02%, nine in ten within 0.17%, and all but one within 2%. CNS5 and the 10 parsec sample both lean on Gaia's third release, so their agreement shows that nothing was misread; DR4 is the newer measurement.
- **EZ Aquarii** is the one that is not settled: 11.1 light-years here, from an older measurement; DR4 has one of its three stars at 11.7. It says `unsure`.
- **Kruger 60, Ross 614 and Gl 661** rest on Hipparcos, to within 1 to 3%; **Wolf 424** (Gl 473) and **UV Ceti** differ by up to about 1% between catalogues. All are close pairs.
- **Alpha Centauri** is 4.34. The 10 parsec sample still has 4.39, from an earlier orbit.

## What went, 2026-12-31, and where it really is
- **Only just outside:** Gl 555 (HN Librae, with its one planet) 20.4 light-years, not 19.8; Gl 338 20.7, not 19.0; Gl 644 21.2, not 18.7; GJ 3522 22.1, not 14.6; Gl 300 26.5, not 19.2. They come back if our edge moves out.
- **Never near:** HIP 82724 about 205 light-years, HIP 83609 2,200, HIP 82725 7,900 and HIP 58910 8,200, by Gaia; slips of the Hipparcos satellite. For HIP 67593 no catalogue has any star within 20 light-years at that place.

## Known gaps
- **Stars too close to their neighbour to be listed alone** are missing as companions, not as places: two of EZ Aquarii's three, and one each at GJ 1005, GJ 1245, Gl 268 and Gl 570. No source we may keep gives their brightness.
- So are two brown dwarf companions: SCR J1845-6357 B, and the second of the pair at Epsilon Indi B.
- `con`, the constellation, is that of the nearest star in HYG for the ones HYG lacks. Nothing uses it yet.
