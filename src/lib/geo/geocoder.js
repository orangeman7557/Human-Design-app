// Place-of-birth autocomplete. Since 2026-12-10 the primary source is
// Open-Meteo's geocoding API (GeoNames data): prefix matching, names in the UI
// language, population-ranked, ~0.2 s. Photon (below) stays as the fallback
// when Open-Meteo errors, is slow, or finds nothing (OSM has more hamlets).
// Prompted by a Photon slowdown (30 s+ per query) that left the field on
// "Searching…"/"No results" in production.
//
// Photon (https://photon.komoot.io/), the original source:
//
// We started on Nominatim's `/search`, but it is built for full-form
// geocoding, not autocomplete: short prefixes ("madr", "stuttg") rank by
// completeness/importance, not prefix affinity, so "madr" surfaces a hamlet
// in Yemen instead of Madrid. Photon indexes the same OSM data in an
// Elasticsearch index tuned for typeahead, so prefixes resolve correctly.
//
// History / gotcha: an earlier switch to Photon was reverted because it sent
// `lang=es`, which Photon rejects with HTTP 400 (it only accepts de/en/fr/it
// or the default). DO NOT pass `lang=es` here. Without `lang`, Photon returns
// names in their local language, which reads fine for our labels.

import { buildPlaceLabel } from './place.js';
import { track } from '$lib/analytics.js';

const ENDPOINT = 'https://photon.komoot.io/api/';
const OM_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
// Past these, a source counts as down and the next one is tried (or the field
// says the search is not responding, instead of waiting forever).
const OM_TIMEOUT_MS = 4000;
const PHOTON_TIMEOUT_MS = 7000;
// GeoNames feature codes for populated places we drop: historical, abandoned,
// destroyed (PPLH, PPLQ, PPLW) — not places anyone is born in today's terms.
const OM_SKIP_CODES = new Set(['PPLH', 'PPLQ', 'PPLW']);

// A Spain centroid used ONLY when resolving a named major-Spanish-city lookup
// (the prefix rescue below) — not on the primary query. Photon buries some
// provincial capitals even under their full name ("León" surfaces León, Mexico
// first), and this nudge brings the Spanish one into the result set so the
// rescue can pick it. It is not a blanket Spain bias: the primary search stays
// unbiased, so a foreign city still outranks a same-prefix Spanish hamlet.
const ES_LOOKUP_BIAS = { lat: 40, lon: -3.5 };

// Settlement prominence, low = more prominent. A big city buried under hamlets
// of the same prefix (Málaga vs Malaguilla/Malagón) rises once its type outranks
// theirs. Spanish big cities are often tagged `municipality`, so it sits high.
const SETTLEMENT_RANK = { city: 0, municipality: 1, town: 2, village: 3, hamlet: 4 };

// Major Spanish cities (provincial capitals + the biggest towns). Photon's
// typeahead buries them under same-prefix hamlets — "mala" never surfaces Málaga
// at any depth or bias — so for the Spanish UI, when the input is a prefix of one
// of these, we look it up by name and float it to the top. Same reliable trick as
// the exonym rescue; the list is small and only the prefix has to match.
const MAJOR_ES_CITIES = [
  'Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza', 'Málaga', 'Murcia',
  'Palma', 'Bilbao', 'Alicante', 'Córdoba', 'Valladolid', 'Vigo', 'Gijón',
  'Granada', 'Elche', 'Oviedo', 'Badalona', 'Cartagena', 'Terrassa', 'Sabadell',
  'Móstoles', 'Pamplona', 'Almería', 'Santander', 'Burgos', 'Albacete',
  'Salamanca', 'Huelva', 'Logroño', 'Badajoz', 'León', 'Tarragona', 'Cádiz',
  'Lleida', 'Marbella', 'Jaén', 'Ourense', 'Girona', 'Cáceres', 'Toledo',
  'Cuenca', 'Ávila', 'Segovia', 'Soria', 'Zamora', 'Palencia', 'Lugo',
  'Pontevedra', 'Guadalajara', 'Ciudad Real', 'Teruel', 'Huesca', 'Castellón',
  'Melilla', 'Ceuta', 'San Sebastián', 'Vitoria', 'A Coruña', 'Las Palmas',
  'Santa Cruz de Tenerife', 'Jerez de la Frontera', 'Santiago de Compostela'
];

// Photon accepts de/en/fr/it (and default); it rejects lang=es with HTTP 400
// (see the header note). So we only forward languages Photon supports; Spanish
// falls through to the default, which returns local-language names.
const PHOTON_LANGS = new Set(['de', 'en', 'fr', 'it']);

// Spanish exonyms. Because Photon rejects `lang=es`, the Spanish path uses its
// default index, which matches only local/official names — so a Spanish exonym
// for a foreign city ("Nueva York", "Londres", "Múnich") matches nothing: the
// city's OSM name is "New York" / "London" / "München". English is spared this,
// since Photon accepts `lang=en` and indexes English names. So for the Spanish
// UI we map the well-known exonyms to their English name and run a second lookup
// with `lang=en` (which resolves them correctly), surfacing those results first.
// Only unambiguous famous cities are listed — names that also belong to a real
// Spanish-speaking town (Colonia, Florencia, Ginebra, Atenas…) are left out so
// we never bury the place the user actually means.
const ES_EXONYMS = {
  'nueva york': 'New York',
  'nueva orleans': 'New Orleans',
  'filadelfia': 'Philadelphia',
  'londres': 'London',
  'edimburgo': 'Edinburgh',
  'munich': 'Munich',
  'hamburgo': 'Hamburg',
  'francfort': 'Frankfurt',
  'frankfurt': 'Frankfurt',
  'nuremberg': 'Nuremberg',
  'aquisgran': 'Aachen',
  'milan': 'Milan',
  'napoles': 'Naples',
  'turin': 'Turin',
  'venecia': 'Venice',
  'genova': 'Genoa',
  'basilea': 'Basel',
  'viena': 'Vienna',
  'praga': 'Prague',
  'varsovia': 'Warsaw',
  'cracovia': 'Krakow',
  'bucarest': 'Bucharest',
  'belgrado': 'Belgrade',
  'moscu': 'Moscow',
  'san petersburgo': 'Saint Petersburg',
  'lisboa': 'Lisbon',
  'oporto': 'Porto',
  'burdeos': 'Bordeaux',
  'marsella': 'Marseille',
  'niza': 'Nice',
  'estrasburgo': 'Strasbourg',
  'brujas': 'Bruges',
  'amberes': 'Antwerp',
  'bruselas': 'Brussels',
  'la haya': 'The Hague',
  'roterdam': 'Rotterdam',
  'estocolmo': 'Stockholm',
  'copenhague': 'Copenhagen',
  'gotemburgo': 'Gothenburg',
  'estambul': 'Istanbul',
  'esmirna': 'Izmir',
  'damasco': 'Damascus',
  'jerusalen': 'Jerusalem',
  'el cairo': 'Cairo',
  'pekin': 'Beijing',
  'tokio': 'Tokyo',
  'seul': 'Seoul',
  'bombay': 'Mumbai',
  'calcuta': 'Kolkata',
  'nueva delhi': 'New Delhi',
  'ciudad del cabo': 'Cape Town'
};

/** Lowercase and strip diacritics so "Múnich" and "munich" hit the same key. */
const normalize = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

// OSM `place` values we accept as birth-places. Restricting to settlements
// (server-side, via `osm_tag`) is what keeps regions, counties and POIs out
// of the suggestions — the old Nominatim path leaked "Valencia County" and
// duplicated-label admin boundaries into the list.
const PLACE_TAGS = ['city', 'town', 'village', 'hamlet', 'municipality'];

/**
 * @typedef {Object} Place
 * @property {string} label
 * @property {number} latitude
 * @property {number} longitude
 */

/**
 * Autocomplete-style search for places matching a free-text prefix or
 * partial query.
 *
 * @param {string} query - Free-text input (e.g. "madr", "Madrid", "Berlin").
 * @param {AbortSignal} [signal] - Used by the caller to cancel stale requests.
 * @param {string} [lang] - UI language; biases ranking and result-name language.
 * @returns {Promise<Place[]>}
 */
export async function searchPlaces(query, signal, lang) {
  let omFailed = false;
  try {
    const om = await withTimeout(signal, OM_TIMEOUT_MS, (s) => searchOpenMeteo(query, s, lang));
    if (om.length) return om;
  } catch (err) {
    if (signal?.aborted) throw err;
    omFailed = true;
    console.warn('Open-Meteo geocoding failed, trying Photon', err);
  }
  try {
    return await withTimeout(signal, PHOTON_TIMEOUT_MS, (s) => searchPhoton(query, s, lang));
  } catch (err) {
    // Open-Meteo answered (with nothing) and only the fallback failed: that is
    // an honest "no results". Both down → let the caller say so.
    if (!omFailed && !signal?.aborted) return [];
    if (!signal?.aborted) track('geo.fail');
    throw err;
  }
}

/**
 * Run `fn` with a signal that aborts on the caller's signal OR after `ms`.
 * A timeout surfaces as an Error (not an AbortError), so callers treat it as
 * a failure rather than a cancelled request.
 * @template T
 * @param {AbortSignal | undefined} outer
 * @param {number} ms
 * @param {(s: AbortSignal) => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function withTimeout(outer, ms, fn) {
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  outer?.addEventListener('abort', onAbort);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, ms);
  try {
    return await fn(ctl.signal);
  } catch (err) {
    if (timedOut) throw new Error(`Geocoder timed out after ${ms} ms`);
    throw err;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onAbort);
  }
}

/**
 * Open-Meteo geocoding (GeoNames, CC BY 4.0). Prefix-matches from 3 letters,
 * accent-insensitive, localized names, results already ordered by relevance
 * and population — so no rescues are needed here.
 * @param {string} query
 * @param {AbortSignal} signal
 * @param {string} [lang]
 * @returns {Promise<Place[]>}
 */
async function searchOpenMeteo(query, signal, lang) {
  track('geo.om');
  const params = new URLSearchParams({ name: query, count: '12', language: lang || 'en', format: 'json' });
  const res = await fetch(`${OM_ENDPOINT}?${params}`, { signal });
  if (!res.ok) throw new Error(`Open-Meteo returned HTTP ${res.status}`);
  /** @type {{ results?: any[] }} */
  const json = await res.json();
  const seen = new Set();
  const out = [];
  for (const r of json.results ?? []) {
    const code = String(r.feature_code ?? '');
    if (!code.startsWith('PPL') || OM_SKIP_CODES.has(code)) continue;
    if (!Number.isFinite(r.latitude) || !Number.isFinite(r.longitude)) continue;
    const label = buildPlaceLabel(r.name, shortRegion(r.admin1), r.country);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push({ label, latitude: r.latitude, longitude: r.longitude });
    if (out.length === 6) break;
  }
  return out;
}

// GeoNames' localized region names carry their formal prefix ("Comunidad
// Autónoma de Madrid", "Departamento de Amazonas"): trim it so the label reads
// like the rest of the app (and a region equal to the city then drops out:
// "Madrid, Comunidad Autónoma de Madrid, España" → "Madrid, España").
const REGION_PREFIX = /^(comunidad aut[oó]noma( de la| del| de)?|principado de|regi[oó]n de|estado de|departamento( de| del)?|provincia( de| del)?)\s+/i;
/** @param {string | undefined} name */
const shortRegion = (name) => (name ? name.replace(REGION_PREFIX, '') : name);

/**
 * The Photon path (fallback), with its Spanish rescues.
 * @param {string} query
 * @param {AbortSignal} [signal]
 * @param {string} [lang]
 * @returns {Promise<Place[]>}
 */
async function searchPhoton(query, signal, lang) {
  const places = await rawSearch(query, signal, PHOTON_LANGS.has(lang) ? lang : undefined);

  // Spanish rescues: named lookups that Photon won't surface on its own, flagged
  // `_priority` so ranking floats them to the top. Only well-known cities and
  // exonyms are rescued — no blanket Spain bias, so a foreign city (Berlin) still
  // outranks a same-prefix Spanish hamlet (Berlanga) via the settlement rank.
  if (lang === 'es') {
    const nq = normalize(query);
    const endonym = ES_EXONYMS[nq];
    if (endonym) {
      // Exonym: the whole query is a known exonym → look the city up by its
      // English name (which Photon resolves) so "Nueva York" offers New York, USA.
      const extra = await rawSearch(endonym, signal, 'en');
      for (const p of extra) p._priority = true;
      places.unshift(...extra);
    } else if (nq.length >= 3) {
      // Major-city prefix: the input is the start of a big Spanish city Photon
      // won't surface on its own ("mala" → Málaga). Look each match up by name and
      // float its own ES hit to the top. Capped so a broad prefix ("san") makes at
      // most a few extra requests.
      const matches = MAJOR_ES_CITIES.filter((c) => normalize(c).startsWith(nq)).slice(0, 3);
      const hits = [];
      for (const city of matches) {
        const extra = await rawSearch(city, signal, undefined, ES_LOOKUP_BIAS);
        const hit =
          extra.find((p) => p._countryCode === 'es' && normalize(p._name) === normalize(city)) ??
          extra.find((p) => p._countryCode === 'es');
        if (hit) {
          hit._priority = true;
          hits.push(hit);
        }
      }
      places.unshift(...hits);
    }
  }

  return dedupeAndRank(places, normalize(query)).slice(0, 6);
}

/**
 * One Photon lookup → filtered `Place[]` carrying the hidden ranking fields
 * (`_value`, `_countryCode`), before dedup/rank/slice. Kept separate so callers
 * can merge several lookups (e.g. the exonym rescue) and rank the union once.
 *
 * @param {string} query
 * @param {AbortSignal} [signal]
 * @param {string} [photonLang] - already validated against PHOTON_LANGS.
 */
async function rawSearch(query, signal, photonLang, bias = null) {
  const params = new URLSearchParams({
    q: query,
    // Over-fetch (more than we show) so client-side dedup and re-rank have
    // material to work with.
    limit: '15'
  });
  // Ask Photon for names in the UI language when it supports it (English etc.),
  // so results read "Madrid, Spain" rather than "Madrid, España".
  if (photonLang) params.set('lang', photonLang);
  // Optional location bias — only the major-city rescue passes one (see ES_LOOKUP_BIAS).
  if (bias) {
    params.set('lat', String(bias.lat));
    params.set('lon', String(bias.lon));
  }
  // Multiple `osm_tag` values are OR-combined, so this keeps only settlements.
  for (const tag of PLACE_TAGS) params.append('osm_tag', `place:${tag}`);

  track('geo.photon');
  const res = await fetch(`${ENDPOINT}?${params}`, { signal });
  if (!res.ok) throw new Error(`Photon returned HTTP ${res.status}`);

  /** @type {{ features?: any[] }} */
  const json = await res.json();
  // Features without a label or without real coordinates are dropped: NaN
  // coords would make the timezone lookup throw when the place is picked.
  return (json.features ?? [])
    .map(toPlace)
    .filter((p) => p.label && Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
}

/**
 * Photon returns a GeoJSON FeatureCollection; each feature carries its
 * address parts on `properties` and coordinates on `geometry`. We normalize
 * to our internal shape and keep `_value`/`_countryCode` as hidden ranking
 * signals (stripped before returning to callers).
 */
function toPlace(feature) {
  const props = feature.properties ?? {};
  const [lon, lat] = feature.geometry?.coordinates ?? [NaN, NaN];

  // `name` is the most specific label; `city` may differ (e.g. a town that's
  // part of a larger municipality).
  const placeName = props.name || props.city || props.county;
  const region = props.state || props.county;
  const country = props.country;
  const label = buildPlaceLabel(placeName, region, country);

  return {
    label,
    latitude: lat,
    longitude: lon,
    _name: placeName ?? '',
    _value: props.osm_value || props.type,
    _countryCode: (props.countrycode ?? props.country_code ?? '').toLowerCase()
  };
}

/**
 * Re-rank and de-duplicate.
 *
 * Ranking signals (lower score wins; stable sort preserves Photon's
 * relevance order within ties):
 *   - Settlements before anything else (a guard — the server filter should
 *     already have excluded non-settlements).
 *   - An exact name match (accents folded) before mere prefix/substring hits,
 *     so typing a city's full name floats it above longer homonyms whatever
 *     Photon's own order — and "Málaga" / "malaga" rank identically.
 *   - Settlement prominence (city > town > village > hamlet), so a foreign city
 *     outranks a same-prefix hamlet ("berl" → Berlin over Berlanga).
 *
 * Dedup is by exact label after ranking, so the highest-ranked entry for a
 * given label survives.
 */
function dedupeAndRank(places, normQuery = '') {
  const score = (p) => {
    // Rescued hits (exonym or major-city prefix) are the city the user meant —
    // always first, ahead of every other signal. Constant keeps their own order.
    if (p._priority) return -100;
    let s = 0;
    if (!PLACE_TAGS.includes(p._value)) s += 10;
    // Accent-insensitive exact-name match: "malaga" and "málaga" both land here,
    // so the actual city beats hamlets that merely start with the same letters.
    if (normQuery && normalize(p._name) === normQuery) s -= 4;
    // Prominence: a city/municipality outranks a village/hamlet of the same
    // prefix, so the important place surfaces first ("berl" → Berlin, not
    // Berlanga; "mala" → Málaga, not Malaguilla).
    s += SETTLEMENT_RANK[p._value] ?? 4;
    return s;
  };
  const sorted = [...places].sort((a, b) => score(a) - score(b));

  const seen = new Set();
  const out = [];
  for (const p of sorted) {
    if (seen.has(p.label)) continue;
    seen.add(p.label);
    out.push({
      label: p.label,
      latitude: p.latitude,
      longitude: p.longitude
    });
  }
  return out;
}
