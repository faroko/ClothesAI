// Spracovanie fotiek priamo v telefóne (offline, bez servera):
//  - zmenšenie fotky, aby nezaberala veľa miesta
//  - odstránenie pozadia (funguje najlepšie, keď kúsok fotíš na jednofarebnom podklade)
//  - zistenie hlavných farieb kúsku

import { rgbToHex, colorDistance } from './colors.js';

export async function fileToCanvas(file, maxSide = 1000) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  let src = bmp;
  if (!src) {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const w0 = src.width, h0 = src.height;
  const k = Math.min(1, maxSide / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function canvasToBlob(canvas, type = 'image/webp', q = 0.85) {
  return new Promise((res) => canvas.toBlob((b) => res(b), type, q));
}

export function scaleCanvas(canvas, maxSide) {
  const k = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(canvas.width * k)); c.height = Math.max(1, Math.round(canvas.height * k));
  c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
  return c;
}

// ---------- Odstránenie pozadia podľa farby (záložná metóda, keď AI model nie je k dispozícii) ----------
// Postup:
// 1. Zmenšíme obrázok na ~360 px kvôli rýchlosti.
// 2. Z okrajov fotky zistíme farbu pozadia (2–3 najčastejšie farby okraja).
// 3. „Zaplavíme“ obrázok od okrajov: pixel patrí pozadiu, ak je podobný farbe
//    pozadia a susedí s už nájdeným pozadím. Oblečenie v strede tak zostane.
// 4. Necháme len najväčší súvislý objekt (odstráni drobné šmuhy).
// 5. Zjemníme okraj masky a orežeme obrázok na rozmer kúsku.
// Ak výsledok nedáva zmysel (objekt je príliš malý/veľký), vrátime mask: null.
// Vracia { mask: Float32Array(w*h) 0..1, removed }
export function removeBackground(canvas, { tolerance: tolOverride } = {}) {
  const small = scaleCanvas(canvas, 360);
  const w = small.width, h = small.height;
  const px = small.getContext('2d').getImageData(0, 0, w, h).data;
  const rgbAt = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];

  // 2. farby okraja
  const border = [];
  for (let x = 0; x < w; x += 2) { border.push(x); border.push((h - 1) * w + x); }
  for (let y = 0; y < h; y += 2) { border.push(y * w); border.push(y * w + w - 1); }
  const bgColors = kmeans(border.map(rgbAt), 3).filter((c) => c.share > 0.12).map((c) => c.rgb);
  // tolerancia podľa toho, ako veľmi „šumí“ pozadie: hladký podklad = prísnejšie
  const spread = border.reduce((a, i) => a + Math.min(...bgColors.map((b) => colorDistance(rgbAt(i), b))), 0) / border.length;
  const tolerance = tolOverride ?? Math.max(9, Math.min(22, spread * 2.5 + 7));

  // 3. zaplavenie od okrajov
  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qh = 0, qt = 0;
  const nearBg = (rgb, tol) => bgColors.some((b) => colorDistance(rgb, b) < tol);
  for (const i of border) if (!bg[i] && nearBg(rgbAt(i), tolerance * 1.3)) { bg[i] = 1; queue[qt++] = i; }
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % w, y = (i / w) | 0;
    const here = rgbAt(i);
    const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const j of nb) {
      if (j < 0 || bg[j]) continue;
      const c = rgbAt(j);
      // podobné pozadiu, alebo plynulý prechod (tieň na podklade)
      if (nearBg(c, tolerance) || (colorDistance(c, here) < 3 && nearBg(c, tolerance * 1.4))) { bg[j] = 1; queue[qt++] = j; }
    }
  }

  // 4. najväčší objekt popredia
  const label = new Int32Array(w * h).fill(-1);
  let bestLabel = -1, bestSize = 0, sizes = [];
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || label[s] >= 0) continue;
    const id = sizes.length; let size = 0; qh = 0; qt = 0; queue[qt++] = s; label[s] = id;
    while (qh < qt) {
      const i = queue[qh++]; size++;
      const x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
        if (j >= 0 && !bg[j] && label[j] < 0) { label[j] = id; queue[qt++] = j; }
    }
    sizes.push(size);
    if (size > bestSize) { bestSize = size; bestLabel = id; }
  }
  const ratio = bestSize / (w * h);
  if (bestLabel < 0 || ratio < 0.03 || ratio > 0.95) return { mask: null, removed: false };

  // maska: hlavný objekt + väčšie časti (napr. dve topánky)
  const keep = new Set(sizes.map((s, id) => (s > bestSize * 0.25 ? id : -1)).filter((id) => id >= 0));
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mctx = mask.getContext('2d');
  const md = mctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) if (keep.has(label[i])) md.data[i * 4 + 3] = 255;
  mctx.putImageData(md, 0, 0);
  // 5. roztiahnutie masky na plnú veľkosť so zjemneným okrajom
  const big = document.createElement('canvas');
  big.width = canvas.width; big.height = canvas.height;
  const b = big.getContext('2d');
  b.filter = `blur(${Math.max(1, canvas.width / w * 0.7)}px)`;
  b.drawImage(mask, 0, 0, big.width, big.height);
  const bd = b.getImageData(0, 0, big.width, big.height).data;
  const out = new Float32Array(big.width * big.height);
  for (let i = 0; i < out.length; i++) out[i] = bd[i * 4 + 3] / 255;
  return { mask: out, removed: true };
}

// Použije masku (0..1 pre každý pixel) na fotku a oreže ju na rozmer kúsku
export function applyMask(canvas, mask) {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, W, H);
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const a = mask[i] < 0.2 ? 0 : mask[i]; // slabé zvyšky podkladu (tieň) zahodiť
    img.data[i * 4 + 3] = Math.round(a * 255);
    if (a > 0.5) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (maxX < 0) return canvas;
  const pad = 6;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(W - 1, maxX + pad); maxY = Math.min(H - 1, maxY + pad);
  const full = document.createElement('canvas');
  full.width = W; full.height = H;
  full.getContext('2d').putImageData(img, 0, 0);
  const crop = document.createElement('canvas');
  crop.width = maxX - minX + 1; crop.height = maxY - minY + 1;
  crop.getContext('2d').drawImage(full, minX, minY, crop.width, crop.height, 0, 0, crop.width, crop.height);
  return crop;
}

// ---------- Hlavné farby ----------
export function dominantColors(canvas, max = 3) {
  const small = scaleCanvas(canvas, 120);
  const d = small.getContext('2d').getImageData(0, 0, small.width, small.height).data;
  const pts = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) pts.push([d[i], d[i + 1], d[i + 2]]);
  if (!pts.length) return ['#888888'];
  return kmeans(pts, 4).filter((c) => c.share > 0.12).slice(0, max).map((c) => rgbToHex(c.rgb));
}

// jednoduché k-means zhlukovanie farieb; vracia zhluky zoradené podľa veľkosti
function kmeans(points, k, iters = 8) {
  if (points.length <= k) return points.map((p) => ({ rgb: p, share: 1 / points.length }));
  let centers = Array.from({ length: k }, (_, i) => points[Math.floor((i + 0.5) * points.length / k)].slice());
  let assign = new Array(points.length).fill(0);
  for (let it = 0; it < iters; it++) {
    for (let p = 0; p < points.length; p++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < k; c++) {
        const a = points[p], b = centers[c];
        const dd = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
        if (dd < bd) { bd = dd; best = c; }
      }
      assign[p] = best;
    }
    const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
    points.forEach((p, i) => { const s = sums[assign[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    centers = sums.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centers[i]));
  }
  const counts = new Array(k).fill(0);
  assign.forEach((a) => counts[a]++);
  return centers.map((c, i) => ({ rgb: c, share: counts[i] / points.length })).sort((a, b) => b.share - a.share);
}

// ---------- Otočenie o 90° ----------
// dir = 1 doprava (v smere hodinových ručičiek), -1 doľava
export function rotateCanvas(canvas, dir) {
  const c = document.createElement('canvas');
  c.width = canvas.height; c.height = canvas.width;
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.rotate((dir * Math.PI) / 2);
  g.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return c;
}

// rovnaké otočenie pre masku (pole W*H hodnôt 0–1)
export function rotateMask(mask, W, H, dir) {
  const out = new Float32Array(W * H); // nové rozmery: H × W
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = dir > 0 ? H - 1 - y : y;
    const ny = dir > 0 ? x : W - 1 - x;
    out[ny * H + nx] = mask[y * W + x];
  }
  return out;
}
