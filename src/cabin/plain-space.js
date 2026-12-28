// A stand-in for what is outside, until the real space is built: the catalogue sky from wherever
// the ship is, and the nearest star as a plain disc of its true apparent size.
import { Vector3 } from 'three';
import { Sky } from '../sky/sky.js';

/** A Sky with `update(dt, view)`, where `view` is flight.view. */
export function plainSpace(stars) {
  const sky = new Sky(stars, { deep: '#050a1a', ground: '#10253c', band: '#2b4a60', bandLight: '#7596a0', mark: 'spark', rays: 0 });
  const towards = new Vector3();
  let time = 0;
  sky.update = (dt, view) => {
    time += dt;
    sky.attitude.set(...view.heading);
    sky.ship.set(...view.origin);
    sky.starUniforms.uSunHidden.value = sky.ship.lengthSq() < 1e-6 ? 1 : 0; // at home the Sun is the disc
    const degrees = (Math.asin(Math.min(1, 1 / Math.max(1, view.star.distance))) * 180) / Math.PI;
    sky.showDisc(towards.set(...view.star.direction), Math.min(80, degrees), view.star.facts.colour ?? 0.65, time);
  };
  return sky;
}
