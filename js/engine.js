// Motor na skladanie outfitov. Postupuje presne podľa stromu rozhodnutí
// z dokumentácie (docs/ARCHITEKTURA.md):
//   1. kontext (teplota, dážď, príležitosť)
//   2. vetva podľa teploty  -> či treba vrchnú vrstvu a zimné doplnky
//   3. vetva podľa príležitosti -> rozsah formálnosti a štýly
//   4. filter šatníka (sezóna/teplota, formálnosť, nie v práčke, nie nosené včera)
//   5. skladanie kombinácií: tričko + nohavice (alebo šaty), sveter/mikina,
//      bunda, topánky, doplnky (môže ich byť viac)
//   6. bodovanie (farby, štýl, tvoje lajky, ako dlho kúsok ležal)
//   7. zoradenie a vrátenie najlepších návrhov aj s dôvodmi
// Žiadny DOM – dá sa testovať v Node.

import { TYPE_BY_ID, OCCASION_BY_ID } from './taxonomy.js';
import { harmony, nameColor, colorProblems } from './colors.js';

export const DAY = 24 * 3600 * 1000;

export function tempBand(temp) {
  if (temp < 5) return 'cold';
  if (temp <= 18) return 'mild';
  return 'warm';
}

export function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function daysSince(iso, now) {
  if (!iso) return 999;
  return Math.floor((now - new Date(iso).getTime()) / DAY);
}

// Krok 4: filter jedného kúsku. Vracia true, ak sa hodí.
export function fitsContext(item, ctx, { strictFresh = true, layering = false } = {}) {
  if (item.status === 'laundry') return false;
  const t = ctx.temp;
  // tolerancia 3 °C na každú stranu, nech nie je appka príliš prísna;
  // tričko sa dá v zime nosiť pod sveter/bundu (vrstvenie), preto mu povolíme o 25 °C menej
  const lower = (item.tempMin ?? -50) - 3 - (layering && item.cat === 'top' ? 25 : 0);
  if (t < lower || t > (item.tempMax ?? 50) + 3) return false;
  const occ = OCCASION_BY_ID[ctx.occasion] || OCCASION_BY_ID.casual;
  const f = item.formality ?? 2;
  // doplnky majú voľnejšiu formálnosť, aby sa dali kombinovať
  const slack = item.cat === 'accessory' ? 2 : 1;
  if (f < occ.formality[0] - slack || f > occ.formality[1] + slack) return false;
  if (strictFresh && daysSince(item.lastWorn, ctx.now) < 1 && item.cat !== 'accessory') return false;
  return true;
}

// Skóre jedného kúsku bez ohľadu na ostatné (na predvýber kandidátov)
function itemScore(item, ctx, prefs) {
  const occ = OCCASION_BY_ID[ctx.occasion] || OCCASION_BY_ID.casual;
  let s = 0;
  if ((item.styles || []).some((st) => occ.styles.includes(st))) s += 1;
  const mid = (occ.formality[0] + occ.formality[1]) / 2;
  s -= Math.abs((item.formality ?? 2) - mid) * 0.3;
  s += Math.min(daysSince(item.lastWorn, ctx.now), 30) / 30; // dlho nenosené = plus
  s += (prefs.items?.[item.id] || 0) * 0.3;
  if (ctx.rain && (item.cat === 'shoes' || item.cat === 'outer')) s += item.waterproof ? 0.8 : -0.2;
  return s;
}

function topN(list, n, ctx, prefs) {
  return list
    .map((it) => ({ it, s: itemScore(it, ctx, prefs) + (ctx.rng ? ctx.rng() * 0.25 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((x) => x.it);
}

// Krok 2 + 5: aké časti outfit potrebuje
//   sveter/mikina: pod 10 °C povinne, 10–18 °C voliteľne, nad 18 °C nie
//   bunda:         pod 12 °C povinne, 12–18 °C alebo dážď voliteľne, inak nie
export function slotsForTemp(temp, rain) {
  const band = tempBand(temp);
  return {
    band,
    mid: temp < 10 ? 'required' : temp <= 18 ? 'optional' : 'none',
    outer: temp < 12 ? 'required' : temp <= 18 || rain ? 'optional' : 'none',
    warmAccessories: temp < 5,
  };
}

// farby, ktoré sa kontrolujú: všetko okrem šperkov (zlatá/strieborná ladí so všetkým)
const colorLists = (items) => items.filter((i) => i.cat !== 'accessory' || TYPE_BY_ID[i.type]?.role !== 'jewelry').map((i) => i.colors || []);

// Dĺžka strihu (tričko, sveter/mikina, bunda): kratšie / bežné / dlhšie
export const CUTS = [
  { id: 'kratka', label: 'Kratší (crop)' },
  { id: 'bezna', label: 'Bežný' },
  { id: 'dlha', label: 'Dlhší' },
];
const CUT_RANK = { kratka: 0, bezna: 1, dlha: 2 };

// Pravidlá pre vrstvu tričko + sveter/mikina:
//  1. tričko nesmie byť dlhšie ako mikina (inak trčí spod nej a neladí)
//  2. tričko a mikina spolu najviac 2 rôzne farby
//     (ak má jeden kúsok sám viac farieb, napr. vzor, nesmie ich druhý pridať)
// Vracia zoznam porušených pravidiel (prázdny = v poriadku).
export function layerProblems(top, mid) {
  if (!top || !mid || top.cat !== 'top') return [];
  const out = [];
  if ((CUT_RANK[top.cut] ?? 1) > (CUT_RANK[mid.cut] ?? 1)) out.push('Tričko je dlhšie ako mikina');
  const names = (it) => new Set((it.colors || []).map((c) => nameColor(c).name));
  const a = names(top), b = names(mid);
  const all = new Set([...a, ...b]);
  if (all.size > Math.max(2, a.size, b.size)) out.push('Tričko a mikina majú spolu viac ako 2 farby');
  return out;
}

const options = (mode, list) => (mode === 'required' ? (list.length ? list : [null]) : mode === 'optional' ? [null, ...list] : [null]);

// Krok 6: bodovanie celej kombinácie
export function scoreOutfit(items, ctx, prefs = {}) {
  const reasons = [];
  let score = 0;
  const occ = OCCASION_BY_ID[ctx.occasion] || OCCASION_BY_ID.casual;

  // farby – berieme hlavnú farbu oblečenia; šperky (zlatá/strieborná) neriešime
  const clothes = items.filter((i) => i.cat !== 'accessory' || TYPE_BY_ID[i.type]?.role !== 'jewelry');
  const h = harmony(clothes.map((i) => i.colors?.[0]));
  score += h.score * 3;
  reasons.push(h.note);
  const cp = colorProblems(colorLists(items));
  score -= 3 * cp.length;
  reasons.unshift(...cp.map((p) => '⚠ ' + p));

  // štýl – koľko kúskov zdieľa štýl príležitosti
  const styleHits = items.filter((i) => (i.styles || []).some((s) => occ.styles.includes(s))).length;
  score += (styleHits / items.length) * 1.5;
  if (styleHits / items.length >= 0.6) reasons.push(`Štýl sedí na: ${occ.label.toLowerCase()}`);

  // rozptyl formálnosti – tenisky k saku áno, ale nie úplne všetko naraz
  const fs = items.filter((i) => i.cat !== 'accessory').map((i) => i.formality ?? 2);
  const spread = Math.max(...fs) - Math.min(...fs);
  if (spread >= 3) { score -= 1; reasons.push('Mix formálneho a športového'); }

  // teplota – súčet „hrejivosti“ vs. potreba
  const warmth = items.reduce((a, i) => a + (TYPE_BY_ID[i.type]?.warmth ?? 1), 0);
  const need = ctx.temp < 0 ? 9 : ctx.temp < 5 ? 7 : ctx.temp < 12 ? 5 : ctx.temp < 18 ? 3 : 1;
  const diff = warmth - need;
  if (diff < -1) { score -= 1.2; reasons.push('Môže byť zima'); }
  else if (diff > 4 && ctx.temp > 15) { score -= 1; reasons.push('Môže byť teplo'); }
  else if (ctx.temp < 5) reasons.push(`${Math.round(ctx.temp)} °C → teplé vrstvy`);

  // dážď
  if (ctx.rain) {
    const wp = items.some((i) => i.waterproof);
    if (wp) { score += 0.6; reasons.push('Nepremokavý kúsok na dážď'); }
    else score -= 0.4;
  }

  // preferencie z páči/nepáči – páry kúskov
  let pairSum = 0;
  for (let a = 0; a < items.length; a++)
    for (let b = a + 1; b < items.length; b++) pairSum += prefs.pairs?.[pairKey(items[a].id, items[b].id)] || 0;
  score += Math.max(-3, Math.min(3, pairSum * 0.5));
  if (pairSum > 0) reasons.push('Podobné kombinácie sa ti páčili');
  if (pairSum < 0) reasons.push('Niečo podobné sa ti nepáčilo');

  // ako dlho kúsky ležali v skrini
  const stale = items.filter((i) => i.cat !== 'accessory').map((i) => daysSince(i.lastWorn, ctx.now));
  const avgStale = stale.reduce((a, b) => a + Math.min(b, 30), 0) / Math.max(stale.length, 1);
  score += avgStale / 30;
  const longest = Math.max(...stale);
  if (longest >= 14 && longest < 999) reasons.push(`Niečo nenosené ${longest} dní`);
  if (longest === 999) reasons.push('Obsahuje ešte nenosený kúsok');

  // pravidlá vrstvy tričko + mikina (dĺžka strihu, najviac 2 farby)
  const probs = layerProblems(items.find((i) => i.cat === 'top'), items.find((i) => i.cat === 'mid'));
  score -= 3 * probs.length;
  reasons.unshift(...probs.map((p) => '⚠ ' + p));

  return { score, reasons: [...new Set(reasons)].slice(0, 4) };
}

// Hlavná funkcia: vráti zoradené návrhy [{ items, score, reasons, key }]
export function generateOutfits(wardrobe, ctx, prefs = {}, opts = {}) {
  const c = { now: Date.now(), occasion: 'casual', ...ctx };
  const count = opts.count ?? 10;
  const exclude = new Set(opts.excludeKeys || []);
  const banned = new Set(opts.bannedItemIds || []);

  const layering = c.temp < 18 && wardrobe.some((i) => (i.cat === 'outer' || i.cat === 'mid') && fitsContext(i, c, { strictFresh: false }));
  let pool = wardrobe.filter((i) => !banned.has(i.id) && fitsContext(i, c, { layering }));
  // ak by po filtrovaní nezostalo dosť vecí, povolíme aj včera nosené
  const by = (list, cat) => list.filter((i) => i.cat === cat);
  if (by(pool, 'shoes').length === 0 || (by(pool, 'top').length === 0 && by(pool, 'dress').length === 0)) {
    pool = wardrobe.filter((i) => !banned.has(i.id) && fitsContext(i, c, { strictFresh: false, layering }));
  }

  const slots = slotsForTemp(c.temp, c.rain);
  const N = opts.perSlot ?? 6;
  const tops = topN(by(pool, 'top'), N, c, prefs);
  const bottoms = topN(by(pool, 'bottom'), N, c, prefs);
  const dresses = topN(by(pool, 'dress'), N, c, prefs);
  const shoes = topN(by(pool, 'shoes'), N, c, prefs);
  const outers = topN(by(pool, 'outer'), 4, c, prefs);
  const mids = topN(by(pool, 'mid'), 4, c, prefs);
  const acc = by(pool, 'accessory');

  const bases = [];
  for (const t of tops) for (const b of bottoms) bases.push([t, b]);
  for (const d of dresses) bases.push([d]);
  if (bases.length === 0 || shoes.length === 0) return [];

  const outerOptions = options(slots.outer, outers);
  const midOptions = options(slots.mid, mids);

  const results = [];
  const fallback = []; // kombinácie, ktoré porušia pravidlá vrstiev – len keď nič iné nevyjde
  for (const base of bases) {
    for (const sh of shoes) {
      for (const m of midOptions) {
        // sveter/mikina sa nosí cez tričko, nie cez šaty
        if (m && base.length === 1 && base[0].cat === 'dress' && m.type !== 'kardigan') continue;
        const broken0 = m ? layerProblems(base[0], m) : [];
        for (const o of outerOptions) {
          const items = [...base];
          if (m) items.push(m);
          if (o) items.push(o);
          items.push(sh);
          const broken = [...broken0, ...colorProblems(colorLists(items))];
          // doplnok, ktorý by pridal nesediacu farbu, vynecháme
          const okAcc = pickAccessories(items, acc, c, slots, prefs).filter((a) => broken.length || !colorProblems(colorLists([...items, a])).length);
          const withAcc = [...items, ...okAcc];
          const key = withAcc.map((i) => i.id).sort().join(',');
          if (exclude.has(key)) continue;
          const { score, reasons } = scoreOutfit(withAcc, c, prefs);
          (broken.length ? fallback : results).push({ items: withAcc, score, reasons, key });
        }
      }
    }
  }
  if (!results.length) results.push(...fallback);
  results.sort((a, b) => b.score - a.score);

  // rozmanitosť: ten istý vrch/šaty max 2× v zozname
  const used = new Map();
  const out = [];
  for (const r of results) {
    const head = r.items[0].id;
    if ((used.get(head) || 0) >= 2) continue;
    used.set(head, (used.get(head) || 0) + 1);
    out.push({ ...r, match: toPercent(r.score) });
    if (out.length >= count) break;
  }
  return out;
}

function toPercent(score) {
  // skóre ~ -4..7 prevedieme na 40–99 %
  return Math.max(40, Math.min(99, Math.round(60 + score * 6)));
}

// Doplnky: zimné podľa teploty, šperky/do vlasov podľa farby a príležitosti
export function pickAccessories(items, acc, ctx, slots, prefs = {}) {
  const chosen = [];
  const usedSlots = new Set();
  const byRole = (role) => acc.filter((a) => TYPE_BY_ID[a.type]?.role === role);
  const bestFor = (cands) => cands
    .map((a) => ({ a, s: itemScore(a, ctx, prefs) + harmony([...items, ...chosen, a].map((i) => i.colors?.[0])).score }))
    .sort((x, y) => y.s - x.s)[0]?.a;

  if (slots.warmAccessories) {
    for (const typeId of ['ciapka', 'sal', 'rukavice']) {
      const best = bestFor(byRole('warm').filter((a) => a.type === typeId));
      if (best) { chosen.push(best); usedSlots.add(TYPE_BY_ID[typeId].slot); }
    }
  }
  if (ctx.occasion !== 'sport') {
    // max 2 šperky z rôznych miest (krk, zápästie, uši)
    const jewels = byRole('jewelry');
    let n = 0;
    for (const j of [...jewels].sort((a, b) => itemScore(b, ctx, prefs) - itemScore(a, ctx, prefs))) {
      const slot = TYPE_BY_ID[j.type].slot;
      if (usedSlots.has(slot) || n >= 2) continue;
      chosen.push(j); usedSlots.add(slot); n++;
    }
    const hair = bestFor(byRole('hair'));
    if (hair && harmony([...items, hair].map((i) => i.colors?.[0])).score >= 0.5) chosen.push(hair);
  }
  // ostatné doplnky (opasok, kabelka, okuliare…) – jeden, ak ladí a sedí formálnosť
  const other = byRole('other').filter((a) => !usedSlots.has(TYPE_BY_ID[a.type].slot));
  const o = bestFor(other);
  if (o && harmony([...items, ...chosen, o].map((i) => i.colors?.[0])).score >= 0.5) chosen.push(o);
  return chosen;
}

// Učenie z páči/nepáči: upraví skóre párov aj jednotlivých kúskov
export function applyFeedback(prefs, items, delta) {
  const p = { pairs: { ...(prefs.pairs || {}) }, items: { ...(prefs.items || {}) } };
  for (let a = 0; a < items.length; a++) {
    p.items[items[a].id] = clamp((p.items[items[a].id] || 0) + delta * 0.5, -5, 5);
    for (let b = a + 1; b < items.length; b++) {
      const k = pairKey(items[a].id, items[b].id);
      p.pairs[k] = clamp((p.pairs[k] || 0) + delta, -5, 5);
    }
  }
  return p;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Týždenný plán: pre každý deň vygeneruje outfit a snaží sa neopakovať hlavné kúsky
export function planWeek(wardrobe, days, prefs = {}, occasionFor = () => 'casual') {
  const plan = [];
  const usedCount = new Map();
  for (const d of days) {
    const banned = [...usedCount.entries()].filter(([, n]) => n >= 1).map(([id]) => id);
    let res = generateOutfits(wardrobe, { temp: d.temp, rain: d.rain, occasion: occasionFor(d), now: d.time }, prefs, { count: 1, bannedItemIds: banned });
    if (!res.length) res = generateOutfits(wardrobe, { temp: d.temp, rain: d.rain, occasion: occasionFor(d), now: d.time }, prefs, { count: 1 });
    const o = res[0] || null;
    if (o) for (const i of o.items) if (i.cat !== 'accessory' && i.cat !== 'shoes' && i.cat !== 'outer' && i.cat !== 'mid') usedCount.set(i.id, (usedCount.get(i.id) || 0) + 1);
    plan.push({ date: d.date, temp: d.temp, rain: d.rain, outfit: o ? { ids: o.items.map((i) => i.id), reasons: o.reasons, match: o.match } : null });
  }
  return plan;
}

// Funkcia „Outfity ku kúsku“: vyberieš jeden kúsok a appka k nemu poskladá niekoľko rôznych lookov.
// Postup:
//  1. kúsok sa „pripne“ – v jeho kategórii sa použije iba on
//  2. outfity sa vyskladajú pre viac situácií (voľno, práca, večer, šport, teplejší a chladnejší deň)
//     pri teplotách, na ktoré sa kúsok hodí
//  3. z výsledkov sa vyberú tie najlepšie a čo najrozdielnejšie (ostatné kúsky sa čo najmenej opakujú)
export const LOOK_CONTEXTS = [
  { id: 'casual', label: 'Na každý deň', occasion: 'casual', dt: 0 },
  { id: 'work', label: 'Do práce / školy', occasion: 'work', dt: 0 },
  { id: 'evening', label: 'Večer von', occasion: 'evening', dt: 0 },
  { id: 'cold', label: 'Na chladnejší deň', occasion: 'casual', dt: -7 },
  { id: 'warm', label: 'Na teplejší deň', occasion: 'casual', dt: 6 },
  { id: 'sport', label: 'Športovo', occasion: 'sport', dt: 0 },
];

export function outfitsAround(wardrobe, item, prefs = {}, { count = 6, now = Date.now() } = {}) {
  const lo = item.tempMin ?? -5, hi = item.tempMax ?? 28;
  let base = Math.max(-5, Math.min(28, (lo + hi) / 2));
  // sveter/mikina a bunda sa objavia len v chladnejšom počasí
  if (item.cat === 'mid') base = Math.min(base, 9);
  if (item.cat === 'outer') base = Math.min(base, 8);
  const pinned = { ...item, status: 'clean', lastWorn: null };
  const pool = wardrobe.filter((i) => i.id !== item.id && (i.cat !== item.cat || item.cat === 'accessory'));
  if (item.cat === 'dress') pool.splice(0, pool.length, ...pool.filter((i) => i.cat !== 'top' && i.cat !== 'bottom'));
  if (item.cat === 'top' || item.cat === 'bottom') pool.splice(0, pool.length, ...pool.filter((i) => i.cat !== 'dress'));
  const all = [...pool, pinned];

  const found = [];
  const seen = new Set();
  for (const lc of LOOK_CONTEXTS) {
    const temp = Math.max(lo, Math.min(hi, base + lc.dt));
    const ctx = { temp, occasion: lc.occasion, now };
    let res = generateOutfits(all, ctx, prefs, { count: 40, perSlot: 8 });
    if (item.cat === 'accessory') res = res.map((o) => (o.items.some((x) => x.id === item.id) ? o : { ...o, items: [...o.items, pinned] }));
    for (const o of res) {
      if (!o.items.some((x) => x.id === item.id)) continue;
      const key = o.items.map((x) => x.id).sort().join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ ...o, key, look: lc });
    }
  }

  // výber: najprv po jednom z každej situácie, potom ostatné; trest za opakovanie tých istých kúskov
  const picked = [];
  const uses = new Map();
  const penalty = (o) => o.items.reduce((s, x) => s + (x.id === item.id ? 0 : (uses.get(x.id) || 0)), 0);
  const take = (o) => { picked.push(o); o.items.forEach((x) => uses.set(x.id, (uses.get(x.id) || 0) + 1)); };
  for (const lc of LOOK_CONTEXTS) {
    if (picked.length >= count) break;
    const cands = found.filter((o) => o.look.id === lc.id && !picked.includes(o));
    if (!cands.length) continue;
    cands.sort((a, b) => (b.score - penalty(b) * 1.5) - (a.score - penalty(a) * 1.5));
    if (penalty(cands[0]) >= cands[0].items.length - 1 && picked.length) continue; // úplne rovnaký look nechceme
    take(cands[0]);
  }
  while (picked.length < count) {
    const rest = found.filter((o) => !picked.includes(o));
    if (!rest.length) break;
    rest.sort((a, b) => (b.score - penalty(b) * 1.5) - (a.score - penalty(a) * 1.5));
    take(rest[0]);
  }
  return picked.map((o) => ({ ...o, items: o.items.map((x) => (x.id === item.id ? item : x)) }));
}
