// Loads the packed star catalogue. Format: see tools/bake_sky.py.
import { absoluteMagnitude, direction } from './coords.js';

// The catalogue uses official names and plain Gliese numbers; dials use the ones people know.
const FAMILIAR = { 'Rigil Kentaurus': 'Alpha Centauri', Toliman: 'Alpha Centauri B', Ran: 'Epsilon Eridani',
  'Gl 65A': 'BL Ceti', 'Gl 65B': 'UV Ceti', 'Gl 244B': 'Sirius B', 'Gl 280B': 'Procyon B', 'Gl 71': 'Tau Ceti',
  'Gl 820A': '61 Cygni A', 'Gl 820B': '61 Cygni B', 'Gl 845': 'Epsilon Indi', 'Gl 780': 'Delta Pavonis',
  'Gl 702A': '70 Ophiuchi A', 'Gl 702B': '70 Ophiuchi B', 'Gl 54.1': 'YZ Ceti', 'Gl 388': 'AD Leonis', 'Gl 873': 'EV Lacertae' };
export const familiar = (name) => FAMILIAR[name] ?? name;

export async function loadCatalogue(base = new URL('../../data/', import.meta.url)) {
  const [bin, json, dark] = await Promise.all([
    fetch(new URL('sky.bin', base)).then((r) => r.arrayBuffer()),
    fetch(new URL('stars.json', base)).then((r) => r.json()),
    fetch(new URL('dark.json', base)).then((r) => r.json()),
  ]);
  return unpack(bin, json, dark);
}

export function unpack(buffer, named, dark = []) {
  const count = buffer.byteLength / 8, view = new DataView(buffer);
  const stars = {
    count,
    position: new Float32Array(count * 3), // light-years from the Sun
    absolute: new Float32Array(count),
    colour: new Float32Array(count), // B-V
    named: new Map(),
    dark: new Map(), // the brown dwarfs near the Sun, by name: real, and with no light to see them by, so they are neither in `named` nor in the sky
  };
  const put = (i, ra, dec, ly, mag, bv) => {
    direction(ra, dec).multiplyScalar(ly).toArray(stars.position, i * 3);
    stars.absolute[i] = absoluteMagnitude(mag, ly);
    stars.colour[i] = bv;
  };
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    put(i, (view.getUint16(o, true) / 65535) * 360, (view.getInt16(o + 2, true) / 32767) * 90,
      view.getUint16(o + 4, true) / 10, view.getUint8(o + 6) / 16 - 2, view.getUint8(o + 7) / 80 - 0.5);
  }
  // Named stars carry finer numbers than the packed file, so they replace it.
  for (const s of named) {
    const name = familiar(s.name);
    if (s.ly) put(s.index, s.ra, s.dec, s.ly, s.mag, s.ci);
    stars.named.set(name, { ...s, name, system: s.system && familiar(s.system), distanceOf: s.distanceOf && familiar(s.distanceOf), direction: direction(s.ra, s.dec),
      absolute: s.ly ? absoluteMagnitude(s.mag, s.ly) : null });
  }
  for (const s of dark) stars.dark.set(s.name, { ...s, system: s.system && familiar(s.system), distanceOf: s.distanceOf && familiar(s.distanceOf), dark: true, direction: direction(s.ra, s.dec) });
  stars.get = (name) => {
    const star = stars.named.get(name);
    if (!star) throw new Error(`No star called ${name} in the catalogue`);
    return star;
  };
  return stars;
}

/** Star colour by B-V, leaning further than the eye sees so that hot and cool read apart. */
const TINTS = [[-0.3, 158, 184, 255], [0, 208, 224, 255], [0.4, 255, 247, 230], [0.65, 255, 233, 176],
  [1, 255, 202, 122], [1.5, 255, 154, 88], [2, 255, 116, 66]];
export function tint(bv) {
  let i = 1;
  while (i < TINTS.length - 1 && bv > TINTS[i][0]) i++;
  const a = TINTS[i - 1], b = TINTS[i], t = Math.min(1, Math.max(0, (bv - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => (a[k] + (b[k] - a[k]) * t) / 255);
}
