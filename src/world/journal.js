// Where she has been: every star arrived at, and every leg flown between two of them, in the order they were flown.
// It only listens to the flight, and it is the only place that knows. Nothing here is invented: a leg is two systems' ids.
//
//   legs     [{ from, to, times, towed }], oldest first. A leg flown both ways is one leg; `times` counts every crossing.
//            `towed` is true for a leg she has only ever been towed along.
//   visits   { id: { times, first } }: how often she has arrived there, and `first`, its place in the order of new stars (home is 0).
//   under    the leg she is on at this moment, { from, to }, or null.
//   last     the leg most lately finished, or null.
//
// A trip she did not come back from is still here: she flew it. What was lost with her is in the ledger, not in the sky.
import { HOME } from './systems.js';

const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export class Journal {
  /** @param flight src/world/flight.js; @param saved what `save()` gave, if anything */
  constructor({ flight, saved = null }) {
    this.flight = flight;
    this.load(saved);
    this.off = [
      flight.on('departed', ({ from, to }) => { this.under = { from: from.id, to: to.id }; }),
      flight.on('arrived', ({ system }) => this.#came(system.id, false)),
      flight.on('home', ({ towed, destroyed }) => { if (towed && !destroyed) this.#came(HOME, true); this.under = null; this.at = HOME; }),
      flight.ship.on('destroyed', () => { this.under = null; }),
    ];
  }

  #came(to, towed) {
    const from = this.under?.from ?? this.at;
    this.under = null;
    if (from && from !== to) this.#leg(from, to, towed);
    this.#visit(to);
    this.at = to;
  }
  #leg(from, to, towed) {
    const k = key(from, to);
    let leg = this.legs.find((l) => key(l.from, l.to) === k);
    if (!leg) this.legs.push((leg = { from, to, times: 0, towed }));
    leg.times++;
    if (!towed) leg.towed = false;
    this.last = leg;
  }
  #visit(id) {
    const had = this.visits[id];
    if (had) had.times++; else this.visits[id] = { times: 1, first: Object.keys(this.visits).length };
  }

  /** Whether she has ever arrived at `id`. Home is where she began. */
  been(id) { return id === HOME || !!this.visits[id]; }
  /** How many stars besides home she has been to. */
  get stars() { return Object.keys(this.visits).filter((id) => id !== HOME).length; }

  /** Takes up what was kept. Whatever names a system that is no longer in the sky is left out: a lost page is a pity, not an error. */
  load(saved) {
    const known = (id) => typeof id === 'string' && this.flight.systems.has(id);
    this.legs = (saved?.legs ?? []).filter((l) => known(l.from) && known(l.to) && l.from !== l.to && l.times > 0).map(({ from, to, times, towed }) => ({ from, to, times, towed: !!towed }));
    this.visits = { [HOME]: { times: 1, first: 0 } };
    for (const [id, v] of Object.entries(saved?.visits ?? {}).sort((a, b) => a[1].first - b[1].first)) if (known(id) && v?.times > 0) this.visits[id] = { times: v.times, first: id === HOME ? 0 : Object.keys(this.visits).length - (this.visits[id] ? 1 : 0) };
    this.under = null;
    this.last = this.legs.at(-1) ?? null;
    this.at = this.flight.system.id;
  }
  save() { return structuredClone({ legs: this.legs, visits: this.visits }); }
  dispose() { for (const f of this.off) f(); }
}
