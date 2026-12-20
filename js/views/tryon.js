// Funkcia 15: 2D zobrazenie outfitu spredu a zozadu – len samotné kúsky, bez figuríny.
// Každá vrstva (tričko/tielko, sveter/mikina, bunda) má vlastný obrázok s nohavicami a topánkami.
// Každý kúsok sa umiestni a zväčší podľa tabuľky mier v js/fit.js,
// takže všetky nohavice sú rovnako dlhé, bunda je najširšia, topánky rovnako dlhé atď.
// Zozadu sa použije zadná fotka; ak chýba, zrkadlovo otočená predná.
import { store } from '../store.js';
import { placeItem, FRONT_ONLY } from '../fit.js';
import { esc, icon, imgURL, itemName } from '../ui.js';

let side = 'front';

// pomer strán fotky: uložený pri vyrezaní, inak ho zmeriame
function aspectOf(blob, stored) {
  if (stored) return Promise.resolve(stored);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im.naturalWidth / im.naturalHeight || 1);
    im.onerror = () => res(1);
    im.src = imgURL(blob);
  });
}

export async function render(root, params) {
  let ids = (params.query.get('ids') || '').split(',').filter(Boolean);
  if (!ids.length) {
    const last = store.wears.at(-1);
    ids = last?.itemIds || store.outfits[0]?.itemIds || [];
  }
  const items = store.itemsByIds(ids);
  const back = side === 'back';
  const visible = items.filter((it) => !(back && FRONT_ONLY.has(it.type)) && (back ? it.imgBack || it.imgFront : it.imgFront));
  const aspects = new Map(await Promise.all(visible.map(async (it) => {
    const useBack = back && it.imgBack;
    return [it.id, await aspectOf(useBack ? it.imgBack : it.imgFront, useBack ? it.fit?.aspectBack : it.fit?.aspect)];
  })));

  // Vrstvy: každá sa ukáže na vlastnom obrázku, aby sa kúsky neprekrývali.
  // Na každom obrázku sú nohavice a topánky (základ) + jedna vrstva vrchu.
  // Doplnky sa pridajú na posledný obrázok (celý outfit).
  const base = visible.filter((it) => it.cat === 'bottom' || it.cat === 'shoes');
  const acc = visible.filter((it) => it.cat === 'accessory');
  const groups = [
    { label: '1. vrstva', items: visible.filter((it) => it.cat === 'top' || it.cat === 'dress') },
    { label: '2. vrstva', items: visible.filter((it) => it.cat === 'mid') },
    { label: '3. vrstva', items: visible.filter((it) => it.cat === 'outer') },
  ].filter((g) => g.items.length);
  if (!groups.length) groups.push({ label: 'Outfit', items: [] });
  groups.at(-1).items = [...groups.at(-1).items, ...acc];

  const stage = (list) => list
    .map((it) => ({ it, box: placeItem(it, aspects.get(it.id), { back }) }))
    .filter((l) => l.box).sort((x, y) => x.box.z - y.box.z)
    .map(({ it, box }) => {
      const img = back ? it.imgBack || it.imgFront : it.imgFront;
      const flip = back && !it.imgBack ? 'transform:scaleX(-1);' : '';
      return `<img class="layer" src="${imgURL(img)}" alt="" style="top:${box.top}%;left:${box.left}%;width:${box.width}%;height:${box.height}%;${flip}">`;
    }).join('');

  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="javascript:history.back()" aria-label="Späť">${icon('back')}</a><h1>2D zobrazenie</h1></div>
    ${items.length ? `
    <div class="pill-row" role="group" aria-label="Strana" style="justify-content:center">
      <button class="pill" data-s="front" aria-pressed="${!back}">Spredu</button>
      <button class="pill" data-s="back" aria-pressed="${back}">Zozadu</button>
    </div>
    ${groups.map((g) => {
      const names = [...g.items.filter((it) => it.cat !== 'accessory'), ...base].map(itemName);
      return `<h3 class="layer-title">${esc(g.label)}${g.items.length ? ': ' + esc(g.items.filter((it) => it.cat !== 'accessory').map(itemName).join(', ')) : ''}</h3>
      <div class="tryon-wrap">
        <div class="stage" role="img" aria-label="${esc(g.label)} ${back ? 'zozadu' : 'spredu'}: ${esc(names.join(', '))}">${stage([...base, ...g.items])}</div>
      </div>`;
    }).join('')}
    ${back && items.some((i) => !i.imgBack && i.cat !== 'accessory') ? '<p class="small muted">Niektoré kúsky nemajú zadnú fotku, preto ukazujem zrkadlovo otočenú prednú. Zadnú fotku pridáš v úprave kúsku.</p>' : ''}
    <p class="small muted">Každá vrstva má vlastný obrázok, aby sa kúsky neprekrývali. Kúsky sú zobrazené v jednotných mierach: nohavice rovnako dlhé, tričká rovnaké, svetre o kúsok dlhšie, bunda najširšia. Ak je niečo kratšie alebo dlhšie, doladíš to v úprave kúsku posuvníkmi „Veľkosť na postave“.</p>`
    : '<div class="empty">Najprv vyber outfit na obrazovke Dnes alebo v Outfitoch.</div>'}
  </div>`;
  root.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { side = b.dataset.s; render(root, params); }));
}
