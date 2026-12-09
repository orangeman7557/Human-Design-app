// Shareable composite links (Fase 8, 2026-12-09): `/<lang>/composite?n=…&a=…&b=…`.
// `n` is the composite's title; `a` and `b` each carry one person's birth in
// the individual link's own terse format (share-link.js), nested as a query
// string, so both directions reuse the same encoder, decoder and validation.
// A person's `n` inside is their full name ("first last").

import { encodeBirth, decodeBirth } from './share-link.js';
import { splitName } from './composite.js';

/** @param {{ first: string, last?: string, birth: any }} p */
function encodePerson(p) {
  const name = [p.first, p.last].filter(Boolean).join(' ');
  return encodeBirth({ ...p.birth, name });
}

/**
 * @param {{ name: string, a: any, b: any }} composite
 * @param {string} origin @param {string} lang
 */
export function buildCompositeUrl(composite, origin, lang) {
  const q = new URLSearchParams();
  if (composite.name) q.set('n', composite.name);
  q.set('a', encodePerson(composite.a));
  q.set('b', encodePerson(composite.b));
  return `${origin}/${lang}/composite?${q.toString()}`;
}

/** True when the query looks like a composite link. */
export function hasCompositeParams(params) {
  return params.has('a') && params.has('b');
}

/**
 * Decode a composite link into `{ name, a, b }` (people as stored in a
 * composite record), or null when either person is missing or malformed.
 * @param {URLSearchParams} params
 */
export function decodeComposite(params) {
  const person = (raw) => {
    if (!raw) return null;
    const birth = decodeBirth(new URLSearchParams(raw));
    if (!birth) return null;
    const { first, last } = splitName(birth.name ?? '');
    const { name, ...rest } = birth;
    return { first: first || '?', last, birth: rest };
  };
  const a = person(params.get('a'));
  const b = person(params.get('b'));
  if (!a || !b) return null;
  return { name: (params.get('n') || '').trim() || `${a.first} + ${b.first}`, a, b };
}
