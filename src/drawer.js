// Sliders over src/tuning.json's numbers. Changes apply at once; Copy gives the whole file back.
import { tuning } from './tuning.js';

const SLIDERS = [
  ['knobWeight', 'Knob weight', 0.3, 3, 0.05],
  ['detentStrength', 'Detent strength', 0, 3, 0.05],
  ['needleDamping', 'Needle damping', 0.1, 1.2, 0.02],
  ['headMovement', 'Head movement', 0, 2.5, 0.05],
  ['travelSeconds', 'Travel time (seconds)', 2, 20, 0.5],
];
// The ship and its flight, for whatever page has them running.
export const SHIP_SLIDERS = [
  ['flight.light', 'Starlight heat', 0.5, 6, 0.1],
  ['ship.gasHeat', 'Heat from gas', 0, 5, 0.1],
  ['ship.frameSeconds', 'Heat lag (seconds)', 2, 60, 1],
  ['ship.coreSeconds', 'Core heating time (seconds)', 5, 60, 1],
  ['ship.coolingPower', 'Cooling power', 0, 0.06, 0.001],
  ['ship.scoopPerSecond', 'Fuel scooped', 0.02, 0.4, 0.01],
  ['ship.batterySeconds', 'Battery size', 5, 60, 1],
  ['flight.gravity', 'Gravity', 0, 0.6, 0.01],
  ['ship.gravityStrain', 'Hull strain from gravity', 0, 2, 0.05],
  ['ship.gasStrain', 'Hull strain from gas', 0, 2, 0.05],
  ['ship.pressStrain', 'Hull strain from depth', 0, 3, 0.05],
  ['ship.strainDamage', 'How fast strain breaks her', 0, 2, 0.05],
  ['ship.lampBursts', 'Harm at which the lamp bursts', 0.01, 1, 0.01],
  ['ship.smokeFrom', 'Harm at which she smokes', 0.01, 1, 0.01],
  ['ship.sparksFrom', 'Harm at which a cable arcs', 0.01, 1, 0.01],
  ['ship.glassCracks', 'Harm at which the glass cracks', 0.01, 1, 0.01],
  ['ship.fuelMass', 'Weight of fuel', 0, 1.5, 0.05],
  ['ship.flareHeat', 'Flare heat', 0, 10, 0.25],
  ['flight.flareWarningSeconds', 'Flare warning (seconds)', 2, 10, 0.5],
  ['flight.arriveDistance', 'How far out a jump lets go (Suns)', 6, 30, 1],
  ['flight.arriveSpeed', 'How fast she comes out of it', 0, 1.2, 0.05],
  ['flight.jumpSeconds', 'Jump time (seconds)', 3, 10, 0.2],
  ['flight.lostSeconds', 'From the end to waking at home (seconds)', 1.5, 8, 0.1],
];
// What is outside the windows.
export const SPACE_SLIDERS = [
  ['space.glare', 'Glare round a star', 0.3, 2, 0.05],
  ['space.shimmer', 'Heat shimmer', 0, 3, 0.1],
  ['space.sparks', 'Sparks of gas', 0, 2, 0.05],
  ['space.streak', 'Star streaks in a jump', 0, 8, 0.2],
  ['space.rush', 'Jump tunnel speed', 0.5, 5, 0.1],
];
export const CABIN_SLIDERS = [
  ['cabin.lookDegrees', 'Looking aside (degrees)', 40, 75, 1],
  ['cabin.domeLight', 'Cabin lamp', 0, 1.5, 0.05],
  ['cabin.starShade', 'A star’s colour in the cabin', 0, 1, 0.02],
  ['cabin.shake', 'Cabin shake', 0, 3, 0.1],
  ['cabin.turnFelt', 'A turn heard and felt', 0, 2, 0.05],
  ['cabin.pushFelt', 'Pressed in the seat, and the engine’s thud', 0, 2, 0.05],
  ['cabin.needleTremble', 'Needle tremble', 0, 0.2, 0.005],
  ['cabin.chartLy', 'Chart rim (light-years)', 10, 20, 1],
];
// The hologram (src/holo/).
export const HOLO_SLIDERS = [
  ['holo.small', 'Hologram: how big it comes up', 0.8, 2.4, 0.05],
  ['holo.wheel', 'Hologram: how far one notch of the wheel leans back (tens)', 0.05, 0.5, 0.01],
  ['holo.letGo', 'Hologram: how long it waits for the hand before it swings back (seconds)', 0, 4, 0.1],
  ['holo.swingSeconds', 'Hologram: how long it takes to swing back into line (seconds)', 0.5, 4, 0.1],
  ['holo.peek', 'Hologram: how far it rocks under a resting pointer (degrees)', 0, 15, 0.5],
  ['holo.depth', 'Hologram: how much larger the near side is drawn', 0, 5, 0.1],
  ['holo.dim', 'Hologram: how far the cabin dims for it', 0, 0.9, 0.05],
  ['holo.grain', 'Hologram: grain in its light', 0, 0.8, 0.02],
  ['holo.warmSeconds', 'Hologram: how long it takes to come up (seconds)', 0.3, 3, 0.05],
];
// How she flies and how the seat sits.
export const HANDLING_SLIDERS = [
  ['flight.follow', 'Following the mark: how promptly she comes round', 1, 5, 0.1],
  ['flight.markPixels', 'Following the mark: mouse travel for a degree (pixels, on a screen 1080 high)', 4, 40, 1],
  ['flight.markLead', 'Following the mark: how far it can lead her (degrees)', 6, 40, 1],
  ['flight.markSlack', 'Following the mark: how much of a tremble moves nothing (pixels)', 0, 12, 1],
  ['flight.stickReach', 'A stick: mouse travel for the whole way over (pixels, on a screen 1080 high)', 60, 1000, 10],
  ['flight.stickSlack', 'A stick: dead spot in the middle', 0, 0.3, 0.01],
  ['flight.stickCatch', 'A stick that stays: how near the middle it centres itself', 0, 0.4, 0.01],
  ['flight.stickRest', 'A stick that springs back: in how many seconds', 0.05, 4, 0.05],
  ['flight.pitchRate', 'Nose up and down, fastest', 0.1, 2, 0.05],
  ['flight.yawRate', 'Turning, fastest', 0.1, 2, 0.05],
  ['flight.rollRate', 'Tilting, fastest', 0.2, 4, 0.1],
  ['ship.yawPush', 'Weight in a turn: how hard her jets turn her left and right (low is heavy)', 8, 90, 1],
  ['ship.pitchPush', 'The same, nose up and down', 8, 120, 1],
  ['ship.rollPush', 'The same, tilting', 10, 160, 1],
  ['ship.checkPush', 'How much harder she is stopped than started', 0.7, 2.5, 0.05],
  ['flight.brakeAt', 'Following the mark: how much of that she counts on to stop in time', 0.4, 1, 0.05],
  ['flight.jetsFrom', 'How big a change of turning fires the jets (degrees a second)', 2, 30, 1],
  ['flight.turnSeconds', 'How gently she comes on to a rate of turn (seconds)', 0.05, 2, 0.05],
  ['ship.engineUp', 'How long the engine takes to come up (seconds)', 0.01, 2, 0.05],
  ['flight.sidePush', 'How much her side jets are felt and heard as they bend her course', 0, 2, 0.05],
  ['flight.sideGrip', 'How well her course follows her nose', 0, 8, 0.25],
  ['flight.thrust', 'Engine', 0.1, 1.5, 0.05],
  ['flight.starSpeed', 'Top speed at a star', 0.4, 3, 0.05],
  ['flight.fullDepth', 'Where the scoop is full (1 kills)', 0.6, 0.98, 0.01],
  ['flight.topSpeed', 'Top speed (low grips, high drifts)', 0.4, 4, 0.05],
  ['flight.brakes', 'Brakes', 0, 1.5, 0.05],
  ['flight.buffet', 'Shaken off her nose by gas', 0, 1.5, 0.05],
  ['flight.gusts', 'Thrown about by gas', 0, 1, 0.05],
  ['flight.settle', 'Settling on a target', 0, 3, 0.05],
  ['flight.settleDegrees', 'How near a target before she settles on it (degrees)', 0, 40, 1],
  ['flight.letGoDegrees', 'How far past a target before she lets it go (degrees)', 0, 30, 1],
  ['world.thrusters', 'How strong a pull her thrusters can hold her against', 0, 0.06, 0.002],
  ['cabin.seatDegrees', 'Seat looks below the nose (degrees)', 0, 14, 0.5],
  ['cabin.bankDegrees', 'Banking into a turn (degrees)', 0, 25, 1],
];
/** Where a key such as 'ship.gasHeat' lives now. Looked up each time, because Reset replaces the groups. */
function place(key) {
  const path = key.split('.'), last = path.pop();
  return [path.reduce((at, k) => at[k], tuning), last];
}
export const GAME_SLIDERS = [...HANDLING_SLIDERS, ...SHIP_SLIDERS, ...SPACE_SLIDERS, ...CABIN_SLIDERS, SLIDERS[2], SLIDERS[3]];
const read = (key) => { const [at, last] = place(key); return at[last]; };
const write = (key, value) => { const [at, last] = place(key); at[last] = value; };
const original = structuredClone(tuning);

export function fillDrawer(drawer, sliders = [...SLIDERS, ...HOLO_SLIDERS, ...HANDLING_SLIDERS, ...SHIP_SLIDERS, ...SPACE_SLIDERS, ...CABIN_SLIDERS]) {
  const inputs = sliders.map(([key, title, min, max, step]) => {
    const label = document.createElement('label'), value = document.createElement('output');
    const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: read(key) });
    const show = () => (value.textContent = String(read(key)));
    input.oninput = () => { write(key, Number(input.value)); show(); };
    label.append(title, value, input);
    drawer.append(label);
    show();
    return () => { input.value = read(key); show(); };
  });
  const said = document.createElement('p');
  said.setAttribute('role', 'status');
  const button = (text, onclick) => drawer.append(Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick }));
  button('Copy', async () => {
    const json = JSON.stringify(tuning, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      said.textContent = 'Copied. Paste it over src/tuning.json.';
    } catch {
      said.textContent = 'The browser refused the clipboard. The numbers are in the console.';
      console.log(json);
    }
  });
  button('Reset', () => { Object.assign(tuning, structuredClone(original)); inputs.forEach((f) => f()); said.textContent = ''; });
  drawer.append(said);
}
