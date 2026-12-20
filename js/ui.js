// Pomocné funkcie pre používateľské rozhranie
import { TYPE_BY_ID, SLOT_LABEL, CAT_ORDER } from './taxonomy.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// URL pre fotku uloženú ako Blob (s cache, aby sa nevytvárali stále nové)
const urlCache = new WeakMap();
export function imgURL(blob) {
  if (!blob) return '';
  if (typeof blob === 'string') return blob;
  if (!urlCache.has(blob)) urlCache.set(blob, URL.createObjectURL(blob));
  return urlCache.get(blob);
}

export function itemImg(item, { back = false, cls = '' } = {}) {
  const src = imgURL(back ? item.imgBack || item.imgFront : item.thumb || item.imgFront);
  if (src) return `<img class="${cls}" src="${src}" alt="${esc(itemName(item))}" loading="lazy" ${back && !item.imgBack ? 'style="transform:scaleX(-1);opacity:.85"' : ''}>`;
  return `<span class="${cls} noimg" aria-hidden="true">${icon('hanger', 32)}</span>`;
}

export function itemName(item) {
  return item.name || TYPE_BY_ID[item.type]?.label || 'Kúsok';
}

export function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
}

// Spodná vysúvacia tabuľa (sheet). Vráti element obsahu a funkciu na zatvorenie.
export function sheet(html, { title = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Zavrieť">${icon('x')}</button></div>
    <div class="sheet-body">${html}</div></div>`;
  document.body.appendChild(wrap);
  const close = () => { wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 250); };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  requestAnimationFrame(() => wrap.classList.add('open'));
  return { el: wrap.querySelector('.sheet-body'), close };
}

export function confirmSheet(text, okLabel = 'Áno') {
  return new Promise((resolve) => {
    const s = sheet(`<p>${esc(text)}</p><div class="row gap"><button class="btn ghost grow" data-no>Zrušiť</button><button class="btn primary grow" data-yes>${esc(okLabel)}</button></div>`, { title: 'Potvrdenie' });
    s.el.querySelector('[data-yes]').onclick = () => { s.close(); resolve(true); };
    s.el.querySelector('[data-no]').onclick = () => { s.close(); resolve(false); };
  });
}

export function fmtDate(iso, opts = { day: 'numeric', month: 'numeric' }) {
  return new Date(iso).toLocaleDateString('sk-SK', opts);
}

export function daysAgo(iso) {
  if (!iso) return 'ešte nenosené';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return 'dnes';
  if (d === 1) return 'včera';
  return `pred ${d} d`;
}

export function todayISO(offset = 0) {
  const d = new Date(Date.now() + offset * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Mriežka kúskov outfitu
// Outfit rozdelený na časti: tričko, nohavice, sveter/mikina, bunda, topánky, doplnky
export function sortOutfit(items) {
  return [...items].sort((a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat));
}
export function outfitGrid(items, { small = false } = {}) {
  const sorted = sortOutfit(items);
  const main = sorted.filter((i) => i.cat !== 'accessory');
  const acc = sorted.filter((i) => i.cat === 'accessory');
  return `<div class="outfit-grid ${small ? 'small' : ''}">${main.map((i) => `
    <a class="tile" href="#/kusok/${i.id}"><span class="tile-slot">${esc(SLOT_LABEL[i.cat] || '')}</span>${itemImg(i, { cls: 'tile-img' })}<span class="tile-label">${esc(itemName(i))}</span></a>`).join('')}</div>
    ${acc.length ? `${small ? '' : '<div class="tile-slot" style="margin-top:12px">Doplnky</div>'}<div class="acc-row">${acc.map((i) => `<a class="acc" href="#/kusok/${i.id}" title="${esc(itemName(i))}">${itemImg(i)}<span>${esc(itemName(i))}</span></a>`).join('')}</div>` : ''}`;
}

export function chips(list) {
  return `<div class="chips">${list.map((r) => `<span class="chip">${esc(r)}</span>`).join('')}</div>`;
}

const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  hanger: '<path d="M12 6a2 2 0 1 1 2-2M12 6v2L3 15h18l-9-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  up: '<path d="M7 10v11H3V10h4zm0 0 5-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 2H7"/>',
  down: '<path d="M17 14V3h4v11h-4zm0 0-5 7a2 2 0 0 1-3-2l1-5H4a2 2 0 0 1-2-2l2-7a2 2 0 0 1 2-2h11"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  wash: '<path d="M4 4h16v16H4z"/><circle cx="12" cy="13" r="4"/><path d="M7 7h.01M10 7h.01"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  suitcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  person: '<circle cx="12" cy="5" r="2.5"/><path d="M8 22v-7l-2-1 1-6h10l1 6-2 1v7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  rotl: '<path d="M3 4v6h6"/><path d="M3.5 10A9 9 0 1 1 6 17"/>',
  rotr: '<path d="M21 4v6h-6"/><path d="M20.5 10A9 9 0 1 0 18 17"/>',
  flip: '<path d="M12 3v18M4 7l4 5-4 5zM20 7l-4 5 4 5z"/>',
};

export function icon(name, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
