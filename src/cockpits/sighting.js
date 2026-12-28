// The arithmetic of a star sight: which listed star was marked, how far off, and what two marks give.
import { direction, separation } from '../sky/coords.js';

/** Apollo's own numbers for these stars. They are octal, which is why 13 is followed by 15 here. */
export const STAR_LIST = [['11', 'Aldebaran'], ['12', 'Rigel'], ['13', 'Capella'], ['15', 'Sirius'], ['16', 'Procyon']];

/** The listed star nearest to where the scope points, and the angle to it in degrees. */
export function nearestListed(pointing, list) {
  return list.map((star) => ({ star, off: separation(pointing, star.direction) })).reduce((a, b) => (b.off < a.off ? b : a));
}

/** A mark counts if a listed star is within reach of the reticle. */
export const REACH_DEGREES = 2.5;
export function takeMark(ra, dec, list) {
  const pointing = direction(ra, dec), { star, off } = nearestListed(pointing, list);
  return off <= REACH_DEGREES ? { star, off, pointing } : null;
}

/** Compares the angle between two marks with the true angle between their stars. All in degrees. */
export function reduce(a, b) {
  const sighted = separation(a.pointing, b.pointing), real = separation(a.star.direction, b.star.direction);
  return { sighted, real, error: Math.abs(sighted - real) };
}
