<script>
  import PencilIcon from '$lib/components/PencilIcon.svelte';
  // Composite chart page (Fase 8, 2026-12-09). Two people's charts overlaid:
  // each side keeps its individual type, authority, profile and centres; the
  // "Together" strip, the bodygraph, the channels and the hanging gates are the
  // pair's. Spec and mockups: docs/fase-8-carta-compuesta.md.
  //
  // Interaction is deliberately simpler than the individual chart's two-step
  // "i" reveal: a tap or click on any element opens its drawer, and on desktop
  // hovering a chip lights it up on the bodygraph.
  import { onMount, tick, untrack } from 'svelte';
  import { fade } from 'svelte/transition';
  import { goto, replaceState } from '$app/navigation';
  import { page } from '$app/stores';
  import { toBlob } from 'html-to-image';
  import { t } from '$lib/i18n/index.svelte.js';
  import { computeChart } from '$lib/hd/chart.js';
  import { computeComposite, compositeTitle } from '$lib/hd/composite.js';
  import CompositeNames from '$lib/components/CompositeNames.svelte';
  import { decodeComposite, hasCompositeParams } from '$lib/hd/composite-link.js';
  import { buildCompositeJson } from '$lib/hd/composite-json.js';
  import ChartText from '$lib/components/ChartText.svelte';
  import { buildShortCompositeUrl, decodeShort, parseShortPath } from '$lib/hd/short-link.js';
  import { CENTERS, PLANETS, CENTER_BY_GATE, CHANNELS } from '$lib/hd/constants.js';
  import {
    getElementInfo,
    getProfileInfo,
    getConceptInfo,
    getGateInfo,
    getChannelInfo,
    getPlanetInfo,
    getCrossInfoByKey,
    getDisplayLabels
  } from '$lib/hd/content/index.js';
  import { getCompositeInfo, buildCompositePrompts, COMPOSITE_KINDS, getCompositeEssentials } from '$lib/hd/content/composite-info.js';
  import Essentials from '$lib/components/Essentials.svelte';
  import { buildPrompts } from '$lib/hd/prompts.js';
  import { getComposite, updateCompositeNames, saveComposite, findComposite } from '$lib/db/charts.js';
  import CompositeBodygraph from '$lib/components/CompositeBodygraph.svelte';
  import ElementInfo from '$lib/components/ElementInfo.svelte';
  import About from '$lib/components/About.svelte';
  import ReportBug from '$lib/components/ReportBug.svelte';
  import { focusTrap } from '$lib/components/focus-trap.js';
  import { scrollLock } from '$lib/components/scroll-lock.js';
  import { install, promptInstall } from '$lib/pwa/install.svelte.js';
  import { dialog } from '$lib/components/dialog.svelte.js';
  import { track } from '$lib/analytics.js';

  const version = __APP_VERSION__;
  const lang = $derived($page.params.lang);
  const tr = (key, params) => t(key, params, lang);
  const LBL = $derived(getDisplayLabels(lang));

  const PLANET_SYMBOLS = {
    sun: '☉', earth: '⊕', moon: '☽', northNode: '☊', southNode: '☋', mercury: '☿', venus: '♀',
    mars: '♂', jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '♇'
  };
  const CONN_ORDER = /** @type {const} */ (['electromagnetic', 'companionship', 'dominance', 'compromise']);
  const BLUE = 'var(--comp-a)';
  const GREEN = 'var(--comp-b)';
  // 135deg so the stripes lean like the bodygraph's (rotate(45) in SVG space),
  // 10px a colour: at 5px they blurred into one muddy tone.
  const stripes = (a, b) => `repeating-linear-gradient(135deg, ${a} 0 10px, ${b} 10px 20px)`;
  const STRIPES = stripes('var(--comp-a)', 'var(--comp-b)');

  /** @type {{ id?: number, name: string, a: any, b: any } | null} */
  let record = $state(null);
  /** @type {any} */
  let chartA = $state(null);
  /** @type {any} */
  let chartB = $state(null);
  /** @type {import('$lib/hd/composite.js').Composite | null} */
  let comp = $state(null);

  // UX-5 (2026-12-17): "Lo esencial" folds, sharing the individual chart's
  // remembered choice; a shared link always lands with it open.
  const ESS_KEY = 'hd_essentials_open';
  let essOpen = $state(true);
  const essentials = $derived(
    comp && chartA && chartB ? getCompositeEssentials(comp.theme, lang, { A: chartA, B: chartB, na, nb, k: comp }) : null
  );
  function toggleEss() {
    essOpen = !essOpen;
    try {
      localStorage.setItem(ESS_KEY, essOpen ? '1' : '0');
    } catch {
      // Storage disabled: the choice holds for this page only.
    }
  }
  let loading = $state(true);
  /** @type {string | null} */
  let error = $state(null);
  /** @type {'together' | 'a' | 'b'} */
  let view = $state('together');
  let fromLink = $state(false);
  let savedId = $state(/** @type {number | null} */ (null));
  /** @type {string | null} */
  let actionError = $state(null);

  const na = $derived(record?.a.first ?? 'A');
  const nb = $derived(record?.b.first ?? 'B');
  const ctx = $derived(comp ? { k: comp, A: chartA, B: chartB, na, nb } : null);
  // The composite's own link, appended to "with this chart" prompts so the AI
  // can read the full computed data (piece 8).
  // The composite as plain text at the page foot (to copy, and for AI readers).
  const textData = $derived(record && chartA && chartB && comp ? buildCompositeJson($state.snapshot(record), chartA, chartB, comp, lang) : null);
  const shareUrl = $derived(record && typeof location !== 'undefined' ? buildShortCompositeUrl($state.snapshot(record), location.origin, lang) : null);

  onMount(async () => {
    try {
      const params = new URLSearchParams(location.search);
      let rec = null;
      // Short link (/<lang>/c/<code>, 2026-12-16) or the older query string.
      const short = parseShortPath(location.pathname);
      if (short?.kind === 'c') {
        const pair = decodeShort(short.code, 2);
        const person = (/** @type {any} */ b) => {
          const { name, ...birth } = b;
          return { first: (name ?? '').trim() || '?', last: '', birth };
        };
        rec = pair ? { name: '', a: person(pair[0]), b: person(pair[1]) } : null;
        if (rec) {
          fromLink = true;
          const existing = await findComposite(rec.a.birth, rec.b.birth).catch(() => null);
          if (existing) savedId = existing.id ?? null;
        } else {
          error = tr('composite.noData');
          return;
        }
      } else if (hasCompositeParams(params)) {
        rec = decodeComposite(params);
        if (rec) {
          fromLink = true;
          const existing = await findComposite(rec.a.birth, rec.b.birth).catch(() => null);
          if (existing) savedId = existing.id ?? null;
        }
      }
      if (!rec) {
        const raw = sessionStorage.getItem('hd:composite');
        if (raw) rec = JSON.parse(raw);
        // The stored copy may be stale (names edited on another visit): the DB wins.
        if (rec?.id) {
          const fresh = await getComposite(rec.id).catch(() => null);
          if (fresh) rec = { id: fresh.id, name: fresh.name, a: fresh.a, b: fresh.b };
          savedId = rec.id ?? null;
        }
      }
      if (!rec) {
        error = tr('composite.noData');
        return;
      }
      if (!fromLink) {
        try {
          essOpen = localStorage.getItem(ESS_KEY) !== '0';
        } catch {
          essOpen = true;
        }
      }
      record = { ...rec, name: compositeTitle(rec.a, rec.b) };
      const [ca, cb] = await Promise.all([computeChart(rec.a.birth), computeChart(rec.b.birth)]);
      chartA = ca;
      chartB = cb;
      comp = computeComposite(ca, cb);
    } catch (e) {
      console.error(e);
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  });

  // ── Drawers ──────────────────────────────────────────────────────────────
  /** @type {{ catKey: string, kind: string, key: string, side: 'a' | 'b' | null, info: any, prompts: any }[]} */
  let infoStack = $state([]);
  const infoTop = $derived(infoStack[infoStack.length - 1] ?? null);
  const SIDE_KINDS = new Set(['type', 'authority', 'profile', 'definition', 'strategy']);
  const EMPTY = { definedCenters: [], activeGates: [], activeChannels: [] };

  function resolve(kind, key, side) {
    const chart = side === 'a' ? chartA : side === 'b' ? chartB : null;
    if (chart && SIDE_KINDS.has(kind)) {
      const info =
        kind === 'profile' ? (String(key).includes('/') ? getProfileInfo(key, lang) : getElementInfo('profile', key, lang))
        : kind === 'definition' ? getElementInfo('definition', key, lang, chart)
        : getElementInfo(kind, key, lang);
      return info ? { info, prompts: buildPrompts(kind, key, chart, lang, null) } : null;
    }
    if (ctx && COMPOSITE_KINDS.has(kind)) {
      const info = paintFacts(getCompositeInfo(kind, key, ctx, lang));
      return info ? { info, prompts: buildCompositePrompts(kind, key, ctx, lang, shareUrl) } : null;
    }
    // In-text links to reference material (a type, a concept, the I Ching…).
    const info =
      kind === 'concept' ? paintList(getConceptInfo(key, null, lang), key)
      : kind === 'profile' ? (String(key).includes('/') ? getProfileInfo(key, lang) : getElementInfo('profile', key, lang))
      : kind === 'planet' ? getPlanetInfo(key, null, lang)
      : kind === 'cross' ? getCrossInfoByKey(key, lang)
      : kind === 'gate' ? getGateInfo(key, null, lang)
      : kind === 'channel' ? getChannelInfo(key, null, lang)
      : getElementInfo(kind, key, lang);
    if (!info) return null;
    let prompts = null;
    try {
      prompts = { ...buildPrompts(kind, key, EMPTY, lang, null), chart: null };
    } catch {
      prompts = null;
    }
    return { info, prompts };
  }

  function catKeyFor(kind) {
    return kind;
  }
  function categoryLabel(kind) {
    if (kind.startsWith('comp')) return tr('composite.category.' + kind);
    const c = tr('category.' + kind);
    return c === 'category.' + kind ? '' : c;
  }

  function openInfo(kind, key, side = null) {
    const r = resolve(kind, String(key), side);
    if (r) infoStack = [{ catKey: catKeyFor(kind), kind, key: String(key), side, ...r }];
  }
  // Touch, like the individual chart: the first tap marks the element with a
  // small gold "i", a second tap (on it or its "i") opens the drawer; tapping
  // anywhere else clears the mark. With a mouse a click opens it straight away.
  // The mark is a class set on the element itself (styled globally, ::after),
  // so no element needs its own "i" markup.
  /** @type {HTMLElement | null} */
  let revealedEl = null;
  function clearReveal() {
    if (revealedEl && isTouch()) hover = null;
    revealedEl?.classList.remove('revealed');
    revealedEl = null;
  }
  function tapInfo(e, kind, key, side = null) {
    const el = e.currentTarget;
    if (!isTouch() || el === revealedEl) {
      clearReveal();
      openInfo(kind, key, side);
      return;
    }
    clearReveal();
    el.classList.add('revealed');
    revealedEl = el;
    // The first tap also lights the element on the bodygraph, as a hover
    // does with a mouse (bug 2026-12-10: nothing happened on touch).
    if (hlFor[kind]) hover = hlFor[kind](key, side);
  }
  $effect(() => {
    // On click, not pointerdown: a scroll starts with a pointerdown too, and
    // dropped the mark and the highlight as soon as the page moved (bug
    // 2026-12-10). A scroll fires no click, so the mark stays, as on the
    // individual chart, until a tap somewhere else.
    const onTap = (e) => {
      if (revealedEl && !revealedEl.contains(e.target)) clearReveal();
    };
    document.addEventListener('click', onTap, true);
    return () => document.removeEventListener('click', onTap, true);
  });
  function navigateInfo(kind, key) {
    const r = resolve(kind, String(key), null);
    if (r) infoStack = [...infoStack, { catKey: catKeyFor(kind), kind, key: String(key), side: null, ...r }];
  }
  // Language switch with a drawer open: re-resolve the stack in the new
  // language. Only `lang` may be a dependency: reading infoStack here made the
  // effect rewrite it on every open, in a loop that froze the drawers.
  $effect(() => {
    lang;
    untrack(() => {
      if (infoStack.length) {
        infoStack = infoStack.map((e) => {
          const r = resolve(e.kind, e.key, e.side);
          return r ? { ...e, ...r } : e;
        });
      }
    });
  });

  // ── Hover highlight (desktop) ───────────────────────────────────────────
  /** @type {{ centers: string[], gates: number[], channels: string[] } | null} */
  let hover = $state(null);
  const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
  const NO_HL = { centers: [], gates: [], channels: [] };
  // What lights up on the bodygraph for each element. A channel: its two
  // centres, gates and line. A gate: its centre and itself. A centre: itself.
  const hlFor = {
    channel: (key) => {
      const [g1, g2] = String(key).split('-').map(Number);
      return { centers: [CENTER_BY_GATE[g1], CENTER_BY_GATE[g2]], gates: [g1, g2], channels: [`${g1}-${g2}`] };
    },
    gate: (g) => ({ centers: [CENTER_BY_GATE[Number(g)]], gates: [Number(g)], channels: [] }),
    center: (c) => ({ centers: [c], gates: [], channels: [] }),
    // Definitions light their islands, like the individual chart: the
    // composite's on the «Juntas» value, each person's on their chip.
    compDefinition: () => islands(comp),
    definition: (_key, side) => islands(side === 'a' ? chartA : side === 'b' ? chartB : null)
  };
  function islands(ch) {
    if (!ch) return null;
    const pairs = ch.activeChannels ?? ch.channels?.map((c) => c.gates) ?? [];
    // definition: the bodygraph runs a continuous current along these channels.
    return { centers: [...ch.definedCenters], gates: pairs.flat(), channels: pairs.map((p) => p.join('-')), definition: true };
  }
  function hoverDefinition(side) {
    if (isTouch()) return;
    hover = side ? hlFor.definition(null, side) : hlFor.compDefinition();
  }
  function hoverChannel(g1, g2) {
    if (isTouch()) return;
    hover = hlFor.channel(`${g1}-${g2}`);
  }
  function hoverGate(g) {
    if (isTouch()) return;
    hover = hlFor.gate(g);
  }
  function hoverCenter(c) {
    if (isTouch()) return;
    hover = c ? hlFor.center(c) : null;
  }
  const unhover = () => (hover = null);

  // ── Derived display data ────────────────────────────────────────────────
  const colorOf = (owner) => (owner === 'a' ? BLUE : owner === 'b' ? GREEN : owner === 'both' ? STRIPES : 'var(--surface-2)');

  // Chips follow the individual chart's look (border in the colour, a soft
  // fill of it, the colour filling in on hover), so each paint comes twice:
  // full for the border and the hover, soft for the resting fill. Two-colour
  // splits are oblique, not vertical.
  // A touch stronger than --comp-*-soft: on split and striped chips each
  // colour only covers part of the fill, and at 13 % it vanished.
  const SOFT = { a: '#6fa3e638', b: '#6ec48a38' };
  const FULL = { a: BLUE, b: GREEN };
  const solid = (c) => `linear-gradient(${c}, ${c})`;
  // Channels split upright (back from oblique, 2026-12-10); a gate both
  // people have is half and half on the slant.
  function paint(kind, x, y, pct = 50) {
    const mk = (set) => {
      if (kind === 'solid') return solid(set[x]);
      if (kind === 'stripes') return stripes(set.a, set.b);
      const deg = kind === 'slant' ? 110 : 90;
      return `linear-gradient(${deg}deg, ${set[x]} ${pct}%, ${set[y]} ${pct}%)`;
    };
    return { full: mk(FULL), soft: mk(SOFT), mono: kind === 'solid' ? FULL[x] : null };
  }
  // Two-colour chips: a muted light text, so they don't outshine the
  // one-colour ones (2026-12-10).
  const MIXED_FG = '#bfc0c8';
  function channelPaint(c) {
    if (c.kind === 'companionship') return paint('stripes');
    if (c.kind === 'electromagnetic') return paint('split', c.owners[0], c.owners[1]);
    if (c.kind === 'dominance') return paint('solid', c.holder);
    // Compromise: 75 % the holder's colour, 25 % the other person's, on the
    // side of the gate they share (decision 10).
    const other = c.holder === 'a' ? 'b' : 'a';
    return c.owners[0] === 'both' ? paint('split', other, c.holder, 25) : paint('split', c.holder, other, 75);
  }
  function gatePaint(owner) {
    return owner === 'both' ? paint('slant', 'a', 'b') : paint('solid', owner);
  }

  // Gate, channel and centre drawers list related chips (the centre's gates
  // and channels, a channel's centres and gates, a gate's harmonics…): in a
  // composite they take the composite's colours, not the individual gold.
  function chipPaint(kind, key) {
    if (!comp) return null;
    let pt = null;
    if (kind === 'channel') {
      const c = comp.channels.find((x) => x.gates.join('-') === String(key));
      if (c) pt = channelPaint(c);
    } else if (kind === 'gate') {
      const o = comp.owner(Number(key));
      if (o !== 'none') pt = gatePaint(o);
    } else if (kind === 'center') {
      const st = comp.centerState[key];
      if (st === 'a' || st === 'b') pt = paint('solid', st);
      else if (st === 'both') pt = paint('stripes');
      else if (st === 'together') pt = { full: solid(GOLD_C), soft: solid('#d4a65738'), mono: GOLD_C };
    }
    return pt ? { full: pt.full, soft: pt.soft, fg: pt.mono ?? MIXED_FG } : null;
  }
  function paintFacts(info) {
    if (!info) return info;
    const paintRows = (facts) =>
      facts.map((f) => ({
        ...f,
        rows: f.rows.map((r) => {
          if (!r.chip || r.chip.active === false) return r;
          const pt = chipPaint(r.chip.kind, r.chip.key);
          return pt ? { ...r, chip: { ...r.chip, paint: pt } } : r;
        })
      }));
    return {
      ...info,
      ...(info.facts ? { facts: paintRows(info.facts) } : {}),
      paragraphs: (info.paragraphs ?? []).map((p) => (p?.facts ? { ...p, facts: paintRows(p.facts) } : p))
    };
  }
  const GOLD_C = '#d4a657';

  // The general channel, gate and centre drawers list every one of them: those
  // of the composite take the same colours as the chips on the page.
  function paintList(info, kind) {
    if (comp && kind === 'center' && info?.centerStates) {
      const centerStates = info.centerStates.map((it) => {
        const pt = chipPaint('center', it.key);
        return pt ? { ...it, defined: false, paint: pt } : { ...it, defined: false };
      });
      return { ...info, centerStates };
    }
    if (!comp || !info?.list || (kind !== 'channel' && kind !== 'gate')) return info;
    const list = info.list.map((it) => {
      let pt = null;
      if (kind === 'channel') {
        const c = comp.channels.find((x) => x.gates.join('-') === it.key);
        if (c) pt = channelPaint(c);
      } else {
        const o = comp.owner(Number(it.key));
        if (o !== 'none') pt = gatePaint(o);
      }
      return pt ? { ...it, active: false, paint: { full: pt.full, soft: pt.soft, fg: pt.mono ?? MIXED_FG } } : { ...it, active: false };
    });
    return { ...info, list };
  }

  const byKind = $derived(
    Object.fromEntries(CONN_ORDER.map((k) => [k, comp ? comp.channels.filter((c) => c.kind === k) : []]))
  );

  /** Centre chip colour on one person's side (decision 10). */
  function centerChip(side, c) {
    const own = side === 'a' ? chartA : chartB;
    const other = side === 'a' ? chartB : chartA;
    if (own.definedCenters.includes(c)) return side;
    if (other.definedCenters.includes(c)) return side === 'a' ? 'b' : 'a';
    if (comp?.centerState[c] === 'together') return 'gold';
    return 'open';
  }

  // In the strip the row label already says "Definition": "Single", not "Single Definition".
  function shortDef(key) {
    const full = LBL.definition[key] ?? key;
    const word = tr('composite.definition');
    const re = new RegExp(`^${word}\\s+|\\s+${word}$`, 'i');
    const short = full.replace(re, '');
    return short === full ? full : short.charAt(0).toUpperCase() + short.slice(1);
  }

  function formatBirth(b) {
    const [y, m, d] = (b.date ?? '').split('-');
    return `${d}/${m}/${y}, ${b.timeUnknown ? tr('chart.timeApprox', { time: b.time }) : b.time}`;
  }

  let showAllPlanets = $state(false);
  const planetsShown = $derived(showAllPlanets ? PLANETS : PLANETS.slice(0, 5));

  // ── Header: names editor ────────────────────────────────────────────────
  let namesOpen = $state(false);
  function openNames() {
    if (record) namesOpen = true;
  }
  /** @param {{ a: string, b: string, swap: boolean }} patch */
  async function saveNames({ a: firstA, b: firstB, swap }) {
    if (!record) return;
    const [pa, pb] = swap ? [record.b, record.a] : [record.a, record.b];
    const a = { ...pa, first: firstA, last: '' };
    const b = { ...pb, first: firstB, last: '' };
    record = { ...record, name: compositeTitle(a, b), a, b };
    if (swap) {
      [chartA, chartB] = [chartB, chartA];
      comp = computeComposite(chartA, chartB);
    }
    namesOpen = false;
    persistSession();
    // A composite opened from a link keeps its address in step, so a reload
    // shows the edited names and order.
    if (fromLink) replaceState(buildShortCompositeUrl($state.snapshot(record), location.origin, lang), {});
    if (savedId) await updateCompositeNames(savedId, { a, b, swap });
  }
  function persistSession() {
    try {
      sessionStorage.setItem('hd:composite', JSON.stringify({ ...$state.snapshot(record), id: savedId ?? undefined }));
    } catch {
      // storage unavailable: the edit still applies on screen
    }
  }
  // ── Menu ────────────────────────────────────────────────────────────────
  let menuOpen = $state(false);
  /** @type {HTMLElement | undefined} */
  let menuWrap = $state();
  /** @type {HTMLButtonElement | undefined} */
  let menuBtn = $state();
  let reportBug = $state();
  let about = $state();
  /** @type {'copied' | 'saved' | null} */
  let flash = $state(null);
  let flashTimer;
  function showFlash(kind) {
    flash = kind;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (flash = null), 2400);
  }
  async function toggleMenu() {
    menuOpen = !menuOpen;
    if (menuOpen) {
      await tick();
      menuWrap?.querySelector('[role="menuitem"]')?.focus();
    }
  }
  function closeMenu(refocus = false) {
    if (!menuOpen) return;
    menuOpen = false;
    if (refocus) menuBtn?.focus();
  }
  function menuAction(fn) {
    closeMenu(true);
    fn();
  }
  function menuKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
    }
  }
  $effect(() => {
    if (!menuOpen) return;
    const onDown = (e) => {
      if (menuWrap && !menuWrap.contains(e.target)) closeMenu();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  });

  async function onInstallClick() {
    if (install.mode === 'prompt') await promptInstall();
    else if (install.mode === 'ios') await dialog.alert({ title: tr('install.iosTitle'), message: tr('install.iosMessage') });
  }

  // Share link: both births travel in it, so the first copy on a device warns.
  async function shareLink() {
    if (!record) return;
    actionError = null;
    track('sharelink');
    const url = buildShortCompositeUrl($state.snapshot(record), location.origin, lang);
    try {
      if (navigator.share) await navigator.share({ title: tr('composite.shareSheetTitle'), url });
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showFlash('copied');
      } else await dialog.alert({ title: tr('chart.shareFallbackTitle'), message: url });
    } catch (e) {
      // Refused share sheet or clipboard: the link to copy by hand, as on the
      // chart page (test battery 2026-12-18).
      if (e?.name !== 'AbortError') await dialog.alert({ title: tr('chart.shareFallbackTitle'), message: url });
    }
  }

  async function saveFromLink() {
    if (!record || savedId || !comp) return;
    try {
      const snap = $state.snapshot(record);
      savedId = await saveComposite({
        name: compositeTitle(snap.a, snap.b),
        a: { ...snap.a, type: chartA.type },
        b: { ...snap.b, type: chartB.type },
        type: comp.type,
        theme: comp.theme,
        definition: comp.definition,
        labels: []
      });
      persistSession();
      showFlash('saved');
    } catch (e) {
      actionError = tr('chart.errSave', { msg: e instanceof Error ? e.message : String(e) });
    }
  }

  // PNG of the whole page, like the individual chart's "download image".
  /** @type {HTMLElement | undefined} */
  let captureEl = $state();
  let sharing = $state(false);
  async function downloadImage() {
    if (!captureEl || sharing) return;
    sharing = true;
    actionError = null;
    track('share');
    // The image is always the «Juntas» view with every planet listed
    // (2026-12-10); the screen goes back to what it showed afterwards.
    const viewBefore = view;
    const shownBefore = showAllPlanets;
    view = 'together';
    showAllPlanets = true;
    clearReveal();
    try {
      await tick();
      // Let the bodygraph's halos settle in the new view before cloning.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const blob = await Promise.race([
        toBlob(captureEl, {
          backgroundColor: '#0b0b0d',
          pixelRatio: 2,
          style: { margin: '0' },
          filter: (n) => !(n.classList?.contains('back') || n.classList?.contains('menu-wrap') || n.classList?.contains('pencil') || n.classList?.contains('bolts') || n.classList?.contains('foot-wrap'))
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error(tr('chart.errImageTimeout'))), 30000))
      ]);
      if (!blob) throw new Error(tr('chart.errImageGen'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(record?.name ?? 'composite').replace(/[/\\:*?"<>|]/g, '-')}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      actionError = tr('chart.errDownload', { msg: e instanceof Error ? e.message : String(e) });
    } finally {
      view = viewBefore;
      showAllPlanets = shownBefore;
      sharing = false;
    }
  }

  function back() {
    try {
      sessionStorage.setItem('hd:toSaved', '1');
    } catch {}
    goto(`/${lang}`);
  }
</script>

<svelte:head>
  <title>{record?.name ? `${record.name} · ` : ''}{tr('composite.seoTitle')}</title>
</svelte:head>

{#snippet warnIcon()}
  <svg class="warn-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.6 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /><path d="M8 6v3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /><circle cx="8" cy="11.6" r="0.9" fill="currentColor" /></svg>
{/snippet}

{#snippet hex2(size)}
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
    <polygon points="9.5,5 15.6,8.5 15.6,15.5 9.5,19 3.4,15.5 3.4,8.5" /><polygon points="14.5,5 20.6,8.5 20.6,15.5 14.5,19 8.4,15.5 8.4,8.5" />
  </svg>
{/snippet}

{#snippet side(s)}
  {@const ch = s === 'a' ? chartA : chartB}
  {@const p = s === 'a' ? record.a : record.b}
  <section class="card side-card {s}">
    <div class="who"><span class="pdot"></span><span class="nm" title={p.first}>{p.first}</span><button type="button" class="pencil sm" onclick={openNames} aria-label={tr('composite.editNames')}><PencilIcon /></button></div>
    {#if p.birth?.timeUnknown}
      <div class="tu" data-tip={tr('chart.timeUnknownNote')}>{@render warnIcon()}{formatBirth(p.birth)}</div>
    {/if}
    <div class="kv"><button type="button" class="k hlink" onclick={(e) => tapInfo(e, 'concept', 'type')}>{tr('composite.type')}</button><button type="button" class="v" onclick={(e) => tapInfo(e, 'type', ch.type, s)}>{LBL.type[ch.type] ?? ch.type}</button></div>
    <div class="kv"><button type="button" class="k hlink" onclick={(e) => tapInfo(e, 'concept', 'authority')}>{tr('composite.authority')}</button><button type="button" class="v" onclick={(e) => tapInfo(e, 'authority', ch.authority, s)}>{LBL.authority[ch.authority] ?? ch.authority}</button></div>
    <div class="kv"><button type="button" class="k hlink" onclick={(e) => tapInfo(e, 'concept', 'profile')}>{tr('composite.profile')}</button><button type="button" class="v" onclick={(e) => tapInfo(e, 'profile', ch.profile, s)}>{ch.profile}</button></div>
  </section>
{/snippet}

{#snippet centersCard(s)}
  {@const ch = s === 'a' ? chartA : chartB}
  <section class="card centers-card {s}">
    <h2 class="ch2">
      <button type="button" class="hlink" onclick={(e) => tapInfo(e, 'concept', 'center')}>{tr('composite.centers')} ({ch.definedCenters.length}→{comp.definedCenters.length})</button>
    </h2>
    <div class="center-list">
      {#each CENTERS as c}
        {@const st = centerChip(s, c)}
        <button
          type="button"
          class="cchip {st}"
          class:on={st !== 'open'}
          class:hl={hover?.centers.includes(c)}
          onmouseenter={() => hoverCenter(c)}
          onmouseleave={unhover}
          onclick={(e) => tapInfo(e, 'center', c)}
        >{LBL.center[c] ?? c}</button>
      {/each}
    </div>
    <button type="button" class="def-chip" onmouseenter={() => hoverDefinition(s)} onmouseleave={unhover} onclick={(e) => tapInfo(e, 'definition', ch.definition, s)}>{LBL.definition[ch.definition] ?? ch.definition}</button>
  </section>
{/snippet}

{#snippet actTable(s)}
  {@const ch = s === 'a' ? chartA : chartB}
  <section class="card acts {s}">
    <h2 class="ch2"><button type="button" class="hlink" onclick={(e) => tapInfo(e, 'concept', 'activation')}>{tr('chart.hActivations')}</button></h2>
    <!-- Phones: the columns only carry symbols, so the name goes above. -->
    <div class="acts-head acts-head-top" title={s === 'a' ? na : nb}><span class="pdot"></span><span class="nm">{s === 'a' ? na : nb}</span></div>
    <table>
      <thead>
        <tr>
          <!-- The person's name sits on the headers' line (2026-12-10). -->
          <th class="name-th"><span class="acts-head" title={s === 'a' ? na : nb}><span class="pdot"></span><span class="nm">{s === 'a' ? na : nb}</span></span></th>
          <th><button type="button" class="side-head" data-tip={tr('chart.tipPersonality')} onclick={(e) => tapInfo(e, 'activationCol', 'personality')}><span class="col-word">{tr('chart.colPersonality')}</span><span class="side-dot personality" aria-label={tr('chart.colPersonality')}></span></button></th>
          <th><button type="button" class="side-head" data-tip={tr('chart.tipDesign')} onclick={(e) => tapInfo(e, 'activationCol', 'design')}><span class="col-word">{tr('chart.colDesign')}</span><span class="side-dot design" aria-label={tr('chart.colDesign')}></span></button></th>
        </tr>
      </thead>
      <tbody>
        {#each planetsShown as pl}
          <tr>
            <td class="planet"><button type="button" class="pl-btn" title={LBL.planet?.[pl] ?? pl} onclick={(e) => tapInfo(e, 'planet', pl)}><span class="psym">{PLANET_SYMBOLS[pl]}</span><span class="pname">{LBL.planet?.[pl] ?? pl}</span></button></td>
            <td><span class="act" class:hl={hover?.gates.includes(ch.personality[pl].gate)}><button type="button" class="act-btn" onclick={(e) => tapInfo(e, 'gate', ch.personality[pl].gate)}>{ch.personality[pl].gate}</button>.<button type="button" class="act-btn" onclick={(e) => tapInfo(e, 'profile', String(ch.personality[pl].line))}>{ch.personality[pl].line}</button></span></td>
            <td><span class="act" class:hl={hover?.gates.includes(ch.design[pl].gate)}><button type="button" class="act-btn" onclick={(e) => tapInfo(e, 'gate', ch.design[pl].gate)}>{ch.design[pl].gate}</button>.<button type="button" class="act-btn" onclick={(e) => tapInfo(e, 'profile', String(ch.design[pl].line))}>{ch.design[pl].line}</button></span></td>
          </tr>
        {/each}
      </tbody>
    </table>
    <!-- One state for both boxes: opening or closing either does both. -->
    <button class="show-more" onclick={() => (showAllPlanets = !showAllPlanets)}>
      {showAllPlanets ? tr('chart.showLess') + ' ▴' : tr('chart.showMore') + ' ▾'}
    </button>
  </section>
{/snippet}

<main bind:this={captureEl} class:capturing={sharing}>
  <div class="export-brand" aria-hidden="true">HDchart.app</div>
  <header>
    <button class="back" onclick={back} aria-label={tr('chart.back')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></svg>
    </button>
    <h1>{record?.name || tr('composite.untitled')}</h1>
    {#if record}
      <button type="button" class="pencil" onclick={openNames} aria-label={tr('composite.editNames')}><PencilIcon /></button>
    {/if}
    {#if comp}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="menu-wrap" bind:this={menuWrap} onkeydown={menuKeydown}>
        <button bind:this={menuBtn} class="menu-btn" class:open={menuOpen} type="button" onclick={toggleMenu} aria-haspopup="menu" aria-expanded={menuOpen} aria-label={tr('chart.menu')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>
        </button>
        <span class="menu-flash" role="status">
          {#if flash && !menuOpen}
            {#key flash}
              <span class="flash-msg" in:fade={{ duration: 200 }} out:fade={{ duration: 900 }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                {flash === 'saved' ? tr('composite.saved') : tr('chart.linkCopied')}
              </span>
            {/key}
          {/if}
        </span>
        {#if menuOpen}
          <div class="menu" role="menu" aria-label={tr('chart.menu')}>
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(() => openInfo('compOverview', 'all'))}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
              <span class="mi-lbl">{tr('composite.askAi')}</span>
            </button>
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(shareLink)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>
              <span class="mi-lbl">{tr('chart.shareLink')}</span>
            </button>
            {#if !savedId}
              <button class="mi" role="menuitem" type="button" onclick={() => menuAction(saveFromLink)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
                <span class="mi-lbl">{tr('composite.save')}</span>
              </button>
            {/if}
            <button class="mi" role="menuitem" type="button" onclick={() => menuAction(downloadImage)} disabled={sharing}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m8 11 4 4 4-4" /><path d="M4 21h16" /></svg>
              <span class="mi-lbl">{sharing ? tr('chart.generatingImage') : tr('chart.downloadImage')}</span>
            </button>
            <div class="mi-sep" role="separator"></div>
            {#if install.mode}
              <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(onInstallClick)}>{tr('install.link')}</button>
            {/if}
            <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(() => reportBug?.openWith('fallo'))}>{tr('bug.link')}</button>
            <a class="mi mi-sm" role="menuitem" href={`/${lang}/privacy`} onclick={() => closeMenu()}>{tr('footer.privacy')}</a>
            <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(() => about?.openDonate())}>{tr('about.donateLink')}</button>
            <button class="mi mi-sm" role="menuitem" type="button" onclick={() => menuAction(() => about?.openAbout())}>{tr('about.link')}</button>
          </div>
        {/if}
      </div>
    {/if}
  </header>

  {#if actionError}<p class="status error">{actionError}</p>{/if}

  {#if loading}
    <p class="status">{tr('chart.calculating')}</p>
  {:else if error}
    <p class="status error">{error}</p>
    <p class="status"><a href={`/${lang}`}>{tr('chart.backToForm')}</a></p>
  {:else if comp && record}
    {#if essentials && !sharing}
      <div class="ess-wrap">
        <Essentials
          label={tr('chart.essentials')}
          labelMore={tr('chart.essentialsOfComposite')}
          paragraphs={[essentials.theme, essentials.gives, essentials.together, essentials.decide].filter(Boolean)}
          open={essOpen}
          ontoggle={toggleEss}
        >
          {#snippet footer()}
            <!-- Same place the menu's "ask your AI" goes (author, 2026-12-17). -->
            <button type="button" class="ess-ai" onclick={() => openInfo('compOverview', 'all')}>{tr('composite.essAskAi')} →</button>
          {/snippet}
        </Essentials>
      </div>
    {/if}
    <div class="layout">
      <div class="area sa">{@render side('a')}</div>
      <div class="area sb">{@render side('b')}</div>

      <div class="area mid">
        <section class="card strip">
          <button type="button" class="strip-title" onclick={(e) => tapInfo(e, 'compOverview', 'all')}>{tr('composite.together')}</button>
          <!-- Two drawers per line (2026-12-10): the label opens the concept
               with every option listed, the value opens this pair's option.
               The theme leads (author, 2026-12-16). -->
          <div class="row">
            <button type="button" class="k" onclick={(e) => tapInfo(e, 'compTheme', 'all')}>{tr('composite.theme')}</button>
            <button type="button" class="v" onclick={(e) => tapInfo(e, 'compTheme', comp.theme)}>◐ {comp.theme}</button>
          </div>
          <div class="row">
            <button type="button" class="k" onclick={(e) => tapInfo(e, 'compType', 'all')}>{tr('composite.compType')}</button>
            <button type="button" class="v" onclick={(e) => tapInfo(e, 'compType', comp.type)}>{@render hex2(14)}{LBL.type[comp.type] ?? comp.type}</button>
          </div>
          <div class="row">
            <button type="button" class="k" onclick={(e) => tapInfo(e, 'compDefinition', 'all')}>{tr('composite.compDefinition')}</button>
            <button type="button" class="v" onmouseenter={() => hoverDefinition(null)} onmouseleave={unhover} onclick={(e) => tapInfo(e, 'compDefinition', comp.definition)}>{shortDef(comp.definition)}</button>
          </div>
        </section>

        <!-- One pill split in three, like a car's button panel (mockup approved
             2026-12-09): the active third fills with its colour. -->
        <div class="toggle" role="tablist" aria-label={tr('composite.viewAria')}>
          <button type="button" role="tab" aria-selected={view === 'a'} class="a" class:on={view === 'a'} onclick={() => (view = 'a')}><span class="pdot a"></span><span class="tl">{na}</span></button>
          <button type="button" role="tab" aria-selected={view === 'together'} class="tog" class:on={view === 'together'} onclick={() => (view = 'together')}><span class="tl">{tr('composite.together')}</span></button>
          <button type="button" role="tab" aria-selected={view === 'b'} class="b" class:on={view === 'b'} onclick={() => (view = 'b')}><span class="tl">{nb}</span><span class="pdot b"></span></button>
        </div>

        <div class="graph">
          <CompositeBodygraph
            composite={comp}
            {chartA}
            {chartB}
            {view}
            highlight={hover ?? NO_HL}
            onCenterHover={hoverCenter}
            onCenterClick={(e, c) => openInfo('center', c)}
            onGateClick={(e, g) => openInfo('gate', g)}
          />
        </div>
      </div>

      <div class="area ca">{@render centersCard('a')}</div>
      <div class="area cb">{@render centersCard('b')}</div>
    </div>

    <section class="card wide">
      <h2 class="ch2"><button type="button" class="hlink" onclick={(e) => tapInfo(e, 'concept', 'channel')}>{tr('chart.completeChannels')} ({comp.channels.length})</button></h2>
      {#each CONN_ORDER as k}
        <div class="conn-row">
          <button type="button" class="conn-name" data-tip={tr('composite.connTip.' + k)} onclick={(e) => tapInfo(e, 'compConn', k)}>{tr('composite.conn.' + k)} ({byKind[k].length})</button>
          <div class="chips">
            {#if byKind[k].length === 0}
              <span class="none">{tr('chart.noneM').toLocaleLowerCase(lang)}</span>
            {/if}
            {#each byKind[k] as c}
              {@const pt = channelPaint(c)}
              <button
                type="button"
                class="chchip"
                data-label={c.gates.join('-')}
                class:mono={!!pt.mono}
                class:hl={hover?.channels.includes(c.gates.join('-'))}
                style:--full={pt.full}
                style:--soft={pt.soft}
                style:--fg={pt.mono ?? MIXED_FG}
                onmouseenter={() => hoverChannel(c.gates[0], c.gates[1])}
                onmouseleave={unhover}
                onclick={(e) => tapInfo(e, 'channel', c.gates.join('-'))}
              >{c.gates.join('-')}</button>
            {/each}
          </div>
        </div>
      {/each}
    </section>

    <section class="card wide">
      <h2 class="ch2"><button type="button" class="hlink" onclick={(e) => tapInfo(e, 'concept', 'gate')}>{tr('chart.hHangingGates')} ({comp.hangingGates.length})</button></h2>
      <div class="chips">
        {#if comp.hangingGates.length === 0}<span class="none">{tr('chart.noneF')}</span>{/if}
        {#each comp.hangingGates as g}
          {@const pt = gatePaint(comp.owner(g))}
          <button
            type="button"
            class="gchip"
            data-label={g}
            class:mono={!!pt.mono}
            class:hl={hover?.gates.includes(g)}
            style:--full={pt.full}
            style:--soft={pt.soft}
            style:--fg={pt.mono ?? MIXED_FG}
            onmouseenter={() => hoverGate(g)}
            onmouseleave={unhover}
            onclick={(e) => tapInfo(e, 'gate', g)}
          >{g}</button>
        {/each}
      </div>
    </section>

    <div class="acts-wrap wide">
      {@render actTable('a')}
      {@render actTable('b')}
    </div>
  {/if}

  <!-- «Chart data» stays outside <footer>: tools that reduce a page to its main
       content drop the footer. The wrapper keeps it on the footer's line. -->
  <div class="foot-wrap">
    <footer>
      <div class="foot-line">
        <ReportBug bind:this={reportBug} {version} />
        <span aria-hidden="true">·</span>
        <a class="foot-link" href={`/${lang}/privacy`}>{tr('footer.privacy')}</a>
        <span aria-hidden="true">·</span>
        <About bind:this={about} {version} onElement={(kind, key) => openInfo(kind, key)} onMessage={() => reportBug?.openWith('sugerencia')} />
      </div>
    </footer>
    {#if textData}
      <ChartText kind="composite" data={textData} jsonUrl={shareUrl ? `${shareUrl}.json` : null} {lang} />
    {/if}
  </div>
</main>

{#if namesOpen && record}
  <CompositeNames a={record.a.first} b={record.b.first} onSave={saveNames} onClose={() => (namesOpen = false)} />
{/if}

<ElementInfo
  open={infoStack.length > 0}
  category={infoTop ? categoryLabel(infoTop.kind) : ''}
  info={infoTop?.info ?? null}
  prompts={infoTop?.prompts ?? null}
  elementKey={infoTop ? `${infoTop.kind}:${infoTop.key}` : ''}
  canBack={infoStack.length > 1}
  onback={() => infoStack.length > 1 && (infoStack = infoStack.slice(0, -1))}
  onnavigate={navigateInfo}
  onclose={() => (infoStack = [])}
/>

<style>
  /* Same frame as the individual chart: 720px, and the bodygraph in the
     middle column at the individual's 420px. */
  main {
    max-width: 720px;
    margin: 0 auto;
    padding: 1.5rem 1.25rem 4rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1rem;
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
  h1 {
    font-size: 1.5rem;
    font-weight: 500;
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pencil {
    /* Above the language tab's invisible touch area (z-index 30): see the
       chart page (test battery 2026-12-18). */
    position: relative;
    z-index: 31;
    flex: none;
    padding: 0;
    width: 1.9rem;
    height: 1.9rem;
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
  /* The small pencil after each person's name on the side cards. */
  .pencil.sm {
    width: 1.4rem;
    height: 1.4rem;
    border: none;
    background: none;
    margin-left: -0.1rem;
  }
  .pencil.sm :global(svg) {
    width: 12px;
    height: 12px;
  }
  .menu-wrap {
    position: relative;
    margin-left: auto;
    flex: none;
  }
  .menu-btn {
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
  .mi:disabled {
    color: var(--text-muted);
    cursor: default;
  }
  .mi-lbl {
    flex: 1;
  }
  .mi-sm {
    font-size: 0.78rem;
    color: #82828a;
    padding: 0.32rem 0.65rem 0.32rem calc(0.65rem + 17px + 0.65rem);
    text-decoration: none;
  }
  .mi-sep {
    height: 1px;
    margin: 0.3rem 0.35rem;
    background: var(--border);
  }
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
  .status {
    color: var(--text-muted);
    padding: 1rem;
    text-align: center;
  }
  .error {
    color: var(--danger);
  }

  /* Mobile: the two sides next to each other, the pair's block across, then
     the two centre cards. Desktop: A column · pair · B column (decision 10). */
  /* UX-5: the same gap below as between the cards (author, 2026-12-17). */
  .ess-ai {
    display: block;
    margin: 0.35rem -0.6rem -0.35rem auto;
    padding: 0.45rem 0.6rem;
    background: none;
    border: none;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.8rem;
    text-align: right;
    cursor: pointer;
  }
  .ess-ai:hover {
    color: var(--accent);
  }
  .ess-wrap {
    margin-bottom: 0.6rem;
  }
  @media (min-width: 680px) {
    .ess-wrap {
      margin-bottom: 0.45rem;
    }
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas: 'sa sb' 'mid mid' 'ca cb';
    gap: 0.6rem;
  }
  /* Desktop: the middle column is 380px and the graph spills 20px into each
     side over the SVG's empty margins, so it renders at 420px like the
     individual one while the side columns keep a little more room. */
  @media (min-width: 680px) {
    .layout {
      grid-template-columns: minmax(0, 1fr) 380px minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
      grid-template-areas: 'sa mid sb' 'ca mid cb' '. mid .';
      gap: 0.45rem 0.6rem;
    }
    .graph {
      margin-left: -20px;
      margin-right: -20px;
    }
  }
  .sa { grid-area: sa; }
  .sb { grid-area: sb; }
  .ca { grid-area: ca; }
  .cb { grid-area: cb; }
  .mid { grid-area: mid; min-width: 0; }

  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.45rem 0.6rem;
  }
  /* Less room above the titles (author, 2026-12-10). */
  .wide.card {
    padding: 0.55rem 0.9rem 0.8rem;
  }
  .side-card,
  .centers-card {
    height: 100%;
    border-top-width: 2px;
    padding-top: 0.3rem;
  }
  /* Phones: a little tighter still above those titles (author, 2026-12-10). */
  @media (max-width: 679px) {
    .wide.card {
      padding-top: 0.4rem;
    }
    .centers-card {
      padding-top: 0.2rem;
    }
  }
  .side-card.a,
  .centers-card.a { border-top-color: var(--comp-a); }
  .side-card.b,
  .centers-card.b { border-top-color: var(--comp-b); }
  .who {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
    font-weight: 500;
    margin: 0.15rem 0 0.3rem;
    min-width: 0;
  }
  /* Long names are cut with «…» wherever they don't fit (2026-12-10). */
  .nm {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pdot {
    flex: none;
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
    background: var(--comp-a);
  }
  .b .pdot,
  .pdot.b { background: var(--comp-b); }
  .pdot.a { background: var(--comp-a); }
  .tu {
    font-size: 0.75rem;
    color: var(--text-muted);
    margin-bottom: 0.3rem;
  }
  .warn-icon {
    display: inline-block;
    width: 0.95em;
    height: 0.95em;
    margin-right: 0.3em;
    vertical-align: -0.12em;
    color: var(--accent);
  }
  .kv {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.1rem;
    padding: 0.25rem 0;
  }
  .k {
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .kv .k.hlink {
    font-size: 0.7rem;
  }
  .v {
    font-size: 0.85rem;
    line-height: 1.4;
  }
  .kv .v {
    background: none;
    border: none;
    padding: 0;
    color: var(--text);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }
  .kv .v:hover {
    color: var(--accent);
  }

  /* Gold top edge: gold is the pair's colour, as blue and green top the
     two people's cards. */
  .strip {
    padding: 0.45rem 0.75rem;
    border-top: 2px solid var(--comp-gold);
  }
  .strip-title {
    display: block;
    /* As wide as its words, centred, so the touch "i" lands beside them. */
    width: fit-content;
    margin: 0 auto;
    background: none;
    border: none;
    color: var(--text);
    font: inherit;
    font-size: 0.75rem;
    font-weight: 500;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    text-align: center;
    padding: 0.1rem 0 0.35rem;
    cursor: pointer;
  }
  .strip-title:hover {
    color: var(--accent);
  }
  .row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.38rem 0;
    background: none;
    border: none;
    border-top: 1px solid var(--border);
    color: var(--text);
    font: inherit;
  }
  .row .k,
  .row .v {
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    text-align: left;
  }
  .row .v {
    color: var(--text);
    font: inherit;
    font-size: 0.85rem;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    text-align: right;
  }
  .row .k:hover,
  .row .v:hover {
    color: var(--accent);
  }

  .toggle {
    display: grid;
    /* The names take the room; «Juntas» only what it needs (2026-12-10). */
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    width: min(100%, 360px);
    margin: 0.7rem auto 0.4rem;
    background: var(--surface);
    /* Gold rim round the whole pill, so it reads as buttons (2026-12-10). */
    border: 1px solid var(--accent);
    border-radius: 999px;
    overflow: hidden;
  }
  .toggle button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-width: 0;
    padding: 0.5rem 0.7rem;
    background: none;
    border: none;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.88rem;
    cursor: pointer;
    transition: background-color 140ms, color 140ms;
  }
  .toggle button + button {
    border-left: 1px solid #d4a65766;
  }
  .toggle .tog {
    padding-inline: 0.75rem;
  }
  .toggle .tog .tl {
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.8rem;
  }
  .toggle .tl {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .toggle button:not(.on):hover {
    color: var(--text);
    background: var(--surface-2);
  }
  .toggle button.on {
    font-weight: 600;
  }
  .toggle button.on.tog { background: var(--comp-gold); color: #1a1408; }
  .toggle button.on.a { background: var(--comp-a); color: #0b1420; }
  .toggle button.on.b { background: var(--comp-b); color: #0b1a10; }
  .toggle button.on .pdot {
    background: currentColor;
    opacity: 0.55;
  }
  .graph {
    margin-top: 0.3rem;
  }

  .ch2 {
    margin: 0 0 0.55rem;
    line-height: 1.35;
  }
  .hlink {
    background: none;
    border: none;
    padding: 0;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.8rem;
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }
  .hlink:hover {
    color: var(--accent);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .centers-card .hlink {
    font-size: 0.7rem;
  }
  .centers-card .ch2 {
    margin-bottom: 0.4rem;
  }
  .center-list {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.3rem;
  }
  /* Individual chart's centre chips: grey and faded when open; border, text
     and a soft fill in the colour when defined; hovering fills it in. */
  .cchip {
    --c: var(--text-muted);
    --cs: var(--surface);
    font-family: inherit;
    font-size: 0.75rem;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    border: 1px solid #4a4a54;
    background: var(--surface);
    color: var(--text-muted);
    opacity: 0.45;
    cursor: pointer;
    transition: opacity 120ms, border-color 120ms, background-color 120ms;
  }
  .cchip.a { --c: var(--comp-a); --cs: var(--comp-a-soft); }
  .cchip.b { --c: var(--comp-b); --cs: var(--comp-b-soft); }
  .cchip.gold { --c: var(--comp-gold); --cs: var(--accent-soft); }
  .cchip.on {
    border-color: var(--c);
    color: var(--c);
    background: var(--cs);
    opacity: 1;
  }
  .cchip:hover,
  .cchip.hl {
    opacity: 1;
    border-color: var(--text);
    color: var(--text);
  }
  .cchip.on:hover,
  .cchip.on.hl {
    border-color: var(--c);
    background: var(--c);
    color: #0b0b0d;
  }
  /* Definition as a chip under the centres: neutral (it isn't one person's
     colour), lights up on hover like the rest. */
  /* Right-aligned and greyish, like the individual's: a note on the list,
     not one more centre. */
  .def-chip {
    display: block;
    margin: 0.85rem 0 0 auto;
    font-family: inherit;
    font-size: 0.75rem;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    border: 1px solid #7a7a84;
    background: #ffffff0c;
    color: #b4b4bc;
    cursor: pointer;
    transition: background-color 120ms, color 120ms;
  }
  .def-chip:hover {
    background: var(--text);
    border-color: var(--text);
    color: #0b0b0d;
  }
  .wide {
    margin-top: 0.8rem;
  }
  /* One line per kind on every width: the subtitle on the left, the chips
     wrapping from where they start. Rows share a minimum height and centre
     their content, so empty ones don't look squashed. */
  .conn-row {
    display: grid;
    grid-template-columns: 11.5rem 1fr;
    gap: 0.6rem;
    /* Baseline: with many chips the subtitle stays level with the first row
       instead of floating to the middle; align-content still centres a
       one-line row in its minimum height. */
    align-items: baseline;
    align-content: center;
    min-height: 2.6rem;
    padding: 0.35rem 0;
    border-top: 1px solid var(--border);
  }
  @media (max-width: 479px) {
    .conn-row {
      grid-template-columns: 8.8rem 1fr;
      gap: 0.4rem;
    }
  }
  .conn-row:first-of-type {
    border-top: none;
  }
  .conn-name {
    position: relative;
    justify-self: start;
    background: none;
    border: none;
    padding: 0;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.7rem;
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-align: left;
    cursor: pointer;
  }
  .conn-name:hover {
    color: var(--accent);
  }
  .none {
    font-size: 0.85rem;
    color: var(--text-muted);
  }
  /* Individual chip look in the people's colours: a 1px border in the full
     paint, a soft fill over the card, and the full paint filling in on hover.
     The surface layer keeps the border-box paint from showing through the
     translucent soft one. */
  .chchip,
  .gchip {
    min-width: 2rem;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    border: 1px solid transparent;
    background:
      var(--soft) padding-box,
      linear-gradient(var(--surface), var(--surface)) padding-box,
      var(--full) border-box;
    color: var(--fg);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  /* A hidden bold copy of the label sets the chip's width, so turning bold on
     hover doesn't widen it and push the chips after it along. */
  .chchip::before,
  .gchip::before {
    content: attr(data-label);
    display: block;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    font-weight: 600;
  }
  .chchip:hover,
  .chchip.hl,
  .gchip:hover,
  .gchip.hl {
    background: var(--full) border-box;
    color: #0b0b0d;
    font-weight: 600;
  }
  .acts-wrap {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0.6rem;
  }
  .acts {
    border-top-width: 2px;
    padding: 0.55rem 0.9rem 0.8rem;
  }
  .acts.a { border-top-color: var(--comp-a); }
  .acts.b { border-top-color: var(--comp-b); }
  /* The name never widens its column (max-width: 0 lets the planet names set
     it and the name is cut with «…»), and gate.line never wraps: a 40 % name
     column squeezed them onto two lines on phones (2026-12-10). */
  .name-th {
    max-width: 0;
  }
  .act {
    white-space: nowrap;
  }
  .acts-head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
    font-weight: 500;
    min-width: 0;
  }
  table {
    border-collapse: collapse;
    font-size: 0.9rem;
  }
  th {
    padding: 0.2rem 0.6rem 0.2rem 0;
    text-align: left;
    font-weight: 400;
  }
  td {
    padding: 0.18rem 0.6rem 0.18rem 0;
    border-top: 1px solid var(--border);
  }
  .side-head {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: none;
    border: none;
    padding: 0;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }
  .side-head:hover {
    color: var(--accent);
  }
  /* Instant tooltip, like the individual chart's column headers. */
  @media (hover: hover) {
    .side-head[data-tip]:hover::after,
    .conn-name[data-tip]:hover::after {
      content: attr(data-tip);
      position: absolute;
      top: calc(100% + 7px);
      left: 0;
      z-index: 5;
      padding: 0.3rem 0.55rem;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 7px;
      color: var(--text);
      font-size: 0.75rem;
      letter-spacing: 0;
      text-transform: none;
      white-space: pre;
      pointer-events: none;
    }
  }
  .pl-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: none;
    border: none;
    padding: 0;
    color: var(--text-muted);
    font: inherit;
    cursor: pointer;
    white-space: nowrap;
  }
  .pl-btn:hover {
    color: var(--accent);
  }
  .psym {
    display: inline-block;
    width: 1.1rem;
  }
  /* Mobile: two narrow boxes, so only the symbol and the coloured dot head
     each column; the words come back from 680px. */
  .pname,
  .col-word,
  .name-th .acts-head {
    display: none;
  }
  .acts-head-top {
    margin-bottom: 0.3rem;
  }
  @media (min-width: 680px) {
    .pname,
    .col-word {
      display: inline;
    }
    .name-th .acts-head {
      display: flex;
    }
    .acts-head-top {
      display: none;
    }
  }
  .side-dot {
    display: inline-block;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
  }
  .side-dot.personality { background: #ffffff; }
  .side-dot.design { background: #e84672; }
  /* Gate and line are two buttons (each opens its own drawer), lit
     separately under the pointer; the hover highlight rings the pair. */
  .act {
    display: inline-block;
    padding: 0.05rem 0.35rem;
    margin: 0 -0.35rem;
    border: 1px solid transparent;
    border-radius: 999px;
  }
  .act.hl {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .act-btn {
    background: none;
    border: none;
    padding: 0;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .act-btn:hover {
    color: var(--accent);
  }
  /* Personality and Design centred in their columns; on a phone the whole
     box centres too, the planet column keeping its names left-aligned. */
  .acts th:nth-child(2),
  .acts th:nth-child(3),
  .acts td:nth-child(2),
  .acts td:nth-child(3) {
    text-align: center;
    padding-left: 0.6rem;
  }
  @media (max-width: 679px) {
    .acts .ch2,
    .acts .acts-head {
      text-align: center;
      justify-content: center;
    }
    .acts table {
      margin: 0 auto;
    }
  }
  .show-more {
    display: block;
    margin: 0.5rem auto 0;
    background: none;
    border: none;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.82rem;
    cursor: pointer;
  }

  .foot-wrap {
    margin-top: 2rem;
    /* Anchors the «Chart data» toggle (ChartText) on the footer line. */
    position: relative;
    text-align: center;
    font-size: 0.75rem;
    color: #6f6f76;
  }
  .foot-line {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
  }
  .foot-link {
    color: inherit;
  }
  /* On a phone «Chart data» (ChartText) sits just below the footer links, so
     their touch areas stop short instead of taking the space below (UX-3
     assumed nothing was there). */
  @media (max-width: 520px) {
    footer :global(.link::after) { bottom: -6px; }
  }

  /* PNG export, as on the individual chart: the site name on top and the
     title centred. The chrome is hidden in the live DOM too, so the clone
     doesn't keep the width the buttons took. */
  .export-brand {
    display: none;
  }
  main.capturing .export-brand {
    display: block;
    text-align: center;
    font-size: 0.78rem;
    font-weight: 500;
    letter-spacing: 0.08em;
    color: var(--accent);
    margin-bottom: 0.6rem;
  }
  main.capturing header .back,
  main.capturing header .menu-wrap,
  main.capturing .pencil {
    display: none;
  }
  main.capturing header {
    justify-content: center;
  }
  main.capturing h1 {
    flex: none;
  }
  main.capturing .show-more {
    display: none;
  }
  main.capturing {
    padding-bottom: 1.25rem;
  }

  .scrim {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 70;
  }
  .modal {
    position: fixed;
    z-index: 71;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(440px, calc(100vw - 2rem));
    max-height: 90dvh;
    overflow-y: auto;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.2rem 1.2rem;
  }
  .mh {
    margin: 0 0 0.6rem;
    font-size: 1rem;
    font-weight: 500;
    color: var(--accent);
  }
  .fl {
    display: block;
    margin: 0.6rem 0 0.3rem;
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .fi {
    width: 100%;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    font: inherit;
    padding: 0.55rem 0.65rem;
    outline: none;
  }
  .fi:focus {
    border-color: var(--accent);
  }
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: end;
    gap: 0.5rem;
    margin-top: 0.3rem;
  }
  .swap {
    width: 2.6rem;
    height: 2.45rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    cursor: pointer;
    font-size: 1rem;
  }
  .mfoot {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;
  }
  .btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text);
    border-radius: var(--radius);
    padding: 0.55rem 1.1rem;
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }
  .btn.primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #0b0b0d;
    font-weight: 500;
  }
  /* The touch "i" mark (see tapInfo). Global: the class is set from script.
     The individual chart's look (grey rim, dark fill, light letter). It never
     takes room, so showing it moves nothing (author, 2026-12-10): on text it
     floats just past the words, raised; on chips it sits on the top-right
     corner. */
  :global(.revealed) {
    position: relative;
  }
  :global(.revealed)::after {
    content: 'i';
    position: absolute;
    top: calc(50% - 14px);
    left: 100%;
    z-index: 3;
    box-sizing: border-box;
    width: 17px;
    height: 17px;
    margin-left: 4px;
    border-radius: 50%;
    border: 1px solid #4a4a54;
    background: var(--surface-2);
    color: var(--text);
    font: italic 400 11px/15px Georgia, 'Times New Roman', serif;
    font-weight: 400;
    text-align: center;
    letter-spacing: 0;
    text-transform: none;
    pointer-events: none;
  }
  /* The «Juntas» values sit against the card's right edge: the mark goes on
     their left, in the gap before them, instead of off the card. */
  :global(.row .v.revealed)::after {
    left: auto;
    right: 100%;
    margin: 0 4px 0 0;
  }
  :global(:is(.cchip, .chchip, .gchip, .def-chip, .act-btn).revealed)::after {
    top: -9px;
    left: auto;
    right: -9px;
    margin: 0;
  }
</style>
