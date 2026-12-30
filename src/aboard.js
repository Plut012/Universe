// Stepping aboard, and letting go. One click gives the game the mouse, the whole screen and its sound; Esc gives
// the mouse back, and she waits. A browser may refuse the mouse or the screen, and then the game simply goes on
// without: a mouse that is not held steers by dragging on the glass.
//
// The mouse is asked for first, because asking for the screen uses up the click. Just after Esc a browser refuses
// the mouse for a moment, whatever is clicked, so then it is asked again until it gives in or the click is too old.
const RETRY = 200, GRACE = 3000; // milliseconds
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export class Aboard {
  #coming = false;
  #lost = -Infinity; // when the browser took the mouse back
  #off = [];

  /** @param stage src/stage.js; @param pause src/pause.js; @param {HTMLElement} page what fills the screen */
  constructor(stage, pause, page) {
    Object.assign(this, { stage, pause, page });
    const doc = page.ownerDocument, on = (type, fn) => { doc.addEventListener(type, fn); this.#off.push(() => doc.removeEventListener(type, fn)); };
    this.doc = doc;
    on('pointerlockchange', () => {
      const held = doc.pointerLockElement === stage.canvas;
      if (held === stage.held) return;
      stage.held = held;
      doc.body.classList.toggle('held', held);
      if (!held && !pause.on) { this.#lost = performance.now(); pause.set('let go', true); }
    });
    on('fullscreenchange', () => { if (!doc.fullscreenElement && !pause.on && !this.#coming) pause.set('let go', true); });
    // A pause gives the mouse back, or there would be nothing to press the menu with.
    pause.onPause = () => { if (stage.held) doc.exitPointerLock(); };
    pause.onAsk = () => this.come();
  }

  /** Call from inside a click or a key press. Goes on once the mouse is held, or is not to be had. */
  async come() {
    if (this.#coming) return;
    this.#coming = true;
    try {
      if (matchMedia('(any-pointer: fine)').matches) await this.#take();
      if (!this.doc.fullscreenElement) await Promise.race([this.page.requestFullscreen?.({ navigationUI: 'hide' }), wait(600)]);
    } catch { /* refused: a window will do */ } finally { this.#coming = false; }
    this.pause.goOn();
  }

  async #take() {
    const { stage, doc } = this, until = this.#lost + GRACE;
    while (doc.pointerLockElement !== stage.canvas) {
      const said = new Promise((done) => { for (const type of ['pointerlockchange', 'pointerlockerror']) doc.addEventListener(type, done, { once: true }); });
      try { stage.canvas.requestPointerLock()?.catch?.(() => {}); } catch { return; }
      await Promise.race([said, wait(500)]);
      if (performance.now() > until || doc.pointerLockElement === stage.canvas) return;
      await wait(RETRY);
    }
  }

  dispose() { for (const f of this.#off) f(); }
}
