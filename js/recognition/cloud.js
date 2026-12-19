// Cloudové rozpoznávanie (napr. Claude s rozpoznávaním obrázkov) – PRIPRAVENÉ NA NESKÔR.
//
// Zatiaľ je vypnuté (dohoda 16 v logu). Keď ho budeš chcieť zapnúť:
//  1. v Nastaveniach sa zobrazí pole na API kľúč (uloží sa len v telefóne),
//  2. sem sa doplní volanie API: pošle sa fotka bez pozadia a požiadavka,
//     aby AI vrátila JSON s rovnakými poľami, aké vracia offline rozpoznávanie
//     plus farbu, štýl, sezónu a formálnosť,
//  3. v js/recognition/index.js stačí provider zaregistrovať – zvyšok appky
//     sa nemusí meniť, lebo všetci provideri majú rovnaké rozhranie:
//
//     recognize(canvas) -> Promise<{
//        type: string,            // id typu z js/taxonomy.js
//        confidence: number,      // 0..1
//        candidates: [{ type, p, label }],
//        // voliteľné, cloud vie viac:
//        colors?: string[], styles?: string[], seasons?: string[], formality?: number
//     }>

export const cloudProvider = {
  id: 'cloud',
  label: 'Cloudová AI (pripravuje sa)',
  available: () => false,
  async recognize() {
    throw new Error('Cloudové rozpoznávanie zatiaľ nie je zapnuté.');
  },
};
