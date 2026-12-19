// Počasie z Open-Meteo (zadarmo, bez registrácie a bez API kľúča).
// Keď nie je internet, použije sa posledné uložené počasie alebo ručne zadaná teplota.
import { db } from './db.js';

const API = 'https://api.open-meteo.com/v1/forecast';
const GEO = 'https://geocoding-api.open-meteo.com/v1/search';

export function currentPosition() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Poloha nie je dostupná'));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => rej(e), { timeout: 10000, maximumAge: 3600e3 });
  });
}

export async function searchCity(name) {
  const r = await fetch(`${GEO}?name=${encodeURIComponent(name)}&count=5&language=sk&format=json`);
  if (!r.ok) throw new Error('Mesto sa nenašlo');
  const j = await r.json();
  return (j.results || []).map((c) => ({ name: c.name, country: c.country, lat: c.latitude, lon: c.longitude, label: `${c.name}${c.admin1 ? ', ' + c.admin1 : ''}, ${c.country}` }));
}

// Vráti predpoveď na `days` dní: [{ date, tmin, tmax, temp, rain, code }]
export async function forecast(lat, lon, { days = 7, start, end } = {}) {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto',
    daily: 'temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,weather_code',
    current: 'temperature_2m,apparent_temperature,precipitation,weather_code',
  });
  if (start && end) { params.set('start_date', start); params.set('end_date', end); } else params.set('forecast_days', days);
  const r = await fetch(`${API}?${params}`);
  if (!r.ok) throw new Error('Počasie sa nepodarilo načítať');
  const j = await r.json();
  const d = j.daily;
  const list = d.time.map((date, i) => {
    const tmin = d.temperature_2m_min[i], tmax = d.temperature_2m_max[i];
    return {
      date, tmin, tmax,
      // teplota, na ktorú sa obliekame: bližšie k dennému maximu, ale ráno býva chladnejšie
      temp: Math.round(tmin + (tmax - tmin) * 0.6),
      rain: (d.precipitation_probability_max?.[i] ?? 0) >= 50 || isRainCode(d.weather_code[i]),
      code: d.weather_code[i],
    };
  });
  const current = j.current ? { temp: Math.round(j.current.apparent_temperature ?? j.current.temperature_2m), rain: j.current.precipitation > 0 || isRainCode(j.current.weather_code), code: j.current.weather_code } : null;
  return { days: list, current };
}

const isRainCode = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || (c >= 95);

export function weatherLabel(code) {
  if (code === 0) return 'jasno';
  if (code <= 3) return 'oblačno';
  if (code <= 48) return 'hmla';
  if (code <= 67) return 'dážď';
  if (code <= 77) return 'sneh';
  if (code <= 82) return 'prehánky';
  if (code <= 86) return 'snehové prehánky';
  return 'búrka';
}

// Počasie pre dnešok a týždeň podľa nastavenej polohy (s uložením na offline)
export async function getWeather(settings) {
  try {
    let loc = settings.location;
    if (!loc) {
      loc = await currentPosition();
    }
    const fc = await forecast(loc.lat, loc.lon, { days: 7 });
    const cached = { at: Date.now(), ...fc };
    await db.setKV('weatherCache', cached);
    return { ...cached, source: 'live' };
  } catch (e) {
    const cached = await db.getKV('weatherCache');
    if (cached) return { ...cached, source: 'cache' };
    return null;
  }
}
