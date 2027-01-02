// How the seat is bolted in. The seat looks a very little below the way the ship flies, so that the nose lies a little under the
// middle of the forward glass. A star she skims is then mostly under the sill: the reckoner (reckoner.js) shows her where it is.
//
// Everything seen from the cabin (the outside, its light, the sight on the glass) goes through
// `seatView`; the simulation, and flight.view, know only the nose.
import { spun, turned } from '../world/near-star.js';
import { tuning } from '../tuning.js';

const RAD = Math.PI / 180;

/** Where the nose points, in the cabin's own frame (-Z ahead, +Y up). */
export function noseInCabin() {
  const a = tuning.cabin.seatDegrees * RAD;
  return [0, Math.sin(a), -Math.cos(a)];
}

/** flight.view as seen from the seat: `heading` is the cabin's instead of the nose's, banked a little into a turn. */
export function seatView(view) {
  const bank = -tuning.cabin.bankDegrees * RAD * (view.turning?.[1] ?? 0) / tuning.flight.yawRate / 2, down = (-tuning.cabin.seatDegrees * RAD) / 2;
  return { ...view, heading: spun(spun(view.heading, [0, 0, Math.sin(bank), Math.cos(bank)]), [Math.sin(down), 0, 0, Math.cos(down)]) };
}

/** A direction in the sky, in the cabin's own frame. `view` is one from seatView. */
export function fromSeat(direction, { heading: [x, y, z, w] }) { return turned(direction, [-x, -y, -z, w]); }
