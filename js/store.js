// Stav appky v pamäti + ukladanie do IndexedDB
import { db, uid } from './db.js';
import { applyFeedback } from './engine.js';
import { todayISO } from './ui.js';
import { TYPE_BY_ID } from './taxonomy.js';

export const store = {
  items: [],
  outfits: [],
  wears: [],
  prefs: { pairs: {}, items: {} },
  settings: { location: null, provider: 'offline', occasion: 'casual', removeBg: true },
  weather: null,
  // dnešné odmietnuté návrhy (aby sa po „Iný návrh“ neopakovali)
  session: { skipped: [], index: 0, occasion: null },

  async load() {
    [this.items, this.outfits, this.wears] = await Promise.all([db.all('items'), db.all('outfits'), db.all('wears')]);
    this.prefs = await db.getKV('prefs', { pairs: {}, items: {} });
    this.settings = { ...this.settings, ...(await db.getKV('settings', {})) };
    this.items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    // migrácia: kategória sa vždy odvodí od typu (napr. svetre a mikiny sa presunuli do vlastnej časti)
    for (const it of this.items) {
      const cat = TYPE_BY_ID[it.type]?.cat;
      if (cat && it.cat !== cat) { it.cat = cat; await db.put('items', it); }
    }
  },

  item(id) { return this.items.find((i) => i.id === id); },
  itemsByIds(ids) { return ids.map((id) => this.item(id)).filter(Boolean); },

  async saveItem(item) {
    if (!item.id) { item.id = uid(); item.createdAt = new Date().toISOString(); item.wearCount = 0; item.status = 'clean'; }
    await db.put('items', item);
    const i = this.items.findIndex((x) => x.id === item.id);
    if (i >= 0) this.items[i] = item; else this.items.unshift(item);
    return item;
  },

  async deleteItem(id) {
    await db.del('items', id);
    this.items = this.items.filter((i) => i.id !== id);
  },

  async setStatus(ids, status) {
    for (const id of ids) { const it = this.item(id); if (it) { it.status = status; await db.put('items', it); } }
  },

  async saveSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    await db.setKV('settings', this.settings);
  },

  async feedback(items, delta) {
    this.prefs = applyFeedback(this.prefs, items, delta);
    await db.setKV('prefs', this.prefs);
  },

  // „Obliecť dnes“ – zapíše nosenie
  async wear(items, date = todayISO()) {
    const now = new Date(date + 'T08:00:00').toISOString();
    for (const it of items) {
      it.lastWorn = now; it.wearCount = (it.wearCount || 0) + 1;
      await db.put('items', it);
    }
    const rec = { id: uid(), date, itemIds: items.map((i) => i.id) };
    await db.put('wears', rec);
    this.wears.push(rec);
    await this.feedback(items, 1);
  },

  async saveOutfit(o) {
    if (!o.id) { o.id = uid(); o.createdAt = new Date().toISOString(); }
    await db.put('outfits', o);
    const i = this.outfits.findIndex((x) => x.id === o.id);
    if (i >= 0) this.outfits[i] = o; else this.outfits.unshift(o);
    return o;
  },

  async deleteOutfit(id) {
    await db.del('outfits', id);
    this.outfits = this.outfits.filter((o) => o.id !== id);
  },

  isFavorite(itemIds) {
    const key = [...itemIds].sort().join(',');
    return this.outfits.find((o) => [...o.itemIds].sort().join(',') === key);
  },
};
