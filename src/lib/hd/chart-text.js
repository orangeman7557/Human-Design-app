// Chart data as plain text (2026-12-19). A folded block at the foot of the
// chart and the composite, readable by a person (to copy) and by an AI reading
// a shared link. AI readers turn pages into text and drop scripts and hidden
// elements, so the embedded JSON alone wasn't enough: Claude said the page
// "doesn't show the data in text". The Worker renders this same block into the
// shared-link HTML (no JS needed) and the page renders it again once it runs.
//
// Built only from the profile / composite JSON (profile-json.js,
// composite-json.js), so the text and the `.json` never disagree. The copy
// lives here and not in the UI catalogs because the Worker uses it too, and it
// must stay a pure module (testable, no runes).

const COPY = {
  es: {
    summary: 'Datos de la carta',
    summaryComp: 'Datos de la compuesta',
    computed: 'Datos ya calculados, no es necesario recalcular.',
    json: 'Los mismos datos en JSON:',
    copy: 'Copiar texto',
    copied: 'Copiado',
    name: 'Nombre',
    birth: 'Nacimiento',
    timeUnknown: 'hora desconocida',
    type: 'Tipo',
    strategy: 'Estrategia',
    authority: 'Autoridad',
    profile: 'Perfil',
    definition: 'Definición',
    groups: 'Grupos de centros',
    bridges: 'Puertas puente',
    cross: 'Cruz de encarnación',
    defined: 'Centros definidos',
    open: 'Centros abiertos',
    channels: 'Canales',
    gates: 'Puertas activas',
    personality: 'Personalidad (consciente)',
    design: 'Diseño (inconsciente)',
    together: 'Juntas',
    theme: 'Tema de conexión',
    themeNote: 'centros definidos-abiertos',
    centers: 'Centros',
    hanging: 'Puertas colgantes',
    both: 'las dos',
    none: 'ninguno',
    shift: 'Si la hora varía ±1 h (cambios acumulados)',
    noShift: 'sin cambios',
    crossShort: 'cruz',
    centersDefined: ['se define centro', 'se definen centros'],
    centersOpened: ['se abre centro', 'se abren centros'],
    channelsGained: ['se forma canal', 'se forman canales'],
    channelsLost: ['se pierde canal', 'se pierden canales'],
    gatesGained: ['entra puerta', 'entran puertas'],
    gatesLost: ['sale puerta', 'salen puertas']
  },
  en: {
    summary: 'Chart data',
    summaryComp: 'Composite data',
    computed: 'Already calculated, no need to recalculate.',
    json: 'The same data as JSON:',
    copy: 'Copy text',
    copied: 'Copied',
    name: 'Name',
    birth: 'Birth',
    timeUnknown: 'time unknown',
    type: 'Type',
    strategy: 'Strategy',
    authority: 'Authority',
    profile: 'Profile',
    definition: 'Definition',
    groups: 'Centre Groups',
    bridges: 'Bridging Gates',
    cross: 'Incarnation Cross',
    defined: 'Defined Centres',
    open: 'Open Centres',
    channels: 'Channels',
    gates: 'Active Gates',
    personality: 'Personality (conscious)',
    design: 'Design (unconscious)',
    together: 'Together',
    theme: 'Connection Theme',
    themeNote: 'defined-open centres',
    centers: 'Centres',
    hanging: 'Hanging Gates',
    both: 'both',
    none: 'none',
    shift: 'If the time shifts ±1 h (changes add up)',
    noShift: 'no changes',
    crossShort: 'cross',
    centersDefined: ['defines centre', 'defines centres'],
    centersOpened: ['opens centre', 'opens centres'],
    channelsGained: ['gains channel', 'gains channels'],
    channelsLost: ['loses channel', 'loses channels'],
    gatesGained: ['gains gate', 'gains gates'],
    gatesLost: ['loses gate', 'loses gates']
  }
};

/** The block's copy in a language (English for any language without its own). */
export const textCopy = (lang) => COPY[lang] ?? COPY.en;

const PLANETS = {
  es: { sun: 'Sol', earth: 'Tierra', moon: 'Luna', northNode: 'Nodo Norte', southNode: 'Nodo Sur', mercury: 'Mercurio', venus: 'Venus', mars: 'Marte', jupiter: 'Júpiter', saturn: 'Saturno', uranus: 'Urano', neptune: 'Neptuno', pluto: 'Plutón' },
  en: { sun: 'Sun', earth: 'Earth', moon: 'Moon', northNode: 'North Node', southNode: 'South Node', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluto' }
};

/** @typedef {[string, string]} Row  label, value */
/** @typedef {{ title?: string, rows: Row[] }} Section */

const list = (xs, C) => (xs?.length ? xs.join(', ') : C.none);

/** The ±1 h changes in one line, as short as it reads: each minute and what it brings. */
function shiftLine(changes, C) {
  if (!changes.length) return C.noShift;
  const step = (c) => {
    const parts = [];
    const move = (x) => `${x.fromLabel ?? x.from}→${x.toLabel ?? x.to}`;
    for (const f of ['type', 'strategy', 'authority', 'profile']) {
      if (c[f]) parts.push(`${C[f].toLowerCase()} ${move(c[f])}`);
    }
    // Its labels already say «Definición …».
    if (c.definition) parts.push(move(c.definition));
    if (c.cross) parts.push(`${C.crossShort}→${c.cross.to.name} (${c.cross.to.gates.join('/')})`);
    const items = (f, text) => {
      if (c[f]) parts.push(`${C[f][c[f].length > 1 ? 1 : 0]} ${c[f].map(text).join(' + ')}`);
    };
    items('centersDefined', (x) => x.label);
    items('centersOpened', (x) => x.label);
    items('channelsGained', (x) => x.gates.join('-'));
    items('channelsLost', (x) => x.gates.join('-'));
    items('gatesGained', String);
    items('gatesLost', String);
    const sign = c.minutes < 0 ? '−' : '+';
    return `${c.time} (${sign}${Math.abs(c.minutes)} min) ${parts.join(', ')}`;
  };
  return changes.map(step).join('; ');
}

/** One person's rows, from a profile JSON. */
function personRows(p, C, withName) {
  const planets = PLANETS[p.language] ?? PLANETS.en;
  const b = p.birth || {};
  const when = `${b.date ?? ''} ${b.timeUnknown ? `(${C.timeUnknown})` : (b.time ?? '')}`.trim();
  const where = [b.place, b.timezone && `(${b.timezone})`].filter(Boolean).join(' ');
  const acts = (side) =>
    Object.entries(p.activations?.[side] ?? {})
      .map(([k, v]) => `${planets[k] ?? k} ${v.gate}.${v.line}`)
      .join(' · ');
  /** @type {Row[]} */
  const rows = [];
  if (withName && b.name) rows.push([C.name, b.name]);
  rows.push([C.birth, [when, where].filter(Boolean).join(' · ')]);
  rows.push([C.type, p.typeLabel]);
  rows.push([C.strategy, p.strategyLabel]);
  rows.push([C.authority, p.authorityLabel]);
  rows.push([C.profile, p.profile]);
  rows.push([C.definition, p.definitionLabel]);
  if ((p.definitionGroups?.length ?? 0) > 1) {
    rows.push([C.groups, p.definitionGroups.map((g) => g.labels.join(' + ')).join(' | ')]);
  }
  if (p.definitionBridges?.length) {
    rows.push([C.bridges, p.definitionBridges.map((x) => x.gate).join(', ')]);
  }
  if (p.cross) rows.push([C.cross, `${p.cross.name} (${p.cross.gates.join('/')})`]);
  rows.push([C.defined, list(p.definedCentersLabels, C)]);
  rows.push([C.open, list(p.openCentersLabels, C)]);
  rows.push([C.channels, list(p.activeChannels?.map((c) => `${c.gates.join('-')} ${c.name}`), C).replace(/, /g, '; ')]);
  rows.push([C.gates, list(p.activeGates, C)]);
  rows.push([C.personality, acts('personality')]);
  rows.push([C.design, acts('design')]);
  if (p.timeShift) rows.push([C.shift, shiftLine(p.timeShift.changes, C)]);
  return rows;
}

/**
 * The individual chart as text: one untitled section.
 * @param {any} profile  buildProfileJson() output
 * @returns {Section[]}
 */
export function chartTextSections(profile) {
  return [{ rows: personRows(profile, textCopy(profile.language), true) }];
}

/**
 * The composite as text: each person, then the pair.
 * @param {any} k  buildCompositeJson() output
 * @returns {Section[]}
 */
export function compositeTextSections(k) {
  const C = textCopy(k.language);
  const t = k.together;
  /** @type {Row[]} */
  const pair = [
    [C.type, t.typeLabel],
    [C.definition, t.definitionLabel],
    [C.theme, `${t.theme} (${C.themeNote})`],
    [C.centers, t.centers.map((c) => `${c.label}: ${c.stateLabel}`).join('; ')],
    [C.channels, t.channels.length ? t.channels.map((c) => `${c.gates.join('-')} ${c.name}, ${c.connectionLabel}. ${c.who}`).join('\n') : C.none]
  ];
  if (t.hangingGates?.length) {
    const who = (o) => (o === 'a' || o === 'b' ? k.names[o] : C.both);
    pair.push([C.hanging, t.hangingGates.map((h) => `${h.gate} (${who(h.owner)})`).join(', ')]);
  }
  return [
    { title: k.people.a.birth?.name || k.names.a, rows: personRows(k.people.a, C, false) },
    { title: k.people.b.birth?.name || k.names.b, rows: personRows(k.people.b, C, false) },
    { title: `${C.together}: ${k.name}`, rows: pair }
  ];
}

/** Plain text of the sections (what the copy button puts on the clipboard). */
export function sectionsToText(heading, sections, jsonUrl, lang) {
  const C = textCopy(lang);
  const out = [heading, C.computed];
  for (const s of sections) {
    out.push('');
    if (s.title) out.push(s.title);
    for (const [l, v] of s.rows) out.push(`${l}: ${v}`);
  }
  if (jsonUrl) out.push('', `${C.json} ${jsonUrl}`);
  return out.join('\n');
}

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The block as static HTML, for the Worker to put in a shared link's page
 * before any JS runs. Visible and readable (not hidden): readers that run the
 * page's JS drop hidden elements. Inline styles, because the app's CSS may not
 * be loaded yet. Plain <main> content under a heading, not a <details>: tools
 * that reduce a page to its main text may drop folding blocks (2026-12-22).
 * The page removes it once it renders its own copy.
 * @param {'chart' | 'composite'} kind @param {any} data  profile or composite JSON
 * @param {string} jsonUrl
 */
export function textBlockHtml(kind, data, jsonUrl) {
  const C = textCopy(data.language);
  const sections = kind === 'chart' ? chartTextSections(data) : compositeTextSections(data);
  const u = escHtml(jsonUrl).replace(/"/g, '&quot;');
  const body = sections
    .map(
      (s) =>
        (s.title ? `<h2 style="margin:1rem 0 .4rem;font-size:.85rem;font-weight:500">${escHtml(s.title)}</h2>` : '') +
        `<dl style="margin:0">` +
        s.rows.map(([l, v]) => `<dt style="color:#a0a0a8;margin-top:.35rem">${escHtml(l)}: </dt><dd style="margin:0;white-space:pre-line">${escHtml(v)}</dd>`).join('') +
        `</dl>`
    )
    .join('');
  return (
    `<main id="hd-share-fallback" style="max-width:720px;margin:1.5rem auto;padding:0 1rem;font:14px/1.5 system-ui,sans-serif;color:#e8e8ea">` +
    `<h1 style="margin:0 0 .4rem;font-size:1rem;font-weight:500;color:#a0a0a8">${escHtml(kind === 'chart' ? C.summary : C.summaryComp)}</h1>` +
    `<p style="margin:0 0 .4rem">${escHtml(C.computed)}</p>` +
    body +
    `<p>${C.json} <a href="${u}" style="color:#d4a657">${escHtml(jsonUrl)}</a></p>` +
    `</main>`
  );
}
