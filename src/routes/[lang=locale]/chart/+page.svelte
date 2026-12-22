<script>
  import Essentials from '$lib/components/Essentials.svelte';
  import PencilIcon from '$lib/components/PencilIcon.svelte';
  import { onMount, tick, untrack } from 'svelte';
  import { fade } from 'svelte/transition';

  // Injected by Vite's `define` from package.json (see vite.config.js).
  const version = __APP_VERSION__;
  import { computeChart } from '$lib/hd/chart.js';
  import { computeDayRange, DAY_FIELDS, crossKey } from '$lib/hd/day-range.js';
  import { CENTERS, PLANETS, CENTER_BY_GATE, CHANNELS } from '$lib/hd/constants.js';
  import { toBlob } from 'html-to-image';
  import { saveChart, findSavedChart, renameChart } from '$lib/db/charts.js';
  import Bodygraph from '$lib/components/Bodygraph.svelte';
  import ElementInfo from '$lib/components/ElementInfo.svelte';
  import InitialReport from '$lib/components/InitialReport.svelte';
  import InfoDot from '$lib/components/InfoDot.svelte';
  import About from '$lib/components/About.svelte';
  import ReportBug from '$lib/components/ReportBug.svelte';
  import { install, promptInstall } from '$lib/pwa/install.svelte.js';
  import { dialog } from '$lib/components/dialog.svelte.js';
  import { cityCountry } from '$lib/geo/place.js';
  import { getElementInfo, getProfileInfo, getGateInfo, getChannelInfo, getConceptInfo, getPlanetInfo, getSignalInfo, getSignalNames, getCrossInfo, getCrossInfoByKey, getCrossName, formatCrossGates, getActivationWeight, getDisplayLabels, getEssentials, getCenterInfoMine } from '$lib/hd/content/index.js';
  import { t } from '$lib/i18n/index.svelte.js';
  import { renderInline } from '$lib/markup.js';
  import { buildPrompts } from '$lib/hd/prompts.js';
  import { decodeBirth, hasShareParams } from '$lib/hd/share-link.js';
  import { buildShortChartUrl, decodeShort, parseShortPath } from '$lib/hd/short-link.js';
  import { track } from '$lib/analytics.js';
  import { buildProfileJson } from '$lib/hd/profile-json.js';
  import ChartText from '$lib/components/ChartText.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  // Active language for building URLs — from the route param (SSR-safe).
  const lang = $derived($page.params.lang);
  const tr = (key, params) => t(key, params, lang);

  // Human labels for centres/planets/types/strategies/authorities/definitions
  // all come from the content pack's DISPLAY labels (not the prompt ones, which
  // are lower-case and carry articles), so they translate with the rest of the
  // Human Design content (Phase M turn 2). The variable names are kept, so every
  // usage site below is untouched. Astro symbols are language-neutral.
  const CENTER_LABELS = $derived(getDisplayLabels(lang).center);
  const PLANET_LABELS = $derived(getDisplayLabels(lang).planet);
  const STRATEGY_LABELS = $derived(getDisplayLabels(lang).strategy);
  const AUTHORITY_LABELS = $derived(getDisplayLabels(lang).authority);
  const DEFINITION_LABELS = $derived(getDisplayLabels(lang).definition);
  const SIGNAL_LABELS = $derived(getDisplayLabels(lang).signal);
  const CROSS_LABELS = $derived(getDisplayLabels(lang).cross);
  // The type's alignment / misalignment pair, e.g. { aligned: 'Satisfacción' }.
  const signalNames = $derived(chart ? getSignalNames(chart.type, lang) : null);
  const crossName = $derived(chart?.cross ? getCrossName(chart.cross, lang) : null);

  // Types ordered by estimated share of the population; labels from the pack.
  const TYPE_ORDER = ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector'];
  const TYPES = $derived(TYPE_ORDER.map((key) => ({ key, label: getDisplayLabels(lang).type[key] ?? key })));

  const PLANET_SYMBOLS = {
    sun: '☉',
    earth: '⊕',
    moon: '☽',
    northNode: '☊',
    southNode: '☋',
    mercury: '☿',
    venus: '♀',
    mars: '♂',
    jupiter: '♃',
    saturn: '♄',
    uranus: '♅',
    neptune: '♆',
    pluto: '♇'
  };

  /** @type {any} */
  let chart = $state(null);
  let reportOpen = $state(false);
  // Footer: donate modal's "send me a message" opens ReportBug preselected.
  let reportBug = $state();
  // Footer "about"/"donate" modals, also opened from the chart menu.
  let about = $state();
  /** @type {string | null} */
  let error = $state(null);
  let loading = $state(true);
  /** @type {Object | null} */
  let birthData = $state(null);

  // Unknown birth time: the whole day's range of values, computed after the
  // chart has painted (48 charts) — null until then, and for known times.
  /** @type {import('$lib/hd/day-range.js').DayRange | null} */
  let dayRange = $state(null);
  function scheduleDayRange(birth) {
    const pause = () => new Promise((r) => setTimeout(r, 0));
    setTimeout(async () => {
      try {
        dayRange = await computeDayRange(birth, { pause });
      } catch {
        dayRange = null;
      }
    }, 300);
  }
  // Per field, the OTHER values the day allows, as one readable list ("3/6 or
  // 4/6"); a field missing here is the same all day.
  const dayAlso = $derived.by(() => {
    if (!dayRange || !chart) return {};
    const label = {
      type: (v) => getDisplayLabels(lang).type[v] ?? v,
      authority: (v) => AUTHORITY_LABELS[v] ?? v,
      profile: (v) => v,
      definition: (v) => DEFINITION_LABELS[v] ?? v,
      cross: (v) => getCrossName(v, lang) ?? CROSS_LABELS[v.angle] ?? v.angle
    };
    const id = (f, v) => (f === 'cross' ? crossKey(v) : v);
    const fmt = new Intl.ListFormat(lang, { type: 'disjunction' });
    /** @type {Record<string, string>} */
    const out = {};
    for (const f of DAY_FIELDS) {
      const others = dayRange.values[f].filter((v) => id(f, v) !== id(f, chart[f]));
      if (others.length) out[f] = fmt.format(others.map(label[f]));
    }
    return out;
  });
  const dayStable = $derived(
    dayRange?.stable.length
      ? new Intl.ListFormat(lang, { type: 'conjunction' }).format(
          dayRange.stable.map((f) => tr('chart.dayField.' + f))
        )
      : ''
  );
  let saved = $state(false);
  /** @type {number | null} id of the saved row, for renaming it */
  let savedId = $state(null);
  /** @type {string | null} */
  let saveError = $state(null);

  // The chart's own shareable link — appended to chart-angle prompts and the
  // report handoff so the user's AI can fetch the full profile as JSON
  // (shareable-profile, aug 2026). Null until the birth data is in.
  const shareUrl = $derived(
    birthData && typeof location !== 'undefined'
      ? buildShortChartUrl($state.snapshot(birthData), location.origin, lang)
      : null
  );

  // The chart as plain text at the page foot (to copy, and for AI readers).
  const textProfile = $derived(chart && birthData ? buildProfileJson(chart, $state.snapshot(birthData), lang) : null);

  // Activations table shows the first 5 bodies by default (Sun/Earth/Moon +
  // both Nodes), so the nodes are visible without expanding.
  let showAllPlanets = $state(false);

  // Phase 6.A/6.B — element info panels. The info "i" appears on hover
  // (desktop) or tap (touch). Two levels coexist: a *card* "i" explains the
  // concept (what a Type, a Strategy, the Centres… are), and a *chip/value*
  // "i" explains the concrete element (this chart's type, the "split"
  // definition, the Sacral centre…). Both open the same reusable panel.
  // The panel is a *stack* of elements (Phase 6.D): opening from a chip/title
  // starts a fresh stack of depth 1; an in-text link inside the panel pushes
  // the linked element on top (a back arrow pops it). One ElementInfo renders
  // the top of the stack.
  /** @type {{ category: string, kind: string, key: string, info: any, prompts: any }[]} */
  let infoStack = $state([]);
  const infoOpen = $derived(infoStack.length > 0);
  const infoTop = $derived(infoStack[infoStack.length - 1] ?? null);
  const infoOrigin = $derived(infoStack[0] ?? null);
  /** Which card reveals its concept "i": 'type'|'strategy'|…|'center'|null. */
  let cardReveal = $state(null);
  /** Which inner element reveals its specific "i" ('type:generator',
   *  'strategy:value', 'center:head'…), or null. Only one of cardReveal /
   *  innerReveal is ever set, so exactly one "i" shows at a time. */
  let innerReveal = $state(null);

  // Category eyebrow shown above a drawer's title. Also read from the DOM via
  // `data-info-cat` on each info dot, so every entry point is translated.
  const CATEGORY_BY_KIND = $derived({
    bodygraph: tr('category.bodygraph'),
    type: tr('category.type'), strategy: tr('category.strategy'), authority: tr('category.authority'),
    profile: tr('category.profile'), definition: tr('category.definition'),
    center: tr('category.center'), centers: tr('category.centers'),
    signal: tr('category.signal'), signals: tr('category.signals'), cross: tr('category.cross'),
    channel: tr('category.channel'), channels: tr('category.channels'),
    gate: tr('category.gate'), gates: tr('category.gates'),
    activationCol: tr('category.activationCol'), planet: tr('category.planet')
  });

  /** Resolve an element's `{ title, paragraphs, facts?, after?, related?, list? }` by kind. */
  function resolveInfo(kind, key) {
    return kind === 'concept' ? getConceptInfo(key, chart)
      // A profile key is "3/5"; a bare line number ("3", from the lines
      // schema or an activation's line) opens that line's own entry instead.
      : kind === 'profile' ? (String(key).includes('/') ? getProfileInfo(key) : getElementInfo(kind, key))
      : kind === 'gate' ? getGateInfo(key, chart)
      : kind === 'channel' ? getChannelInfo(key, chart)
      : kind === 'planet' ? getPlanetInfo(key, chart)
      // Signals and the cross have no stand-alone entry: both are composed from
      // the chart (the signal pair follows the type, the cross the Sun/Earth
      // gates), so the key is only the polarity / the angle.
      : kind === 'signal' ? getSignalInfo(key)
      // The chart's own cross has no key ("<angle>" from the card); a "<gate>|<angle>"
      // key (from the 192-cross index) opens that specific cross instead.
      : kind === 'cross' ? (String(key).includes('|') ? getCrossInfoByKey(key) : getCrossInfo(chart))
      // A centre lists its channels/gates; pass the chart so the ones active
      // here show gold and the rest grey (the general centre drawer does too).
      // UX-5: it also opens by saying whether the centre is defined or open here.
      : kind === 'center' ? getCenterInfoMine(key, chart)
      // Definition: pass the chart so a split drawer lists which centres form
      // each group (same bullets the report shows).
      : kind === 'definition' ? getElementInfo('definition', key, undefined, chart)
      : getElementInfo(kind, key);
  }

  // `catKey` is the *key* of the category eyebrow (not its translated label):
  // the label is resolved at render time so it follows a language switch.
  function buildEntry(catKey, kind, key) {
    const info = resolveInfo(kind, key);
    if (!info) return null;
    return { catKey, kind, key, info, prompts: buildPrompts(kind, key, chart, lang, shareUrl) };
  }

  /** Is the panel open *for* this element? Tracks the stack's origin so the
   *  originating chip stays marked even while a deeper element shows. */
  function infoIsOpen(kind, key) {
    return !!infoOrigin && infoOrigin.kind === kind && infoOrigin.key === key;
  }

  // Newcomer hint pointing to the initial report and the AI prompt (author,
  // 2026-12-10). The ✕ hides it for this visit only; it comes back on every
  // chart until the user picks «No volver a mostrar» or opens the report. A new
  // key, so people who closed the old "tap the i" hint see this one too.
  const START_HINT_KEY = 'hd:start-hint-done';
  let showStartHint = $state(false);

  // The dismissal is also kept in a server-set cookie (2026-12-17): the hint
  // kept coming back because browsers can purge localStorage (see
  // routes/api/pref). Either record is enough to keep it hidden, and an old
  // localStorage-only dismissal is copied to the cookie on the next visit.
  const HINT_COOKIE = 'hdp_hint=1';
  function hintCookieSet() {
    try {
      return document.cookie.split('; ').includes(HINT_COOKIE);
    } catch {
      return false;
    }
  }
  function saveHintCookie() {
    fetch('/api/pref?k=hint', { method: 'POST', keepalive: true }).catch(() => {});
  }

  // UX-5 (2026-12-17): "Lo esencial" (open by default) and "Para profundizar"
  // (signals, profile, cross; folded by default) fold, and the reader's choice
  // is remembered for every chart on this device. A chart opened from a shared
  // link always lands with the defaults, whatever the stored choice: the
  // person who receives it is most likely new to all this.
  const ESS_KEY = 'hd_essentials_open';
  const DEEP_KEY = 'hd_deeper_open';
  let essOpen = $state(true);
  let deepOpen = $state(false);
  // While capturing the PNG / PDF cover: everything the image always carried
  // (signals, profile, cross) shows, and the essentials stay out of it.
  let exportMode = $state(false);
  const essentials = $derived(chart ? getEssentials(chart, lang) : null);

  function readFold(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v === '1';
    } catch {
      return fallback;
    }
  }
  function toggleFold(which) {
    const next = which === 'ess' ? !essOpen : !deepOpen;
    if (which === 'ess') essOpen = next;
    else deepOpen = next;
    try {
      localStorage.setItem(which === 'ess' ? ESS_KEY : DEEP_KEY, next ? '1' : '0');
    } catch {
      // Storage disabled: the choice holds for this page only.
    }
  }
  function retireStartHint() {
    showStartHint = false;
    try {
      localStorage.setItem(START_HINT_KEY, '1');
    } catch {
      // Private mode / storage disabled: the cookie below still remembers.
    }
    if (!hintCookieSet()) saveHintCookie();
  }
  // Its links: `start` opens the report at the top, `handoff` at its AI prompt.
  function onStartHintClick(e) {
    const link = e.target.closest?.('[data-link]');
    if (!link) return;
    e.preventDefault();
    openReport(link.dataset.link === 'section:handoff' ? 'handoff' : null);
  }
  function onStartHintKeydown(e) {
    if (e.key === 'Enter' || e.key === ' ') onStartHintClick(e);
  }

  function openInfoFor(category, kind, key) {
    const entry = buildEntry(category, kind, key);
    if (entry) infoStack = [entry];
  }
  // Follow an in-text link: push onto the current stack (or open fresh).
  function navigateInfo(kind, key) {
    const entry = buildEntry(kind, kind, key);
    if (entry) infoStack = [...infoStack, entry];
  }
  // A language switch with a drawer open: `info` and `prompts` were resolved in
  // the previous language when the entry was pushed, so re-resolve the whole
  // stack. Without this the drawer only updated the parts that read live state
  // and needed a close/reopen to fully switch.
  $effect(() => {
    const l = lang; // the ONLY tracked dependency
    // Everything touching infoStack goes inside untrack: reading it here would
    // make this effect depend on the very state it writes, which Svelte flags
    // as an update loop.
    untrack(() => {
      if (!l || infoStack.length === 0) return;
      infoStack = infoStack.map((e) => {
        const info = resolveInfo(e.kind, e.key);
        return info ? { ...e, info, prompts: buildPrompts(e.kind, e.key, chart, lang, shareUrl) } : e;
      });
    });
  });

  function backInfo() {
    if (infoStack.length > 1) infoStack = infoStack.slice(0, -1);
  }
  function closeInfo() {
    infoStack = [];
    cardReveal = null;
    innerReveal = null;
  }
  // Tapping an activation (e.g. 30.3) opens its gate; stopPropagation keeps the
  // info-zone's cardClick from also toggling the section reveal.
  function actClick(e, gate) {
    e.stopPropagation();
    openInfoFor('gate', 'gate', String(gate));
  }
  // Tapping the line number (the ".N" part) opens that line's drawer, not the
  // gate. The line 1-6 shares its archetype with the profile lines, so it
  // reuses the 'profile' content by line number.
  function actLineClick(e, line) {
    e.stopPropagation();
    openInfoFor('profile', 'profile', String(line));
  }

  // Desktop: one mouseover per card decides whether the pointer sits on an
  // inner element (data-inner-key → show only its specific "i") or on the card
  // body (show only the card's concept "i") — never both at once.
  // Hover only previews the "i" (the cards carry `svelte-ignore
  // a11y_mouse_events_have_key_events` for that reason): there is nothing to
  // mirror on focus. Keyboard access to these drawers is a known gap, logged in
  // BACKLOG § "Deuda conocida" (accesibilidad sin teclado).
  function cardOver(e, id) {
    if (isTouch()) return;
    const inner = e.target.closest('[data-inner-key]');
    if (inner) { innerReveal = inner.dataset.innerKey; cardReveal = null; }
    else { cardReveal = id; innerReveal = null; }
  }
  function clearReveal() {
    if (!isTouch()) { cardReveal = null; innerReveal = null; }
  }

  // Touch: a tap reveals the "i" for whatever was tapped, and a second tap on
  // the same thing (or on its "i") opens the drawer. stopPropagation keeps the
  // window handler from clearing the reveal underneath — nesting handlers under
  // Svelte's event delegation is unreliable, so everything routes through this
  // one handler.
  function cardClick(e, id, extra) {
    const dot = e.target.closest('[data-info-key]');
    if (dot) {
      e.stopPropagation();
      openInfoFor(dot.dataset.infoCat, dot.dataset.infoKind, dot.dataset.infoKey);
      return;
    }
    extra?.(e);
    e.stopPropagation();
    const inner = e.target.closest('[data-inner-key]');
    if (!isTouch()) {
      // Desktop: clicking the element opens the same drawer its hover "i" would
      // (author request). The pointer is already over the element, so cardOver
      // has rendered the matching "i" (inner element's, else the card concept);
      // find it and open it. Touch keeps the tap-to-reveal below.
      if (!openFromDot(inner)) openFromDot(e.currentTarget);
      return;
    }
    // Touch: the first tap reveals the "i", and a second tap on the same thing
    // opens its drawer — reaching for the "i" is a shortcut, not a toll gate
    // (author request 2026-08-23). The trade-off is deliberate: there is no
    // tap-to-unreveal any more, tapping elsewhere clears it.
    if (inner) {
      if (innerReveal === inner.dataset.innerKey) { openFromDot(inner); return; }
      innerReveal = inner.dataset.innerKey;
      cardReveal = null;
    } else {
      if (cardReveal === id) { openFromDot(e.currentTarget); return; }
      cardReveal = id;
      innerReveal = null;
    }
  }

  /** Open the drawer of the "i" currently rendered inside `host` (an element
   *  wrapper or a whole card). Returns false when there is none to open. */
  function openFromDot(host) {
    const dot = host?.querySelector('[data-info-key]');
    if (!dot) return false;
    openInfoFor(dot.dataset.infoCat, dot.dataset.infoKind, dot.dataset.infoKey);
    return true;
  }

  // Centre chips are <button>, so their tap is handled here (pin + reveal); the
  // "i" sits as a sibling and opens via the card's click handler.
  function onCenterChipClick(e, c) {
    const h = { kind: 'center', center: c, gates: [] };
    // Touch: second tap on an already-revealed chip opens its drawer (see
    // cardClick). pin() is skipped so the highlight stays put.
    if (isTouch() && innerReveal === `center:${c}`) {
      e.stopPropagation();
      openInfoFor('center', 'center', c);
      return;
    }
    pin(e, h);
    // Desktop (hover): clicking the chip opens its drawer, same as clicking the
    // "i" that appears on hover. Touch keeps the two-step (first tap highlights
    // and reveals, second tap opens) so no single tap fires a drawer by accident.
    if (!isTouch()) {
      openInfoFor('center', 'center', c);
      return;
    }
    revealForPinned(h, `center:${c}`);
  }

  // Channel / hanging-gate chips: a tap pins the highlight AND, on touch,
  // reveals the chip's own "i". They call pin() (which stopPropagation, so the
  // window handler doesn't clear the reveal), so the reveal must be set here —
  // not left to the info-zone's cardClick, which never runs for them.
  function onChipClick(e, h, innerKey) {
    // Touch: second tap on an already-revealed chip opens its drawer (see
    // cardClick). The drawer is read off the rendered "i" rather than derived
    // from innerKey, because the definition's key is its value, not "value".
    if (isTouch() && innerReveal === innerKey) {
      e.stopPropagation();
      openFromDot(e.target.closest('[data-inner-key]'));
      return;
    }
    pin(e, h);
    // Desktop: clicking the chip opens its drawer (like clicking its hover "i").
    if (!isTouch()) {
      const i = innerKey.indexOf(':');
      const kind = innerKey.slice(0, i);
      openInfoFor(kind, kind, innerKey.slice(i + 1));
      return;
    }
    revealForPinned(h, innerKey);
  }

  // Couple the specific "i" to the pinned state: on touch, show `innerKey` iff
  // this element is now the selected one, so the "i" can never linger after the
  // element is deselected (and switches cleanly when another is selected).
  // Desktop reveals via cardOver instead, so this is a no-op there.
  function revealForPinned(h, innerKey) {
    if (!isTouch()) return;
    innerReveal = sameHover(hover, h) ? innerKey : null;
    cardReveal = null;
  }

  // Tapping a centre on the SVG pins it like the chip does, but a centre's "i"
  // lives in the Centres list (not on the graph), so we don't surface one
  // across the screen — we just clear any stale reveal so a previous chip's
  // "i" can't linger over the newly pinned centre.
  // Clicking a centre shape on the bodygraph pins its highlight AND opens its
  // drawer (author request 2026-07-06; gate markers stay non-clickable for now).
  function onSvgCenterClick(e, c) {
    pin(e, { kind: 'center', center: c, gates: [] });
    if (isTouch()) { innerReveal = null; cardReveal = null; }
    openInfoFor('center', 'center', c);
  }

  // Hanging gates: active gates that don't complete any channel.
  const hangingGates = $derived.by(() => {
    if (!chart) return [];
    const inChannel = new Set(chart.activeChannels.flat());
    return chart.activeGates.filter((g) => !inChannel.has(g));
  });
  const hangingInDefined = $derived(
    hangingGates.filter((g) => chart?.definedCenters.includes(CENTER_BY_GATE[g])).length
  );

  // Hover interlinking: one hover source at a time (a centre chip or SVG
  // centre, a channel chip, or a hanging-gate chip). Everything else —
  // graph emphasis, chip focus/dim states, activation pills — derives
  // from it.
  /** @type {{ kind: 'center', center: string, gates: number[] }
   *        | { kind: 'channel', gates: number[] }
   *        | { kind: 'gate', gates: number[] }
   *        | { kind: 'definition', gates: number[] }
   *        | null} */
  let hover = $state(null);

  function isTouch() {
    return window.matchMedia('(pointer: coarse)').matches;
  }
  // Mouse hover only: on touch devices the browser fires synthetic
  // mouseenter together with the tap, which would cancel the tap's toggle,
  // so there everything goes through pin() instead.
  function setHover(h) {
    if (isTouch()) return;
    hover = h;
  }
  // Tap/click = pin: stays until the user clicks anywhere else (window
  // handler). On touch, tapping the same element again toggles it off.
  function pin(e, h) {
    e.stopPropagation();
    hover = isTouch() && sameHover(hover, h) ? null : h;
  }
  function sameHover(a, b) {
    return !!a && !!b && a.kind === b.kind && a.center === b.center &&
      String(a.gates) === String(b.gates);
  }

  // The definition note. On desktop hover already highlights it and surfaces
  // the "i", so the click itself does nothing (it only has to stop the window
  // handler from wiping the reveal out from under the pointer). On touch it
  // behaves like the centre and channel chips: the first tap pins the highlight
  // and reveals the "i", the second one opens the drawer.
  function onDefinitionClick(e) {
    // Desktop: clicking the definition text opens its drawer, like its "i".
    if (!isTouch()) {
      e.stopPropagation();
      openInfoFor('definition', 'definition', chart.definition);
      return;
    }
    onChipClick(e, { kind: 'definition', gates: [] }, 'definition:value');
  }

  // While a channel/gate chip is hovered or pinned, every other chip dims
  // so the selected one stands alone.
  function dimsAgainstChipHover(h) {
    return (hover?.kind === 'channel' || hover?.kind === 'gate') && !sameHover(hover, h);
  }

  // Touch has no hover, so there a tap toggles the tooltip via the global
  // .tip-open class (see app.css). Buttons are excluded: on them the tap
  // already runs the action and the tooltip would linger on top of it.
  function tipTap(e) {
    const el = isTouch() ? e.target.closest('[data-tip]:not(button)') : null;
    for (const open of document.querySelectorAll('.tip-open')) {
      if (open !== el) open.classList.remove('tip-open');
    }
    el?.classList.toggle('tip-open');
  }

  // Definition islands: connected groups of defined centres, plus the
  // hanging gates whose missing partner sits in a *different* island —
  // i.e. the gates that would bridge the split.
  const islandOf = $derived.by(() => {
    /** @type {Map<string, number>} */
    const map = new Map();
    if (!chart) return map;
    const adj = new Map(chart.definedCenters.map((c) => [c, []]));
    for (const [a, b] of chart.activeChannels) {
      adj.get(CENTER_BY_GATE[a])?.push(CENTER_BY_GATE[b]);
      adj.get(CENTER_BY_GATE[b])?.push(CENTER_BY_GATE[a]);
    }
    let island = 0;
    for (const start of chart.definedCenters) {
      if (map.has(start)) continue;
      const queue = [start];
      map.set(start, island);
      while (queue.length) {
        for (const next of adj.get(queue.pop()) ?? []) {
          if (!map.has(next)) {
            map.set(next, island);
            queue.push(next);
          }
        }
      }
      island++;
    }
    return map;
  });

  // The *inactive* partner gates that, if activated, would complete a
  // channel between two different islands — i.e. close the split. Shown
  // with a red ring on the bodygraph only (they're not in any chip list).
  const bridgeGates = $derived.by(() => {
    if (!chart) return [];
    const active = new Set(chart.activeGates);
    const out = new Set();
    for (const [a, b] of CHANNELS) {
      const aOn = active.has(a);
      const bOn = active.has(b);
      if (aOn === bOn) continue;
      const hanging = aOn ? a : b;
      const missing = aOn ? b : a;
      const ia = islandOf.get(CENTER_BY_GATE[hanging]);
      const ib = islandOf.get(CENTER_BY_GATE[missing]);
      if (ia !== undefined && ib !== undefined && ia !== ib) out.add(missing);
    }
    return [...out];
  });

  // What the bodygraph emphasises for each hover kind:
  //   centre → only the centre; channel → channel + its two centres;
  //   gate → its centre + the gate and its channel; definition → the
  //   islands (defined centres + active channels) with the bridging
  //   hanging gates ringed in red.
  const graphHighlight = $derived.by(() => {
    if (!hover) return { centers: [], gates: [], channels: [], alertGates: [] };
    if (hover.kind === 'center') {
      return { centers: [hover.center], gates: [], channels: [], alertGates: [] };
    }
    if (hover.kind === 'definition') {
      return {
        centers: [...chart.definedCenters],
        gates: chart.activeChannels.flat(),
        channels: chart.activeChannels.map((p) => p.join('-')),
        alertGates: bridgeGates,
        glow: true
      };
    }
    const centers = [...new Set(hover.gates.map((g) => CENTER_BY_GATE[g]))];
    if (hover.kind === 'channel') {
      return { centers, gates: hover.gates, channels: [hover.gates.join('-')], alertGates: [] };
    }
    // gate: keep its own channel(s) lit so the active half isn't muted
    const channels = CHANNELS.filter((p) => p.includes(hover.gates[0])).map((p) => p.join('-'));
    return { centers, gates: hover.gates, channels, alertGates: [] };
  });
  const hoverCenters = $derived(new Set(graphHighlight.centers));

  /** Chip relation for centre hovers: is this gate's centre the hovered one? */
  function relatedToHoverCenter(...gates) {
    return hover?.kind === 'center' && gates.some((g) => CENTER_BY_GATE[g] === hover.center);
  }

  /** Activation highlight: the hovered gates, or every gate of a hovered centre. */
  function actHl(gate) {
    if (!hover) return false;
    if (hover.kind === 'center') return CENTER_BY_GATE[gate] === hover.center;
    return hover.gates.includes(gate);
  }

  function formatBirth(b) {
    const [y, m, d] = (b.date ?? '').split('-');
    const date = d ? `${d}/${m}/${y}` : b.date;
    const place = cityCountry(b.placeLabel);
    const time = b.timeUnknown ? tr('chart.timeApprox', { time: b.time }) : b.time;
    return [`${date}, ${time}`, place].filter(Boolean).join(' · ');
  }

  // Share the whole chart view (bodygraph + summary + lists) as a PNG via
  // the native share sheet when available, downloading as fallback.
  /** @type {HTMLElement | undefined} */
  let captureEl = $state();
  /** @type {HTMLElement | undefined} The bodygraph block; the PDF cover crops here. */
  let graphEl = $state();
  let sharing = $state(false);
  // Forces the desktop layout while capturing the PDF cover (see downloadReportPdf).
  let pdfShot = $state(false);

  // "nombre carta YYYY-MM-DD-HHMM-ciudad.png" — city = placeLabel up to
  // the first comma. Characters that are illegal in filenames (a chart named
  // "a/b" would break the download) are replaced with a dash.
  function safeFilePart(s) {
    return s.replace(/[/\\:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
  }
  function imageFileName() {
    const name = safeFilePart(birthData?.name || 'carta');
    const time = (birthData?.time || '').replace(':', '');
    const place = safeFilePart((birthData?.placeLabel || '').split(',')[0]);
    const tail = [birthData?.date, time, place].filter(Boolean).join('-');
    return [name, tail].filter(Boolean).join(' ') + '.png';
  }

  // html-to-image's toBlob can hang forever instead of resolving or rejecting
  // (observed in an embedded Chromium): `sharing` then stays true and the
  // share/download/PDF buttons are dead until a reload, with no error anywhere.
  // A timeout turns that silent hang into the normal shareError path.
  const CAPTURE_TIMEOUT_MS = 30000;
  function withTimeout(promise, ms = CAPTURE_TIMEOUT_MS) {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(tr('chart.errImageTimeout'))), ms)
      )
    ]);
  }

  async function captureBlob({ summaryOnly = false } = {}) {
    // The PNG carries every planet, as if "Mostrar más" were open (2026-12-10).
    const shownBefore = showAllPlanets;
    showAllPlanets = true;
    exportMode = true;
    try {
      return await captureBlobInner(summaryOnly);
    } finally {
      showAllPlanets = shownBefore;
      exportMode = false;
    }
  }
  async function captureBlobInner(summaryOnly) {
    // Wait for the .capturing class (set via `sharing`) to reach the DOM
    // before cloning, so the export-only centring is picked up.
    await tick();
    // Capture <main> so the header (name + birth data) is part of the
    // image, filtering out interactive chrome (back button, action
    // buttons and their tooltips, footer). The clone is re-padded with a
    // small uniform margin: html-to-image copies the live node's computed
    // margin (the desktop `margin: 0 auto` centring becomes a ~190px
    // left shift that pushed everything off-canvas) and <main>'s own
    // padding (4rem bottom) plus the removed footer left a huge empty
    // band at the bottom.
    //
    // `summaryOnly` (the PDF cover) stops at the bodygraph: the channels,
    // hanging gates and activations table are dropped from the clone (they go
    // into the PDF as text instead) and the height is cropped to the graph's
    // bottom so no empty band trails below.
    const pad = 12;
    const cs = getComputedStyle(captureEl);
    const contentW =
      captureEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let contentH;
    if (summaryOnly) {
      const mainTop = captureEl.getBoundingClientRect().top;
      const graphBottom = graphEl.getBoundingClientRect().bottom;
      contentH = graphBottom - mainTop - parseFloat(cs.paddingTop);
    } else {
      const footer = captureEl.querySelector('.foot-wrap');
      const fcs = footer ? getComputedStyle(footer) : null;
      const footerH = footer
        ? footer.offsetHeight + parseFloat(fcs.marginTop) + parseFloat(fcs.marginBottom)
        : 0;
      contentH =
        captureEl.clientHeight -
        parseFloat(cs.paddingTop) -
        parseFloat(cs.paddingBottom) -
        footerH;
    }
    const blob = await withTimeout(toBlob(captureEl, {
      backgroundColor: '#0b0b0d',
      pixelRatio: 2,
      width: contentW + pad * 2,
      height: contentH + pad * 2,
      style: {
        margin: '0',
        maxWidth: 'none',
        padding: `${pad}px`,
        width: `${contentW + pad * 2}px`,
        height: `${contentH + pad * 2}px`
      },
      filter: (node) => {
        if (
          node.classList?.contains('back') ||
          node.classList?.contains('menu-wrap') ||
          node.classList?.contains('pencil') ||
          node.classList?.contains('bolts') ||
          node.classList?.contains('foot-wrap')
        )
          return false;
        if (summaryOnly && (node.classList?.contains('cols') || node.classList?.contains('activations')))
          return false;
        return true;
      }
    }));
    if (!blob) throw new Error(tr('chart.errImageGen'));
    return blob;
  }

  function downloadBlob(blob, name = imageFileName()) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Image/PDF export errors get their own state: they used to land in
  // saveError, which renders with a misleading "No se pudo guardar:" prefix.
  /** @type {string | null} */
  let shareError = $state(null);

  // Share the chart as a link (birth data in the URL) rather than an image:
  // the recipient recomputes the same chart locally. Native share sheet on
  // touch; clipboard copy (with a brief "copiado" confirmation) on desktop.
  //
  // Brief confirmations ("copied", "saved") show to the left of the menu
  // button, since the menu has already closed. Stored as a symbol, not as
  // words, so a language switch can't leave stale text behind.
  /** @type {'copied' | 'saved' | null} */
  let flash = $state(null);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let flashTimer;
  /** @param {'copied' | 'saved'} kind */
  function showFlash(kind) {
    flash = kind;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (flash = null), 2400);
  }
  async function doShareUrl(url) {
    try {
      if (navigator.share) {
        await navigator.share({ title: tr('chart.shareSheetTitle'), url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showFlash('copied');
      } else {
        await dialog.alert({ title: tr('chart.shareFallbackTitle'), message: url });
      }
    } catch (e) {
      // The share sheet or the clipboard can refuse (permissions, an embedded
      // browser): show the link to copy by hand instead of the browser's own
      // English error (test battery 2026-12-18).
      if (e?.name !== 'AbortError') await dialog.alert({ title: tr('chart.shareFallbackTitle'), message: url });
    }
  }
  async function shareLink() {
    if (!birthData) return;
    shareError = null;
    track('sharelink');
    await doShareUrl(buildShortChartUrl($state.snapshot(birthData), location.origin, lang));
  }
  // Same link, but with `?r=1` so the recipient lands with the report open.
  async function shareReportLink() {
    if (!birthData) return;
    shareError = null;
    track('sharelink');
    await doShareUrl(buildShortChartUrl($state.snapshot(birthData), location.origin, lang) + '?r=1');
  }

  async function download() {
    if (!captureEl || sharing) return;
    sharing = true;
    shareError = null;
    track('share');
    try {
      downloadBlob(await captureBlob());
    } catch (e) {
      shareError = tr('chart.errDownload', { msg: e instanceof Error ? e.message : String(e) });
    } finally {
      sharing = false;
    }
  }

  // Blob → { dataUrl, width, height } for jsPDF's addImage (it needs the
  // natural pixel size to keep the aspect ratio).
  function blobToImage(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = /** @type {string} */ (reader.result);
        const img = new Image();
        img.onload = () => resolve({ dataUrl, width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = reject;
        img.src = dataUrl;
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Build & download the initial report as a PDF: a cover image (the chart
  // header + summary cards + bodygraph) followed by the report as selectable
  // text. The overlay owns buildReport and hands us the assembled sections;
  // we own the chart capture and the lazily-loaded jsPDF layer.
  //
  // `pdfShot` forces the desktop layout for the cover even on a phone: a PDF is
  // a document, so it should always carry the wide desktop arrangement rather
  // than the stacked mobile one. The report overlay covers <main> while this
  // runs, so the brief re-layout behind it is never seen.
  async function downloadReportPdf({ sections }) {
    if (!captureEl || sharing) return;
    sharing = true;
    shareError = null;
    pdfShot = true;
    try {
      const cover = await blobToImage(await captureBlob({ summaryOnly: true }));
      const { buildReportPdf } = await import('$lib/hd/report-pdf.js');
      // Cover wording is passed in so report-pdf.js stays free of app imports.
      const pdf = await buildReportPdf({
        image: cover,
        sections,
        chartUrl: shareUrl,
        timeNotice: birthData?.timeUnknown ? tr('chart.timeUnknownNote') : null,
        siteUrl: `https://hdchart.app/${lang}`,
        labels: {
          eyebrow: tr('reportUi.eyebrow').toUpperCase(),
          title: tr('reportUi.title'),
          defined: tr('reportUi.pdfDefined'),
          open: tr('reportUi.pdfOpen'),
          linkTitle: tr('reportUi.pdfLinkTitle'),
          linkBody: tr('reportUi.pdfLinkBody')
        }
      });
      downloadBlob(pdf, imageFileName().replace(/\.png$/i, '.pdf'));
    } catch (e) {
      shareError = tr('chart.errPdf', { msg: e instanceof Error ? e.message : String(e) });
    } finally {
      sharing = false;
      pdfShot = false;
    }
  }

  async function save() {
    if (!birthData || saved) return;
    saveError = null;
    const suggested = birthData.name || birthData.placeLabel || tr('chart.noName');
    const name = await dialog.prompt({
      title: tr('chart.dlgSaveTitle'),
      defaultValue: suggested,
      placeholder: tr('chart.dlgSavePlaceholder'),
      confirmLabel: tr('chart.dlgSaveConfirm')
    });
    if (name === null) return;
    try {
      // $state.snapshot strips the Svelte reactivity proxy; IndexedDB
      // structured clone fails on proxied objects.
      const finalName = name.trim() || suggested;
      savedId = await saveChart(finalName, $state.snapshot({ ...birthData, name: finalName }), chart?.type);
      saved = true;
      setChartName(finalName);
      showFlash('saved');
    } catch (e) {
      saveError = e instanceof Error ? e.message : String(e);
    }
  }

  // The button next to the name (2026-12-09): on an unsaved chart it is a save
  // disk and saves under the name given (2026-12-19); on a saved one, the
  // pencil that renames it in the list too.
  function setChartName(name) {
    if (!birthData) return;
    birthData = { ...birthData, name };
    try {
      sessionStorage.setItem('birthData', JSON.stringify($state.snapshot(birthData)));
    } catch {
      // storage unavailable: the name still changes on screen
    }
  }
  async function renameOrSave() {
    if (!birthData) return;
    if (!saved) return save();
    const name = await dialog.prompt({
      title: tr('dialog.rename.title'),
      defaultValue: birthData.name || '',
      placeholder: tr('dialog.rename.placeholder'),
      confirmLabel: tr('dialog.rename.confirm')
    });
    if (name === null || !name.trim()) return;
    setChartName(name.trim());
    try {
      if (savedId != null) await renameChart(savedId, name.trim());
    } catch (e) {
      saveError = e instanceof Error ? e.message : String(e);
    }
  }

  // Chart actions menu (nov 2026): report, share link, save, download image
  // and install live behind one button at the top right, replacing the row
  // of header buttons (and the footer "install" link) that had to shed labels
  // to fit a phone.
  let menuOpen = $state(false);
  /** @type {HTMLElement | undefined} */
  let menuWrap = $state();
  /** @type {HTMLButtonElement | undefined} */
  let menuBtn = $state();

  function menuItems() {
    return /** @type {HTMLElement[]} */ ([...(menuWrap?.querySelectorAll('[role="menuitem"]:not(:disabled)') ?? [])]);
  }
  async function toggleMenu() {
    menuOpen = !menuOpen;
    if (menuOpen) {
      await tick();
      menuItems()[0]?.focus();
    }
  }
  function closeMenu(refocus = false) {
    if (!menuOpen) return;
    menuOpen = false;
    if (refocus) menuBtn?.focus();
  }
  /** @param {KeyboardEvent} e */
  function menuKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const items = menuItems();
    if (!items.length) return;
    const i = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    const next =
      e.key === 'Home' ? 0
      : e.key === 'End' ? items.length - 1
      : e.key === 'ArrowDown' ? (i + 1) % items.length
      : (i - 1 + items.length) % items.length;
    items[next].focus();
  }
  $effect(() => {
    if (!menuOpen) return;
    /** @param {PointerEvent} e */
    const onDown = (e) => {
      if (menuWrap && !menuWrap.contains(/** @type {Node} */ (e.target))) closeMenu();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  });
  /** @param {() => unknown} fn */
  function menuAction(fn) {
    // Hand focus back to the trigger first, so overlays opened by the action
    // (report, save dialog) restore to it on close instead of to <body>.
    closeMenu(true);
    fn();
  }
  /** @type {string | null} */
  let reportStartAt = $state(null);
  function openReport(startAt = null) {
    reportStartAt = typeof startAt === 'string' ? startAt : null;
    reportOpen = true;
    retireStartHint();
    track('report');
    retireReportBadge();
  }

  // "New" badge: moving the report into the menu hides the page's most
  // useful entry point for a newcomer, so for the first few visits a dot on
  // the menu button and a matching dot on the report item call it out. Retires
  // when the report is opened, or on its own after a few chart views.
  const REPORT_BADGE_KEY = 'hd:menu-report-seen';
  const REPORT_BADGE_VIEWS = 'hd:menu-report-views';
  const REPORT_BADGE_MAX_VIEWS = 5;
  let showReportBadge = $state(false);
  function retireReportBadge() {
    if (!showReportBadge) return;
    showReportBadge = false;
    try {
      localStorage.setItem(REPORT_BADGE_KEY, '1');
    } catch {
      // Storage disabled: the badge shows again next time, harmless.
    }
  }

  onMount(async () => {
    try {
      const inStorage = localStorage.getItem(START_HINT_KEY) === '1';
      const inCookie = hintCookieSet();
      if (inStorage && !inCookie) saveHintCookie();
      if (inCookie && !inStorage) localStorage.setItem(START_HINT_KEY, '1');
      showStartHint = !inStorage && !inCookie;
    } catch {
      showStartHint = !hintCookieSet();
    }
    try {
      const seen = localStorage.getItem(REPORT_BADGE_KEY) === '1';
      const views = Number(localStorage.getItem(REPORT_BADGE_VIEWS) ?? 0) + 1;
      localStorage.setItem(REPORT_BADGE_VIEWS, String(views));
      showReportBadge = !seen && views <= REPORT_BADGE_MAX_VIEWS;
      if (views > REPORT_BADGE_MAX_VIEWS) localStorage.setItem(REPORT_BADGE_KEY, '1');
    } catch {
      showReportBadge = false;
    }
    try {
      // A shared link (/chart?…) carries the birth data in the URL; otherwise
      // we read what the form left in sessionStorage. A decoded link is also
      // written back to sessionStorage so save / back / form-restore behave the
      // same as an in-app chart.
      let birth = null;
      const params = new URLSearchParams(location.search);
      // Short link (/<lang>/i/<code>, 2026-12-16) or the older query string.
      const short = parseShortPath(location.pathname);
      if (short?.kind === 'i') {
        birth = decodeShort(short.code, 1)?.[0] ?? null;
        if (!birth) {
          error = tr('chart.noBirthData');
          loading = false;
          return;
        }
      } else if (hasShareParams(params)) {
        birth = decodeBirth(params);
      }
      if (birth) sessionStorage.setItem('birthData', JSON.stringify(birth));
      // UX-5: own charts follow the stored fold choice; shared links don't.
      if (!birth) {
        essOpen = readFold(ESS_KEY, true);
        deepOpen = readFold(DEEP_KEY, false);
      }
      if (!birth) {
        const raw = sessionStorage.getItem('birthData');
        if (!raw) {
          error = tr('chart.noBirthData');
          loading = false;
          return;
        }
        birth = JSON.parse(raw);
      }
      birthData = birth;
      // If this chart is already in the saved list, open it marked as saved
      // (the title button is the rename pencil, not the save disk) instead of
      // inviting a duplicate save. Looked up before the chart shows, so a
      // saved chart never flashes the disk.
      const computed = await computeChart(birth);
      try {
        const row = await findSavedChart(birth);
        if (row) {
          saved = true;
          savedId = row.id ?? null;
        }
      } catch {
        // DB unavailable (private mode): just leave it as unsaved.
      }
      chart = computed;
      // A shared "report" link (…r=1) asks us to land with the initial report
      // already open.
      if (params.get('r') === '1') {
        reportOpen = true;
        retireStartHint();
      }
      // A link elsewhere (e.g. the "Manifestor" word in the About modal on the
      // home page) can ask us to open an element drawer on arrival.
      const openInfo = sessionStorage.getItem('hd:openInfo');
      if (openInfo) {
        sessionStorage.removeItem('hd:openInfo');
        const i = openInfo.indexOf(':');
        if (i > 0) {
          const kind = openInfo.slice(0, i);
          openInfoFor(kind, kind, openInfo.slice(i + 1));
        }
      }
    } catch (e) {
      console.error(e);
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
    if (chart && birthData?.timeUnknown) scheduleDayRange($state.snapshot(birthData));
  });

  function back() {
    // Always the home of the current language. history.back() used to be the
    // first choice, but after a language switch the previous entry is this same
    // chart in the old language, so the arrow appeared to undo the switch.
    try {
      sessionStorage.setItem('hd:toSaved', '1');
    } catch {}
    goto(`/${lang}`);
  }

  // "Instalar como app" menu item — same behaviour as the home's link: Chromium
  // fires the captured native prompt, iOS browsers get manual instructions.
  async function onInstallClick() {
    if (install.mode === 'prompt') {
      await promptInstall();
    } else if (install.mode === 'ios') {
      await dialog.alert({
        title: tr('install.iosTitle'),
        message: tr('install.iosMessage')
      });
    }
  }
</script>

<svelte:head>
  <!-- The chart's own name, in the same words the Worker serves for a shared
       link, so the tab doesn't change on hydration; "Your chart" until it loads. -->
  <title>{birthData?.name?.trim() ? tr('chart.namedTitle', { name: birthData.name.trim() }) : tr('chart.seoTitle')}</title>
  <meta name="description" content={tr('chart.seoDesc')} />
</svelte:head>

<!-- Polarity glyphs for the signals card: a + / − inside a circle, drawn in the
     same 2px-stroke line style as the share/download icons. Not colour-coded
     green/red on purpose — the drawers are explicit that the misalignment
     signal is *information*, not a failing, so a "bad" red would contradict
     the copy. The aligned one takes the accent, the other stays muted. -->
{#snippet warnIcon()}
  <svg class="warn-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"
    ><path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /><path
      d="M8 6v3.6"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
    /><circle cx="8" cy="11.6" r="0.9" fill="currentColor" /></svg
  >
{/snippet}

{#snippet dayAlsoLine(field, right = false)}
  {#if dayAlso[field]}
    <span class="day-also" class:right>{@render warnIcon()}{tr('chart.dayAlso', { values: dayAlso[field] })}</span>
  {/if}
{/snippet}

{#snippet polarityIcon(plus)}
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
    <circle cx="12" cy="12" r="9" />
    <line x1="7.5" y1="12" x2="16.5" y2="12" />
    {#if plus}<line x1="12" y1="7.5" x2="12" y2="16.5" />{/if}
  </svg>
{/snippet}

<!-- While sharing, .capturing applies the export-only layout (centred
     title and birth line) that the PNG clone picks up. -->
<main bind:this={captureEl} class:capturing={sharing} class:pdf-shot={pdfShot}>
  <!-- Export-only brand line: shows in the shared/downloaded PNG (not the PDF
       cover, which gets a native header in report-pdf.js). -->
  <div class="export-brand" aria-hidden="true">HDchart.app</div>
  <header>
    <button class="back" onclick={back} aria-label={tr('chart.back')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
    </button>
    <h1>{birthData?.name?.trim() || tr('chart.untitled')}</h1>
    {#if chart}
      <button type="button" class="pencil" onclick={renameOrSave} aria-label={saved ? tr('chart.renameChart') : tr('chart.save')}>
        <!-- Unsaved: a save disk (2026-12-19), so saving is findable from the
             title; once saved it turns into the rename pencil. -->
        {#if saved}
          <PencilIcon />
        {:else}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;margin:auto"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
        {/if}
      </button>
    {/if}
    {#if chart}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="menu-wrap" bind:this={menuWrap} onkeydown={menuKeydown}>
        <button
          bind:this={menuBtn}
          class="menu-btn"
          class:open={menuOpen}
          type="button"
          onclick={toggleMenu}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={tr('chart.menu')}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" />
          </svg>
          {#if showReportBadge}<span class="menu-dot" aria-hidden="true"></span>{/if}
        </button>
        <span class="menu-flash" role="status">
          {#if flash && !menuOpen}
            {#key flash}
              <span class="flash-msg" in:fade={{ duration: 200 }} out:fade={{ duration: 900 }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                {flash === 'saved' ? tr('chart.savedAria') : tr('chart.linkCopied')}
              </span>
            {/key}
          {/if}
        </span>
        {#if menuOpen}
          <div class="menu" role="menu" aria-label={tr('chart.menu')}>
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(openReport)}>
              <span class="mi-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" />
                </svg>
                {#if showReportBadge}<span class="mi-dot" role="img" aria-label={tr('chart.menuNew')}></span>{/if}
              </span>
              <span class="mi-lbl">{tr('chart.reportAria')}</span>
            </button>
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(shareLink)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              <span class="mi-lbl">{tr('chart.shareLink')}</span>
            </button>
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(renameOrSave)}>
              {#if saved}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                <span class="mi-lbl">{tr('chart.renameChart')}</span>
              {:else}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
                <span class="mi-lbl">{tr('chart.save')}</span>
              {/if}
            </button>
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(download)} disabled={sharing}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 3v12" /><path d="m8 11 4 4 4-4" /><path d="M4 21h16" />
              </svg>
              <span class="mi-lbl">{sharing ? tr('chart.generatingImage') : tr('chart.downloadImage')}</span>
            </button>
            <div class="mi-sep" role="separator"></div>
            <!-- Install + the footer's links: smaller and muted like the footer
                 itself (the footer keeps its links too). -->
            {#if install.mode}
              <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(onInstallClick)}>{tr('install.link')}</button>
            {/if}
            <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(() => reportBug?.openWith('fallo'))}>{tr('bug.link')}<svg class="mi-bug" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 5a4 4 0 0 1 8 0" />
                <rect x="7" y="7" width="10" height="12" rx="5" />
                <path d="M12 10v8M4 11h3M4 16h3.2M17 11h3M16.8 16H20M6 7 4.5 5.5M18 7l1.5-1.5M6 19l-1.6 1.6M18 19l1.6 1.6" />
              </svg></button>
            <a class="mi mi-sm" role="menuitem" href={`/${lang}/privacy`} onclick={() => closeMenu()}>{tr('footer.privacy')}</a>
            <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(() => about?.openDonate())}>{tr('about.donateLink')}</button>
            <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(() => about?.openAbout())}>{tr('about.link')}</button>
          </div>
        {/if}
      </div>
    {/if}
  </header>

  {#if saveError}
    <p class="status error">{tr('chart.errSave', { msg: saveError })}</p>
  {/if}
  {#if shareError}
    <p class="status error">{shareError}</p>
  {/if}

  {#if loading}
    <p class="status">{tr('chart.calculating')}</p>
  {:else if error}
    <p class="status error">{tr('chart.errorPrefix', { msg: error })}</p>
    <p class="status"><a href={`/${lang}`}>{tr('chart.backToForm')}</a></p>
  {:else if chart}
    {#if birthData}
      <p class="birth">
        {formatBirth(birthData)}
        {#if birthData.timeUnknown}
          <span class="time-note"
            >{@render warnIcon()}{tr('chart.timeUnknownNote')}{#if dayStable}{' '}{tr('chart.dayStable', { list: dayStable })}{/if}</span
          >
        {/if}
      </p>
    {/if}


    <!-- UX-5: the chart in plain words, for someone who knows nothing yet. -->
    {#if essentials && !exportMode}
      <Essentials label={tr('chart.essentials')} labelMore={tr('chart.essentialsOf')} paragraphs={[essentials.type, essentials.authority]} open={essOpen} ontoggle={() => toggleFold('ess')} wide>
        <!-- Newcomer hint (author, 2026-12-10), inside "Lo esencial" since
             2026-12-17, under its text and as wide. When it stops showing:
             see START_HINT_KEY. -->
        {#if showStartHint}
          <div class="info-hint no-toggle">
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <p onclick={onStartHintClick} onkeydown={onStartHintKeydown}>{#each tr('chart.startHint').split('\n') as line, i}{#if i > 0}{' '}{/if}<span class="hint-line">{@html renderInline(line)}</span>{/each}</p>
            <div class="hint-foot">
              <button type="button" class="hint-never" onclick={retireStartHint}>{tr('chart.startHintNever')}</button>
            </div>
            <button type="button" class="hint-close" onclick={() => (showStartHint = false)} aria-label={tr('bug.close')}>✕</button>
          </div>
        {/if}
      </Essentials>
    {/if}

    <div class="graph" bind:this={graphEl}>
      <!-- Bodygraph label + concept "i". Absolute over the head on desktop;
           on mobile it rides the graph's empty top-left corner (see the
           media query) so it doesn't push the graph down. -->
      <!-- svelte-ignore a11y_mouse_events_have_key_events -->
      <div
        class="bg-title-zone"
        role="presentation"
        onclick={(e) => cardClick(e, 'bodygraph')}
        onmouseover={(e) => cardOver(e, 'bodygraph')}
        onmouseleave={clearReveal}
      >
        <span class="bg-title">
          {tr('chart.hBodygraph')}
          <span class="dot-h2">
            {#if cardReveal === 'bodygraph' || infoIsOpen('concept', 'bodygraph')}
              <span class="dot-host" data-info-cat="bodygraph" data-info-kind="concept" data-info-key="bodygraph">
                <InfoDot active={infoIsOpen('concept', 'bodygraph')} label={tr('chart.whatBodygraph')} />
              </span>
            {/if}
          </span>
        </span>
      </div>
      <!-- svelte-ignore a11y_mouse_events_have_key_events -->
      <div class="overlay left">
        <!-- UX-5 (author, 2026-12-17): folded on desktop, "Lo esencial" shrinks
             into this column so the graph and the centres start at the top. -->
        {#if essentials && !essOpen && !exportMode}
          <Essentials label={tr('chart.essentials')} paragraphs={[]} open={false} ontoggle={() => toggleFold('ess')} compact lift />
        {/if}
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="card type-card"
          role="presentation"
          onclick={(e) => cardClick(e, 'type')}
          onmouseover={(e) => cardOver(e, 'type')}
          onmouseleave={clearReveal}
        >
          <span class="label">
            {tr('category.type')}
            <span class="dot-h2">
              {#if cardReveal === 'type' || infoIsOpen('concept', 'type')}
                <span class="dot-host" data-info-cat="type" data-info-kind="concept" data-info-key="type">
                  <InfoDot active={infoIsOpen('concept', 'type')} label={tr('chart.whatType')} />
                </span>
              {/if}
            </span>
          </span>
          <div class="type-list">
            {#each TYPES as t, i}
              <span class="tchip" class:on={chart.type === t.key} data-inner-key={`type:${t.key}`}>
                {#if chart.type === t.key}<span class="tcheck" aria-hidden="true">✓</span>{/if}{t.label}
                {#if innerReveal === `type:${t.key}` || infoIsOpen('type', t.key)}
                  <span class="dot-slot" data-info-cat="type" data-info-kind="type" data-info-key={t.key}>
                    <InfoDot active={infoIsOpen('type', t.key)} label={tr('chart.infoOf', { name: t.label })} />
                  </span>
                {/if}
              </span>
              {#if i === 1}
                <span class="row-break" aria-hidden="true"></span>
              {/if}
            {/each}
          </div>
          {@render dayAlsoLine('type')}
        </div>
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="card"
          role="presentation"
          onclick={(e) => cardClick(e, 'strategy')}
          onmouseover={(e) => cardOver(e, 'strategy')}
          onmouseleave={clearReveal}
        >
          <span class="label">
            {tr('category.strategy')}
            <span class="dot-h2">
              {#if cardReveal === 'strategy' || infoIsOpen('concept', 'strategy')}
                <span class="dot-host" data-info-cat="strategy" data-info-kind="concept" data-info-key="strategy">
                  <InfoDot active={infoIsOpen('concept', 'strategy')} label={tr('chart.whatStrategy')} />
                </span>
              {/if}
            </span>
          </span>
          <span class="value" data-inner-key="strategy:value"
            >{STRATEGY_LABELS[chart.strategy] ?? chart.strategy}{#if innerReveal === 'strategy:value' || infoIsOpen('strategy', chart.strategy)}<span
              class="dot-side"
              data-info-cat="strategy" data-info-kind="strategy" data-info-key={chart.strategy}
            ><InfoDot active={infoIsOpen('strategy', chart.strategy)} label={tr('chart.moreStrategy')} /></span>{/if}</span>
        </div>
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="card"
          role="presentation"
          onclick={(e) => cardClick(e, 'authority')}
          onmouseover={(e) => cardOver(e, 'authority')}
          onmouseleave={clearReveal}
        >
          <span class="label">
            {tr('category.authority')}
            <span class="dot-h2">
              {#if cardReveal === 'authority' || infoIsOpen('concept', 'authority')}
                <span class="dot-host" data-info-cat="authority" data-info-kind="concept" data-info-key="authority">
                  <InfoDot active={infoIsOpen('concept', 'authority')} label={tr('chart.whatAuthority')} />
                </span>
              {/if}
            </span>
          </span>
          <span class="value" data-inner-key="authority:value"
            >{AUTHORITY_LABELS[chart.authority] ?? chart.authority}{#if innerReveal === 'authority:value' || infoIsOpen('authority', chart.authority)}<span
              class="dot-side"
              data-info-cat="authority" data-info-kind="authority" data-info-key={chart.authority}
            ><InfoDot active={infoIsOpen('authority', chart.authority)} label={tr('chart.moreAuthority')} /></span>{/if}</span>
          {@render dayAlsoLine('authority')}
        </div>
        <!-- Signals: one card, two values, each with its own "i" (the card's
             concept "i" explains what signals are). They sit right after
             Authority because they close that chain — type → strategy →
             authority → "how do I know I'm getting it right?". -->
        <!-- UX-5: signals, profile and cross fold under "Para profundizar". -->
        {#if deepOpen || exportMode}
        {#if signalNames}
          <!-- svelte-ignore a11y_mouse_events_have_key_events -->
          <div
            class="card"
            role="presentation"
            onclick={(e) => cardClick(e, 'signal')}
            onmouseover={(e) => cardOver(e, 'signal')}
            onmouseleave={clearReveal}
          >
            <span class="label">
              {tr('category.signals')}
              <span class="dot-h2">
                {#if cardReveal === 'signal' || infoIsOpen('concept', 'signal')}
                  <span class="dot-host" data-info-cat="signals" data-info-kind="concept" data-info-key="signal">
                    <InfoDot active={infoIsOpen('concept', 'signal')} label={tr('chart.whatSignals')} />
                  </span>
                {/if}
              </span>
            </span>
            <!-- Both values open the SAME drawer (the pair), keyed by type: a
                 signal on its own says little — the point is which of the two
                 is winning. -->
            <span class="value sig" data-inner-key="signal:aligned"
              ><span class="sig-i" data-tip={tr('chart.tipSignalAligned')}>{@render polarityIcon(true)}</span
              ><span class="sr-only">{SIGNAL_LABELS.aligned}: </span>{signalNames.aligned}{#if innerReveal === 'signal:aligned' || infoIsOpen('signal', chart.type)}<span
                class="dot-side"
                data-info-cat="signal" data-info-kind="signal" data-info-key={chart.type}
              ><InfoDot active={infoIsOpen('signal', chart.type)} label={tr('chart.moreSignals')} /></span>{/if}</span>
            <span class="value sig" data-inner-key="signal:misaligned"
              ><span class="sig-i" data-tip={tr('chart.tipSignalMisaligned')}>{@render polarityIcon(false)}</span
              ><span class="sr-only">{SIGNAL_LABELS.misaligned}: </span>{signalNames.misaligned}{#if innerReveal === 'signal:misaligned' || infoIsOpen('signal', chart.type)}<span
                class="dot-side"
                data-info-cat="signal" data-info-kind="signal" data-info-key={chart.type}
              ><InfoDot active={infoIsOpen('signal', chart.type)} label={tr('chart.moreSignals')} /></span>{/if}</span>
          </div>
        {/if}
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="card"
          role="presentation"
          onclick={(e) => cardClick(e, 'profile')}
          onmouseover={(e) => cardOver(e, 'profile')}
          onmouseleave={clearReveal}
        >
          <span class="label">
            {tr('category.profile')}
            <span class="dot-h2">
              {#if cardReveal === 'profile' || infoIsOpen('concept', 'profile')}
                <span class="dot-host" data-info-cat="profile" data-info-kind="concept" data-info-key="profile">
                  <InfoDot active={infoIsOpen('concept', 'profile')} label={tr('chart.whatProfile')} />
                </span>
              {/if}
            </span>
          </span>
          <span class="value" data-inner-key="profile:value"
            >{chart.profile}{#if innerReveal === 'profile:value' || infoIsOpen('profile', chart.profile)}<span
              class="dot-side"
              data-info-cat="profile" data-info-kind="profile" data-info-key={chart.profile}
            ><InfoDot active={infoIsOpen('profile', chart.profile)} label={tr('chart.moreProfile')} /></span>{/if}</span>
          {@render dayAlsoLine('profile')}
        </div>
        <!-- Incarnation cross. The four Sun/Earth gates ride the label's line
             (right-aligned) so the long angle name keeps the full width to
             itself; each gate opens its own drawer. -->
        {#if chart.cross}
          <!-- svelte-ignore a11y_mouse_events_have_key_events -->
          <div
            class="card cross-card"
            role="presentation"
            onclick={(e) => cardClick(e, 'cross')}
            onmouseover={(e) => cardOver(e, 'cross')}
            onmouseleave={clearReveal}
          >
            <span class="label">
              <!-- Full title on mobile (the card is full-width there and it
                   fits); the short one on desktop, where the 192px column has
                   to hold the four gates on the same line. -->
              <span class="x-long">{tr('category.cross')}</span>
              <span class="x-short">{tr('chart.hCross')}</span>
              <span class="dot-h2">
                {#if cardReveal === 'cross' || infoIsOpen('concept', 'cross')}
                  <span class="dot-host" data-info-cat="cross" data-info-kind="concept" data-info-key="cross">
                    <InfoDot active={infoIsOpen('concept', 'cross')} label={tr('chart.whatCross')} />
                  </span>
                {/if}
              </span>
              <span class="xgates">
                {#each chart.cross.gates as g, i}
                  <button class="xgate" onclick={(e) => actClick(e, g)}>{g}</button
                  >{#if i === 0 || i === 2}<span class="xsep" aria-hidden="true">/</span>{:else if i === 1}<span
                      class="xsep bar"
                      aria-hidden="true">|</span
                    >{/if}
                {/each}
              </span>
            </span>
            <span class="value" data-inner-key="cross:value"
              >{crossName ?? CROSS_LABELS[chart.cross.angle] ?? chart.cross.angle}{#if innerReveal === 'cross:value' || infoIsOpen('cross', chart.cross.angle)}<span
                class="dot-side"
                data-info-cat="cross" data-info-kind="cross" data-info-key={chart.cross.angle}
              ><InfoDot active={infoIsOpen('cross', chart.cross.angle)} label={tr('chart.moreCross')} /></span>{/if}</span>
            {@render dayAlsoLine('cross')}
          </div>
        {/if}
        {/if}
        <!-- UX-5: signals, profile and cross behind their own toggle, which
             names them (author, 2026-12-22). -->
        {#if !exportMode}
          <button type="button" class="show-more deep-more" aria-expanded={deepOpen} onclick={() => toggleFold('deep')}>
            {deepOpen ? tr('chart.showLess') + ' ▴' : tr('chart.showDeep') + ' ▾'}
          </button>
        {/if}
      </div>

      <!-- svelte-ignore a11y_mouse_events_have_key_events -->
      <div class="overlay right">
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="card"
          role="presentation"
          onclick={(e) => cardClick(e, 'center')}
          onmouseover={(e) => cardOver(e, 'center')}
          onmouseleave={clearReveal}
        >
          <span class="label">
            {tr('chart.hCenters')}
            <span class="count" data-tip={tr('chart.definedCenters')}>({chart.definedCenters.length})</span>
            <span class="dot-h2">
              {#if cardReveal === 'center' || infoIsOpen('concept', 'center')}
                <span class="dot-host" data-info-cat="centers" data-info-kind="concept" data-info-key="center">
                  <InfoDot active={infoIsOpen('concept', 'center')} label={tr('chart.whatCenters')} />
                </span>
              {/if}
            </span>
          </span>
          <div class="center-list">
            {#each CENTERS as c}
              <span class="cc-wrap" data-inner-key={`center:${c}`}>
                <button
                  class="cc"
                  class:on={chart.definedCenters.includes(c)}
                  class:focus={hoverCenters.has(c)}
                  class:dimmed={hover && !hoverCenters.has(c)}
                  onmouseenter={() => setHover({ kind: 'center', center: c, gates: [] })}
                  onmouseleave={() => setHover(null)}
                  onclick={(e) => onCenterChipClick(e, c)}
                >
                  {CENTER_LABELS[c]}
                </button>
                {#if innerReveal === `center:${c}` || infoIsOpen('center', c)}
                  <span class="dot-slot" data-info-cat="center" data-info-kind="center" data-info-key={c}>
                    <InfoDot active={infoIsOpen('center', c)} label={tr('chart.infoOf', { name: CENTER_LABELS[c] })} />
                  </span>
                {/if}
              </span>
            {/each}
          </div>
          <!-- Definition lives here rather than in a card of its own: it *is* a
               statement about how these centres group together, so it reads as
               the closing note of the list. No "DEFINICIÓN" label — the value
               says it — and clicking opens its drawer straight away (which is
               why every definition drawer now opens with the general framing
               the vanished concept "i" used to carry). -->
          <!-- Behaves like every other element: hover (desktop) / tap (touch)
               highlights the definition on the bodygraph and surfaces its "i";
               a second tap (or the "i") opens the drawer. The "i" floats as a
               superscript because the note is right-aligned and a reserved slot
               beside it would push it off the card. -->
          <span class="def-row" data-inner-key="definition:value">
            <!-- The "i" goes on the LEFT: the note is right-aligned, so that is
                 the side with room — on the right it either covered the text or
                 pushed past the card's padding. -->
            <span class="def-dot">
              {#if innerReveal === 'definition:value' || infoIsOpen('definition', chart.definition)}
                <span class="dot-host" data-info-cat="definition" data-info-kind="definition" data-info-key={chart.definition}>
                  <InfoDot active={infoIsOpen('definition', chart.definition)} label={tr('chart.moreDefinition')} />
                </span>
              {/if}
            </span>
            <button
              class="def-note"
              class:focus={hover?.kind === 'definition'}
              onmouseenter={() => setHover({ kind: 'definition', gates: [] })}
              onmouseleave={() => setHover(null)}
              onclick={onDefinitionClick}
            >
              {DEFINITION_LABELS[chart.definition] ?? chart.definition}
            </button>
          </span>
          {@render dayAlsoLine('definition', true)}
        </div>
      </div>

      <Bodygraph
        {chart}
        highlight={graphHighlight}
        onCenterHover={(c) => setHover(c ? { kind: 'center', center: c, gates: [] } : null)}
        onCenterClick={(e, c) => onSvgCenterClick(e, c)}
        onGateClick={(e, gate) => openInfoFor('gate', 'gate', String(gate))}
      />
    </div>

    <div class="cols">
      <section>
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="info-zone"
          role="presentation"
          onclick={(e) => cardClick(e, 'channels')}
          onmouseover={(e) => cardOver(e, 'channels')}
          onmouseleave={clearReveal}
        >
          <h2>
            {tr('chart.completeChannels')} ({chart.activeChannels.length})
            <span class="dot-h2">
              {#if cardReveal === 'channels' || infoIsOpen('concept', 'channel')}
                <span class="dot-host" data-info-cat="channels" data-info-kind="concept" data-info-key="channel">
                  <InfoDot active={infoIsOpen('concept', 'channel')} label={tr('chart.whatChannels')} />
                </span>
              {/if}
            </span>
          </h2>
          {#if chart.activeChannels.length === 0}
            <p class="none">{tr('chart.noneM')}</p>
          {:else}
            <div class="chips small">
              {#each chart.activeChannels as [g1, g2]}
                <span class="cc-wrap" data-inner-key={`channel:${g1}-${g2}`}>
                  <span
                    class="chip on"
                    role="presentation"
                    class:focus={relatedToHoverCenter(g1, g2)}
                    class:selected={sameHover(hover, { kind: 'channel', gates: [g1, g2] })}
                    class:dimmed={(hover?.kind === 'center' && !relatedToHoverCenter(g1, g2)) ||
                      dimsAgainstChipHover({ kind: 'channel', gates: [g1, g2] })}
                    onmouseenter={() => setHover({ kind: 'channel', gates: [g1, g2] })}
                    onmouseleave={() => setHover(null)}
                    onclick={(e) => onChipClick(e, { kind: 'channel', gates: [g1, g2] }, `channel:${g1}-${g2}`)}
                  >
                    {g1}-{g2}
                  </span>
                  {#if innerReveal === `channel:${g1}-${g2}` || infoIsOpen('channel', `${g1}-${g2}`)}
                    <span class="dot-slot" data-info-cat="channel" data-info-kind="channel" data-info-key={`${g1}-${g2}`}>
                      <InfoDot active={infoIsOpen('channel', `${g1}-${g2}`)} label={tr('chart.infoOf', { name: `${g1}-${g2}` })} />
                    </span>
                  {/if}
                </span>
              {/each}
            </div>
          {/if}
        </div>
      </section>

      <section>
        <!-- svelte-ignore a11y_mouse_events_have_key_events -->
        <div
          class="info-zone"
          role="presentation"
          onclick={(e) => cardClick(e, 'gates')}
          onmouseover={(e) => cardOver(e, 'gates')}
          onmouseleave={clearReveal}
        >
          <h2>
            {tr('chart.hHangingGates')}
            <span
              class="count"
              data-tip={tr('chart.hangingTip', { a: hangingGates.length - hangingInDefined, b: hangingInDefined })}
            >({hangingGates.length})</span>
            <span class="dot-h2">
              {#if cardReveal === 'gates' || infoIsOpen('concept', 'gate')}
                <span class="dot-host" data-info-cat="gates" data-info-kind="concept" data-info-key="gate">
                  <InfoDot active={infoIsOpen('concept', 'gate')} label={tr('chart.whatGates')} />
                </span>
              {/if}
            </span>
          </h2>
          {#if hangingGates.length === 0}
            <p class="none">{tr('chart.noneF')}</p>
          {:else}
            <div class="chips small">
              {#each hangingGates as g}
                <span class="cc-wrap" data-inner-key={`gate:${g}`}>
                  <span
                    class="chip on"
                    role="presentation"
                    class:focus={relatedToHoverCenter(g)}
                    class:selected={sameHover(hover, { kind: 'gate', gates: [g] })}
                    class:dimmed={(hover?.kind === 'center' && !relatedToHoverCenter(g)) ||
                      hover?.kind === 'definition' ||
                      dimsAgainstChipHover({ kind: 'gate', gates: [g] })}
                    onmouseenter={() => setHover({ kind: 'gate', gates: [g] })}
                    onmouseleave={() => setHover(null)}
                    onclick={(e) => onChipClick(e, { kind: 'gate', gates: [g] }, `gate:${g}`)}
                  >
                    {g}
                  </span>
                  {#if innerReveal === `gate:${g}` || infoIsOpen('gate', `${g}`)}
                    <span class="dot-slot" data-info-cat="gate" data-info-kind="gate" data-info-key={`${g}`}>
                      <InfoDot active={infoIsOpen('gate', `${g}`)} label={tr('chart.infoOf', { name: `${g}` })} />
                    </span>
                  {/if}
                </span>
              {/each}
            </div>
          {/if}
        </div>
      </section>
    </div>

    <section class="activations">
      <!-- svelte-ignore a11y_mouse_events_have_key_events -->
      <div
        class="info-zone"
        role="presentation"
        onclick={(e) => cardClick(e, 'activations')}
        onmouseover={(e) => cardOver(e, 'activations')}
        onmouseleave={clearReveal}
      >
        <h2>
          {tr('chart.hActivations')}
          <span class="dot-h2">
            {#if cardReveal === 'activations' || infoIsOpen('concept', 'activation')}
              <span class="dot-host" data-info-cat="activationCol" data-info-kind="concept" data-info-key="activation">
                <InfoDot active={infoIsOpen('concept', 'activation')} label={tr('chart.whatActivations')} />
              </span>
            {/if}
          </span>
        </h2>
        <div class="acts-scroll">
        <table>
          <thead>
            <tr>
              <th></th>
              <th data-inner-key="actcol:personality">
                <span class="side-head" data-tip={tr('chart.tipPersonality')}>{tr('chart.colPersonality')}<span class="side-dot personality" aria-hidden="true"></span><span class="dot-side head-i" data-info-cat="activationCol" data-info-kind="activationCol" data-info-key="personality">{#if innerReveal === 'actcol:personality' || infoIsOpen('activationCol', 'personality')}<InfoDot active={infoIsOpen('activationCol', 'personality')} label={tr('chart.whatPersonality')} />{/if}</span></span>
              </th>
              <th data-inner-key="actcol:design">
                <span class="side-head" data-tip={tr('chart.tipDesign')}>{tr('chart.colDesign')}<span class="side-dot design" aria-hidden="true"></span><span class="dot-side head-i" data-info-cat="activationCol" data-info-kind="activationCol" data-info-key="design">{#if innerReveal === 'actcol:design' || infoIsOpen('activationCol', 'design')}<InfoDot active={infoIsOpen('activationCol', 'design')} label={tr('chart.whatDesign')} />{/if}</span></span>
              </th>
              <th class="weight-col" data-inner-key="actcol:weight">
                <span class="side-head" data-tip={tr('chart.tipWeight')}>{tr('chart.colWeight')}<span class="dot-side head-i" data-info-cat="activationCol" data-info-kind="activationCol" data-info-key="weight">{#if innerReveal === 'actcol:weight' || infoIsOpen('activationCol', 'weight')}<InfoDot active={infoIsOpen('activationCol', 'weight')} label={tr('chart.whatWeight')} />{/if}</span></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {#each (showAllPlanets ? PLANETS : PLANETS.slice(0, 5)) as p}
              {@const w = getActivationWeight(p)}
              <tr>
                <td class="planet" data-inner-key={`planet:${p}`}>
                  <span class="psym">{PLANET_SYMBOLS[p]}</span>{PLANET_LABELS[p]}{#if innerReveal === `planet:${p}` || infoIsOpen('planet', p)}<span class="dot-side" data-info-cat="planet" data-info-kind="planet" data-info-key={p}><InfoDot active={infoIsOpen('planet', p)} label={tr('chart.infoOf', { name: PLANET_LABELS[p] })} /></span>{/if}
                </td>
                <td>
                  <span class="act" class:hl={actHl(chart.personality[p].gate)}
                    ><button class="act-btn" onclick={(e) => actClick(e, chart.personality[p].gate)}>{chart.personality[p].gate}</button><span class="act-sep">.</span><button class="act-btn" onclick={(e) => actLineClick(e, chart.personality[p].line)}>{chart.personality[p].line}</button></span>
                </td>
                <td>
                  <span class="act" class:hl={actHl(chart.design[p].gate)}
                    ><button class="act-btn" onclick={(e) => actClick(e, chart.design[p].gate)}>{chart.design[p].gate}</button><span class="act-sep">.</span><button class="act-btn" onclick={(e) => actLineClick(e, chart.design[p].line)}>{chart.design[p].line}</button></span>
                </td>
                <td class="weight-col">
                  {#if w}<span class="weight-val" data-tier={w.tier}>{w.label}</span>{/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        </div>
        <button class="show-more" onclick={(e) => { e.stopPropagation(); showAllPlanets = !showAllPlanets; }}>
          {showAllPlanets ? tr('chart.showLess') + ' ▴' : tr('chart.showMore') + ' ▾'}
        </button>
      </div>
    </section>

    <!-- «Chart data» stays outside <footer>: tools that reduce a page to its main
         content drop the footer. The wrapper keeps it on the footer's line. -->
    <div class="foot-wrap">
      <footer>
        <div class="foot-line">
          <ReportBug bind:this={reportBug} version={version} />
          <span aria-hidden="true">·</span>
          <a class="foot-link" href={`/${lang}/privacy`}>{tr('footer.privacy')}</a>
          <span aria-hidden="true">·</span>
          <About bind:this={about} version={version} onElement={(kind, key) => openInfoFor(kind, kind, key)} onMessage={() => reportBug?.openWith('sugerencia')} />
        </div>
      </footer>
      {#if textProfile}
        <ChartText kind="chart" data={textProfile} jsonUrl={shareUrl ? `${shareUrl}.json` : null} {lang} />
      {/if}
    </div>
  {/if}
</main>

<ElementInfo
  open={infoOpen}
  category={infoTop ? (CATEGORY_BY_KIND[infoTop.catKey] ?? '') : ''}
  info={infoTop?.info ?? null}
  prompts={infoTop?.prompts ?? null}
  elementKey={infoTop ? `${infoTop.kind}:${infoTop.key}` : ''}
  canBack={infoStack.length > 1}
  onback={backInfo}
  onnavigate={navigateInfo}
  onclose={closeInfo}
/>

<InitialReport
  open={reportOpen}
  {chart}
  {shareUrl}
  startAt={reportStartAt}
  onnavigate={(kind, key) => openInfoFor(CATEGORY_BY_KIND[kind] ?? '', kind, key)}
  ondownloadpdf={downloadReportPdf}
  onshare={shareReportLink}
  onclose={() => (reportOpen = false)}
/>

<svelte:window onclick={(e) => { hover = null; cardReveal = null; innerReveal = null; tipTap(e); }} />

<style>
  main {
    max-width: 720px;
    margin: 0 auto;
    padding: 1.5rem 1.25rem 4rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 0.4rem;
  }
  .pencil {
    /* Above the language tab's invisible touch area (z-index 30), which hangs
       over this button on a phone when a long name pushes it to the right:
       tapping the pencil opened the language menu (test battery 2026-12-18). */
    position: relative;
    z-index: 31;
    flex: none;
    width: 1.9rem;
    height: 1.9rem;
    padding: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 8px;
    color: var(--text-muted);
    cursor: pointer;
  }
  .pencil:hover {
    color: var(--accent);
    border-color: var(--accent);
  }
  .back {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    padding: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text);
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 50%;
    cursor: pointer;
  }
  /* Chart actions menu (top right). Same square-rounded control as the rest
     of the page's small buttons; turns gold while open. */
  .menu-wrap {
    --new-dot: #e84672;
    position: relative;
    margin-left: auto;
    flex: none;
  }
  .menu-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    padding: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    cursor: pointer;
  }
  .menu-btn:hover,
  .menu-btn.open {
    border-color: var(--accent);
    color: var(--accent);
  }
  .menu-btn.open {
    background: var(--accent-soft);
  }
  /* "New" dot: a notification dot with a soft ring that pulses, the usual
     "something new here" cue. In the bodygraph's Design rose, not the gold —
     gold is everywhere on this page, so a gold dot didn't stand out; the rose
     is already part of the app's palette. Stops pulsing for reduced motion. */
  .menu-dot {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--new-dot);
    box-shadow: 0 0 0 2px var(--bg);
  }
  .menu-dot::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--new-dot);
    animation: menu-ping 1.8s ease-out infinite;
  }
  @keyframes menu-ping {
    0% { transform: scale(1); opacity: 0.7; }
    80%, 100% { transform: scale(2.6); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .menu-dot::after {
      animation: none;
    }
  }
  .menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 50;
    min-width: 13rem;
    padding: 0.35rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: 0 10px 30px #00000080;
    display: flex;
    flex-direction: column;
  }
  .mi {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    width: 100%;
    padding: 0.6rem 0.65rem;
    background: none;
    border: none;
    border-radius: 7px;
    color: var(--text);
    font: inherit;
    font-size: 0.9rem;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }
  .mi svg {
    width: 17px;
    height: 17px;
    flex: none;
    color: var(--text-muted);
  }
  .mi:hover:not(:disabled),
  .mi:focus-visible {
    background: var(--accent-soft);
    outline: none;
  }
  .mi:hover:not(:disabled) svg,
  .mi:focus-visible svg {
    color: var(--accent);
  }
  .mi:disabled {
    color: var(--text-muted);
    cursor: default;
  }
  /* Wraps the report icon so the "new" dot can sit on its top-right corner. */
  .mi-ic {
    position: relative;
    display: inline-flex;
    flex: none;
  }
  .mi-lbl {
    flex: 1;
  }
  /* Same dot as on the button, perched on the report icon's corner, so the
     eye links the two. The ring in the menu's colour detaches it from the
     icon's stroke. */
  .mi-dot {
    position: absolute;
    top: -3px;
    right: -4px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--new-dot);
    box-shadow: 0 0 0 2px var(--surface-2);
  }
  /* The footer links: same size ratio as the About modal's fine print against
     its main text (0.76 vs 0.88rem), muted, lowercase like the footer, and
     indented to line up with the item labels above. */
  .mi-sm {
    font-size: 0.78rem;
    color: #82828a;
    padding: 0.32rem 0.65rem 0.32rem calc(0.65rem + 17px + 0.65rem);
    text-decoration: none;
  }
  .mi-sm:hover,
  .mi-sm:focus-visible {
    color: var(--text-muted);
  }
  /* The footer's bug glyph (ReportBug.svelte), same size and tilt. Overrides
     the menu's 17px item icon sizing. */
  .mi .mi-bug {
    width: 1.05em;
    height: 1.05em;
    margin-left: 0.35em;
    color: inherit;
    transform: rotate(45deg);
  }
  .mi-sep {
    height: 1px;
    margin: 0.3rem 0.35rem;
    background: var(--border);
  }
  /* Brief confirmation to the left of the menu button: plain text with a
     green tick, a message rather than a control (no box). It sits over the end
     of the title on purpose, on the page background with a soft left fade, so
     a long name doesn't push it around. Fades out slowly. */
  .menu-flash {
    position: absolute;
    top: 50%;
    right: calc(100% + 0.5rem);
    transform: translateY(-50%);
    pointer-events: none;
  }
  .flash-msg {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    white-space: nowrap;
    font-size: 0.82rem;
    padding: 0.3rem 0.1rem 0.3rem 1.4rem;
    background: linear-gradient(to right, transparent, var(--bg) 1.2rem);
    color: var(--text-muted);
  }
  .flash-msg svg {
    width: 15px;
    height: 15px;
    color: var(--success);
  }
  h1 {
    font-size: 1.5rem;
    font-weight: 500;
    margin: 0;
    /* Shrink + truncate a long name with … instead of pushing the menu. The
       pencil follows the name; the menu keeps the right edge (margin-left). */
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 {
    font-size: 1rem;
    font-weight: 500;
    color: var(--text-muted);
    margin: 2rem 0 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.8rem;
    /* Reserve the inline concept "i" height so revealing it doesn't shift the row. */
    line-height: 1.35;
  }
  .status {
    color: var(--text-muted);
    padding: 1rem;
    text-align: center;
  }
  .error {
    color: var(--danger);
  }

  .birth {
    color: var(--text-muted);
    font-size: 0.85rem;
    /* Left-aligned with the title text (back button 2.25rem + gap 1rem);
       slight negative top margin tucks it right under the title. */
    margin: -0.15rem 0 1.5rem 3.25rem;
  }

  /* Unknown birth time: a second, smaller line under the birth subtitle. Kept
     in the PNG export on purpose — the image is shared as "my chart", and the
     approximate hour must travel with it. */
  .time-note {
    display: block;
    margin-top: 0.3rem;
    font-size: 0.78rem;
    line-height: 1.4;
    color: var(--text-muted);
    border-left: 2px solid var(--accent);
    padding-left: 0.5rem;
    max-width: 34rem;
  }
  /* Small gold warning triangle that opens every unknown-time note. An SVG,
     not the ⚠ character, because iOS draws that as a yellow emoji. */
  .warn-icon {
    display: inline-block;
    width: 0.95em;
    height: 0.95em;
    margin-right: 0.35em;
    vertical-align: -0.12em;
    color: var(--accent);
  }
  /* The chart's own type among the five chips (UX-4): a check, so the row
     reads as an indicator rather than filters to pick from. */
  .tcheck {
    margin-right: 0.22em;
    font-weight: 600;
  }
  /* "Also possible that day: …" under a card value (unknown birth time). */
  .day-also {
    display: block;
    margin-top: 0.3rem;
    font-size: 0.72rem;
    line-height: 1.35;
    color: var(--text-muted);
  }
  .day-also.right {
    text-align: right;
  }
  main.capturing .time-note {
    margin-left: auto;
    margin-right: auto;
  }

  /* One-off discoverability notice for the "i" drawers. A card with a touch of
     the accent so it reads as a notice and not as body copy — but only a
     touch: it sits above the chart and must not compete with it.
     MOBILE ONLY (see the media query): on desktop the "i" appears under the
     pointer on its own. Hidden from the PNG/PDF export like the rest of the
     interactive chrome (see .capturing below). */
  /* The ✕ in the top-right corner, «No volver a mostrar» as a link in the
     bottom-right one (author, 2026-12-10). */
  .info-hint {
    position: relative;
    margin-bottom: 0.85rem;
    padding: 0.55rem 2rem 0.45rem 0.7rem;
    border-radius: 8px;
    background: var(--accent-soft);
    cursor: default;
  }
  .info-hint p {
    margin: 0;
    font-size: 0.75rem;
    line-height: 1.5;
    color: var(--text-muted);
  }
  /* One sentence per line on desktop; run on as a paragraph on phones. */
  @media (min-width: 681px) {
    .hint-line {
      display: block;
    }
  }
  .info-hint p :global(.ilink) {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }
  .info-hint p :global(.ilink:hover),
  .info-hint p :global(.ilink:focus-visible) {
    color: var(--text);
  }
  .hint-foot {
    display: flex;
    justify-content: flex-end;
    margin-right: -1.3rem;
  }
  .info-hint .hint-never {
    margin-top: 0.25rem;
    padding: 0;
    background: none;
    border: none;
    color: var(--accent);
    font: inherit;
    font-size: 0.72rem;
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }
  .info-hint .hint-never:hover {
    color: var(--text);
  }
  .info-hint .hint-close {
    position: absolute;
    top: 0.35rem;
    right: 0.45rem;
    background: none;
    border: none;
    padding: 0.2rem;
    color: var(--accent);
    font-size: 0.85rem;
    cursor: pointer;
    line-height: 1;
  }

  /* Discreet site attribution, shown only in the downloaded PNG (the PDF cover
     is captured with .pdf-shot and gets its own native header instead). */
  .export-brand {
    display: none;
  }
  main.capturing:not(.pdf-shot) .export-brand {
    display: block;
    text-align: center;
    font-size: 0.78rem;
    font-weight: 500;
    letter-spacing: 0.08em;
    color: var(--accent);
    margin-bottom: 0.6rem;
  }

  /* Export-only layout: the back button and action buttons are filtered
     out of the PNG clone, so while capturing the title and the birth
     line are centred to keep the image header balanced.

     The chrome must ALSO be hidden in the live DOM: html-to-image copies each
     node's computed width into the clone, so a header measured with the
     buttons inside stayed too wide after the filter dropped them, shifting
     the title left of centre (bug found 2026-07-06). */
  main.capturing .back,
  main.capturing .menu-wrap,
  main.capturing .pencil,
  main.capturing .show-more,
  main.capturing .info-hint {
    display: none;
  }
  main.capturing header {
    justify-content: center;
  }
  /* In the PNG the buttons are filtered out, so let the title size to its text
     and centre (don't stretch/truncate it). */
  main.capturing h1 {
    flex: none;
    overflow: visible;
    white-space: normal;
  }
  main.capturing .birth {
    margin-left: 0;
    text-align: center;
  }

  .type-list {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.3rem;
    margin-top: 0.2rem;
  }
  .tchip {
    position: relative;
    border: 1px solid #232328;
    border-radius: 999px;
    background: var(--surface-2);
    color: #7e7e88;
    font-size: 0.7rem;
    padding: 0.12rem 0.55rem;
    white-space: nowrap;
  }
  /* The info "i" sits as a superscript over the chip's top-right corner. */
  .dot-slot {
    position: absolute;
    top: -9px;
    right: -9px;
    z-index: 1;
  }
  .type-card {
    position: relative;
  }
  /* Centre chips are <button>, so their "i" can't nest inside; it sits as a
     positioned sibling over the chip's corner, anchored by this wrapper. */
  .cc-wrap {
    position: relative;
    display: inline-flex;
  }
  /* The value "i" (specific strategy / authority / profile / definition) sits
     inline right after the value text — and after the last line when the value
     wraps — vertically centred with it (not raised like a superscript). The
     negative right margin cancels its own advance so it reserves no space and
     never pushes the value onto an extra line. */
  .dot-side {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
    /* Zero height so revealing the 17px "i" never grows the line box: the dot
       overflows (centred on the text line) instead of pushing the line taller,
       which otherwise nudged the value text and the activation header/rows. */
    height: 0;
    margin-left: 0.3rem;
    margin-right: -1.4rem;
  }
  /* The concept "i" on a section title ("Canales completos", "Puertas
     colgantes") sits inline after the count. The slot is *always* present at a
     fixed size — only the "i" inside it toggles — so revealing it never grows
     the line box nor shifts the chips below. */
  .dot-h2 {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 17px;
    height: 17px;
    vertical-align: middle;
    /* Halved (was 0.18rem): the label's own letter-spacing already leaves a gap
       after the last letter, so the "i" read as detached from the word. */
    margin-left: 0.09rem;
  }
  .dot-host {
    display: inline-flex;
  }
  /* Touch area of each "i" (UX-3; top right bottom left, how far past the
     17px circle it answers the finger). Each host gives it what its
     neighbours allow: heading dots sit on the line above the value dot, so
     they take the space above and leave the line below; value dots do the
     opposite; the superscript on a chip already overlaps its neighbours, so
     it only grows inwards over its own chip. */
  .dot-h2,
  .dot-host {
    --dot-hit: -14px -8px 0 -8px;
  }
  .dot-side {
    --dot-hit: 0 -8px -14px -19px;
  }
  .planet .dot-side {
    --dot-hit: -8px -8px -7px -19px;
  }
  .dot-slot {
    --dot-hit: 0 0 -13px -13px;
  }
  .tchip.on {
    background: var(--accent);
    border-color: var(--accent);
    color: #1a1408;
    font-weight: 600;
    /* Sized so the longest label, "✓ Generador Manifestante", still fits on
       ONE line inside the 192px desktop column (it used to wrap, and on mobile
       it pushed the chips onto a third row). The left padding is a touch
       tighter because the check already opens the chip. */
    font-size: 0.75rem;
    padding: 0.24rem 0.5rem 0.24rem 0.42rem;
    opacity: 1;
    white-space: nowrap;
  }
  /* Forces the G+MG / P+M+R two-row split on mobile; inert on desktop. */
  .row-break {
    display: none;
  }

  /* Instant tooltip (no native title delay). */
  [data-tip] {
    position: relative;
  }
  [data-tip]:hover::after {
    content: attr(data-tip);
    position: absolute;
    bottom: calc(100% + 7px);
    left: 50%;
    transform: translateX(-50%);
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 400;
    padding: 0.3rem 0.55rem;
    border-radius: 7px;
    /* pre: keeps single lines intact and honours \n in multi-line tips */
    white-space: pre;
    text-transform: none;
    letter-spacing: normal;
    text-align: left;
    pointer-events: none;
    z-index: 40;
  }

  /* ── UX-5: the toggle for signals, profile and cross ───────────── */
  /* -0.45rem cancels the button's own top padding, so its text sits the
     same distance below the card above as the cards keep between them. */
  .show-more.deep-more {
    align-self: flex-end;
    margin-top: -0.45rem;
    /* One line in the narrow desktop column, arrow included. */
    padding-left: 0;
    white-space: nowrap;
  }
  @media (max-width: 679px) {
    .deep-more {
      grid-column: 1 / -1;
      justify-self: end;
    }
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.45rem 0.6rem;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    position: relative;
  }
  .label {
    font-size: 0.7rem;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .value {
    font-size: 0.85rem;
    color: var(--text);
    /* Tall enough to hold the inline "i" so revealing it never bumps the
       line height. */
    line-height: 1.4;
  }

  /* Signals card: two values in one card, each with its own "i". The polarity
     is a +/− glyph rather than the spelled-out word, which keeps the card to
     three lines (label + two values) instead of five. The word survives for
     assistive tech and as the hover title. */
  .value.sig {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  /* Both polarities stay grey: neither is a verdict, and colouring one gold
     would read as "the good one" against what the drawer text says. */
  .sig-i {
    display: inline-flex;
    flex: none;
    color: var(--text-muted);
    cursor: help;
  }
  /* Definition as a note on the Centres card: small and muted so it reads as a
     caption on the list rather than a field of its own. Desktop keeps it at the
     bottom; mobile moves it into the card's empty top-right corner (see the
     media query), where it costs no height at all. */
  .def-row {
    display: inline-flex;
    align-items: center;
    /* Right-aligned, so it reads as a note on the list, not one more centre. */
    align-self: flex-end;
    margin-top: 0.85rem;
  }
  /* Fixed slot, so revealing the "i" never shifts the note sideways. */
  .def-dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 17px;
    height: 17px;
    margin-right: 0.2rem;
  }
  /* A chip like the centres' (2026-12-09), but neutral: grey-white border and
     a faint white fill, since the definition belongs to no one centre. Hover
     or focus fills it in white, as the highlighted islands glow white. */
  .def-note {
    font: inherit;
    font-size: 0.75rem;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    border: 1px solid #7a7a84;
    background: #ffffff0c;
    /* Greyish, not white: it sat brighter than the centre chips (2026-12-10). */
    color: #b4b4bc;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 120ms, color 120ms, border-color 120ms;
  }
  .def-note:hover,
  .def-note:focus-visible,
  .def-note.focus {
    background: var(--text);
    border-color: var(--text);
    color: #0b0b0d;
    outline: none;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  /* Incarnation cross: label left, the four Sun/Earth gates pushed right on the
     SAME line (the card label is just "Cruz" so they fit even in the 192px
     desktop column), and the angle name on its own line below. */
  .x-long {
    display: none;
  }
  .cross-card .label {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 0 0.35rem;
  }
  .xgates {
    margin-left: auto;
    display: inline-flex;
    align-items: baseline;
    font-size: 0.7rem;
    letter-spacing: 0;
    text-transform: none;
    color: var(--text-muted);
  }
  .xgate {
    background: none;
    border: 0;
    padding: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .xgate:hover,
  .xgate:focus-visible {
    color: var(--accent);
  }
  .xsep {
    opacity: 0.55;
  }
  .xsep.bar {
    margin: 0 0.25rem;
  }

  /* ~8% narrower than the 720px container so the full graph fits one
     screen height more easily. The top corners of the graph are empty,
     so the info cards / centres list overlay there (3.E). */
  .graph {
    position: relative;
    max-width: 660px;
    margin: 0 auto;
  }
  /* Desktop: the label floats absolutely, centred over the head (shifted
     +46px to match the bodygraph's translate). pointer-events:none on the
     zone lets clicks fall through to the graph except on the label itself. */
  .bg-title-zone {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
    transform: translateX(46px);
    z-index: 2;
    pointer-events: none;
  }
  .bg-title {
    pointer-events: auto;
    position: relative;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    /* Reserve the inline concept "i" height so revealing it doesn't shift. */
    line-height: 1.35;
  }
  /* Float the concept "i" out of flow (just right of the word) so it doesn't
     add width and pull "Bodygraph" off the SVG's horizontal centre. */
  .bg-title .dot-h2 {
    position: absolute;
    left: 100%;
    top: 50%;
    transform: translateY(-50%);
    margin-left: 0.25rem;
  }
  /* A little less side padding on the type card in the 192px column, so the
     marked "✓ Generador Manifestante" chip stays inside it (UX-4). */
  .overlay.left .type-card {
    padding-left: 0.45rem;
    padding-right: 0.45rem;
  }
  .overlay.left {
    position: absolute;
    top: 0;
    left: 0;
    width: 192px;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    z-index: 1;
  }
  /* Push the graph slightly right so the wider info cards breathe. */
  @media (min-width: 680px) {
    .graph > :global(.bodygraph-wrap) {
      /* margin-top positions the whole graph below the birth line (it collapses
         through .graph, so it shifts graph + label + side cards together).
         padding-top instead drops only the SVG inside the wrap, opening ~3px of
         air between the "Bodygraph" label (fixed at graph top, level with the
         side cards) and the Head apex — without moving the label or the cards. */
      margin-top: 1.7rem;
      padding-top: 7.5px;
      transform: translateX(46px);
    }
  }
  .overlay.right {
    position: absolute;
    top: 0;
    right: 0;
    width: 158px;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    align-items: stretch;
    z-index: 1;
  }
  .count {
    cursor: help;
  }
  .center-list {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.3rem;
    margin-top: 0.2rem;
  }

  .foot-wrap {
    margin-top: 4rem;
    /* Anchors the «Chart data» toggle (ChartText) on the footer line. */
    position: relative;
    text-align: center;
    font-size: 0.8rem;
    /* Dim via colour, not opacity: opacity<1 makes the footer a stacking
       context and would render the About modal (a descendant) semi-transparent
       and trapped below the page. This colour matches the old muted-at-0.6 look. */
    color: #64646a;
  }
  /* Footer "privacidad" link: overrides the global accent-coloured anchor so it
     matches the muted "acerca de" / "notificar un fallo" siblings. */
  .foot-link {
    position: relative;
    color: inherit;
    text-decoration: none;
  }
  /* Invisible touch area (UX-3). */
  .foot-link::after {
    content: '';
    position: absolute;
    inset: -4px -5px -25px;
  }
  .foot-link:hover {
    color: var(--text-muted);
  }
  /* On a phone «Chart data» (ChartText) sits just below the footer links, so
     their touch areas stop short instead of taking the space below (UX-3
     assumed nothing was there). */
  @media (max-width: 520px) {
    footer :global(.link::after), .foot-link::after { bottom: -6px; }
  }
  .cc {
    font-family: inherit;
    font-size: 0.75rem;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    /* A notch lighter than --border: at 45 % opacity the open centres' rim
       nearly vanished (2026-12-10). */
    border: 1px solid #4a4a54;
    background: var(--surface);
    color: var(--text-muted);
    opacity: 0.45;
    cursor: pointer;
    transition: opacity 120ms, border-color 120ms;
  }
  .cc.on {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--accent-soft);
    opacity: 1;
  }
  /* Focused centre chips mirror the graph: white for undefined centres,
     amber only for defined ones. */
  .cc.focus {
    opacity: 1;
    border-color: var(--text);
    color: var(--text);
  }
  .cc.on.focus {
    border-color: var(--accent);
    background: var(--accent);
    color: #1a1408;
    /* No font-weight change here: bolding widens the chip and reflows the
       whole row. The solid amber fill is emphasis enough. */
  }
  .cc.dimmed {
    opacity: 0.18;
  }

  /* Channel / hanging-gate chips related to the hovered centre. */
  .cols .chip.focus {
    box-shadow: 0 0 0 1.5px var(--accent);
  }
  .cols .chip.dimmed {
    opacity: 0.18;
  }
  /* The chip whose own highlight is active (hovered or pinned) — mirrors
     the centre-chip focus colours: amber fill when active, white outline
     when soft. */
  .cols .chip.selected {
    opacity: 1;
    border-color: var(--text);
    color: var(--text);
  }
  .cols .chip.on.selected {
    border-color: var(--accent);
    background: var(--accent);
    color: #1a1408;
    /* Same reason as .cc.on.focus: no bold, so the chip doesn't reflow. */
  }
  @media (max-width: 679px) {
    .graph {
      display: flex;
      flex-direction: column;
    }
    .overlay.left {
      position: static;
      width: auto;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
      order: 1;
    }
    .overlay.left .type-card {
      grid-column: 1 / -1;
    }
    .x-long {
      display: inline;
    }
    .x-short {
      display: none;
    }
    /* The cross closes the grid across both columns: its name is far longer
       than any other value, so in a half-width cell it would be 4-5 lines and
       stretch its whole row. Full width keeps it to label + one line. */
    .overlay.left .cross-card {
      grid-column: 1 / -1;
    }
    .graph > :global(.bodygraph-wrap) {
      order: 2;
    }
    /* Mobile: the label rides the graph's empty top-left corner instead of
       sitting over the head, so it adds no height and the graph doesn't drop.
       height:0 + overflow lets the text overlap the bodygraph below it. */
    .bg-title-zone {
      position: static;
      order: 2;
      justify-content: flex-start;
      /* Without this the zero-height flex box stretches .bg-title to 0 too, and
         the absolutely-positioned "i" (top:50% of nothing) rode above the text
         like a superscript. flex-start keeps the label's natural height, so the
         "i" sits inline as it does everywhere else. */
      align-items: flex-start;
      align-self: flex-start;
      height: 0;
      overflow: visible;
      transform: none;
      margin: 0.1rem 0 0 0.15rem;
    }
    /* Centres card goes below the graph on mobile. */
    .overlay.right {
      position: static;
      width: auto;
      margin-top: 0.5rem;
      order: 3;
    }
    /* The centres wrap into rows here, leaving the card's top-right corner
       empty — the note rides it instead of adding a line at the bottom. */
    .overlay.right .card {
      position: relative;
    }
    .def-row {
      position: absolute;
      top: 0.3rem;
      right: 0.5rem;
      margin-top: 0;
    }
    /* A notch smaller here, so the gap down to the first row of centres
       matches the gap between the rows. */
    .def-note {
      font-size: 0.7rem;
      padding: 0.08rem 0.5rem;
    }
    .center-list {
      flex-direction: row;
      flex-wrap: wrap;
      justify-content: flex-start;
    }
    /* The TIPO label shares its line with the first chips instead of eating a
       row of its own — the tallest block above the bodygraph, so this is where
       the vertical saving is. The gap leaves room for the label's "i". */
    .type-card {
      flex-direction: row;
      flex-wrap: nowrap;
      align-items: flex-start;
      column-gap: 0.55rem;
    }
    .type-card > .label {
      flex: none;
      padding-top: 0.15rem;
    }
    .type-card .type-list {
      flex: 1;
      margin-top: 0;
    }
    /* Types in two left-aligned rows: G + MG, then P / M / R. The selected
       chip is taller (bigger font + padding); align-items:center keeps every
       chip on a row vertically centred so the marked one doesn't sit off. */
    .type-list {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 0.35rem;
      row-gap: 0.3rem;
    }
    .type-list .row-break {
      display: block;
      flex-basis: 100%;
      height: 0;
    }
    .birth {
      /* Same title-text alignment as desktop, tight gap under the title. */
      margin: -0.1rem 0 1.25rem 3.25rem;
    }
  }

  /* Capture-only: while building the PDF cover (.pdf-shot, set by
     downloadReportPdf), force the desktop arrangement even on a phone — a PDF
     is a document and should carry the wide desktop layout, not the stacked
     mobile one. These rules undo the @media (max-width: 679px) block above and
     win on specificity; keep them in sync with it. Used together with
     .capturing, which centres the title and birth line. */
  main.pdf-shot {
    width: 720px;
    max-width: 720px;
  }
  main.pdf-shot .graph {
    display: block;
  }
  main.pdf-shot .overlay.left {
    position: absolute;
    top: 0;
    left: 0;
    width: 192px;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-bottom: 0;
  }
  main.pdf-shot .overlay.left .type-card,
  main.pdf-shot .overlay.left .cross-card {
    grid-column: auto;
  }
  main.pdf-shot .overlay.right {
    position: absolute;
    top: 0;
    right: 0;
    width: 158px;
    margin-top: 0;
  }
  main.pdf-shot .graph > :global(.bodygraph-wrap) {
    order: 0;
    margin-top: 1.7rem;
    padding-top: 7.5px;
    transform: translateX(46px);
  }
  main.pdf-shot .bg-title-zone {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    order: 0;
    height: auto;
    margin: 0;
    justify-content: center;
    transform: translateX(46px);
  }
  main.pdf-shot .x-long {
    display: none;
  }
  main.pdf-shot .x-short {
    display: inline;
  }
  main.pdf-shot .def-row {
    position: static;
    margin-top: 0.35rem;
  }
  main.pdf-shot .type-card {
    flex-direction: column;
    column-gap: 0;
  }
  main.pdf-shot .type-card > .label {
    padding-top: 0;
  }
  main.pdf-shot .type-list,
  main.pdf-shot .center-list {
    flex-direction: column;
    flex-wrap: nowrap;
  }
  main.pdf-shot .type-list .row-break {
    display: none;
  }

  .none {
    color: var(--text-muted);
    font-size: 0.85rem;
    opacity: 0.7;
    margin: 0;
  }

  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 1.5rem;
    align-items: start;
  }
  @media (max-width: 540px) {
    .cols {
      grid-template-columns: 1fr;
    }
  }

  .act {
    display: inline-block;
    padding: 0.1rem 0.45rem;
    margin: -0.1rem -0.45rem;
    border: 1px solid transparent;
    border-radius: 999px;
  }
  .act.hl {
    color: var(--accent);
    font-weight: 600;
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  /* Activation values are split into two buttons: the gate (→ its drawer) and
     the line (→ that line's drawer), joined by a "." separator. Reset the
     native button chrome so they read exactly like the old <span>. */
  .act-btn {
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
    padding: 0;
    border: 0;
  }
  .act-sep {
    pointer-events: none;
  }
  /* Gate and line light up separately: each opens its own drawer. */
  @media not (pointer: coarse) {
    .act-btn:hover {
      color: var(--accent);
    }
    .tchip {
      cursor: pointer;
      transition: color 120ms, border-color 120ms;
    }
    .tchip:not(.on):hover {
      color: var(--accent);
      border-color: var(--accent);
    }
    .tchip.on:hover {
      filter: brightness(1.12);
    }
  }
  /* Pin the Peso column wide enough for its longest label ("medio") so that
     expanding "Mostrar más" — which first introduces "medio" rows — can't
     widen it and jitter the whole table. */
  thead th.weight-col,
  tbody td.weight-col {
    min-width: 4.5rem;
  }
  /* "Peso" column: deliberately discreet (smaller, muted), with a faint tier
     gradient so the eye lands on the heavy activations (Sun/Earth) first. */
  .weight-val {
    font-size: 0.78rem;
    color: #5a5a62;
  }
  .weight-val[data-tier='high'] {
    color: #9a9aa2;
  }
  .weight-val[data-tier='mid'] {
    color: #76767e;
  }

  .psym {
    display: inline-block;
    width: 1.3em;
    opacity: 0.8;
  }

  .side-head {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    cursor: help;
  }
  /* Activations-header info "i" (text audit, jul 2026): on desktop it is a
     permanent inline slot right of the text+dot — like .dot-h2 — so revealing
     the "i" never shifts the columns. On mobile it goes back to an absolute
     overlay so it can't widen the scrollable table (see the media block). */
  .side-head .head-i {
    position: static;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 17px;
    height: 17px;
    margin: 0;
    transform: none;
    z-index: 1;
  }
  /* On desktop the empty "i" slot sits right of the word, so the centred
     header looked pushed left of its values: nudge it by half the slot
     (2026-12-10). */
  @media (min-width: 680px) {
    .acts-scroll th:nth-child(2) .side-head,
    .acts-scroll th:nth-child(3) .side-head {
      transform: translateX(calc((17px + 0.4em) / 2));
    }
  }
  @media (max-width: 679px) {
    .side-head .head-i {
      position: absolute;
      top: 50%;
      right: -5px;
      transform: translateY(-50%);
      width: auto;
      height: auto;
    }
    /* The Weight column has room for the "i" beside its label even at 375px,
       so it stays INLINE here rather than riding the label as a superscript
       like Personality/Design do. Tight margin so it doesn't push the column
       any wider than it already is. */
    .weight-col .side-head .head-i {
      position: static;
      top: auto;
      right: auto;
      transform: none;
      width: 17px;
      height: 17px;
      margin-left: 0.05rem;
    }
  }
  /* The activations tooltips pop *below* their header: the table scroller
     (overflow-x: auto) clips anything above it, which hid them entirely. */
  .acts-scroll .side-head:hover::after {
    bottom: auto;
    top: calc(100% + 7px);
  }
  /* Right-edge columns: right-align the tooltip so it stays inside the
     scroller instead of being clipped at its right edge. */
  .acts-scroll th:nth-child(3) .side-head:hover::after,
  .acts-scroll .weight-col .side-head:hover::after {
    left: auto;
    right: 0;
    transform: none;
  }
  /* Same colours the two sides use on gates/channels in the graph. */
  .side-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
  }
  .side-dot.personality {
    background: #ffffff;
  }
  .side-dot.design {
    background: #e84672;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .chip {
    padding: 0.3rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--text-muted);
    font-size: 0.85rem;
    background: var(--surface);
    opacity: 0.45;
  }
  .chip.on {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--accent-soft);
    opacity: 1;
  }
  .chips.small .chip {
    padding: 0.2rem 0.55rem;
    font-size: 0.8rem;
  }

  /* The activations table (with the weight column) is intrinsically wider than a
     phone screen; give it its own horizontal scroll so it never pushes the page
     width. On desktop the table fits, so no scrollbar shows. */
  .acts-scroll {
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9rem;
  }
  /* Pin the planet-name column wide enough for the longest label ("Nodo
     Norte") so expanding "Mostrar más" can't widen it and shift the value
     columns. min-width (not width) is what the shrink-to-fit <main> honours
     as a hard floor — a plain width gets minimised away; table-layout:fixed
     would collapse the table to zero against that same shrink-to-fit main. */
  thead th:first-child,
  tbody td:first-child {
    min-width: 8.5rem;
    white-space: nowrap;
  }
  thead th {
    text-align: left;
    color: var(--text-muted);
    font-weight: 500;
    padding: 0.4rem 0.6rem;
    border-bottom: 1px solid var(--border);
  }
  tbody td {
    padding: 0.4rem 0.6rem;
    border-bottom: 1px solid var(--border);
  }
  .planet {
    color: var(--text-muted);
  }
  /* Personality and Design centred under their heads (2026-12-10); the planet
     names and the wordier Weight column stay left-aligned. */
  thead th:nth-child(2),
  thead th:nth-child(3),
  tbody td:nth-child(2),
  tbody td:nth-child(3) {
    text-align: center;
  }
  /* Desktop: the Weight column soaks up the spare width, so Personality and
     Design sit close to the planet names instead of spreading across. */
  @media (min-width: 680px) {
    thead th.weight-col,
    tbody td.weight-col {
      width: 100%;
    }
    thead th:nth-child(2),
    thead th:nth-child(3),
    tbody td:nth-child(2),
    tbody td:nth-child(3) {
      padding-left: 1.1rem;
      padding-right: 1.1rem;
    }
  }
  /* Phone: the table fits 375px without its own scroll. The Personality
     header starts ~5 letters to the left, over the planet column's empty
     header cell (a negative margin also takes that width out of the column),
     and the cells pad a little less. */
  @media (max-width: 679px) {
    thead th:first-child,
    tbody td:first-child {
      min-width: 6.9rem;
    }
    thead th,
    tbody td {
      padding-left: 0.42rem;
      padding-right: 0.42rem;
    }
  }
  .show-more {
    display: block;
    padding: 0.45rem 0.6rem;
    background: none;
    border: none;
    color: var(--text-muted);
    font-size: 0.8rem;
    cursor: pointer;
  }
  .show-more:hover {
    color: var(--accent);
  }
  /* Mouse (2026-12-09): no "i" at all. A click on the element opens its
     drawer (cardClick finds the hidden "i" host), and whatever is clickable
     turns gold under the pointer instead: card titles, section titles, the
     planet names and the column heads. Touch keeps the "i" and the
     two-tap reveal. */
  @media not (pointer: coarse) {
    main :global(.info-dot) {
      display: none;
    }
    .def-dot {
      width: 0;
      margin: 0;
    }
    .card .label,
    .info-zone h2,
    .bg-title,
    td.planet,
    thead th[data-inner-key],
    .value[data-inner-key] {
      cursor: pointer;
      transition: color 120ms;
    }
    .card .label:hover,
    .info-zone h2:hover,
    .bg-title:hover,
    td.planet:hover,
    thead th[data-inner-key]:hover,
    .value[data-inner-key]:hover {
      color: var(--accent);
    }
  }
</style>
