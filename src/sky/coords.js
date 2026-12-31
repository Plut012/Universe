// Sky arithmetic. Everything true about space in this project passes through here.
//
// Frame: +Y is celestial north, +X is right ascension 0, and right ascension grows towards -Z.
// Seen from inside, with north up, that puts east on the left, as in the real sky.
import { Matrix4, Quaternion, Vector3 } from 'three';

export const LY_PER_PARSEC = 3.26156;
export const SUN_ABSOLUTE_MAGNITUDE = 4.83;
export const AU_IN_LY = 1.5813e-5;
const RAD = Math.PI / 180;

export function direction(ra, dec, out = new Vector3()) {
  const c = Math.cos(dec * RAD);
  return out.set(c * Math.cos(ra * RAD), Math.sin(dec * RAD), -c * Math.sin(ra * RAD));
}

/** Angle between two directions, in degrees. Stays accurate for tiny angles. */
export function separation(a, b) {
  const x = a.y * b.z - a.z * b.y, y = a.z * b.x - a.x * b.z, z = a.x * b.y - a.y * b.x;
  return Math.atan2(Math.hypot(x, y, z), a.x * b.x + a.y * b.y + a.z * b.z) / RAD;
}

/** Magnitudes run backwards: 5 more is 100 times fainter. */
export const absoluteMagnitude = (mag, ly) => mag - 5 * Math.log10(ly / LY_PER_PARSEC / 10);
export const magnitudeFrom = (absolute, ly) => absolute + 5 * Math.log10(ly / LY_PER_PARSEC / 10);
export const sunMagnitudeFrom = (ly) => magnitudeFrom(SUN_ABSOLUTE_MAGNITUDE, ly);

/** Today as a decimal year, e.g. 2026.5 at the start of July. */
export function decimalYear(date = new Date()) {
  const y = date.getFullYear(), start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1);
  return y + (date - start) / (end - start);
}
export const yearLightLeft = (ly, now = decimalYear()) => Math.floor(now - ly);

/** A view turned to face `dir` with north up. Its -Z points at the target. */
export function facing(dir, out = new Quaternion()) {
  const m = new Matrix4().lookAt(new Vector3(), dir, new Vector3(0, 1, 0));
  return out.setFromRotationMatrix(m);
}

/** Where the ship must point so that `target` in the sky appears along `aim` in the cabin. */
export function attitudeFor(target, aim, out = new Quaternion()) {
  return facing(target, out).multiply(facing(aim).invert());
}

/** Days since noon on 1 January 2000, which is how the planets' orbits are given. */
export const dayNow = (date = new Date()) => date.getTime() / 86400000 - 10957.5;

/** The Sun's direction from Earth, good to about a hundredth of a degree this century. */
export function sunDirection(date = new Date()) {
  const n = date / 86400000 - 10957.5;
  const g = (357.528 + 0.9856003 * n) * RAD;
  const lon = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lon), Math.cos(lon)) / RAD;
  return direction(ra, Math.asin(Math.sin(tilt) * Math.sin(lon)) / RAD);
}

export const GALACTIC_POLE = direction(192.8595, 27.1283);
export const GALACTIC_CENTRE = direction(266.405, -28.9362);
