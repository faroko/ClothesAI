// Typy oblečenia a doplnkov. Čisté dáta, bez DOM – používa ich aj engine aj testy.

// cat: hlavná kategória pre skladanie outfitu (časti outfitu v tomto poradí)
//   top = tričko/košeľa, bottom = nohavice/sukňa, mid = sveter alebo mikina, dress = šaty/overal (nahrádza vrch+spodok),
//   outer = vrchná vrstva, shoes = obuv, accessory = doplnok
// role (len doplnky): warm = proti zime, jewelry = šperky, hair = do vlasov, other = ostatné
// warmth: 0–3, ako veľmi kúsok hreje (pomáha pri odhade teploty)
export const TYPES = [
  // vrch (tričko, košeľa…)
  { id: 'tricko', label: 'Tričko', cat: 'top', warmth: 0, temp: [15, 40], formality: 1 },
  { id: 'tielko', label: 'Tielko / top', cat: 'top', warmth: 0, temp: [20, 40], formality: 1 },
  { id: 'kosela', label: 'Košeľa', cat: 'top', warmth: 1, temp: [10, 30], formality: 3 },
  { id: 'bluzka', label: 'Blúzka', cat: 'top', warmth: 1, temp: [12, 32], formality: 3 },
  { id: 'polo', label: 'Polokošeľa', cat: 'top', warmth: 0, temp: [16, 35], formality: 2 },
  // stredná vrstva: sveter alebo mikina
  { id: 'rolak', label: 'Rolák', cat: 'mid', warmth: 2, temp: [-10, 14], formality: 2 },
  { id: 'sveter', label: 'Sveter', cat: 'mid', warmth: 2, temp: [-15, 14], formality: 2 },
  { id: 'mikina', label: 'Mikina', cat: 'mid', warmth: 2, temp: [-5, 17], formality: 1 },
  { id: 'kardigan', label: 'Kardigán', cat: 'mid', warmth: 1, temp: [5, 20], formality: 2 },
  // spodok
  { id: 'rifle', label: 'Rifle', cat: 'bottom', warmth: 1, temp: [-15, 26], formality: 2 },
  { id: 'nohavice', label: 'Nohavice', cat: 'bottom', warmth: 1, temp: [-10, 26], formality: 3 },
  { id: 'teplaky', label: 'Tepláky / legíny', cat: 'bottom', warmth: 1, temp: [-5, 24], formality: 1 },
  { id: 'kratase', label: 'Kraťasy', cat: 'bottom', warmth: 0, temp: [20, 40], formality: 1 },
  { id: 'sukna', label: 'Sukňa', cat: 'bottom', warmth: 0, temp: [12, 38], formality: 3 },
  // celé
  { id: 'saty', label: 'Šaty', cat: 'dress', warmth: 0, temp: [16, 38], formality: 3 },
  { id: 'overal', label: 'Overal', cat: 'dress', warmth: 1, temp: [10, 30], formality: 2 },
  // vrchná vrstva
  { id: 'kabat', label: 'Kabát', cat: 'outer', warmth: 3, temp: [-20, 8], formality: 3 },
  { id: 'zimna-bunda', label: 'Zimná bunda', cat: 'outer', warmth: 3, temp: [-25, 6], formality: 1 },
  { id: 'bunda', label: 'Bunda', cat: 'outer', warmth: 2, temp: [0, 16], formality: 2 },
  { id: 'sako', label: 'Sako', cat: 'outer', warmth: 1, temp: [8, 22], formality: 4 },
  { id: 'vesta', label: 'Vesta', cat: 'outer', warmth: 1, temp: [5, 18], formality: 2 },
  { id: 'prsiplast', label: 'Pršiplášť', cat: 'outer', warmth: 1, temp: [5, 22], formality: 2, waterproof: true },
  // obuv
  { id: 'tenisky', label: 'Tenisky', cat: 'shoes', warmth: 1, temp: [5, 35], formality: 1 },
  { id: 'poltopanky', label: 'Poltopánky', cat: 'shoes', warmth: 1, temp: [0, 30], formality: 4 },
  { id: 'cizmy', label: 'Čižmy', cat: 'shoes', warmth: 3, temp: [-25, 10], formality: 2 },
  { id: 'clenkove', label: 'Členkové topánky', cat: 'shoes', warmth: 2, temp: [-10, 16], formality: 3 },
  { id: 'lodicky', label: 'Lodičky', cat: 'shoes', warmth: 0, temp: [10, 32], formality: 4 },
  { id: 'sandale', label: 'Sandále', cat: 'shoes', warmth: 0, temp: [20, 40], formality: 1 },
  // doplnky
  { id: 'ciapka', label: 'Čiapka', cat: 'accessory', role: 'warm', slot: 'head', warmth: 2, temp: [-25, 8], formality: 1 },
  { id: 'klobuk', label: 'Klobúk / šiltovka', cat: 'accessory', role: 'other', slot: 'head', warmth: 0, temp: [12, 40], formality: 2 },
  { id: 'sal', label: 'Šál', cat: 'accessory', role: 'warm', slot: 'neck', warmth: 2, temp: [-25, 10], formality: 2 },
  { id: 'satka', label: 'Šatka', cat: 'accessory', role: 'other', slot: 'neck', warmth: 0, temp: [8, 30], formality: 3 },
  { id: 'rukavice', label: 'Rukavice', cat: 'accessory', role: 'warm', slot: 'hands', warmth: 2, temp: [-25, 5], formality: 1 },
  { id: 'nahrdelnik', label: 'Náhrdelník', cat: 'accessory', role: 'jewelry', slot: 'neckJewel', warmth: 0, temp: [-30, 45], formality: 3 },
  { id: 'naramok', label: 'Náramok', cat: 'accessory', role: 'jewelry', slot: 'wrist', warmth: 0, temp: [-30, 45], formality: 2 },
  { id: 'nausnice', label: 'Náušnice', cat: 'accessory', role: 'jewelry', slot: 'ears', warmth: 0, temp: [-30, 45], formality: 3 },
  { id: 'hodinky', label: 'Hodinky', cat: 'accessory', role: 'jewelry', slot: 'wrist', warmth: 0, temp: [-30, 45], formality: 3 },
  { id: 'masla', label: 'Mašľa / spona', cat: 'accessory', role: 'hair', slot: 'hair', warmth: 0, temp: [-30, 45], formality: 2 },
  { id: 'opasok', label: 'Opasok', cat: 'accessory', role: 'other', slot: 'waist', warmth: 0, temp: [-30, 45], formality: 3 },
  { id: 'kabelka', label: 'Kabelka / taška', cat: 'accessory', role: 'other', slot: 'bag', warmth: 0, temp: [-30, 45], formality: 3 },
  { id: 'okuliare', label: 'Slnečné okuliare', cat: 'accessory', role: 'other', slot: 'eyes', warmth: 0, temp: [15, 45], formality: 2 },
  { id: 'kravata', label: 'Kravata / motýlik', cat: 'accessory', role: 'other', slot: 'tie', warmth: 0, temp: [-30, 45], formality: 5 },
];

export const TYPE_BY_ID = Object.fromEntries(TYPES.map((t) => [t.id, t]));

export const CATEGORIES = [
  { id: 'top', label: 'Tričká a košele', slot: 'Tričko' },
  { id: 'bottom', label: 'Nohavice a sukne', slot: 'Nohavice' },
  { id: 'mid', label: 'Svetre a mikiny', slot: 'Sveter / mikina' },
  { id: 'outer', label: 'Bundy a kabáty', slot: 'Bunda' },
  { id: 'shoes', label: 'Topánky', slot: 'Topánky' },
  { id: 'accessory', label: 'Doplnky', slot: 'Doplnky' },
  { id: 'dress', label: 'Šaty a overaly', slot: 'Šaty' },
];
export const SLOT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.slot]));
// poradie častí outfitu pri zobrazení
export const CAT_ORDER = ['top', 'dress', 'bottom', 'mid', 'outer', 'shoes', 'accessory'];
export const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

export const STYLES = [
  { id: 'casual', label: 'Casual' },
  { id: 'elegant', label: 'Elegantný' },
  { id: 'business', label: 'Pracovný' },
  { id: 'sport', label: 'Športový' },
  { id: 'street', label: 'Street' },
];
export const STYLE_LABEL = Object.fromEntries(STYLES.map((s) => [s.id, s.label]));

export const SEASONS = [
  { id: 'jar', label: 'Jar' },
  { id: 'leto', label: 'Leto' },
  { id: 'jesen', label: 'Jeseň' },
  { id: 'zima', label: 'Zima' },
];

export const OCCASIONS = [
  { id: 'casual', label: 'Voľno', formality: [1, 3], styles: ['casual', 'street'] },
  { id: 'work', label: 'Práca / stretnutie', formality: [3, 5], styles: ['business', 'elegant'] },
  { id: 'sport', label: 'Šport / výlet', formality: [1, 2], styles: ['sport', 'casual'] },
  { id: 'evening', label: 'Večer von', formality: [3, 5], styles: ['elegant', 'street'] },
];
export const OCCASION_BY_ID = Object.fromEntries(OCCASIONS.map((o) => [o.id, o]));

// Predvolené hodnoty pre nový kúsok podľa typu
export function defaultsForType(typeId) {
  const t = TYPE_BY_ID[typeId] || TYPE_BY_ID.tricko;
  const seasons = [];
  if (t.temp[0] <= 5) seasons.push('zima');
  if (t.temp[0] <= 15 && t.temp[1] >= 8) seasons.push('jar', 'jesen');
  if (t.temp[1] >= 22) seasons.push('leto');
  const styles = t.formality >= 4 ? ['business', 'elegant'] : t.formality === 3 ? ['casual', 'elegant'] : ['casual'];
  return {
    type: t.id,
    cat: t.cat,
    formality: t.formality,
    tempMin: t.temp[0],
    tempMax: t.temp[1],
    seasons: [...new Set(seasons)],
    styles,
    waterproof: !!t.waterproof,
  };
}
