#!/usr/bin/env python3
"""Run test/tests.js in headless Chrome and report. Exits 0 only if everything passed.

  test.py            run the tests
  test.py --prove    also break the code in known ways, in memory, and check that a test notices

Chrome runs with its own throwaway profile, and only the process started here is stopped.
Set CHROME to use a particular browser.
"""
import json, os, shutil, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

sys.dont_write_bytecode = True
from serve import Handler, open_server

WINDOWS_CHROME = "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"
FLAGS = ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
         "--enable-unsafe-swiftshader", "--window-size=1000,800"]
TIMEOUT = 180

# (what goes wrong, file, text, replacement, words from the test that must fail)
SABOTAGE = [
    ("mirror the sky", "src/sky/coords.js", "Math.sin(dec * RAD), -c *", "Math.sin(dec * RAD), c *", "East is left"),
    ("mirror only the drawing", "src/sky/sky.js", "(to / ly), 1.);\n  vec3 past", "(to / ly * vec3(1., 1., -1.)), 1.);\n  vec3 past", "Orion"),
    ("mirror the Milky Way", "src/sky/sky.js", "textureCube(uCloud, d)", "textureCube(uCloud, vec3(-d.x, d.yz))", "Milky Way"),
    ("wrong law of distance", "src/sky/coords.js", "absolute + 5 * Math.log10", "absolute + 2.5 * Math.log10", "inverse-square"),
    ("stars ignore the ship", "src/sky/sky.js", "vec3 to = position - uShip;", "vec3 to = position;", "changes with the ship"),
    ("year off by one", "src/sky/coords.js", "Math.floor(now - ly)", "Math.ceil(now - ly)", "year on the card"),
    ("error not compared with the truth", "src/cockpits/sighting.js", "Math.abs(sighted - real)", "Math.abs(a.off - b.off)", "error arithmetic"),
    ("guard does nothing", "src/cockpits/star-sight.js", "allow: () => guard.state === 1", "allow: () => true", "MARK"),
    ("sodium in the wrong place", "src/cockpits/spectra.js", "[[589.0, 1]]", "[[598.0, 1]]", "lamps light"),
    ("helium in Sirius", "src/cockpits/spectra.js", "shows: { H: 0.92 }", "shows: { H: 0.92, He: 0.4 }", "lamps light"),
    ("lever ignores the lock", "src/cockpits/long-wave.js", "signal > 0.6 && !trip.going : true", "true : true", "needs a lock"),
    ("textures leak", "src/look/look.js", "for (const t of this.print) t.dispose();", "", "frees everything"),
    ("companions counted as systems", "src/world/systems.js", "groups.has(star.system)", "groups.has(star.name)", "Six systems"),
    ("wrong radius for Sirius", "src/world/star-facts.js", "radius: 1.7144", "radius: 2.7144", "agree with one another"),
    ("heat arrives at once", "src/ship/ship.js", "s.frame, dt, t.coreSeconds / leak", "s.skin, dt, 0.5", "after pulling away"),
    ("every star the same", "src/world/near-star.js", "(temperature / SUN_K) ** t.lightContrast", "1", "best height"),
    ("cooling ignores the bus", "src/ship/ship.js", "this.number('coolingPower') * s.bus ** 2", "this.number('coolingPower')", "One bus"),
    ("fuel weighs nothing", "src/ship/ship.js", "tuning.ship.fuelMass * this.state.fuel", "0", "full ship"),
    ("flares without warning", "src/world/flight.js", "if (before > warned && this.nextFlare <= warned) this", "if (false) this", "warned of"),
    ("flares are harmless", "src/world/flight.js", "flare: burst * near", "flare: 0", "warned of"),
    ("lever ignores the aim", "src/world/flight.js", "return 'align'", "void 0", "lever"),
    ("rough state, smooth jump", "src/ship/ship.js", "t.jumpHeat * (1 + 2 * rough)", "0", "rough"),
    ("no tow", "src/world/flight.js", "ship.readings.fuel <= 0 && this.thrown <= 0", "false", "towed home"),
    ("stick reversed", "src/world/flight.js", "-this.turning[1] * dt", "this.turning[1] * dt", "nose"),
    ("chance not from the seed", "src/world/random.js", "constructor(seed = 1) { this.state = seed >>> 0; }", "constructor() { this.state = Math.random() * 1e9 >>> 0; }", "Same seed"),
    ("save forgets the frame's heat", "src/ship/ship.js", "Object.assign(ship.state, state);", "Object.assign(ship.state, state, { frame: 0 });", "save"),
    ("star drawn the wrong size", "src/space/space.js", "u.uCentre.value.set(...direction).multiplyScalar(distance);", "u.uCentre.value.set(...direction).multiplyScalar(distance * 1.2);", "as wide as its distance"),
    ("outside ignores the heading", "src/space/space.js", "sky.attitude.copy(heading);", "", "nose turning right"),
    ("every star painted alike", "src/space/star-look.js", "const kelvin = facts.temperature, p", "const kelvin = 5772, p", "blue-white"),
    ("cabin light in the sky's frame", "src/space/space.js", "light.direction.set(...lit.b.direction).applyQuaternion(tilt.copy(heading).invert());", "light.direction.set(...lit.b.direction);", "cabin’s own frame"),
    ("flares gather unseen", "src/space/star.glsl.js", "float build = clamp(uFlare / .3, 0., 1.)", "float build = 0.", "gathering"),
    ("home looks like anywhere", "src/space/tunnel.js", "const tones = home ? HOME", "const tones = !home ? HOME", "way home"),
    ("chart mirrored", "src/cabin/chart-plan.js", "y: Math.sin(ra) * rho,", "y: -Math.sin(ra) * rho,", "true distance and right ascension"),
    ("chart lights what is out of reach", "src/cabin/chart-plan.js", "lamp: lamps.get(s.id) ?? null,", "lamp: lamps.get(s.id) ?? (ly < 12 ? 'return' : null),", "Chart lamps"),
    ("names printed over one another", "src/cabin/chart-plan.js", "if (!inside || placed.some((p) => hits(box, p))) continue;", "if (!inside) continue;", "names never collide"),
    ("lever refuses in silence", "src/cabin/forward.js", "else if (why in WHY) flash[WHY[why]] = 1.5;", "", "lever says why not"),
    ("needle shows the wrong heat", "src/cabin/forward.js", "heat.needles[1].update(dt, r.core", "heat.needles[1].update(dt, r.skin", "needles and lamps follow"),
    ("lamps ignore the bus", "src/cabin/cabin.js", "power += (fed * gutter - power)", "power += (1 - power)", "dims with the bus"),
    ("the star is never rolled underneath", "src/world/flight.js", "wanted.push(held ? clamp(lean,", "wanted.push(held ? 0 * clamp(lean,", "under the keel"),
    ("the drive does not lean on the star", "src/world/flight.js", "return nose + (QUARTER + climb - nose) * close;", "return nose;", "holds her height"),
    ("the nose is not carried round", "src/world/flight.js", "    this.heading = spun(round, this.heading);\n", "", "holds her height"),
    ("no settling on the target", "src/world/flight.js", "pull = t.settle *", "pull = 0 *", "settles on it"),
    ("a saved flight forgets its chances", "src/world/flight.js", "    flight.dice.state = d.dice;\n", "", "exactly as it was"),
    ("a spoiled save is believed", "src/ship/ship.js", "if (!state || !controls || !Number.isInteger(dice))", "if (false)", "spoiled save"),
    ("the seat looks along the nose", "src/cabin/seat.js", "[Math.sin(down), 0, 0, Math.cos(down)]", "[0, 0, 0, 1]", "The sight"),
    ("the arrow points the wrong way", "src/cabin/sight.js", "turn = pointing = Math.atan2(y, to.x);", "turn = pointing = Math.atan2(y, -to.x);", "The sight"),
    ("arrows go to whatever was last clicked", "src/pilot.js", "find((c) => c.focused && !c.backdrop)", "find((c) => c === this.cabin.parts.chart)", "Dragging on the glass"),
    ("a glance never comes back", "src/pilot.js", "if (this.glanced > 0.6)", "if (false)", "Looking aside"),
    ("the card says nothing of flares", "src/guide.js", "const low = skim.close > 0.5, gathering = flight.flare > (state.struck ? 0.3 : 0)", "const low = skim.close > 0.5, gathering = false", "names trouble"),
    ("arriving with the throttle open", "src/ship/ship.js", "    this.controls.throttle = 0; //", "    //", "flat out"),
    ("the hum ignores the bus", "src/ship-sound.js", "sag = 0.6 + 0.4 * bus;", "sag = 1;", "Sound:"),
    ("a star too cool to glare never reaches the cabin", "src/cabin/cabin.js", "t = Math.max(clamp((strength - 0.3) / 0.6), fills * open)", "t = clamp((strength - 0.3) / 0.6)", "In a dive the cabin"),
    ("every star throws the same shadows", "src/space/star-look.js", "cast: blend(p.body, p.limb, fierce).map((v) => v ** 1.4)", "cast: [0.5, 0.5, 0.5]", "what colour it throws"),
    ("the sight is lost against a white star", "src/cabin/sight.js", "[[width + 0.28, INK], [width, colour]]", "[[width, colour]]", "In a dive the cabin"),
    ("sparks only in the thickest gas", "src/space/space.js", "clamp((gas / (gas + 0.12)) * 1.5 *", "clamp(gas * 1.6 *", "sparks of gas"),
    ("the stars are back at once", "src/space/space.js", "most > dazzle ? 0.6 : 2.6", "most > dazzle ? 0.6 : 0.1", "sparks of gas"),
    ("head turns the wrong way", "src/cabin/cabin.js", "const WAYS = { left: 1, forward: 0, right: -1 };", "const WAYS = { left: -1, forward: 0, right: 1 };", "head turns"),
]


def windows_temp():
    out = subprocess.run(["powershell.exe", "-NoProfile", "-Command", "$env:TEMP"], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return out.stdout.strip()


class Browser:
    """Starts Chrome and stops exactly that Chrome."""

    def __init__(self, url):
        chrome = os.environ.get("CHROME") or next((c for c in [WINDOWS_CHROME, *map(shutil.which, ("google-chrome", "chromium", "chrome"))] if c and Path(c).exists()), None)
        if not chrome:
            raise SystemExit("No Chrome found. Set CHROME to its path.")
        self.windows = chrome.endswith(".exe")
        if self.windows:
            name = f"space-console-test-{os.getpid()}-{time.time_ns()}"
            profile = f"{windows_temp()}\\{name}"
            self.profile = Path(subprocess.check_output(["wslpath", "-u", profile], text=True).strip())
            exe = subprocess.check_output(["wslpath", "-w", chrome], text=True).strip()
            args = ",".join(f"'{a}'" for a in [*FLAGS, f"--user-data-dir={profile}", url])
            script = f"(Start-Process -FilePath '{exe}' -ArgumentList {args} -PassThru).Id"
            self.pid = subprocess.check_output(["powershell.exe", "-NoProfile", "-Command", script], text=True, stdin=subprocess.DEVNULL).strip()
        else:
            self.profile = Path(tempfile.mkdtemp())
            self.process = subprocess.Popen([chrome, *FLAGS, f"--user-data-dir={self.profile}", url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def close(self):
        if self.windows:
            subprocess.run(["taskkill.exe", "/T", "/F", "/PID", self.pid], capture_output=True, stdin=subprocess.DEVNULL)
        else:
            self.process.terminate()
            self.process.wait()
        for _ in range(20):
            shutil.rmtree(self.profile, ignore_errors=True)
            if not self.profile.exists():
                break
            time.sleep(0.25)


def run(change=None, only=""):
    """One run of the page. `change` is (file, text, replacement), applied as the file is served. `only`: part of the name of the one test to run."""
    done, box = threading.Event(), {}

    class TestHandler(Handler):
        def do_GET(self):
            if change and self.path.split("?")[0] == "/" + change[0]:
                body = (Path(self.directory) / change[0]).read_text().replace(change[1], change[2]).encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/javascript")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                super().do_GET()

        def do_POST(self):
            box.update(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self.send_response(204)
            self.end_headers()
            done.set()

    server = open_server(8180, TestHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = Browser(f"http://localhost:{server.server_address[1]}/test/" + (f"?only={quote(only)}" if only else ""))
    try:
        done.wait(TIMEOUT)
    finally:
        browser.close()
        server.shutdown()
    return box


def main():
    report = run()
    if not report:
        raise SystemExit(f"FAIL  no results after {TIMEOUT} s. Open /test/ in a browser to see why.")
    failed = [r for r in report["results"] if not r["passed"]]
    for r in report["results"]:
        print(f"{'pass' if r['passed'] else 'FAIL'}  {r['name']}" + (f"\n      {r['note']}" if r["note"] else ""))
    print(f"\n{len(report['results']) - len(failed)} of {len(report['results'])} passed on {report['gl']}")
    missed = 0
    if "--prove" in sys.argv and not failed:
        print("\nBreaking things on purpose:")
        root = Path(__file__).resolve().parent.parent
        for what, file, text, other, expect in SABOTAGE:
            if text not in (root / file).read_text():
                raise SystemExit(f"FAIL  cannot '{what}': the text to change is no longer in {file}")
            if not any(expect in r["name"] for r in report["results"]):
                raise SystemExit(f"FAIL  '{what}' expects a test called '{expect}', and there is none")
        # Each breakage only needs the test that ought to notice it, and they do not get in one another's way.
        with ThreadPoolExecutor(4) as several:
            for (what, *_), box in zip(SABOTAGE, several.map(lambda s: run(s[1:4], s[4]), SABOTAGE)):
                caught = [r["name"] for r in box.get("results", []) if not r["passed"]]
                missed += not caught
                print(f"{'caught' if caught else 'MISSED'}  {what}" + (f" -> {'; '.join(caught)}" if caught else ""), flush=True)
        print(f"\n{len(SABOTAGE) - missed} of {len(SABOTAGE)} breakages caught")
    sys.exit(bool(failed or missed))


main()
