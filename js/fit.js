// Miery kúskov na postave (proporcie) pre 2D zobrazenie.
// Fotky majú rôzne veľkosti, preto každý typ dostane pevnú „mieru“:
//   - kde na tele začína (napr. tričko od pliec, nohavice od pásu, topánky stoja na zemi)
//   - pevná dĺžka (všetky nohavice rovnako dlhé, všetky tričká približne rovnaké…)
//   - rozsah šírky (bunda je najširšia, tielko užšie…)
// Šírka sa dopočíta z pomeru strán vyrezanej fotky; ak by vyšla mimo rozsahu,
// obrázok sa jemne roztiahne/zúži, aby sedel na postavu.
//
// Všetky čísla sú v % plochy postavy (výška 620, šírka 340 jednotiek).
//   fix: 'h' = pevná dĺžka (výška), 'w' = pevná šírka (topánky, doplnky)
//   y: kde začína zhora (alebo yb: kde končí zdola, napr. topánky na zemi)
//   size: pevná dĺžka/šírka v %, range: povolený rozsah druhého rozmeru v %
//   cx: stred vodorovne v % (predvolene 50)

export const STAGE = { w: 340, h: 620 };

const T = (y, size, range, extra = {}) => ({ fix: 'h', y, size, range, ...extra });
const W = (y, size, range, extra = {}) => ({ fix: 'w', y, size, range, ...extra });

export const FIT = {
  // tričká: rovnaká dĺžka (od pliec po boky); tielko rovnako dlhé ako tričko
  tricko: T(15.5, 30, [46, 64]), tielko: T(15.5, 30, [30, 46]), polo: T(15.5, 30, [46, 64]),
  kosela: T(15.5, 32, [46, 66]), bluzka: T(15.5, 30, [44, 64]),
  // svetre a mikiny: o niečo dlhšie a širšie ako tričko
  sveter: T(15, 34, [52, 70]), mikina: T(14, 35, [52, 72]), rolak: T(14, 34, [50, 68]), kardigan: T(15, 36, [50, 70]),
  // bundy: najširšie
  bunda: T(14.5, 37, [62, 80]), 'zimna-bunda': T(14, 40, [66, 84]), kabat: T(14.5, 52, [62, 80]),
  sako: T(15, 36, [58, 76]), vesta: T(15.5, 34, [40, 58]), prsiplast: T(14.5, 50, [62, 80]),
  // nohavice: všetky rovnako dlhé (od pásu po členky)
  rifle: T(44, 47, [30, 44]), nohavice: T(44, 47, [30, 44]), teplaky: T(44, 47, [30, 46]),
  kratase: T(44, 18, [32, 46]), sukna: T(44, 24, [34, 52]),
  saty: T(15.5, 52, [40, 64]), overal: T(15.5, 76, [40, 60]),
  // topánky: všetky približne rovnako dlhé, stoja na zemi
  tenisky: W(null, 36, [5, 11], { yb: 96 }), poltopanky: W(null, 36, [5, 10], { yb: 96 }),
  lodicky: W(null, 34, [5, 11], { yb: 96 }), sandale: W(null, 34, [4, 9], { yb: 96 }),
  clenkove: W(null, 36, [7, 13], { yb: 96 }), cizmy: W(null, 36, [10, 20], { yb: 96 }),
  // doplnky
  ciapka: W(0.5, 22, [6, 13]), klobuk: W(0, 30, [6, 13]),
  sal: W(13, 32, [8, 22]), satka: W(14, 26, [6, 14]),
  rukavice: W(48, 16, [6, 12], { cx: 12 }),
  nahrdelnik: W(16.5, 18, [5, 14]), naramok: W(47, 8, [2, 5], { cx: 15 }), hodinky: W(47, 8, [2, 6], { cx: 85 }),
  nausnice: W(8.5, 26, [2, 5]), masla: W(2.5, 11, [3, 7], { cx: 61 }),
  opasok: W(43.5, 36, [2, 6]), kabelka: W(44, 22, [10, 20], { cx: 86 }),
  okuliare: W(7.5, 20, [3, 7]), kravata: T(17, 18, [5, 12]),
};

// poradie vrstiev (čím vyššie, tým bližšie k divákovi)
const Z = { bottom: 1, shoes: 2, top: 3, dress: 3, mid: 4, outer: 6, accessory: 8 };
const ZTYPE = { opasok: 4.5, kravata: 5, nahrdelnik: 7, sal: 7.5, rukavice: 9, naramok: 9, hodinky: 9, kabelka: 9, ciapka: 10, klobuk: 10, masla: 11, okuliare: 11, nausnice: 11 };

// Veľkosť kúsku sa dá po vyrezaní doladiť (posuvníky „Dĺžka“ a „Šírka“ v úprave kúsku).
// Ukladá sa do item.fit.length a item.fit.width ako násobok bežnej miery (1 = bežná).
export const ADJUST = { min: 0.7, max: 1.4, step: 0.05 };
const OLD_LENGTHS = { kratka: 0.85, bezna: 1, dlha: 1.18 }; // staršie uloženie dĺžky

export function fitScale(item) {
  const l = item.fit?.length;
  const CUT_K = { kratka: 0.85, dlha: 1.15 }; // dĺžka strihu, ak si dĺžku neposúval ručne
  const kL = typeof l === 'number' ? l : OLD_LENGTHS[l] ?? CUT_K[item.cut] ?? 1;
  const kW = typeof item.fit?.width === 'number' ? item.fit.width : 1;
  return { kL, kW };
}

// Vypočíta umiestnenie kúsku na postave. aspect = šírka/výška vyrezanej fotky.
// Vracia { top, left, width, height, z } v % plochy postavy.
// standard: true = bez úprav používateľa (pre prerušovaný obrys „bežnej miery“)
export function placeItem(item, aspect, { back = false, standard = false } = {}) {
  const f = FIT[item.type];
  if (!f) return null;
  const { kL, kW } = standard ? { kL: 1, kW: 1 } : fitScale(item);
  const ratio = STAGE.h / STAGE.w; // prevod % výšky na % šírky
  let width, height;
  if (f.fix === 'h') {
    height = f.size * kL;
    width = clamp(f.size * ratio * aspect, f.range[0], f.range[1]) * kW;
  } else {
    width = f.size * kW;
    height = clamp((f.size / ratio) / aspect, f.range[0], f.range[1]) * kL;
  }
  let cx = f.cx ?? 50;
  if (back && cx !== 50) cx = 100 - cx; // zozadu je ľavá a pravá strana prehodená
  const top = f.yb != null ? f.yb - height : f.y;
  const z = ZTYPE[item.type] ?? Z[item.cat] ?? 5;
  return { top, left: cx - width / 2, width, height, z };
}

// Šírka vrchných kúskov podľa pásu nohavíc:
// spodný okraj (lem) vrchu má byť široký ako pás nohavíc krát tento koeficient.
// Tričko a tielko nie sú širšie ako pás, svetre a mikiny mierne širšie, bundy viac.
export const HEM_K = {
  tielko: 1, tricko: 1, polo: 1, bluzka: 1, kosela: 1.03,
  sveter: 1.1, rolak: 1.08, mikina: 1.1, kardigan: 1.1, vesta: 1.08,
  bunda: 1.2, sako: 1.18, 'zimna-bunda': 1.28, kabat: 1.22, prsiplast: 1.22,
};

// Prispôsobí vrchný kúsok šírke pásu nohavíc.
// box = umiestnenie z placeItem, hemFrac = šírka lemu ako podiel šírky fotky,
// waistW = šírka pásu nohavíc v % plochy.
// Kúsok sa zväčší rovnomerne (šírka aj dĺžka v rovnakom pomere, nedeformuje sa)
// a jeho spodok sa ukotví pri páse nohavíc: tričko končí tesne pod pásom,
// mikina a sveter pás zakrývajú, bunda siaha nižšie.
export function fitToWaist(item, box, aspect, hemFrac, waistW) {
  const k = HEM_K[item.type];
  const f = FIT[item.type];
  if (!k || !f || !hemFrac || !waistW) return box;
  const { kL, kW } = fitScale(item);
  const width = ((waistW * k) / hemFrac) * kW;
  const height = ((width * STAGE.w) / STAGE.h / aspect) * kL; // pomer strán fotky zostáva
  const bottom = f.y + f.size; // kde má kúsok končiť (vzhľadom na pás nohavíc vo výške 44 %)
  const cx = box.left + box.width / 2;
  return { ...box, width, height, left: cx - width / 2, top: Math.max(1, bottom - height) };
}

// zozadu sa nezobrazujú veci, ktoré sú len vpredu
export const FRONT_ONLY = new Set(['okuliare', 'kravata', 'nahrdelnik', 'nausnice']);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
