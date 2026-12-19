// Funkcia 13: „Čo dokúpiť“ – hľadá diery v šatníku.
// Postup:
//   A) chýba niečo podstatné? (spodok, obuv, bunda na zimu, zimné doplnky, nepremokavá vec)
//   B) simulácia: skúsime do šatníka „virtuálne“ pridať neutrálny kúsok
//      (čierny, biely, béžový, tmavomodrý, sivý) a spočítame, s koľkými tvojimi
//      kúskami by ladil. Ten, ktorý pridá najviac nových kombinácií, odporučíme.

import { TYPE_BY_ID, CAT_LABEL, defaultsForType } from './taxonomy.js';
import { harmony, nameColor } from './colors.js';

const NEUTRALS = ['#1c1c1e', '#f7f7f5', '#d6c3a1', '#1f2a44', '#8e8e93'];
const CANDIDATE_TYPE = { top: 'tricko', bottom: 'nohavice', mid: 'sveter', shoes: 'tenisky', outer: 'bunda' };
const PARTNERS = { top: ['bottom', 'mid', 'outer'], bottom: ['top', 'mid', 'shoes'], mid: ['top', 'bottom', 'outer'], shoes: ['top', 'bottom', 'dress'], outer: ['top', 'mid', 'bottom', 'dress'] };

export function findGaps(wardrobe) {
  const out = [];
  const count = (cat) => wardrobe.filter((i) => i.cat === cat).length;
  const has = (pred) => wardrobe.some(pred);

  if (count('bottom') === 0 && count('dress') === 0)
    out.push({ cat: 'bottom', type: 'rifle', title: 'Nohavice alebo sukňa', why: 'Bez spodného kúsku sa nedá poskladať žiadny outfit.', priority: 10 });
  if (count('top') === 0 && count('dress') === 0)
    out.push({ cat: 'top', type: 'tricko', title: 'Tričko alebo košeľa', why: 'Bez vrchného kúsku sa nedá poskladať žiadny outfit.', priority: 10 });
  if (count('shoes') === 0)
    out.push({ cat: 'shoes', type: 'tenisky', title: 'Obuv', why: 'Do outfitu vždy patrí obuv. Zatiaľ žiadnu nemáš nafotenú.', priority: 9 });
  if (count('mid') === 0)
    out.push({ cat: 'mid', type: 'sveter', title: 'Sveter alebo mikina', why: 'Pod 10 °C appka dáva cez tričko sveter alebo mikinu. Zatiaľ žiadny nemáš.', priority: 8 });
  if (!has((i) => i.cat === 'outer' && (i.tempMin ?? 50) <= 0))
    out.push({ cat: 'outer', type: 'zimna-bunda', title: 'Zimná bunda alebo kabát', why: 'Pod 5 °C appka vyžaduje vrchnú vrstvu. Zatiaľ nemáš žiadnu na mráz.', priority: 7 });
  if (!has((i) => i.cat === 'shoes' && (i.tempMin ?? 50) <= 0))
    out.push({ cat: 'shoes', type: 'cizmy', title: 'Zimná obuv', why: 'Na mráz sa hodia čižmy alebo zateplené topánky.', priority: 6 });
  for (const t of ['ciapka', 'sal', 'rukavice'])
    if (!has((i) => i.type === t))
      out.push({ cat: 'accessory', type: t, title: TYPE_BY_ID[t].label, why: 'Zimný doplnok, ktorý appka pridá do outfitu pod 5 °C.', priority: 3 });
  if (!has((i) => i.waterproof))
    out.push({ cat: 'outer', type: 'prsiplast', title: 'Nepremokavá bunda', why: 'V daždivé dni appka uprednostňuje nepremokavé kúsky.', priority: 4 });

  // B) simulácia neutrálnych kúskov
  const clothes = wardrobe.filter((i) => i.cat !== 'accessory');
  if (clothes.length >= 2) {
    for (const cat of Object.keys(CANDIDATE_TYPE)) {
      let best = null;
      for (const hex of NEUTRALS) {
        const partners = clothes.filter((i) => PARTNERS[cat].includes(i.cat));
        const already = clothes.filter((i) => i.cat === cat && nameColor(i.colors?.[0] || '#888').name === nameColor(hex).name).length;
        if (already) continue;
        const gain = partners.filter((p) => harmony([hex, p.colors?.[0]]).score >= 0.5).length;
        if (!best || gain > best.gain) best = { hex, gain };
      }
      if (best && best.gain >= 2) {
        const typeId = CANDIDATE_TYPE[cat];
        const colorName = nameColor(best.hex).name;
        out.push({
          cat, type: typeId, colorHex: best.hex, colorName,
          title: `${TYPE_BY_ID[typeId].label} – ${colorName}`,
          why: `Hodil by sa k ${best.gain} tvojim kúskom (${CAT_LABEL[cat].toLowerCase()} v tejto farbe ešte nemáš).`,
          gain: best.gain,
          priority: 2 + Math.min(best.gain, 10) / 5 - count(cat) * 0.2,
        });
      }
    }
  }
  return out.sort((a, b) => b.priority - a.priority);
}

export { defaultsForType };
