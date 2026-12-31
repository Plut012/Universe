#!/usr/bin/env python3
"""Pack the naked-eye stars, and every star within 20 light-years, for the browser.

Usage: python3 -I tools/bake_sky.py path/to/hyg_v44.csv.gz data/
Sources: HYG, https://codeberg.org/astronexus/hyg (CC BY-SA 4.0), for names, brightness and colour; the file is
  https://codeberg.org/astronexus/hyg/media/branch/main/data/hyg/CURRENT/hyg_v44.csv.gz. Which stars are near, and
  how far, is from CNS5 in data/sources/ (CC BY 4.0), through tools/near_stars.py. See docs/stars.md.

sky.bin: 8 bytes a star, little-endian
  uint16 right ascension  0..65535 = 0..360 degrees
  int16  declination      -32767..32767 = -90..90 degrees
  uint16 distance         tenths of a light-year; UNKNOWN_LY means not measured
  uint8  magnitude        (value / 16) - 2
  uint8  colour index B-V (value / 80) - 0.5
  Stars fainter than magnitude 13.9 are stored as 13.9 here; stars.json has the true figure.
sky-faint.bin: the same 8 bytes for the stars too faint for sky.bin, down to magnitude FAINT_TO:
  what a dark-adapted eye sees from space, and a little beyond. Loaded only by src/space/.
stars.json: every named star and every near one, with `index` = its position in sky.bin
  Near stars also carry `system`, the name of the brightest star they belong with (often themselves);
  `parallax` and `parallaxError` in thousandths of an arcsecond and `measured`, by whom: what `ly` rests on;
  `distanceOf`, for a companion that is given its star's distance; `unsure`, where good catalogues disagree;
  `colourEstimated` where the catalogue has no colour and one was put in from the star's type, and
  `magEstimated` where the brightness to the eye was worked out from Gaia's.
dark.json: the brown dwarfs within 20 light-years, which give no light to steer by: the same measurements, and
  `system` for those that go round a star. Not in sky.bin, and nowhere a ship can go.
"""
import csv, gzip, json, math, struct, sys
sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent)) # python3 -I leaves it out
import near_stars

LY_PER_PC, NEAR_LY = near_stars.LY_PER_PC, near_stars.NEAR_LY
FAINTEST = 5.6
FAINT_TO = 7.6
UNKNOWN_LY = 6000.0
# HYG links most companions through comp_primary, but not wide ones such as Proxima, 0.19 ly from
# Alpha Centauri. The closest unrelated pair within 20 ly is farther apart than this.
TOGETHER_LY = 0.25

def clamp(v, lo, hi): return max(lo, min(hi, v))

def catalogue_name(r):
    return r["proper"] or " ".join(r["gl"].split()) or f"HIP {r['hip']}"

def colour(r):
    """B-V, and whether it had to be guessed from the spectral type or, failing that, the faintness."""
    if r["ci"]: return float(r["ci"]), False
    white_dwarf = r["spect"].startswith("D")
    red_dwarf = r["spect"].lstrip("d").startswith("M") or (float(r["absmag"]) > 9 and not white_dwarf)
    return (0.1 if white_dwarf else 1.8 if red_dwarf else 0.6), True

def systems(rows):
    """id -> the brightest star of its system, for every star near the Sun."""
    near = {r["id"]: r for r in rows if float(r["dist"]) * LY_PER_PC < NEAR_LY}
    leader = {i: i for i in near}
    def find(i):
        while leader[i] != i: i = leader[i]
        return i
    at = {i: where(r) for i, r in near.items()}
    for i, r in near.items():
        if r["comp_primary"] in near: leader[find(i)] = find(r["comp_primary"])
        for j in near:
            if math.dist(at[i], at[j]) < TOGETHER_LY: leader[find(i)] = find(j)
    groups = {}
    for i in near: groups.setdefault(find(i), []).append(i)
    return {i: min((near[j] for j in g), key=lambda r: float(r["mag"])) for g in groups.values() for i in g}

def where(r):
    ra, dec, ly = math.radians(float(r["ra"]) * 15), math.radians(float(r["dec"])), float(r["dist"]) * LY_PER_PC
    return ly * math.cos(dec) * math.cos(ra), ly * math.cos(dec) * math.sin(ra), ly * math.sin(dec)

def together(rows, system, notes):
    """Companions measured one by one come out light-years apart by chance. One seen beside its star is as far as its star."""
    lent = {}
    for r in rows:
        lead = system.get(r["id"])
        if not lead or lead is r: continue
        sky = [(float(s["ra"]) * 15, float(s["dec"])) for s in (r, lead)]
        if math.radians(near_stars.apart(*sky)) * float(lead["dist"]) * LY_PER_PC < near_stars.BESIDE_LY:
            r["dist"], notes[r["id"]], lent[r["id"]] = lead["dist"], notes[lead["id"]], catalogue_name(lead)
    return lent

def pack(ra, dec, ly, mag, ci):
    return struct.pack("<HhHBB", clamp(round(ra / 360 * 65535), 0, 65535),
        round(dec / 90 * 32767), clamp(round(ly * 10), 0, 65535),
        clamp(round((mag + 2) * 16), 0, 255), clamp(round((ci + 0.5) * 80), 0, 255))

def main(src, out):
    packed, faint, named, unknown = bytearray(), bytearray(), [], 0
    with gzip.open(src, "rt", encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if r["proper"] != "Sol" and r["mag"]]
    notes, unseen = near_stars.settle(rows)
    system = systems(rows)
    lent = together(rows, system, notes)
    for r in rows:
        near = r["id"] in system
        name = catalogue_name(r) if near else r["proper"]
        mag = float(r["mag"])
        if mag > FAINT_TO and not near: continue
        ra, dec = float(r["ra"]) * 15, float(r["dec"])
        ci, guessed = colour(r)
        pc = float(r["dist"])
        known = pc < 99999          # HYG marks dubious distances as 100000
        ly = pc * LY_PER_PC if known else UNKNOWN_LY
        if mag > FAINTEST and not near:
            faint += pack(ra, dec, ly, mag, ci)
            continue
        unknown += not known
        if name:
            named.append({"name": name, "index": len(packed) // 8, "ra": round(ra, 4),
                          "dec": round(dec, 4), "ly": round(ly, 2) if known else None,
                          "mag": mag, "ci": ci, "spectrum": r["spect"], "con": r["con"]})
            if near:
                named[-1].update(system=catalogue_name(system[r["id"]]), **near_stars.fields(notes[r["id"]]))
                if r["id"] in lent: named[-1]["distanceOf"] = lent[r["id"]]
                if r.get("magEstimated"): named[-1]["magEstimated"] = True
            if near and guessed: named[-1]["colourEstimated"] = True
        packed += pack(ra, dec, ly, mag, ci)
    dark = []
    for d in unseen:
        lead = system.get(d["of"])
        row = notes[lead["id"]] if lead else d["row"]
        dark.append({"name": d["name"], "ra": round(d["ra"], 4), "dec": round(d["dec"], 4), "ly": round(row["ly"], 2), "con": d["con"], **near_stars.fields(row),
                     **({"system": catalogue_name(lead), "distanceOf": catalogue_name(lead)} if lead else {})})
    out = Path(out)
    (out / "dark.json").write_text(json.dumps(dark, ensure_ascii=False, indent=1))
    (out / "sky.bin").write_bytes(packed)
    (out / "sky-faint.bin").write_bytes(faint)
    (out / "stars.json").write_text(json.dumps(named, ensure_ascii=False, indent=1))
    print(f"{len(packed)//8} stars, {len(packed)} bytes, {len(named)} named, {unknown} without a distance, {len(system)} near stars in {len({s['id'] for s in system.values()})} systems, {len(dark)} brown dwarfs; {len(faint)//8} faint stars")

main(*sys.argv[1:])
