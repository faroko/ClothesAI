// Funkcia 13: Čo dokúpiť
import { store } from '../store.js';
import { findGaps } from '../gaps.js';
import { esc, icon } from '../ui.js';

export function render(root) {
  const gaps = findGaps(store.items).slice(0, 8);
  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/viac" aria-label="Späť">${icon('back')}</a><h1>Čo dokúpiť</h1></div>
    <p class="muted small" style="margin-top:0">Appka prejde tvoj šatník a hľadá, čo chýba. Potom skúsi „virtuálne“ pridať neutrálne kúsky a spočíta, ku koľkým tvojim veciam by sa hodili.</p>
    ${gaps.length ? `<div class="stack">${gaps.map((g) => `<div class="list-card">
      <span class="swatch" style="flex:none;width:40px;height:40px;background:${g.colorHex || 'var(--accent-soft)'};display:inline-flex;align-items:center;justify-content:center;color:var(--accent)">${g.colorHex ? '' : icon('bag', 20)}</span>
      <div class="grow"><div class="title">${esc(g.title)}</div><div class="sub">${esc(g.why)}</div></div>
      ${g.gain ? `<span class="badge">+${g.gain}</span>` : ''}</div>`).join('')}</div>`
      : '<div class="empty">Tvoj šatník je dobre poskladaný, nič zásadné nechýba.</div>'}
  </div>`;
}
