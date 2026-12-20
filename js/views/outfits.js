// Obrazovka „Outfity“: obľúbené, história nosenia, vlastný outfit, odkaz na týždenný plán
import { store } from '../store.js';
import { scoreOutfit } from '../engine.js';
import { CATEGORIES } from '../taxonomy.js';
import { esc, icon, itemImg, itemName, outfitGrid, chips, sheet, toast, fmtDate, confirmSheet, todayISO } from '../ui.js';

let tab = 'fav';
let picked = new Set();
let buildCat = 'top';

export function render(root, params) {
  if (params.query.get('tab')) tab = params.query.get('tab');
  root.innerHTML = `<div class="page">
    <div class="page-head"><h1>Outfity</h1></div>
    <a class="list-card" href="#/plan" style="margin-bottom:14px">${icon('calendar', 26)}<div class="grow"><div class="title">Plán na týždeň</div><div class="sub">Outfity na 7 dní podľa predpovede počasia</div></div>${icon('back', 18).replace('M15 5l-7 7 7 7', 'M9 5l7 7-7 7')}</a>
    <a class="list-card" href="#/ku-kusku" style="margin-bottom:14px">${icon('spark', 26)}<div class="grow"><div class="title">Outfity ku kúsku</div><div class="sub">Vyber kúsok a appka k nemu doplní niekoľko lookov</div></div>${icon('back', 18).replace('M15 5l-7 7 7 7', 'M9 5l7 7-7 7')}</a>
    <div class="pill-row" role="tablist">
      <button class="pill" role="tab" data-t="fav" aria-pressed="${tab === 'fav'}">Obľúbené (${store.outfits.length})</button>
      <button class="pill" role="tab" data-t="hist" aria-pressed="${tab === 'hist'}">História</button>
      <button class="pill" role="tab" data-t="build" aria-pressed="${tab === 'build'}">Vytvoriť vlastný</button>
    </div>
    <div id="tab" style="margin-top:14px"></div>
  </div>`;
  root.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.t; render(root, { query: new URLSearchParams() }); }));
  const el = root.querySelector('#tab');
  if (tab === 'fav') favs(el, root);
  else if (tab === 'hist') history(el);
  else builder(el, root);
}

function mini(items) {
  return `<div class="mini">${items.filter((i) => i.cat !== 'accessory').slice(0, 4).map((i) => itemImg(i)).join('')}</div>`;
}

function favs(el, root) {
  if (!store.outfits.length) {
    el.innerHTML = `<div class="empty">Zatiaľ nemáš uložené outfity. Na obrazovke Dnes ťukni na srdiečko, alebo si poskladaj vlastný.</div>`;
    return;
  }
  el.innerHTML = `<div class="stack">${store.outfits.map((o) => {
    const items = store.itemsByIds(o.itemIds);
    const worn = store.wears.filter((w) => [...w.itemIds].sort().join(',') === [...o.itemIds].sort().join(',')).length;
    return `<button class="list-card" data-o="${o.id}" style="border:none;text-align:left;cursor:pointer">${mini(items)}<div class="grow"><div class="title">${esc(o.name)}</div><div class="sub">${items.length} kúskov · nosené ${worn}×</div></div><span style="color:var(--accent)">${icon('heart', 18).replace('fill="none"', 'fill="currentColor"')}</span></button>`;
  }).join('')}</div>`;
  el.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => openOutfit(store.outfits.find((o) => o.id === b.dataset.o), root)));
}

function openOutfit(o, root) {
  const items = store.itemsByIds(o.itemIds);
  const s = sheet(`${outfitGrid(items)}
    <div class="field"><label for="on">Názov</label><input id="on" type="text" value="${esc(o.name)}"></div>
    <div class="row gap wrap" style="margin-top:10px">
      <button class="btn primary grow" id="w">Obliecť dnes</button>
      <a class="btn ghost grow" href="#/vyskusat?ids=${o.itemIds.join(',')}">${icon('person', 18)} 2D</a>
    </div>
    <div class="row between" style="margin-top:8px"><button class="link-btn" id="rn">Uložiť názov</button><button class="link-btn" id="d" style="color:#a3312d">Zmazať outfit</button></div>`, { title: o.name });
  s.el.querySelector('#w').onclick = async () => { await store.wear(items); toast('Zapísané na dnes'); s.close(); };
  s.el.querySelector('#rn').onclick = async () => { o.name = s.el.querySelector('#on').value.trim() || o.name; await store.saveOutfit(o); s.close(); render(root, { query: new URLSearchParams() }); };
  s.el.querySelector('#d').onclick = async () => { s.close(); if (await confirmSheet('Zmazať tento outfit? Kúsky v šatníku zostanú.', 'Zmazať')) { await store.deleteOutfit(o.id); render(root, { query: new URLSearchParams() }); } };
  s.el.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => s.close()));
}

function history(el) {
  const list = [...store.wears].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) { el.innerHTML = '<div class="empty">Ešte si nič nezapísal. Keď na obrazovke Dnes ťukneš na „Obliecť dnes“, objaví sa to tu.</div>'; return; }
  el.innerHTML = `<div class="stack">${list.slice(0, 60).map((w) => {
    const items = store.itemsByIds(w.itemIds);
    return `<div class="list-card">${mini(items)}<div class="grow"><div class="title">${w.date === todayISO() ? 'Dnes' : fmtDate(w.date, { weekday: 'short', day: 'numeric', month: 'numeric' })}</div><div class="sub">${esc(items.map(itemName).join(', '))}</div></div></div>`;
  }).join('')}</div>`;
}

function builder(el, root) {
  const cats = CATEGORIES;
  const sel = store.itemsByIds([...picked]);
  const sc = sel.length >= 2 ? scoreOutfit(sel, { temp: 15, occasion: 'casual', now: Date.now() }, store.prefs) : null;
  const list = store.items.filter((i) => i.cat === buildCat);
  el.innerHTML = `
    <p class="small muted" style="margin-top:0">Vyber kúsky, ktoré chceš dať dokopy. Appka ti hneď povie, či farby ladia.</p>
    <div class="card">${sel.length ? outfitGrid(sel, { small: true }) : '<p class="muted small" style="margin:0">Zatiaľ nič nevybrané.</p>'}
      ${sc ? `<div style="margin-top:10px">${chips(sc.reasons)}</div>` : ''}</div>
    <div class="pill-row" style="margin-top:12px">${cats.map((c) => `<button class="pill" data-c="${c.id}" aria-pressed="${c.id === buildCat}">${esc(c.label)}</button>`).join('')}</div>
    <div class="grid3">${list.map((i) => `<button class="item-card ${picked.has(i.id) ? 'selected' : ''}" data-i="${i.id}" aria-pressed="${picked.has(i.id)}" style="border:none;cursor:pointer">${itemImg(i, { cls: 'thumb' })}<span class="name">${esc(itemName(i))}</span></button>`).join('') || '<p class="muted small">V tejto kategórii nič nemáš.</p>'}</div>
    <div class="row gap" style="margin-top:14px">
      <button class="btn ghost grow" id="clr" ${sel.length ? '' : 'disabled'}>Vymazať výber</button>
      <button class="btn primary grow" id="sv" ${sel.length >= 2 ? '' : 'disabled'}>Uložiť outfit</button>
    </div>`;
  el.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { buildCat = b.dataset.c; builder(el, root); }));
  el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.i;
    if (picked.has(id)) picked.delete(id);
    else {
      // vrch, spodok, šaty, vrstva a obuv môžu byť len raz; doplnkov viac
      const it = store.item(id);
      if (it.cat !== 'accessory') for (const p of [...picked]) if (store.item(p)?.cat === it.cat) picked.delete(p);
      if (it.cat === 'dress') for (const p of [...picked]) if (['top', 'bottom'].includes(store.item(p)?.cat)) picked.delete(p);
      if (['top', 'bottom'].includes(it.cat)) for (const p of [...picked]) if (store.item(p)?.cat === 'dress') picked.delete(p);
      picked.add(id);
    }
    builder(el, root);
  }));
  el.querySelector('#clr').onclick = () => { picked.clear(); builder(el, root); };
  el.querySelector('#sv').onclick = async () => {
    await store.saveOutfit({ name: `Môj outfit ${store.outfits.length + 1}`, itemIds: [...picked], custom: true });
    picked.clear(); tab = 'fav'; toast('Outfit uložený'); render(root, { query: new URLSearchParams() });
  };
}
