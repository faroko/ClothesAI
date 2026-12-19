// Nastavenia: poloha, rozpoznávanie, záloha do súboru
import { store } from '../store.js';
import { exportBackup, importBackup, db } from '../db.js';
import { searchCity, currentPosition } from '../weather.js';
import { PROVIDERS } from '../recognition/index.js';
import { OCCASIONS } from '../taxonomy.js';
import { esc, icon, toast, confirmSheet, todayISO } from '../ui.js';

export function render(root) {
  const s = store.settings;
  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="#/viac" aria-label="Späť">${icon('back')}</a><h1>Nastavenia</h1></div>

    <h3>Poloha pre počasie</h3>
    <div class="form">
      <div class="field"><span class="label">Aktuálne</span><b>${esc(s.location?.label || 'Automaticky podľa GPS')}</b></div>
      <div class="field"><label for="city">Nastaviť mesto</label><div class="row gap"><input id="city" type="search" placeholder="napr. Bratislava"><button class="btn small dark" id="find">Hľadať</button></div><div id="cities"></div></div>
      <div class="field row gap"><button class="btn small ghost" id="gps">Použiť GPS</button></div>
    </div>

    <h3>Návrhy</h3>
    <div class="form">
      <div class="field"><label for="occ">Príležitosť v pracovné dni (pre týždenný plán)</label><select id="occ">${OCCASIONS.map((o) => `<option value="${o.id}" ${o.id === (s.weekdayOccasion || 'casual') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>
      <div class="field"><label class="row gap" style="margin:0"><input type="checkbox" id="rb" ${s.removeBg !== false ? 'checked' : ''}> Automaticky odstraňovať pozadie z fotiek</label></div>
      <div class="field"><button class="link-btn" id="resetp">Zabudnúť, čo sa mi páčilo / nepáčilo</button></div>
    </div>

    <h3>Rozpoznávanie oblečenia</h3>
    <div class="form">${PROVIDERS.map((p) => `<div class="field"><label class="row gap" style="margin:0"><input type="radio" name="prov" value="${p.id}" ${p.id === (s.provider || 'offline') ? 'checked' : ''} ${p.available() ? '' : 'disabled'}> ${esc(p.label)}</label></div>`).join('')}</div>
    <p class="small muted">Offline rozpoznávanie beží priamo v telefóne. Cloudová AI je pripravená na neskoršie doplnenie.</p>

    <h3>Záloha</h3>
    <div class="card stack">
      <p class="small" style="margin:0">Všetky dáta sú len v tomto telefóne. Zálohu si ulož napríklad na Google Disk alebo do počítača. Keď vymeníš telefón alebo vymažeš dáta prehliadača, zo zálohy všetko obnovíš.</p>
      <button class="btn primary" id="exp">Uložiť zálohu do súboru</button>
      <label class="btn ghost">Obnoviť zo zálohy<input type="file" id="imp" accept="application/json,.json" hidden></label>
    </div>
    <button class="link-btn" id="wipe" style="color:#a3312d;margin-top:20px">Vymazať všetky dáta</button>
  </div>`;
  const $ = (q) => root.querySelector(q);

  $('#find').onclick = async () => {
    try {
      const list = await searchCity($('#city').value);
      $('#cities').innerHTML = `<div class="stack" style="margin-top:8px">${list.map((c, i) => `<button class="pill" data-ci="${i}">${esc(c.label)}</button>`).join('') || '<p class="small muted">Nič som nenašiel.</p>'}</div>`;
      $('#cities').querySelectorAll('[data-ci]').forEach((b) => b.onclick = async () => {
        const c = list[+b.dataset.ci];
        await store.saveSettings({ location: { lat: c.lat, lon: c.lon, label: c.label } });
        store.weather = null; toast('Poloha uložená'); render(root);
      });
    } catch { toast('Vyhľadávanie potrebuje internet.'); }
  };
  $('#gps').onclick = async () => {
    try { await currentPosition(); await store.saveSettings({ location: null }); store.weather = null; toast('Použijem GPS'); render(root); }
    catch { toast('Prístup k polohe je zakázaný. Nastav mesto ručne.'); }
  };
  $('#occ').onchange = (e) => store.saveSettings({ weekdayOccasion: e.target.value });
  $('#rb').onchange = (e) => store.saveSettings({ removeBg: e.target.checked });
  root.querySelectorAll('[name=prov]').forEach((r) => r.onchange = () => store.saveSettings({ provider: r.value }));
  $('#resetp').onclick = async () => { if (await confirmSheet('Vymazať naučené preferencie?', 'Vymazať')) { store.prefs = { pairs: {}, items: {} }; await db.setKV('prefs', store.prefs); toast('Hotovo'); } };
  $('#exp').onclick = async () => {
    const btn = $('#exp'); btn.disabled = true; btn.textContent = 'Pripravujem…';
    const blob = await exportBackup();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `clothesai-zaloha-${todayISO()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    btn.disabled = false; btn.textContent = 'Uložiť zálohu do súboru';
    toast('Záloha uložená');
  };
  $('#imp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!(await confirmSheet('Obnovenie prepíše aktuálny šatník dátami zo zálohy. Pokračovať?', 'Obnoviť'))) return;
    try { const n = await importBackup(f); await store.load(); toast(`Obnovených ${n} kúskov`); location.hash = '#/satnik'; }
    catch (err) { toast(err.message || 'Zálohu sa nepodarilo načítať'); }
  };
  $('#wipe').onclick = async () => {
    if (!(await confirmSheet('Naozaj vymazať celý šatník, outfity aj históriu? Toto sa nedá vrátiť.', 'Vymazať všetko'))) return;
    for (const st of ['items', 'outfits', 'wears', 'kv']) await db.clear(st);
    await store.load(); store.weather = null; toast('Všetko vymazané'); location.hash = '#/dnes';
  };
}
