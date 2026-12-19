// Obrazovka „Šatník“ – všetky kúsky s filtrami a vyhľadávaním
import { store } from '../store.js';
import { CATEGORIES, TYPE_BY_ID, STYLE_LABEL } from '../taxonomy.js';
import { nameColor } from '../colors.js';
import { esc, icon, itemImg, itemName, daysAgo, toast } from '../ui.js';

let filter = 'all';
let q = '';

export function render(root, params) {
  if (params.query.get('f')) filter = params.query.get('f');
  const laundry = store.items.filter((i) => i.status === 'laundry').length;
  root.innerHTML = `<div class="page">
    <div class="page-head"><h1>Šatník</h1><div class="muted small">${store.items.length} kúskov</div></div>
    <label class="search">${icon('search', 18)}<input id="q" type="search" placeholder="Hľadať: modrá košeľa, zimné…" value="${esc(q)}" aria-label="Hľadať v šatníku"></label>
    <div class="pill-row" role="group" aria-label="Filter">
      <button class="pill" data-f="all" aria-pressed="${filter === 'all'}">Všetko</button>
      ${CATEGORIES.map((c) => `<button class="pill" data-f="${c.id}" aria-pressed="${filter === c.id}">${esc(c.label)}</button>`).join('')}
      <button class="pill" data-f="laundry" aria-pressed="${filter === 'laundry'}">V práčke${laundry ? ` (${laundry})` : ''}</button>
    </div>
    <div id="list"></div>
  </div>`;
  root.querySelector('#q').addEventListener('input', (e) => { q = e.target.value; list(root); });
  root.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.f;
    root.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    list(root);
  }));
  list(root);
}

function matches(item, words) {
  const hay = [itemName(item), TYPE_BY_ID[item.type]?.label, ...(item.colors || []).map((c) => nameColor(c).name),
    ...(item.styles || []).map((s) => STYLE_LABEL[s]), ...(item.seasons || []), item.brand, item.note]
    .filter(Boolean).join(' ').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return words.every((w) => hay.includes(w));
}

function list(root) {
  const words = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(Boolean)
    .map((w) => w.replace(/(e|a|y|u|ou|ej|ia|ie|é|á)$/, '')); // jednoduché „skloňovanie“: modrá → modr
  let items = store.items;
  if (filter === 'laundry') items = items.filter((i) => i.status === 'laundry');
  else if (filter !== 'all') items = items.filter((i) => i.cat === filter);
  if (words.length) items = items.filter((i) => matches(i, words));
  const el = root.querySelector('#list');

  if (!store.items.length) {
    el.innerHTML = `<div class="empty">${icon('camera', 40)}<p>Zatiaľ tu nič nie je. Odfoť svoj prvý kúsok.</p><a class="btn primary" href="#/pridat">Pridať kúsok</a></div>`;
    return;
  }
  el.innerHTML = `
    ${filter === 'laundry' && items.length ? `<button class="btn ghost block" id="washed" style="margin-top:12px">${icon('check', 18)} Všetko je vyprané</button>` : ''}
    ${items.length ? `<div class="grid3">${items.map((i) => `
      <a class="item-card" href="#/kusok/${i.id}">
        ${i.status === 'laundry' ? '<span class="flag">práčka</span>' : ''}
        ${itemImg(i, { cls: 'thumb' })}
        <span class="name">${esc(itemName(i))}</span>
        <span class="meta">${daysAgo(i.lastWorn)}</span>
      </a>`).join('')}</div>` : `<div class="empty">${filter === 'laundry' ? 'V práčke nič nie je.' : 'Nič som nenašiel.'}</div>`}`;
  el.querySelector('#washed')?.addEventListener('click', async () => {
    await store.setStatus(items.map((i) => i.id), 'clean');
    toast('Hotovo, všetko je zase v skrini.');
    list(root);
  });
}
