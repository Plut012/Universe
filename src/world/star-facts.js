// What a star is like: temperature (kelvin), radius, luminosity and mass (the Sun = 1).
//
// PUBLISHED holds measured values with the paper each came from. Every other star is worked out
// from its catalogue colour and brightness and says `estimated: true`.
// `orbitAU` is the companion's true distance from the main star; `flares` marks real flare stars.

const PINEDA = 'Pineda, Youngblood & France 2021, ApJ 918, 40 (arXiv:2106.07656)';
const BOND = 'Bond et al. 2017, ApJ 840, 70 (arXiv:1703.10625)';
const AKESON = 'mass, radius, luminosity: Akeson et al. 2021, AJ 162, 14 (arXiv:2104.10086); temperature: Soubiran et al. 2024, A&A 682, A145 (arXiv:2310.11302)';
const GJ65 = 'mass, radius: Kervella et al. 2016, A&A 593, A127 (arXiv:1607.04351); temperature, luminosity: MacDonald, Mullan & Dieterich 2018, ApJ 860, 15 (arXiv:1711.09434)';

export const PUBLISHED = {
  Sun: { temperature: 5772, radius: 1, luminosity: 1, mass: 1, colour: 0.656, spectrum: 'G2V',
    source: 'IAU 2015 Resolution B3 nominal values; colour: HYG catalogue' },
  'Alpha Centauri': { temperature: 5804, radius: 1.2175, luminosity: 1.5059, mass: 1.0788, source: AKESON },
  'Alpha Centauri B': { temperature: 5207, radius: 0.8591, luminosity: 0.4981, mass: 0.9092, orbitAU: 23.3,
    source: `${AKESON}; orbit 17.493 arcsec at 750.81 mas, same paper` },
  'Proxima Centauri': { temperature: 2833, radius: 0.162, luminosity: 0.001567, mass: 0.123, orbitAU: 13000, flares: true,
    source: `temperature, radius: Anugu et al. 2026 (arXiv:2610.33373); mass, luminosity: ${PINEDA}; present distance from A and B: Kervella, Thévenin & Lovis 2017, A&A 598, L7; flares: Shapley 1951` },
  "Barnard's Star": { temperature: 3223, radius: 0.187, luminosity: 0.0034, mass: 0.161, source: PINEDA },
  'Wolf 359': { temperature: 2749, radius: 0.144, luminosity: 0.00106, mass: 0.11, flares: true,
    source: `${PINEDA}; flares: Robinson et al. 1995, ApJ 451, 795` },
  'Lalande 21185': { temperature: 3547, radius: 0.392, luminosity: 0.02194, mass: 0.389, source: PINEDA },
  // The pair Gl 65. BL Ceti is a hair brighter, but UV Ceti gave flare stars their name, so it leads the system.
  'UV Ceti': { temperature: 2728, radius: 0.159, luminosity: 0.00125, mass: 0.1195, flares: true, leads: true, source: GJ65 },
  'BL Ceti': { temperature: 2784, radius: 0.165, luminosity: 0.00147, mass: 0.1225, flares: true, orbitAU: 5.6,
    source: `${GJ65}; orbit 2.0584 arcsec, Kervella et al. 2016, at the catalogue distance` },
  Sirius: { temperature: 9845, radius: 1.7144, luminosity: 24.74, mass: 2.063, source: BOND },
  'Sirius B': { temperature: 25369, radius: 0.008098, luminosity: 0.02448, mass: 1.018, orbitAU: 19.8, source: `${BOND}; orbit 7.4957 arcsec, same paper` },
  Procyon: { temperature: 6582, radius: 2.043, luminosity: 7.05, mass: 1.478,
    source: 'temperature and angular size 5.406 mas (radius and luminosity follow, at the Hipparcos distance): Soubiran et al. 2024, A&A 682, A145; mass: Bond et al. 2015, ApJ 813, 106 (arXiv:1510.00485)' },
  'Procyon B': { temperature: 7740, radius: 0.01232, luminosity: 0.00049, mass: 0.592, orbitAU: 15.1,
    source: 'mass, radius, orbit: Bond et al. 2015, ApJ 813, 106; temperature: Provencal et al. 2002, ApJ 568, 324; luminosity: Giammichele et al. 2012, ApJS 199, 29' },
  'Epsilon Eridani': { temperature: 5130, radius: 0.7225, luminosity: 0.326, mass: 0.82,
    source: 'temperature and angular size 2.087 mas (radius and luminosity follow, at 3.22 pc): Soubiran et al. 2024, A&A 682, A145; mass: Baines & Armstrong 2012, ApJ 744, 138' },
  // Altair and Vega spin so fast that they bulge: one radius stands for (pole + 2 x equator) / 3.
  Altair: { temperature: 7640, radius: 1.86, luminosity: 10.6, mass: 1.86,
    source: 'mass, radius 1.565 to 2.008: Bouchaud et al. 2020, A&A 633, A78 (arXiv:1912.03138); luminosity: Peterson et al. 2006, ApJ 636, 1087; temperature follows from those two (6780 at the equator, 8621 at the pole)' },
  Vega: { temperature: 9360, radius: 2.62, luminosity: 47.2, mass: 2.15,
    source: 'Monnier et al. 2012, ApJ 761, L3 (arXiv:1211.6055): surface average temperature, radius 2.418 to 2.726' },
};

// Ordinary dwarf stars: B-V, temperature, bolometric correction, log luminosity, mass, absolute magnitude.
// Mamajek, "A Modern Mean Dwarf Stellar Color and Effective Temperature Sequence", version 2022.04.16;
// published form Pecaut & Mamajek 2013, ApJS 208, 9.
const DWARFS = [
  [-0.109, 12300, -0.73, 2.19, 3.38, 0], [0, 9700, -0.21, 1.58, 2.18, 0.99], [0.16, 8100, 0, 1.09, 1.88, 2.01], [0.295, 7220, 0.01, 0.86, 1.61, 2.57],
  [0.44, 6550, -0.02, 0.56, 1.33, 3.37], [0.595, 5930, -0.065, 0.13, 1.06, 4.48], [0.65, 5770, -0.085, 0.01, 1, 4.8], [0.816, 5270, -0.195, -0.34, 0.88, 5.78],
  [0.884, 5100, -0.26, -0.43, 0.82, 6.07], [1.15, 4440, -0.63, -0.76, 0.7, 7.28], [1.34, 4100, -0.93, -1, 0.64, 8.16], [1.42, 3850, -1.15, -1.16, 0.57, 8.8],
  [1.485, 3660, -1.42, -1.39, 0.5, 9.64], [1.505, 3560, -1.62, -1.54, 0.44, 10.21], [1.53, 3430, -1.93, -1.79, 0.37, 11.15], [1.65, 3210, -2.51, -2.14, 0.23, 12.61],
  [1.83, 3060, -3.11, -2.52, 0.162, 14.15], [2.01, 2810, -4.13, -2.98, 0.102, 16.32], [2.12, 2680, -4.99, -3.19, 0.09, 17.7], [2.15, 2570, -5.65, -3.28, 0.085, 18.6]];
const SUN_BOLOMETRIC = 4.74; // IAU 2015 Resolution B2

/** Reads one column of the table where another has the value `at`. Both ends are held flat. */
function along(from, to, at) {
  const up = DWARFS[0][from] < DWARFS.at(-1)[from], past = (row) => (up ? row[from] >= at : row[from] <= at);
  const i = DWARFS.findIndex(past);
  if (i === 0) return DWARFS[0][to];
  if (i < 0) return DWARFS.at(-1)[to];
  const a = DWARFS[i - 1], b = DWARFS[i];
  return a[to] + ((b[to] - a[to]) * (at - a[from])) / (b[from] - a[from]);
}

function estimate({ ci, absolute, spectrum = '' }) {
  const whiteDwarf = spectrum.startsWith('D');
  // Red dwarfs of very different heat share nearly the same colour, so for them brightness is the better thermometer.
  const [by, at] = ci > 1.3 && absolute > 7 && !whiteDwarf ? [5, absolute] : [0, ci];
  const temperature = along(by, 1, at), log = (SUN_BOLOMETRIC - absolute - along(by, 2, at)) / 2.5;
  return {
    temperature: Math.round(temperature / 10) * 10,
    radius: 10 ** (log / 2) / (temperature / 5772) ** 2,
    luminosity: 10 ** log,
    mass: whiteDwarf ? 0.6 : along(3, 4, log), // 0.6 is the usual white dwarf
    flares: /^d?M.*e/.test(spectrum), // an "e" is hydrogen glowing: the mark of an active red dwarf
    source: 'estimated from catalogue colour and brightness',
  };
}

/** How far a near star is and how sure that is: light-years, `error` either way, and who measured it. `of` is the star whose distance a companion is given; `unsure`, why nobody can say better. */
function howFar({ ly, parallax, parallaxError, measured, distanceOf: of, unsure }) {
  return measured ? { ly, error: (ly * parallaxError) / parallax, source: measured, ...(of && { of }), ...(unsure && { unsure }) } : null;
}

/**
 * Facts for a star from the catalogue (`stars.named`), or for 'Sun'. A brown dwarf (`stars.dark`) says `dark`, and how far it is, and nothing else:
 * it does not burn as a star does, so what is worked out for stars would be made up for it.
 */
export function factsFor(star) {
  const name = star.name ?? star, known = PUBLISHED[name], distance = howFar(star);
  if (star.dark) return { name, dark: true, estimated: false, distance, source: star.measured };
  return { name, colour: star.ci, spectrum: star.spectrum, flares: false, estimated: !known, distance, ...(known ?? estimate(star)) };
}
