import { describe, it, expect, vi } from 'vitest';
vi.mock('$lib/i18n/index.svelte.js', () => ({ getLocale: () => 'es', DEFAULT_LOCALE: 'en' }));
import { computeChart } from './chart.js';
import { computeComposite } from './composite.js';
import { buildProfileJson } from './profile-json.js';
import { buildCompositeJson } from './composite-json.js';
import { chartTextSections, compositeTextSections, sectionsToText, textBlockHtml } from './chart-text.js';

const birthA = { name: 'Javi', date: '1984-03-13', time: '09:30', timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038, placeLabel: 'Madrid, España' };
const birthB = { name: 'Ana', date: '1987-08-22', time: '18:15', timezone: 'Europe/Madrid', latitude: 41.3874, longitude: 2.1686, placeLabel: 'Barcelona, España' };
const A = await computeChart(birthA);
const B = await computeChart(birthB);
const rows = (sections) => Object.fromEntries(sections.flatMap((s) => s.rows));

describe('chart as text', () => {
  it('lists the core of the chart in Spanish', () => {
    const r = rows(chartTextSections(buildProfileJson(A, birthA, 'es')));
    expect(r['Nombre']).toBe('Javi');
    expect(r['Tipo']).toBe('Manifestador');
    expect(r['Perfil']).toBe('1/3');
    expect(r['Nacimiento']).toContain('1984-03-13 09:30 · Madrid, España');
    expect(r['Personalidad (consciente)']).toMatch(/^Sol \d+\.\d · Tierra/);
    expect(r['Cruz de encarnación']).toMatch(/\(\d+\/\d+\/\d+\/\d+\)$/);
  });

  it('uses English copy for an English profile, and marks an unknown time', () => {
    const r = rows(chartTextSections(buildProfileJson(A, { ...birthA, timeUnknown: true }, 'en')));
    expect(r['Type']).toBe('Manifestor');
    expect(r['Birth']).toContain('(time unknown)');
    expect(r['Design (unconscious)']).toMatch(/^Sun \d+\.\d/);
  });

  it('builds the composite: each person, then the pair', () => {
    const rec = { name: 'Javi + Ana', a: { first: 'Javi', birth: birthA }, b: { first: 'Ana', birth: birthB } };
    const s = compositeTextSections(buildCompositeJson(rec, A, B, computeComposite(A, B), 'es'));
    expect(s.map((x) => x.title)).toEqual(['Javi', 'Ana', 'Juntas: Javi + Ana']);
    const pair = Object.fromEntries(s[2].rows);
    expect(pair['Tema de conexión']).toMatch(/^\d-\d \(/);
    expect(pair['Canales']).toContain('Javi pone la puerta');
  });

  it('renders escaped, visible HTML with the JSON link, and plain text for copying', () => {
    const p = buildProfileJson(A, { ...birthA, name: 'A <b>' }, 'es');
    const html = textBlockHtml('chart', p, 'https://hdchart.app/es/i/x.json');
    expect(html).toContain('id="hd-share-fallback"');
    expect(html).not.toContain('<b>');
    expect(html).toMatch(/>Perfil: <\/dt><dd[^>]*>1\/3</);
    expect(html).not.toMatch(/aria-hidden|clip-path|display:\s*none|<details|<footer/);
    expect(html).toMatch(/^<main .*<h1[^>]*>Datos de la carta<\/h1><p[^>]*>Datos ya calculados, no es necesario recalcular\.<\/p>/);
    expect(html).toContain('href="https://hdchart.app/es/i/x.json"');
    const txt = sectionsToText('Datos', chartTextSections(p), 'u.json', 'es');
    expect(txt.startsWith('Datos\nDatos ya calculados, no es necesario recalcular.')).toBe(true);
    expect(txt).toContain('Tipo: Manifestador');
    expect(txt.endsWith('Los mismos datos en JSON: u.json')).toBe(true);
  });
});
