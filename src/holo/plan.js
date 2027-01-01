// What the hologram shows at each scale, where names may go, and what a press means. No drawing here, so it can be checked on its own.
//
// ONE ZOOM   `span` is how many light-years lie between the middle and the rim. Everything is drawn at (its place - where she is) / span,
//            and nothing is ever bent: at every span a length on the hologram is the same share of a true length.
// LAYERS     what is worth drawing changes with the span, and each kind of thing comes and goes smoothly (`shows`).
import { AU_IN_LY } from '../sky/coords.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** The least and the most light-years from the middle to the rim: a couple of Earth's distances from the Sun, and the galaxy. */
export const SPAN = { least: 2.2 * AU_IN_LY, most: 90000 };
/** The spans it comes to rest at when left near them: the stars beyond, and the galaxy. The other two depend on where she is and how far she jumps. */
export const RESTS = { beyond: 420, galaxy: 48000 };

/** How plainly each kind of thing shows at a span, 0 to 1. */
export function shows(span) {
  const u = Math.log10(span);
  return {
    worlds: 1 - smooth(-2.6, -1.7, u), // orbits and worlds: gone by a twentieth of a light-year
    star: 1 - smooth(-1.6, -0.6, u), // the star she is at, apart from herself
    systems: 1 - smooth(2.6, 3.4, u), // each system on its own; beyond, they are one knot of light
    stalks: smooth(-0.9, 0, u) * (1 - smooth(2.0, 2.7, u)),
    names: smooth(-0.6, 0.1, u) * (1 - smooth(1.9, 2.4, u)), // names of systems
    reach: smooth(-0.5, 0.2, u) * (1 - smooth(2.3, 3.0, u)),
    threads: smooth(-0.8, 0, u),
    sky: smooth(0.6, 1.5, u), // the catalogue's stars
    skyStalks: smooth(1.3, 1.9, u) * (1 - smooth(3.2, 3.8, u)),
    skyNames: smooth(1.5, 2.0, u) * (1 - smooth(3.3, 3.8, u)),
    galaxy: smooth(3.2, 4.0, u),
  };
}

/** A length in words small enough for the rim: light-years, or Earth's distance from the Sun. */
export function lengthText(ly) {
  const tidy = (v) => (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(v < 1 ? 2 : 1).replace(/\.?0+$/, ''));
  return ly < 0.02 ? `${tidy(ly / AU_IN_LY)} AU` : `${tidy(ly)} LY`;
}

/** The round lengths that fall between `least` and `most` of the way out at this span: [{ ly, text }], tens of light-years or of Earth's distance from the Sun. */
export function ringsFor(span, least = 0.16, most = 0.97) {
  const rings = [];
  for (const [unit, name, from, to] of [[AU_IN_LY, 'AU', -1, 3], [1, 'LY', -1, 5]]) for (let k = from; k <= to; k++) {
    const ly = unit * 10 ** k, r = ly / span;
    if (r >= least && r <= most) rings.push({ ly, r, text: `${(10 ** k).toLocaleString('en-US')} ${name}` });
  }
  return rings;
}

const hits = (a, b, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const SIDES = [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]];

/**
 * Puts names down so that none touches another, the most wanted first. One that will not go is left off: its mark is still there. But the star that is
 * pointed at always says its name: in a crowd it may cover the marks of others, and by the edge it is pushed in.
 * @param wants  [{ id, x, y, w, h, r, rank }]: the mark's place and its radius, the name's size, and how much it matters (less is more, 0 is the one pointed at). All in pixels.
 * @param o.bounds  { left, top, right, bottom }: names stay inside
 * @param o.most    how many names at once
 * @param o.before  Map of id to the side its name was on last time: it stays there if it can, so that names do not hop about
 * @param o.blocks  [{ id, x, y, r }]: marks no name may cover (but its own)
 * @returns [{ id, x, y, w, h, side }], x and y the name's top left
 */
export function placeNames(wants, { bounds, most = 10, before = new Map(), blocks = [] }) {
  const placed = [];
  const inside = (v, low, high) => Math.max(low, Math.min(high, v));
  for (const m of [...wants].sort((a, b) => a.rank - b.rank)) {
    if (placed.length >= most) break;
    const sure = m.rank === 0 && !placed.length, was = placed.length;
    const first = before.get(m.id), all = SIDES.flatMap((_, i) => [i, i + 8]).sort((a, b) => (a >> 3) - (b >> 3)), order = first === undefined ? all : [first, ...all.filter((i) => i !== first)];
    for (const side of order) {
      // Close beside its mark if it can be; if not, a little farther off.
      const [sx, sy] = SIDES[side % 8], gap = m.r + 4 + (side >> 3) * (m.h * 0.9 + 4);
      const box = { x: sx > 0 ? m.x + gap : sx < 0 ? m.x - gap - m.w : m.x - m.w / 2, y: sy > 0 ? m.y + gap : sy < 0 ? m.y - gap - m.h : m.y - m.h / 2, w: m.w, h: m.h };
      if (sx && sy) { box.x -= sx * gap * 0.3; box.y -= sy * gap * 0.3; }
      if (box.x < bounds.left || box.y < bounds.top || box.x + box.w > bounds.right || box.y + box.h > bounds.bottom) continue;
      if (placed.some((p) => hits(box, p, 3))) continue;
      if (blocks.some((b) => b.id !== m.id && hits(box, { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 }))) continue;
      placed.push({ id: m.id, ...box, side });
      break;
    }
    if (sure && placed.length === was) placed.push({ id: m.id, x: inside(m.x - m.w / 2, bounds.left, bounds.right - m.w), y: inside(m.y - m.r - 4 - m.h, bounds.top, bounds.bottom - m.h), w: m.w, h: m.h, side: 2 });
  }
  return placed;
}

/** Whether any two of the boxes touch. For tests. */
export const anyTouch = (boxes) => boxes.some((a, i) => boxes.some((b, j) => j > i && hits(a, b)));

/** What is under a point: the nearest of `things` ([{ id, x, y }]) within `within` pixels, or null. */
export function pickAt(things, x, y, within) {
  let best = null, least = within;
  for (const t of things) { const d = Math.hypot(t.x - x, t.y - y); if (d < least) { least = d; best = t; } }
  return best;
}
