// What she has recorded, of what, and how well. It is the only place that knows.
//
// A pass of a world is `aboard` until she is in port, and then it is `ashore`, where nothing can touch it.
// Destroyed, she takes with her whatever was aboard. A tow brings it in.
//
// Both are lists by world: { saturn: { best, passes } }. `best` is the best share of a film brought back, 0 to 1,
// and `passes` how many there were, good and bad.

/** Adds `more` to `list`. */
function enter(list, more) {
  for (const [of, { best, passes }] of Object.entries(more)) {
    const had = list[of] ?? { best: 0, passes: 0 };
    list[of] = { best: Math.max(had.best, best), passes: had.passes + passes };
  }
}
/** A list as it was saved. Whatever makes no sense is left out: a lost page is a pity, not an error. */
const read = (list) => Object.fromEntries(Object.entries(list ?? {}).filter(([, e]) => e?.best >= 0 && e.best <= 1 && e.passes > 0).map(([of, { best, passes }]) => [of, { best, passes }]));

export class Ledger {
  constructor({ flight, saved = null }) {
    this.aboard = read(saved?.aboard);
    this.ashore = read(saved?.ashore);
    this.off = [
      flight.on('passed', ({ id, share }) => enter(this.aboard, { [id]: { best: share, passes: 1 } })),
      flight.on('port', () => { enter(this.ashore, this.aboard); this.aboard = {}; }),
      flight.ship.on('destroyed', () => { this.aboard = {}; }),
    ];
  }
  save() { return structuredClone({ aboard: this.aboard, ashore: this.ashore }); }
  dispose() { for (const f of this.off) f(); }
}
