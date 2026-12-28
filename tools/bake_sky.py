#!/usr/bin/env python3
"""Pack the naked-eye stars from the HYG catalogue for the browser.

Usage: python3 -I tools/bake_sky.py path/to/hyg_v44.csv.gz data/
Source: https://codeberg.org/astronexus/hyg (CC BY-SA 4.0)

sky.bin: 8 bytes a star, little-endian
  uint16 right ascension  0..65535 = 0..360 degrees
  int16  declination      -32767..32767 = -90..90 degrees
  uint16 distance         tenths of a light-year; UNKNOWN_LY means not measured
  uint8  magnitude        (value / 16) - 2
  uint8  colour index B-V (value / 80) - 0.5
stars.json: every named star, with `index` = its position in sky.bin
"""
import csv, gzip, json, struct, sys
from pathlib import Path

LY_PER_PC = 3.26156
FAINTEST = 5.6
UNKNOWN_LY = 6000.0
# Too faint for the eye, but worth finding on a dial.
KEEP = {"Proxima Centauri", "Barnard's Star", "Wolf 359", "Lalande 21185", "Ross 154"}

def clamp(v, lo, hi): return max(lo, min(hi, v))

def main(src, out):
    packed, named, unknown = bytearray(), [], 0
    with gzip.open(src, "rt", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            name = r["proper"]
            if name == "Sol" or not r["mag"]: continue
            mag = float(r["mag"])
            if mag > FAINTEST and name not in KEEP: continue
            ra, dec = float(r["ra"]) * 15, float(r["dec"])
            ci = float(r["ci"]) if r["ci"] else 0.6
            pc = float(r["dist"])
            known = pc < 99999          # HYG marks dubious distances as 100000
            ly = pc * LY_PER_PC if known else UNKNOWN_LY
            unknown += not known
            if name:
                named.append({"name": name, "index": len(packed) // 8, "ra": round(ra, 4),
                              "dec": round(dec, 4), "ly": round(ly, 2) if known else None,
                              "mag": mag, "ci": ci, "spectrum": r["spect"], "con": r["con"]})
            packed += struct.pack("<HhHBB", clamp(round(ra / 360 * 65535), 0, 65535),
                round(dec / 90 * 32767), clamp(round(ly * 10), 0, 65535),
                clamp(round((mag + 2) * 16), 0, 255), clamp(round((ci + 0.5) * 80), 0, 255))
    out = Path(out)
    (out / "sky.bin").write_bytes(packed)
    (out / "stars.json").write_text(json.dumps(named, ensure_ascii=False, indent=1))
    print(f"{len(packed)//8} stars, {len(packed)} bytes, {len(named)} named, {unknown} without a distance")

main(*sys.argv[1:])
