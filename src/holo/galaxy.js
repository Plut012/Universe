// The shape of the galaxy, as far as anyone has measured it. No graphics here, and nothing made up.
//
// MEASURED   The spiral arms, where masers in them have had their distances measured by parallax: Reid et al. 2019, "Trigonometric
//            Parallaxes of High-mass Star-forming Regions: Our View of the Milky Way", ApJ 885, 131 (arXiv:1910.03357), Table 2.
//            Each arm is a spiral, ln(R / Rkink) = -(beta - betaKink) tan(pitch), with one pitch on each side of a kink. beta is the
//            angle round the centre, 0 towards the Sun and growing the way the galaxy turns. The same paper gives the Sun's distance
//            from the centre, 8.15 kpc, and its height over the plane, 5.5 pc with 5.8 of doubt: the floor is drawn through the Sun.
//            The way to the centre and the pole are those of src/sky/coords.js.
// ESTIMATED  The same spirals carried on past the last maser on either side (`measured: false`): nobody has seen where the arms go
//            on the far side. And the long bar: Wegg, Gerhard & Portail 2015, MNRAS 450, 4050 (arXiv:1504.01401): half as long as
//            5.0 kpc (0.2 of doubt), lying 28 to 33 degrees from the line between the Sun and the centre, its near end on the side the
//            galaxy turns towards. Only its long line is drawn: its breadth is not given here.
// Numbers out of a paper are facts, and are not anybody's to license; the papers are named so that they can be checked.
import { GALACTIC_CENTRE, GALACTIC_POLE, LY_PER_PARSEC } from '../sky/coords.js';

const RAD = Math.PI / 180, KPC = 1000 * LY_PER_PARSEC;
export const SUN_FROM_CENTRE_KPC = 8.15;

/** [name, first and last beta with a measured maser, beta of the kink, R there (kpc), pitch below and above the kink (degrees), width (kpc)] */
export const ARMS = [
  ['3 kpc', 15, 18, 15, 3.52, -4.2, -4.2, 0.18],
  ['Norma', 5, 54, 18, 4.46, -1.0, 19.5, 0.14],
  ['Scutum-Centaurus', 0, 104, 23, 4.91, 14.1, 12.1, 0.23],
  ['Sagittarius', 2, 97, 24, 6.04, 17.1, 1.0, 0.27],
  ['Local', -8, 34, 9, 8.26, 11.4, 11.4, 0.31],
  ['Perseus', -23, 115, 40, 8.87, 10.3, 8.7, 0.35],
  ['Outer', -16, 71, 18, 12.24, 3.0, 9.4, 0.65],
].map(([name, from, to, kink, radius, below, above, width]) => ({ name, from, to, kink, radius, below, above, width }));
export const BAR = { halfKpc: 5.0, degrees: 30 };
/** How far past its last maser an arm is carried on, as an estimate, in degrees round the centre. */
export const CARRIED = 70;

/** The galaxy's own axes in the sky's: `centre` towards its middle, `turns` the way the Sun is carried round it, `pole` its north. */
export function galacticAxes() {
  const p = GALACTIC_POLE.toArray(), c = GALACTIC_CENTRE.toArray(), along = c[0] * p[0] + c[1] * p[1] + c[2] * p[2];
  const flat = c.map((v, i) => v - along * p[i]), n = Math.hypot(...flat), centre = flat.map((v) => v / n);
  return { centre, pole: p, turns: [p[1] * centre[2] - p[2] * centre[1], p[2] * centre[0] - p[0] * centre[2], p[0] * centre[1] - p[1] * centre[0]] };
}

/** A place in the plane, `kpc` from the centre and `beta` degrees round it, in light-years from the Sun in the sky's axes. */
export function inPlane(kpc, beta, axes = galacticAxes()) {
  const x = (SUN_FROM_CENTRE_KPC - kpc * Math.cos(beta * RAD)) * KPC, y = kpc * Math.sin(beta * RAD) * KPC;
  return axes.centre.map((v, i) => v * x + axes.turns[i] * y);
}

/** How far from the centre an arm is at `beta`, in kpc. */
export const armRadius = (arm, beta) => arm.radius * Math.exp(-(beta - arm.kink) * RAD * Math.tan((beta < arm.kink ? arm.below : arm.above) * RAD));

/** An arm as a line of places: [{ at, beta, measured }], a step of `step` degrees apart. */
export function armPath(arm, step = 2, axes = galacticAxes()) {
  const path = [];
  for (let beta = arm.from - CARRIED; beta <= arm.to + CARRIED + 1e-9; beta += step) path.push({ at: inPlane(armRadius(arm, beta), beta, axes), beta, measured: beta >= arm.from - 1e-9 && beta <= arm.to + 1e-9 });
  return path;
}

/** The middle of the galaxy, and the two ends of its bar, in light-years from the Sun. */
export function middle(axes = galacticAxes()) {
  return { centre: inPlane(0, 0, axes), bar: [inPlane(BAR.halfKpc, BAR.degrees, axes), inPlane(BAR.halfKpc, BAR.degrees + 180, axes)] };
}
