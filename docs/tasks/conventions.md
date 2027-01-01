# Conventions for every task

**What the user loved, and didn't.** Loved: sitting inside Star Sight's cockpit, Long Wave's control panel, moving toward a star. Disliked: operating an instrument as the activity. Full notes in `docs/inspiration/notes.md`; general taste in `~/rig/docs/taste.md`. The game must never be confusing.

**The one ship of this iteration.** Star Sight's seat: canopy struts, bolts, layered hardware close around you. Long Wave's panel: walnut, cream enamel, brass, amber dials. A fancy mid-century ship that is still plainly a ship. Flat colour, dark ink outlines, hard shadows, one warm key light; lamps light what is near them.

**Code**
- Plain ES modules, no build step, no npm, no runtime CDN. Node isn't installed. Reuse `src/stage.js`, `src/controls/`, `src/look/`, `src/sky/` and `src/sound.js`; extend them rather than fork them. Prism and the other two showcase cockpits stay as they are.
- Simulation (`src/ship/`, `src/world/`) never imports three.js or touches the page. It runs on a fixed step, so tests can drive it.
- The cabin only reads the simulation. No instrument invents its own state.
- Feel numbers live in `src/tuning.json` and appear in the Tune drawer.
- Real facts carry a source beside them. Anything estimated is marked so. Never retype what the catalogue holds.

**Checking**
- `./test.sh` must pass. New claims get a test that can fail.
- Each test starts clean, runs in any order, and has `Math.random` thrown the same way every time. `./test.sh --dice 2` throws it another way: a test that then fails hangs on luck, and is mended, not run again. One that measures time is marked `alone`, and measures after `await quiet()`.
- Runs side by side share the machine by themselves, and take their browsers with them however they end.
- Look at real screenshots at 1280×720, 1920×1080 and 844×390, and play it with real input events. Windows Chrome is at `/mnt/c/Program Files/Google/Chrome/Application/chrome.exe`; `tools/test.py` shows how it is driven headless with its own profile. Never touch the user's own browser. Stop only processes you started, by id.
- Port 8137 is the user's own running server. Leave it alone and use another.
- Keep slow commands short: split independent parts and run them at the same time in one call, without overloading the machine. A script you write to check something should finish in about a minute. Run every check you normally would.
- Temporary files go in `/tmp/claude-1001/s/977916750719/scratchpad/<task>/`.

**Commits** end with these two lines:
`Co-Authored-By: Claude <model name> <noreply@anthropic.com>`
`Claude-Session: https://claude.ai/code/session_012VApsUNXjVUnsnNxcJnYRw`
 Never push. No names, emails or project details in any outside request.
