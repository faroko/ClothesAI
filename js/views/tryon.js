// Funkcia 15: 2D zobrazenie outfitu spredu a zozadu – len samotné kúsky, bez figuríny.
// Každá vrstva (tričko/tielko, sveter/mikina, bunda) má vlastný obrázok s nohavicami a topánkami.
// Každý kúsok sa umiestni a zväčší podľa tabuľky mier v js/fit.js,
// takže všetky nohavice sú rovnako dlhé, bunda je najširšia, topánky rovnako dlhé atď.
// Zozadu sa použije zadná fotka; ak chýba, zrkadlovo otočená predná.
import { store } from '../store.js';
import { placeItem, fitToWaist, HEM_K, FRONT_ONLY } from '../fit.js';
import { esc, icon, imgURL, itemName } from '../ui.js';

let side = 'front';

// Profil vyrezanej fotky: kde je naozaj kúsok (bez priehľadných a takmer priehľadných okrajov)
// a aká je jeho šírka v ľubovoľnom páse riadkov. Okraje vyrezaných fotiek často obsahujú
// slabý tieň z podkladu – ten sa ignoruje, aby kúsok sedel presne na svoje miesto.
const profiles = new Map();
function profile(blob) {
  if (profiles.has(blob)) return profiles.get(blob);
  const p = new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const W = 200, H = Math.max(1, Math.round(200 * im.naturalHeight / im.naturalWidth));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      const on = (x, y) => d[(y * W + x) * 4 + 3] > 128;
      const rows = new Array(H).fill(0), cols = new Array(W).fill(0);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { rows[y]++; cols[x]++; }
      const minR = Math.max(2, W * 0.02), minC = Math.max(2, H * 0.02); // ignoruj drobné škvrny
      let y0 = rows.findIndex((v) => v >= minR), y1 = H - 1 - [...rows].reverse().findIndex((v) => v >= minR);
      let x0 = cols.findIndex((v) => v >= minC), x1 = W - 1 - [...cols].reverse().findIndex((v) => v >= minC);
      if (y0 < 0 || x0 < 0) { y0 = 0; y1 = H - 1; x0 = 0; x1 = W - 1; }
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
      // čistá kópia fotky: takmer priehľadné zvyšky podkladu úplne zmizne
      const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
      const fc = document.createElement('canvas');
      fc.width = Math.round(im.naturalWidth * k); fc.height = Math.round(im.naturalHeight * k);
      const fg = fc.getContext('2d'); fg.drawImage(im, 0, 0, fc.width, fc.height);
      const fd = fg.getImageData(0, 0, fc.width, fc.height);
      for (let i = 3; i < fd.data.length; i += 4) if (fd.data[i] < 60) fd.data[i] = 0;
      fg.putImageData(fd, 0, 0);
      res({
        url: fc.toDataURL('image/png'),
        box: { x0: x0 / W, y0: y0 / H, w: cw / W, h: ch / H },
        aspect: (cw / ch) * (im.naturalWidth / W) / (im.naturalHeight / H),
        // šírka kúsku v páse riadkov from–to (0 = vrch kúsku, 1 = spodok), ako podiel šírky kúsku
        row(from, to, pct = 0.5) {
          const ws = [];
          for (let y = y0 + Math.floor(ch * from); y <= Math.min(y1, y0 + Math.floor(ch * to)); y++) {
            let l = -1, r = -1;
            for (let x = x0; x <= x1; x++) if (on(x, y)) { if (l < 0) l = x; r = x; }
            if (l >= 0) ws.push((r - l + 1) / cw);
          }
          ws.sort((m, n) => m - n);
          return ws.length ? ws[Math.min(ws.length - 1, Math.floor(ws.length * pct))] : null;
        },
      });
    };
    im.onerror = () => res(null);
    im.src = imgURL(blob);
  });
  profiles.set(blob, p);
  return p;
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
  const imgOf = (it) => (back && it.imgBack ? it.imgBack : it.imgFront);
  const prof = new Map(await Promise.all(visible.map(async (it) => [it.id, await profile(imgOf(it))])));
  const aspects = new Map(visible.map((it) => [it.id, prof.get(it.id)?.aspect || 1]));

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

  // šírka pásu nohavíc (v % plochy) – podľa nej sa prispôsobia vrchné kúsky
  const pants = base.find((it) => it.cat === 'bottom');
  let waistW = null;
  if (pants) {
    const pb = placeItem(pants, aspects.get(pants.id), { back });
    const wf = prof.get(pants.id)?.row(0, 0.12, 0.8);
    if (pb && wf) waistW = pb.width * wf;
  }
  const hems = new Map(visible.filter((it) => HEM_K[it.type]).map((it) => [it.id, prof.get(it.id)?.row(0.9, 0.98)]));
  const boxOf = (it) => {
    const b = placeItem(it, aspects.get(it.id), { back });
    return b && waistW && hems.get(it.id) ? fitToWaist(it, b, aspects.get(it.id), hems.get(it.id), waistW) : b;
  };

  const stage = (list) => list
    .map((it) => ({ it, box: boxOf(it) }))
    .filter((l) => l.box).sort((x, y) => x.box.z - y.box.z)
    .map(({ it, box }) => {
      const img = back ? it.imgBack || it.imgFront : it.imgFront;
      const flip = back && !it.imgBack ? 'transform:scaleX(-1);' : '';
      // obrázok sa natiahne tak, aby samotný kúsok (bez okrajov) vyplnil svoje miesto; okraje sa orežú
      const cb = prof.get(it.id)?.box || { x0: 0, y0: 0, w: 1, h: 1 };
      const x0 = flip ? 1 - cb.x0 - cb.w : cb.x0;
      return `<div class="layer-clip" style="top:${box.top}%;left:${box.left}%;width:${box.width}%;height:${box.height}%;z-index:${Math.round(box.z * 10)}">`
        + `<img src="${prof.get(it.id)?.url || imgURL(img)}" alt="" style="left:${(-x0 / cb.w) * 100}%;top:${(-cb.y0 / cb.h) * 100}%;width:${100 / cb.w}%;height:${100 / cb.h}%;${flip}"></div>`;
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
