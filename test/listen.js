// Listens to a flight: its sound, played into memory by the ship's own voices and measured.
import { ShipSound } from '../src/ship-sound.js';
import { Sound } from '../src/sound.js';

const RATE = 24000;

/** Plays `seconds` of a flight into memory; `each(t)` is called twenty times a second. Returns the sound from `from` seconds on, measured. */
export async function heard(flight, seconds, { each = () => {}, from = 1, parts = {} } = {}) {
  const context = new OfflineAudioContext(1, RATE * seconds, RATE), sound = new Sound(), noise = new ShipSound(sound, { ship: flight.ship, flight, parts });
  sound.on = true; sound.start(context); sound.master.gain.value = 0.8;
  for (let t = 0; t < seconds - 0.04; t += 0.05) context.suspend(t).then(() => { each(t); flight.step(0.05); noise.update(0.05); context.resume(); });
  const all = (await context.startRendering()).getChannelData(0);
  noise.dispose();
  return measure(all.subarray(Math.round(RATE * from)));
}
function measure(d) {
  let peak = 0, sum = 0, high = 0, low = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0, jump = 0, before = 0;
  const k = 1 - Math.exp((-2 * Math.PI * 2000) / RATE), kl = 1 - Math.exp((-2 * Math.PI * 120) / RATE), W = RATE / 20;
  for (let i = 0; i < d.length; i++) {
    peak = Math.max(peak, Math.abs(d[i])); sum += d[i] ** 2;
    a1 += (d[i] - a1) * k; a2 += (a1 - a2) * k; high += (d[i] - a2) ** 2;
    b1 += (d[i] - b1) * kl; b2 += (b1 - b2) * kl; low += b2 ** 2;
  }
  // The loudest twentieth of a second, and the biggest step up from one twentieth to the next.
  let most = 0;
  for (let i = 0; i + W <= d.length; i += W) { let e = 0; for (let j = 0; j < W; j++) e += d[i + j] ** 2; e = Math.sqrt(e / W); most = Math.max(most, e); if (i) jump = Math.max(jump, e - before); before = e; }
  return { peak, loud: Math.sqrt(sum / d.length), high: high / (sum || 1), low: low / (sum || 1), most, jump };
}
export const dB = (v) => 20 * Math.log10(Math.max(v, 1e-6));
