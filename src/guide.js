// What to do next, worked out from the ship and the flight and nothing else. The tablet shows it: unasked,
// small and faint, only while it is news to whoever is flying; and always when the tablet is raised.
// No drawing here, so it can be checked on its own.
//
// It never holds anything back and never blocks anything: a pilot who knows the way can ignore it.
// Once a thing has been done it is not offered again, unless she seems stuck. Being destroyed is being stuck.

import { tuning } from './tuning.js';
import { PORT } from './world/flight.js';
import { bands, dot, turned } from './world/near-star.js';

const BREAKING = 'SHE IS BREAKING';
/** The hints that say something is wrong. */
const WARNS = new Set(['tow', 'lost', 'flare', 'leave', 'hot', 'ease', 'out', 'cool', 'back']);
/** Offered every time: what became of her, and how to get back to a star she is drifting away from. */
const ALWAYS = new Set(['tow', 'lost', 'back']);
/** Seconds on one step before she is taken to be stuck on it. A step not listed is never that. */
const STUCK = { pick: 25, turn: 25, charge: 10, pull: 8, approach: 12, home: 30 };
/** What shows that a step was done: the steps that come after it when it goes right. Anything else, and it is still to learn. */
const AFTER = {
  pick: ['turn', 'charge', 'hold', 'pull', 'ahead', 'cross'], turn: ['charge', 'hold', 'pull'], charge: ['hold', 'pull'], hold: ['pull', 'jump'], pull: ['jump'], home: ['turn', 'charge', 'hold', 'pull', 'jump'],
  jump: ['approach', 'skim', 'pick', 'home', 'cool', 'out'], approach: ['skim'], skim: ['full', 'hot', 'out', 'cool', 'home', 'pick'], ease: ['skim', 'full', 'hot', 'out', 'cool', 'home'],
  leave: ['out', 'cool', 'home', 'approach', 'pick'], flare: ['out', 'cool', 'home', 'approach', 'skim', 'pick'], full: ['out', 'cool', 'home', 'pick'], hot: ['out', 'cool', 'home', 'pick'],
  ahead: ['cross'], cross: ['slip', 'berth'], slip: ['away'], away: ['cross'], earth: ['ahead', 'cross'], berth: ['port', 'pick', 'ahead'], port: ['pick', 'ahead', 'turn'],
  out: ['cool', 'home', 'approach', 'pick'], cool: ['approach', 'home', 'pick'],
};
/** What a lost ship has plainly not learnt. */
const DIVING = ['approach', 'skim', 'ease', 'leave', 'hot', 'full', 'out', 'cool', 'flare'];
/** Close to a star she cannot cool: height above its face, in radii. */
const DARK = 5;
/** Farther out than this and going no nearer, she is adrift. */
const ADRIFT = 10;
/** Seconds that Tab is explained for, in all, to somebody who has not used it: long enough to read twice. */
const TAB = 8;
/** At home and farther from the Sun than this, it is Earth that will fill her tank. */
const SUNWARD = 40;

export class Guide {
  constructor({ ship, flight, touch = false, state = null }) {
    Object.assign(this, { ship, flight, touch });
    // Whether she has been down in this star's gas since arriving, and how many trips have come home.
    // `leaving`: why she was told to go ('heat', 'hull' or 'full'), until she has. `hurting`, `cooling`: told so, until it is over. `onward`: told she may go. `lost`: seconds left of telling what became of her.
    // `done`: the steps already done once, which are no longer offered.
    this.state = { skimmed: false, trips: 0, lost: 0, struck: false, tab: 0, leaving: null, hurting: false, cooling: false, onward: false, ...state, done: { ...state?.done } };
    if (this.state.leaving === true) this.state.leaving = 'heat'; // a game saved when that was the only reason
    /** Whether the tablet is raised: asked, it says more. */
    this.raised = false;
    /** What the mouse is doing, where the game holds one: 'flying' her, 'free' (Tab), or null. `state.tab` counts the seconds Tab has been explained for. */
    this.hand = null;
    this.on = { id: null, t: 0 }; // the step it is on, and for how long without getting anywhere
    this.adrift = 0;
    this.off = [
      flight.on('departed', () => { this.state.skimmed = false; }),
      flight.on('home', ({ towed, destroyed }) => {
        if (destroyed) { Object.assign(this.state, { lost: 12, skimmed: false }); for (const id of DIVING) delete this.state.done[id]; } else if (!towed) this.state.trips++;
        if (towed) delete this.state.done.approach;
        this.state.towed = towed;
      }),
      flight.on('passed', () => { this.took = true; }), flight.on('crossing', () => { this.took = false; }),
      flight.on('flareWarning', () => { this.state.struck = false; }),
      flight.on('flare', () => { this.state.struck = true; }),
    ];
  }

  save() { return { ...this.state, done: { ...this.state.done } }; }
  dispose() { for (const f of this.off) f(); }

  /**
   * Lets time pass, and returns the next step: { id, title, text, light, urgent, warns, offer }. `light` names the part to look at;
   * `warns`: something is wrong; `offer`: worth showing unasked, because it is new to her or she is stuck.
   */
  step(dt) {
    const s = this.state, { ship, flight } = this, { skim, phase } = flight, r = ship.readings, t = tuning.ship;
    if (phase === 'cruise') s.lost = flight.target ? 0 : Math.max(0, s.lost - dt);
    if (skim.depth <= 0) s.leaving = null;
    // Said before the hull is hurt, and sooner the weaker it is, because turning away strains it as well.
    // Taken back only once she bears it easily, or it would come and go with every gust.
    const room = 0.06 + 0.24 * Math.min(1, Math.max(0, (0.6 - r.hull) / 0.3));
    s.hurting = phase === 'cruise' && r.stress > t.hurtAt - room - (s.hurting ? 0.12 : 0);
    if (phase === 'cruise' && skim.depth > 0 && r.fuelFlow > 0.05) s.skimmed = true;
    this.adrift = phase === 'cruise' && skim.height > ADRIFT && skim.closing < 0.02 ? this.adrift + dt : 0;
    if (this.hand === 'free') s.tab = TAB; // found
    this.tells = false;
    const [id, title, text, light = null, urgent = false] = this.#next(), on = this.on;
    if (this.tells) s.tab += dt;
    if (id !== on.id) {
      if (AFTER[on.id]?.includes(id)) s.done[on.id] = true;
      Object.assign(on, { id, t: 0 });
    } else if (id !== 'approach' || skim.closing < 0.02) on.t += dt; // falling towards a star is getting somewhere
    const offer = ALWAYS.has(id) || this.tells || !s.done[id] || on.t > (STUCK[id] ?? Infinity);
    // It does not change its mind on the way out.
    if (id === 'full') s.leaving = 'full'; else if (id === 'hot' || id === 'leave') s.leaving = title === BREAKING ? 'hull' : 'heat';
    if (phase !== 'cruise' || skim.depth > 0) s.cooling = s.onward = false; else if (id === 'home') s.onward = true;
    if (id === 'cool' || (id === 'out' && title !== 'CLIMB FIRST')) s.cooling = true; else if (id === 'home' || id === 'approach') s.cooling = false; // half cooled is still too hot to go back down
    return { id, title, text, light, urgent, warns: WARNS.has(id), offer };
  }

  /** On a touch screen there are no keys to speak of. */
  #how(hand, key) { return this.touch ? hand : key; }

  /** A switch is wanted, and a key would do. Once, to a hand that is flying her, this is the moment to say how else. */
  #orBy(key, where) {
    if (this.hand !== 'flying' || this.state.tab >= TAB) return key;
    this.tells = true;
    return `${key} Or by hand, ${where}: Tab frees the mouse, and Tab again flies.`;
  }

  #next() {
    const { ship, flight, state } = this, r = ship.readings, w = ship.warnings, { skim, target, pass, beside } = flight, home = flight.system.id === 'sun';
    if (flight.phase === 'towed') return ['tow', 'OUT OF FUEL', 'A tow has her. Slow, but it is home.'];
    if (flight.phase === 'jumping') {
      const { from, to } = flight.trip, ly = to.id === 'sun' ? from.ly : Math.hypot(...to.position.map((v, i) => v - from.position[i]));
      return ['jump', 'HOLD ON', `${ly.toFixed(1)} light-years to ${to.id === 'sun' ? 'home' : to.name}.`];
    }
    if (flight.phase === 'destroyed') return ['lost', 'LOST', beside || flight.crossing ? 'There is nothing left of her.' : 'The star has her.'];
    if (state.lost > 0) return ['lost', 'HOME, AND WHOLE', 'A new hull at Earth. What was not ashore is gone.'];

    const f = (hand) => this.#how(hand, 'F');
    if (flight.crossing) {
      if (target) return ['cross', 'CROSSING', `${f('The switch by the throttle')} lets go of the drive.`];
      const { name } = flight.heeded ?? { name: 'nowhere' };
      return ['cross', `CROSSING TO ${name.toUpperCase()}`, `Ease the throttle to keep its hoop open. As it shuts, ${this.#how('the switch by the throttle', 'F')} to stop.`];
    }
    if (beside && !target) {
      const { name } = beside, near = pass?.height ?? Infinity;
      if (pass?.depth > 0.6 || (pass?.depth > 0 && r.stress > tuning.ship.hurtAt)) return ['leave', 'TOO LOW', 'Nose up, engine on.', 'throttle', true];
      const ground = flight.under; // where there is no air to warn her, the ground comes all at once
      if (ground?.kill === 0 && ground.closing * 2.5 > ground.height) return ['leave', 'TOO LOW', 'Nose up, engine on.', 'throttle', true];
      if (beside.id === PORT) {
        if (flight.port && (r.fuel < 0.98 || r.hull < 0.98)) return ['port', 'IN PORT', 'She fills and mends. What you recorded is safe ashore.'];
        if (!flight.port && flight.away) return ['berth', 'INTO PORT', near < tuning.port.reach ? 'Shut the throttle and brake. Slow, she settles by herself.' : 'Go in towards Earth, throttle half. Shut it when you are close.', near < tuning.port.reach ? 'throttle' : null];
      } else if (this.took && near > 3) return ['away', 'RECORDED', `Safe once it is ashore. Turn to Earth, then ${f('the switch by the throttle')}. Or go round again.`];
      else return ['slip', `PASS CLOSE TO ${name.toUpperCase()}`, near < 2.5 ? `Low and steady records best.${beside.facts.rings.some((x) => x.thick > 0.01) ? ' Keep out of the rings.' : ''}` : 'Aim past its edge, not at it. Throttle about half.'];
    }
    const among = home && !beside && skim.height > SUNWARD; // out among the planets

    // Where she is about to be counts for more than where she is: nothing stops her in a moment.
    const { top, kill } = bands(flight.system.facts), soon = skim.depth + (0.3 * Math.max(0, skim.closing)) / (top - kill), doomed = !beside && flight.doom(1.1) < 9 && (skim.depth > 0.25 || flight.under.into);
    const low = skim.depth > 0, gathering = flight.flare > (state.struck ? 0.3 : 0) && skim.height < 1.6;
    // Hard turns strain her too, and a weak hull has nothing left for that.
    const weak = r.hull < 0.6, away = `Nose to the dark${weak ? ', gently' : ''}, ${this.#how('throttle wide open', 'W for full throttle')}.`;
    if (gathering) return ['flare', state.struck ? 'FLARE!' : 'FLARE COMING', away, 'throttle', true];
    if (doomed || (low && (w.heat === 'bad' || r.core > 0.66 || skim.depth > 0.98))) return ['leave', 'GET OUT NOW', away, 'throttle', true];
    // Enough fuel is enough to get home; at home, enough to go anywhere at all.
    const enough = home ? flight.reach().length > 0 : r.rangeHomeLy >= flight.system.ly * (state.onward ? 1.03 : 1.12); // climbing out burns a little
    // A hull mends only at home. So with the fuel to get there, a weak one means go; without it, going up and coming down again would only cost more.
    if (low && enough && ((state.hurting && r.hull < 0.6) || state.leaving === 'hull')) return ['leave', BREAKING, away, 'throttle', true];
    if (low && state.hurting && !state.leaving) return ['ease', 'TOO DEEP', `Nose up${weak ? ', gently,' : ''} and engine on, until the creaking stops.`, null, true];

    // Lining up a jump, or thinking about one, is no time to be falling into a star.
    const falling = skim.height < DARK && skim.closing > 0.05, climb = ['out', 'CLIMB FIRST', `She is falling at the star. ${away}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
    if (target) {
      const { alignedDegrees } = tuning.flight, name = target.id === 'sun' ? 'home' : target.name;
      if (r.charge >= 1 && flight.offTarget <= alignedDegrees) return ['pull', 'PULL THE LEVER', this.#how('The red one, all the way up.', 'Space.'), 'lever'];
      if (falling) return climb;
      if (flight.offTarget > alignedDegrees) return ['turn', `TURN TO ${name.toUpperCase()}`, 'Bring its diamond into the ring.'];
      if (!ship.controls.charge) return ['charge', 'CHARGE THE DRIVE', this.#how('The switch by the red lever.', this.#orBy('C.', 'the switch by the red lever')), 'charge'];
      return ['hold', 'HOLD HER THERE', 'The drive is charging.'];
    }
    if (low) {
      if (r.fuel > 0.95 || state.leaving === 'full') return ['full', 'TANK IS FULL', away, 'throttle'];
      if (state.leaving || (w.heat === 'watch' && enough)) return ['hot', 'TIME TO GO', `Heat keeps soaking in. ${away}`, 'throttle'];
      return ['skim', 'TAKING FUEL', weak ? 'Keep the winged dot higher: her hull is weak.' : soon < 1 ? 'Winged dot just above the gold line. Lower is faster; red kills.' : 'Winged dot up: she is sinking past the gold. Red kills.'];
    }
    const chart = this.raised ? `Lit stars are in reach. ${this.#how('Press one.', 'Move the mouse to one and click.')}` : this.#how('Press here for the chart.', 'T raises the chart.');
    const ahead = home && flight.heeded !== beside ? flight.heeded : null;
    if (ahead && dot(turned([0, 0, -1], flight.heading), flight.toWorld(ahead).direction) > 0.997 && skim.height > tuning.cross.clear) return ['ahead', `${ahead.name.toUpperCase()} IS AHEAD`, this.#how('The switch by the throttle crosses to it.', this.#orBy('F crosses to it.', 'the switch by the throttle'))];
    if (among && (!enough || r.hull < 0.6)) return ['earth', 'EARTH IS THE PORT', `Bring its name into the ring, then ${f('the switch by the throttle')}.`];
    if (home && enough) return ['pick', state.trips ? 'WHERE NEXT?' : 'PICK A STAR', state.trips && !this.raised ? this.#how('Press here for the chart, or turn to a planet.', 'T for the chart, or turn to a planet.') : chart, 'tablet'];
    // Heat first: going down hot only means being told to get out again. And heat still in the frame has yet to reach the core.
    const dry = !enough || (!state.skimmed && r.fuel < 0.9), bar = dry ? (state.cooling ? 0.36 : 0.5) : state.onward ? 0.65 : 0.5; // once it has said she may go home, it stands by that
    if (ship.coreAhead > bar) {
      if (skim.height < DARK) return ['out', 'FARTHER OUT', `This near the star she stays hot. ${away}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
      const running = ship.controls.throttle > 0.05;
      return ['cool', 'LET HER COOL', running ? `Shut the throttle${this.#how('', ', 0')}, and coast a while.` : 'Coast out here in the dark a while.', running ? 'throttle' : null];
    }
    if (dry) {
      const half = `${this.#how('Throttle', 'W for throttle,')} about half.`;
      // Past the star and going away, with too little aboard to jump: nothing out there will turn her round.
      if (this.adrift > 4) return ['back', 'TURN BACK', `The star is behind you. Follow the arrow on the glass. ${half}`, ship.controls.throttle < 0.3 ? 'throttle' : null];
      return ['approach', 'GO IN FOR FUEL', `Keep the small winged dot a ring’s width above the gold line. ${half}`, ship.controls.throttle < 0.3 && skim.closing < 0.3 ? 'throttle' : null];
    }
    if (falling) return climb;
    return ['home', 'HOME, OR ONWARD', this.raised ? `The little house is home. ${this.#how('Press it, or a lit star.', 'Click it, or a lit star.')}` : this.#how('Press here for the chart.', 'H for home, or T for another star.'), 'tablet'];
  }
}
