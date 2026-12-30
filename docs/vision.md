# Vision

Working name: space-console. Agreed for the first iteration on 2026-12-28; changed on 2026-12-30 after the first playtest.

## The feeling
You own a small ship with a mid-century analog cockpit, and you fly it among the real stars. Warm inside, enormous outside. The ship is alive: everything on the console reacts to what is really happening to it. Simple to understand, never confusing, and it never explains itself: nothing in the cockpit is there to teach you.

**Core moment:** you come out of a jump and a real star fills the window. You dive close, the needles climb, the lamps dim, the hull creaks, and you choose when to pull away.

## One perfect run
You are home, at the Sun. A note on your tablet wants a photograph from Sirius, and pays for a drive coil. You raise the tablet and the stars hang over it in faint light. Sirius is lit, so you can go. You choose it, let the tablet fall, and bring the ship round until the star sits in your window. You pull the lever; the drive charges, everything strains, and you're gone.

Sirius slams into view, and you fall towards it for a long half minute while it grows. The scoop clunks open, burning gas pours in, and the fuel climbs. Closer is faster. The hull roars, something in the cabin shakes loose, a lamp bursts, and you know that nothing but you will stop this. You haul her nose up and climb out into the dark to cool. When the ship is steady you look right, to the camera, and open the shutter.

There's room for one more star, but you turn for home: one long jump. The plate develops, sharp. It pays for the coil. You fit it, the cover comes off the empty slot, and the ring on the chart opens wider. New stars light up.

## The loop
1. **Choose** a lit star on the chart.
2. **Line up and jump.** Simple controls; the tension is the state your ship is in.
3. **Skim** the star for fuel. Closer gives more, and more heat. Too close destroys you.
4. **Drift, cool and photograph.** Heat fogs the plate, movement blurs it, a short exposure leaves it grainy.
5. **Push on or go home.** Home is always one long jump away. Plates only count once you're back.
6. **Develop, get paid, fit a part.** Better photographs pay more.

If the ship is destroyed you wake at home with her whole, and every part still fitted. That trip's fuel, log and plates are gone.

## Finding your way
- **The tablet** is a small, faint hologram you raise with a key. It holds the star chart, the current job, and a hint when you are new or stuck. Down, it is out of the way and out of mind.
- On the chart you are at the centre, and farther out means farther away.
- **If it's lit, you can go.** Amber: there and back. Red: you must skim to get home. Unlit: not yet.
- Your range is a ring in the hologram. A better drive visibly widens it.
- The real sky is the level ladder. In the HYG catalogue the Sun has 1 star within 5 light-years, 2 within 7, 6 within 9, 19 within 12 and 45 within 16 (Proxima counts as part of Alpha Centauri).

## The cockpit: look left, forward and right
What each side holds:
- **Forward is flying.** Mostly window: about three quarters of the screen's height. Below it a low, slim dash with the lever and the few gauges you need to stay alive.
- **Left is the ship.** Its systems, the slots for parts, and a window onto the fins and the star you're skimming.
- **Right is the trip and your life aboard.** The camera, the undeveloped plates, the logbook, your best photographs and souvenirs.
- **Forward tells you something is wrong; the sides tell you why.** You never have to look away to survive.
- **No teaching text in the cockpit.** At most a short engraved name, as on a real instrument.

## Flying
- Full screen, with the mouse held by the game. One click to step aboard; Esc lets go and pauses.
- **The mouse is a joystick.** Pull down and the nose comes up. Q and E tilt the ship. The wheel is the throttle, and holding the right button looks around. Keys work the switches, and you see them move.
- She has real momentum. No autopilot, no invisible wall, nothing that slows her to keep her safe.
- **The star is deadly and shows it** in sound, rattle, light and damage before it kills.
- Fuel is seen, heard and felt coming in.

## Progress is the ship
- Every upgrade is a physical part you can see and feel. Drive coil: longer jumps, a deeper kick. Cooling fins: skim closer for longer. Gyro: a steadier ship and sharper photographs. Camera filters: new things become visible.
- Empty slots wear covers shaped like the missing part.
- Several ships with different characters come later: a fancy mid-century one and a military one. The first iteration builds one, with Star Sight's seat and Long Wave's panel style.

## True, and bent
- **True:** star positions, distances, brightness and colour, and any companions, eclipses or flares we show.
- **Bent:** faster-than-light jumps, compressed distances, skimming for fuel, and going home in one jump.
- Never show invented detail as if it were real.

## The test
Does it make you feel you are flying your own ship among real stars?

## What it isn't
- A game about operating instruments. They tell you how the ship is doing; they are not puzzles.
- A game where known facts are hidden from you to create progress.
- Combat, or a punishing survival game.
- A product. It's a passion project.

## Technical shape
- **three.js in the browser**, plain modules, no build step. The showcase proved it.
- **Data packed ahead of time and served with the page.** Nothing breaks when an archive is down.
- **One ship simulation drives every needle, lamp, sound and shake.** Heat, power, fuel and hull affect each other. Nothing in the cabin fakes its own state.

## Critical parts
1. **The living ship:** the simulation and how the cabin shows it. Dies if gauges feel like decoration. **First, together with flight.**
2. **Flight:** line up, jump, skim, pull away. Dies if the dive isn't thrilling the tenth time.
3. **The seat:** looking left, forward and right. Dies if turning your head is a chore.
4. **The tablet and its chart:** where can I go, and why. Dies if a new player hesitates over what to do.
5. **The photograph:** what you bring home. Dies if a good plate feels like luck.
6. **Parts and home:** the reward. Dies if an upgrade is only a number.

## What is on a plate
Nearly every star is a point of light even to large telescopes, so a detailed close-up would be invented. Two kinds of plate instead:
- **The sky from there:** the true sky seen from that star, constellations bent, our Sun just another star. You can only take it by going.
- **Portraits:** nebulae and galaxies from real survey images, with filters revealing more. These are for the wall.

## Open questions
- How do stars stay different by the tenth trip?
- The real name.
