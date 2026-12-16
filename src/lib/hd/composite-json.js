// Shareable composite as JSON (Fase 8, piece 8, 2026-12-09). The Worker embeds
// this in the shared composite page (and serves it raw to a JSON request), so
// an AI following a shared composite link reads the computed pair without
// running the SPA. Same approach as profile-json.js, which it reuses for each
// person.
//
// 2026-12-16, after an AI reader's feedback: every composite channel says who
// brings each gate (and a readable sentence with the names), the centres say
// who defines them by name, and both people and the pair carry their
// definition groups and bridge gates.

import { CENTERS } from './constants.js';
import { buildProfileJson, definitionParts } from './profile-json.js';
import { getDisplayLabels, getChannelName, getLocale } from './content/index.js';

const KIND_LABEL = {
  es: {
    electromagnetic: 'electromagnético (cada persona aporta una puerta)',
    companionship: 'compañía (las dos tienen el canal completo)',
    dominance: 'dominio (una lo tiene completo, la otra ninguna de sus puertas)',
    compromise: 'compromiso (una lo tiene completo, la otra solo una puerta)'
  },
  en: {
    electromagnetic: 'electromagnetic (each person brings one gate)',
    companionship: 'companionship (both have the full channel)',
    dominance: 'dominance (one has the full channel, the other neither gate)',
    compromise: 'compromise (one has the full channel, the other one gate)'
  }
};

// Who brings what, in words, with the people's names.
const WHO = {
  es: {
    electromagnetic: '{x} pone la puerta {gx} y {y} la {gy}.',
    companionship: '{a} y {b} tienen las dos el canal completo.',
    dominance: '{h} tiene el canal completo; {o} no tiene ninguna de sus puertas.',
    compromise: '{h} tiene el canal completo; {o} solo tiene la puerta {g}.'
  },
  en: {
    electromagnetic: '{x} brings gate {gx} and {y} gate {gy}.',
    companionship: '{a} and {b} both have the full channel.',
    dominance: '{h} has the full channel; {o} has neither of its gates.',
    compromise: '{h} has the full channel; {o} has only gate {g}.'
  }
};

const STATE_LABEL = {
  es: { both: 'definido en las dos', together: 'definido solo juntas', none: 'abierto', one: 'definido por {name}' },
  en: { both: 'defined in both', together: 'defined only together', none: 'open', one: 'defined by {name}' }
};

const fill = (s, p) => s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? String(p[k]) : m));

/**
 * @param {{ name?: string, a: { first: string, last?: string, birth: any }, b: any }} rec
 * @param {any} chartA @param {any} chartB
 * @param {import('./composite.js').Composite} comp
 * @param {string} [lang]
 */
export function buildCompositeJson(rec, chartA, chartB, comp, lang = getLocale()) {
  const L = getDisplayLabels(lang);
  const K = KIND_LABEL[lang] ?? KIND_LABEL.en;
  const W = WHO[lang] ?? WHO.en;
  const S = STATE_LABEL[lang] ?? STATE_LABEL.en;
  const full = (p) => [p.first, p.last].filter(Boolean).join(' ');
  const person = (p, chart) => buildProfileJson(chart, { ...p.birth, name: full(p) }, lang);
  const names = { a: rec.a.first || 'A', b: rec.b.first || 'B' };
  const other = (s) => (s === 'a' ? 'b' : 'a');

  /** @param {import('./composite.js').CompositeChannel} c */
  function who(c) {
    const [g1, g2] = c.gates;
    if (c.kind === 'electromagnetic') {
      const [x, gx, y, gy] = c.owners[0] === 'a' ? ['a', g1, 'b', g2] : ['a', g2, 'b', g1];
      return fill(W.electromagnetic, { x: names[x], gx, y: names[y], gy });
    }
    if (c.kind === 'companionship') return fill(W.companionship, names);
    const h = c.holder ?? 'a';
    const o = other(h);
    if (c.kind === 'dominance') return fill(W.dominance, { h: names[h], o: names[o] });
    const g = c.owners[0] === 'both' ? g1 : g2;
    return fill(W.compromise, { h: names[h], o: names[o], g });
  }

  const stateLabel = (st) => (st === 'a' || st === 'b' ? fill(S.one, { name: names[st] }) : S[st]);

  return {
    language: lang,
    kind: 'composite',
    name: rec.name || `${names.a} + ${names.b}`,
    // A is always the first person, B the second, everywhere below.
    names,
    people: { a: person(rec.a, chartA), b: person(rec.b, chartB) },
    together: {
      type: comp.type,
      typeLabel: L.type?.[comp.type] ?? comp.type,
      definition: comp.definition,
      definitionLabel: L.definition?.[comp.definition] ?? comp.definition,
      ...definitionParts(comp, lang),
      // "defined-open" centre counts of the pair, e.g. "7-2".
      theme: comp.theme,
      centers: CENTERS.map((c) => ({
        center: c,
        label: L.center?.[c] ?? c,
        state: comp.centerState[c],
        stateLabel: stateLabel(comp.centerState[c])
      })),
      channels: comp.channels.map((c) => ({
        gates: c.gates,
        name: getChannelName(c.gates[0], c.gates[1], lang),
        connection: c.kind,
        connectionLabel: K[c.kind],
        // Who has each gate, in channel order: 'a', 'b' or 'both'.
        gateOwners: c.gates.map((g, i) => ({ gate: g, owner: c.owners[i] })),
        ...(c.holder ? { holder: c.holder } : {}),
        who: who(c)
      })),
      hangingGates: comp.hangingGates.map((g) => ({ gate: g, owner: comp.owner(g) }))
    }
  };
}
