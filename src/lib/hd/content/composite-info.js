// Drawer contents and AI prompts for the composite chart (Fase 8, 2026-12-09).
//
// Gate, channel and centre drawers are the individual ones, untouched, with
// the composite as "the chart" (so the chips are gold for what is active
// between the two) and the chart-state line swapped for a composite one. The
// pair's own elements (type, definition, connection theme, the four connection
// kinds) have drawers of their own. Spec: docs/fase-8-carta-compuesta.md §5, §9.

import {
  getGateInfo,
  getChannelInfo,
  getElementInfo,
  getCompositeText,
  getPromptTemplates,
  getPromptLabels,
  getDisplayLabels,
  fillTpl,
  getLocale
} from './index.js';
import { centerGroups, computeComposite } from '../composite.js';

/**
 * @typedef {Object} CompositeCtx
 * @property {import('../composite.js').Composite} k
 * @property {any} A  chart of person A
 * @property {any} B  chart of person B
 * @property {string} na  A's first name
 * @property {string} nb  B's first name
 */

/** What the individual drawers read as "the chart". */
const asChart = (k) => ({ activeGates: k.activeGates, activeChannels: k.activeChannels, definedCenters: k.definedCenters });

const nameOf = (ctx, side) => (side === 'a' ? ctx.na : ctx.nb);
const otherSide = (side) => (side === 'a' ? 'b' : 'a');

/** Replace the chart-state line (the one between the I Ching / channel line and "deeper"). */
function swapCoda(info, line) {
  if (!info) return info;
  const after = [...(info.after ?? [])];
  if (after.length >= 3) after[1] = line;
  else after.splice(1, 0, line);
  return { ...info, after };
}

function gateLine(g, ctx, C, lang) {
  const o = ctx.k.owner(g);
  const base = fillTpl({ a: C.gateA, b: C.gateB, both: C.gateBoth, none: C.gateNone }[o], { g, a: ctx.na, b: ctx.nb });
  if (o === 'none') return base;
  const chans = ctx.k.channels.filter((c) => c.gates.includes(g));
  if (!chans.length) return base + C.gateHanging;
  if (chans.length > 1) return base + fillTpl(C.gateInMany, { list: chans.map((c) => c.gates.join('-')).join(', ') });
  const c = chans[0];
  // Spanish: «un canal electromagnético» but «un canal de compañía».
  const pre = lang !== 'en' && c.kind !== 'electromagnetic' ? 'de ' : '';
  return base + fillTpl(C.gateIn, { ch: c.gates.join('-'), pre, kind: connAdj(c.kind, lang), kindKey: c.kind });
}

/** Adjective for a connection kind, as used inside a sentence. */
function connAdj(kind, lang) {
  const es = { electromagnetic: 'electromagnético', companionship: 'compañía', dominance: 'dominio', compromise: 'compromiso' };
  const en = { electromagnetic: 'electromagnetic', companionship: 'companionship', dominance: 'dominance', compromise: 'compromise' };
  return (lang === 'en' ? en : es)[kind];
}

function channelLine(a, b, ctx, C) {
  const c = ctx.k.channels.find((x) => x.gates[0] === a && x.gates[1] === b);
  if (!c) {
    const on = [a, b].find((g) => ctx.k.owner(g) !== 'none');
    return on ? fillTpl(C.channelHalf, { a1: a, b1: b, on }) : C.channelNone;
  }
  if (c.kind === 'companionship') return fillTpl(C.channelCompanionship, { a: ctx.na, b: ctx.nb });
  if (c.kind === 'electromagnetic') {
    const [ga, gb] = c.owners[0] === 'a' ? [a, b] : [b, a];
    return fillTpl(C.channelElectromagnetic, { x: ctx.na, y: ctx.nb, gx: ga, gy: gb });
  }
  const x = nameOf(ctx, c.holder);
  const y = nameOf(ctx, otherSide(c.holder));
  if (c.kind === 'dominance') return fillTpl(C.channelDominance, { x, y });
  const yGate = [a, b].find((g) => c.owners[c.gates.indexOf(g)] === 'both');
  return fillTpl(C.channelCompromise, { x, y, g: yGate });
}

function centerInfo(key, ctx, C, lang) {
  const base = getElementInfo('center', key, lang, asChart(ctx.k));
  if (!base) return null;
  const [fn, defined, open] = base.paragraphs;
  const st = ctx.k.centerState[key];
  const line =
    st === 'both' ? fillTpl(C.centerBoth, { a: ctx.na, b: ctx.nb })
    : st === 'a' || st === 'b' ? fillTpl(C.centerOne, { x: nameOf(ctx, st), y: nameOf(ctx, otherSide(st)) })
    : st === 'together' ? C.centerTogether
    : C.centerNone;
  return { ...base, paragraphs: [fn, line, st === 'none' ? open : defined] };
}

/**
 * "Lo esencial" of a composite (UX-5): the connection theme in plain words,
 * what each person brings the other, what only appears together (centres
 * defined only between the two, a split definition joined) and the reminder
 * that each person lives by their own strategy and authority.
 * @returns {{ theme: string, gives: string | null, together: string | null, decide: string } | null}
 */
export function getCompositeEssentials(theme, lang = getLocale(), pair = null) {
  const e = getCompositeText(lang)?.essentials;
  const line = e?.theme?.[themeBucket(theme)];
  if (!line) return null;
  const k = pair && (pair.k ?? (pair.A.activeChannels && pair.B.activeChannels ? computeComposite(pair.A, pair.B) : null));
  return {
    theme: line.replace('{defined}', String(theme).split('-')[0]),
    gives: pair ? givesLine(e, pair, k, lang) : null,
    together: pair ? togetherLine(e, pair, k) : null,
    decide: e.decide
  };
}

/**
 * A person whose definition is split in their own chart and becomes a single
 * group in the composite: the other bridges every gap.
 * @param {any} chart @param {any} comp
 */
function joinedBy(chart, comp) {
  if (!comp || !chart.activeChannels) return false;
  const own = new Set(Object.values(centerGroups(chart.definedCenters, chart.activeChannels)));
  if (own.size < 2) return false;
  const together = centerGroups(comp.definedCenters, comp.activeChannels);
  return new Set(chart.definedCenters.map((c) => together[c])).size === 1;
}

// Order the centres read best in: feelings and energy first, mind last.
const GIVES_ORDER = ['solarPlexus', 'sacral', 'root', 'heart', 'throat', 'spleen', 'g', 'ajna', 'head'];

/** Centres the composite defines that neither person defines alone. */
function onlyTogether(A, B, comp) {
  if (!comp) return [];
  return GIVES_ORDER.filter(
    (c) => comp.definedCenters.includes(c) && !A.definedCenters.includes(c) && !B.definedCenters.includes(c)
  );
}

/** @param {any} e @param {string[]} items */
function joinList(e, items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${e.and} ${items[items.length - 1]}`;
}

/**
 * Spanish "y" turns into "e" before an /i/ sound (Irene, Hilda), but not
 * before a diphthong (Iago, Hielo).
 */
function andBefore(e, word, lang) {
  return lang === 'es' && /^h?[ií](?![aeoáéó])/i.test(word) ? 'e' : e.and;
}

/**
 * What only appears with the two together (author, 2026-12-17): centres
 * neither defines alone, fused with a split definition the composite joins,
 * in one paragraph so the section doesn't grow.
 * @param {any} e @param {{ A: any, B: any, na: string, nb: string }} pair @param {any} comp
 */
function togetherLine(e, { A, B, na, nb }, comp) {
  const centers = onlyTogether(A, B, comp).map((c) => e.givesTogether[c]);
  const a = joinedBy(A, comp);
  const b = joinedBy(B, comp);
  const joins = a && b ? 'JoinsBoth' : a || b ? 'JoinsOne' : '';
  if (!centers.length && !joins) return null;
  const key = centers.length ? `centers${joins}` : joins.charAt(0).toLowerCase() + joins.slice(1);
  return fillTpl(e.together[key], { list: joinList(e, centers), a: b && !a ? nb : na, b: nb });
}

/**
 * "What each person brings" (UX-5, author 2026-12-17): every centre one
 * defines and the other has open, as what the receiver feels around the giver.
 * @param {any} e  the composite essentials texts
 * @param {{ A: any, B: any, na: string, nb: string }} pair @param {any} comp @param {string} lang
 */
function givesLine(e, { A, B, na, nb }, comp, lang) {
  const from = (giver, taker) =>
    GIVES_ORDER.filter((c) => giver.definedCenters.includes(c) && !taker.definedCenters.includes(c)).map((c) => e.gives[c]);
  const toA = from(B, A); // what A picks up around B
  const toB = from(A, B);
  if (toA.length && toB.length) return fillTpl(e.givesBoth, { a: na, b: nb, listA: joinList(e, toA), listB: joinList(e, toB) });
  if (toA.length) return fillTpl(e.givesOne, { a: na, b: nb, list: joinList(e, toA) });
  if (toB.length) return fillTpl(e.givesOne, { a: nb, b: na, list: joinList(e, toB) });
  const same = onlyTogether(A, B, comp).length ? e.givesSameTogether : e.givesSame;
  return fillTpl(same, { a: na, b: nb, y: andBefore(e, nb, lang) });
}

/** Ra's five themes run from 9 defined centres down to 5; fewer read as 5-4. */
function themeBucket(theme) {
  const d = Number(String(theme).split('-')[0]);
  return d >= 5 ? `${d}-${9 - d}` : '5-4';
}

/**
 * Drawer content for an element seen in a composite.
 * Kinds: gate, channel, center, compType, compDefinition, compTheme, compConn.
 * @param {string} kind @param {string} key @param {CompositeCtx} ctx @param {string} [lang]
 */
export function getCompositeInfo(kind, key, ctx, lang = getLocale()) {
  const C = getCompositeText(lang);
  const L = getDisplayLabels(lang);
  if (kind === 'gate') {
    const g = Number(key);
    return swapCoda(getGateInfo(g, asChart(ctx.k), lang), gateLine(g, ctx, C, lang));
  }
  if (kind === 'channel') {
    const [a, b] = String(key).split('-').map(Number);
    return swapCoda(getChannelInfo([a, b], asChart(ctx.k), lang), channelLine(a, b, ctx, C));
  }
  if (kind === 'center') return centerInfo(key, ctx, C, lang);
  // Each «Juntas» line has two drawers (2026-12-10): key 'all' is the
  // concept, with every option listed and this composite's one in gold; any
  // other key is that option.
  if (kind === 'compType') {
    const typeList = {
      heading: C.typeIndexHeading,
      hasPct: false,
      items: Object.keys(C.typeNotes).map((t) => ({
        kind: 'compType', key: t, label: L.type[t] ?? t, note: C.typeNotes[t], pct: null, current: t === (key === 'all' ? ctx?.k?.type : key)
      }))
    };
    if (key === 'all') return { title: C.typeAllTitle, paragraphs: C.typeAll, related: typeList };
    const name = L.type[key] ?? key;
    return {
      title: fillTpl(C.typeTitle, { name }),
      paragraphs: [fillTpl(C.type[0], { name, key }), C.typeLines[key], C.type[1]].filter(Boolean),
      related: typeList
    };
  }
  if (kind === 'compDefinition') {
    const defList = {
      heading: C.definitionIndexHeading,
      hasPct: false,
      items: Object.keys(C.definitionNotes).map((d) => ({
        kind: 'compDefinition', key: d, label: L.definition[d] ?? d, note: C.definitionNotes[d], pct: null, current: d === (key === 'all' ? ctx?.k?.definition : key)
      }))
    };
    if (key === 'all') return { title: C.definitionAllTitle, paragraphs: [C.definitionIntro, C.definitionAll], related: defList };
    const name = L.definition[key] ?? key;
    const gloss = C.definitionGloss?.[key];
    return { title: name + (gloss ? ` (${gloss})` : ''), paragraphs: [C.definitionIntro, C.definition[key] ?? ''].filter(Boolean), related: defList };
  }
  if (kind === 'compTheme') {
    const ownBucket = ctx?.k?.theme ? themeBucket(ctx.k.theme) : null;
    // All five themes, this one highlighted (like the type drawers' schema).
    const themeList = (current) => ({
      heading: C.themeIndexHeading,
      hasPct: false,
      items: Object.keys(C.themeNames).map((t) => ({
        kind: 'compTheme', key: t, label: t, note: C.themeNames[t], pct: null, current: t === current
      }))
    });
    if (key === 'all') return { title: C.themeAllTitle, paragraphs: [...C.theme, C.themeNote], related: themeList(ownBucket) };
    const bucket = themeBucket(key);
    return {
      title: key,
      paragraphs: [].concat(C.themeLines[bucket]),
      related: themeList(bucket)
    };
  }
  if (kind === 'compOverview') return { title: C.overviewTitle, paragraphs: C.overview };
  if (kind === 'compConn') {
    if (!C.conn[key]) return null;
    return {
      title: C.connTitle[key],
      paragraphs: C.conn[key],
      related: {
        heading: C.connIndexHeading,
        hasPct: false,
        items: Object.keys(C.connTitle).map((k) => ({
          kind: 'compConn', key: k, label: C.connTitle[k], note: C.connNotes[k], pct: null, current: k === key
        }))
      }
    };
  }
  return null;
}

/** Kinds this module answers for (the rest go to the individual drawers). */
export const COMPOSITE_KINDS = new Set(['gate', 'channel', 'center', 'compType', 'compDefinition', 'compTheme', 'compConn', 'compOverview']);

// ── Prompts ────────────────────────────────────────────────────────────────

function whoOf(T, L, chart) {
  return fillTpl(T.who, {
    type: L.type[chart.type] ?? chart.type,
    profile: chart.profile,
    authority: L.authority[chart.authority] ?? chart.authority,
    definition: L.definition[chart.definition] ?? chart.definition,
    centers: chart.definedCenters.map((x) => L.center[x] ?? x).join(', ') || T.none
  });
}

/**
 * Prompts for a composite element: the general angle is the ordinary one; the
 * chart angle describes both people and what they form together, in full.
 * @param {string} kind @param {string} key @param {CompositeCtx} ctx @param {string} [lang]
 * @returns {{ general: string, chart: string | null }}
 */
export function buildCompositePrompts(kind, key, ctx, lang = getLocale(), shareUrl = null) {
  return compositePromptsCore(kind, key, ctx, lang, shareUrl);
}

function compositePromptsCore(kind, key, ctx, lang, url = null) {
  const T = getPromptTemplates(lang);
  const L = getPromptLabels(lang);
  const P = getCompositeText(lang).prompt;
  const ask = (subject) => fillTpl(T.ask, { frame: T.frame, subject });
  const pair = fillTpl(P.pair, {
    type: L.type[ctx.k.type] ?? ctx.k.type,
    definition: (L.definition[ctx.k.definition] ?? ctx.k.definition),
    theme: ctx.k.theme
  });
  // With the composite's link the AI reads the full computed data itself (the
  // Worker embeds it as JSON), so the prompt only names the pair and the
  // element (author, 2026-12-10); without it, it describes both charts.
  const askC = (subject, state = '') =>
    url ? fillTpl(P.askLink, { frame: T.frame, a: ctx.na, b: ctx.nb, subject, state, url }) :
    fillTpl(P.askChart, {
      frame: T.frame,
      a: fillTpl(P.person, { name: ctx.na, who: whoOf(T, L, ctx.A) }),
      b: fillTpl(P.person, { name: ctx.nb, who: whoOf(T, L, ctx.B) }),
      pair,
      subject,
      state
    });

  if (kind === 'gate') {
    const g = Number(key);
    const subject = fillTpl(T.gate.subject, { g });
    const o = ctx.k.owner(g);
    let state = fillTpl(P.gate[o], { a: ctx.na, b: ctx.nb });
    const c = ctx.k.channels.find((x) => x.gates.includes(g));
    if (c && o !== 'none') state += fillTpl(P.gateIn, { ch: c.gates.join('-'), kind: connAdj(c.kind, lang) });
    return { general: ask(subject), chart: askC(subject, state) };
  }
  if (kind === 'channel') {
    const [a, b] = String(key).split('-').map(Number);
    const subject = fillTpl(T.channel.subject, { a, b });
    const c = ctx.k.channels.find((x) => x.gates[0] === a && x.gates[1] === b);
    let state;
    if (!c) state = [a, b].some((g) => ctx.k.owner(g) !== 'none') ? P.channel.half : P.channel.none;
    else if (c.kind === 'electromagnetic') {
      const [gx, gy] = c.owners[0] === 'a' ? [a, b] : [b, a];
      state = fillTpl(P.channel.electromagnetic, { x: ctx.na, y: ctx.nb, gx, gy });
    } else if (c.kind === 'companionship') state = P.channel.companionship;
    else {
      const x = nameOf(ctx, c.holder);
      const y = nameOf(ctx, otherSide(c.holder));
      const g = [a, b].find((n) => c.owners[c.gates.indexOf(n)] === 'both');
      state = fillTpl(P.channel[c.kind], { x, y, g });
    }
    return { general: ask(subject), chart: askC(subject, state) };
  }
  if (kind === 'center') {
    const subject = fillTpl(T.subject.center, { name: L.center[key] ?? key });
    const st = ctx.k.centerState[key];
    const state =
      st === 'a' || st === 'b'
        ? fillTpl(P.center.one, { x: nameOf(ctx, st), y: nameOf(ctx, otherSide(st)) })
        : P.center[st];
    return { general: ask(subject), chart: askC(subject, state) };
  }
  // The general drawers: the general prompt asks about the concept, the chart
  // one about this pair's own value.
  if (key === 'all' && (kind === 'compType' || kind === 'compDefinition' || kind === 'compTheme')) {
    const own = kind === 'compType' ? ctx.k.type : kind === 'compDefinition' ? ctx.k.definition : ctx.k.theme;
    return { general: ask(P.general[kind]), chart: compositePromptsCore(kind, own, ctx, lang, url).chart };
  }
  if (kind === 'compType' || kind === 'compDefinition' || kind === 'compConn') {
    const name =
      kind === 'compType' ? L.type[key] ?? key
      : kind === 'compDefinition' ? L.definition[key] ?? key
      : P.list[key];
    return { general: ask(fillTpl(P.general[kind], { name })), chart: askC(fillTpl(P.subject[kind], { name })) };
  }
  if (kind === 'compOverview') {
    const chart = url ? fillTpl(P.report, { a: ctx.na, b: ctx.nb, url }) : askC(P.subject.compOverview);
    return { general: ask(P.general.compOverview), chart };
  }
  if (kind === 'compTheme') {
    const [defined, open] = String(key).split('-');
    return { general: ask(P.general.compTheme), chart: askC(fillTpl(P.subject.compTheme, { theme: key, defined, open })) };
  }
  return { general: '', chart: null };
}
