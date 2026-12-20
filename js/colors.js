// Farby: pomenovanie farby po slovensky a hodnotenie, či farby spolu ladia.
// Čisté funkcie bez DOM.

export const PALETTE = [
  { name: 'čierna', hex: '#1c1c1e', neutral: true },
  { name: 'tmavosivá', hex: '#4a4a4f', neutral: true },
  { name: 'sivá', hex: '#8e8e93', neutral: true },
  { name: 'svetlosivá', hex: '#c7c7cc', neutral: true },
  { name: 'biela', hex: '#f7f7f5', neutral: true },
  { name: 'krémová', hex: '#efe6d2', neutral: true },
  { name: 'béžová', hex: '#d6c3a1', neutral: true },
  { name: 'hnedá', hex: '#7a5134', neutral: true },
  { name: 'ťavia', hex: '#b98c5a', neutral: true },
  { name: 'tmavomodrá', hex: '#1f2a44', neutral: true },
  { name: 'džínsová', hex: '#3f5a85', neutral: true },
  { name: 'modrá', hex: '#2f6fd6', neutral: false },
  { name: 'svetlomodrá', hex: '#a9c8ea', neutral: false },
  { name: 'tyrkysová', hex: '#2bb3b1', neutral: false },
  { name: 'zelená', hex: '#2f8f4e', neutral: false },
  { name: 'olivová', hex: '#6b6b3a', neutral: true },
  { name: 'khaki', hex: '#a39a6b', neutral: true },
  { name: 'mätová', hex: '#a8e0c8', neutral: false },
  { name: 'žltá', hex: '#f2c94c', neutral: false },
  { name: 'horčicová', hex: '#c99a2e', neutral: false },
  { name: 'oranžová', hex: '#ee7d2f', neutral: false },
  { name: 'červená', hex: '#d0312d', neutral: false },
  { name: 'bordová', hex: '#6e1f2b', neutral: false },
  { name: 'ružová', hex: '#f2a7c3', neutral: false },
  { name: 'fuchsiová', hex: '#c2287a', neutral: false },
  { name: 'fialová', hex: '#7b4fa0', neutral: false },
  { name: 'levanduľová', hex: '#c3b1e1', neutral: false },
  { name: 'zlatá', hex: '#c8a951', neutral: true },
  { name: 'strieborná', hex: '#b8bcc2', neutral: true },
];

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

// Jednoduchá vzdialenosť v priestore Lab (presnejšia pre ľudské oko než RGB)
function rgbToLab([r, g, b]) {
  const f = (c) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const g3 = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = g3(x); y = g3(y); z = g3(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function colorDistance(rgbA, rgbB) {
  const a = rgbToLab(rgbA), b = rgbToLab(rgbB);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const PALETTE_RGB = PALETTE.map((p) => ({ ...p, rgb: hexToRgb(p.hex) }));

export function nameColor(hex) {
  const rgb = hexToRgb(hex);
  let best = PALETTE_RGB[0], bestD = Infinity;
  for (const p of PALETTE_RGB) {
    const d = colorDistance(rgb, p.rgb);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { name: best.name, neutral: best.neutral, hex };
}

export function isNeutral(hex) {
  return nameColor(hex).neutral;
}

// Hodnotenie farebnej harmónie pre zoznam farieb (hex) celého outfitu.
// Vracia { score: -1..1, note } – note je ľudsky čitateľný dôvod.
// Pravidlá:
//  - neutrálne farby (čierna, biela, sivá, béžová, tmavomodrá, džínsová…) ladia so všetkým
//  - 0 výrazných farieb = bezpečné, mierne plus
//  - 1 výrazná farba (akcent) = najlepšie
//  - 2 výrazné farby: plus, ak sú doplnkové (oproti na farebnom kruhu) alebo príbuzné (blízko)
//  - 3+ výrazné farby = mínus (pôsobí to chaoticky)
export function harmony(hexes) {
  const accents = [];
  for (const hex of hexes) {
    if (!hex) continue;
    const n = nameColor(hex);
    if (!n.neutral) {
      const hsl = rgbToHsl(hexToRgb(hex));
      if (!accents.some((a) => Math.abs(hueDiff(a.h, hsl[0])) < 15 && a.name === n.name)) {
        accents.push({ h: hsl[0], name: n.name });
      }
    }
  }
  if (accents.length === 0) return { score: 0.5, note: 'Neutrálne farby, ktoré spolu vždy ladia' };
  if (accents.length === 1) return { score: 1, note: `Neutrálny základ + akcent (${accents[0].name})` };
  if (accents.length === 2) {
    const d = Math.abs(hueDiff(accents[0].h, accents[1].h));
    if (d <= 40) return { score: 0.8, note: `Príbuzné farby (${accents[0].name} + ${accents[1].name})` };
    if (d >= 150) return { score: 0.7, note: `Doplnkové farby (${accents[0].name} + ${accents[1].name})` };
    return { score: -0.3, note: `${accents[0].name} a ${accents[1].name} sa trochu bijú` };
  }
  return { score: -1, note: 'Priveľa výrazných farieb naraz' };
}

function hueDiff(a, b) {
  let d = ((b - a) % 360 + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

// Prísnejšia kontrola celého outfitu (všetky farby kúskov, aj vedľajšie – vzory, potlače).
// Vracia zoznam problémov; outfit s problémom appka ponúkne len vtedy, keď nič iné nevyjde.
//  - najviac 2 výrazné (nie neutrálne) farby
//  - 2 výrazné farby musia byť príbuzné alebo doplnkové, nie „biť sa“
//  - spolu najviac 4 rôzne farby (aj neutrálne), inak je outfit príliš pestrý
export function colorProblems(hexLists) {
  const all = new Map();
  const accents = [];
  for (const list of hexLists) for (const hex of list || []) {
    if (!hex) continue;
    const n = nameColor(hex);
    all.set(n.name, n);
    if (!n.neutral && !accents.some((a) => a.name === n.name)) accents.push({ name: n.name, h: rgbToHsl(hexToRgb(hex))[0] });
  }
  const out = [];
  if (accents.length > 2) out.push(`Priveľa výrazných farieb (${accents.map((a) => a.name).join(', ')})`);
  else if (accents.length === 2) {
    const d = Math.abs(hueDiff(accents[0].h, accents[1].h));
    if (d > 40 && d < 150) out.push(`${accents[0].name} a ${accents[1].name} sa bijú`);
  }
  if (all.size > 4) out.push('Príliš pestré – viac ako 4 farby');
  return out;
}
