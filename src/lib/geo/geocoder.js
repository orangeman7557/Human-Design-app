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

// Settlement prominence, low = more prominent. A big city buried under hamlets
// of the same prefix (Málaga vs Malaguilla/Malagón) rises once its type outranks
// theirs. Spanish big cities are often tagged `municipality`, so it sits high.
const SETTLEMENT_RANK = { city: 0, municipality: 1, town: 2, village: 3, hamlet: 4 };

// Photon accepts de/en/fr/it (and default); it rejects lang=es with HTTP 400
// (see the header note). So we only forward languages Photon supports; Spanish
// falls through to the default, which returns local-language names.
const PHOTON_LANGS = new Set(['de', 'en', 'fr', 'it']);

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
 * The Photon path (fallback). Until 1.6.3 it also carried Spanish rescues
 * (exonyms like «Nueva York», major-city prefixes like «mala» → Málaga), dropped
 * once Open-Meteo, which resolves those in Spanish on its own, became primary.
 * @param {string} query
 * @param {AbortSignal} [signal]
 * @param {string} [lang]
 * @returns {Promise<Place[]>}
 */
async function searchPhoton(query, signal, lang) {
  const places = await rawSearch(query, signal, PHOTON_LANGS.has(lang) ? lang : undefined);
  return dedupeAndRank(places, normalize(query)).slice(0, 6);
}

/**
 * One Photon lookup → filtered `Place[]` carrying the hidden ranking fields
 * (`_name`, `_value`), before dedup/rank/slice.
 *
 * @param {string} query
 * @param {AbortSignal} [signal]
 * @param {string} [photonLang] - already validated against PHOTON_LANGS.
 */
async function rawSearch(query, signal, photonLang) {
  const params = new URLSearchParams({
    q: query,
    // Over-fetch (more than we show) so client-side dedup and re-rank have
    // material to work with.
    limit: '15'
  });
  // Ask Photon for names in the UI language when it supports it (English etc.),
  // so results read "Madrid, Spain" rather than "Madrid, España".
  if (photonLang) params.set('lang', photonLang);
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
 * to our internal shape and keep `_name`/`_value` as hidden ranking signals
 * (stripped before returning to callers).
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
    _value: props.osm_value || props.type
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
