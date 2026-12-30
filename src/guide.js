// What to do next, worked out from the ship and the flight and nothing else. It is typed on the card
// clipped to the canopy, and the part it speaks of glows. No drawing here, so it can be checked on its own.
//
// It never holds anything back and never blocks anything: a pilot who knows the way can ignore it.

import { tuning } from './tuning.js';
import { bands } from './world/near-star.js';

const BREAKING = 'SHE IS BREAKING';
/** The cards that say something is wrong. While one of these is up, nothing in the cabin may say that all is well. */
const WARNS = new Set(['tow', 'lost', 'flare', 'leave', 'hot', 'ease', 'out', 'cool']);
/** Close to a star she cannot cool: height above its face, in radii. */
const DARK = 5;

export class Guide {
  constructor({ ship, flight, touch = false, state = null }) {
    Object.assign(this, { ship, flight, touch });
    // Whether she has been down in this star's gas since arriving, and how many trips have come home.
    // `leaving`: why she was told to go ('heat', 'hull' or 'full'), until she has. `hurting`, `cooling`: told so, until it is over. `onward`: told she may go. `lost`: seconds left of telling what became of her.
    this.state = { skimmed: false, trips: 0, lost: 0, struck: false, leaving: null, hurting: false, cooling: false, onward: false, ...state };
    if (this.state.leaving === true) this.state.leaving = 'heat'; // a game saved when that was the only reason
    this.off = [
      flight.on('departed', () => { this.state.skimmed = false; }),
      flight.on('home', ({ towed, destroyed }) => { if (destroyed) Object.assign(this.state, { lost: 12, skimmed: false }); else if (!towed) this.state.trips++; this.state.towed = towed; }),
      flight.on('flareWarning', () => { this.state.struck = false; }),
      flight.on('flare', () => { this.state.struck = true; }),
    ];
  }

  save() { return { ...this.state }; }
  dispose() { for (const f of this.off) f(); }

  /** Lets time pass, and returns the next step: { id, title, text, light, urgent, warns }. `light` names the part to look at; `warns`: something is wrong. */
  step(dt) {
    const s = this.state, { ship, flight } = this, { skim, phase } = flight, r = ship.readings, t = tuning.ship;
    if (phase === 'cruise') s.lost = flight.target ? 0 : Math.max(0, s.lost - dt);
    if (skim.depth <= 0) s.leaving = null;
    // Said before the hull is hurt, and sooner the weaker it is, because turning away strains it as well.
    // Taken back only once she bears it easily, or it would come and go with every gust.
    const room = 0.06 + 0.24 * Math.min(1, Math.max(0, (0.6 - r.hull) / 0.3));
    s.hurting = phase === 'cruise' && r.stress > t.hurtAt - room - (s.hurting ? 0.12 : 0);
    if (phase === 'cruise' && skim.depth > 0 && r.fuelFlow > 0.05) s.skimmed = true;
    const [id, title, text, light = null, urgent = false] = this.#next();
    // It does not change its mind on the way out.
    if (id === 'full') s.leaving = 'full'; else if (id === 'hot' || id === 'leave') s.leaving = title === BREAKING ? 'hull' : 'heat';
    if (phase !== 'cruise' || skim.depth > 0) s.cooling = s.onward = false; else if (id === 'home') s.onward = true;
    if (id === 'cool' || (id === 'out' && title !== 'CLIMB FIRST')) s.cooling = true; else if (id === 'home' || id === 'approach') s.cooling = false; // half cooled is still too hot to go back down
    return { id, title, text, light, urgent, warns: WARNS.has(id) };
  }

  /** On a touch screen there are no keys to speak of. */
  #how(hand, key) { return this.touch ? hand : key; }

  #next() {
    const { ship, flight, state } = this, r = ship.readings, w = ship.warnings, { skim, target } = flight, home = flight.system.id === 'sun';
    if (flight.phase === 'towed') return ['tow', 'OUT OF FUEL', 'A tow has hold of us. It is slow, but it is home.'];
    if (flight.phase === 'jumping') {
      const { from, to } = flight.trip, ly = to.id === 'sun' ? from.ly : Math.hypot(...to.position.map((v, i) => v - from.position[i]));
      return ['jump', 'HOLD ON', `${ly.toFixed(1)} light-years to ${to.id === 'sun' ? 'home' : to.name}.`];
    }
    if (flight.phase === 'destroyed') return ['lost', 'LOST', 'The star has her.'];
    if (state.lost > 0) return ['lost', 'HOME, AND WHOLE', 'That star had her. She is mended and full. The trip is gone from the log.'];

    // Where she is about to be counts for more than where she is: nothing stops her in a moment.
    const { top, kill } = bands(flight.system.facts), soon = skim.depth + Math.max(0, skim.closing) / (top - kill);
    const low = skim.depth > 0, gathering = flight.flare > (state.struck ? 0.3 : 0) && skim.height < 2.2;
    // Hard turns strain her too, and a weak hull has nothing left for that.
    const weak = r.hull < 0.6, open = this.#how('throttle wide open', 'W to open the throttle'), away = `${weak ? 'Nose to the dark, but gently: a hard turn could break her' : 'Nose to the dark'}, ${open}.`;
    if (gathering) return ['flare', state.struck ? 'FLARE!' : 'FLARE COMING', away, 'throttle', true];
    if (low && (w.heat === 'bad' || r.core > 0.66 || (soon > 1.1 && skim.depth > 0.65))) return ['leave', 'GET OUT NOW', away, 'throttle', true];
    // Enough fuel is enough to get home; at home, enough to go anywhere at all.
    const enough = home ? flight.reach().length > 0 : r.rangeHomeLy >= flight.system.ly * (state.onward ? 1.03 : 1.12); // climbing out burns a little
    // A hull mends only at home. So with the fuel to get there, a weak one means go; without it, going up and coming down again would only cost more.
    if (low && enough && ((state.hurting && r.hull < 0.6) || state.leaving === 'hull')) return ['leave', BREAKING, away, 'throttle', true];
    if (low && state.hurting && !state.leaving) return ['ease', 'HULL IS HURTING', `Too deep. Nose up${weak ? ', gently,' : ''} and engine on until the creaking stops.`, null, true];

    // Lining up a jump, or thinking about one, is no time to be falling into a star.
    const falling = skim.height < DARK && skim.closing > 0.05, climb = ['out', 'CLIMB FIRST', `She is still falling at the star. ${away}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
    if (target) {
      const { alignedDegrees } = tuning.flight, name = target.id === 'sun' ? 'home' : target.name;
      if (r.charge >= 1 && flight.offTarget <= alignedDegrees) return ['pull', 'PULL THE LEVER', this.#how('The red one, all the way up.', 'Space.'), 'lever'];
      if (falling) return climb;
      if (flight.offTarget > alignedDegrees) return ['turn', `TURN TO ${name.toUpperCase()}`, `Bring its diamond into the ring. ${this.#how('Drag on the glass: down lifts the nose.', 'Pull the mouse back and the nose comes up.')}`];
      if (!ship.controls.charge) return ['charge', 'CHARGE THE DRIVE', this.#how('The switch beside the red lever.', 'C.'), 'charge'];
      return ['hold', 'HOLD HER THERE', 'The drive is charging. It takes all the power she has.'];
    }
    if (low) {
      if (r.fuel > 0.95 || state.leaving === 'full') return ['full', 'TANK IS FULL', away, 'throttle'];
      if (state.leaving || (w.heat === 'watch' && enough)) return ['hot', 'TIME TO GO', `Heat keeps soaking in after you leave. ${away}`, 'throttle'];
      return ['skim', 'TAKING FUEL', weak ? 'Farther off the edge: her hull is weak.' : 'Nearer the edge is lower, and lower is faster. Too low kills. If she groans, nose away.'];
    }
    if (home && enough) return ['pick', state.trips ? 'WHERE NEXT?' : 'PICK A STAR', `If it is lit, you can go. ${this.#how('Press one on the chart.', 'T goes through them.')}`, 'chart'];
    // Heat first: going down hot only means being told to get out again. And heat still in the frame has yet to reach the core.
    const dry = !enough || (!state.skimmed && r.fuel < 0.9), bar = dry ? (state.cooling ? 0.36 : 0.5) : state.onward ? 0.65 : 0.5; // once it has said she may go home, it stands by that
    if (ship.coreAhead > bar) {
      if (skim.height < DARK) return ['out', 'FARTHER OUT', `She is hot, and this near the star she stays hot. ${away}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
      const running = ship.controls.throttle > 0.05;
      return ['cool', 'LET HER COOL', `Heat is still soaking in. ${running ? `Shut the throttle${this.#how('', ', 0')}, and coast` : 'Coast'} out here in the dark a while.`, running ? 'throttle' : null];
    }
    if (dry) return ['approach', 'GO IN FOR FUEL', `Keep a ring’s width of dark between the ring and the star. ${this.#how('Throttle', 'W for throttle,')} about half.`, ship.controls.throttle < 0.3 && skim.closing < 0.3 ? 'throttle' : null];
    if (falling) return climb;
    return ['home', 'HOME, OR ONWARD', `${this.#how('Press HOME, above the chart.', 'H for home.')} Or pick another lit star.`, 'home'];
  }
}
