import { describe, it, expect, vi } from 'vitest';

// The content module reads the active locale from a Svelte rune store; tests
// pass the language explicitly, so a plain stand-in is enough.
vi.mock('$lib/i18n/index.svelte.js', () => ({ getLocale: () => 'es', DEFAULT_LOCALE: 'en' }));
import { definitionBridges, getElementInfo } from './content/index.js';

// The author's chart (1984-03-13 09:30 Madrid): split, G + Spleen | Throat + Solar Plexus.
const AUTHOR = {
  definition: 'split',
  definedCenters: ['throat', 'g', 'spleen', 'solarPlexus'],
  activeChannels: [[10, 57], [35, 36]],
  activeGates: [1, 5, 6, 9, 10, 11, 12, 14, 16, 23, 30, 35, 36, 38, 44, 50, 57, 62]
};

describe('definitionBridges (HD-D)', () => {
  it('finds the gates that would join the two groups', () => {
    const b = definitionBridges(AUTHOR);
    expect(b.map((x) => x.gate)).toEqual([20, 8, 48]);
    expect(b[0].channels).toEqual([[10, 20], [20, 57]]);
    expect(b[1].channels).toEqual([[1, 8]]);
  });

  it('is empty for single and no definition', () => {
    expect(definitionBridges({ definedCenters: ['g', 'throat'], activeChannels: [[1, 8]], activeGates: [1, 8] })).toEqual([]);
    expect(definitionBridges({ definedCenters: [], activeChannels: [], activeGates: [3] })).toEqual([]);
    expect(definitionBridges(null)).toEqual([]);
  });

  it('shows the bridges only in the chart’s own definition drawer', () => {
    const own = getElementInfo('definition', 'split', 'es', AUTHOR);
    expect(own.facts[0].label).toBe('Puertas puente');
    expect(own.facts[0].rows.map((r) => r.chip.key)).toEqual(['20', '20', '8', '48']);
    expect(own.facts[0].rows[0].note).toBe('canal 10-20: G con Garganta');
    expect(own.facts[0].rows[1].note).toBe('canal 20-57: Garganta con Bazo');
    const groups = own.paragraphs.find((x) => x?.facts).facts;
    expect(groups.map((f) => f.label)).toEqual(['Grupo 1', 'Grupo 2']);
    expect(groups.map((f) => f.rows.map((r) => r.chip.key))).toEqual([['throat', 'solarPlexus'], ['g', 'spleen']]);
    expect(own.after[0]).toMatch(/^Esta separación \(split\) no es una carencia/);
    expect(getElementInfo('definition', 'triple-split', 'es', AUTHOR).facts).toBeUndefined();
    expect(getElementInfo('definition', 'split', 'en', AUTHOR).facts[0].label).toBe('Bridging Gates');
  });
});
