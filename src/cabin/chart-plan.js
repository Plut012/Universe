// Where everything sits on the chart. No drawing here, so it can be checked on its own.
//
// TRUE   each system's distance from where the ship is, in light-years, straight outward from the
//        centre; and its right ascension as seen from there, as the angle round the glass
//        (0h to the right, growing anticlockwise, as if looking down from celestial north).
// LOST   declination: two stars at the same right ascension and distance share a spot. The chart
//        answers "how far, and can I get there", not "where in the sky".

/**
 * @param {object} o
 * @param {object} o.here       the system the ship is at: { id, position }
 * @param {Iterable} o.systems  every system: { id, name, position }
 * @param {object[]} o.reach    from flight.reach(): { id, there }
 * @param {string|null} o.target  the chosen system's id
 * @param {number} o.chartLy    light-years at the rim
 * @param {number} o.radius     the glass's radius, in whatever units the drawing uses
 * @param {(text: string) => number} o.measure  width of a name in those units
 * @param {number} o.line       height of a name
 * @param {number} o.ring       radius of the range ring, which names keep clear of; 0 for none
 * @returns {{ id, name, ly, ra, x, y, lamp: 'return'|'skim'|null, home, chosen, label: null|{ x, y, w, h } }[]} y grows upward
 */
export function planChart({ here, systems, reach, target = null, chartLy, radius, measure, line, ring = 0 }) {
  const lamps = new Map(reach.map((s) => [s.id, s.there])), marks = [];
  for (const s of systems) {
    if (s.id === here.id) continue;
    const dx = s.position[0] - here.position[0], dy = s.position[1] - here.position[1], dz = s.position[2] - here.position[2];
    const ly = Math.hypot(dx, dy, dz), home = s.id === 'sun';
    if (ly > chartLy && !home) continue;
    const ra = Math.atan2(-dz, dx), rho = (Math.min(ly, chartLy) / chartLy) * radius; // a home beyond the rim waits on the rim
    marks.push({ id: s.id, name: home ? 'HOME' : s.name.toUpperCase(), ly, ra, x: Math.cos(ra) * rho, y: Math.sin(ra) * rho,
      lamp: lamps.get(s.id) ?? null, home, chosen: s.id === target, label: null });
  }
  // Names go to the chosen star, then home, then the lit ones from the nearest out. One that cannot be
  // put down without touching another name or another lamp is left off: the lamp still says "you can go".
  const wanting = marks.filter((m) => m.lamp || m.chosen || m.home)
    .sort((a, b) => (b.chosen - a.chosen) || (b.home - a.home) || a.ly - b.ly);
  const placed = [], gap = line * 0.28, dot = line * 0.42;
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const m of wanting) {
    const w = measure(m.name), h = line, rim = radius * 0.94, far = dot + gap * 2.5;
    const near = [[dot + gap, -h / 2], [-dot - gap - w, -h / 2], [-w / 2, dot + gap], [-w / 2, -dot - gap - h],
      [dot, dot], [-dot - w, dot], [dot, -dot - h], [-dot - w, -dot - h],
      [far, far * 0.6], [-far - w, far * 0.6], [far, -far * 0.6 - h], [-far - w, -far * 0.6 - h], [-w * 0.25, far], [-w * 0.75, far], [-w * 0.25, -far - h], [-w * 0.75, -far - h]];
    // First anywhere clear of the brass ring; failing that, across it, since a name matters more.
    const tries = [...near.map((t) => [...t, true]), ...near.map((t) => [...t, false])];
    for (const [ox, oy, clear] of tries) {
      const box = { x: m.x + ox, y: m.y + oy, w, h };
      const inside = [[box.x, box.y], [box.x + w, box.y], [box.x, box.y + h], [box.x + w, box.y + h]].every(([x, y]) => Math.hypot(x, y) < rim);
      if (!inside || placed.some((p) => hits(box, p))) continue;
      // Clear of the ring: wholly inside it or wholly outside.
      const nearest = Math.hypot(Math.max(box.x, Math.min(0, box.x + w)), Math.max(box.y, Math.min(0, box.y + h)));
      const farthest = Math.max(...[[box.x, box.y], [box.x + w, box.y], [box.x, box.y + h], [box.x + w, box.y + h]].map(([x, y]) => Math.hypot(x, y)));
      if (clear && ring && nearest < ring + line * 0.25 && farthest > ring - line * 0.25) continue;
      if (marks.some((o) => o !== m && hits(box, { x: o.x - dot, y: o.y - dot, w: dot * 2, h: dot * 2 }))) continue;
      if (hits(box, { x: -dot * 1.6, y: -dot * 1.6, w: dot * 3.2, h: dot * 3.2 })) continue; // the ship, at the centre
      m.label = box;
      placed.push(box);
      break;
    }
  }
  return marks;
}

/** The lit mark nearest a point on the glass, within `within`. */
export function markAt(marks, x, y, within) {
  let best = null, least = within;
  for (const m of marks) {
    if (!m.lamp) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < least) { least = d; best = m; }
  }
  return best;
}
