// How a star is painted, worked out from its facts. No graphics here: only choices.
//
// TRUE     the order of the colours (cool red, through yellow, to hot blue-white), and that cool
//          dwarfs are the spotted, restless, flaring ones while hot stars are smooth and glaring.
// PAINTED  everything else. The colours lean further than an eye would see, and the cells, spots,
//          rays and loops are illustration. No telescope has seen the face of any of these stars.

// kelvin, then the paints: brightest, body, limb, deepest, and the light it throws round itself.
const RAMP = [
  [2600, '#ff8440', '#d8421c', '#86190f', '#360709', '#f04a1e'],
  [3250, '#ff9648', '#e2501e', '#8e2012', '#3c0b0b', '#ff6a2c'],
  [3600, '#ffab58', '#ee6a26', '#a13016', '#4a120c', '#ff8438'],
  [4400, '#ffc878', '#f89038', '#bf4f1c', '#5e200e', '#ffa64a'],
  [5200, '#ffe09a', '#ffb44a', '#d9742a', '#7a3412', '#ffc266'],
  [5800, '#fff2c0', '#ffd060', '#f09a34', '#8c4a18', '#ffe08a'],
  [6600, '#fffbe8', '#ffeeb0', '#f2c068', '#a67a38', '#fff2c8'],
  [7700, '#ffffff', '#f2f4ea', '#c9d6dc', '#7f98b0', '#eef6ff'],
  [9600, '#ffffff', '#d6e8ff', '#86b6ff', '#3d74e0', '#a9ccff'],
  [25000, '#ffffff', '#c9d8ff', '#8aa2ff', '#4a5fe0', '#b4c4ff'],
];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/** The five paints for a temperature, each [r, g, b] from 0 to 1. */
export function paints(kelvin) {
  let i = 1;
  while (i < RAMP.length - 1 && kelvin > RAMP[i][0]) i++;
  const a = RAMP[i - 1], b = RAMP[i], t = clamp(Math.log(kelvin / a[0]) / Math.log(b[0] / a[0]));
  const [hot, body, limb, deep, glow] = [1, 2, 3, 4, 5].map((k) => rgb(a[k]).map((v, c) => mix(v, rgb(b[k])[c], t)));
  return { hot, body, limb, deep, glow };
}

/** Reads a value off a line drawn through [at, value] points. */
function along(points, at) {
  let i = 1;
  while (i < points.length - 1 && at > points[i][0]) i++;
  const [a, b] = [points[i - 1], points[i]];
  return mix(a[1], b[1], clamp((at - a[0]) / (b[0] - a[0])));
}
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/**
 * Everything the painter needs for one star.
 *   fierce    0 for the coolest ember, 1 for Sirius: how far its glare spreads and how much sky it drowns
 *   level     how bright the face is painted before its cells are cut into it (0 deepest, 3 brightest)
 *   darkening how far the face darkens towards its edge
 *   cells     how strongly the seams between [large, middle, fine] cells are drawn
 *   islands   how strongly the middles of cells stand out bright
 *   edgeInk   how strongly its edge is inked: a fierce star's edge is lost in its own light
 *   spots     how much of the face dark spots take
 *   halo      the three flat bands of light round it, inner first; haze is the stipple beyond them
 *   reach     how far those bands stand off, in radii; closeGlow is how far they draw in when the ship is close
 *   flecks    how gritty the face is from close to
 *   cast      the colour it throws into a cabin's shadows when it fills the glass: its own, deepened
 *   rays      how many drawn rays, and how long, in radii
 *   loops     how many prominences, and how tall, in radii
 *   loops, fringe  how many prominences and small flames stand on it, over the whole star
 */
export function lookFor(facts) {
  const kelvin = facts.temperature, p = paints(kelvin);
  const fierce = clamp(Math.log(kelvin / 3000) / Math.log(9600 / 3000));
  const ember = 1 - fierce, dwarf = facts.radius < 0.05; // a white dwarf: a bare, smooth, blazing bead
  const restless = facts.flares ? 1 : 0;
  // Embers are cracked, sun-like stars pebbled with bright cells, hot stars smooth and blinding.
  const lit = clamp((fierce - 0.1) / 0.4), calmer = 1 - clamp((fierce - 0.7) / 0.25);
  return {
    ...p, kelvin, fierce,
    level: along([[0, 2.45], [0.56, 2.1], [0.8, 2.6], [1, 3.05]], fierce),
    darkening: along([[0, 2.3], [0.56, 1.5], [1, 0.75]], fierce),
    // Hot stars do not boil (true: their outer layers carry heat by light alone), so Sirius is left smooth.
    cells: dwarf ? [0, 0, 0] : [along([[0, 0.75], [0.56, 0.3], [1, 0.3]], fierce), along([[0, 0.9], [0.56, 0.25], [1, 0]], fierce), along([[0, 0.35], [0.56, 0.3], [1, 0]], fierce)],
    flecks: dwarf ? 0 : along([[0, 1], [0.56, 0.8], [1, 0.6]], fierce),
    islands: dwarf ? 0 : along([[0, 0.55], [0.56, 1], [0.8, 0.6], [1, 0]], fierce),
    edgeInk: along([[0, 0.8], [0.56, 0.7], [1, 0]], fierce),
    spots: dwarf ? 0 : clamp(0.55 * ember ** 1.5 + 0.15 * restless),
    boil: mix(0.5, 1.5, fierce),
    halo: [blend(p.limb, blend(p.glow, p.hot, 0.7 + 0.3 * fierce ** 3), lit), blend(p.deep.map((v) => v * 1.3), blend(p.glow, p.limb, 0.5 * fierce ** 2), lit), blend(p.deep, blend(p.limb, p.deep, 0.8 * fierce ** 3), lit)],
    haze: blend(p.deep, blend(p.limb, p.deep, fierce), lit),
    closeGlow: mix(0.45, 0.18, fierce),
    cast: blend(p.body, p.limb, fierce).map((v) => v ** 1.4),
    reach: mix(0.14, 1.5, fierce ** 1.6),
    veil: fierce ** 1.3,
    rays: fierce < 0.3 ? 0 : 4 * Math.round(mix(2, 4, fierce)), rayLength: mix(0, 11, clamp((fierce - 0.3) / 0.7) ** 1.2),
    // Loops and flames are held up by the tangled magnetism of a boiling star, so the hottest have none.
    loops: dwarf ? 0 : Math.round((mix(16, 6, fierce) + 6 * restless) * calmer), loopHeight: mix(0.3, 0.08, fierce ** 0.6),
    fringe: dwarf ? 0 : Math.round(mix(110, 70, fierce) * calmer), fringeHeight: mix(0.03, 0.04, fierce), fringeLean: mix(1.2, 0.5, fierce),
    flameInk: mix(0.85, 0.25, fierce),
  };
}
