// Shareable profile as JSON (aug 2026). A shared-chart link (/{lang}/chart?…)
// serves this object to non-human requests (AI fetchers, scripts) so they get
// the full computed profile without running the SPA — while a person clicking
// the same link still sees the normal chart. The detection lives in the Worker
// (hooks.server.js); this module only shapes the payload.
//
// Every closed-set value carries both its technical key (the standard HD name,
// language-independent) and a readable label in the link's language, so the AI
// has context either way.

import { CENTERS } from './constants.js';
import { computeTimeShift, SHIFT_MINUTES } from './time-shift.js';
import {
  definitionGroups,
  definitionBridges,
  getDisplayLabels,
  getCrossName,
  getChannelName,
  getPromptTemplates,
  getLocale
} from './content/index.js';

/** Planet order for the activations block (matches the chart's activation table). */
const PLANET_ORDER = [
  'sun', 'earth', 'moon', 'northNode', 'southNode', 'mercury', 'venus',
  'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'
];

/** Reduce a side's activations to { planet: { gate, line } }. */
function sideActivations(side) {
  /** @type {Record<string, { gate: number, line: number }>} */
  const out = {};
  for (const planet of PLANET_ORDER) {
    const a = side?.[planet];
    if (a) out[planet] = { gate: a.gate, line: a.line };
  }
  return out;
}

/**
 * A split definition's groups of connected centres and the gates that would
 * join them (HD-D, added to the JSON on 2026-12-16 at an AI reader's request).
 * Shared with the composite JSON, which reads the pair's definition the same way.
 * @param {any} chart  anything with definedCenters / activeChannels / activeGates
 * @param {string} lang
 */
export function definitionParts(chart, lang) {
  const L = getDisplayLabels(lang);
  const groups = definitionGroups(chart);
  const bridges = definitionBridges(chart);
  return {
    definitionGroups: groups.map((g) => ({ centers: g, labels: g.map((c) => L.center?.[c] ?? c) })),
    ...(bridges.length
      ? {
          // Each gate this chart lacks that would complete a channel between
          // two groups, joining them (e.g. gate 20 with 10 or 57).
          definitionBridges: bridges.map(({ gate, channels }) => ({
            gate,
            channels: channels.map(([a, b]) => ({ gates: [a, b], name: getChannelName(a, b, lang) }))
          }))
        }
      : {})
  };
}

/** What would change if the birth time were up to an hour off, with labels. */
function timeShiftPart(chart, birth, lang) {
  const events = computeTimeShift(birth, chart);
  if (!events) return {};
  const L = getDisplayLabels(lang);
  const channel = ([a, b]) => ({ gates: [a, b], name: getChannelName(a, b, lang) });
  const center = (c) => ({ center: c, label: L.center?.[c] ?? c });
  const shape = {
    channelsGained: (xs) => xs.map(channel),
    channelsLost: (xs) => xs.map(channel),
    centersDefined: (xs) => xs.map(center),
    centersOpened: (xs) => xs.map(center),
    cross: ({ from, to }) => ({
      from: { ...from, name: getCrossName(from, lang) },
      to: { ...to, name: getCrossName(to, lang) }
    })
  };
  for (const f of ['type', 'strategy', 'authority', 'definition']) {
    shape[f] = ({ from, to }) => ({
      from,
      to,
      fromLabel: L[f]?.[from] ?? from,
      toLabel: L[f]?.[to] ?? to
    });
  }
  return {
    timeShift: {
      windowMinutes: SHIFT_MINUTES,
      // Each step says what changes from that minute on, moving away from the
      // given time, on top of the steps nearer to it.
      cumulative: true,
      changes: events.map(({ time, minutes, changes }) => ({
        time,
        minutes,
        ...Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, shape[k] ? shape[k](v) : v]))
      }))
    }
  };
}

/**
 * Build the shareable JSON profile from a computed chart + its birth data.
 * @param {any} chart  result of computeChart()
 * @param {any} birth  the birthData object (name/date/time/place/coords/timezone)
 * @param {string} [lang]
 */
export function buildProfileJson(chart, birth, lang = getLocale()) {
  const L = getDisplayLabels(lang);
  const defined = chart.definedCenters ?? [];
  const open = CENTERS.filter((c) => !defined.includes(c));

  return {
    language: lang,
    birth: {
      name: birth?.name ?? null,
      date: birth?.date ?? null,
      time: birth?.time ?? null,
      place: birth?.placeLabel ?? null,
      latitude: birth?.latitude ?? null,
      longitude: birth?.longitude ?? null,
      timezone: birth?.timezone ?? null,
      // Explicit either way, so a reader never has to infer it from absence.
      timeUnknown: !!birth?.timeUnknown,
      ...(birth?.timeUnknown
        ? { timeNote: String(getPromptTemplates(lang).timeUnknown ?? '').trim() }
        : {})
    },
    type: chart.type,
    typeLabel: L.type?.[chart.type] ?? chart.type,
    strategy: chart.strategy,
    strategyLabel: L.strategy?.[chart.strategy] ?? chart.strategy,
    authority: chart.authority,
    authorityLabel: L.authority?.[chart.authority] ?? chart.authority,
    profile: chart.profile,
    definition: chart.definition,
    definitionLabel: L.definition?.[chart.definition] ?? chart.definition,
    ...definitionParts(chart, lang),
    definedCenters: defined,
    definedCentersLabels: defined.map((c) => L.center?.[c] ?? c),
    openCenters: open,
    openCentersLabels: open.map((c) => L.center?.[c] ?? c),
    activeGates: [...(chart.activeGates ?? [])].sort((a, b) => a - b),
    activeChannels: (chart.activeChannels ?? []).map(([a, b]) => ({
      gates: [a, b],
      name: getChannelName(a, b, lang)
    })),
    cross: chart.cross
      ? {
          angle: chart.cross.angle,
          gates: chart.cross.gates,
          name: getCrossName(chart.cross, lang)
        }
      : null,
    activations: {
      personality: sideActivations(chart.personality),
      design: sideActivations(chart.design)
    },
    ...timeShiftPart(chart, birth, lang)
  };
}
