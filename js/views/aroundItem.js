// Obrazovka „Outfity ku kúsku“: vyberieš kúsok a appka k nemu doplní niekoľko lookov.
// Kúsok je hore v strede, pod ním looky ako „flat-lay“ koláže (vrch a nohavice vľavo, bunda, doplnky a topánky vpravo).
import { store } from '../store.js';
import { CATEGORIES } from '../taxonomy.js';
import { outfitsAround } from '../engine.js';
import { esc, icon, itemImg, itemName, toast } from '../ui.js';

export function render(root, params) {
  const it = params.id ? store.item(params.id) : null;
  if (!it) return picker(root);

  const looks = outfitsAround(store.items, it, store.prefs);
  // rovnaká situácia viackrát → „Na teplejší deň 2“
  const cnt = {};
  looks.forEach((o) => { cnt[o.look.id] = (cnt[o.look.id] || 0) + 1; o.label = o.look.label + (cnt[o.look.id] > 1 ? ' ' + cnt[o.look.id] : ''); });
  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/ku-kusku" aria-label="Vybrať iný kúsok">${icon('back')}</a><h1>Outfity ku kúsku</h1></div>
    <a class="hero-item" href="#/kusok/${it.id}">${itemImg(it)}<span>${esc(itemName(it))}</span></a>
    ${looks.length ? `<div class="looks">${looks.map((o, i) => look(o, i, it)).join('')}</div>
      <p class="small muted">Looky sú poskladané pre rôzne situácie a teploty, na ktoré sa kúsok hodí. Ostatné kúsky sa v nich čo najmenej opakujú.</p>`
    : `<div class="empty">K tomuto kúsku zatiaľ neviem nič poskladať. Pridaj do šatníka viac vecí (vrch, nohavice, topánky), aby bolo z čoho kombinovať.</div>`}
  </div>`;

  root.querySelectorAll('[data-fav]').forEach((b) => b.addEventListener('click', async () => {
    const o = looks[+b.dataset.fav];
    const ids = o.items.map((x) => x.id);
    const f = store.isFavorite(ids);
    if (f) { await store.deleteOutfit(f.id); toast('Odobraté z obľúbených'); }
    else { await store.saveOutfit({ name: `${itemName(it)} – ${o.label}`, itemIds: ids, occasion: o.look.occasion }); toast('Uložené medzi obľúbené'); }
    render(root, params);
  }));
}

function look(o, i, pinned) {
  const by = (c) => o.items.filter((x) => x.cat === c);
  const left = [...by('top'), ...by('dress'), ...by('bottom')];
  const right = [...by('mid'), ...by('outer'), ...by('accessory'), ...by('shoes')];
  const cell = (x) => `<span class="fl ${x.id === pinned.id ? 'pin' : ''} fl-${x.cat}">${itemImg(x)}</span>`;
  const fav = store.isFavorite(o.items.map((x) => x.id));
  return `<div class="look-card">
    <div class="look-title">LOOK ${i + 1} — ${esc(o.label)}</div>
    <div class="flatlay"><div class="fl-col">${left.map(cell).join('')}</div><div class="fl-col">${right.map(cell).join('')}</div></div>
    <div class="small muted look-names">${esc(o.items.map(itemName).join(', '))}</div>
    <div class="row gap" style="margin-top:6px">
      <button class="icon-btn" data-fav="${i}" aria-pressed="${!!fav}" aria-label="${fav ? 'Odobrať z obľúbených' : 'Uložiť medzi obľúbené'}" style="color:var(--accent)">${icon('heart').replace('fill="none"', fav ? 'fill="currentColor"' : 'fill="none"')}</button>
      <a class="btn ghost small grow" href="#/vyskusat?ids=${o.items.map((x) => x.id).join(',')}">2D</a>
    </div>
  </div>`;
}

// výber kúsku zo šatníka
function picker(root) {
  const items = store.items.filter((x) => x.status !== 'laundry');
  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/outfity" aria-label="Späť">${icon('back')}</a><h1>Outfity ku kúsku</h1></div>
    <p class="muted">Vyber kúsok a appka k nemu poskladá niekoľko outfitov.</p>
    ${items.length ? CATEGORIES.map((c) => {
      const list = items.filter((x) => x.cat === c.id);
      return list.length ? `<h3>${esc(c.label)}</h3><div class="grid3" style="margin-top:6px">${list.map((x) => `<a class="item-card" href="#/ku-kusku/${x.id}">${itemImg(x, { cls: 'thumb' })}<span class="name">${esc(itemName(x))}</span></a>`).join('')}</div>` : '';
    }).join('') : '<div class="empty">Šatník je zatiaľ prázdny.</div>'}
  </div>`;
}
