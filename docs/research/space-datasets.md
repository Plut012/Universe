# Real space datasets for a vibey, immersive exploration simulator
Research date: 2026-12-28. Research only; nothing was built.

## How to read the claim tags
- **[T]** tested by me with a small live request today
- **[D]** stated in the provider's own documentation (read via fetch; summaries, not verbatim)
- **[S]** secondhand (web search summary of a source I did not open)
- **[I]** my inference or general background knowledge; check before relying on it
- **[U]** could not verify

"CORS yes" means the response carried `Access-Control-Allow-Origin` when I sent `Origin: https://example.com`. A browser can then call it directly.

## 0. Findings that shape the choice
1. **Gaia DR4 is out** (released 2026-12-02 [S]; DR4 tables answer queries [T]; ESA says it is available [D] https://www.cosmos.esa.int/web/gaia/dr4).
2. **Gaia is non-commercial.** ESA: "Gaia data are distributed under the CC BY-NC 3.0 IGO license" [D] https://www.cosmos.esa.int/web/gaia-users/license . Commercial use goes through ESA's archive terms; prior authorisation reportedly required (data.licences@esa.int) [S].
3. **Raw Gaia is a bad thing to render unfiltered.** In DR4, `parallax>100` (within 10 pc) returns **217,517** sources; DR3 returns 315. With `parallax_over_error>10` DR4 still gives 137,397; adding `ruwe<1.4` gives 3,301 (DR3 with the same cut: 238) [T]. The top DR4 row claims parallax 3125 mas, four times closer than any known star [T]. Most of the excess is surely spurious [I].
4. **Raw Gaia also lacks the brightest stars.** A DR3 cone search on Sirius's position returned only an 8.5-mag source [T]; only 150 DR3 sources are G<3 [T]. A sky built from Gaia alone looks wrong to anyone who knows Orion or Sirius [I].
5. **Most astronomy APIs cannot be called from a browser** (Gaia TAP, Exoplanet Archive, JPL SSD, MAST: no CORS header [T]). Plan on a small build step that bakes static files. That suits an immersive app anyway.

---
## 1. Stars and galaxy

### 1a. AT-HYG and HYG (compact star catalogs)
- **Holds:** AT-HYG v4.0: >2.5M stars, Tycho-2 base + Gaia DR3 + HIP + Yale BSC + Gliese + IAU names [D] https://codeberg.org/astronexus/athyg . Columns include `gaia, hip, hd, hr, gl, proper, con, ra, dec, dist (pc), x0,y0,z0, mag, absmag, ci, rv, pmra, pmdec, vx,vy,vz, spect` and a source flag per group [T]. True 3D position, velocity, colour. No imagery.
  - HYG v4.4: 119,614 stars [D] https://codeberg.org/astronexus/hyg
- **Access:** gzipped CSV, no key. Sizes [T]: HYG 13.6 MB; AT-HYG mag≤10 subset (332,178 stars [D]) 27.6 MB; full AT-HYG 200 MB. A packed binary of position+colour+magnitude for 332k stars should be about 5–8 MB [I]. The files are Git LFS; use the `/media/branch/main/...` URL (the `/raw/` one returns a pointer). The `/media/` response showed no CORS header [T], so self-host.
- **Licence:** CC BY-SA 4.0 [D]. Commercial use allowed with attribution and share-alike. **Tension [I]:** AT-HYG draws distances and velocities from Gaia, which ESA licenses NC. Whether the CC BY-SA relicence is valid for commercial use is unresolved [U].
- **Maintained:** Codeberg is current home; the old GitHub HYG repo is archived [T].
- **Experience:** fly out from the Sun and watch constellations shear apart; click a named star; run time ±100,000 years with real velocities; "see the Sun from there".
- **Catch:** 332k stars is a neighbourhood plus bright distant stars, not a galaxy; the Milky Way band must come from elsewhere. Magnitude cut makes density fall off with distance (selection effect) [I]. HYG marks dubious distances as ≥100000 pc [D]. Linear motion is wrong over long spans and for binaries [I]. Single maintainer.

### 1b. Gaia DR3 / DR4
- **Holds:** DR4 ~2.8 billion processed sources; ~2 billion in `gaia_source`; 66 months; ~400 TB, mostly epoch data [D] https://www.cosmos.esa.int/web/gaia/dr4 . Position, parallax, proper motion, RV for a subset, BP–RP colour, temperatures. DR4 tables include `gaia_exoplanet_candidates` (9,595 rows), `bh_two_body_orbit`, `nearest_stars_dynamics`, epoch products [T].
- **Access:** TAP/ADQL, no key for small queries: https://gea.esac.esa.int/tap-server/tap/sync . CSV/JSON/VOTable. **No CORS** [T]. It returned intermittent **503s** several times today [T] (maybe post-release load [I]). Partner mirrors exist [D]; ARI's query timed out for me, though its capabilities page answered [T].
- **Licence:** CC BY-NC 3.0 IGO [D].
- **Experience:** unmatched depth: a real Milky Way made of points; star-wobble replays from DR4 epoch astrometry [I].
- **Catch:** section 0 items 3–4. `1/parallax` is badly biased when `parallax_over_error` is small; use the Bailer-Jones geometric distances for DR3 [I]. DR4 known-issues list was still "to be provided" on the ESA page [D].
- **Gaia DR3 → DR4 IDs:** not guaranteed equal; use `gaiadr4.dr3_neighbourhood` (tested: one row, same ID) [T].

### 1c. Hipparcos / Yale Bright Star Catalogue
- Hipparcos (I/239, ~118k stars [I]) reachable via the VizieR mirror https://vizier.cfa.harvard.edu (CORS yes [T]). The Strasbourg TAP timed out and SIMBAD TAP returned "Page unavailable" [T]. VizieR licence page I tried returned 404 [U].
- BSC (~9,100 naked-eye stars [I]): the Harvard page failed TLS certificate check [T]. Both are folded into HYG/AT-HYG, so there is no reason to use them directly.

---
## 2. Exoplanets

### NASA Exoplanet Archive
- **Holds:** `pscomppars`: **6,488 planets**; 6,460 with distance, 5,939 with equilibrium temperature, 6,438 with radius, 6,129 with `gaia_dr3_id`, 6,177 with stellar Teff [T]. Within 100 pc: 1,624 planets around 1,101 hosts [T]. Orbit period, semi-major axis, HIP/HD names.
- **Access:** TAP, CSV/JSON, no key: https://exoplanetarchive.ipac.caltech.edu/TAP/sync . No CORS [T]. Whole useful table ~1–2 MB CSV [I].
- **Licence:** acknowledgement requested: "This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology…" [T/D] https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html . No explicit commercial licence found [U].
- **Experience:** visit real systems; stand "on" TRAPPIST-1 e; see which naked-eye stars have planets.
- **Catch:** **no planet's appearance is known** (a handful of direct images and atmosphere spectra aside [I]). 1,557 radii are *calculated*, not measured [T] (flag in `pl_rade_reflink`). Masses are often M·sin i (`pl_bmassprov`). Composite table mixes values from different papers, so a row may not be self-consistent [I].

### Open Exoplanet Catalogue
- XML, hierarchical (binaries, moons-like structure), MIT [D README badge], pushed 2026-12-27 [T] https://github.com/OpenExoplanetCatalogue/open_exoplanet_catalogue . Now largely imported from the NASA archive [D]. Use only for its multiple-star system trees.
- exoplanet.eu: not checked [U].

---
## 3. Solar system

### JPL Small-Body Database + Horizons
- **Holds:** **1,608,255** small bodies (count varied by query) [T] with orbital elements (e,a,i,om,w,ma,epoch,H); 43,742 NEOs [T]. Horizons gives state vectors for planets, moons, spacecraft over time (tested Voyager 1; trajectory is a 2022 refit of tracking that ended 1992, extrapolated) [T]. Close approaches (`cad.api`) [T].
- **Access:** https://ssd-api.jpl.nasa.gov/sbdb_query.api , https://ssd.jpl.nasa.gov/api/horizons.api . No key. **No CORS** [T]. Docs: one request at a time; **"You may not embed these APIs in your website"**; User-Agent should carry product, version and contact [D] https://ssd-api.jpl.nasa.gov/doc/ . So bake offline. (My few test calls used a generic User-Agent without contact info, per the privacy constraint.)
- **Licence:** US government work; credit NASA/JPL-Caltech [I]; no explicit licence text found [U].
- **Experience:** a time machine: 1.6M rocks orbiting, Kirkwood gaps and Trojans appear by themselves; ride Voyager; tonight's close flyby (2024 XH2 on 2026-12-28 at 0.041 au [T]).
- **Catch:** true scale is emptiness, so scale must be cheated. Two-body propagation drifts from the epoch, badly for close encounters [I]. Asteroid shape and colour unknown for almost all [I].

### Minor Planet Center
- `MPCORB.DAT.gz` 96 MB, updated daily, CORS yes [T] https://minorplanetcenter.net/iau/MPCORB/MPCORB.DAT.gz . New API at data.minorplanetcenter.net answered with a content-type error to my bare GET (needs a JSON body) [T]. Terms not verified [U].

### SPICE kernels (NAIF)
- Planetary ephemeris `de440s.bsp` 32 MB, downloadable [T] https://naif.jpl.nasa.gov/pub/naif/generic_kernels/ . Binary; needs a SPICE library. Precise spacecraft/instrument pointing. Overkill unless recreating mission flybys [I].

---
## 4. Planetary surfaces

### NASA Solar System Treks (WMTS tiles)
- Mars Viking colour (232 m), Mars MOLA colour shade (463 m), Moon LRO WAC mosaic tiles all returned JPEG with **CORS `*`** [T] e.g. https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/0/0/0.jpg . No key.
- API page states no usage terms or rate limits [D] https://trek.nasa.gov/tiles/apidoc/trekAPI.html [U]. Server timestamps on tiles are 2017–2018 [T]; long-term support unknown.
- **Catch:** shaded-relief tiles are pictures, not height data. Need DEMs for 3D terrain.

### Elevation and textures
- **CGI Moon Kit** (NASA SVS 4720): LROC colour 2K–27K and LOLA displacement at 4/16/64 px per degree; 1440×720 height map is 2–4 MB, 4096×2048 colour TIFF 12–59 MB [D] https://science.nasa.gov/svs/cgi-moon-kit . "Optimized for aesthetics, not science" [D]. Ideal for a browser Moon.
- **USGS Astrogeology**: global MOLA DEM GeoTIFF 463 m, redirects to an S3 bucket [T] (https://planetarymaps.usgs.gov/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif); the S3 response's size/CORS were not captured [U]. Their WMS answered with an XML error to my layer name [T], so not confirmed working.
- **PDS MOLA MEGDR** 4 px/deg grid: 2.07 MB, range requests accepted [T] https://pds-geosciences.wustl.edu/
- **HiRISE**: 25–50 cm Mars DTMs, patchy coverage [I]. The PDS index returned HTTP 500 and the policy URL I tried returned 404 [T]; credit "NASA/JPL/University of Arizona" [I].
- **CDS HiPS planets**: CDS lists Mars (MOLA DEM, CTX, THEMIS, Viking) and Moon (LROC, Kaguya) tile sets [T].
- **Licence:** NASA media generally not copyrighted in the US; commercial use generally fine; no logo use or implied endorsement; third-party content excluded [D] https://www.nasa.gov/nasa-brand-center/images-and-media/ . ESA/Arizona State contributions may carry their own terms [I].
- **Experience:** stand in Valles Marineris at real scale; a sunrise across lunar craters with a real sun angle.
- **Catch:** only a few worlds; resolution collapses when you walk up close; heavy reprojection of polar data.

---
## 5. Deep sky and cosmology

| Source | What | Access / size | Licence | Catch |
|---|---|---|---|---|
| **OpenNGC** https://github.com/mattiaverga/OpenNGC | ~14k NGC/IC/Messier with type, size, magnitude [I count] | one 3.9 MB CSV, CORS `*` [T]; pushed 2026-12-13 [T] | CC-BY-SA-4.0 (+MIT for code) [T file list] | 2D only for most; distances need another source |
| **CDS HiPS / Aladin** https://alasky.cds.unistra.fr | zoomable all-sky tiles: DSS colour, 2MASS, AllWISE, JWST outreach fields | tiles + `hips2fits` cutouts, CORS `*` [T]; DSS all-sky preview 0.8 MB [T] | HiPS packaging ODbL-1.0 [T `properties`]; **underlying DSS is CC BY-NC-SA 4.0, no for-profit use** [D] https://stdatu.stsci.edu/data_use.html ; 2MASS/WISE/JWST credit owners | imagery is 2D, painted on a sphere |
| **2MRS** http://tdc-www.harvard.edu/2mrs/ | ~43.5k galaxies with redshift, 91% of sky [S] | small table; page reachable [T] | not stated [U] | redshift distances; local motions distort |
| **SDSS DR19** https://skyserver.sdss.org | millions of spectra, ra/dec/z/class | SQL web API, CORS `*` [T] (DR18 also works) | images CC-BY per policy; page also says public release data are public domain [T] https://sdss.org/collaboration/image-use-policy/ ; older pages restricted commercial use [S] | footprint has large gaps |
| **DESI DR1** https://data.desi.lbl.gov/doc/releases/dr1/ | 13.0M galaxies, 1.6M quasars, 4.1M stars (main survey) [D] | FITS; no CORS [T] | CC BY 4.0, commercial OK [D] https://data.desi.lbl.gov/doc/acknowledgments/ | heavy FITS processing; wedge-shaped coverage |

- **Experience:** the zoom-out finale: the cosmic web. DESI/SDSS subsampled to ~500k points is a few MB [I].
- **Catch (all redshift maps):** radial "Fingers of God" are velocity artefacts, not real structure; distance from z depends on a chosen cosmology [I].
- Cosmicflows-4 (galaxy distances and flows) is worth a look; not checked [U].

### 3D interstellar dust (strong find)
- Edenhofer et al. 2024: dust density in 3D out to 1.25 kpc, built from 54 million stars [S] https://www.aanda.org/articles/aa/full_html/2024/05/aa47628-23/aa47628-23.html . Data on Zenodo, **CC BY 4.0** [T] https://zenodo.org/records/10658339 . Mean/std HEALPix 3.25 GB; XYZ grid 15.7 GB; samples 19.5 GB [T].
- **Experience:** fly through the actual clouds around the Sun: Orion, Taurus, the Local Bubble wall. Volumetric nebula atmosphere that is data, not art.
- **Catch:** one-time heavy preprocessing to a small 3D texture (e.g. 256³ ≈ 16 MB uncompressed) [I]. Dust opacity, not glowing gas: colour and light are artistic. Stops at 1.25 kpc.

---
## 6. Imagery

| Source | Access | Terms | Catch |
|---|---|---|---|
| NASA Image and Video Library https://images-api.nasa.gov | no key; search API CORS `*` [T]; image files showed **no** CORS header [T] (fine in `<img>`, not as a WebGL texture) | NASA media rules [D] | mixed artists' concepts and real images [I] |
| MAST (JWST/Hubble) https://mast.stsci.edu | name lookup works, no CORS [T] | mostly CC0 / public domain; community products CC BY 4.0 [D] | raw FITS need processing into pretty images |
| ESA/Webb https://esawebb.org/copyright/ | downloads | CC BY 4.0; music and code excluded [T] | curated set, not a database |
| APOD | **old api.nasa.gov version to be archived 2026-12-01; new: https://science.nasa.gov/wp-json/wp/v2/apod-basic** [T header notice; new endpoint 200 with CORS] | many images are copyrighted by their authors [T] https://apod.nasa.gov/apod/lib/about_apod.html | do not treat as free imagery |
| Mars rover raw images https://mars.nasa.gov/rss/api/?feed=raw_images&category=msl&feedtype=json | feed works, CORS `*`, new images from sol 5112 [T]; image files no CORS [T] | NASA media rules | feed is undocumented [I]; **the official api.nasa.gov Mars Rover Photos API is archived** [T] https://api.nasa.gov/assets/html/header.html |
| EPIC full-Earth photos https://epic.gsfc.nasa.gov/api/natural | CORS `*`, includes spacecraft, Moon and Sun vectors [T] | NASA | latest entries a few days old [T] |

api.nasa.gov `DEMO_KEY`: the response header showed a limit of 10 [T]; documented figures are 30/hour, 50/day, and 1,000/hour with a free signup key [S].

---
## 7. Live and time-based

| Source | Holds | Tested | Terms / rules | Catch |
|---|---|---|---|---|
| CelesTrak GP https://celestrak.org/NORAD/elements/gp.php | orbital elements; Starlink group 1.7 MB CSV | 200, CORS `*` [T] | download once per 2 h update; stop on errors or get firewalled [D] https://celestrak.org/usage-policy.php ; no licence stated | catalog numbers passed 5 digits 2026-07-11; TLE format no longer serves new objects, use JSON/CSV [D] |
| wheretheiss.at | ISS lat/lon/alt | CORS `*`, 350 req/5 min [T] | third party, terms [U] | just compute from CelesTrak instead |
| DSN Now https://eyes.nasa.gov/dsn/data/dsn.xml | which antenna is talking to which spacecraft, data rate, power | 200, CORS `*`, fresh [T] | undocumented feed [I] | could change without notice |
| NOAA SWPC https://services.swpc.noaa.gov | aurora probability grid (0.9 MB), Kp index | CORS `*`, minutes old [T] | US government, public domain [I] | formats change occasionally [I] |
| NeoWs (api.nasa.gov) | asteroid approaches by date | CORS `*` [T] | key | JPL data is the source |
| GWOSC https://gwosc.org/api/v2/event-versions | 772 event versions (not unique events), latest GWTC-6.0 [T]; masses, distance; strain files | CORS `*` [T] | CC BY 4.0 [S] | sky position is a huge region, not a point [I] |
| Transient alerts | ALeRCE https://api.alerce.online/ztf/v1/ , Fink | both **timed out** today [T] | [U] | dependable access unproven; Rubin alert brokers not evaluated [U] |

---
## 8. Sound and signal

| Source | Access | Terms | Catch |
|---|---|---|---|
| **U. Iowa Space Audio** (Voyager, Cassini etc. plasma waves) https://space-audio.org | site reachable [T]; audio files | **CC BY 4.0**, creative use welcomed with acknowledgement [T] https://space.physics.uiowa.edu/space-audio/citation.html | curated clips; frequency-shifted/time-compressed radio and plasma waves, not "sound in space" [I] |
| **LIGO strain** https://gwosc.org/eventapi/json/GWTC-1-confident/GW150914/v3/ | 32 s files at 4/16 kHz, HDF5/txt, CORS `*` on JSON [T] | CC BY 4.0 [S] | needs whitening and band-pass, or you hear only noise [I] |
| **InSight seismic** https://service.earthscope.org/fdsnws/ (old IRIS URL redirects) | 1 min of station ELYSE returned as miniSEED, CORS `*` [T] | open; citation expected [I] | must speed up heavily; miniSEED decoding; mission over |
| Pulsar timing (ATNF psrcat) | not tested [U] | [U] | pulses are synthesised from periods, which is still evocative [I] |
| Helioseismology (SOHO/SDO) | not tested [U] | [U] | heavy processing |
| Chandra sonifications | finished audio works | terms not confirmed [U] | someone else's artistic mapping |

---
## 9. Existing experiences (open ground)

| Experience | Data | Leaves unexplored |
|---|---|---|
| Gaia Sky | already ships Gaia DR4 catalogs (1M to 14M+) [T] https://gaiasky.space/resources/datasets/ | desktop science tool; little mood, narrative or sound [I]. Do not compete on star count |
| 100,000 Stars | HYG, Yale, Gliese, Hipparcos; 119,617 stars, 87 labelled [D] https://web.dev/case-studies/100000stars | 2012; no time, planets as data, or dust. Closest in mood |
| NASA Eyes (Solar System / Exoplanets) | JPL ephemerides [I]; Exoplanet Archive [S] | separate apps, explanatory tone; no galaxy-to-surface feel [I] |
| SpaceEngine | real catalogs (mainly Hipparcos) plus procedural [S] https://en.wikipedia.org/wiki/SpaceEngine | blurs real and invented; not browser [I] |
| OpenSpace | Hipparcos + Gaia DR3 + XHIP [S] https://docs.openspaceproject.com/latest/content/milky-way/stars/stars/index.html | planetarium-oriented desktop install [I] |
| Celestia | Hipparcos-based stars, community Gaia add-on [S] | dated look; no live or sound data [I] |
| Stellarium | Hipparcos + Gaia DR3 [S] https://github.com/Stellarium/stellarium_star_catalogs | view from a surface, not travel through [I] |
| Universe Sandbox | [U] | a physics sandbox, not real-data exploration [I] |

**Open ground [I]:** (a) real 3D dust as atmosphere in a browser (web viewers of the map exist for science, e.g. argonaut.skymaps.info [S], but not as a place to be); (b) real signals as the soundtrack; (c) "light-time" and live presence (DSN, Voyager, tonight's flybys); (d) honesty as an aesthetic: showing what is measured vs unknown. I did not do an exhaustive competitor search.

---
## 10. Recommendation

**Foundation 1: AT-HYG (mag≤10, 332k stars).** Real 3D, colour, motion, names; small; browser-ready after a simple conversion. Starter: 27.6 MB download → a few MB packed. Catch: Gaia-derived licence tension if commercial; neighbourhood only.

**Foundation 2: Solar system from JPL (SBDB + Horizons).** Best "it's moving right now" feel. Starter: planets + major moons + spacecraft vectors, 40k NEOs or a 100k main-belt sample: under 10 MB [I]. Catch: bake offline; scale emptiness.

**Foundation 3: Moon then Mars surfaces (CGI Moon Kit, MOLA, Trek tiles).** Most bodily immersion. Starter: 4K colour + 1440×720 height, ~15 MB [I]. Catch: a different engine problem (terrain), only a couple of worlds, less "exploration".

**Layers on foundation 1**
1. Exoplanet Archive: join `gaia_dr3_id` ↔ AT-HYG `gaia` (strip the "Gaia DR3 " prefix); fall back to `hip_name`/`hd_name`. Many faint Kepler hosts are not in the m10 subset, so add them as extra points from the archive's ra/dec/sy_dist [I].
2. 3D dust: shares the frame after converting Galactic heliocentric pc to the equatorial Cartesian x/y/z of AT-HYG (a fixed rotation).
3. Solar system: same Sun origin; convert au→pc and ecliptic→equatorial. Gives a seamless zoom from Earth to stars.
4. Sound: Voyager plasma waves attached to the Voyager positions; GW chirps as sky events (approximate direction only).
Optional: HiPS/OpenNGC backdrop by ra/dec (mind DSS NC terms; 2MASS or AllWISE avoid that specific restriction [I]).

**Surprising / underused:** 3D dust map; Iowa plasma-wave audio; DSN Now; InSight seismic via a CORS-enabled web service; DR4 epoch astrometry (watch stars wobble from unseen companions).

## 11. Open items that could change the choice
- Commercial intent. If commercial: Gaia, AT-HYG's Gaia fields, and DSS imagery need permission or replacement [I]. HYG is mostly Hipparcos-based, but I did not check how much Gaia it includes [U].
- ESA's archive terms text itself was not read [U].
- Trek tile terms, rate limits and long-term support [U].
- No rendering performance test was done; all size estimates for packed assets are [I].
- Transient alert services, pulsar, helioseismology, SPICE use, Universe Sandbox, Cosmicflows: unchecked.

## Test hygiene
Requests used a generic User-Agent and no personal or project details. No account or key signup. Largest responses read were a few MB (OpenNGC CSV, Starlink list); large files were checked with headers or range requests only.
