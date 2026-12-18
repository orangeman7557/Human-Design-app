// Shareable-chart links (jul 2026). A chart is shared as a `/chart?…` URL that
// carries the birth data as query params, so the recipient recomputes the same
// chart locally — no backend, no stored charts.
//
// The place is what would blow up the URL, so instead of the full geocoder
// label we send the coordinates (needed for the calc anyway) plus a short
// "City, Country" label just for display. The IANA timezone is *not* sent: it
// is recovered from the coordinates with tz-lookup, exactly as it was resolved
// when the form was filled in — so the URL stays short.
//
// Param keys are terse on purpose: n=name, d=YYYYMMDD or YYYYMMDDHHMM (the time
// rides inside `d`), la/lo=coords, p=short place label (shown in the chart's
// birth subtitle and the export filename; the calc itself only needs the
// coordinates).
//
// The time used to travel in its own `t=HHMM` param, but some clients'
// URL-cleaning stripped a bare single-letter `t` (aug 2026), which silently
// reset the birth time to 00:00 and threw off the whole chart. Folding it into
// `d` removes that failure mode (and shortens the URL). Old links with a
// separate `t` still decode.
//
// An unknown birth time (the form's slider mode) rides in `d` too, as a
// trailing `u` (YYYYMMDDHHMMu) rather than its own param, for the same reason:
// a stripped flag would silently present an approximate hour as exact. Links
// without the `u` decode exactly as before.

import { cityCountry } from '$lib/geo/place.js';
import { timezoneFor } from '$lib/geo/timezone.js';
import { getLocale } from '$lib/i18n/index.svelte.js';

/** Round to ~11 m and drop trailing zeros (city centroids don't need more). */
function shortCoord(n) {
  return String(Math.round(Number(n) * 1e4) / 1e4);
}

/**
 * Encode birth data into a URL query string (no leading "?").
 * @param {any} birth - the stored birthData object.
 */
export function encodeBirth(birth) {
  const p = new URLSearchParams();
  if (birth?.name) p.set('n', birth.name);
  if (birth?.date) {
    const d = String(birth.date).replace(/-/g, '');
    const t = birth?.time ? String(birth.time).replace(':', '') : '';
    p.set('d', d + t + (birth?.timeUnknown ? 'u' : ''));
  }
  if (birth?.latitude != null) p.set('la', shortCoord(birth.latitude));
  if (birth?.longitude != null) p.set('lo', shortCoord(birth.longitude));
  const place = cityCountry(birth?.placeLabel);
  if (place) p.set('p', place);
  return p.toString();
}

/**
 * Build the full absolute share URL for a chart. The language is carried in the
 * path (Phase M) so the recipient opens the chart in the sharer's language.
 * @param {any} birth
 * @param {string} origin
 * @param {string} [lang] active locale (defaults to the app's active locale)
 */
export function buildShareUrl(birth, origin, lang = getLocale()) {
  return `${origin}/${lang}/chart?${encodeBirth(birth)}`;
}

/** A link's text field cut to the 200 characters a saved birth may hold
 *  (validateBirth): a longer name used to be saved, then silently dropped by
 *  the cookie backup and refused on import (test battery 2026-12-18). Cut by
 *  characters, so an emoji is never split. */
const cap = (s) => (s ? Array.from(s).slice(0, 200).join('') : s);

/** True when the query string looks like a shared-chart link. */
export function hasShareParams(params) {
  return params.has('d') && params.has('la') && params.has('lo');
}

/**
 * Decode a shared-chart query back into a birthData object, or null if the
 * params are missing/malformed.
 * @param {URLSearchParams} params
 */
export function decodeBirth(params) {
  // `d` is YYYYMMDD (date only) or YYYYMMDDHHMM (time folded in). Old links kept
  // the time in a separate `t=HHMM`, so fall back to that when `d` is 8 digits.
  const dRaw = params.get('d') || '';
  const dm = dRaw.match(/^(\d{8})(\d{4})?(u)?$/);
  if (!dm) return null;
  const d = dm[1];
  const date = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  // A mistyped or truncated link can carry digits that are not a real calendar
  // date (month 13, Feb 31). Reject it here: computeChart throws on it, which
  // on the Worker turned the share URL into a 500 (nov 2026).
  const [y, mo, da] = [Number(d.slice(0, 4)), Number(d.slice(4, 6)), Number(d.slice(6, 8))];
  const probe = new Date(Date.UTC(2000, mo - 1, da));
  probe.setUTCFullYear(y);
  if (y < 1 || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== da) return null;

  const t = (dm[2] || params.get('t') || '').padStart(4, '0');
  let time = '00:00';
  if (/^\d{4}$/.test(t)) {
    if (Number(t.slice(0, 2)) > 23 || Number(t.slice(2, 4)) > 59) return null;
    time = `${t.slice(0, 2)}:${t.slice(2, 4)}`;
  }

  const laRaw = params.get('la');
  const loRaw = params.get('lo');
  if (!laRaw || !loRaw) return null;
  const latitude = Number(laRaw);
  const longitude = Number(loRaw);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;

  let timezone;
  try {
    timezone = timezoneFor(latitude, longitude);
  } catch {
    return null;
  }

  const birth = {
    name: cap(params.get('n')) || null,
    date,
    time,
    timezone,
    latitude,
    longitude,
    placeLabel: cap(params.get('p')) || ''
  };
  if (dm[3]) birth.timeUnknown = true;
  return birth;
}
