// Výber spôsobu rozpoznávania. Nové spôsoby (napr. cloud) sa len pridajú do zoznamu.
import { offlineProvider } from './offline.js';
import { cloudProvider } from './cloud.js';
import { defaultsForType } from '../taxonomy.js';
import { dominantColors } from '../imaging.js';

export const PROVIDERS = [offlineProvider, cloudProvider];

export function getProvider(id) {
  const p = PROVIDERS.find((x) => x.id === id && x.available());
  return p || offlineProvider;
}

// Rozpozná kúsok a doplní všetky vlastnosti (typ, farby, sezóna, štýl, formálnosť, teploty)
export async function analyze(canvas, providerId = 'offline') {
  const provider = getProvider(providerId);
  const r = await provider.recognize(canvas);
  const base = defaultsForType(r.type);
  return {
    ...base,
    colors: r.colors || dominantColors(canvas),
    styles: r.styles || base.styles,
    seasons: r.seasons || base.seasons,
    formality: r.formality || base.formality,
    confidence: r.confidence,
    candidates: r.candidates || [],
    provider: provider.id,
  };
}
