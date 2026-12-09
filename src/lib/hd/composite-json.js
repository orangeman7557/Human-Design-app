// Shareable composite as JSON (Fase 8, piece 8, 2026-12-09). The Worker embeds
// this in the /<lang>/composite?… page (and serves it raw to a JSON-only
// request), so an AI following a shared composite link reads the computed pair
// without running the SPA. Same approach as profile-json.js, which it reuses
// for each person.

import { CENTERS } from './constants.js';
import { buildProfileJson } from './profile-json.js';
import { getDisplayLabels, getChannelName, getLocale } from './content/index.js';

const KIND_LABEL = {
  es: {
    electromagnetic: 'electromagnético (cada persona aporta una puerta)',
    companionship: 'compañía (las dos tienen el canal completo)',
    dominance: 'dominancia (una lo tiene completo, la otra ninguna de sus puertas)',
    compromise: 'compromiso (una lo tiene completo, la otra solo una puerta)'
  },
  en: {
    electromagnetic: 'electromagnetic (each person brings one gate)',
    companionship: 'companionship (both have the full channel)',
    dominance: 'dominance (one has the full channel, the other neither gate)',
    compromise: 'compromise (one has the full channel, the other one gate)'
  }
};

const STATE_LABEL = {
  es: { a: 'definido por A', b: 'definido por B', both: 'definido en las dos', together: 'definido solo juntas', none: 'abierto' },
  en: { a: 'defined by A', b: 'defined by B', both: 'defined in both', together: 'defined only together', none: 'open' }
};

/**
 * @param {{ name?: string, a: { first: string, last?: string, birth: any }, b: any }} rec
 * @param {any} chartA @param {any} chartB
 * @param {import('./composite.js').Composite} comp
 * @param {string} [lang]
 */
export function buildCompositeJson(rec, chartA, chartB, comp, lang = getLocale()) {
  const L = getDisplayLabels(lang);
  const K = KIND_LABEL[lang] ?? KIND_LABEL.en;
  const S = STATE_LABEL[lang] ?? STATE_LABEL.en;
  const full = (p) => [p.first, p.last].filter(Boolean).join(' ');
  const person = (p, chart) => buildProfileJson(chart, { ...p.birth, name: full(p) }, lang);

  return {
    language: lang,
    kind: 'composite',
    name: rec.name || null,
    people: { a: person(rec.a, chartA), b: person(rec.b, chartB) },
    together: {
      type: comp.type,
      typeLabel: L.type?.[comp.type] ?? comp.type,
      definition: comp.definition,
      definitionLabel: L.definition?.[comp.definition] ?? comp.definition,
      // "defined-open" centre counts of the pair, e.g. "7-2".
      theme: comp.theme,
      centers: CENTERS.map((c) => ({
        center: c,
        label: L.center?.[c] ?? c,
        state: comp.centerState[c],
        stateLabel: S[comp.centerState[c]]
      })),
      channels: comp.channels.map((c) => ({
        gates: c.gates,
        name: getChannelName(c.gates[0], c.gates[1], lang),
        connection: c.kind,
        connectionLabel: K[c.kind],
        ...(c.holder ? { holder: c.holder } : {})
      })),
      hangingGates: comp.hangingGates.map((g) => ({ gate: g, owner: comp.owner(g) }))
    }
  };
}
