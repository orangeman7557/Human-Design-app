import { describe, it, expect, vi } from 'vitest';
vi.mock('$lib/i18n/index.svelte.js', () => ({ getLocale: () => 'es', DEFAULT_LOCALE: 'en' }));
import { computeChart } from './chart.js';
import { computeTimeShift } from './time-shift.js';
import { buildProfileJson } from './profile-json.js';
import { chartTextSections } from './chart-text.js';

const madrid = { timezone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 };
const at = (b, k) => {
  const iso = new Date(Date.parse(`${b.date}T${b.time}Z`) + k * 60000).toISOString();
  return { ...b, date: iso.slice(0, 10), time: iso.slice(11, 16) };
};
const sig = (c) =>
  JSON.stringify([c.type, c.strategy, c.authority, c.profile, c.definition, c.cross, c.definedCenters, c.activeChannels, c.activeGates]);

const births = [
  { ...madrid, date: '1984-03-13', time: '09:30' },
  { ...madrid, date: '1992-01-01', time: '00:20' }, // crosses midnight and the year
  { ...madrid, date: '1990-03-25', time: '01:30' }, // clocks go forward in the window
  { ...madrid, date: '1990-03-25', time: '03:20' },
  { ...madrid, date: '1990-09-30', time: '02:30' }, // clocks go back
  { date: '1931-07-04', time: '12:00', timezone: 'Europe/Amsterdam', latitude: 52.37, longitude: 4.9 },
  { date: '2001-11-17', time: '18:42', timezone: 'America/Mexico_City', latitude: 19.43, longitude: -99.13 }
];

describe('changes within ±1 h', () => {
  it('finds exactly the minutes where the full calculation changes', async () => {
    let total = 0;
    for (const b of births) {
      const expected = [];
      for (const dir of [-1, 1]) {
        let prev = sig(await computeChart(b));
        for (let i = 1; i <= 60; i++) {
          const shifted = at(b, dir * i);
          const next = sig(await computeChart(shifted));
          if (next !== prev) expected.push([shifted.time, dir * i]);
          prev = next;
        }
      }
      expect(computeTimeShift(b).map((e) => [e.time, e.minutes]), `${b.date} ${b.time}`).toEqual(expected);
      total += expected.length;
    }
    expect(total).toBeGreaterThan(3);
  }, 60000);

  it('says nothing with an unknown time or unusable data', () => {
    expect(computeTimeShift({ ...births[0], timeUnknown: true })).toBeNull();
    expect(computeTimeShift({ date: 'x', time: 'y' })).toBeNull();
  });

  it('reaches the JSON and the text, in both languages', async () => {
    const b = births[1];
    const chart = await computeChart(b);
    for (const [lang, label] of [['es', 'Si la hora varía ±1 h (cambios acumulados)'], ['en', 'If the time shifts ±1 h (changes add up)']]) {
      const p = buildProfileJson(chart, b, lang);
      const line = Object.fromEntries(chartTextSections(p)[0].rows)[label];
      expect(p.timeShift.changes.length).toBeGreaterThan(0);
      for (const c of p.timeShift.changes) expect(line).toContain(`${c.time} (${c.minutes < 0 ? '−' : '+'}${Math.abs(c.minutes)} min) `);
      expect(line).not.toMatch(/undefined|\[object/);
    }
    const u = buildProfileJson(chart, { ...b, timeUnknown: true }, 'es');
    expect(u.timeShift).toBeUndefined();
  });

  it('says so in two words when nothing changes', () => {
    const p = { language: 'es', birth: {}, timeShift: { changes: [] } };
    expect(chartTextSections(p)[0].rows.at(-1)[1]).toBe('sin cambios');
  });
});
