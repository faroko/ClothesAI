// Obrazovka „Pridať / upraviť kúsok“
// Postup pri novom kúsku:
//  1. odfotíš alebo vyberieš fotku
//  2. fotka sa zmenší a (ak je zapnuté) odstráni sa pozadie
//  3. offline AI odhadne typ, farby, sezónu, štýl a formálnosť
//  4. ty to skontroluješ, prípadne opravíš (aj veľkosť na postave), a uložíš
//  5. pri uložení sa zapíše aj miera kúsku: pomer strán fotky + tvoja úprava dĺžky/šírky
import { store } from '../store.js';
import { TYPES, CATEGORIES, STYLES, SEASONS, TYPE_BY_ID, defaultsForType } from '../taxonomy.js';
import { nameColor } from '../colors.js';
import { fileToCanvas, removeBackground, applyMask, canvasToBlob, scaleCanvas, dominantColors, rotateCanvas, rotateMask } from '../imaging.js';
import { segment, maskCoverage } from '../segment.js';
import { editMask } from '../maskeditor.js';
import { analyze } from '../recognition/index.js';
import { esc, icon, imgURL, toast } from '../ui.js';
import { placeItem, fitScale, ADJUST } from '../fit.js';
import { CUTS } from '../engine.js';

let st = null;

export async function render(root, params) {
  const editing = params.id ? store.item(params.id) : null;
  st = {
    editing,
    item: editing ? structuredClone({ ...editing, imgFront: null, imgBack: null, thumb: null }) : { ...defaultsForType('tricko'), colors: ['#8e8e93'] },
    front: null, back: null, original: null, originalBack: null,
    frontUrl: editing ? imgURL(editing.imgFront) : '', backUrl: editing ? imgURL(editing.imgBack) : '',
    removeBg: store.settings.removeBg !== false,
    candidates: [], busy: false, analyzed: !!editing,
    aspect: editing?.fit?.aspect || null,
  };
  if (editing && !st.aspect && editing.imgFront) st.aspect = await measure(editing.imgFront);
  // pri úprave sa uložená fotka načíta ako originál, aby sa dala otočiť, vyrezať a dočistiť aj dodatočne
  if (editing?.imgFront) {
    st.original = await fileToCanvas(editing.imgFront, 2000).catch(() => null);
    if (st.original) { st.mask = alphaMask(st.original); st.removedFront = !!st.mask; }
  }
  draw(root);
  window.scrollTo(0, 0);
}

function draw(root) {
  const it = st.item;
  root.innerHTML = `<div class="page">
    <div class="back-head"><a class="icon-btn" href="${st.editing ? '#/kusok/' + st.editing.id : '#/satnik'}" aria-label="Späť">${icon('back')}</a><h1>${st.editing ? 'Upraviť kúsok' : 'Nový kúsok'}</h1></div>

    <div class="photo-box ${st.frontUrl && st.removeBg ? 'checker' : ''}">
      ${st.frontUrl ? `<img src="${st.frontUrl}" alt="Fotka kúsku">` : `<div class="ph-actions">
        <label class="btn dark" style="border-color:#6E7078">${icon('camera')} Odfotiť<input type="file" accept="image/*" capture="environment" data-photo="front" hidden></label>
        <label class="btn dark" style="border-color:#6E7078">${icon('image')} Z galérie<input type="file" accept="image/*" data-photo="front" hidden></label>
        <p class="small" style="width:100%;text-align:center;color:#cfd0d4;margin:6px 0 0">Tip: polož kúsok na jednofarebný podklad (posteľ, podlaha) a odfoť ho zhora.</p></div>`}
      ${st.frontUrl && st.removedFront ? `<span class="badge photo-badge">${icon('check', 14)} Pozadie odstránené</span>` : ''}
    </div>
    ${st.busy ? '<div class="progress" aria-label="Spracúvam"><div></div></div><p class="small muted">Vyrezávam kúsok a rozpoznávam ho… Prvýkrát to trvá dlhšie, sťahujú sa AI modely.</p>' : ''}
    ${st.frontUrl ? `<div class="row gap wrap" style="margin-top:10px">
      <label class="btn ghost small">${icon('camera', 18)} Odfotiť znova<input type="file" accept="image/*" capture="environment" data-photo="front" hidden></label>
      <label class="btn ghost small">${icon('image', 18)} Z galérie<input type="file" accept="image/*" data-photo="front" hidden></label>
      <button class="btn ghost small" type="button" data-rot="-1" data-side="front" aria-label="Otočiť doľava o 90°">${icon('rotl', 18)} 90°</button>
      <button class="btn ghost small" type="button" data-rot="1" data-side="front" aria-label="Otočiť doprava o 90°">${icon('rotr', 18)} 90°</button>
      ${st.original ? `<label class="btn ghost small"><input type="checkbox" id="rb" ${(st.editing ? st.removedFront : st.removeBg) ? 'checked' : ''}> Odstrániť pozadie</label>
      <button class="btn ghost small" id="fix" type="button">${icon('edit', 18)} Dočistiť ručne</button>` : ''}
    </div>` : ''}

    <h3>Fotka zozadu (nepovinné, pre 2D zobrazenie)</h3>
    <div class="row gap">
      ${st.backUrl ? `<img src="${st.backUrl}" alt="Fotka zozadu" style="width:72px;height:72px;object-fit:contain;background:#fff;border-radius:12px">` : ''}
      ${st.backUrl ? `<button class="btn ghost small" type="button" data-rot="-1" data-side="back" aria-label="Otočiť zadnú fotku doľava o 90°">${icon('rotl', 18)}</button>
      <button class="btn ghost small" type="button" data-rot="1" data-side="back" aria-label="Otočiť zadnú fotku doprava o 90°">${icon('rotr', 18)}</button>` : ''}
      <label class="btn ghost small">${icon('flip', 18)} ${st.backUrl ? 'Zmeniť' : 'Pridať'} zadnú fotku<input type="file" accept="image/*" capture="environment" data-photo="back" hidden></label>
    </div>

    ${st.analyzed || st.editing ? form(it) : ''}
  </div>`;

  root.querySelectorAll('[data-photo]').forEach((inp) => inp.addEventListener('change', (e) => onPhoto(root, e.target.files[0], inp.dataset.photo)));
  root.querySelector('#rb')?.addEventListener('change', async (e) => { st.removeBg = e.target.checked; await processFront(root, false); });
  root.querySelectorAll('[data-rot]').forEach((b) => b.addEventListener('click', () => rotate(root, b.dataset.side, +b.dataset.rot)));
  root.querySelector('#fix')?.addEventListener('click', async () => {
    collect(root);
    const m = await editMask(st.original, st.mask);
    if (!m) return;
    st.mask = m; st.removeBg = true; st.removedFront = true;
    st.front = applyMask(st.original, m);
    st.aspect = st.front.width / st.front.height;
    st.frontUrl = st.front.toDataURL('image/png');
    st.item.colors = dominantColors(st.front);
    draw(root);
  });
  if (st.analyzed || st.editing) bindForm(root);
}

function form(it) {
  const t = TYPE_BY_ID[it.type];
  return `
    <div class="ai-note">${icon('spark', 18)} ${st.editing ? 'Vlastnosti kúsku' : 'AI rozpoznala – skontroluj a uprav'}</div>
    ${st.candidates.length > 1 ? `<div class="chips" style="margin-bottom:10px">${st.candidates.slice(0, 4).map((c) => `<button class="pill" data-cand="${c.type}" aria-pressed="${c.type === it.type}">${esc(TYPE_BY_ID[c.type].label)} ${Math.round(c.p * 100)} %</button>`).join('')}</div>` : ''}
    <form class="form" id="f">
      <div class="field"><label for="type">Typ</label>
        <select id="type">${CATEGORIES.map((c) => `<optgroup label="${esc(c.label)}">${TYPES.filter((x) => x.cat === c.id).map((x) => `<option value="${x.id}" ${x.id === it.type ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      ${['top', 'mid', 'outer'].includes(TYPE_BY_ID[it.type]?.cat) ? `<div class="field"><span class="label">Dĺžka strihu</span><div class="toggle-group">${CUTS.map((c) => `<label><input type="radio" name="cut" value="${c.id}" ${(it.cut || 'bezna') === c.id ? 'checked' : ''}>${c.label}</label>`).join('')}</div>
        <p class="small muted" style="margin:4px 0 0">Appka nedá dlhšie tričko pod kratšiu mikinu.</p></div>` : ''}
      ${sizeField(it)}
      <div class="field"><label for="name">Názov (nepovinné)</label><input id="name" type="text" value="${esc(it.name || '')}" placeholder="${esc(t?.label || '')}"></div>
      <div class="field"><span class="label">Farby (prvá je hlavná)</span>
        <div class="swatches">${(it.colors || []).map((c, i) => `<span class="swatch" style="background:${c}" title="${esc(nameColor(c).name)}"><input type="color" value="${c}" data-ci="${i}" aria-label="Farba ${i + 1}: ${esc(nameColor(c).name)}"></span>`).join('')}
          <span class="small">${esc((it.colors || []).map((c) => nameColor(c).name).join(', '))}</span>
          ${(it.colors || []).length < 3 ? '<button type="button" class="link-btn" id="addc">+ farba</button>' : ''}
          ${(it.colors || []).length > 1 ? '<button type="button" class="link-btn" id="delc">– farba</button>' : ''}</div></div>
      <div class="field"><span class="label">Sezóna</span><div class="toggle-group">${SEASONS.map((s) => `<label><input type="checkbox" name="season" value="${s.id}" ${it.seasons?.includes(s.id) ? 'checked' : ''}>${s.label}</label>`).join('')}</div></div>
      <div class="field"><span class="label">Štýl</span><div class="toggle-group">${STYLES.map((s) => `<label><input type="checkbox" name="style" value="${s.id}" ${it.styles?.includes(s.id) ? 'checked' : ''}>${s.label}</label>`).join('')}</div></div>
      <div class="field"><label for="form">Formálnosť: <b id="fv">${it.formality}</b> z 5 <span class="muted">(1 = športové, 5 = oblek)</span></label><input id="form" type="range" min="1" max="5" value="${it.formality}" style="width:100%"></div>
      <div class="field"><span class="label">Hodí sa na teploty (°C)</span><div class="range-row"><input id="tmin" type="number" value="${it.tempMin}" aria-label="Od"> – <input id="tmax" type="number" value="${it.tempMax}" aria-label="Do"></div></div>
      <div class="field"><label class="row gap" style="margin:0"><input type="checkbox" id="wp" ${it.waterproof ? 'checked' : ''}> Nepremokavé</label></div>
      <div class="field"><label for="price">Cena v € (nepovinné, pre štatistiku „cena za nosenie“)</label><input id="price" type="number" inputmode="decimal" value="${it.price ?? ''}"></div>
      <div class="field"><label for="brand">Značka / poznámka</label><input id="brand" type="text" value="${esc(it.brand || '')}"></div>
    </form>
    <button class="btn primary block" id="save" style="margin-top:16px" ${st.busy ? 'disabled' : ''}>${st.editing ? 'Uložiť zmeny' : 'Uložiť do šatníka'}</button>`;
}

// Veľkosť na postave: náhľad kúsku v jednotných mierach + posuvníky dĺžky a šírky.
// Prerušovaný obrys = bežná miera pre tento typ (ako budú mať ostatné kúsky).
function sizeField(it) {
  if (!st.frontUrl || !st.aspect || !placeItem(it, st.aspect)) return '';
  const { kL, kW } = fitScale(it);
  const pct = (k) => Math.round(k * 100) + ' %';
  return `<div class="field"><span class="label">Veľkosť na postave</span>
    <div class="size-edit">
      <div class="stage mini" aria-hidden="true">${sizeLayers(it)}</div>
      <div class="size-ctrl">
        <label for="kl">Dĺžka: <b id="klv">${pct(kL)}</b></label>
        <input id="kl" type="range" min="${ADJUST.min}" max="${ADJUST.max}" step="${ADJUST.step}" value="${kL}">
        <label for="kw">Šírka: <b id="kwv">${pct(kW)}</b></label>
        <input id="kw" type="range" min="${ADJUST.min}" max="${ADJUST.max}" step="${ADJUST.step}" value="${kW}">
        <button type="button" class="link-btn" id="kreset">Bežná veľkosť</button>
        <p class="small muted" style="margin:6px 0 0">Prerušovaná čiara je bežná miera pre tento typ. Ak je kúsok kratší (crop top, krátka bunda) alebo dlhší, posuň ho.</p>
      </div>
    </div></div>`;
}
function sizeLayers(it) {
  const std = placeItem(it, st.aspect, { standard: true });
  const b = placeItem(it, st.aspect);
  const box = (x) => `top:${x.top}%;left:${x.left}%;width:${x.width}%;height:${x.height}%`;
  return `<div class="std-box" style="${box(std)}"></div><img class="layer" src="${st.frontUrl}" alt="" style="${box(b)}">`;
}

function bindForm(root) {
  const it = st.item;
  const $ = (s) => root.querySelector(s);
  const onSize = () => {
    it.fit = { ...(it.fit || {}), length: +$('#kl').value, width: +$('#kw').value };
    $('#klv').textContent = Math.round(it.fit.length * 100) + ' %';
    $('#kwv').textContent = Math.round(it.fit.width * 100) + ' %';
    root.querySelector('.stage.mini').innerHTML = sizeLayers(it);
  };
  $('#kl')?.addEventListener('input', onSize);
  $('#kw')?.addEventListener('input', onSize);
  $('#kreset')?.addEventListener('click', () => { $('#kl').value = 1; $('#kw').value = 1; onSize(); });
  $('#type').addEventListener('change', (e) => { applyType(e.target.value); draw(root); });
  root.querySelectorAll('[data-cand]').forEach((b) => b.addEventListener('click', () => { applyType(b.dataset.cand); draw(root); }));
  root.querySelectorAll('[data-ci]').forEach((inp) => inp.addEventListener('change', (e) => { it.colors[+inp.dataset.ci] = e.target.value; collect(root); draw(root); }));
  $('#addc')?.addEventListener('click', () => { collect(root); it.colors.push('#1c1c1e'); draw(root); });
  $('#delc')?.addEventListener('click', () => { collect(root); it.colors.pop(); draw(root); });
  $('#form').addEventListener('input', (e) => { $('#fv').textContent = e.target.value; });
  $('#save').addEventListener('click', () => save(root));
}

function applyType(typeId) {
  const keep = { name: st.item.name, colors: st.item.colors, price: st.item.price, brand: st.item.brand, fit: st.item.fit, cut: st.item.cut };
  st.item = { ...st.item, ...defaultsForType(typeId), ...keep };
}

function collect(root) {
  const $ = (s) => root.querySelector(s);
  if (!$('#f')) return;
  const it = st.item;
  it.name = $('#name').value.trim();
  it.seasons = [...root.querySelectorAll('[name=season]:checked')].map((x) => x.value);
  it.styles = [...root.querySelectorAll('[name=style]:checked')].map((x) => x.value);
  it.formality = +$('#form').value;
  const cut = root.querySelector('[name=cut]:checked');
  if (cut) it.cut = cut.value;
  it.tempMin = +$('#tmin').value; it.tempMax = +$('#tmax').value;
  it.waterproof = $('#wp').checked;
  it.price = $('#price').value ? +$('#price').value : null;
  it.brand = $('#brand').value.trim();
}

async function onPhoto(root, file, which) {
  if (!file) return;
  if (which === 'back') {
    st.originalBack = await fileToCanvas(file);
    const m = st.removeBg ? await cutout(st.originalBack) : null;
    st.back = m ? applyMask(st.originalBack, m) : st.originalBack;
    st.backUrl = st.back.toDataURL('image/png');
    st.aspectBack = st.back.width / st.back.height;
    collect(root); draw(root);
    return;
  }
  st.original = await fileToCanvas(file);
  await processFront(root, true);
}

async function processFront(root, runAI) {
  collect(root);
  st.busy = true; draw(root);
  await new Promise((r) => setTimeout(r, 30)); // nech sa stihne prekresliť
  st.mask = st.removeBg ? await cutout(st.original) : null;
  st.front = st.mask ? applyMask(st.original, st.mask) : st.original;
  st.removedFront = !!st.mask;
  st.aspect = st.front.width / st.front.height;
  st.frontUrl = st.front.toDataURL('image/png');
  if (st.removeBg && !st.mask) toast('Pozadie sa nepodarilo odstrániť. Skús „Dočistiť ručne“.');
  if (runAI && !st.editing) {
    const a = await analyze(st.front, store.settings.provider);
    st.candidates = a.candidates;
    const { candidates, confidence, provider, ...props } = a;
    st.item = { ...st.item, ...props };
    st.analyzed = true;
  } else if (runAI && st.editing) {
    st.item.colors = dominantColors(st.front);
  }
  st.busy = false; draw(root);
}

// Otočenie fotky o 90° (keď ju fotoaparát uloží nakrivo, napr. rukávy hore a dole).
// Otočí sa originál aj maska vyrezania, takže ručné dočistenie ďalej sedí.
async function rotate(root, side, dir) {
  collect(root);
  if (side === 'back') {
    if (!st.back) st.back = await fileToCanvas(st.editing.imgBack, 2000);
    st.back = rotateCanvas(st.back, dir);
    if (st.originalBack) st.originalBack = rotateCanvas(st.originalBack, dir);
    st.backUrl = st.back.toDataURL('image/png');
    st.aspectBack = st.back.width / st.back.height;
  } else {
    if (st.original) {
      if (st.mask) st.mask = rotateMask(st.mask, st.original.width, st.original.height, dir);
      st.original = rotateCanvas(st.original, dir);
    }
    if (!st.front) st.front = await fileToCanvas(st.editing.imgFront, 2000);
    st.front = rotateCanvas(st.front, dir);
    st.frontUrl = st.front.toDataURL('image/png');
    st.aspect = st.front.width / st.front.height;
  }
  draw(root);
}

// Vyrezanie kúsku: najprv AI model, keď zlyhá (alebo nie je stiahnutý), záložná metóda podľa farby
async function cutout(canvas0) {
  // priehľadné miesta (pri dodatočnej úprave už vyrezanej fotky) vyplniť bielou, aby ich model bral ako pozadie
  const canvas = document.createElement('canvas');
  canvas.width = canvas0.width; canvas.height = canvas0.height;
  const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(canvas0, 0, 0);
  try {
    const m = await segment(canvas);
    const cov = maskCoverage(m);
    if (cov > 0.02 && cov < 0.97) return m;
  } catch (e) {
    console.warn('AI vyrezanie nedostupné, použijem metódu podľa farby', e);
  }
  return removeBackground(canvas).mask;
}

async function save(root) {
  collect(root);
  if (!st.front && !st.editing) { toast('Najprv pridaj fotku.'); return; }
  const btn = root.querySelector('#save'); btn.disabled = true; btn.textContent = 'Ukladám…';
  const base = st.editing || {};
  const item = { ...base, ...st.item, cat: TYPE_BY_ID[st.item.type].cat };
  // pôvodné fotky ponecháme, ak sa nemenili
  item.imgFront = base.imgFront; item.thumb = base.thumb; item.imgBack = base.imgBack;
  if (st.front) {
    item.imgFront = await canvasToBlob(scaleCanvas(st.front, 900));
    item.thumb = await canvasToBlob(scaleCanvas(st.front, 300), 'image/webp', 0.8);
  }
  if (st.back) item.imgBack = await canvasToBlob(scaleCanvas(st.back, 900));
  // miera kúsku: pomer strán vyrezanej fotky (pre 2D zobrazenie) + úprava dĺžky/šírky
  item.fit = { ...(base.fit || {}), ...(st.item.fit || {}) };
  if (st.aspect) item.fit.aspect = st.aspect;
  if (st.aspectBack) item.fit.aspectBack = st.aspectBack;
  delete item.candidates;
  await store.saveItem(item);
  toast(st.editing ? 'Zmeny uložené' : 'Uložené do šatníka');
  if (st.editing) location.hash = '#/kusok/' + item.id;
  else render(root, { query: new URLSearchParams() }); // pripravené na ďalší kúsok
}

// pomer strán uloženej fotky (pri úprave starších kúskov bez uloženej miery)
function measure(blob) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im.naturalWidth / im.naturalHeight || 1);
    im.onerror = () => res(null);
    im.src = imgURL(blob);
  });
}

// maska z priehľadnosti uloženej fotky (null, ak fotka nemá vyrezané pozadie)
function alphaMask(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  const m = new Float32Array(canvas.width * canvas.height);
  let transparent = 0;
  for (let i = 0; i < m.length; i++) { m[i] = d[i * 4 + 3] / 255; if (m[i] < 0.5) transparent++; }
  return transparent > m.length * 0.01 ? m : null;
}
