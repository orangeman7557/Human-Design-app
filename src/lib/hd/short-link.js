// Short share links (2026-12-16): `/<lang>/i/<code>` for one chart and
// `/<lang>/c/<code>` for a composite. The birth data travels packed in binary
// and base64url-encoded, nothing is stored anywhere, and the old query-string
// links (share-link.js, composite-link.js) still decode.
//
// Why: Claude's web fetch tool refuses URLs over 250 characters, and a
// composite's query-string link already sat at ~248 with short names, so the
// AI never reached the JSON the Worker embeds. Packed, a composite is ~120.
// As a bonus the birth data no longer reads in plain text in the address.
//
// Layout of the code (all integers big-endian):
//   byte 0         version (1)
//   then, per person:
//     2 bytes      year
//     1 byte       month (1-12)
//     1 byte       day (1-31)
//     2 bytes      minutes since midnight (0-1439); top bit = time unknown
//     3 bytes      latitude  × 10⁴, signed
//     3 bytes      longitude × 10⁴, signed
//     1 + n bytes  name, UTF-8 (length first, max 255)
//     1 + n bytes  place label "City, Country", UTF-8 (length first)
// Decoding goes back through decodeBirth, so the validation (real calendar
// date, coordinates in range, time zone from the coordinates) is the same one
// the old links use.

import { decodeBirth } from './share-link.js';
import { cityCountry } from '$lib/geo/place.js';
import { getLocale } from '$lib/i18n/index.svelte.js';

const VERSION = 1;
// Claude's web fetch limit, with the `.json` suffix and `?r=1` included.
const MAX_URL = 250 - 7;

/** @param {Uint8Array} bytes */
function toBase64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} s */
function fromBase64Url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const enc = new TextEncoder();

/** UTF-8 bytes of a string, cut at 255 bytes without splitting a character. */
function strBytes(s) {
  let b = enc.encode(String(s ?? ''));
  if (b.length <= 255) return b;
  let str = String(s);
  while (b.length > 255) {
    str = Array.from(str).slice(0, -1).join('');
    b = enc.encode(str);
  }
  return b;
}

/**
 * @typedef {{ name?: string | null, date: string, time?: string, timeUnknown?: boolean,
 *   latitude: number, longitude: number, placeLabel?: string }} ShortBirth
 */

/** @param {ShortBirth} b @param {string} place @returns {number[]} */
function personBytes(b, place) {
  const [y, mo, d] = String(b.date).split('-').map(Number);
  const [h, mi] = String(b.time || '00:00').split(':').map(Number);
  const minutes = (h * 60 + mi) | (b.timeUnknown ? 0x8000 : 0);
  const lat = Math.round(Number(b.latitude) * 1e4) & 0xffffff;
  const lon = Math.round(Number(b.longitude) * 1e4) & 0xffffff;
  const name = strBytes(b.name ?? '');
  const pl = strBytes(place);
  return [
    (y >> 8) & 0xff, y & 0xff, mo, d,
    (minutes >> 8) & 0xff, minutes & 0xff,
    (lat >> 16) & 0xff, (lat >> 8) & 0xff, lat & 0xff,
    (lon >> 16) & 0xff, (lon >> 8) & 0xff, lon & 0xff,
    name.length, ...name,
    pl.length, ...pl
  ];
}

/**
 * Pack one or two births into a code. `trim` drops detail when a link would
 * run too long: 1 keeps only the city, 2 drops the place (the calculation only
 * needs the coordinates), 3 also cuts names to 20 characters.
 * @param {ShortBirth[]} people @param {number} [trim]
 */
export function encodeShort(people, trim = 0) {
  const bytes = [VERSION];
  for (const p of people) {
    const full = cityCountry(p.placeLabel);
    const place = trim >= 2 ? '' : trim === 1 ? full.split(',')[0].trim() : full;
    const name = trim >= 3 ? Array.from(String(p.name ?? '')).slice(0, 20).join('') : p.name;
    bytes.push(...personBytes({ ...p, name }, place));
  }
  return toBase64Url(Uint8Array.from(bytes));
}

/**
 * Unpack a code into birth objects (same shape as decodeBirth's), or null when
 * it is malformed, has the wrong number of people or any birth is invalid.
 * @param {string} code @param {number} count  1 for /i/, 2 for /c/
 */
export function decodeShort(code, count) {
  if (!/^[A-Za-z0-9_-]+$/.test(code ?? '')) return null;
  let bytes;
  try {
    bytes = fromBase64Url(code);
  } catch {
    return null;
  }
  if (bytes[0] !== VERSION) return null;
  const dec = new TextDecoder('utf-8', { fatal: true });
  let i = 1;
  const need = (n) => i + n <= bytes.length;
  const signed24 = (v) => (v & 0x800000 ? v - 0x1000000 : v);
  const people = [];
  try {
    while (i < bytes.length) {
      if (!need(12)) return null;
      const y = (bytes[i] << 8) | bytes[i + 1];
      const mo = bytes[i + 2];
      const d = bytes[i + 3];
      const mins = (bytes[i + 4] << 8) | bytes[i + 5];
      const lat = signed24((bytes[i + 6] << 16) | (bytes[i + 7] << 8) | bytes[i + 8]) / 1e4;
      const lon = signed24((bytes[i + 9] << 16) | (bytes[i + 10] << 8) | bytes[i + 11]) / 1e4;
      i += 12;
      const str = () => {
        if (!need(1)) throw new Error('short');
        const n = bytes[i++];
        if (!need(n)) throw new Error('short');
        const s = dec.decode(bytes.subarray(i, i + n));
        i += n;
        return s;
      };
      const name = str();
      const place = str();
      const m = mins & 0x7fff;
      const pad = (v, n = 2) => String(v).padStart(n, '0');
      const q = new URLSearchParams();
      if (name) q.set('n', name);
      q.set('d', `${pad(y, 4)}${pad(mo)}${pad(d)}${pad(Math.floor(m / 60))}${pad(m % 60)}${mins & 0x8000 ? 'u' : ''}`);
      q.set('la', String(lat));
      q.set('lo', String(lon));
      if (place) q.set('p', place);
      const birth = decodeBirth(q);
      if (!birth) return null;
      people.push(birth);
    }
  } catch {
    return null;
  }
  return people.length === count ? people : null;
}

/** Build `<origin>/<lang>/<kind>/<code>`, trimming detail until it fits. */
function shortUrl(kind, people, origin, lang) {
  let url = '';
  for (let trim = 0; trim <= 3; trim++) {
    url = `${origin}/${lang}/${kind}/${encodeShort(people, trim)}`;
    if (url.length <= MAX_URL) break;
  }
  return url;
}

/**
 * Short link to one chart.
 * @param {ShortBirth} birth @param {string} origin @param {string} [lang]
 */
export function buildShortChartUrl(birth, origin, lang = getLocale()) {
  return shortUrl('i', [birth], origin, lang);
}

/**
 * Short link to a composite: each person by first name (the title is always
 * «A + B», so it doesn't travel).
 * @param {{ a: { first: string, birth: any }, b: { first: string, birth: any } }} k
 * @param {string} origin @param {string} lang
 */
export function buildShortCompositeUrl(k, origin, lang) {
  return shortUrl('c', [{ ...k.a.birth, name: k.a.first }, { ...k.b.birth, name: k.b.first }], origin, lang);
}

/**
 * Read a short-link path: `/<lang>/i/<code>` or `/<lang>/c/<code>`, with an
 * optional `.json` suffix. Returns null for any other path.
 * @param {string} pathname
 * @returns {{ lang: string, kind: 'i' | 'c', code: string, json: boolean } | null}
 */
export function parseShortPath(pathname) {
  const m = /^\/([a-z]{2})\/(i|c)\/([A-Za-z0-9_-]+)(\.json)?\/?$/.exec(pathname);
  if (!m) return null;
  return { lang: m[1], kind: /** @type {'i' | 'c'} */ (m[2]), code: m[3], json: !!m[4] };
}
