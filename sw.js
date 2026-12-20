// Service worker: vďaka nemu appka funguje aj bez internetu.
// - súbory appky sa uložia pri inštalácii
// - AI model a knižnice sa uložia pri prvom použití
// - počasie sa vždy skúša načítať z internetu (appka si ho sama ukladá)
const VERSION = 'clothesai-v12';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './js/app.js', './js/store.js', './js/db.js', './js/ui.js', './js/taxonomy.js', './js/colors.js',
  './js/engine.js', './js/gaps.js', './js/imaging.js', './js/segment.js', './js/maskeditor.js', './js/weather.js',
  './js/recognition/index.js', './js/recognition/offline.js', './js/recognition/cloud.js',
  './js/views/today.js', './js/views/wardrobe.js', './js/views/add.js', './js/views/item.js',
  './js/views/outfits.js', './js/views/plan.js', './js/views/tryon.js', './js/fit.js', './js/views/aroundItem.js', './js/views/more.js',
  './js/views/stats.js', './js/views/trip.js', './js/views/gaps.js', './js/views/settings.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'clothesai-model').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) return; // počasie a pod. – priamo sieť
  // model a knižnice: raz stiahnuť, potom vždy z cache (menia sa len s novou verziou)
  if (url.pathname.includes('/models/') || url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open('clothesai-model').then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  // appka: najprv sieť (aby sa načítali novinky), keď nie je internet, tak cache
  // cache: 'no-cache' = vždy sa opýtať servera na novú verziu (inak prehliadač drží staré súbory ~10 min)
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
