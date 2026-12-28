// Starlight taken apart. Line positions are real, in nanometres. Depths are simplified: they follow
// the true pattern of which stars show which elements, not measured strengths.
export const SHORT = 380, LONG = 750;

export const STARS = [
  { name: 'Rigel', kelvin: 12100, shows: { H: 0.5, He: 0.42 } },
  { name: 'Sirius', kelvin: 9900, shows: { H: 0.92 } },
  { name: 'Sun', kelvin: 5772, shows: { H: 0.45, Na: 0.42, Mg: 0.4, Fe: 0.38, Ca: 0.62 } },
  { name: 'Arcturus', kelvin: 4300, shows: { H: 0.26, Na: 0.6, Mg: 0.58, Fe: 0.55, Ca: 0.8 } },
  { name: 'Betelgeuse', kelvin: 3600, shows: { H: 0.14, Na: 0.72, Mg: 0.55, Fe: 0.62, Ca: 0.9, TiO: 0.7 } },
];

/** Each line is [wavelength, strength within its element]. */
export const ELEMENTS = {
  H: { name: 'Hydrogen', lines: [[656.3, 0.95], [486.1, 1], [434.0, 0.85], [410.2, 0.7]] },
  He: { name: 'Helium', lines: [[587.6, 1], [447.1, 0.9]] },
  Na: { name: 'Sodium', lines: [[589.0, 1]] },
  Mg: { name: 'Magnesium', lines: [[517.3, 1]] },
  Fe: { name: 'Iron', lines: [[527.0, 1], [438.3, 0.9]] },
  Ca: { name: 'Calcium', lines: [[393.4, 1], [396.8, 0.95], [422.7, 0.7]] },
  // Molecules soak up whole bands: sharp on the blue side, fading towards the red.
  TiO: { name: 'Titanium oxide', lines: [[616, 0.8], [665, 0.9], [705, 1]], band: 9 },
};

/** Planck's law: brightness of a hot body at a wavelength, in arbitrary units. */
export function planck(nm, kelvin) {
  const m = nm * 1e-9;
  return 1 / (m ** 5 * (Math.exp(0.014387769 / (m * kelvin)) - 1));
}
const peaks = new Map();
/** The same, scaled so that its brightest point between 380 and 750 nm is 1. */
export function glow(nm, kelvin) {
  if (!peaks.has(kelvin)) {
    let top = 0;
    for (let w = SHORT; w <= LONG; w++) top = Math.max(top, planck(w, kelvin));
    peaks.set(kelvin, top);
  }
  return planck(nm, kelvin) / peaks.get(kelvin);
}

/** How much of the light one line takes at a wavelength, 0..1. Hydrogen is broad in hot, dense air. */
function bite(nm, [at, strength], element, star) {
  const depth = (star.shows[element] ?? 0) * strength, band = ELEMENTS[element].band, off = nm - at;
  if (band) return off < 0 ? depth * Math.exp(-((off / 0.8) ** 2)) : depth * Math.exp(-off / band);
  const width = element === 'H' ? 0.8 + 1.5 * star.shows.H : 0.9;
  return depth * Math.exp(-((off / width) ** 2));
}

/** What is left of a star's light at a wavelength, 0..1. */
export function brightness(nm, star) {
  let light = glow(nm, star.kelvin);
  for (const [element, { lines }] of Object.entries(ELEMENTS)) if (star.shows[element]) for (const l of lines) light *= 1 - bite(nm, l, element, star);
  return light;
}

/** Every line this star shows, in order: { element, name, nm, band }. */
export const linesOf = (star) => Object.entries(ELEMENTS).flatMap(([element, e]) => (star.shows[element]
  ? e.lines.map(([nm]) => ({ element, name: e.name, nm, band: e.band ?? 0 })) : [])).sort((a, b) => a.nm - b.nm);

/** The lines under the needle, for a needle that is `reach` nanometres wide either side. */
export const linesAt = (nm, star, reach) => linesOf(star).filter((l) => nm >= l.nm - reach && nm <= l.nm + Math.max(reach, l.band * 0.7));

/** A wavelength as a display colour, held up at the ends where the eye fails so they can be read. */
export function colourOf(nm) {
  const stops = [[380, 92, 40, 130], [410, 104, 58, 196], [440, 66, 78, 226], [475, 50, 132, 226], [495, 48, 178, 178], [520, 74, 190, 92],
    [555, 160, 204, 66], [580, 240, 208, 72], [600, 246, 160, 60], [630, 232, 92, 52], [680, 192, 48, 44], [750, 112, 26, 36]];
  let i = 1;
  while (i < stops.length - 1 && nm > stops[i][0]) i++;
  const a = stops[i - 1], b = stops[i], t = Math.min(1, Math.max(0, (nm - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
}
