# Inspiration

- **Elite Dangerous.** Loved: you sit in your own spaceship. Sets the bar for being in the seat.
- **Highfleet** (from `~/rig/docs/taste.md`). Loved: the world is made of real-feeling parts you reach for. Sets the bar for how controls look and behave.
- **Mid-century retrofuturism.** Loved: lots of vibey analog tech, with knobs and switches that feel physical. Sets the bar for the whole console.

Images are in `~/rig/docs/art_inspiration/`: `highfleet_ui.jpg`, `elite_dangerous_ui.jpg`, `cockpit_ui_retro.jpg`, `watchtower.webp`, `green_future_spaceship.webp`, `sass.jpg`.

## Still to ask
- What to leave out of Elite and Highfleet.
- Any film, album, object or place with this feeling.

## Playtest of the three cockpits, 2026-12-28
- **Long Wave:** liked parts of the style, mainly the control panel.
- **Star Sight:** loved the feel of sitting in the ship. This sets the bar for the seat.
- **Prism:** rejected completely.
- **The interactions:** disliked. Read as covering all three: tuning, sighting and sweeping aren't the game.
- **Moving toward the star:** enjoyed. This is what points to a game where you fly.
- **Verdict:** the vibe is proven. Gameplay is the open question.

## Decided since
- Several ships with different characters, for example a fancy mid-century one and a military one.
- Flying is heavy and smooth with some drift, and doesn't have to be complex or manual. Elite's rhythm of lining up and shooting through hyperspace is a good model.
- You see real representations of the stars.
- You take pictures, and their quality is tied to filtering or processing real data.
- The analog tech is truly simulated and reacts to the situation. That is where tension and reward come from.
- You should feel like the owner of your own ship.

## Later the same day
- The loop of jump, skim, photograph, come home and upgrade: agreed. Now in `docs/vision.md`.
- **Hiding star distances until measured:** rejected. It feels made up when we already know them.
- **Progress** comes from ship upgrades you can both see and feel.
- **Not confusing** is a hard requirement, above all for the map and what to do next.
- **Look left, forward and right.** The side views carry useful status and make the ship feel like yours.

## Playtest of the first dive (gate 1), 2026-12-30
"I like it as a start." In the owner's terms:
- **Explaining breaks the spell.** The goal is vibey and immersive. The cockpit has no reason to explain what its parts do or how to use them. Teaching belongs on a subtle, hologram-like tablet.
- **You can hardly see out.** The cockpit's parts take up too much space; removing the text should help.
- **Scooping doesn't feel dangerous.** You start too near the star, and once close you are blocked from getting closer. Elite's feel is the bar:
  - fuel is easy to see and feel being collected
  - you feel the star's power through sound, rattle and feel
  - you can tell your ship would easily be destroyed if you got too close
- **Full screen with the mouse locked,** instead of click and drag.

### Why ours feels blocked (read in the code)
- You arrive 8 radii out. A straight full-throttle run gets within one radius of the surface in about 6 s.
- Speed is tied to height (`heightFloor` and "heights per second" in `flight.js`), so she slows to a crawl near the surface: about 1.3 radii/s at 4 radii up, 0.05 at 0.05.
- On top of that she steers herself on to the star's edge and holds there. Together they feel like a wall.
- Touching the star only throws you clear.

### What Elite does (web search, 2026-12-30; mostly guides, wiki and forum posts, not official)
- Scoop rate climbs as you near the corona, and falls as you drift off. A loud clunk when the tank is full.
- Heat is one number that can pass 100%. The wiki has modules hurt above 100% and the hull above 150%; sources disagree on the figures. Red flashing gauge, alarms, short circuits, smoke in the cockpit.
- An exclusion zone round the star. Cross it and you are thrown out of supercruise at once, take damage, and must turn away and wait before escaping. Nothing holds you back from it.
- Players' scariest moments are arrivals: the star suddenly there. Sudden, sharp, loud sound is part of it.
- Frontier's audio lead: sound carries "a compelling sense of speed, acceleration and mass".
- Not found: anything solid on the scoop's own sound, arrival distances, or speeds near a star.

**First flight of the real dive, 2026-12-30.** The mouse was too sensitive; it needs a small dead spot, so the piloting feels weightier. Changed the same day. The owner will fly again once the new cockpit is in.

## Playtest with the planets and the star's power, 2026-12-31
"The game is looking great." Then, in the owner's words:
- "Currently the controls are pretty bad -- the flight controls feel hard to manage with a mouse"
- "hitting tab clearly frees the mouse from the joystick and has a vibey / subtely fitting mouse cursor so you can click on the various controls"
- "the gravity that we start in around the earth makes it very confusing, it just keeps pulling me around and around"

What the code showed: the stick stays where the mouse left it, so she turns until its middle is found again, which a mouse cannot feel. And her berth is 0.75 radii over Earth, once round in about 38 s. Left alone she turns with it and it looks still; the first touch ends that, and Earth swings away at nearly 10 degrees a second.

## After the two reviews, 2026-12-31
The owner on `docs/reviews/2026-12-31-*.md`:
- **Flying:** agrees with the review, including the slower quarter turn. "I want to feel realistic while also slightly futuristic."
- **Ships:** the Surveyor first, the Diver next.
- **Later:** "I always loved the feel in Elite Dangerous of taking off and landing at a spaceport. Some kind of intense and vibey garage thing."
- **Exploration:** does not like the review's build ideas. "I'd like to lean on more ... a super vibey and creative chart map that the Pilot feels is really their own. In this sense, we can provide both progression as well as an immersive way to understand location. I'm imagining something of a futuristic hologram kind of pop-up." Simple, elegant, done well.
- **Selling:** nobody should have to return anywhere to sell or profit from data. Perhaps later, for physical things that are carried.
- A longer playtest is coming. The controls of task 16 have not been judged yet.
- **The chart, agreed 2026-12-31:** a hologram the pilot lights up by flying: trails, stars that wake when visited, keepsakes of worlds recorded; lined up with the real sky; reach as a bubble of light. "The globe can be more than just a globe, but somewhat of a zoomable and expandable hologram of the universe. I agree that the interaction is important, and to do so, we'll just start with whatever feels right, and we'll iterate. I'm into the vibe of the retro futuristic tech."

## Playtest, 2027-01-01
In the owner's words:
- "the crosshair is too high". Changed the same day, half way: `cabin.seatDegrees` 9 to 6. At 3 it is in the middle of the window, and the star is never seen while skimming it, so the rest waits for thinner gas or a window with room under the nose.
- "The stars feel quite small. They should definitely be to scale / the real size. That way the player can also learn which stars are big and small. How do we factor in as well the speed of the player's ship to the size of the objects?"
- "The fuel scoop distance is very hard to judge and doesn't really feel right."
- "the cockpit still doesn't feel believable. Maybe this is something to just work on with a new ship. But it is important feedback."

What the code shows: near a star every length, and her speed, is in that star's own radii, and every jump lets go 30 of them out. So every star is 3.8 degrees wide on arrival and takes as long to go round, Sirius or an ember. The comparison with Elite and a proposal: `docs/reviews/2027-01-01-fuel-scoop.md`.

## Playtest, 2027-01-01, second
In the owner's words:
- "The crosshair still feels too high." `cabin.seatDegrees` 6 to 1: two fifths of the way down the screen, a little under the middle of the window.
- "The fuel scooping still feels quite difficult. I want to start by improving the visuals of it, meaning that we have a vibey little hologram pop-up that clearly shows that we are gaining fuel and the heat also. The hologram should be what kind of simulates the lines around the planet. It should feel like your ship is locking in and calculating it. It should also be somewhat subtle." Built the same day: `src/cabin/reckoner.js`.
