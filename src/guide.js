// What to do next, worked out from the ship and the flight and nothing else. It is typed on the card
// clipped to the canopy, and the part it speaks of glows. No drawing here, so it can be checked on its own.
//
// It never holds anything back and never blocks anything: a pilot who knows the way can ignore it.

import { tuning } from './tuning.js';

const KEYS = { pick: 'key T', throttle: 'keys W and S', charge: 'key C', lever: 'the space bar', home: 'key H', steer: 'the arrow keys' };

export class Guide {
  constructor({ ship, flight, touch = false, state = null }) {
    Object.assign(this, { ship, flight, touch });
    // Whether she has been down in this star's gas since arriving, and how many trips have come home.
    this.state = { skimmed: false, trips: 0, tripped: 0, struck: false, leaving: false, ...state };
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

  /** Lets time pass, and returns the next step: { id, title, text, light, urgent }. `light` names the part to look at. */
  step(dt) {
    const s = this.state, { skim, phase } = this.flight;
    s.tripped = Math.max(0, s.tripped - dt);
    if (skim.close < 0.4) s.leaving = false;
    if (phase === 'cruise' && skim.close > 0.6 && this.ship.readings.fuelFlow > 0.05) s.skimmed = true;
    const [id, title, text, light = null, urgent = false] = this.#next();
    if (id === 'hot') s.leaving = true; // it does not change its mind on the way out
    return { id, title, text, light, urgent };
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
    const away = 'Ring up into the dark, throttle wide open.';
    if (gathering) return ['flare', state.struck ? 'FLARE!' : 'FLARE COMING', away, 'throttle', true];
    if (low && (w.heat === 'bad' || r.core > 0.66)) return ['leave', 'GET OUT NOW', away, 'throttle', true];
    if (low && r.hull < 0.45 && r.stress > 0.45) return ['leave', 'SHE IS BREAKING', away, 'throttle', true];

    if (target) {
      const { alignedDegrees } = tuning.flight, name = target.id === 'sun' ? 'home' : target.name;
      if (r.charge >= 1 && flight.offTarget <= alignedDegrees) return ['pull', 'PULL THE LEVER', this.#how('The red one, all the way up', 'lever'), 'lever'];
      if (flight.offTarget > alignedDegrees) return ['turn', `TURN TO ${name.toUpperCase()}`, `Bring its diamond into the ring. ${this.#how('Drag on the glass', 'steer')}`];
      if (!ship.controls.charge) return ['charge', 'CHARGE THE DRIVE', this.#how('The switch beside the red lever', 'charge'), 'charge'];
      return ['hold', 'HOLD HER THERE', 'The drive is charging. It takes all the power she has.'];
    }
    // Enough fuel is enough to get home; at home, enough to go anywhere at all.
    const enough = home ? flight.reach().length > 0 : r.rangeHomeLy >= flight.system.ly * 1.12;
    if (low) {
      if (r.fuel > 0.95) return ['full', 'TANK IS FULL', away, 'throttle'];
      if (state.leaving || (w.heat === 'watch' && enough)) return ['hot', 'TIME TO GO', `Heat keeps soaking in after you leave. ${away}`, 'throttle'];
      if (r.fuelFlow < 0.05 && skim.above > 14) return ['edge', 'DOWN TO THE EDGE', 'Put the ring on the edge of the star, and leave it there.'];
      if (r.fuelFlow < 0.05) return ['edge', 'LOWER', 'Ring just under the edge of the star, until fuel comes in.'];
      return ['skim', 'TAKING FUEL', 'Edge in the ring: she holds. A little under it: more fuel, more heat.'];
    }
    if (home && enough) return ['pick', state.trips ? 'WHERE NEXT?' : 'PICK A STAR', `If it is lit, you can go. ${this.#how('Press one on the chart', 'pick')}`, 'chart'];
    if (!enough || (!state.skimmed && r.fuel < 0.9)) return ['approach', 'GO IN FOR FUEL', `Ring on the star, throttle up. ${this.#how('Push the T-handle', 'throttle')}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
    if (r.core > 0.45 && w.heat !== 'ok') return ['cool', 'LET HER COOL', 'Heat is still soaking in. Drift out here in the dark a while.'];
    return ['home', 'HOME, OR ONWARD', this.#how('Press HOME, above the chart', 'home') + ' Or pick another lit star.', 'home'];
  }
}
