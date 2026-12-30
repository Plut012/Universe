#!/usr/bin/env python3
"""Bakes the known faces of four worlds into data/faces/. Run by hand when a source changes; the game reads only what it writes.

  bake_faces.py EARTH MARS.jpg     EARTH: a folder of Natural Earth's ne_50m_*.geojson; MARS: NASA's map
  bake_faces.py --craters MERCURY.kmz PLUTO.kmz     refreshes data/sources/craters.json from the Gazetteer's own files, and draws both worlds again

Every map runs from 180 W to 180 E, north at the top.

  earth.png     red: 0 sea, 150 land, up to 255 where there is a city; green: desert; blue: ice
  mars.png      red: how light the ground is; green: height (none is known here, so flat); blue: ice
  mercury.png, pluto.png     the same

REAL    Earth: coasts, lakes, deserts, ice and cities from Natural Earth 5 (public domain, github.com/nvkelso/natural-earth-vector).
        Mars: NASA's colour map from the Viking orbiters (github.com/nasa/NASA-3D-Resources, "free and without copyright").
        Mercury and Pluto: every named crater, plain and dark region at its place and size, from the IAU's Gazetteer of
        Planetary Nomenclature, run by the USGS (public domain):
        https://asc-planetarynames-data.s3.us-west-2.amazonaws.com/MERCURY_nomenclature_center_pts.kmz, and the same for PLUTO.
PAINTED how a crater is shaped, which craters have rays beyond the few listed, the outlines of Pluto's dark belt, which
        follow by eye what New Horizons saw, and the small craters between the named ones, which come from a fixed seed.
UNKNOWN Pluto south of about 38 S was in winter darkness when New Horizons went by. It is left plain.
"""
import html, json, re, sys, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT, CRATERS = ROOT / "data/faces", ROOT / "data/sources/craters.json"
RADIUS = {"Mercury": 2439.7, "Pluto": 1188}
# Mercury's best-known rayed craters. That they have rays is known; how long each ray is drawn is not measured.
RAYED = {"Debussy", "Hokusai", "Kuiper", "Degas", "Snorri", "Ailey", "Cunningham", "Balanchine", "Bek", "Dominici", "Fonteyn", "Han Kan", "Mena", "Qi Baishi", "Sander", "Xiao Zhao", "Bartók", "Bashō", "Copland", "Tyagaraja", "Stieglitz", "Amaral"}


def save(name, *channels):
    Image.merge("RGB", [Image.fromarray(np.clip(c, 0, 255).astype("uint8")) if not isinstance(c, Image.Image) else c for c in channels]).save(OUT / name, optimize=True)
    print(name, (OUT / name).stat().st_size // 1024, "KB")


def shapes(folder, name, size, keep=lambda p: True, fill=255, on=None):
    """Draws the polygons of one Natural Earth file, at `size` across."""
    image = on or Image.new("L", (size, size // 2))
    pen, k = ImageDraw.Draw(image), size / 360
    for feature in json.loads((folder / f"ne_50m_{name}.geojson").read_text())["features"]:
        if not feature["geometry"] or not keep({key.lower(): v for key, v in feature["properties"].items()}):
            continue
        g = feature["geometry"]
        for rings in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
            part = Image.new("1", image.size) if len(rings) > 1 else None
            where = ImageDraw.Draw(part) if part else pen
            for i, ring in enumerate(rings):
                where.polygon([((x + 180) * k, (90 - y) * k) for x, y, *_ in ring], fill=(0 if i else 1) if part else fill)
            if part:
                image.paste(fill, mask=part)
    return image


def earth(folder):
    W = 2048
    fine = shapes(folder, "land", W * 3)
    shapes(folder, "lakes", W * 3, lambda p: p["scalerank"] <= 1, 0, fine)
    land = np.asarray(fine.resize((W, W // 2), Image.BOX), float) / 255
    city = np.asarray(shapes(folder, "urban_areas", W * 3).resize((W, W // 2), Image.BOX), float) / 255
    desert = shapes(folder, "geography_regions_polys", W, lambda p: p["featurecla"] == "Desert").filter(ImageFilter.GaussianBlur(W / 180))
    ice = shapes(folder, "glaciated_areas", W)
    shapes(folder, "antarctic_ice_shelves_polys", W, on=ice)
    ice = np.maximum(np.asarray(ice, float), 255 * land * (np.arange(W // 2)[:, None] > W / 2 * (150 / 180)))  # Antarctica is ice
    land = np.maximum(land, ice / 255)
    save("earth.png", 150 * land + 105 * np.clip(city * 2.2, 0, 1) ** 0.6 * land, desert, Image.fromarray(ice.astype("uint8")).filter(ImageFilter.GaussianBlur(1)))


def mars(path):
    image = Image.open(path).convert("RGB").resize((1024, 512), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    rgb = np.asarray(image, float)
    light, lat = rgb.mean(2), 90 - (np.arange(512)[:, None] + 0.5) * 180 / 512
    ice = np.clip((rgb[..., 2] - 135) / 60, 0, 1) * (abs(lat) > 62)
    low, high = np.percentile(light[100:420], [1, 97])
    tone = np.round(np.clip((light - low) / (high - low), 0, 1) * 31) * 8
    save("mars.png", tone, np.full(tone.shape, 128.0), np.round(ice * 15) * 17)


class Ground:
    """A bare world to put craters on."""

    def __init__(self, world, W=2048):
        self.km, self.W = RADIUS[world], W
        lon, lat = np.meshgrid((np.arange(W) + 0.5) / W * 2 * np.pi - np.pi, np.pi / 2 - (np.arange(W // 2) + 0.5) / W * 2 * np.pi)
        self.lat, self.lon = np.degrees(lat), np.degrees(lon)
        self.at = np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1).astype("float32")
        self.tone, self.height, self.ice = (np.full((W // 2, W), v, "float32") for v in (128, 0, 0))

    def near(self, lon, lat, far):
        """The rows within `far` radians of a place, and how far each point in them is from it, with the way it lies."""
        a, b = np.radians(lon), np.radians(lat)
        top, end = (int((np.pi / 2 - b + s * far) / np.pi * self.W / 2) for s in (-1, 1))
        rows = slice(max(0, top - 1), min(self.W // 2, end + 2))
        at, up = self.at[rows], np.array([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)])
        east = np.array([-np.sin(a), np.cos(a), 0])
        return rows, np.arccos(np.clip(at @ up, -1, 1)), np.arctan2(at @ np.cross(up, east), at @ east)

    def crater(self, lon, lat, km, dice, deep=1.0, tone=0):
        r = km / 2 / self.km
        rows, far, turn = self.near(lon, lat, r * 2)
        x = far / r * (1 + 0.05 * np.sin(turn * 3 + dice.random() * 6) + 0.03 * np.sin(turn * 7 + dice.random() * 6))
        bowl = np.where(x < 0.8, -1 + 0.25 * np.exp(-((x / 0.18) ** 2)) * (km > 60), np.where(x < 1, -1 + 1.9 * ((x - 0.8) / 0.2) ** 2, 0.9 * np.exp(-np.clip(x - 1, 0, 9) / 0.25)))
        inside = x < 1
        self.height[rows] = np.where(inside, self.height[rows] * 0.25, self.height[rows]) + bowl * deep * np.where(x < 2, 1, 0)
        self.tone[rows] += tone * np.clip((1.05 - x) * 8, 0, 1)

    def rays(self, lon, lat, km, dice):
        r = km / 2 / self.km
        reach = r * (9 if km > 60 else 16)
        rows, far, turn = self.near(lon, lat, reach)
        light = np.zeros(far.shape)
        for _ in range(11):
            way, wide, long = dice.random() * 2 * np.pi, dice.uniform(0.03, 0.08), dice.uniform(0.35, 1)
            off = np.abs((turn - way + np.pi) % (2 * np.pi) - np.pi)
            light = np.maximum(light, np.clip(1.4 - off / wide, 0, 1) * np.clip(1.2 - far / (reach * long), 0, 1))
        self.tone[rows] += 85 * np.maximum(light, np.clip(2.4 - far / r, 0, 1))

    def patch(self, lon, lat, wide, high, by, dice, ragged=0.25, edge=5):
        """A blot of ground `wide` by `high` degrees, lighter or darker `by`."""
        d = (self.lon - lon + 180) % 360 - 180
        angle = np.arctan2((self.lat - lat) / high, d / wide)
        shore = 1 + ragged * sum(np.sin(angle * k + dice.random() * 6) / k for k in (2, 3, 5, 9))
        self.tone += by * np.clip((1 - np.hypot(d / wide, (self.lat - lat) / high) * 2 / shore) * edge, 0, 1)

    def scatter(self, dice, many, least, most, skip=lambda lon, lat: False):
        for _ in range(many):
            lon, lat = dice.uniform(-180, 180), np.degrees(np.arcsin(dice.uniform(-1, 1)))
            if not skip(lon, lat):
                self.crater(lon, lat, min(most, least * (dice.random() + 1e-3) ** -0.55), dice, 0.7)

    def save(self, name):
        save(name, np.round(self.tone / 8) * 8, 128 + np.round(np.clip(self.height, -1.3, 1.1) * 12) * 8, self.ice)


def mercury(places):
    g, dice = Ground("Mercury"), np.random.default_rng(1)
    for name, lon, lat, km, kind in places:
        if kind == "PL":  # the smooth plains are a little lighter than the old ground
            rows, far, turn = g.near(lon, lat, km / 2 / g.km * 1.2)
            g.tone[rows] += (34 if name == "Caloris Planitia" else 14) * np.clip((1 + 0.1 * np.sin(turn * 5) - far / (km / 2 / g.km)) * 6, 0, 1)
    g.scatter(dice, 1500, 28, 90)
    for name, lon, lat, km, kind in sorted((p for p in places if p[4] == "AA"), key=lambda p: -p[3]):
        g.crater(lon, lat, km, dice, tone=-10 if km > 150 else 0)
    for name, lon, lat, km, kind in places:
        if name in RAYED:
            g.rays(lon, lat, km, dice)
    g.save("mercury.png")


def pluto(places):
    g, dice = Ground("Pluto"), np.random.default_rng(2)
    g.tone += 50
    seen = g.lat > -38
    # The dark belt along the equator, from the whale (Belton Regio) westward round to Krun; then the brown ground north of it.
    for lon, lat, wide, high, by in [(135, -6, 66, 26, -125), (90, -9, 60, 20, -110), (40, -8, 60, 16, -80), (-20, -8, 60, 14, -70), (-60, -8, 50, 16, -75), (-153, -9, 34, 14, -115), (128, 14, 80, 22, -35), (-135, 24, 90, 40, -14), (0, 86, 700, 14, -26)]:
        g.patch(lon, lat, wide, high, by, dice)
    g.tone = np.maximum(g.tone, 34)
    # The heart: Sputnik's ice in the west, thinner and paler ground in the east.
    for lon, lat, wide, high, by in [(178, 20, 42, 58, 190), (-160, 8, 40, 46, 70), (172, -14, 24, 30, 90)]:
        g.patch(lon, lat, wide, high, by, dice, 0.12, 9)
    g.tone = np.minimum(g.tone, 250)
    ice = lambda lon, lat: abs((lon - 178 + 180) % 360 - 180) < 22 and -8 < lat < 48
    g.scatter(dice, 700, 22, 60, lambda lon, lat: ice(lon, lat) or lat < -38)
    for name, lon, lat, km, kind in sorted((p for p in places if p[4] == "AA"), key=lambda p: -p[3]):
        g.crater(lon, lat, km, dice)
    g.tone = np.where(seen, g.tone, 150)
    g.height = np.where(seen, g.height, 0)
    g.save("pluto.png")


def craters(paths):
    """Reads the places out of the Gazetteer's files: name, degrees east, degrees north, kilometres across, and its two letters for what it is."""
    found = {}
    for path in paths:
        with zipfile.ZipFile(path) as box:
            name = next(n for n in box.namelist() if n.endswith(".kml"))
            text = box.read(name).decode()
        world = name.split("_")[0].capitalize()
        for mark in re.findall(r"<Placemark.*?</Placemark>", text, re.S):
            of = {k: html.unescape(v).strip() for k, v in re.findall(r'<SimpleData name="(\w+)">(.*?)</SimpleData>', mark, re.S)}
            title = html.unescape(re.search(r"<name>(.*?)</name>", mark, re.S)[1]).strip()
            if of["code"] not in ("AA", "PL", "RE", "TA", "MO") or not of["approval"].startswith("Adopted"):
                continue
            east = (float(of["center_lon"]) + 180) % 360 - 180
            found.setdefault(world, []).append([title, round(east, 2), round(float(of["center_lat"]), 2), float(of["diameter"]), of["code"]])
    note = "Named places on Mercury and Pluto: name, degrees east, degrees north, kilometres across, and what it is (AA crater, PL plain, RE region, TA land, MO mountains). From the IAU/USGS Gazetteer of Planetary Nomenclature, public domain, its own files, read 2026-12-30."
    CRATERS.write_text(json.dumps({"note": note, **{k: sorted(v) for k, v in found.items()}}, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n["))
    print({k: len(v) for k, v in found.items()})


if __name__ == "__main__":
    if sys.argv[1:2] == ["--craters"]:
        craters(sys.argv[2:])
        known = json.loads(CRATERS.read_text())
        mercury(known["Mercury"]); pluto(known["Pluto"])
    else:
        OUT.mkdir(exist_ok=True)
        known = json.loads(CRATERS.read_text())
        earth(Path(sys.argv[1])); mars(sys.argv[2]); mercury(known["Mercury"]); pluto(known["Pluto"])
