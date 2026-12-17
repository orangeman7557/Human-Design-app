import { describe, it, expect, vi } from 'vitest';
vi.mock('$lib/i18n/index.svelte.js', () => ({ getLocale: () => 'es', DEFAULT_LOCALE: 'en' }));
import { computeChart } from './chart.js';
import { computeComposite } from './composite.js';
import { getCompositeInfo, buildCompositePrompts, getCompositeEssentials } from './content/composite-info.js';

const A = await computeChart({ date: '1984-03-13', time: '09:30', timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 });
const B = await computeChart({ date: '1987-08-22', time: '18:15', timezone: 'Europe/Madrid', latitude: 41.3874, longitude: 2.1686 });
const ctx = { k: computeComposite(A, B), A, B, na: 'José', nb: 'María' };

describe('composite drawers', () => {
  it('keeps the gate essence and swaps the state line', () => {
    const g = getCompositeInfo('gate', '20', ctx, 'es');
    expect(g.after).toHaveLength(3);
    expect(g.after[1]).toBe('En esta carta compuesta, la puerta 20 la aporta María. Forma parte de los canales 10-20, 20-34, 20-57.');
    expect(g.after[1]).not.toMatch(/tu carta/i);
    const g6 = getCompositeInfo('gate', '6', ctx, 'es');
    expect(g6.after[1]).toBe('En esta carta compuesta, la puerta 6 la aporta José. Forma parte del canal 6-59, un canal [electromagnético](compConn:electromagnetic).');
  });

  it('names who brings each gate of a channel, by connection kind', () => {
    expect(getCompositeInfo('channel', '6-59', ctx, 'es').after[1]).toMatch(/José pone la \[puerta 6\]\(gate:6\) y María la \[puerta 59\]/);
    expect(getCompositeInfo('channel', '35-36', ctx, 'es').after[1]).toMatch(/dominio.*lo tiene completo José y María no tiene/);
    expect(getCompositeInfo('channel', '5-15', ctx, 'es').after[1]).toMatch(/lo tiene completo María y José solo tiene la \[puerta 5\]/);
    expect(getCompositeInfo('channel', '1-8', ctx, 'en').after[1]).toBe('In this composite channel 1-8 does not complete: between them there is only [gate 1](gate:1).');
  });

  it('gives centres one state line and the matching defined/open text', () => {
    const root = getCompositeInfo('center', 'root', ctx, 'es');
    expect(root.paragraphs[1]).toMatch(/solo juntas/);
    expect(root.paragraphs[2]).toMatch(/^\*\*Definido\*\*/);
    expect(getCompositeInfo('center', 'sacral', ctx, 'es').paragraphs[1]).toMatch(/lo define María y José lo tiene abierto/);
    expect(getCompositeInfo('center', 'head', ctx, 'es').paragraphs[2]).toMatch(/^\*\*Indefinido\*\*/);
  });

  it('has drawers for the pair and the connection kinds in both languages', () => {
    for (const lang of ['es', 'en']) {
      expect(getCompositeInfo('compType', 'manifesting-generator', ctx, lang).paragraphs).toHaveLength(3);
      // General drawers ('all'): the concept plus every option, the pair's own in gold.
      for (const kind of ['compType', 'compDefinition', 'compTheme']) {
        const all = getCompositeInfo(kind, 'all', ctx, lang);
        expect(all.title).toBeTruthy();
        expect(all.related.items.filter((i) => i.current)).toHaveLength(1);
        expect(all.related.items.every((i) => i.note)).toBe(true);
      }
      expect(getCompositeInfo('compDefinition', 'single', ctx, lang).paragraphs).toHaveLength(2);
      expect(getCompositeInfo('compTheme', '7-2', ctx, lang).paragraphs).toHaveLength(3);
      const theme = getCompositeInfo('compTheme', '4-5', ctx, lang);
      expect(theme.related.items.find((i) => i.current).key).toBe('5-4');
      expect(getCompositeInfo('compConn', 'dominance', ctx, lang).related.items.filter((i) => i.current)).toHaveLength(1);
      for (const k of ['electromagnetic', 'companionship', 'dominance', 'compromise']) {
        expect(getCompositeInfo('compConn', k, ctx, lang).title).toBeTruthy();
      }
    }
    expect(getCompositeInfo('compTheme', '3-6', ctx, 'en').paragraphs[0]).toMatch(/^\*\*5 Defined Centers or Fewer/);
  });
});

describe('composite prompts', () => {
  it('spells both people out and leaves no placeholder behind', () => {
    for (const lang of ['es', 'en']) {
      for (const [kind, key] of [['gate', '20'], ['gate', '2'], ['channel', '5-15'], ['channel', '6-59'], ['channel', '1-8'], ['center', 'root'], ['center', 'sacral'], ['compType', 'manifesting-generator'], ['compDefinition', 'single'], ['compTheme', '7-2'], ['compConn', 'dominance'], ['compType', 'all'], ['compDefinition', 'all'], ['compTheme', 'all']]) {
        const p = buildCompositePrompts(kind, key, ctx, lang);
        expect(p.general).not.toMatch(/\{\w+\}/);
        expect(p.chart).not.toMatch(/\{\w+\}/);
        expect(p.chart).toMatch(/José/);
        expect(p.chart).toMatch(/María/);
      }
    }
    const linked = buildCompositePrompts('gate', '20', ctx, 'es', 'https://hdchart.app/es/composite?a=1&b=2');
    expect(linked.chart).toMatch(/^En el marco del Diseño Humano, en la carta compuesta de José y María, ¿me explicas en detalle la puerta 20/);
    expect(linked.chart).toMatch(/\n\nConsulta el siguiente enlace \(la página incluye todos los datos en formato JSON\) .*: https:\/\/hdchart\.app\/es\/composite\?a=1&b=2$/);
    expect(linked.chart.length).toBeLessThan(buildCompositePrompts('gate', '20', ctx, 'es').chart.length);
    expect(linked.general).not.toMatch(/hdchart/);
    expect(buildCompositePrompts('channel', '5-15', ctx, 'en').chart).toMatch(/can you explain in detail channel 5-15, which in this composite is a compromise channel \(María has it complete and José only gate 5\)\?$/);
  });
  it('asks for a sectioned report from the overview drawer when there is a link', () => {
    for (const lang of ['es', 'en']) {
      const p = buildCompositePrompts('compOverview', 'all', ctx, lang, 'https://hdchart.app/es/c/AB').chart;
      expect(p).toContain('José');
      expect(p).toContain('María');
      expect(p.endsWith('https://hdchart.app/es/c/AB')).toBe(true);
      expect(p.split('\n- ')).toHaveLength(9);
      expect(p).not.toMatch(/\{\w+\}/);
    }
  });
});

describe('composite essentials (UX-5)', () => {
  it('says what each person picks up from the other, names only', () => {
    const e = getCompositeEssentials(ctx.k.theme, 'es', ctx);
    expect(e.gives).toMatch(/^Cuando \*\*José\*\* está con \*\*María\*\*, /);
    expect(e.gives).toMatch(/conviene disfrutarla sin confundirla con la propia/);
    expect(e.gives).not.toMatch(/\b(él|ella)\b/);
  });
  it('covers the same-centres and one-sided cases', () => {
    expect(getCompositeEssentials('5-4', 'es', { A, B: A, na: 'José', nb: 'María' }).gives).toMatch(/definen los mismos centros/);
    const one = getCompositeEssentials('5-4', 'en', { A, B: { definedCenters: [] }, na: 'José', nb: 'María' }).gives;
    expect(one).toMatch(/^Around \*\*José\*\*, \*\*María\*\* /);
    expect(one).toMatch(/\*\*José\*\*, for their part, has no open center that \*\*María\*\* defines/);
  });
});

describe('composite essentials: what only appears together', () => {
  it('fuses centres defined only together with a joined definition', async () => {
    const J = await computeChart({ date: '1984-03-13', time: '09:30', timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 });
    const I = await computeChart({ date: '1991-11-22', time: '23:50', timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7035 });
    const pair = { A: J, B: I, na: 'Javi', nb: 'Irene' };
    const es = getCompositeEssentials(computeComposite(J, I).theme, 'es', pair).together;
    expect(es).toBe('Y hay algo que solo aparece cuando las dos personas están juntas: sacan más fuerza de voluntad y piensan con más certeza. Además, la definición partida de **Javi** queda unida, y eso suele vivirse como encontrar una pieza que faltaba. A las dos les conviene no olvidar que todo eso nace de estar juntas, no de la carta de cada una.');
    const en = getCompositeEssentials(computeComposite(J, I).theme, 'en', pair).together;
    expect(en).toMatch(/^And there’s something that only shows up when the two of them are together: they find more willpower and feel more certain in their thinking\. On top of that, \*\*Javi\*\*’s split definition joins up/);
  });
  it('is absent when nothing new appears, and "y" becomes "e" before Irene', () => {
    const same = getCompositeEssentials('5-4', 'es', { A, B: A, na: 'José', nb: 'Irene' });
    expect(same.together).toBeNull();
    expect(same.gives).toMatch(/^\*\*José\*\* e \*\*Irene\*\* definen los mismos centros/);
    expect(getCompositeEssentials('5-4', 'es', { A, B: A, na: 'José', nb: 'Iago' }).gives).toMatch(/\*\* y \*\*Iago/);
  });
});
