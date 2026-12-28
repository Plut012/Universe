// The one game kept in this browser. Losing it is a pity, never an error: a browser that will not
// store things, or stored something odd, just means a new start next time.
const KEY = 'space-console.game';

export function recall() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data?.version === 1 && data.ship && data.flight && Array.isArray(data.log) ? data : null;
  } catch { return null; }
}
export function remember(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; } }
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing kept, nothing to forget */ } }
