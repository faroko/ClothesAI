// Offline rozpoznávanie priamo v telefóne.
// Používa model MobileNet v2 (TensorFlow.js), ktorý je uložený priamo v appke
// (priečinok models/). Po prvom načítaní funguje aj bez internetu.
//
// MobileNet pozná 1000 bežných vecí (ImageNet). Z nich vyberieme tie, ktoré sú
// oblečenie alebo doplnky, a priradíme ich k našim typom. Keď si model nie je istý,
// použijeme jednoduchý odhad podľa tvaru (pomer strán) a necháme výber na teba.

const MAP = [
  // [kľúčové slovo v názve triedy ImageNet, náš typ]
  ['jersey, T-shirt', 'tricko'], ['sweatshirt', 'mikina'], ['cardigan', 'kardigan'],
  ['jean, blue jean', 'rifle'], ['pajama', 'teplaky'], ['swimming trunks', 'kratase'],
  ['miniskirt', 'sukna'], ['overskirt', 'sukna'], ['hoopskirt', 'sukna'],
  ['gown', 'saty'], ['abaya', 'saty'], ['kimono', 'saty'], ['maillot', 'tielko'],
  ['trench coat', 'kabat'], ['fur coat', 'kabat'], ['lab coat', 'kabat'], ['cloak', 'kabat'],
  ['poncho', 'prsiplast'], ['suit, suit of clothes', 'sako'], ['bulletproof vest', 'vesta'],
  ['running shoe', 'tenisky'], ['Loafer', 'poltopanky'], ['clog', 'poltopanky'],
  ['cowboy boot', 'cizmy'], ['sandal', 'sandale'], ['sock', 'tenisky'],
  ['bonnet', 'ciapka'], ['ski mask', 'ciapka'], ['bathing cap', 'ciapka'], ['shower cap', 'ciapka'],
  ['cowboy hat', 'klobuk'], ['sombrero', 'klobuk'],
  ['stole', 'sal'], ['feather boa', 'sal'], ['wool', 'sal'],
  ['mitten', 'rukavice'],
  ['necklace', 'nahrdelnik'], ['chain', 'nahrdelnik'],
  ['digital watch', 'hodinky'], ['stopwatch', 'hodinky'],
  ['hair slide', 'masla'], ['bow tie', 'kravata'], ['Windsor tie', 'kravata'], ['bolo tie', 'kravata'],
  ['buckle', 'opasok'], ['purse', 'kabelka'], ['wallet', 'kabelka'], ['backpack', 'kabelka'], ['mailbag', 'kabelka'],
  ['sunglass', 'okuliare'],
];

let modelPromise = null;

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nepodarilo sa načítať ' + src));
    document.head.appendChild(s);
  });
}

export async function loadModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await loadScript('./vendor/tf.min.js');
      await loadScript('./vendor/mobilenet.min.js');
      return window.mobilenet.load({ version: 2, alpha: 1.0, modelUrl: './models/mobilenet_v2/model.json' });
    })().catch((e) => { modelPromise = null; throw e; });
  }
  return modelPromise;
}

// Odhad podľa tvaru, keď model nič nenájde
function shapeGuess(canvas) {
  const r = canvas.height / canvas.width;
  if (r > 1.6) return { type: 'nohavice', confidence: 0.2 };
  if (r < 0.65) return { type: 'tenisky', confidence: 0.2 };
  return { type: 'tricko', confidence: 0.15 };
}

export const offlineProvider = {
  id: 'offline',
  label: 'Offline (v telefóne)',
  available: () => true,
  // canvas = fotka bez pozadia. Vracia { type, confidence, candidates:[{type, p, label}] }
  async recognize(canvas) {
    try {
      const model = await loadModel();
      // na bielom pozadí rozpoznáva lepšie než na priehľadnom
      const bg = document.createElement('canvas');
      bg.width = canvas.width; bg.height = canvas.height;
      const g = bg.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, bg.width, bg.height); g.drawImage(canvas, 0, 0);
      const preds = await model.classify(bg, 20);
      const candidates = [];
      for (const p of preds) {
        const hit = MAP.find(([kw]) => p.className.includes(kw));
        if (hit && p.probability >= 0.02 && !candidates.some((c) => c.type === hit[1])) candidates.push({ type: hit[1], p: p.probability, label: p.className });
      }
      if (candidates.length && candidates[0].p > 0.03) return { type: candidates[0].type, confidence: candidates[0].p, candidates };
      return { ...shapeGuess(canvas), candidates };
    } catch (e) {
      console.warn('Offline model nedostupný, použijem odhad podľa tvaru', e);
      return { ...shapeGuess(canvas), candidates: [], error: e.message };
    }
  },
};
