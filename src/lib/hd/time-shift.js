// What changes if the birth time is up to an hour off (2026-12-22). Recorded
// times are often rounded, so the chart data tells an AI reader which values
// hold and at which minute the others change.
//
// Runs on every shared-link view in the Worker, so it doesn't compute 121
// charts: the longitudes are computed at three instants and interpolated
// (a quadratic through ±1 h is off by ~1e-5° at worst, the Moon's; it moves
// 0.009° a minute), and only the cheap gate and centre logic runs per minute.

import { PLANETS } from './constants.js';
import { dateToJd, getPlanetLongitudes, computeDesignJd } from './ephemeris.js';
import { longitudeToGate } from './gates.js';
import { deriveChart } from './chart.js';
import { localToUtc } from '../geo/timezone.js';

/** How far each way the birth time is moved. */
export const SHIFT_MINUTES = 60;

const MIN_MS = 60_000;

/** The birth moved `k` minutes on the local clock: { date, time }. */
function shiftedClock(birth, k) {
  const iso = new Date(Date.parse(`${birth.date}T${birth.time}Z`) + k * MIN_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** k (minutes on the clock) → UTC ms. Linear unless the clocks change in the window. */
function clockToUtc(birth) {
  const exact = (k) => {
    const c = shiftedClock(birth, k);
    return localToUtc(c.date, c.time, birth.timezone, birth.longitude)?.getTime() ?? NaN;
  };
  const mid = exact(0);
  const span = SHIFT_MINUTES * MIN_MS;
  const steady = mid - exact(-SHIFT_MINUTES) === span && exact(SHIFT_MINUTES) - mid === span;
  return steady ? (k) => mid + k * MIN_MS : exact;
}

/** Gates and lines of a side at any instant of [from, to], interpolated. */
function interpolator(from, to, chart) {
  const mid = (from + to) / 2;
  const longitudes = (side) => Object.fromEntries(PLANETS.map((p) => [p, side[p].longitude]));
  const at = [from, mid, to].map((ms) => {
    // The middle instant is normally the birth itself: already calculated.
    if (ms === mid && chart && Math.abs(dateToJd(new Date(ms)) - chart.meta.personalityJd) < 1e-8) {
      return { personality: longitudes(chart.personality), design: longitudes(chart.design) };
    }
    const jd = dateToJd(new Date(ms));
    const personality = getPlanetLongitudes(jd);
    return { personality, design: getPlanetLongitudes(computeDesignJd(jd, personality.sun)) };
  });
  const near = (x, ref) => ref + ((((x - ref) % 360) + 540) % 360) - 180;
  const curves = (side) =>
    PLANETS.map((planet) => {
      const y1 = at[1][side][planet];
      const y0 = near(at[0][side][planet], y1);
      const y2 = near(at[2][side][planet], y1);
      const b = (y2 - y0) / 2;
      const c = (y0 + y2 - 2 * y1) / 2;
      // Most bodies stay on one line for the whole window: no need to ask
      // again every minute (unless it turns around inside it: |b| <= 2|c|).
      const first = longitudeToGate(y0);
      const last = longitudeToGate(y2);
      const still = Math.abs(b) > 2 * Math.abs(c) && first.gate === last.gate && first.line === last.line;
      return { planet, y1, b, c, fixed: still ? first : null };
    });
  const sides = { personality: curves('personality'), design: curves('design') };
  return (ms, side) => {
    const u = (2 * (ms - from)) / (to - from) - 1; // -1 … 1
    /** @type {Record<string, { gate: number, line: number }>} */
    const out = {};
    for (const { planet, y1, b, c, fixed } of sides[side]) out[planet] = fixed ?? longitudeToGate(y1 + u * b + u * u * c);
    return out;
  };
}

const chKey = (c) => c.join('-');

/** The meaningful differences between two derived charts; null when none. */
function diff(a, b) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of ['type', 'strategy', 'authority', 'profile', 'definition']) {
    if (a[f] !== b[f]) out[f] = { from: a[f], to: b[f] };
  }
  if (a.cross.angle !== b.cross.angle || chKey(a.cross.gates) !== chKey(b.cross.gates)) {
    out.cross = { from: a.cross, to: b.cross };
  }
  const lists = (field, gained, lost, key = (x) => x) => {
    const ka = new Set(a[field].map(key));
    const kb = new Set(b[field].map(key));
    const more = b[field].filter((x) => !ka.has(key(x)));
    const less = a[field].filter((x) => !kb.has(key(x)));
    if (more.length) out[gained] = more;
    if (less.length) out[lost] = less;
  };
  lists('definedCenters', 'centersDefined', 'centersOpened');
  lists('activeChannels', 'channelsGained', 'channelsLost', chKey);
  lists('activeGates', 'gatesGained', 'gatesLost');
  return Object.keys(out).length ? out : null;
}

/**
 * The changes within ±1 h of the birth time, walking away from it: first the
 * earlier minutes, nearest first, then the later ones. Each step is relative to
 * the one before it on its side, and `time` is the first minute that has it.
 * Line changes that don't touch the profile, and a gate passing from one planet
 * to another, are not changes.
 *
 * @param {any} birth  date, time, timezone, longitude, timeUnknown
 * @param {any} [chart]  its computeChart() result, to save a third of the astronomy
 * @returns {{ time: string, minutes: number, changes: Record<string, any> }[] | null}
 *   null when it doesn't apply (unknown time) or can't be computed
 */
export function computeTimeShift(birth, chart) {
  if (!birth || birth.timeUnknown) return null;
  try {
    const utc = clockToUtc(birth);
    const instants = [];
    for (let k = -SHIFT_MINUTES; k <= SHIFT_MINUTES; k++) instants.push(utc(k));
    if (instants.some(Number.isNaN)) return null;
    const positions = interpolator(Math.min(...instants), Math.max(...instants), chart);

    // The chart depends only on the gates and the two Suns' lines, so a minute
    // with the same ones reuses the previous chart (nearly all of them).
    const chartAt = (k, last) => {
      const ms = instants[k + SHIFT_MINUTES];
      const personality = positions(ms, 'personality');
      const design = positions(ms, 'design');
      let key = `${personality.sun.line}/${design.sun.line}`;
      for (const p of PLANETS) key += `,${personality[p].gate},${design[p].gate}`;
      return last?.key === key ? last : { key, chart: deriveChart(personality, design) };
    };

    const out = [];
    const birthChart = chartAt(0);
    for (const dir of [-1, 1]) {
      let prev = birthChart;
      for (let i = 1; i <= SHIFT_MINUTES; i++) {
        const next = chartAt(dir * i, prev);
        const changes = next === prev ? null : diff(prev.chart, next.chart);
        if (changes) out.push({ time: shiftedClock(birth, dir * i).time, minutes: dir * i, changes });
        prev = next;
      }
    }
    return out;
  } catch {
    return null;
  }
}
