#!/usr/bin/env python3
"""Planets and moons for the stars in data/stars.json, from real catalogues only. See docs/worlds.md.

  worlds.py gather DIR       fetch NASA's planets, and copy what we need from a clone of the Open Exoplanet Catalogue
  worlds.py todo             the systems where the two disagree and nobody has judged
  worlds.py brief SYSTEM...  everything a reviewer needs to judge them, and nothing else
  worlds.py check            prove every review keeps the rules (--online also looks each paper up on arXiv)
  worlds.py bake             write data/worlds.json for the game

WHO DECIDES  The NASA Exoplanet Archive says which planets exist and which are in doubt. The Open Exoplanet
          Catalogue holds our own planets and moons, and is the second opinion on the rest. Where NASA is
          content and the other is not, somebody has to read the papers: that is a review.
THE RULE  Names and numbers come from data/sources/. A review can say how far to believe a planet, never add
          one or change a number. So nothing in the game can be somebody's invention, a model's included.
"""
import csv, json, math, re, shutil, subprocess, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
OEC, NASA, REVIEWS, OUT = DATA / "sources/oec", DATA / "sources/nasa.csv", DATA / "reviews", DATA / "worlds.json"
LY_PER_PC, FARTHEST_PC, NEAR_DEGREES = 3.26156, 6.6, 0.12
ASKED_PC = 10  # NASA has a few near stars too far away, so ask well past our own edge; the place in the sky decides
TAP = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
QUERY = f"""select pl_name,hostname,ra,dec,sy_dist,pl_controv_flag,disc_year,pl_orbper,pl_orbperlim,pl_orbsmax,pl_orbsmaxlim,pl_orbeccen,pl_orbeccenlim,
pl_orbincl,pl_orbincllim,pl_bmasse,pl_bmasselim,pl_bmassprov,pl_rade,pl_radelim,pl_rade_reflink from pscomppars where sy_dist<{ASKED_PC} order by pl_name"""
JUPITER_MASS, JUPITER_RADIUS = 317.828, 10.973  # in Earths; the catalogue's radii are in mean Jupiter radii
SUN = "Sun"
SAYS = {"Confirmed planets": "confirmed", "Controversial": "disputed", "Retracted planet candidate": "refuted"}
FIELDS = {"system", "reviewed", "rulings"}
VERDICTS = ("confirmed", "disputed", "refuted")
# Stars the catalogues call by names that have nothing in common, where the place alone does not settle it. Theirs -> ours.
SAME = {"Alpha Centauri A": "Rigil Kentaurus", "Alpha Centauri B": "Toliman", "Proxima Cen": "Proxima Centauri", "Gl 725 A": "Struve 2398 A",
        "GJ 725 A": "Struve 2398 A", "GJ 725 B": "Struve 2398 B", "Gl 725 B": "Struve 2398 B", "GJ 15 A": "Groombridge 34", "HD 26965 A": "Keid", "HD 26965": "Keid",
        "HD 180617": "Gl 752A", "Epsilon Indi A": "Gl 845"}

def plain(name):
    """One spelling for the many ways of writing a Gliese number."""
    return re.sub(r"^(gliese|gj|gl)", "gl", re.sub(r"[^a-z0-9]", "", name.lower()))

def near_stars():
    return [s for s in json.loads((DATA / "stars.json").read_text()) if s.get("system")]

def degrees(text):
    d, m, s = (abs(float(v)) for v in text.split())
    return (-1 if text.strip().startswith("-") else 1) * (d + m / 60 + s / 3600)

def number(node, tag):
    try: return float(node.findtext(tag))
    except (TypeError, ValueError): return None  # the tag is missing, or empty, or only a limit

def nearest(ra, dec, stars):
    """Our star at that place in the sky, or None."""
    off = lambda s: math.hypot(((s["ra"] - ra + 180) % 360 - 180) * math.cos(math.radians(dec)), s["dec"] - dec)
    best = min(stars, key=off)
    return best if off(best) < NEAR_DEGREES else None

def system_of(root, stars):
    """The name of our system this Open Exoplanet Catalogue entry is, or None."""
    if root.findtext("name") == SUN: return SUN
    far = number(root, "distance")
    if far is None or far > FARTHEST_PC or not root.findtext("declination"): return None
    star = nearest(degrees(root.findtext("rightascension")) * 15, degrees(root.findtext("declination")), stars)
    return star and star["system"]

def host_of(names, system, stars):
    """Our name for a planet's star. By its name; by its place only if there is no other star it could be."""
    members = [s["name"] for s in stars if s["system"] == system]
    for n in names:
        for m in members:
            if plain(SAME.get(n, n)) == plain(m): return m
    return members[0] if len(members) == 1 and not any(re.search(r"[ \d][B-D]$", n) for n in names) else None

def orbiting(node, scale=1):
    """The measured numbers of a planet or a moon. What was never measured is left out, not guessed."""
    out = {"name": node.findtext("name")}
    for ours, theirs, unit, digits in (("massEarth", "mass", JUPITER_MASS, 4), ("radiusEarth", "radius", JUPITER_RADIUS, 4), ("days", "period", 1, 9),
                                       ("axisAU", "semimajoraxis", 1, 8), ("eccentricity", "eccentricity", 1, 6), ("inclination", "inclination", 1, 7),
                                       ("node", "ascendingnode", 1, 8), ("periapsis", "periastron", 1, 8), ("longitude", "longitude", 1, 9), ("tilt", "tilt", 1, 6)):
        value = number(node, theirs)
        if value is not None: out[ours] = float(f"{value * unit:.{digits}g}")
    mass = node.find("mass")
    if "massEarth" in out and mass.get("type") == "msini": out["massIsLeast"] = True
    return out

def from_nasa(stars):
    """system -> planets; and the ones we have no star for."""
    found, lost = {}, []
    for row in csv.DictReader(NASA.open(encoding="utf-8")):
        star = nearest(float(row["ra"]), float(row["dec"]), stars)
        host = star and host_of([row["hostname"]], star["system"], stars)
        ly = float(row["sy_dist"]) * LY_PER_PC
        if not host:
            if ly < 20 or star: lost.append(f"{row['pl_name']}, {ly:.1f} light-years: its star {row['hostname']} is not in data/stars.json")
            continue
        # Theirs are measured, a limit, or worked out from a rule of thumb. Only the first kind is kept.
        planet = {"name": row["pl_name"]}
        for ours, theirs in (("massEarth", "pl_bmasse"), ("radiusEarth", "pl_rade"), ("days", "pl_orbper"), ("axisAU", "pl_orbsmax"), ("eccentricity", "pl_orbeccen"), ("inclination", "pl_orbincl")):
            guess = (ours == "radiusEarth" and "CALCULATED" in row["pl_rade_reflink"]) or (ours == "massEarth" and "relationship" in row["pl_bmassprov"])
            if row[theirs] and row[theirs + "lim"] in ("", "0") and not guess: planet[ours] = float(row[theirs])
        if "massEarth" in planet and row["pl_bmassprov"].lower() == "msini": planet["massIsLeast"] = True
        found.setdefault(star["system"], []).append({**planet, "host": host, "found": int(row["disc_year"]), "source": "nasa", "says": "disputed" if row["pl_controv_flag"] == "1" else "confirmed"})
    return found, lost

def from_oec(stars):
    found = {}
    for path in sorted(OEC.glob("*.xml")):
        root = ET.parse(path).getroot()
        system = system_of(root, stars)
        for star in root.iter("star"):
            host = SUN if system == SUN else host_of([n.text for n in star.findall("name")], system, stars)
            for node in star.findall("planet") if host else []:
                says = next((SAYS[l.text] for l in node.findall("list") if l.text in SAYS), "confirmed" if system == SUN else "disputed")
                planet = {**orbiting(node), "host": host, "source": "oec", "says": says}
                moons = [orbiting(m) for m in node.findall("satellite")]
                if moons: planet["moons"] = moons
                found.setdefault(system, []).append(planet)
    return found

def same(a, b): return a["host"] == b["host"] and a["name"].split()[-1] == b["name"].split()[-1]

def read_sources():
    """system -> planets, each with `says`, what the catalogues make of it, and `contested` if they cannot agree."""
    stars = near_stars()
    (found, lost), second = from_nasa(stars), from_oec(stars)
    for system, planets in second.items():
        if system == SUN: found[SUN] = planets; continue
        ours = found.setdefault(system, [])
        for p in planets:
            twin = next((q for q in ours if same(p, q)), None)
            if twin: twin["contested"] = twin["says"] == "confirmed" and p["says"] != "confirmed"
            elif p["says"] != "refuted": ours.append({**p, "says": "disputed"})  # NASA lists what it finds solid, and has left this out
    return {s: p for s, p in found.items() if p}, lost

def slug(system): return re.sub(r"[^a-z0-9]+", "-", system.lower().replace("'", "")).strip("-")
def review_of(system):
    path = REVIEWS / f"{slug(system)}.json"
    return json.loads(path.read_text()) if path.exists() else None
def contested(planets): return [p for p in planets if p.get("contested")]

def faults(system, planets, review):
    """Everything wrong with a review, in words its writer can act on."""
    try: return look_over(system, planets, review)
    except (TypeError, AttributeError): return ["not the shape that `worlds.py brief` shows: something is a list, a word or empty where it should not be"]

def look_over(system, planets, review):
    bad, known = [], {p["name"] for p in planets}
    if set(review) - FIELDS: bad.append(f"unknown fields {sorted(set(review) - FIELDS)}")
    if review.get("system") != system: bad.append(f"system must be {system!r}")
    try: date.fromisoformat(review.get("reviewed", ""))
    except (TypeError, ValueError): bad.append("reviewed must be a date, YYYY-MM-DD")
    rulings = review.get("rulings", {})
    for name in sorted({p["name"] for p in contested(planets)} - set(rulings)): bad.append(f"no ruling on {name}")
    for name in sorted(set(rulings) - known): bad.append(f"{name} is in no catalogue here: planets cannot be added")
    for name, r in rulings.items():
        extra = set(r) - {"verdict", "why", "paper"}
        if extra: bad.append(f"{name}: unknown fields {sorted(extra)}; numbers come from data/sources/ only")
        if r.get("verdict") not in VERDICTS: bad.append(f"{name}: verdict must be one of {', '.join(VERDICTS)}")
        if not 10 <= len(r.get("why", "")) <= 200: bad.append(f"{name}: why must be 10 to 200 characters")
        paper = r.get("paper", {})
        if not paper.get("title") or not isinstance(paper.get("year"), int): bad.append(f"{name}: paper needs a title and a year")
        if not re.fullmatch(r"\d{4}\.\d{4,5}|[a-z-]+/\d{7}", paper.get("arxiv", "")) and not re.fullmatch(r"10\.\d{4,}/\S+", paper.get("doi", "")): bad.append(f"{name}: paper needs an arxiv number or a doi")
    return bad

def words(text): return set(re.findall(r"[a-z0-9]{3,}", text.lower()))
def look_up(review):
    """Does each arXiv number belong to the paper it is said to be? A made-up reference fails here."""
    papers = [(n, r["paper"]) for n, r in review["rulings"].items() if r["paper"].get("arxiv")]
    if not papers: return []
    ids = ",".join(sorted({p["arxiv"] for _, p in papers}))
    with urllib.request.urlopen(f"https://export.arxiv.org/api/query?max_results=50&id_list={urllib.parse.quote(ids, safe=',/')}", timeout=60) as reply: feed = ET.fromstring(reply.read())
    time.sleep(3)  # what arXiv asks of scripts
    atom = "{http://www.w3.org/2005/Atom}"
    titles = {re.sub(r"v\d+$", "", e.findtext(f"{atom}id").split("/abs/")[-1]): e.findtext(f"{atom}title") for e in feed.iter(f"{atom}entry") if "/abs/" in e.findtext(f"{atom}id")}
    bad = []
    for name, p in papers:
        real = titles.get(p["arxiv"])
        said, true = words(p["title"]), words(real or "")
        if not real: bad.append(f"{name}: arXiv has no {p['arxiv']}")
        elif len(said & true) < 0.6 * max(len(said), len(true)): bad.append(f"{name}: arXiv {p['arxiv']} is really \"{' '.join(real.split())}\"")
    return bad

def check(online=False):
    found, lost = read_sources()
    bad = []
    for path in sorted(REVIEWS.glob("*.json")):
        system = next((s for s in found if slug(s) == path.stem), None)
        if system in (None, SUN): bad.append(f"{path.name}: no such system to review"); continue
        try: review = json.loads(path.read_text())
        except ValueError as error: bad.append(f"{path.name}: not JSON: {error}"); continue
        wrong = faults(system, found[system], review)
        if online and not wrong: wrong = look_up(review)
        bad += [f"{path.name}: {w}" for w in wrong]
    return found, lost, bad

def stale(found): return not OUT.exists() or OUT.read_text() != baked(found)

def baked(found):
    """What the game may show. In doubt until somebody has looked; and what is refuted is not there at all."""
    out = {}
    for system, planets in sorted(found.items()):
        rulings, rows = (review_of(system) or {}).get("rulings", {}), []
        for p in planets:
            ruling = rulings.get(p["name"])
            row = {k: v for k, v in p.items() if k not in ("says", "contested")}
            row["verdict"] = ruling["verdict"] if ruling else "disputed" if p.get("contested") else p["says"]
            if ruling: row.update(why=ruling["why"], paper=ruling["paper"])
            if row["verdict"] != "refuted": rows.append(row)
        if rows: out[system] = rows
    note = "Generated by tools/worlds.py. Do not edit. Sources: nasa, the NASA Exoplanet Archive; oec, the Open Exoplanet Catalogue (MIT licence)."
    return json.dumps({"note": note, "systems": out}, ensure_ascii=False, indent=1) + "\n"

RULES = f"""JUDGE THESE PLANETS. For each, say how far astronomers believe it today.
  confirmed  detected, and no later paper seriously doubts it
  disputed   a later paper blames the star or the data, or it was only ever a candidate
  refuted    shown not to exist
Search for the newest paper on each star's planets, then for any that doubts them. One recent paper often settles a whole system.
Cite only a paper you found in this search, never from memory. Unsure? Say disputed.
You cannot add planets or give numbers.
Write one file per system, exactly this shape:
{{"system": "...", "reviewed": "YYYY-MM-DD", "rulings": {{"PLANET": {{"verdict": "confirmed", "why": "under 200 characters", "paper": {{"title": "...", "year": 2024, "arxiv": "2401.01234"}}}}}}}}
A paper without an arXiv number may give "doi" instead. Then run: python3 tools/worlds.py check"""

def brief(system, planets):
    lines = [f"\n## {system}   -> data/reviews/{slug(system)}.json"]
    for p in contested(planets):
        facts = [f"{p[k]:g} {u}" for k, u in (("days", "days"), ("massEarth", "Earth masses"), ("axisAU", "AU")) if k in p]
        lines.append(f"- {p['name']} (round {p['host']}): {', '.join(facts)}, found {p['found']}. NASA lists it without doubts; the Open Exoplanet Catalogue marks it controversial, perhaps out of date")
    return "\n".join(lines)

def gather(folder):
    folder, stars = Path(folder), near_stars()
    with urllib.request.urlopen(f"{TAP}?{urllib.parse.urlencode({'query': ' '.join(QUERY.split()), 'format': 'csv'})}", timeout=90) as reply: text = reply.read().decode()
    if not text.startswith("pl_name,"): sys.exit(f"NASA's archive did not answer with planets: {text[:300]}")
    NASA.parent.mkdir(parents=True, exist_ok=True)
    NASA.write_text(text)
    (NASA.parent / "nasa.txt").write_text(f"Table pscomppars, {TAP}, fetched {date.today()}.\n\nThis research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.\n")
    rev = subprocess.run(["git", "-C", folder, "log", "-1", "--format=%H %cs"], capture_output=True, text=True, check=True).stdout.strip()
    if OEC.exists(): shutil.rmtree(OEC)
    OEC.mkdir(parents=True)
    for path in sorted((folder / "systems").glob("*.xml")):
        root = ET.parse(path).getroot()
        if next(root.iter("planet"), None) is not None and system_of(root, stars): shutil.copy(path, OEC / path.name)
    licence = (folder / "README.md").read_text().split("Copyright (C)", 1)[1]
    (OEC / "SOURCE.txt").write_text(f"Open Exoplanet Catalogue, https://github.com/OpenExoplanetCatalogue/open_exoplanet_catalogue\nRevision {rev}. Files unchanged; only systems we have, and only those with planets.\n\nCopyright (C){licence}")
    print(f"{len(text.splitlines()) - 1} planets from NASA; {len(list(OEC.glob('*.xml')))} systems from revision {rev}")

def main(command="", *rest):
    if command == "gather" and len(rest) == 1: return gather(rest[0])
    found, lost, bad = check("--online" in rest) if command == "check" else (*read_sources(), [])
    waiting = [s for s in found if s != SUN and contested(found[s]) and not review_of(s)]
    if command == "todo":
        for s in waiting: print(f"{s}: {len(contested(found[s]))}")
    elif command == "brief" and rest:
        unknown = [s for s in rest if s not in found]
        if unknown: sys.exit(f"Nothing is known of planets at {', '.join(unknown)}. Names: {', '.join(found)}")
        print(RULES + "".join("\n" + brief(s, found[s]) for s in rest))
    elif command == "check":
        for line in bad: print("WRONG  " + line)
        for line in lost: print("NOT PLACED  " + line)
        print(f"{len(found) - len(waiting)} systems ready, {len(waiting)} waiting, {len(bad)} faults" + (". Reviews pass; data/worlds.json is still to be baked, once all are in" if not bad and stale(found) else ""))
        if bad: sys.exit(1)
    elif command == "bake":
        _, _, bad = check()
        if bad: sys.exit("\n".join(bad))
        OUT.write_text(baked(found))
        print(f"{OUT.name}: {OUT.stat().st_size} bytes")
    else: sys.exit(__doc__)

if __name__ == "__main__": main(*sys.argv[1:])
