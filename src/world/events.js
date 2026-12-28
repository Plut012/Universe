/** The smallest thing that can be listened to. `on` returns a function that stops listening. */
export class Events {
  #heard = new Map();
  on(event, fn) {
    if (!this.#heard.has(event)) this.#heard.set(event, new Set());
    this.#heard.get(event).add(fn);
    return () => this.#heard.get(event).delete(fn);
  }
  emit(event, detail = {}) {
    for (const fn of [...(this.#heard.get(event) ?? [])]) fn(detail);
  }
}
