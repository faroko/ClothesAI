// AI vyrezanie kúsku z fotky (offline v telefóne).
// Model U²-Net-p (4,5 MB, licencia Apache 2.0) hľadá „hlavný objekt“ na fotke,
// teda vec, na ktorú sa pozeráš. Na rozdiel od starej metódy nehľadá farbu
// pozadia, takže si poradí aj s dekou, vzorom či čelom postele.
// Beží cez ONNX Runtime Web (WebAssembly). Prvýkrát sa stiahne, potom je v cache.
//
// Postup:
//  1. fotku zmenšíme na 320×320 a normalizujeme farby (ako pri tréningu modelu)
//  2. model vráti mapu 320×320: pre každý bod pravdepodobnosť 0–1, že patrí kúsku
//  3. mapu roztiahneme na pôvodnú veľkosť a zjemníme okraje
//  4. necháme len najväčší súvislý objekt (zmiznú drobné šmuhy)
//  5. výsledok je maska (alfa kanál), ktorú sa dá potom ručne dočistiť štetcom

const SIZE = 320;
let sessionPromise = null;

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nepodarilo sa načítať ' + src));
    document.head.appendChild(s);
  });
}

async function getSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      await loadScript('./vendor/ort/ort.wasm.min.js');
      const ort = window.ort;
      ort.env.wasm.wasmPaths = new URL('./vendor/ort/', location.href).href;
      ort.env.wasm.numThreads = 1; // GitHub Pages nepovoľuje viac vlákien
      return ort.InferenceSession.create('./models/u2netp/u2netp.onnx', { executionProviders: ['wasm'] });
    })().catch((e) => { sessionPromise = null; throw e; });
  }
  return sessionPromise;
}

// Vráti masku ako Float32Array (w*h, hodnoty 0..1) v rozmere vstupného canvasu
export async function segment(canvas) {
  const session = await getSession();
  const ort = window.ort;
  const tmp = document.createElement('canvas');
  tmp.width = SIZE; tmp.height = SIZE;
  const tctx = tmp.getContext('2d');
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(canvas, 0, 0, SIZE, SIZE);
  const px = tctx.getImageData(0, 0, SIZE, SIZE).data;
  let max = 1;
  for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    for (let c = 0; c < 3; c++) input[c * SIZE * SIZE + p] = (px[i + c] / max - mean[c]) / std[c];
  }
  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) };
  const out = await session.run(feeds);
  const pred = out[session.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (const v of pred) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const range = hi - lo || 1;

  // mapa 320×320 -> canvas -> roztiahnuť na pôvodnú veľkosť (prehliadač vyhladí)
  const m = document.createElement('canvas');
  m.width = SIZE; m.height = SIZE;
  const mctx = m.getContext('2d');
  const md = mctx.createImageData(SIZE, SIZE);
  for (let p = 0; p < SIZE * SIZE; p++) {
    const v = Math.round(((pred[p] - lo) / range) * 255);
    md.data[p * 4] = md.data[p * 4 + 1] = md.data[p * 4 + 2] = v; md.data[p * 4 + 3] = 255;
  }
  mctx.putImageData(md, 0, 0);
  const W = canvas.width, H = canvas.height;
  const big = document.createElement('canvas');
  big.width = W; big.height = H;
  const bctx = big.getContext('2d');
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(m, 0, 0, W, H);
  const bd = bctx.getImageData(0, 0, W, H).data;
  const mask = new Float32Array(W * H);
  for (let p = 0; p < W * H; p++) {
    const v = bd[p * 4] / 255;
    // zjemnenie: pod 0,35 pozadie, nad 0,65 kúsok, medzi tým plynulý prechod
    const t = Math.min(1, Math.max(0, (v - 0.35) / 0.3));
    mask[p] = t * t * (3 - 2 * t);
  }
  keepLargest(mask, W, H);
  return mask;
}

// necháme najväčší objekt + objekty aspoň štvrtinovej veľkosti (dve topánky)
function keepLargest(mask, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  const queue = new Int32Array(w * h);
  const sizes = [];
  for (let s = 0; s < w * h; s++) {
    if (mask[s] < 0.5 || label[s] >= 0) continue;
    const id = sizes.length; let n = 0, qh = 0, qt = 0;
    queue[qt++] = s; label[s] = id;
    while (qh < qt) {
      const i = queue[qh++]; n++;
      const x = i % w, y = (i / w) | 0;
      if (x > 0 && label[i - 1] < 0 && mask[i - 1] >= 0.5) { label[i - 1] = id; queue[qt++] = i - 1; }
      if (x < w - 1 && label[i + 1] < 0 && mask[i + 1] >= 0.5) { label[i + 1] = id; queue[qt++] = i + 1; }
      if (y > 0 && label[i - w] < 0 && mask[i - w] >= 0.5) { label[i - w] = id; queue[qt++] = i - w; }
      if (y < h - 1 && label[i + w] < 0 && mask[i + w] >= 0.5) { label[i + w] = id; queue[qt++] = i + w; }
    }
    sizes.push(n);
  }
  if (!sizes.length) return;
  const best = Math.max(...sizes);
  for (let i = 0; i < w * h; i++) {
    const l = label[i];
    if (l >= 0 && sizes[l] < best * 0.25) mask[i] = 0;
  }
}

export function maskCoverage(mask) {
  let s = 0;
  for (let i = 0; i < mask.length; i++) s += mask[i];
  return s / mask.length;
}
