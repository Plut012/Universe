// The thin front door: loads the shared things once, then seats you in whichever cockpit is asked for.
import { Stage } from '../src/stage.js';
import { loadCatalogue } from '../src/sky/catalogue.js';
import { loadFonts } from '../src/look/print.js';
import { exhibits } from './exhibits.js';
import { fillDrawer } from '../src/drawer.js';

const $ = (id) => document.getElementById(id);

for (const e of exhibits) {
  const a = Object.assign(document.createElement('a'), { href: `#${e.id}`, textContent: e.title });
  $('tabs').append(a);
}

try {
  const [stars] = await Promise.all([loadCatalogue(), loadFonts()]);
  const stage = new Stage($('cabin'), stars);
  let current = null;

  const open = () => {
    const e = exhibits.find((x) => `#${x.id}` === location.hash) ?? exhibits[0];
    current = e;
    document.title = `${e.title} - three cockpits`;
    $('notice').textContent = $('notice').title = e.notice;
    [...$('tabs').children].forEach((a) => (a.hash === `#${e.id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    stage.enter(e.make);
  };
  addEventListener('hashchange', open);
  open();
  $('restart').onclick = () => stage.enter(current.make);

  const strip = (shown) => { $('strip').hidden = !shown; $('show').hidden = shown; if (!shown) drawer(false); };
  $('hide').onclick = () => { strip(false); $('show').focus({ focusVisible: false }); };
  $('show').onclick = () => strip(true);
  addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) strip($('strip').hidden); });

  fillDrawer($('drawer'));
  const drawer = (open) => { $('drawer').hidden = !open; $('tune').setAttribute('aria-expanded', String(open)); };
  $('tune').onclick = () => drawer($('drawer').hidden);

  globalThis.showcase = { stage, exhibits }; // for the console and for tools/look.py
} catch (error) {
  $('trouble').hidden = false;
  $('trouble').textContent = `The showcase could not start: ${error.message}`;
  throw error;
}
