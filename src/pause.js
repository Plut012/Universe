// Stopping the game, and going on. It is paused for as long as there is a reason: the menu is open, or
// somebody pressed P or Esc, or nobody has stepped aboard yet. The ship, the sky, the sound, touch and keys all stop with it, and a sign says so.
//
// Keys come through here first. While paused the cabin hears none of them, and one that was held into or
// through a pause does nothing afterwards until it has been let go and pressed again.
export class Pause {
  #why = new Set();
  #down = new Set(); // keys that are down now
  #spent = new Set(); // of those, the ones that no longer count
  #off = [];

  /** @param {HTMLElement} room what the stage is in; @param {HTMLElement} sign shown while paused, and a press on it goes on */
  constructor(stage, room, sign) {
    // `onAsk`: somebody wants to go on. `onGoOn` lets the page shut its menu, `onPause` lets the mouse go.
    Object.assign(this, { stage, room, sign, onAsk: () => this.goOn(), onGoOn: () => {}, onPause: () => {} });
    const on = (target, type, fn, how) => { target.addEventListener(type, fn, how); this.#off.push(() => target.removeEventListener(type, fn, how)); };
    on(window, 'keydown', (e) => this.#keyDown(e), true);
    on(window, 'keyup', (e) => this.#keyUp(e), true);
    on(window, 'blur', () => this.#down.clear());
    on(sign, 'click', () => this.onAsk());
  }

  get on() { return this.#why.size > 0; }
  /** Adds or takes away a reason to be paused. */
  set(why, on) {
    const was = this.on;
    if (on) this.#why.add(why); else this.#why.delete(why);
    if (this.on === was) return;
    const { stage, room, sign } = this;
    if (this.on) {
      for (const k of this.#down) this.#spent.add(k);
      this.tabbedTo = stage.hands.controls.find((c) => c.focused && !c.backdrop) ?? null;
    }
    stage.pause(this.on);
    room.inert = this.on; // neither fingers nor the Tab key reach the cabin
    sign.hidden = !this.on;
    if (this.on) this.onPause();
    if (!this.on && this.tabbedTo) { stage.hands.byKeyboard = true; this.tabbedTo.element.focus({ preventScroll: true }); this.tabbedTo = null; }
  }
  /** Goes on, whatever the reason was. */
  goOn() { this.onGoOn(); for (const why of [...this.#why]) this.set(why, false); }

  #keyDown(e) {
    const key = e.code || e.key, name = e.key.toLowerCase();
    this.#down.add(key);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Esc only ever stops: it is no press as far as a browser is concerned, so the mouse could not be had back by it.
    if (!e.repeat && (name === 'p' || name === 'pause' || (name === 'escape' && !this.on))) {
      if (this.on) this.onAsk(); else this.set('key', true);
      this.#spent.add(key);
      e.preventDefault(); e.stopImmediatePropagation();
    } else if (this.on) { this.#spent.add(key); e.stopImmediatePropagation(); } // the page's own buttons and sliders still work
    else if (e.repeat && this.#spent.has(key)) { e.preventDefault(); e.stopImmediatePropagation(); }
    else this.#spent.delete(key);
  }
  #keyUp(e) {
    const key = e.code || e.key;
    this.#down.delete(key); this.#spent.delete(key);
    if (this.on) e.stopImmediatePropagation();
  }

  dispose() { for (const f of this.#off) f(); }
}
