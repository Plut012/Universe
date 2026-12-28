// Sliders over src/tuning.json's numbers. Changes apply at once; Copy gives the whole file back.
import { tuning } from '../src/tuning.js';

const SLIDERS = [
  ['knobWeight', 'Knob weight', 0.3, 3, 0.05],
  ['detentStrength', 'Detent strength', 0, 3, 0.05],
  ['needleDamping', 'Needle damping', 0.1, 1.2, 0.02],
  ['headMovement', 'Head movement', 0, 2.5, 0.05],
  ['travelSeconds', 'Travel time (seconds)', 2, 20, 0.5],
];
const original = structuredClone(tuning);

export function fillDrawer(drawer) {
  const inputs = SLIDERS.map(([key, title, min, max, step]) => {
    const label = document.createElement('label'), value = document.createElement('output');
    const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: tuning[key] });
    const show = () => (value.textContent = String(tuning[key]));
    input.oninput = () => { tuning[key] = Number(input.value); show(); };
    label.append(title, value, input);
    drawer.append(label);
    show();
    return () => { input.value = tuning[key]; show(); };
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
