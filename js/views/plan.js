// Týždenný plán outfitov podľa 7-dňovej predpovede počasia
import { store } from '../store.js';
import { db } from '../db.js';
import { planWeek, generateOutfits } from '../engine.js';
import { getWeather, weatherLabel } from '../weather.js';
import { OCCASIONS } from '../taxonomy.js';
import { esc, icon, outfitGrid, chips, toast, todayISO } from '../ui.js';

let sel = 0;

export async function render(root) {
  root.innerHTML = `<div class="page"><div class="back-head"><a class="icon-btn" href="#/outfity" aria-label="Späť">${icon('back')}</a><h1>Plán na týždeň</h1></div><div id="pl" class="card loading">Načítavam predpoveď…</div></div>`;
  let plan = await db.getKV('weekPlan');
  // starý plán (začína pred dneškom) zahodíme a urobíme nový
  if (!plan || plan.days?.[0]?.date !== todayISO()) plan = await build(null);
  draw(root, plan);
}

async function build(prev) {
  if (!store.weather || Date.now() - (store.weather.at || 0) > 3 * 3600e3) store.weather = await getWeather(store.settings);
  const fc = store.weather?.days?.filter((d) => d.date >= todayISO()).slice(0, 7);
  const days = (fc?.length ? fc : Array.from({ length: 7 }, (_, i) => ({ date: todayISO(i), temp: 12, rain: false, code: null })))
    .map((d, i) => {
      const dow = new Date(d.date).getDay();
      const occ = prev?.days?.[i]?.occasion || (dow === 0 || dow === 6 ? 'casual' : store.settings.weekdayOccasion || 'casual');
      return { ...d, occasion: occ, time: new Date(d.date + 'T08:00:00').getTime() };
    });
  const res = planWeek(store.items, days, store.prefs, (d) => d.occasion);
  const plan = { created: Date.now(), noForecast: !fc?.length, days: days.map((d, i) => ({ date: d.date, temp: d.temp, rain: d.rain, code: d.code, occasion: d.occasion, ...res[i].outfit })) };
  await db.setKV('weekPlan', plan);
  return plan;
}

function draw(root, plan) {
  const d = plan.days[sel];
  const items = d?.ids ? store.itemsByIds(d.ids) : [];
  root.querySelector('#pl').outerHTML = `<div id="pl">
    ${plan.noForecast ? '<div class="hint warn" style="margin-bottom:12px">Predpoveď počasia nie je dostupná, plán počíta s 12 °C.</div>' : ''}
    <div class="week">${plan.days.map((x, i) => {
      const dt = new Date(x.date);
      return `<button class="day ${i === sel ? 'on' : ''}" data-d="${i}" aria-pressed="${i === sel}"><span>${dt.toLocaleDateString('sk-SK', { weekday: 'short' })}</span><b>${dt.getDate()}</b><span>${Math.round(x.temp)}°</span></button>`;
    }).join('')}</div>
    <div class="pill-row" style="margin-top:14px" role="group" aria-label="Príležitosť v tento deň">${OCCASIONS.map((o) => `<button class="pill" data-occ="${o.id}" aria-pressed="${o.id === d.occasion}">${esc(o.label)}</button>`).join('')}</div>
    <div class="card" style="margin-top:12px">
      <div class="row between" style="margin-bottom:10px"><h2>${new Date(d.date).toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'numeric' })}</h2>
        <span class="badge">${Math.round(d.temp)} °C${d.code != null ? ' · ' + weatherLabel(d.code) : ''}</span></div>
      ${items.length ? outfitGrid(items) + `<div style="margin-top:10px">${chips(d.reasons || [])}</div>` : '<p class="muted">Na tento deň sa nedá nič poskladať. Pridaj viac kúskov.</p>'}
    </div>
    <div class="row gap" style="margin-top:12px">
      <button class="btn grow" id="alt">${icon('refresh', 18)} Iný návrh</button>
      ${d.date === todayISO() && items.length ? '<button class="btn primary grow" id="wear">Obliecť dnes</button>' : ''}
    </div>
    <button class="link-btn" id="all" style="margin-top:8px">Prepočítať celý týždeň</button>
  </div>`;

  root.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { sel = +b.dataset.d; draw2(root, plan); }));
  root.querySelectorAll('[data-occ]').forEach((b) => b.addEventListener('click', async () => { d.occasion = b.dataset.occ; await regenDay(plan, sel); draw2(root, plan); }));
  root.querySelector('#alt').onclick = async () => { await regenDay(plan, sel, true); draw2(root, plan); };
  root.querySelector('#wear')?.addEventListener('click', async () => { await store.wear(items); toast('Zapísané na dnes'); });
  root.querySelector('#all').onclick = async () => { const p = await build(plan); toast('Týždeň prepočítaný'); draw2(root, p); };
}

function draw2(root, plan) {
  root.querySelector('#pl').outerHTML = '<div id="pl"></div>';
  draw(root, plan);
}

async function regenDay(plan, i, different = false) {
  const d = plan.days[i];
  // nepoužívať hlavné kúsky z ostatných dní
  const others = plan.days.filter((_, j) => j !== i).flatMap((x) => x.ids || []).filter((id) => !['shoes', 'outer', 'accessory'].includes(store.item(id)?.cat));
  const exclude = different && d.ids ? [[...d.ids].sort().join(',')] : [];
  let res = generateOutfits(store.items, { temp: d.temp, rain: d.rain, occasion: d.occasion, now: new Date(d.date + 'T08:00:00').getTime() }, store.prefs, { count: 8, bannedItemIds: others, excludeKeys: exclude });
  if (!res.length) res = generateOutfits(store.items, { temp: d.temp, rain: d.rain, occasion: d.occasion }, store.prefs, { count: 8, excludeKeys: exclude });
  const pick = different ? res[Math.floor(Math.random() * Math.min(res.length, 4))] : res[0];
  Object.assign(d, pick ? { ids: pick.items.map((x) => x.id), reasons: pick.reasons, match: pick.match } : { ids: null, reasons: [] });
  await db.setKV('weekPlan', plan);
}
