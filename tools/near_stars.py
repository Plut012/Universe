#!/usr/bin/env python3
"""How far the near stars are, and which there are: the catalogues behind every star a ship can fly to. See docs/stars.md.

  near_stars.py gather           fetch the near part of CNS5, the Fifth Catalogue of Nearby Stars, into data/sources/
  near_stars.py check [--online] prove data/stars.json and data/dark.json against it; online, also against two other catalogues
  bake_sky.py                    does the baking, with what this file tells it

WHO DECIDES  CNS5 says which stars are near and how far. HYG gives them their names, colours and brightness.
THE RULE     Distances come from data/sources/cns5.csv, or from a paper in PAPERS that measured a pair better, named with the star.
             A star HYG puts near and CNS5 does not know is not near: its distance counts as unknown.
"""
import csv, io, json, math, re, sys, time, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
CNS5 = DATA / "sources/cns5.csv"
LY_PER_PC, NEAR_LY = 3.26156, 20.0
SERVICE = "https://dc.g-vo.org/tap/async"
QUERY = """SELECT cns5_id, gj_id, component_id, n_components, primary_flag, gj_system_primary, hip_id, ra, dec, epoch, parallax, parallax_error, parallax_bibcode,
pmra, pmdec, g_mag, bp_mag, rp_mag, g_mag_resulting, g_rp_resulting FROM cns5.main WHERE parallax > 100 ORDER BY parallax DESC"""
# CNS5 is complete far beyond this, so a star said to be nearer and not in it was misplaced.
KNOWN_LY = 30.0
# Two stars seen this close together, at their distance, are taken to be equally far: the brighter one's distance does for both.
BESIDE_LY = 0.05
# The faintest stars reach about 17 in Gaia's light at ten parsecs, and the brightest brown dwarfs here only 20. Without a Gaia brightness at all it is fainter still.
DARK_FROM = 18.5

# Where CNS5 has only an old satellite's figure for a close pair, which the pair's own motion upset, and somebody has measured it since.
PAPERS = {
    ("559", "AB"): (750.81, 0.38, "Akeson et al. 2021, AJ 162, 14"),
    ("1005", ""): (166.6, 0.3, "Benedict et al. 2016, AJ 152, 141"),
}
# Where good catalogues still disagree by more than 2%, and nobody can say who is right.
UNSURE = {"866": "Three stars too close together to measure one by one. Gaia's fourth release puts one of them at 11.7 light-years."}
MEASURED_BY = {"2020yCat.1350....0G": "Gaia EDR3", "2018A&A...616A...1G": "Gaia DR2", "2007A&A...474..653V": "Hipparcos, van Leeuwen 2007", "2010A&ARv..18...67T": "Torres et al. 2010, A&ARv 18, 67",
               "2015MNRAS.453L.103S": "Sahlmann & Lazorenko 2015, MNRAS 453, L103", "2021ApJS..253....7K": "Kirkpatrick et al. 2021, ApJS 253, 7", "2019ApJS..240...19K": "Kirkpatrick et al. 2019, ApJS 240, 19",
               "2012ApJ...748...74L": "Leggett et al. 2012, ApJ 748, 74", "2012ApJS..201...19D": "Dupuy & Liu 2012, ApJS 201, 19", "2008ApJ...689L..53B": "Burgasser et al. 2008, ApJ 689, L53", "2009A&A...493L..27S": "Schilbach et al. 2009, A&A 493, L27"}
# CNS5 has only numbers. What people call the ones HYG lacks; `check --online` looks each up by its place in the sky.
KNOWN_AS = {"10393": "Teegarden's Star", "12724": "SCR J1845-6357", "11547": "DENIS J1048-3956", "12259": "WISE J1540-5101", "12692": "LSR J1835+3259",
            "11551": "Luhman 16", "11286": "WISE J0855-0714", "11075": "UGPS J0722-0540", "12393": "WISE J1639-6847", "12549": "WISE J1741+2553", "10402": "DENIS J0255-4700",
            "12169": "2MASS J1506+7027", "11204": "2MASS J0817-6155", "11394": "2MASS J0939-2448", "11600": "2MASS J1114-2618", "10528": "WISE J0350-5658", "10582": "2MASS J0415-0935",
            "12260": "WISE J1541-2250", "10218": "SIMP J0136+0933", "11388": "2MASS J0937+2931", "12147": "Gliese 570 D", "845B": "Epsilon Indi B", "229B": "Gliese 229 B"}

def number(text): return float(text) if text not in ("", None) else None

def apart(a, b):
    """Degrees between two places in the sky, each (right ascension, declination)."""
    (ra, dec), (ra2, dec2) = [[math.radians(v) for v in p] for p in (a, b)]
    return math.degrees(2 * math.asin(math.sqrt(math.sin((dec - dec2) / 2) ** 2 + math.cos(dec) * math.cos(dec2) * math.sin((ra - ra2) / 2) ** 2)))

def place(row, year=2000.0):
    """Where a CNS5 star stood in the sky that year. HYG gives 2000."""
    past, dec = (year - float(row["epoch"])) / 3.6e6, float(row["dec"])
    dec_then = dec + (number(row["pmdec"]) or 0) * past
    return (float(row["ra"]) + (number(row["pmra"]) or 0) * past / math.cos(math.radians(dec))) % 360, dec_then

def read():
    """The rows of CNS5, each with `ly`, and `mas`, `error` and `by`: the measurement used."""
    rows = list(csv.DictReader(CNS5.open(encoding="utf-8")))
    for r in rows:
        r["gj_id"], r["gj_system_primary"] = (re.sub(r"\.0$", "", r[k]) for k in ("gj_id", "gj_system_primary")) # Procyon is 280.0 there
        r["mas"], r["error"], r["by"] = PAPERS.get((r["gj_id"], r["component_id"])) or (float(r["parallax"]), float(r["parallax_error"]),
            " and ".join(MEASURED_BY.get(b, b) for b in r["parallax_bibcode"].split(", ")))
        r["ly"] = 1000 / r["mas"] * LY_PER_PC
    return rows

def dark(row):
    """A brown dwarf: too small to burn as a star does."""
    g = number(row["g_mag"])
    return not row["hip_id"] and (g is None or g + 5 * math.log10(row["mas"] / 100) > DARK_FROM)

def called(row): return KNOWN_AS.get(row["gj_id"]) or KNOWN_AS.get(row["gj_id"] + row["component_id"]) or f"GJ {row['gj_id']}{row['component_id']}"

def visual(row):
    """Brightness to the eye from Gaia's bands: Riello et al. 2021, A&A 649, A3, table C.2."""
    x = float(row["bp_mag"]) - float(row["rp_mag"])
    return round(float(row["g_mag"]) + 0.02704 - 0.01424 * x + 0.2156 * x**2 - 0.01426 * x**3, 2)

class Matcher:
    def __init__(self, rows):
        self.hip, self.gj = {}, {}
        for r in rows:
            if r["hip_id"]: self.hip.setdefault(r["hip_id"], []).append(r)
            self.gj.setdefault(r["gj_id"], []).append(r)

    def find(self, star):
        """The CNS5 row that is this HYG star or, for a companion CNS5 does not list by itself, its system's. By number only: stars close in the sky can be far apart."""
        name = re.search(r"(\d+(?:\.\d+)?)\s*([A-D]?)$", star["gl"])
        rows = self.hip.get(star["hip"]) or (name and self.gj.get(name[1])) or []
        letter = name[2] if name else ""
        return next((r for r in rows if letter and letter in r["component_id"]), None) or next((r for r in rows if r["primary_flag"] in ("True", "1")), None) or (rows[0] if rows else None)

def settle(stars):
    """
    Puts HYG's stars where CNS5 has them, in place, and adds what HYG lacks. Returns (measurements, dark ones):
    the first gives, for each star CNS5 knows, by its id, the row its distance rests on; the second is every brown dwarf, with the star it goes round, if any.
    """
    rows, notes, claimed = read(), {}, set()
    matcher = Matcher(rows)
    for s in stars:
        row = matcher.find(s)
        if row:
            claimed.add(row["cns5_id"])
            s["dist"] = 1000 / row["mas"]
            notes[s["id"]] = row
            if apart((float(s["ra"]) * 15, float(s["dec"])), place(row)) > 1 / 60: # HYG has it in the wrong place
                ra, dec = place(row)
                s["ra"], s["dec"] = ra / 15, dec
        elif float(s["dist"]) * LY_PER_PC < KNOWN_LY: s["dist"] = 100000 # HYG's own mark for a distance not to be trusted
    unseen, new = [], [r for r in rows if r["ly"] < NEAR_LY and r["cns5_id"] not in claimed]
    for r in new:
        ra, dec = place(r)
        there = min(stars, key=lambda s: abs(float(s["dec"]) - dec) + abs((float(s["ra"]) * 15 - ra + 180) % 360 - 180) * math.cos(math.radians(dec)))
        if dark(r):
            unseen.append({"row": r, "name": called(r), "ra": ra, "dec": dec, "con": there["con"], "of": next((s["id"] for s in stars if notes.get(s["id"], {}).get("gj_id") in (r["gj_id"], r["gj_system_primary"])), None)})
            continue
        mag, star = visual(r), f"cns5-{r['cns5_id']}"
        notes[star] = r
        stars.append({"id": star, "hip": r["hip_id"], "gl": f"GJ {r['gj_id']}{r['component_id']}", "proper": called(r), "ra": ra / 15, "dec": dec, "dist": 1000 / r["mas"], "mag": mag,
                      "absmag": mag + 5 * math.log10(r["mas"] / 100), "ci": "", "spect": "", "con": there["con"], "comp_primary": "", "magEstimated": True})
    return notes, unseen

def fields(row):
    """What a near star says of its own distance."""
    return {"parallax": round(row["mas"], 3), "parallaxError": round(row["error"], 3), "measured": row["by"], **({"unsure": UNSURE[row["gj_id"]]} if row["gj_id"] in UNSURE else {})}

# --- Fetching and checking -------------------------------------------------------------------------

def call(address, **form):
    """A page of the catalogue service. With a form, it is posted."""
    asked = urllib.request.Request(address, data=urllib.parse.urlencode(form).encode() if form else None, headers={"User-Agent": "generic-client"})
    with urllib.request.urlopen(asked, timeout=90) as reply: return reply.geturl(), reply.read().decode()

def ask(query, patience=900):
    """The answer to a query, as CSV. Left with the service as a job and called for, since a look through all of Gaia takes minutes when it is busy."""
    try:
        job, _ = call(SERVICE, LANG="ADQL", FORMAT="csv", MAXREC=20000, REQUEST="doQuery", QUERY=" ".join(query.split()))
        call(f"{job}/phase", PHASE="RUN")
        until = time.monotonic() + patience
        while (phase := call(f"{job}/phase")[1].strip()) in ("PENDING", "QUEUED", "EXECUTING"):
            if time.monotonic() > until: sys.exit("The catalogue service is taking too long. Try again later.")
            time.sleep(5)
        if phase != "COMPLETED": sys.exit(f"The catalogue service gave up ({phase}): {call(f'{job}/error')[1][:300]}")
        text = call(f"{job}/results/result")[1]
    except OSError as error: sys.exit(f"The catalogue service did not answer: {error}")
    if text.lstrip().startswith("<") or len(text.splitlines()) > 20000: sys.exit(f"The catalogue service did not answer with a whole table: {text[:300]}")
    return text

def gather():
    text = ask(QUERY)
    CNS5.write_text(text)
    (CNS5.parent / "cns5.txt").write_text(f"""The Fifth Catalogue of Nearby Stars (CNS5), Golovin et al. 2023, A&A 670, A19.
Table cns5.main at https://dc.g-vo.org/tap, fetched {date.today()}: every row with a parallax over 100 mas, twenty of its columns, values unchanged.
Licence: Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/

Most of its parallaxes are from the European Space Agency mission Gaia (https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing and Analysis Consortium.
""")
    print(f"{len(text.splitlines()) - 1} rows of CNS5")

def ours():
    stars = [s for s in json.loads((DATA / "stars.json").read_text()) if s.get("system")]
    return stars, json.loads((DATA / "dark.json").read_text())

def faults(stars, unlit):
    """Everything in the baked files that the sources do not bear out."""
    rows, bad = read(), []
    near = [r for r in rows if r["ly"] < NEAR_LY]
    ways = {id(r): place(r) for r in near}
    at = {id(s): (s["ra"], s["dec"]) for s in stars + unlit}
    for s in stars + unlit:
        if not s["ly"] or not 0 < s["ly"] < NEAR_LY: bad.append(f"{s['name']} is {s['ly']} light-years away, which is not within {NEAR_LY:g}")
        elif abs(1000 / s["parallax"] * LY_PER_PC - s["ly"]) > 0.006: bad.append(f"{s['name']} is not where its own measurement puts it")
        if not any(abs(r["mas"] - s["parallax"]) < 0.0006 and r["by"] == s["measured"] and apart(at[id(s)], ways[id(r)]) * math.radians(1) * s["ly"] < 0.25 for r in near):
            bad.append(f"{s['name']}: no catalogue has it at {s['parallax']} mas there")
    for r in near:
        if not any(apart(at[id(s)], ways[id(r)]) < 0.03 for s in stars + unlit): bad.append(f"{called(r)} is missing, {r['ly']:.2f} light-years away")
    names = [s["name"] for s in stars + unlit]
    bad += [f"two things are called {n}" for n in sorted({n for n in names if names.count(n) > 1})]
    return bad

def second_look(stars, unlit):
    """Every distance and every absence, against the 10 parsec sample and Gaia's fourth release. Read, compared and dropped: neither is kept here."""
    ten = list(csv.DictReader(io.StringIO(ask("SELECT obj_cat, obj_name, common_name, simbad_name, ra, dec, epoch, parallax, pmra, pmdec FROM tenpc.main WHERE parallax > 150"))))
    time.sleep(2)
    gaia = list(csv.DictReader(io.StringIO(ask("SELECT ra, dec, pmra, pmdec, parallax, parallax_error, unreliable_astrometry FROM gaia.dr4lite WHERE parallax > 155 AND parallax_error < 2"))))
    # Gaia flags most of its mistakes itself. And a star this near moves across the sky: what stands still is another.
    gaia = [{**g, "epoch": 2017.5} for g in gaia if g["unreliable_astrometry"] == "0" and math.hypot(number(g["pmra"]) or 0, number(g["pmdec"]) or 0) > 50]
    bad, said, gaps, alone = [], [], [], {s["name"] for s in stars + unlit}
    for what, rows in (("the 10 parsec sample", [t for t in ten if t["obj_cat"] != "Planet"]), ("Gaia DR4", gaia)):
        spots = [(place(r), 1000 / float(r["parallax"]) * LY_PER_PC, r) for r in rows]
        met = 0
        for s in stars + unlit:
            close = [ly for spot, ly, _ in spots if apart(spot, (s["ra"], s["dec"])) < 0.02]
            if not close: continue
            met += 1
            alone.discard(s["name"])
            off = min((ly / s["ly"] - 1 for ly in close), key=abs)
            gaps.append(abs(off))
            if abs(off) > 0.02 and "unsure" not in s: bad.append(f"{s['name']}: {s['ly']} light-years here, {s['ly'] * (1 + off):.2f} in {what}")
        said.append(f"{met} of {len(stars) + len(unlit)} are in {what}")
        for spot, ly, r in spots:
            if ly < NEAR_LY and not any(apart(spot, (s["ra"], s["dec"])) < 0.03 for s in stars + unlit): bad.append(f"{r.get('obj_name') or 'A star'} at {spot[0]:.3f} {spot[1]:.3f}, {ly:.2f} light-years, is in {what} and not here")
    for gj, name in KNOWN_AS.items():
        s = next((s for s in stars + unlit if s["name"] == name), None)
        there = [r for r in ten if s and r["obj_cat"] != "Planet" and apart(place(r), (s["ra"], s["dec"])) < 0.03]
        digits = lambda t: re.sub(r"[^a-z0-9]", "", t.lower().replace("epsilon indi", "eps ind").replace("gliese", "gj"))
        # "WISE J0855-0714" is short for "WISEA J085510.74-071442.5".
        short = re.match(r"\S+ J(\d{4})([+-]\d{4})", name)
        if not any((short and re.search(rf"J{short[1]}[\d.]*{re.escape(short[2])}", n)) or digits(n).startswith(digits(name)) for r in there for n in (r["obj_name"], r["common_name"], r["simbad_name"])):
            bad.append(f"GJ {gj} is called {name} here; at that place the 10 parsec sample has {', '.join(r['obj_name'] for r in there) or 'nothing'}")
    gaps.sort()
    said.append(f"half agree within {100 * gaps[len(gaps) // 2]:.2f}%, nine in ten within {100 * gaps[len(gaps) * 9 // 10]:.2f}%")
    if alone: said.append(f"in neither: {', '.join(sorted(alone))}")
    return bad, said

def main(command="", *rest):
    if command == "gather": return gather()
    if command != "check": sys.exit(__doc__)
    stars, unlit = ours()
    bad, said = faults(stars, unlit), []
    if "--online" in rest:
        more, said = second_look(stars, unlit)
        bad += more
    for line in bad: print("WRONG  " + line)
    print("; ".join([f"{len(stars)} stars in {len({s['system'] for s in stars})} systems and {len(unlit)} brown dwarfs, {len(bad)} faults", *said]))
    if bad: sys.exit(1)

if __name__ == "__main__": main(*sys.argv[1:])
