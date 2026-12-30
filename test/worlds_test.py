#!/usr/bin/env python3
"""Proves that tools/worlds.py lets nothing invented through. Run by ./test.sh."""
import copy, json, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import worlds

SYSTEM, PLANET = "Ross 128", "Ross 128 b"
PAPER = {"title": "A temperate exo-Earth around a quiet M dwarf at 3.4 parsec", "year": 2017, "arxiv": "1711.06177"}
GOOD = {"system": SYSTEM, "reviewed": "2026-12-30", "rulings": {PLANET: {"verdict": "confirmed", "why": "Found by HARPS, not doubted since.", "paper": PAPER}}}
one = lambda r: r["rulings"][PLANET]
BAD = {
    "an invented planet": lambda r: r["rulings"].update({"Ross 128 c": one(r)}),
    "a number of its own": lambda r: one(r).update(radiusEarth=1.1),
    "no paper": lambda r: one(r).pop("paper"),
    "a paper nobody can look up": lambda r: one(r)["paper"].pop("arxiv"),
    "a verdict of its own": lambda r: one(r).update(verdict="probably"),
    "a field of its own": lambda r: r.update(planets=[]),
    "no reason": lambda r: one(r).update(why=None),
    "the wrong shape": lambda r: r.update(rulings=[]),
}
found, _ = worlds.read_sources()
failed = []
def claim(what, yes):
    if not yes: failed.append(what)
claim("a good review passes", worlds.faults(SYSTEM, found[SYSTEM], GOOD) == [])
for what, spoil in BAD.items():
    review = copy.deepcopy(GOOD); spoil(review)
    claim(f"refuses {what}", worlds.faults(SYSTEM, found[SYSTEM], review))
split = next((s for s, planets in found.items() if worlds.contested(planets)), None)
claim("a planet the catalogues disagree on cannot be left out", split and worlds.faults(split, found[split], {"system": split, "reviewed": "2026-12-30", "rulings": {}}))
claim("Barnard's Star has its four", sorted(p["name"][-1] for p in found["Barnard's Star"] if p["says"] == "confirmed") == list("bcde"))
# The numbers of our own planets, against figures typed here from general knowledge.
ours = {p["name"]: p for p in found["Sun"]}
for name, mass, radius, days, axis in (("Earth", 1, 1, 365.25, 1), ("Jupiter", 317.8, 10.97, 4333, 5.20), ("Saturn", 95.2, 9.14, 10759, 9.55)):
    p = ours[name]
    claim(f"{name} is as it is", all(abs(p[k] / v - 1) < 0.01 for k, v in (("massEarth", mass), ("radiusEarth", radius), ("days", days), ("axisAU", axis))))
claim("Titan goes round Saturn", any(m["name"] == "Titan" for m in ours["Saturn"]["moons"]))
claim("Proxima's planets go round Proxima", {p["host"] for p in found["Rigil Kentaurus"] if p["name"].startswith("Proxima")} == {"Proxima Centauri"})
# In the game: every planet is one the catalogue lists, with the catalogue's numbers, and none that was refuted.
game = json.loads(worlds.OUT.read_text())["systems"]
listed = {(s, p["name"]): p for s, planets in found.items() for p in planets}
for system, planets in game.items():
    for p in planets:
        source = listed.get((system, p["name"]), {})
        claim(f"{p['name']} is the catalogue's own", source and all(p[k] == source.get(k) for k in p if k not in ("verdict", "why", "paper")) and p["verdict"] != "refuted")
        claim(f"{p['name']} is not taken for certain while in doubt", p["verdict"] != "confirmed" or "paper" in p or (source["says"] == "confirmed" and not source.get("contested")))
_, _, faults = worlds.check()
failed += faults
claim("data/worlds.json is up to date: run tools/worlds.py bake", faults or not worlds.stale(found))
for f in failed: print("FAILED  " + f)
print(f"worlds: {len(BAD) + 10} claims, {sum(map(len, game.values()))} planets in {len(game)} systems, {len(failed)} failed")
sys.exit(bool(failed))
