// Štatistiky šatníka
import { store } from '../store.js';
import { CATEGORIES } from '../taxonomy.js';
import { nameColor } from '../colors.js';
import { esc, icon, itemImg, itemName, daysAgo } from '../ui.js';

export function render(root) {
  const items = store.items;
  const clothes = items.filter((i) => i.cat !== 'accessory');
  const worn30 = new Set(store.wears.filter((w) => Date.now() - new Date(w.date).getTime() < 30 * 864e5).flatMap((w) => w.itemIds));
  const usage = clothes.length ? Math.round((clothes.filter((i) => worn30.has(i.id)).length / clothes.length) * 100) : 0;
  const most = [...items].filter((i) => i.wearCount).sort((a, b) => b.wearCount - a.wearCount).slice(0, 5);
  const old = (iso) => iso && Date.now() - new Date(iso).getTime() > 60 * 864e5;
  const sleeping = [...clothes].filter((i) => (i.lastWorn ? old(i.lastWorn) : old(i.createdAt)))
    .sort((a, b) => (a.lastWorn || '').localeCompare(b.lastWorn || '')).slice(0, 6);
  const priced = items.filter((i) => i.price);
  const cpw = priced.map((i) => ({ i, v: i.price / Math.max(1, i.wearCount || 0) })).sort((a, b) => b.v - a.v).slice(0, 5);
  const catMax = Math.max(1, ...CATEGORIES.map((c) => items.filter((i) => i.cat === c.id).length));
  const colorCount = {};
  for (const i of clothes) { const n = nameColor(i.colors?.[0] || '#888').name; colorCount[n] = (colorCount[n] || 0) + 1; }
  const colors = Object.entries(colorCount).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const colMax = Math.max(1, ...colors.map((c) => c[1]));

  const row = (i, right) => `<a class="list-card" href="#/kusok/${i.id}" style="padding:6px 10px"><div class="mini">${itemImg(i)}</div><div class="grow"><div class="title">${esc(itemName(i))}</div></div><span class="small muted">${right}</span></a>`;

  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/viac" aria-label="Späť">${icon('back')}</a><h1>Štatistiky</h1></div>
    <div class="stat-row">
      <div class="stat"><b>${items.length}</b><span>kúskov spolu</span></div>
      <div class="stat"><b>${store.wears.length}</b><span>zapísaných dní</span></div>
      <div class="stat"><b>${usage} %</b><span>šatníka nosené za 30 dní</span></div>
    </div>
    <h3>Podľa kategórií</h3>
    <div class="card">${CATEGORIES.map((c) => { const n = items.filter((i) => i.cat === c.id).length; return `<div class="bar"><span class="lbl">${esc(c.label)}</span><span class="track"><span class="fill" style="display:block;width:${(n / catMax) * 100}%"></span></span><span class="num">${n}</span></div>`; }).join('')}</div>
    ${colors.length ? `<h3>Najčastejšie farby</h3><div class="card">${colors.map(([n, c]) => `<div class="bar"><span class="lbl">${esc(n)}</span><span class="track"><span class="fill" style="display:block;width:${(c / colMax) * 100}%"></span></span><span class="num">${c}</span></div>`).join('')}</div>` : ''}
    <h3>Nosíš najviac</h3>
    ${most.length ? `<div class="stack">${most.map((i) => row(i, `${i.wearCount}×`)).join('')}</div>` : '<p class="muted small">Zatiaľ žiadne zápisy. Používaj „Obliecť dnes“.</p>'}
    <h3>Leží v skrini viac ako 2 mesiace</h3>
    ${sleeping.length ? `<div class="stack">${sleeping.map((i) => row(i, daysAgo(i.lastWorn))).join('')}</div><p class="small muted">Tip: tieto kúsky appka v návrhoch mierne uprednostňuje, aby si ich zase nosil.</p>` : '<p class="muted small">Výborne, všetko pravidelne nosíš.</p>'}
    ${cpw.length ? `<h3>Cena za jedno nosenie</h3><div class="stack">${cpw.map(({ i, v }) => row(i, `${v.toFixed(2)} €`)).join('')}</div>` : ''}
  </div>`;
}
