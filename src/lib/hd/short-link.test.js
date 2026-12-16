import { describe, it, expect, vi } from 'vitest';

vi.mock('$lib/i18n/index.svelte.js', () => ({ getLocale: () => 'es', DEFAULT_LOCALE: 'en' }));
const { encodeShort, decodeShort, buildShortChartUrl, buildShortCompositeUrl, parseShortPath } = await import('./short-link.js');

const madrid = { name: 'Javier', date: '1984-03-13', time: '09:30', latitude: 40.4168, longitude: -3.7038, placeLabel: 'Madrid, Comunidad de Madrid, España' };
const bcn = { name: 'Irene', date: '1991-07-22', time: '04:15', timeUnknown: true, latitude: 41.3874, longitude: 2.1686, placeLabel: 'Barcelona, Cataluña, España' };
const south = { name: 'Ñandú', date: '1950-12-01', time: '23:59', latitude: -34.6037, longitude: -58.3816, placeLabel: 'Buenos Aires, Argentina' };

describe('short links (2026-12-16)', () => {
  it('roundtrips one birth, negative coordinates and accents included', () => {
    for (const b of [madrid, south]) {
      const [out] = decodeShort(encodeShort([b]), 1);
      expect(out).toMatchObject({ name: b.name, date: b.date, time: b.time, latitude: b.latitude, longitude: b.longitude });
      expect(out.timezone).toBeTruthy();
    }
    expect(decodeShort(encodeShort([madrid]), 1)[0].placeLabel).toBe('Madrid, España');
  });

  it('roundtrips a pair and keeps the unknown-time flag', () => {
    const [a, b] = decodeShort(encodeShort([madrid, bcn]), 2);
    expect(a.name).toBe('Javier');
    expect(a.timeUnknown).toBeUndefined();
    expect(b).toMatchObject({ name: 'Irene', time: '04:15', timeUnknown: true, timezone: 'Europe/Madrid' });
  });

  it('keeps a composite link well under the 250-character limit', () => {
    const url = buildShortCompositeUrl({ a: { first: 'Javier', birth: madrid }, b: { first: 'Irene', birth: bcn } }, 'https://hdchart.app', 'es');
    expect(url).toMatch(/^https:\/\/hdchart\.app\/es\/c\/[A-Za-z0-9_-]+$/);
    expect(url.length).toBeLessThan(130);
    expect(buildShortChartUrl(madrid, 'https://hdchart.app', 'es').length).toBeLessThan(80);
  });

  it('trims detail rather than go over the limit', () => {
    const long = { ...madrid, name: 'María de los Ángeles Fernández-Villaverde y Ruiz de Alarcón', placeLabel: 'San Sebastián de los Reyes, Comunidad de Madrid, España' };
    const url = buildShortCompositeUrl({ a: { first: long.name, birth: long }, b: { first: long.name, birth: long } }, 'https://hdchart.app', 'es');
    expect(url.length + '.json'.length).toBeLessThanOrEqual(250);
    const pair = decodeShort(parseShortPath(new URL(url).pathname).code, 2);
    expect(pair[0].date).toBe('1984-03-13');
  });

  it('rejects garbage, a wrong count and impossible dates', () => {
    expect(decodeShort('!!', 1)).toBeNull();
    expect(decodeShort('AAAA', 1)).toBeNull();
    expect(decodeShort(encodeShort([madrid, bcn]), 1)).toBeNull();
    expect(decodeShort(encodeShort([{ ...madrid, date: '1984-02-31' }]), 1)).toBeNull();
  });

  it('parses the short paths, with and without .json', () => {
    expect(parseShortPath('/es/c/AbC_-1')).toEqual({ lang: 'es', kind: 'c', code: 'AbC_-1', json: false });
    expect(parseShortPath('/en/i/xyz.json')).toEqual({ lang: 'en', kind: 'i', code: 'xyz', json: true });
    expect(parseShortPath('/es/chart')).toBeNull();
  });
});
