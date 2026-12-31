// The places a ship can go: stars near the Sun, with companions gathered into one system.
import { factsFor, PUBLISHED } from './star-facts.js';

export const HOME = 'sun';
/** For games saved before the catalogue was mended, 2026-12-31: what an old id is called now, or null for a star that proved not to be near. */
export const SINCE = { 'gl-661a': 'gl-661', 'hip-58910': null, 'hip-67593': null, 'hip-82724': null, 'hip-82725': null, 'hip-83609': null,
  'gl-300': null, 'gl-338a': null, 'gl-555': null, 'gl-644b': null, 'gj-3522': null };
const LY_PER_PARSEC = 3.26156, ARCSEC = 206264.8;

const idOf = (name) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-');

/** How far apart two catalogue stars look from the Sun, turned into astronomical units. */
function apart(a, b) {
  const p = a.direction, q = b.direction;
  return Math.max(2, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) * ARCSEC * (a.ly / LY_PER_PARSEC));
}

/** Every system within 20 light-years, by id: { id, name, ly from the Sun, position (light-years), facts, companions }. */
export function gatherSystems(stars) {
  const groups = new Map();
  for (const star of stars.named.values()) {
    if (!star.system) continue;
    if (!groups.has(star.system)) groups.set(star.system, []);
    groups.get(star.system).push(star);
  }
  const systems = new Map([[HOME, { id: HOME, name: 'Sun', ly: 0, position: [0, 0, 0], facts: factsFor('Sun'), companions: [] }]]);
  for (const [brightest, members] of groups) {
    const lead = members.find((s) => PUBLISHED[s.name]?.leads) ?? members.find((s) => s.name === brightest);
    const others = members.filter((s) => s !== lead);
    const name = others.length ? lead.name.replace(/ ?A$/, '') : lead.name; // "61 Cygni A" and B are "61 Cygni"
    const { x, y, z } = lead.direction;
    systems.set(idOf(name), { id: idOf(name), name, ly: lead.ly, position: [x * lead.ly, y * lead.ly, z * lead.ly], facts: factsFor(lead),
      companions: others.map((s) => { const facts = factsFor(s); return { name: s.name, facts, apartAU: facts.orbitAU ?? apart(lead, s) }; }) });
  }
  return systems;
}
