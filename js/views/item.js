// Detail kúsku
import { store } from '../store.js';
import { TYPE_BY_ID, CAT_LABEL, STYLE_LABEL, SEASONS } from '../taxonomy.js';
import { nameColor } from '../colors.js';
import { generateOutfits } from '../engine.js';
import { esc, icon, imgURL, itemName, daysAgo, toast, confirmSheet, outfitGrid } from '../ui.js';

let showBack = false;

export function render(root, params) {
  const it = store.item(params.id);
  if (!it) { root.innerHTML = '<div class="page"><p>Kúsok sa nenašiel.</p><a href="#/satnik">Späť do šatníka</a></div>'; return; }
  const t = TYPE_BY_ID[it.type];
  const src = imgURL(showBack && it.imgBack ? it.imgBack : it.imgFront);
  const seasonLbl = (it.seasons || []).map((s) => SEASONS.find((x) => x.id === s)?.label).filter(Boolean).join(', ') || '–';

  // outfity, v ktorých tento kúsok vynikne (teplota v strede jeho rozsahu)
  const mid = Math.max(-5, Math.min(28, ((it.tempMin ?? 0) + (it.tempMax ?? 25)) / 2));
  const ideas = it.cat === 'accessory' ? [] : generateOutfits(store.items, { temp: mid, occasion: 'casual' }, store.prefs, { count: 60 })
    .filter((o) => o.items.some((x) => x.id === it.id)).slice(0, 2);
  const cpw = it.price && it.wearCount ? (it.price / it.wearCount).toFixed(2) : null;

  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/satnik" aria-label="Späť">${icon('back')}</a><h1>${esc(itemName(it))}</h1></div>
    <div class="detail-img checker">${src ? `<img src="${src}" alt="${esc(itemName(it))}">` : icon('hanger', 80)}</div>
    ${it.imgBack ? `<div class="row gap" style="margin-top:8px;justify-content:center"><button class="pill" id="flip" aria-pressed="${showBack}">${icon('flip', 16)} ${showBack ? 'Spredu' : 'Zozadu'}</button></div>` : ''}
    ${it.status === 'laundry' ? '<div class="hint warn" style="margin-top:12px">Tento kúsok je v práčke, appka ho teraz nenavrhuje.</div>' : ''}
    <div class="card" style="margin-top:14px">
      <div class="kv"><span>Typ</span><span>${esc(t?.label)} · ${esc(CAT_LABEL[it.cat])}</span></div>
      <div class="kv"><span>Farby</span><span class="row gap" style="justify-content:flex-end">${(it.colors || []).map((c) => `<span class="swatch" style="width:18px;height:18px;background:${c}"></span>`).join('')} ${esc((it.colors || []).map((c) => nameColor(c).name).join(', '))}</span></div>
      <div class="kv"><span>Sezóna</span><span>${esc(seasonLbl)}</span></div>
      <div class="kv"><span>Štýl</span><span>${esc((it.styles || []).map((s) => STYLE_LABEL[s]).join(', ') || '–')}</span></div>
      <div class="kv"><span>Formálnosť</span><span>${it.formality} z 5</span></div>
      <div class="kv"><span>Teploty</span><span>${it.tempMin} až ${it.tempMax} °C${it.waterproof ? ' · nepremokavé' : ''}</span></div>
      <div class="kv"><span>Nosené</span><span>${it.wearCount || 0}× · naposledy ${daysAgo(it.lastWorn)}</span></div>
      ${cpw ? `<div class="kv"><span>Cena za nosenie</span><span>${cpw} €</span></div>` : ''}
      ${it.brand ? `<div class="kv"><span>Poznámka</span><span>${esc(it.brand)}</span></div>` : ''}
    </div>
    <div class="row gap wrap" style="margin-top:14px">
      <a class="btn ghost grow" href="#/upravit/${it.id}">${icon('edit', 18)} Upraviť</a>
      <button class="btn ghost grow" id="wash">${icon('wash', 18)} ${it.status === 'laundry' ? 'Vyprané' : 'Do práčky'}</button>
    </div>
    <a class="btn primary block" style="margin-top:12px" href="#/ku-kusku/${it.id}">${icon('spark', 18)} Doplniť outfity k tomuto kúsku</a>
    ${ideas.length ? `<h3>S čím to nosiť</h3>${ideas.map((o) => `<div class="card">${outfitGrid(o.items, { small: true })}</div>`).join('')}` : ''}
    <button class="link-btn" id="del" style="color:#a3312d;margin-top:18px">${icon('trash', 18)} Zmazať kúsok</button>
  </div>`;

  root.querySelector('#flip')?.addEventListener('click', () => { showBack = !showBack; render(root, params); });
  root.querySelector('#wash').addEventListener('click', async () => {
    const to = it.status === 'laundry' ? 'clean' : 'laundry';
    await store.setStatus([it.id], to);
    toast(to === 'laundry' ? 'Dané do práčky' : 'Späť v skrini');
    render(root, params);
  });
  root.querySelector('#del').addEventListener('click', async () => {
    if (await confirmSheet(`Naozaj zmazať „${itemName(it)}“? Zmizne aj z uložených outfitov.`, 'Zmazať')) {
      await store.deleteItem(it.id);
      for (const o of store.outfits.filter((o) => o.itemIds.includes(it.id))) {
        o.itemIds = o.itemIds.filter((x) => x !== it.id);
        await store.saveOutfit(o);
      }
      toast('Zmazané'); location.hash = '#/satnik';
    }
  });
}
