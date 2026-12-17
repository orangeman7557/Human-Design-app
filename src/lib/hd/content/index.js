// Element content access — Phase 6.A.
//
// Single entry point over the per-language content modules. Today only
// Spanish exists; adding a language is registering it in LANGS. Callers
// pass the element `kind` ('type', and later 'center', 'channel', …) and
// `key`, and optionally a language.

import es from './es.js';
import en from './en.js';
import { CENTER_BY_GATE, CHANNELS, GATES_BY_CENTER, CENTER_GATE_ORDER, CENTERS, GATE_WHEEL, crossQuartet, quarterGates } from '../constants.js';
import { getLocale, DEFAULT_LOCALE } from '$lib/i18n/index.svelte.js';

const LANGS = { es, en };
// Re-exported so report.js / prompts.js default their `lang` to the active
// locale from one place (they already import from here).
export { getLocale };

function pack(lang) {
  return LANGS[lang] ?? LANGS[DEFAULT_LOCALE];
}

/** Capitalise the first letter (for names embedded in a title). */
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/**
 * Fill `{name}` placeholders in a template string (Phase M). Templates live in
 * the language pack so a new language translates grammar-bound connective text
 * (articles, gender, word order) without touching code.
 * @param {string} str
 * @param {Record<string, any>} [params]
 */
export function fillTpl(str, params) {
  if (params == null || typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** Prompt templates (frame, subjects, chart descriptor) for the active language. */
export function getPromptTemplates(lang = getLocale()) {
  return pack(lang).promptTemplates;
}

/** Element-drawer scaffolding (composed titles, fact labels, state codas). */
export function getDrawerText(lang = getLocale()) {
  return pack(lang).drawer;
}

/** Initial-report scaffolding (section titles, closing prompt). */
/** Composite-chart texts (Fase 8). */
export function getCompositeText(lang = getLocale()) {
  return pack(lang).composite;
}

export function getReportShell(lang = getLocale()) {
  return pack(lang).reportShell;
}

/**
 * Connected groups of defined centres (joined by active channels), each group's
 * centres in canonical order — so a split definition can name which centres fall
 * together. Mirrors computeDefinition's graph in chart.js (and report.js).
 * @param {any} chart
 * @returns {string[][]}
 */
export function definitionGroups(chart) {
  const defined = chart?.definedCenters ?? [];
  const set = new Set(defined);
  if (set.size === 0) return [];
  /** @type {Record<string, Set<string>>} */
  const adj = {};
  for (const c of defined) adj[c] = new Set();
  for (const [g1, g2] of chart.activeChannels ?? []) {
    const c1 = CENTER_BY_GATE[g1];
    const c2 = CENTER_BY_GATE[g2];
    if (c1 !== c2 && set.has(c1) && set.has(c2)) {
      adj[c1].add(c2);
      adj[c2].add(c1);
    }
  }
  const visited = new Set();
  const groups = [];
  for (const start of CENTERS) {
    if (!set.has(start) || visited.has(start)) continue;
    const group = [];
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      if (visited.has(cur)) continue;
      visited.add(cur);
      group.push(cur);
      for (const n of adj[cur]) if (!visited.has(n)) queue.push(n);
    }
    group.sort((a, b) => CENTERS.indexOf(a) - CENTERS.indexOf(b));
    groups.push(group);
  }
  return groups;
}

/**
 * Bridge gates of a split chart (HD-D): each one, if activated, would complete
 * a channel between two of the chart's separate groups of defined centres.
 * A channel qualifies when its two centres sit in different groups and exactly
 * one of its gates is active; the missing gate is the bridge. One gate can
 * bridge through several channels (e.g. 20 with both 10 and 57).
 * @param {{ definedCenters?: string[], activeChannels?: [number, number][], activeGates?: number[] } | null} chart
 * @returns {{ gate: number, channels: [number, number][] }[]} most channels first, then by gate number
 */
export function definitionBridges(chart) {
  const groups = definitionGroups(chart);
  if (groups.length < 2) return [];
  /** @type {Record<string, number>} */
  const groupOf = {};
  groups.forEach((g, i) => g.forEach((c) => (groupOf[c] = i)));
  const active = new Set(chart?.activeGates ?? []);
  /** @type {Map<number, [number, number][]>} */
  const byGate = new Map();
  for (const [a, b] of CHANNELS) {
    const ga = groupOf[CENTER_BY_GATE[a]];
    const gb = groupOf[CENTER_BY_GATE[b]];
    if (ga === undefined || gb === undefined || ga === gb) continue;
    if (active.has(a) === active.has(b)) continue;
    const missing = active.has(a) ? b : a;
    if (!byGate.has(missing)) byGate.set(missing, []);
    byGate.get(missing).push([a, b]);
  }
  return [...byGate.entries()]
    .map(([gate, channels]) => ({ gate, channels }))
    .sort((x, y) => y.channels.length - x.channels.length || x.gate - y.gate);
}

/** Facts block for the bridge gates: grey gate chips (not active in the chart),
 *  each noting the channel it would complete and the centres it would join. */
function bridgeFacts(chart, lang = getLocale()) {
  const bridges = definitionBridges(chart);
  if (!bridges.length) return null;
  const p = pack(lang);
  const D = p.drawer;
  const centerLbl = p.labels?.center ?? {};
  // One row per channel, so a gate that bridges twice (20 with 10 and with 57)
  // shows twice instead of wrapping one long note.
  const name = (g) => centerLbl[CENTER_BY_GATE[g]] ?? CENTER_BY_GATE[g];
  const rows = bridges.flatMap(({ gate, channels }) =>
    channels.map(([a, b]) => ({
      chip: { label: String(gate), kind: 'gate', key: String(gate), active: false },
      note: fillTpl(D.bridgeVia, { channel: `${a}-${b}`, from: name(a), to: name(b) })
    }))
  );
  return [{ label: D.factBridges, tip: D.tipBridges, rows }];
}

/**
 * Explanatory content for an element, or null when none is written yet.
 * @param {string} kind  e.g. 'type'
 * @param {string} key   e.g. 'generator'
 * @param {string} [lang]
 * @returns {{ title: string, paragraphs: string[] } | null}
 */
export function getElementInfo(kind, key, lang = getLocale(), chart = null) {
  const entry = pack(lang)[kind]?.[key];
  if (!entry) return null;
  // Centres are stored split (fn/defined/open) — Phase 7. The chip "i" shows the
  // function plus both states; the report uses getCenterReport for just one.
  // A centre also lists its channels and gates as a schematic facts block, in
  // the same style as the gate/channel drawers (text audit, jul 2026). When a
  // chart is supplied, its channels/gates active here are gold, the rest grey.
  if (kind === 'center') {
    return {
      title: entry.title,
      paragraphs: [entry.fn, entry.defined, entry.open],
      facts: centerFacts(key, lang, chart)
    };
  }
  // Closed-set categories append the full set of possibilities (text audit,
  // jul 2026): a compact clickable schema with the current element highlighted.
  // The "Definición" card was merged into the Centres card (2026-07-22), so it
  // no longer has a concept "i" of its own — every concrete definition drawer
  // now opens with the general framing that "i" used to carry.
  if (kind === 'definition') {
    const D = pack(lang).drawer;
    const rel = relatedIndex(kind, key, lang);
    // General framing first, then this definition as a real heading inside the
    // body (accent-coloured, on its own line) so the switch from the general to
    // the concrete is unmissable. Only in the chart's OWN definition drawer (a
    // split/triple/quad with 2+ groups) do we insert a lead-in + the chips of
    // which centres fall together — not when browsing another definition from
    // the index, and not for single / no-definition (aug 2026 fix).
    const own = key === chart?.definition;
    const groups = own ? definitionGroups(chart) : [];
    let body = [...entry.paragraphs];
    /** @type {string[] | undefined} */
    let after;
    if (groups.length >= 2) {
      // Own split drawer (HD-D, dec 2026): first paragraph, the groups as rows
      // of centre chips ("Grupo 1:" like the bridges block), the bridge explanation, the bridge gates (facts), and
      // the closing paragraph (the third one) after them.
      const centerLbl = pack(lang).labels?.center ?? {};
      const groupFacts = {
        facts: groups.map((g, i) => ({
          label: fillTpl(D.groupLabel, { n: i + 1 }),
          inline: true,
          rows: g.map((c) => ({ chip: { label: centerLbl[c] ?? c, kind: 'center', key: c } }))
        }))
      };
      const [first, ...rest] = entry.paragraphs;
      if (rest.length >= 2) after = [/** @type {string} */ (rest.pop())];
      body = [first, D.definitionGroupsLead, groupFacts, ...rest];
    }
    const withIntro = {
      ...entry,
      paragraphs: [D.definitionIntro, { subhead: entry.title }, ...body]
    };
    const bridges = groups.length >= 2 ? bridgeFacts(chart, lang) : null;
    if (bridges) withIntro.facts = bridges;
    if (after) withIntro.after = after;
    return rel ? { ...withIntro, related: rel } : withIntro;
  }
  const rel = relatedIndex(kind, key, lang);
  return rel ? { ...entry, related: rel } : entry;
}

/** Closed-set schema ({ heading, items, hasPct }) for a category, with
 *  `currentKeys` highlighted, or null when the category has no closed set. */
function relatedIndex(kind, currentKeys, lang = getLocale()) {
  const idx = pack(lang).relatedIndex?.[kind];
  if (!idx) return null;
  const cur = new Set((Array.isArray(currentKeys) ? currentKeys : [currentKeys]).map(String));
  const items = Object.entries(idx.items).map(([k, it]) => ({
    kind,
    key: k,
    label: it.label,
    note: it.note,
    pct: it.pct ?? null,
    current: cur.has(String(k))
  }));
  return { heading: idx.heading, items, hasPct: items.some((i) => i.pct) };
}

/** A centre's schematic facts: its channels (with names) and its gates (with
 *  themes), each a clickable chip row — mirrors the gate/channel drawers. */
function centerFacts(center, lang = getLocale(), chart = null) {
  const p = pack(lang);
  const D = p.drawer;
  // Gates and channels are listed in the centre's clockwise bodygraph order, not
  // numerically — the order they actually read around the centre on the chart.
  const order = CENTER_GATE_ORDER[center] ?? GATES_BY_CENTER[center] ?? [];
  const pos = (g) => {
    const i = order.indexOf(g);
    return i === -1 ? 99 : i;
  };
  const inCenterGate = ([a, b]) => (CENTER_BY_GATE[a] === center ? a : b);
  const chans = CHANNELS.filter(([a, b]) => CENTER_BY_GATE[a] === center || CENTER_BY_GATE[b] === center).sort(
    (x, y) => pos(inCenterGate(x)) - pos(inCenterGate(y))
  );
  const gates = [...order];
  // With a chart: gold only the channels/gates active here, grey the rest. With
  // no chart (a reference view), leave them all gold (active === undefined).
  const activeGates = chart ? new Set(chart.activeGates ?? []) : null;
  const activeChans = chart ? new Set((chart.activeChannels ?? []).map(([a, b]) => `${a}-${b}`)) : null;
  return [
    {
      label: D.factChannels,
      rows: chans.map(([a, b]) => {
        const k = `${a}-${b}`;
        const name = p.channel?.[k]?.name;
        return {
          chip: { label: k, kind: 'channel', key: k, active: activeChans ? activeChans.has(k) : undefined },
          note: name ?? null
        };
      })
    },
    {
      label: D.factGates,
      rows: gates.map((g) => {
        const t = gateTheme(g, lang);
        return {
          chip: { label: String(g), kind: 'gate', key: String(g), active: activeGates ? activeGates.has(g) : undefined },
          note: t ?? null
        };
      })
    }
  ];
}

/**
 * Concept-level info (the card / section-title "i"). For the `channel` and
 * `gate` concepts it also attaches a `list` of every channel / gate so the
 * panel can offer a full clickable index (reach ANY element, not only the
 * active ones) — Phase 6.D.
 * @param {string} key 'type'|'strategy'|'authority'|'profile'|'definition'|'center'|'channel'|'gate'
 * @param {string} [lang]
 */
export function getConceptInfo(key, chart = null, lang = getLocale()) {
  const base = getElementInfo('concept', key, lang);
  if (!base) return null;
  const p = pack(lang);
  if (key === 'channel') {
    // Full index as "[chip] name" rows (text audit, jul 2026). Channels active
    // in this chart get the gold chip so they stand out from the reference list.
    const active = new Set((chart?.activeChannels ?? []).map(([a, b]) => `${a}-${b}`));
    return {
      ...base,
      list: CHANNELS.map(([a, b]) => ({
        label: `${a}-${b}`,
        kind: 'channel',
        key: `${a}-${b}`,
        note: p.channel?.[`${a}-${b}`]?.name ?? null,
        active: active.has(`${a}-${b}`)
      }))
    };
  }
  if (key === 'gate') {
    // Gates active in this chart get the gold chip (same idea as the channels).
    const active = new Set(chart?.activeGates ?? []);
    return {
      ...base,
      list: Array.from({ length: 64 }, (_, i) => ({
        label: `${i + 1}`,
        kind: 'gate',
        key: `${i + 1}`,
        note: gateTheme(i + 1, lang),
        active: active.has(i + 1)
      }))
    };
  }
  if (key === 'cross') {
    // Full index of all 192 crosses, grouped by the mandala's four quarters —
    // the same "reach any element" idea the gate and channel concepts already
    // offer. Quarters are derived from GATE_WHEEL (16 gates each, starting at
    // gate 13), so they can't drift out of step with the engine.
    return { ...base, crossIndex: crossIndex(lang, chart) };
  }
  if (key === 'quarter') {
    // The four quarters as a plain two-column list (short title + brief note),
    // instead of describing them inline in prose (aug 2026).
    const D = pack(lang).drawer;
    return {
      ...base,
      quarterList: {
        heading: D.quarterListHeading,
        rows: (D.quarter ?? []).map((q) => ({ title: q.short ?? q.title, note: q.note }))
      }
    };
  }
  if (key === 'signal') {
    // Same table as the pair drawers, but with NO current row: this is the
    // general drawer, and highlighting the chart's type made it look like the
    // pair drawer was open.
    return { ...base, related: signalIndex(null, lang) };
  }
  if (key === 'center') {
    // The nine centres as chips carrying the chart's defined/open state.
    const labels = p.promptLabels.center;
    const brief = p.centerBrief ?? {};
    const defined = new Set(chart?.definedCenters ?? []);
    return {
      ...base,
      centerStates: CENTERS.map((c) => ({
        kind: 'center',
        key: c,
        label: labels[c] ?? c,
        note: brief[c] ?? '',
        defined: defined.has(c)
      }))
    };
  }
  // The five closed-set categories also show their full schema at concept
  // level (no current element highlighted).
  const rel = relatedIndex(key, null, lang);
  return rel ? { ...base, related: rel } : base;
}

/**
 * A profile (e.g. "3/5") has no single entry: it's built on the fly from its
 * two line descriptions, with a short intro on top. Returns the same
 * `{ title, paragraphs }` shape the panel expects, or null if either line is
 * missing.
 * @param {string} profile e.g. "3/5"
 * @param {string} [lang]
 */
export function getProfileInfo(profile, lang = getLocale()) {
  const [a, b] = String(profile).split('/');
  const la = getElementInfo('profile', a, lang);
  const lb = getElementInfo('profile', b, lang);
  if (!la || !lb) return null;
  const D = pack(lang).drawer;
  return {
    title: fillTpl(D.profileTitle, { profile }),
    paragraphs: [
      fillTpl(D.profileIntro, { profile, a, b }),
      `**${la.title}.** ${la.paragraphs[0]}`,
      ...la.paragraphs.slice(1),
      `**${lb.title}.** ${lb.paragraphs[0]}`,
      ...lb.paragraphs.slice(1)
    ],
    related: relatedIndex('profile', [a, b], lang)
  };
}

/**
 * The signals of a type, as ONE drawer for the PAIR — never one polarity alone,
 * because what the pair is for is telling you which of the two is winning. Like
 * a profile, it is composed on the fly rather than written out: the two bodies
 * already name themselves in bold, so they just run one after the other.
 *
 * The key is the TYPE (Generator and MG share the same two words, so the title
 * carries the type to tell those two pairs apart).
 * @param {string} type
 * @param {string} [lang]
 */
export function getSignalInfo(type, lang = getLocale()) {
  const p = pack(lang);
  const pair = p.signal?.[type];
  if (!pair) return null;
  const D = p.drawer;
  return {
    title: fillTpl(D.signalTitle, {
      aligned: pair.aligned.name,
      misaligned: pair.misaligned.name,
      type: p.labels.typeShort?.[type] ?? p.labels.type?.[type] ?? type
    }),
    paragraphs: [...pair.aligned.text, ...pair.misaligned.text],
    // Closed set, like the other value drawers: every pair, with the type it
    // belongs to as the note. The chips navigate to the other pairs.
    related: signalIndex(type, lang),
    // The per-type pairs already read off the table below, so we don't spell
    // them out again in prose — only the canonical-name note remains.
    after: [D.signalCanonical]
  };
}

/**
 * All 192 crosses grouped by quarter: one row per (Sun gate, angle) with the
 * cross's name, its four gates and the angle's short tag — the shape the
 * reference tables use.
 */
function crossIndex(lang = getLocale(), chart = null) {
  const p = pack(lang);
  const D = p.drawer;
  const tags = D.angleTag;
  // The chart's own cross, so its row can be highlighted gold in the index.
  const currentKey = chart?.cross ? `${chart.cross.gates[0]}|${chart.cross.angle}` : null;
  return {
    heading: D.crossIndexHeading,
    cols: D.crossIndexCols,
    quarters: quarterGates().map((gates, qi) => ({
    // The quarter heading links to the quarters explainer drawer.
    title: `[${D.quarter[qi].title}](concept:quarter)`,
    note: D.quarter[qi].note,
    rows: gates.flatMap((g) =>
      ['right', 'left', 'juxtaposition'].map((angle) => {
        const key = `${g}|${angle}`;
        const full = p.crossName?.[key] ?? '';
        const prefix = p.labels?.cross?.[angle] ?? '';
        const q = crossQuartet(g, angle);
        return {
          sun: g,
          name: full.startsWith(prefix) ? full.slice(prefix.length).trim() : full,
          gates: `${q[0]}/${q[1]} | ${q[2]}/${q[3]}`,
          tag: tags[angle],
          kind: 'gate',
          key: String(g),
          // The name is a chip that opens THIS cross's own drawer.
          crossKey: key,
          current: key === currentKey
        };
      })
    )
  }))
  };
}

/** Every signal pair as the clickable column, its type as the note. */
function signalIndex(currentType, lang = getLocale()) {
  const p = pack(lang);
  const labels = p.labels.type;
  const items = Object.entries(p.signal).map(([type, pair]) => ({
    kind: 'signal',
    key: type,
    label: `${pair.aligned.name} / ${pair.misaligned.name}`,
    note: labels[type] ?? type,
    pct: null,
    current: type === currentType
  }));
  return { heading: p.drawer.signalIndexHeading, items, hasPct: false };
}

/** Display names of both signals for a type, e.g. `{ aligned: 'Satisfacción' }`. */
export function getSignalNames(type, lang = getLocale()) {
  const s = pack(lang).signal?.[type];
  return s ? { aligned: s.aligned.name, misaligned: s.misaligned.name } : null;
}

/**
 * The canonical name of a chart's incarnation cross ("Cruz Derecha de la
 * Esfinge"), or null. The cross is fully determined by the Personality Sun gate
 * and the angle, which is exactly how the 192-entry table is keyed — and how
 * `cross-names.test.js` validates it against the ephemeris.
 * @param {{ angle: string, gates: number[] }} cross
 * @param {string} [lang]
 */
export function getCrossName(cross, lang = getLocale()) {
  if (!cross?.gates) return null;
  return pack(lang).crossName?.[`${cross.gates[0]}|${cross.angle}`] ?? null;
}

/**
 * The hand-written interpretation of a cross, or null. Keyed by the cross's name
 * WITHOUT its angle prefix, because crosses that share a name share the same
 * four gates (rotated): 16 right-angle texts cover all 64 right-angle crosses.
 * The prefix is stripped using the pack's own angle labels, so this works in any
 * language without a separate key map.
 */
export function getCrossEssence(cross, lang = getLocale()) {
  // The KEY is language-neutral (the English bare name), so every pack keys the
  // same entries and en.js's deep merge overrides them cleanly instead of
  // leaving the Spanish ones alongside.
  const full = en.crossName?.[`${cross?.gates?.[0]}|${cross?.angle}`];
  const prefix = en.labels?.cross?.[cross?.angle];
  if (!full || !prefix || !full.startsWith(prefix)) return null;
  const bare = full.slice(prefix.length).trim();
  const ce = pack(lang).crossEssence ?? {};
  // Most bare names are unique, but a few are shared by crosses of different
  // angles with DIFFERENT quartets (e.g. "of Limitation" is both the left-angle
  // 32/42|56/60 and the juxtaposition 60/56|28/27). Those carry an angle-qualified
  // key ("<angle>:<bare>"); everything else falls back to the plain bare name.
  return ce[`${cross.angle}:${bare}`] ?? ce[bare] ?? null;
}

/**
 * A brief, second-person one-paragraph summary of a cross, for the initial
 * report's "Tu propósito" section (no gate/quarter detail — that lives in the
 * cross drawer). Keyed exactly like `getCrossEssence` (bare name, or an
 * angle-qualified key for the few shared names). Returns a string or null.
 */
export function getCrossSummary(cross, lang = getLocale()) {
  const full = en.crossName?.[`${cross?.gates?.[0]}|${cross?.angle}`];
  const prefix = en.labels?.cross?.[cross?.angle];
  if (!full || !prefix || !full.startsWith(prefix)) return null;
  const bare = full.slice(prefix.length).trim();
  const cs = pack(lang).crossSummary ?? {};
  return cs[`${cross.angle}:${bare}`] ?? cs[bare] ?? null;
}

/**
 * The incarnation cross: its canonical name, what its angle means, and the four
 * Sun/Earth gates with their themes — the meaning is composed from those gates
 * rather than hand-written 192 times, the same approach channels use.
 * @param {any} chart
 * @param {string} [lang]
 */
export function getCrossInfo(chart, lang = getLocale()) {
  return buildCrossInfo(chart?.cross, lang);
}

/**
 * The cross drawer for an ARBITRARY cross, keyed "<sunGate>|<angle>" — used by
 * the 192-cross index so each name chip opens that specific cross, not only the
 * chart's own. The quartet is regenerated from the wheel (`crossQuartet`), the
 * same map the engine and `cross-names.test.js` validate against.
 * @param {string} key  e.g. "36|right"
 * @param {string} [lang]
 */
export function getCrossInfoByKey(key, lang = getLocale()) {
  const [g, angle] = String(key).split('|');
  const gates = crossQuartet(Number(g), angle);
  if (!gates) return null;
  return buildCrossInfo({ angle, gates }, lang);
}

function buildCrossInfo(cross, lang = getLocale()) {
  const p = pack(lang);
  const entry = p.cross?.[cross?.angle];
  if (!entry) return null;
  const D = p.drawer;
  const [pSun, pEarth, dSun, dEarth] = cross.gates;
  // Schematic: one block per side, one row per body, so the four gates read as
  // the two axes they are rather than as a flat list.
  const gateRow = (pre, g, info) => ({
    pre,
    info,
    chip: { label: String(g), kind: 'gate', key: String(g) },
    note: gateTheme(g, lang) ?? null
  });
  // Which of the mandala's four quarters this cross sits in (by its Personality
  // Sun gate). Its short name is folded into the "combines gates" line, which
  // links to the quarters explainer drawer (aug 2026).
  const qi = quarterGates().findIndex((gs) => gs.includes(pSun));
  const qShort = qi >= 0 ? D.quarter?.[qi]?.short : null;
  // Reading order: THIS cross's reading first — it is what the drawer is about,
  // and it used to sit below the schema where nobody read it (author request
  // 2026-08-23) — then what the ANGLE means, why the four gates are read
  // together, the quarter it sits in + the four gates, the schema, and the
  // handoff last.
  // Hand-written interpretation where it exists; otherwise the reading composed
  // from the four gate themes, so no cross is ever left bare.
  const essence = getCrossEssence(cross, lang) ?? [crossReading(cross, lang)].filter(Boolean);
  return {
    title: fillTpl(D.crossTitle, { name: getCrossName(cross, lang) ?? entry.name }),
    paragraphs: [
      ...essence,
      entry.text,
      D.crossFourGates,
      fillTpl(D.crossCombination, { quarter: qShort ?? '', gates: formatCrossGates(cross, lang) })
    ].filter(Boolean),
    // Stack each side's rows under its own label as a bulleted list: the gate
    // titles are too long to sit beside a "Personality"/"Design" column without
    // wrapping to two lines. The intro line above spells out the four gates.
    factsStacked: true,
    facts: [
      {
        label: D.factCrossPersonality,
        info: { kind: 'activationCol', key: 'personality' },
        rows: [
          gateRow(D.bodySun, pSun, { kind: 'planet', key: 'sun' }),
          gateRow(D.bodyEarth, pEarth, { kind: 'planet', key: 'earth' })
        ]
      },
      {
        label: D.factCrossDesign,
        info: { kind: 'activationCol', key: 'design' },
        rows: [
          gateRow(D.bodySun, dSun, { kind: 'planet', key: 'sun' }),
          gateRow(D.bodyEarth, dEarth, { kind: 'planet', key: 'earth' })
        ]
      }
    ],
    after: [D.deeper]
  };
}

/**
 * A reading of THIS cross, composed from the themes of its own four gates —
 * the same technique the channels use, rather than 192 hand-written texts. The
 * two Personality gates carry what the life is about consciously; the two
 * Design gates, the ground it stands on.
 */
function crossReading(cross, lang = getLocale()) {
  const D = pack(lang).drawer;
  const [pSun, pEarth, dSun, dEarth] = cross.gates;
  const th = (g) => gateTheme(g, lang);
  if (![pSun, pEarth, dSun, dEarth].every((g) => th(g))) return null;
  return fillTpl(D.crossReading, {
    pSun, pEarth, dSun, dEarth,
    tpSun: th(pSun), tpEarth: th(pEarth), tdSun: th(dSun), tdEarth: th(dEarth)
  });
}

/** The cross's gates in the conventional "4/49 | 23/43" notation. */
export function formatCrossGates(cross, lang = getLocale()) {
  if (!cross?.gates) return '';
  const [a, b, c, d] = cross.gates;
  return `${a}/${b}${pack(lang).drawer.crossGatesJoin}${c}/${d}`;
}

/** Natural-language labels used to build prompts (lower-case, with articles). */
export function getPromptLabels(lang = getLocale()) {
  return pack(lang).promptLabels;
}

/**
 * Display labels for the UI (cards, chips, table columns) — sentence case and
 * without articles, unlike `getPromptLabels`. Phase M.
 * @returns {{ type: Record<string,string>, strategy: Record<string,string>,
 *   authority: Record<string,string>, definition: Record<string,string>,
 *   center: Record<string,string>, planet: Record<string,string> }}
 */
export function getDisplayLabels(lang = getLocale()) {
  return pack(lang).labels;
}

/** I Ching hexagram name for a gate (gate N ↔ hexagram N), or null. */
function getIchingName(gate, lang = getLocale()) {
  return pack(lang).iching?.[Number(gate)] ?? null;
}

/** A channel's own name (order-independent), or null. */
export function getChannelName(a, b, lang = getLocale()) {
  const key = Number(a) < Number(b) ? `${a}-${b}` : `${b}-${a}`;
  return pack(lang).channel?.[key]?.name ?? null;
}

/**
 * Relative weight of a planet's activation (Phase 6.E) — `{ tier, label }` or
 * null. PROVISIONAL (see es.js): only Sun+Earth ≈ 70% is firm.
 */
export function getActivationWeight(planet, lang = getLocale()) {
  return pack(lang).activationWeight?.[planet] ?? null;
}

// ── Initial report (Phase 7). Content accessors used by buildReport (report.js). ──

/** A general report section ({ title, paragraphs }) by id, or null. */
export function getReportSection(id, lang = getLocale()) {
  return pack(lang).report?.[id] ?? null;
}

/**
 * "Lo esencial" (UX-5): the plain-language type/strategy and authority lines
 * for an individual chart, or null if either is missing.
 * @returns {{ type: string, authority: string } | null}
 */
export function getEssentials(chart, lang = getLocale()) {
  const e = pack(lang).essentials;
  const type = e?.type?.[chart?.type];
  const authority = e?.authority?.[chart?.authority];
  return type && authority ? { type, authority } : null;
}

/**
 * A centre drawer opened from an individual chart (UX-5): it first says which
 * state THIS chart has, then gives that state's paragraph before the other.
 * Kept apart from getElementInfo, which the composite also uses.
 */
export function getCenterInfoMine(key, chart, lang = getLocale()) {
  const base = getElementInfo('center', key, lang, chart);
  const entry = pack(lang).center?.[key];
  const e = pack(lang).essentials;
  if (!base || !entry || !chart?.definedCenters || !e) return base;
  const on = chart.definedCenters.includes(key);
  return {
    ...base,
    paragraphs: [on ? e.centerDefined : e.centerOpen, entry.fn, ...(on ? [entry.defined, entry.open] : [entry.open, entry.defined])]
  };
}

/** Short connective lead-in string for a personalised report section, or null. */
export function getReportLeadIn(id, lang = getLocale()) {
  return pack(lang).report?.leadIn?.[id] ?? null;
}

/**
 * The report's own second-person body (paragraph array) for a personalised
 * section — kept separate from the shared, impersonal drawer text. Sections:
 * 'type' | 'strategy' | 'authority' | 'definition' (and 'profile' per line).
 * @returns {string[] | null}
 */
export function getReportBody(section, key, lang = getLocale()) {
  return pack(lang).report?.[section]?.[key] ?? null;
}

/**
 * A profile for the report, composed in second person from its two lines: the
 * line *titles* come from the shared `profile` block, the *bodies* from the
 * report's own second-person `report.profile` lines.
 * @param {string} profile e.g. "1/3"
 * @returns {{ title: string, paragraphs: string[] } | null}
 */
export function getReportProfile(profile, lang = getLocale()) {
  const [a, b] = String(profile).split('/');
  const la = getElementInfo('profile', a, lang);
  const lb = getElementInfo('profile', b, lang);
  const ba = getReportBody('profile', a, lang);
  const bb = getReportBody('profile', b, lang);
  if (!la || !lb || !ba || !bb) return null;
  const R = pack(lang).reportShell;
  return {
    title: fillTpl(R.profileHeading, { profile }),
    // One bullet per line, and each bullet carries *all* of that line's
    // paragraphs: a bullet item may be an array, which both renderers lay out
    // as several paragraphs sharing the bullet's indent. Emitting the follow-up
    // paragraphs outside the list made them fall back to the section margin.
    paragraphs: [
      fillTpl(R.profileIntro, { profile, a, b }),
      {
        bullets: [
          [`**${la.title}.** ${ba[0]}`, ...ba.slice(1)],
          [`**${lb.title}.** ${bb[0]}`, ...bb.slice(1)]
        ]
      }
    ]
  };
}

/** The per-type practical block ({ energia, trampa, senales }) or null. */
export function getTypeReport(type, lang = getLocale()) {
  return pack(lang).typeReport?.[type] ?? null;
}

/**
 * A centre for the report: its function + only the relevant state.
 * @param {string} key   centre key
 * @param {boolean} isDefined
 * @param {string} [lang]
 */
export function getCenterReport(key, isDefined, lang = getLocale()) {
  const entry = pack(lang).center?.[key];
  if (!entry) return null;
  // The report uses the shared `fn` (a general description of what the centre
  // is) plus the report's own second-person state line (framed as *your* chart);
  // it falls back to the shared, impersonal state if no report text exists.
  const rep = pack(lang).report?.center?.[key];
  const state = rep ? (isDefined ? rep.defined : rep.open) : isDefined ? entry.defined : entry.open;
  return { title: entry.title, paragraphs: [entry.fn, state] };
}

// Gates and channels (Phase 6.D) carry only minimal own info — the mechanical
// facts (centre membership, channel endpoints) plus the public-domain I Ching
// root — and delegate the depth to the user's AI via the panel's prompt. So
// their `{ title, paragraphs }` is built on the fly rather than hand-written
// 64 + 36 times. Cross-references use the in-text link markup `[label](kind:key)`
// (rendered as a subtle underline by ElementInfo) so a gate links its centre, a
// channel links its centres and gates, etc. — clicking opens a nested drawer.

/** Short theme phrase for a gate (used to compose channels), or null. */
function gateTheme(gate, lang = getLocale()) {
  return pack(lang).gate?.[Number(gate)]?.theme ?? null;
}

/** A gate's state in a chart: 'complete' | 'hanging' | 'inactive', or null if no chart. */
export function gateState(gate, chart) {
  if (!chart?.activeGates) return null;
  const g = Number(gate);
  if (!chart.activeGates.includes(g)) return 'inactive';
  const inChannel = (chart.activeChannels ?? []).some(([a, b]) => a === g || b === g);
  return inChannel ? 'complete' : 'hanging';
}

/** Chart-state one-line coda for a gate, or null. Impersonal by rule: the
 *  drawers are the viewer's reference material and the chart on screen may be
 *  someone else's, so state lines say "esta carta" (voice decision 2026-07-03;
 *  only the initial report speaks in the second person). */
function gateCoda(state, g, lang = getLocale()) {
  const D = pack(lang).drawer;
  const tpl = { complete: D.gateComplete, hanging: D.gateHanging, inactive: D.gateInactive }[state];
  return tpl ? fillTpl(tpl, { g }) : null;
}

/**
 * Info for a single gate. With `chart`, appends a personalised state coda
 * (complete / hanging / inactive) — Phase 7.
 * @param {number|string} gate
 * @param {any} [chart]
 * @param {string} [lang]
 * @returns {{ title: string, paragraphs: string[] } | null}
 */
export function getGateInfo(gate, chart = null, lang = getLocale()) {
  const g = Number(gate);
  const center = CENTER_BY_GATE[g];
  if (!center) return null;
  const p = pack(lang);
  const entry = p.gate?.[g];
  const labels = p.promptLabels.center;
  const name = getIchingName(g, lang);

  // Mechanical identity as a schematic `facts` block (text audit, jul 2026):
  // centre / channel(s) / harmonic gate(s), one row per element, rendered by
  // ElementInfo as aligned chip rows. Gates 10/20/34/57 (the integration
  // cluster) sit on more than one channel, so channel rows can be plural.
  const D = p.drawer;
  const many = CHANNELS.filter(([a, b]) => a === g || b === g).length > 1;
  const pairs = CHANNELS.filter(([a, b]) => a === g || b === g);
  // Chip gold state (aug 2026): with a chart on screen, a chip is gold only when
  // that element is active in it — the centre defined, the channel complete, the
  // harmonic gate active. Without a chart (concept index) `active` stays
  // undefined, so ElementInfo keeps every chip gold.
  const centerActive = chart ? chart.definedCenters?.includes(center) : undefined;
  const facts = [
    { label: D.factCenter, inline: true, rows: [{ chip: { label: labels[center] ?? center, kind: 'center', key: center, active: centerActive } }] },
    {
      label: many ? D.factChannels : D.factChannel,
      rows: pairs.map(([a, b]) => {
        const k = `${a}-${b}`;
        const chName = p.channel?.[k]?.name;
        const active = chart ? channelState(a, b, chart) === 'complete' : undefined;
        return { chip: { label: k, kind: 'channel', key: k, active }, note: chName ?? null };
      })
    },
    {
      label: many ? D.factHarmonics : D.factHarmonic,
      tip: many ? D.tipHarmonics : D.tipHarmonic,
      rows: pairs.map(([a, b]) => {
        const h = a === g ? b : a;
        const t = gateTheme(h, lang);
        const active = chart ? chart.activeGates?.includes(h) : undefined;
        return { chip: { label: String(h), kind: 'gate', key: String(h), active }, note: t ?? null };
      })
    }
  ];

  const after = [
    name ? fillTpl(D.ichingNamed, { g, name }) : fillTpl(D.ichingPlain, { g })
  ];
  const coda = gateCoda(gateState(g, chart), g, lang);
  if (coda) after.push(coda);
  after.push(D.deeper);
  const theme = gateTheme(g, lang);
  const title = theme
    ? fillTpl(D.gateTitle, { g, theme: cap(theme) })
    : fillTpl(D.gateTitlePlain, { g });
  // `more` holds the extra paragraphs of the expanded entries (aug 2026);
  // entries that only have `text` still render as a single paragraph.
  const paragraphs = [entry?.text ?? fillTpl(D.gateFallback, { g }), ...(entry?.more ?? [])];
  return { title, paragraphs, facts, after };
}

/** A channel's state in a chart: 'complete' | 'half' | 'none', or null if no chart. */
export function channelState(a, b, chart) {
  if (!chart?.activeGates) return null;
  const aOn = chart.activeGates.includes(Number(a));
  const bOn = chart.activeGates.includes(Number(b));
  if (aOn && bOn) return 'complete';
  if (aOn || bOn) return 'half';
  return 'none';
}

/** Chart-state coda for a channel, or null. Impersonal, same rule as gateCoda. */
function channelCoda(a, b, chart, lang = getLocale()) {
  if (!chart?.activeGates) return null;
  const D = pack(lang).drawer;
  const aOn = chart.activeGates.includes(a);
  const bOn = chart.activeGates.includes(b);
  if (aOn && bOn) return fillTpl(D.channelComplete, { a, b });
  if (aOn || bOn) {
    return fillTpl(D.channelHalf, { a, b, on: aOn ? a : b, off: aOn ? b : a });
  }
  return fillTpl(D.channelNone, { a, b });
}

/**
 * Info for a channel given as a "g1-g2" string or [g1, g2] pair. With `chart`,
 * appends a personalised state coda (complete / half / none) — Phase 7.
 * @param {string|number[]} pair
 * @param {any} [chart]
 * @param {string} [lang]
 * @returns {{ title: string, paragraphs: string[] } | null}
 */
export function getChannelInfo(pair, chart = null, lang = getLocale()) {
  const [a, b] = Array.isArray(pair) ? pair.map(Number) : String(pair).split('-').map(Number);
  const ca = CENTER_BY_GATE[a];
  const cb = CENTER_BY_GATE[b];
  if (!ca || !cb) return null;
  const labels = pack(lang).promptLabels.center;
  const ta = gateTheme(a, lang);
  const tb = gateTheme(b, lang);
  const ch = pack(lang).channel?.[a < b ? `${a}-${b}` : `${b}-${a}`];

  // Essence first; the mechanical identity (centres, gates) lives in the
  // schematic `facts` block below (text audit, jul 2026).
  const D = pack(lang).drawer;
  const paragraphs = [];
  if (ch && ta && tb) {
    paragraphs.push(fillTpl(D.channelIs, { name: ch.name, essence: ch.essence }));
  } else if (ta && tb) {
    paragraphs.push(fillTpl(D.channelPair, { ta, tb, a, b }));
  }
  // Extra paragraphs of the expanded entries (aug 2026); channels that only
  // have `essence` still render as the single opening line.
  if (ch?.more) paragraphs.push(...ch.more);

  // Chip gold state mirrors the gate drawer (aug 2026): with a chart, centres are
  // gold when defined and gates when active; without one, `active` stays
  // undefined and every chip renders gold.
  const facts = [
    {
      label: D.factCenters,
      inline: true,
      rows: [
        { chip: { label: labels[ca] ?? ca, kind: 'center', key: ca, active: chart ? chart.definedCenters?.includes(ca) : undefined } },
        { chip: { label: labels[cb] ?? cb, kind: 'center', key: cb, active: chart ? chart.definedCenters?.includes(cb) : undefined } }
      ]
    },
    {
      label: D.factGates,
      rows: [
        { chip: { label: String(a), kind: 'gate', key: String(a), active: chart ? chart.activeGates?.includes(a) : undefined }, note: ta ?? null },
        { chip: { label: String(b), kind: 'gate', key: String(b), active: chart ? chart.activeGates?.includes(b) : undefined }, note: tb ?? null }
      ]
    }
  ];

  const after = [D.channelBoth];
  const coda = channelCoda(a, b, chart, lang);
  if (coda) after.push(coda);
  after.push(D.deeper);
  const title = ch?.name
    ? fillTpl(D.channelTitle, { a, b, name: cap(ch.name) })
    : fillTpl(D.channelTitlePlain, { a, b });
  return { title, paragraphs, facts, after };
}

/**
 * Info for a planet. With `chart`, appends a schematic facts block with the
 * gates this planet activates in Personality and Design (text audit, jul 2026).
 * @param {string} planet
 * @param {any} [chart]
 * @param {string} [lang]
 */
export function getPlanetInfo(planet, chart = null, lang = getLocale()) {
  const entry = pack(lang).planet?.[planet];
  if (!entry) return null;
  const row = (side) => {
    const act = chart?.[side]?.[planet];
    if (!act) return null;
    const t = gateTheme(act.gate, lang);
    return [{ chip: { label: String(act.gate), kind: 'gate', key: String(act.gate) }, note: t ?? null }];
  };
  const D = pack(lang).drawer;
  const pRows = row('personality');
  const dRows = row('design');
  const facts = [];
  if (pRows) facts.push({ label: D.sidePersonality, rows: pRows });
  if (dRows) facts.push({ label: D.sideDesign, rows: dRows });
  return facts.length ? { ...entry, facts } : entry;
}
