// Balenie na cestu: podľa predpovede v cieli navrhne outfit na každý deň a zoznam vecí
import { store } from '../store.js';
import { searchCity, forecast } from '../weather.js';
import { planWeek } from '../engine.js';
import { CATEGORIES } from '../taxonomy.js';
import { esc, icon, itemImg, itemName, outfitGrid, toast, todayISO } from '../ui.js';

let city = null;
let result = null;

export function render(root) {
  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/viac" aria-label="Späť">${icon('back')}</a><h1>Balenie na cestu</h1></div>
    <div class="form">
      <div class="field"><label for="c">Kam ideš?</label><div class="row gap"><input id="c" type="search" placeholder="napr. Viedeň" value="${esc(city?.label || '')}"><button class="btn small dark" id="find">Hľadať</button></div><div id="cities"></div></div>
      <div class="field"><label for="from">Od</label><input id="from" type="date" value="${todayISO(1)}" min="${todayISO()}" max="${todayISO(15)}" style="min-height:44px;width:100%;border:1px solid var(--line);border-radius:12px;padding:0 12px"></div>
      <div class="field"><label for="to">Do</label><input id="to" type="date" value="${todayISO(3)}" min="${todayISO()}" max="${todayISO(15)}" style="min-height:44px;width:100%;border:1px solid var(--line);border-radius:12px;padding:0 12px"></div>
      <div class="field"><label for="occ">Typ cesty</label><select id="occ"><option value="casual">Dovolenka / výlet</option><option value="work">Pracovná cesta</option><option value="sport">Hory / šport</option></select></div>
    </div>
    <p class="small muted">Predpoveď počasia je dostupná najviac 16 dní dopredu.</p>
    <button class="btn primary block" id="go">${icon('suitcase', 18)} Navrhnúť balenie</button>
    <div id="res" style="margin-top:16px"></div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  $('#find').onclick = async () => {
    try {
      const list = await searchCity($('#c').value);
      $('#cities').innerHTML = list.length ? `<div class="stack" style="margin-top:8px">${list.map((c, i) => `<button class="pill" data-ci="${i}" style="text-align:left">${esc(c.label)}</button>`).join('')}</div>` : '<p class="small muted">Nič som nenašiel.</p>';
      $('#cities').querySelectorAll('[data-ci]').forEach((b) => b.onclick = () => { city = list[+b.dataset.ci]; $('#c').value = city.label; $('#cities').innerHTML = ''; });
    } catch { toast('Vyhľadávanie potrebuje internet.'); }
  };
  $('#go').onclick = async () => {
    if (!city) { toast('Najprv vyhľadaj a vyber mesto.'); return; }
    const from = $('#from').value, to = $('#to').value;
    if (to < from) { toast('Dátum „do“ je pred „od“.'); return; }
    $('#res').innerHTML = '<div class="card loading">Pozerám predpoveď…</div>';
    try {
      const fc = await forecast(city.lat, city.lon, { start: from, end: to });
      const occ = $('#occ').value;
      const days = fc.days.map((d) => ({ ...d, time: Date.now() }));
      // na cestách sa kúsky opakujú – plán dovolí opakovanie, ak dôjdu nové
      const plan = planWeek(store.items.filter((i) => i.status !== 'laundry'), days, store.prefs, () => occ);
      result = { city, days: plan };
      showResult(root);
    } catch (e) { $('#res').innerHTML = `<div class="hint warn">${esc(e.message)}. Skontroluj internet a dátumy.</div>`; }
  };
  if (result) showResult(root);
}

function showResult(root) {
  const ids = new Set(result.days.flatMap((d) => d.outfit?.ids || []));
  const items = store.itemsByIds([...ids]);
  const tmin = Math.min(...result.days.map((d) => d.temp)), tmax = Math.max(...result.days.map((d) => d.temp));
  const rain = result.days.some((d) => d.rain);
  root.querySelector('#res').innerHTML = `
    <div class="card"><h2>Zbaľ ${items.length} kúskov</h2>
      <p class="small muted">${esc(result.city.name)}: ${Math.round(tmin)} až ${Math.round(tmax)} °C${rain ? ', počítaj s dažďom' : ''}.</p>
      ${CATEGORIES.map((c) => { const list = items.filter((i) => i.cat === c.id); return list.length ? `<div style="margin-top:10px"><b class="small">${esc(c.label)}</b>${list.map((i) => `<label class="row gap" style="min-height:44px"><input type="checkbox"> <span style="width:36px;height:36px;display:inline-flex">${itemImg(i)}</span> ${esc(itemName(i))}</label>`).join('')}</div>` : ''; }).join('')}
    </div>
    <h3>Outfit na každý deň</h3>
    ${result.days.map((d) => `<div class="card"><div class="row between" style="margin-bottom:8px"><b>${new Date(d.date).toLocaleDateString('sk-SK', { weekday: 'short', day: 'numeric', month: 'numeric' })}</b><span class="badge">${Math.round(d.temp)} °C${d.rain ? ' · dážď' : ''}</span></div>
      ${d.outfit ? outfitGrid(store.itemsByIds(d.outfit.ids), { small: true }) : '<p class="small muted">Nič sa nehodí, chýbajú kúsky na toto počasie.</p>'}</div>`).join('')}`;
}
