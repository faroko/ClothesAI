// Vstupný bod appky: načíta dáta, prepína obrazovky podľa adresy (#/dnes, #/satnik…)
import { store } from './store.js';
import { $, icon } from './ui.js';
import * as today from './views/today.js';
import * as wardrobe from './views/wardrobe.js';
import * as add from './views/add.js';
import * as item from './views/item.js';
import * as outfits from './views/outfits.js';
import * as plan from './views/plan.js';
import * as tryon from './views/tryon.js';
import * as more from './views/more.js';
import * as stats from './views/stats.js';
import * as trip from './views/trip.js';
import * as gaps from './views/gaps.js';
import * as settings from './views/settings.js';
import * as aroundItem from './views/aroundItem.js';

// trasa -> [modul, ktorá záložka svieti]
const ROUTES = {
  dnes: [today, 'dnes'],
  satnik: [wardrobe, 'satnik'],
  pridat: [add, 'pridat'],
  upravit: [add, 'satnik'],
  kusok: [item, 'satnik'],
  outfity: [outfits, 'outfity'],
  plan: [plan, 'outfity'],
  vyskusat: [tryon, 'outfity'],
  'ku-kusku': [aroundItem, 'outfity'],
  viac: [more, 'viac'],
  statistiky: [stats, 'viac'],
  cesta: [trip, 'viac'],
  dokupit: [gaps, 'viac'],
  nastavenia: [settings, 'viac'],
};

const TABS = [
  ['dnes', 'Dnes', 'sun'],
  ['satnik', 'Šatník', 'hanger'],
  ['pridat', 'Pridať', 'plus'],
  ['outfity', 'Outfity', 'calendar'],
  ['viac', 'Viac', 'more'],
];

function renderNav(active) {
  $('#nav').innerHTML = TABS.map(([id, label, ic]) => id === 'pridat'
    ? `<a href="#/pridat" class="nav-add" aria-label="Pridať kúsok">${icon('plus', 26)}</a>`
    : `<a href="#/${id}" class="${active === id ? 'active' : ''}" ${active === id ? 'aria-current="page"' : ''}>${icon(ic, 24)}<span>${label}</span></a>`).join('');
}

let current = null;
async function route() {
  const hash = location.hash.replace(/^#\/?/, '') || 'dnes';
  const [path, query] = hash.split('?');
  const [name, ...rest] = path.split('/');
  const entry = ROUTES[name] || ROUTES.dnes;
  const params = { id: rest[0], query: new URLSearchParams(query || '') };
  const main = $('#main');
  if (current?.unmount) current.unmount();
  current = entry[0];
  renderNav(entry[1]);
  main.scrollTop = 0; window.scrollTo(0, 0);
  try {
    await entry[0].render(main, params);
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="page"><h1>Ups</h1><p>Niečo sa pokazilo: ${String(e.message || e)}</p></div>`;
  }
}

export function go(path) { location.hash = '#/' + path; }

async function start() {
  await store.load();
  window.addEventListener('hashchange', route);
  await route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  // ak používateľ ešte nemá uložené dáta natrvalo, poprosíme prehliadač
  navigator.storage?.persist?.();
}

start();
