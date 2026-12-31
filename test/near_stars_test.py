#!/usr/bin/env python3
"""Proves that tools/near_stars.py lets no star into the game that no catalogue has, and none slip out. Run by ./test.sh."""
import copy, csv, json, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import near_stars, worlds

stars, unlit = near_stars.ours()
one = lambda these, name: next(s for s in these if s["name"] == name)
def drop(these, name): these.remove(one(these, name))
SPOILT = {
    "a star moved": lambda s, d: one(s, "Teegarden's Star").update(ly=10.2),
    "a star moved, and its measurement with it": lambda s, d: one(s, "Teegarden's Star").update(ly=10.2, parallax=319.761),
    "a star turned about in the sky": lambda s, d: one(s, "Ross 128").update(ra=276.9),
    "somebody else's name on a measurement": lambda s, d: one(s, "Wolf 359").update(measured="Hipparcos, van Leeuwen 2007"),
    "a star of its own": lambda s, d: s.append({**one(s, "Wolf 359"), "name": "Wolf 360", "ra": 10.0, "dec": 10.0}),
    "a star twice": lambda s, d: s.append(one(s, "Wolf 359")),
    "a star left out": lambda s, d: drop(s, "GJ 3323"),
    "a brown dwarf left out": lambda s, d: drop(d, "Luhman 16"),
    "HIP 82724, back again": lambda s, d: s.append({"name": "HIP 82724", "ra": 253.6329, "dec": -62.3997, "ly": 12.06, "parallax": 270.445, "parallaxError": 1, "measured": "Hipparcos, van Leeuwen 2007"}),
}
failed = []
def claim(what, yes):
    if not yes: failed.append(what)
claim(f"what is baked is what the catalogue says: {near_stars.faults(stars, unlit)[:3]}", near_stars.faults(stars, unlit) == [])
for what, spoil in SPOILT.items():
    s, d = copy.deepcopy((stars, unlit)); spoil(s, d)
    claim(f"refuses {what}", near_stars.faults(s, d))
# A second source that is kept here: the distances in the lists of planets, for the stars that have some.
met = 0
for row in csv.DictReader(worlds.NASA.open(encoding="utf-8")):
    host, ly = worlds.nearest(float(row["ra"]), float(row["dec"]), stars), float(row["sy_dist"]) * near_stars.LY_PER_PC
    # Two that NASA's table has wrong, as docs/worlds.md says: every other catalogue agrees with ours.
    if not host or ly > 20 or row["hostname"] in ("Lalande 21185", "HD 95735", "GJ 411", "GJ 273"): continue
    met += 1
    claim(f"{host['name']} is {host['ly']} light-years away here and {ly:.2f} for {row['pl_name']}", abs(ly / host["ly"] - 1) < 0.02)
claim("enough planets to compare with", met > 40)
claim("every planet nearer than 20 light-years has its star", not worlds.read_sources()[1])
for f in failed: print("FAILED  " + f)
print(f"near stars: {len(SPOILT) + met + 3} claims, {len(stars)} stars in {len({s['system'] for s in stars})} systems, {len(unlit)} brown dwarfs, {len(failed)} failed")
sys.exit(bool(failed))
