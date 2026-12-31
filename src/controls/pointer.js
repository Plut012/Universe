// The ship's own pointer: the brass hand off an old clock, with an eye in it that lights over anything that can be worked.
//
// While the game holds the mouse there is no system cursor, and only movements arrive. So the place is kept here, in page
// pixels, and src/controls/hands.js works the cabin with it as it would with a real one. When the browser would not let the
// game hold the mouse, the same drawing stands in for the system's arrow (CURSORS).
const LIT = '#ffb545', INK = '#17100f';
/** Drawn with its tip at 2, 2, a twentieth of the way in; page.css puts it back by as much. `eye`: what is seen through the hole in it. */
const hand = (eye, glow = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">${glow}<g transform="translate(2 2) rotate(-36)" stroke-linejoin="round">
<path d="M0 0 L3.6 17.4 A5.4 5.4 0 0 1 1.7 27.4 L1.2 33 L-1.2 33 L-1.7 27.4 A5.4 5.4 0 0 1 -3.6 17.4 Z" fill="#c69a45" stroke="${INK}" stroke-width="2.6"/>
<path d="M0 0 L-3.6 17.4 A5.4 5.4 0 0 0 -1.7 27.4 L-1.2 33 L0 33 Z" fill="#f1d592"/><path d="M0 0 L3.6 17.4 A5.4 5.4 0 0 1 1.7 27.4 L1.2 33 L0 33 Z" fill="#b07f34"/>
<circle class="eye" cy="22" r="2.9" fill="${eye}" stroke="${INK}" stroke-width="1"/></g></svg>`;
const css = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, auto`;
/** For a mouse the browser points with: at rest, and over something. */
export const CURSORS = { rest: css(hand('#3a2a1c')), over: css(hand(LIT)) };

export class Pointer {
  /** @param {HTMLElement} holder what it is drawn in; @param {HTMLElement} [glass] what it moves over, and never leaves */
  constructor(holder, glass = holder) {
    this.holder = holder; this.glass = glass;
    this.x = this.y = 0;
    this.element = Object.assign(document.createElement('div'), { className: 'pointer', hidden: true, innerHTML: hand('#3a2a1c') });
    this.element.setAttribute('aria-hidden', 'true');
    holder.append(this.element);
  }
  get shown() { return !this.element.hidden; }
  /** Comes up at a place on the page, or where a hand coming off the stick would: in the middle, just over the dash. */
  show(at = null) {
    const b = this.glass.getBoundingClientRect();
    this.element.hidden = false;
    this.to(at?.x ?? b.left + b.width / 2, at?.y ?? b.top + b.height * 0.62);
  }
  hide() { this.element.hidden = true; this.is(false, false); }
  to(x, y) {
    const b = this.glass.getBoundingClientRect(), from = this.holder.getBoundingClientRect();
    this.x = Math.min(b.right - 1, Math.max(b.left, x));
    this.y = Math.min(b.bottom - 1, Math.max(b.top, y));
    this.element.style.transform = `translate(${this.x - from.left}px, ${this.y - from.top}px)`;
  }
  by(dx, dy) { this.to(this.x + dx, this.y + dy); }
  /** Over something that can be worked, and pressing it. */
  is(over, down) { this.element.classList.toggle('over', over); this.element.classList.toggle('down', down); }
}
