// The one place feel numbers live. tuning.json is the source; the showcase drawer edits this
// object while it runs, and its "Copy" output can be pasted over the file whole.
const response = await fetch(new URL('./tuning.json', import.meta.url));
export const tuning = await response.json();
