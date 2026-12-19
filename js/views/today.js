// Obrazovka „Dnešný outfit“
import { store } from '../store.js';
import { generateOutfits } from '../engine.js';
import { getWeather, weatherLabel } from '../weather.js';
import { OCCASIONS } from '../taxonomy.js';
import { esc, icon, outfitGrid, chips, toast, sheet, todayISO } from '../ui.js';

let suggestions = [];

export async function render(root) {
  const s = store.session;
  s.occasion = s.occasion || store.settings.occasion || 'casual';
  const dateStr = new Date().toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' });

  root.innerHTML = `<div class="page">
    <div class="page-head">
      <div><div class="sub">${esc(dateStr.charAt(0).toUpperCase() + dateStr.slice(1))}</div><h1>Dnešný outfit</h1></div>
      <button class="weather" id="wx" aria-label="Počasie, upraviť">${icon('sun', 18)}<span id="wx-t">…</span></button>
    </div>
    <div class="pill-row" role="group" aria-label="Príležitosť">
      ${OCCASIONS.map((o) => `<button class="pill" data-occ="${o.id}" aria-pressed="${o.id === s.occasion}">${esc(o.label)}</button>`).join('')}
    </div>
    <div id="out" style="margin-top:14px"><div class="card loading">Pozerám na počasie a skladám outfit…</div></div>
  </div>`;

  root.querySelectorAll('[data-occ]').forEach((b) => b.addEventListener('click', () => {
    s.occasion = b.dataset.occ; s.index = 0; s.skipped = [];
    root.querySelectorAll('[data-occ]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    compute(root);
  }));
  root.querySelector('#wx').addEventListener('click', () => weatherSheet(root));

  if (!store.weather || Date.now() - (store.weather.at || 0) > 3 * 3600e3) {
    store.weather = await getWeather(store.settings);
  }
  compute(root);
}

function ctxNow() {
  const w = store.weather;
  const manual = store.session.manualTemp;
  const today = w?.days?.find((d) => d.date === todayISO()) || w?.days?.[0];
  const temp = manual ?? (today ? today.temp : w?.current?.temp ?? 15);
  const rain = store.session.manualRain ?? (today?.rain || w?.current?.rain || false);
  return { temp, rain, code: today?.code ?? w?.current?.code, known: manual != null || !!w };
}

function compute(root) {
  const c = ctxNow();
  root.querySelector('#wx-t').textContent = c.known ? `${Math.round(c.temp)} °C${c.rain ? ' · dážď' : ''}` : 'zadaj teplotu';
  suggestions = generateOutfits(store.items, { temp: c.temp, rain: c.rain, occasion: store.session.occasion }, store.prefs, { count: 12, excludeKeys: store.session.skipped });
  store.session.index = 0;
  show(root);
}

function show(root) {
  const out = root.querySelector('#out');
  const c = ctxNow();
  const worn = store.wears.filter((w) => w.date === todayISO()).at(-1);

  if (!store.items.length) {
    out.innerHTML = `<div class="card empty">${icon('hanger', 40)}<p><b>Tvoj šatník je zatiaľ prázdny.</b><br>Odfoť pár kúskov: aspoň jeden vrch, jeden spodok a obuv. Potom ti appka začne skladať outfity.</p><a class="btn primary" href="#/pridat">${icon('camera')} Pridať prvý kúsok</a></div>`;
    return;
  }
  const o = suggestions[store.session.index];
  if (!o) {
    out.innerHTML = `<div class="card empty"><p><b>Na takéto počasie a príležitosť zatiaľ nemám čo poskladať.</b><br>Potrebujem aspoň vrch + spodok (alebo šaty) a obuv, ktoré sa hodia na ${Math.round(c.temp)} °C.</p>
      <a class="btn ghost" href="#/dokupit">Čo mi chýba?</a> <a class="btn primary" href="#/pridat">Pridať kúsok</a></div>`;
    return;
  }
  const fav = store.isFavorite(o.items.map((i) => i.id));
  out.innerHTML = `
    ${worn ? `<div class="hint" style="margin-bottom:12px">${icon('check', 16)} Dnes už máš zapísaný outfit. Ak sa prezliekaš, kľudne vyber nový.</div>` : ''}
    <div class="card">
      <div class="row between" style="margin-bottom:12px">
        <h2>${store.session.index === 0 ? 'Najlepší návrh' : `Návrh ${store.session.index + 1}`}</h2>
        <div class="row gap"><span class="badge">Zhoda ${o.match} %</span>
          <button class="icon-btn" id="fav" aria-label="${fav ? 'Odobrať z obľúbených' : 'Uložiť medzi obľúbené'}" aria-pressed="${!!fav}" style="color:var(--accent)">${icon('heart').replace('fill="none"', fav ? 'fill="currentColor"' : 'fill="none"')}</button></div>
      </div>
      ${outfitGrid(o.items)}
      <div style="margin-top:12px">${chips(o.reasons)}</div>
    </div>
    <div class="row gap" style="margin-top:14px">
      <button class="btn grow" id="next">${icon('refresh', 18)} Iný návrh</button>
      <button class="btn primary grow" id="wear" style="flex:1.4">Obliecť dnes</button>
    </div>
    <div class="feedback">
      <button id="like">${icon('up', 18)} Páči sa mi</button>
      <button id="dislike">${icon('down', 18)} Nie, toto nie</button>
      <a href="#/vyskusat?ids=${o.items.map((i) => i.id).join(',')}" class="link-btn" style="display:flex;align-items:center;gap:6px;text-decoration:none">${icon('person', 18)} 2D</a>
    </div>
    <p class="small muted" style="text-align:center">${c.known ? `Počasie: ${Math.round(c.temp)} °C${c.code != null ? ', ' + weatherLabel(c.code) : ''}${store.weather?.source === 'cache' ? ' (uložené, si offline)' : ''}` : 'Počasie neviem zistiť – ťukni hore na teplotu a zadaj ju ručne.'}</p>`;

  out.querySelector('#next').onclick = () => next(root);
  out.querySelector('#dislike').onclick = async () => {
    await store.feedback(o.items, -1);
    store.session.skipped.push(o.key);
    toast('Dobre, zapamätám si to.');
    next(root);
  };
  out.querySelector('#like').onclick = async () => { await store.feedback(o.items, 1); toast('Super, zapamätám si, čo sa ti páči.'); };
  out.querySelector('#wear').onclick = async () => {
    await store.wear(o.items);
    toast('Zapísané. Prajem pekný deň!');
    show(root);
  };
  out.querySelector('#fav').onclick = async () => {
    const f = store.isFavorite(o.items.map((i) => i.id));
    if (f) { await store.deleteOutfit(f.id); toast('Odobraté z obľúbených'); }
    else { await store.saveOutfit({ name: `Outfit ${new Date().toLocaleDateString('sk-SK')}`, itemIds: o.items.map((i) => i.id), occasion: store.session.occasion }); toast('Uložené medzi obľúbené'); }
    show(root);
  };
}

function next(root) {
  store.session.index++;
  if (store.session.index >= suggestions.length) {
    store.session.index = 0;
    toast('Toto boli všetky návrhy, idem znova od začiatku.');
  }
  show(root);
}

function weatherSheet(root) {
  const c = ctxNow();
  const s = sheet(`
    <p class="muted small">Teplotu zisťujem automaticky podľa polohy. Tu ju môžeš na dnes prepísať, napríklad keď ideš večer von.</p>
    <div class="field"><label for="mt">Teplota (°C)</label><input id="mt" type="number" inputmode="numeric" value="${Math.round(c.temp)}"></div>
    <div class="field"><label class="row gap"><input type="checkbox" id="mr" ${c.rain ? 'checked' : ''}> Bude pršať</label></div>
    <div class="row gap" style="margin-top:12px">
      <button class="btn ghost grow" id="auto">Automaticky</button>
      <button class="btn primary grow" id="ok">Použiť</button>
    </div>
    <p class="small muted">Polohu nastavíš v <a href="#/nastavenia">Nastaveniach</a>.</p>`, { title: 'Počasie na dnes' });
  s.el.querySelector('#ok').onclick = () => {
    store.session.manualTemp = Number(s.el.querySelector('#mt').value);
    store.session.manualRain = s.el.querySelector('#mr').checked;
    store.session.skipped = []; s.close(); compute(root);
  };
  s.el.querySelector('#auto').onclick = async () => {
    store.session.manualTemp = null; store.session.manualRain = null; store.weather = null; s.close();
    store.weather = await getWeather(store.settings); compute(root);
  };
}
