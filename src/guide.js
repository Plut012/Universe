// What to do next, worked out from the ship and the flight and nothing else. It is typed on the card
// clipped to the canopy, and the part it speaks of glows. No drawing here, so it can be checked on its own.
//
// It never holds anything back and never blocks anything: a pilot who knows the way can ignore it.

import { tuning } from './tuning.js';

const KEYS = { pick: 'key T', throttle: 'the wheel or keys W and S', charge: 'key C', lever: 'the space bar', home: 'key H', steer: 'the arrow keys' };
const BREAKING = 'SHE IS BREAKING';
/** The cards that say something is wrong. While one of these is up, nothing in the cabin may say that all is well. */
const WARNS = new Set(['tow', 'thrown', 'flare', 'leave', 'hot', 'ease', 'out', 'cool']);
/** Close to a star she cannot cool: height above its face, in radii. */
const DARK = 4;

export class Guide {
  constructor({ ship, flight, touch = false, state = null }) {
    Object.assign(this, { ship, flight, touch });
    // Whether she has been down in this star's gas since arriving, and how many trips have come home.
    // `leaving`: why she was told to go ('heat', 'hull' or 'full'), until she has. `hurting`, `cooling`: told so, until it is over. `onward`: told she may go.
    this.state = { skimmed: false, trips: 0, tripped: 0, struck: false, leaving: null, hurting: false, cooling: false, onward: false, ...state };
    if (this.state.leaving === true) this.state.leaving = 'heat'; // a game saved when that was the only reason
    this.off = [
      flight.on('departed', () => { this.state.skimmed = false; }),
      flight.on('home', ({ towed }) => { if (!towed) this.state.trips++; this.state.towed = towed; }),
      ship.on('tripped', () => { this.state.tripped = 14; }),
      flight.on('flareWarning', () => { this.state.struck = false; }),
      flight.on('flare', () => { this.state.struck = true; }),
    ];
  }

  save() { return { ...this.state }; }
  dispose() { for (const f of this.off) f(); }

  /** Lets time pass, and returns the next step: { id, title, text, light, urgent, warns }. `light` names the part to look at; `warns`: something is wrong. */
  step(dt) {
    const s = this.state, { ship, flight } = this, { skim, phase } = flight, r = ship.readings, t = tuning.ship;
    s.tripped = Math.max(0, s.tripped - dt);
    if (skim.close < 0.4) s.leaving = null;
    // Said before the hull is hurt, and sooner the weaker it is, because turning away strains it as well.
    // Taken back only once she bears it easily, or it would come and go with every gust.
    const room = 0.06 + 0.24 * Math.min(1, Math.max(0, (0.6 - r.hull) / 0.3));
    s.hurting = phase === 'cruise' && r.stress > t.hurtAt - room - (s.hurting ? 0.14 : 0);
    if (phase === 'cruise' && skim.close > 0.6 && r.fuelFlow > 0.05) s.skimmed = true;
    const [id, title, text, light = null, urgent = false] = this.#next();
    // It does not change its mind on the way out.
    if (id === 'full') s.leaving = 'full'; else if (id === 'hot' || id === 'leave') s.leaving = title === BREAKING ? 'hull' : 'heat';
    if (phase !== 'cruise' || skim.close > 0.5) s.cooling = s.onward = false; else if (id === 'home') s.onward = true;
    if (id === 'cool' || id === 'out') s.cooling = true; else if (id === 'home' || id === 'approach') s.cooling = false; // half cooled is still too hot to go back down
    return { id, title, text, light, urgent, warns: WARNS.has(id) };
  }

  /** "Drag on the glass, or use the arrow keys." On a touch screen there are no keys to speak of. */
  #how(hand, key) { return this.touch ? `${hand}.` : `${hand}, or use ${KEYS[key]}.`; }

  #next() {
    const { ship, flight, state } = this, r = ship.readings, w = ship.warnings, { skim, target } = flight, home = flight.system.id === 'sun';
    if (flight.phase === 'towed') return ['tow', 'OUT OF FUEL', 'A tow has hold of us. It is slow, but it is home.'];
    if (flight.phase === 'jumping') {
      const { from, to } = flight.trip, ly = to.id === 'sun' ? from.ly : Math.hypot(...to.position.map((v, i) => v - from.position[i]));
      return ['jump', 'HOLD ON', `${ly.toFixed(1)} light-years to ${to.id === 'sun' ? 'home' : to.name}.`];
    }
    if (flight.thrown > 0 || state.tripped > 8) return ['thrown', 'THROWN CLEAR', 'Too much for her. The safeties blew, and most of the fuel went with them.'];

    const low = skim.close > 0.5, gathering = flight.flare > (state.struck ? 0.3 : 0) && skim.height < 2.2;
    // Hard turns strain her too, and a weak hull has nothing left for that.
    const weak = r.hull < 0.6, away = weak ? 'Ring up into the dark, but gently: a hard turn could break her. Throttle wide open.' : 'Ring up into the dark, throttle wide open.';
    if (gathering) return ['flare', state.struck ? 'FLARE!' : 'FLARE COMING', away, 'throttle', true];
    if (low && (w.heat === 'bad' || r.core > 0.66)) return ['leave', 'GET OUT NOW', away, 'throttle', true];
    // Enough fuel is enough to get home; at home, enough to go anywhere at all.
    const enough = home ? flight.reach().length > 0 : r.rangeHomeLy >= flight.system.ly * (state.onward ? 1.03 : 1.12); // climbing out burns a little
    // A hull mends only at home. So with the fuel to get there, a weak one means go; without it, going up and coming down again would only cost more.
    if (low && enough && ((state.hurting && r.hull < 0.45) || state.leaving === 'hull')) return ['leave', BREAKING, away, 'throttle', true];
    if (low && state.hurting && !state.leaving) return ['ease', 'HULL IS HURTING', `Too deep for her. Ring a little over the edge${weak ? ', gently,' : ''} until the creaking stops.`, null, true];

    if (target) {
      const { alignedDegrees } = tuning.flight, name = target.id === 'sun' ? 'home' : target.name;
      if (r.charge >= 1 && flight.offTarget <= alignedDegrees) return ['pull', 'PULL THE LEVER', this.#how('The red one, all the way up', 'lever'), 'lever'];
      if (flight.offTarget > alignedDegrees) return ['turn', `TURN TO ${name.toUpperCase()}`, `Bring its diamond into the ring. ${this.#how('Drag on the glass', 'steer')}`];
      if (!ship.controls.charge) return ['charge', 'CHARGE THE DRIVE', this.#how('The switch beside the red lever', 'charge'), 'charge'];
      return ['hold', 'HOLD HER THERE', 'The drive is charging. It takes all the power she has.'];
    }
    if (low) {
      if (r.fuel > 0.95 || state.leaving === 'full') return ['full', 'TANK IS FULL', away, 'throttle'];
      if (state.leaving || (w.heat === 'watch' && enough)) return ['hot', 'TIME TO GO', `Heat keeps soaking in after you leave. ${away}`, 'throttle'];
      if (r.fuelFlow < 0.05 && skim.above > 14) return ['edge', 'DOWN TO THE EDGE', 'Put the ring on the edge of the star, and leave it there.'];
      if (r.fuelFlow < 0.05) return ['edge', 'LOWER', 'Ring just under the edge of the star, until fuel comes in.'];
      return ['skim', 'TAKING FUEL', weak ? 'Edge in the ring, and no lower: her hull is weak.' : 'Edge in the ring: she holds. A little under it: more fuel, more heat.'];
    }
    if (home && enough) return ['pick', state.trips ? 'WHERE NEXT?' : 'PICK A STAR', `If it is lit, you can go. ${this.#how('Press one on the chart', 'pick')}`, 'chart'];
    // Heat first: going down hot only means being told to get out again. And heat still in the frame has yet to reach the core.
    const dry = !enough || (!state.skimmed && r.fuel < 0.9), bar = dry ? (state.cooling ? 0.36 : 0.5) : state.onward ? 0.65 : 0.5; // once it has said she may go home, it stands by that
    if (ship.coreAhead > bar) {
      if (skim.height < DARK) return ['out', 'FARTHER OUT', 'She is hot, and this near the star she stays hot. Ring on the dark, throttle up.', ship.controls.throttle < 0.3 ? 'throttle' : null];
      const open = ship.controls.throttle > 0.05;
      return ['cool', 'LET HER COOL', `Heat is still soaking in. ${open ? `Shut the throttle${this.touch ? '' : ', key 0'}, and drift` : 'Drift'} out here in the dark a while.`, open ? 'throttle' : null];
    }
    if (dry) return ['approach', 'GO IN FOR FUEL', `Ring on the star, throttle up. ${this.#how('Push the T-handle', 'throttle')}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
    return ['home', 'HOME, OR ONWARD', this.#how('Press HOME, above the chart', 'home') + ' Or pick another lit star.', 'home'];
  }
}
