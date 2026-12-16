import { describe, it, expect, vi } from 'vitest';
vi.mock('$lib/i18n/index.svelte.js', () => ({ getLocale: () => 'es', DEFAULT_LOCALE: 'en' }));
import { computeChart } from './chart.js';
import { computeComposite, splitName, suggestCompositeName, centerGroups } from './composite.js';

// A = the author's chart (Manifestor, split G+Spleen | Throat+Solar Plexus).
// B = a fixed example (1987-08-22 18:15 Barcelona, Manifesting Generator, single).
const A = await computeChart({ date: '1984-03-13', time: '09:30', timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 });
const B = await computeChart({ date: '1987-08-22', time: '18:15', timezone: 'Europe/Madrid', latitude: 41.3874, longitude: 2.1686 });
const C = computeComposite(A, B);
const byKind = (k) => C.channels.filter((c) => c.kind === k).map((c) => c.gates.join('-'));

describe('computeComposite', () => {
  it('reads the two example charts as expected', () => {
    expect(A.type).toBe('manifestor');
    expect(B.type).toBe('manifesting-generator');
    expect(B.definition).toBe('single');
  });

  it('classifies every composite channel into the four connection kinds', () => {
    expect(byKind('electromagnetic')).toEqual(['6-59', '10-20', '10-34', '16-48', '20-57', '27-50', '28-38', '34-57']);
    expect(byKind('companionship')).toEqual([]);
    expect(byKind('dominance')).toEqual(['10-57', '20-34', '21-45', '25-51', '29-46', '35-36']);
    expect(byKind('compromise')).toEqual(['5-15', '26-44']);
    const c515 = C.channels.find((c) => c.gates.join('-') === '5-15');
    expect(c515.holder).toBe('b');
    expect(c515.owners).toEqual(['both', 'b']);
    expect(C.channels.find((c) => c.gates.join('-') === '35-36').holder).toBe('a');
  });

  it('gives each centre one of the five states', () => {
    expect(C.centerState).toEqual({
      head: 'none', ajna: 'none', throat: 'both', g: 'both', heart: 'b',
      spleen: 'both', solarPlexus: 'a', sacral: 'b', root: 'together'
    });
  });

  it('derives definition, type, theme and hanging gates of the pair', () => {
    expect(C.definition).toBe('single');
    expect(C.type).toBe('manifesting-generator');
    expect(C.theme).toBe('7-2');
    expect(C.hangingGates).toEqual([1, 3, 9, 11, 12, 14, 23, 30, 33, 58, 62]);
    expect(C.owner(11)).toBe('both');
    expect(C.owner(1)).toBe('a');
    expect(C.owner(3)).toBe('b');
    expect(C.owner(2)).toBe('none');
  });

  it('works out what each person receives from the other', () => {
    expect(C.sides.a.newCenters).toEqual(['heart', 'sacral', 'root']);
    expect(C.sides.a.bridgeGates).toEqual([15, 20, 26, 27, 28, 34, 48, 59]);
    // 20 and 48 join A's two groups (G+Spleen with Throat+Solar Plexus).
    expect(C.sides.a.splitGates).toEqual([20, 48]);
    expect(C.sides.b.newCenters).toEqual(['solarPlexus', 'root']);
    expect(C.sides.b.splitGates).toEqual([]);
    expect(C.sides.b.newChannels.map((g) => g.join('-'))).not.toContain('20-34');
  });

  it('is symmetric when the order is swapped', () => {
    const R = computeComposite(B, A);
    expect(R.centerState.solarPlexus).toBe('b');
    expect(R.sides.b.splitGates).toEqual([20, 48]);
    expect(R.theme).toBe(C.theme);
    expect(R.channels.find((c) => c.gates.join('-') === '5-15').holder).toBe('a');
  });

  it('pairs a chart with itself as pure companionship', () => {
    const S = computeComposite(A, A);
    expect(S.channels.every((c) => c.kind === 'companionship')).toBe(true);
    expect(Object.values(S.centerState).every((s) => s === 'both' || s === 'none')).toBe(true);
    expect(S.sides.a.newCenters).toEqual([]);
  });
});

describe('names', () => {
  it('splits a full name into first word and the rest', () => {
    expect(splitName('José Miguel Peres')).toEqual({ first: 'José', last: 'Miguel Peres' });
    expect(splitName('  Lucía ')).toEqual({ first: 'Lucía', last: '' });
    expect(splitName('')).toEqual({ first: '', last: '' });
  });
  it('suggests "First + First"', () => {
    expect(suggestCompositeName('José Miguel Peres', 'María Rodríguez')).toBe('José + María');
  });
});

describe('centerGroups', () => {
  it('numbers the connected groups', () => {
    const g = centerGroups(['throat', 'g', 'spleen', 'solarPlexus'], [[10, 57], [35, 36]]);
    expect(g.g).toBe(g.spleen);
    expect(g.throat).toBe(g.solarPlexus);
    expect(g.g).not.toBe(g.throat);
  });
});

describe('composite link', async () => {
  const { buildCompositeUrl, decodeComposite, hasCompositeParams } = await import('./composite-link.js');
  const birth = { date: '1984-03-13', time: '09:30', timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038, placeLabel: 'Madrid, Comunidad de Madrid, España' };
  it('roundtrips both people; the title is always «A + B»', () => {
    const url = buildCompositeUrl(
      { name: 'José + María', a: { first: 'María José', last: 'Peres', birth }, b: { first: 'María', last: '', birth: { ...birth, date: '1987-08-22', time: '18:15', timeUnknown: true } } },
      'https://hdchart.app', 'es'
    );
    expect(url).toMatch(/^https:\/\/hdchart\.app\/es\/composite\?a=/);
    const params = new URL(url).searchParams;
    expect(hasCompositeParams(params)).toBe(true);
    const k = decodeComposite(params);
    expect(k.name).toBe('María José + María');
    // First name only, compound names whole; a stored surname is not sent.
    expect(k.a).toMatchObject({ first: 'María José', last: '' });
    expect(k.a.birth).toMatchObject({ date: '1984-03-13', time: '09:30', timezone: 'Europe/Madrid', placeLabel: 'Madrid, España' });
    expect(k.b.birth.timeUnknown).toBe(true);
    expect(k.b.last).toBe('');
  });
  it('rejects a link with a broken person', () => {
    expect(decodeComposite(new URLSearchParams('a=d%3D19841399&b=x'))).toBeNull();
    expect(decodeComposite(new URLSearchParams('n=x'))).toBeNull();
  });
});

import { buildCompositeJson } from './composite-json.js';

describe('composite JSON for AI (piece 8)', () => {
  it('carries both people, the pair and every channel with its connection', () => {
    const birth = (d, t, la, lo) => ({ date: d, time: t, timezone: 'Europe/Madrid', latitude: la, longitude: lo });
    const rec = {
      name: 'José + María',
      a: { first: 'José', last: 'Peres', birth: birth('1984-03-13', '09:30', 40.4168, -3.7038) },
      b: { first: 'María', last: '', birth: birth('1987-08-22', '18:15', 41.3874, 2.1686) }
    };
    const j = buildCompositeJson(rec, A, B, C, 'es');
    expect(j.kind).toBe('composite');
    expect(j.people.a.birth.name).toBe('José Peres');
    expect(j.people.b.birth.name).toBe('María');
    expect(j.together.theme).toBe('7-2');
    expect(j.together.channels).toHaveLength(16);
    expect(j.together.channels.find((c) => c.gates.join('-') === '5-15')).toMatchObject({ connection: 'compromise', holder: 'b' });
    expect(j.together.centers).toHaveLength(9);
    expect(JSON.parse(JSON.stringify(j))).toEqual(j);
  });
  it('says who brings each gate, by name, and carries the definition parts (2026-12-16)', () => {
    const birth = (d, t, la, lo) => ({ date: d, time: t, timezone: 'Europe/Madrid', latitude: la, longitude: lo });
    const rec = {
      name: 'José + María',
      a: { first: 'José', last: '', birth: birth('1984-03-13', '09:30', 40.4168, -3.7038) },
      b: { first: 'María', last: '', birth: birth('1987-08-22', '18:15', 41.3874, 2.1686) }
    };
    const j = buildCompositeJson(rec, A, B, C, 'es');
    const comp = j.together.channels.find((c) => c.gates.join('-') === '5-15');
    expect(comp.who).toMatch(/^María tiene el canal completo; José solo tiene la puerta (5|15)\.$/);
    const shared = comp.gateOwners.find((g) => g.owner === 'both');
    expect(comp.who).toContain(`la puerta ${shared.gate}.`);
    for (const c of j.together.channels.filter((c) => c.connection === 'electromagnetic')) {
      expect(c.who).toMatch(/^José pone la puerta \d+ y María la \d+\.$/);
      const a = c.gateOwners.find((g) => g.owner === 'a').gate;
      expect(c.who).toContain(`José pone la puerta ${a} `);
    }
    expect(j.together.centers.some((c) => c.stateLabel === 'definido por José' || c.stateLabel === 'definido por María')).toBe(true);
    // The author's chart is split (G + Spleen | Throat + Solar Plexus): two
    // groups and the bridge gates 20, 8 and 48.
    expect(j.people.a.definitionGroups).toHaveLength(2);
    expect(j.people.a.definitionBridges.map((b) => b.gate)).toEqual([20, 8, 48]);
    expect(j.together.definitionGroups.length).toBeGreaterThan(0);
  });
});
