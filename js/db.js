// Úložisko v telefóne (IndexedDB). Nič sa neposiela na server.
// Obchody (stores):
//   items   – kúsky oblečenia a doplnky (aj s fotkami ako Blob)
//   outfits – uložené obľúbené a vlastné outfity
//   wears   – história nosenia (čo si mal kedy oblečené)
//   kv      – nastavenia, preferencie (páči/nepáči), týždenný plán

const DB_NAME = 'clothesai';
const DB_VERSION = 1;
let dbPromise;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('outfits')) db.createObjectStore('outfits', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('wears')) db.createObjectStore('wears', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const db = {
  all: (store) => tx(store, 'readonly', (s) => reqP(s.getAll())),
  get: (store, id) => tx(store, 'readonly', (s) => reqP(s.get(id))),
  put: (store, value) => tx(store, 'readwrite', (s) => { s.put(value); return value; }),
  del: (store, id) => tx(store, 'readwrite', (s) => { s.delete(id); }),
  clear: (store) => tx(store, 'readwrite', (s) => { s.clear(); }),
  getKV: (key, fallback) => tx('kv', 'readonly', (s) => reqP(s.get(key))).then((v) => (v === undefined ? fallback : v)),
  setKV: (key, value) => tx('kv', 'readwrite', (s) => { s.put(value, key); return value; }),
};

// ---------- Záloha do súboru ----------
// Súbor je JSON; fotky sú vnútri ako data: URL, takže jeden súbor obsahuje všetko.

const blobToDataURL = (blob) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob);
});
const dataURLToBlob = async (url) => (await fetch(url)).blob();
const BLOB_FIELDS = ['imgFront', 'imgBack', 'thumb'];

export async function exportBackup() {
  const items = await db.all('items');
  for (const it of items) for (const f of BLOB_FIELDS) if (it[f] instanceof Blob) it[f] = await blobToDataURL(it[f]);
  const kvKeys = ['settings', 'prefs', 'weekPlan'];
  const kv = {};
  for (const k of kvKeys) kv[k] = await db.getKV(k);
  const data = { app: 'ClothesAI', version: 1, exportedAt: new Date().toISOString(), items, outfits: await db.all('outfits'), wears: await db.all('wears'), kv };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'ClothesAI') throw new Error('Toto nie je záloha ClothesAI.');
  for (const s of ['items', 'outfits', 'wears']) await db.clear(s);
  for (const it of data.items || []) {
    for (const f of BLOB_FIELDS) if (typeof it[f] === 'string' && it[f].startsWith('data:')) it[f] = await dataURLToBlob(it[f]);
    await db.put('items', it);
  }
  for (const o of data.outfits || []) await db.put('outfits', o);
  for (const w of data.wears || []) await db.put('wears', w);
  for (const [k, v] of Object.entries(data.kv || {})) if (v !== undefined) await db.setKV(k, v);
  return (data.items || []).length;
}
