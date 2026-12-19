// Funkcia 15: 2D zobrazenie outfitu na postave – spredu a zozadu.
// Fotky kúskov (bez pozadia) sa uložia na figurínu podľa toho, kam patria.
// Zozadu sa použije zadná fotka; ak chýba, zrkadlovo otočená predná.
import { store } from '../store.js';
import { TYPE_BY_ID } from '../taxonomy.js';
import { esc, icon, imgURL, itemName } from '../ui.js';

let side = 'front';

// pozície v % plochy figuríny: [top, left, width, height, poradie vrstvy]
const BOX = {
  bottom: [43, 27, 46, 47, 1], bottomShort: [43, 27, 46, 24, 1],
  shoes: [89, 26, 48, 10, 2],
  top: [16, 17, 66, 31, 3], dress: [16, 19, 62, 52, 3], mid: [15.5, 15, 70, 33, 4.5],
  waist: [43, 30, 40, 4, 4], tie: [17, 44, 12, 19, 5],
  outer: [15, 13, 74, 40, 6],
  neckJewel: [17, 40, 20, 9, 7], neck: [14, 32, 36, 13, 8],
  hands: [49, 4, 18, 10, 9], wrist: [46, 9, 12, 5, 10], bag: [45, 76, 22, 17, 11],
  head: [0, 35, 30, 10, 12], hair: [3, 56, 11, 5, 13], eyes: [8, 39, 22, 4, 14], ears: [8.5, 34, 32, 4, 14],
};
const HIDDEN_BACK = new Set(['eyes', 'tie', 'neckJewel', 'ears']);

function boxFor(it) {
  const t = TYPE_BY_ID[it.type];
  if (it.cat === 'accessory') return t.slot;
  if (it.cat === 'bottom') return ['kratase', 'sukna'].includes(it.type) ? 'bottomShort' : 'bottom';
  return it.cat;
}

const BODY = `<svg class="body" viewBox="0 0 340 620" aria-hidden="true">
  <g fill="#E8E3D8" stroke="#CFC8BA" stroke-width="2">
    <ellipse cx="170" cy="48" rx="30" ry="36"/>
    <rect x="158" y="80" width="24" height="22" rx="8"/>
    <path d="M110 108 Q170 92 230 108 L250 200 L262 300 L244 304 L226 210 L222 280 L224 330 L116 330 L118 280 L114 210 L96 304 L78 300 L90 200 Z"/>
    <path d="M118 330 L222 330 L214 560 L182 560 L172 360 L168 360 L158 560 L126 560 Z"/>
    <ellipse cx="142" cy="572" rx="22" ry="10"/><ellipse cx="198" cy="572" rx="22" ry="10"/>
  </g></svg>`;

export function render(root, params) {
  let ids = (params.query.get('ids') || '').split(',').filter(Boolean);
  if (!ids.length) {
    const last = store.wears.at(-1);
    ids = last?.itemIds || store.outfits[0]?.itemIds || [];
  }
  const items = store.itemsByIds(ids);
  const layers = items.map((it) => ({ it, slot: boxFor(it) }))
    .filter(({ slot }) => BOX[slot] && !(side === 'back' && HIDDEN_BACK.has(slot)))
    .sort((a, b) => BOX[a.slot][4] - BOX[b.slot][4]);

  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="javascript:history.back()" aria-label="Späť">${icon('back')}</a><h1>2D zobrazenie</h1></div>
    ${items.length ? `
    <div class="pill-row" role="group" aria-label="Strana" style="justify-content:center">
      <button class="pill" data-s="front" aria-pressed="${side === 'front'}">Spredu</button>
      <button class="pill" data-s="back" aria-pressed="${side === 'back'}">Zozadu</button>
    </div>
    <div class="tryon-wrap" style="margin-top:12px">
      <div class="stage" role="img" aria-label="Outfit na postave ${side === 'front' ? 'spredu' : 'zozadu'}: ${esc(items.map(itemName).join(', '))}">
        ${BODY}
        ${layers.map(({ it, slot }) => {
          const [t, l, w, h] = BOX[slot];
          const left = side === 'back' && ['bag', 'hands', 'wrist', 'hair'].includes(slot) ? 100 - l - w : l;
          const img = side === 'back' ? it.imgBack || it.imgFront : it.imgFront;
          const flip = side === 'back' && !it.imgBack ? 'transform:scaleX(-1);' : '';
          return img ? `<img class="layer" src="${imgURL(img)}" alt="" style="top:${t}%;left:${left}%;width:${w}%;height:${h}%;${flip}">` : '';
        }).join('')}
      </div>
    </div>
    ${side === 'back' && items.some((i) => !i.imgBack && i.cat !== 'accessory') ? '<p class="small muted">Niektoré kúsky nemajú zadnú fotku, preto ukazujem zrkadlovo otočenú prednú. Zadnú fotku pridáš v úprave kúsku.</p>' : ''}
    <p class="small muted">Je to zjednodušený náhľad: fotky sa len uložia na postavu, takže strih a veľkosť nemusia presne sedieť.</p>`
    : '<div class="empty">Najprv vyber outfit na obrazovke Dnes alebo v Outfitoch.</div>'}
  </div>`;
  root.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { side = b.dataset.s; render(root, params); }));
}
