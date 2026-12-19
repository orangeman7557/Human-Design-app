<script>
  import PencilIcon from '$lib/components/PencilIcon.svelte';
  // Birth-data entry form. The form starts empty.

  import { onMount, tick } from 'svelte';
  import { goto, afterNavigate } from '$app/navigation';
  import { page } from '$app/stores';
  import { t, LOCALES, localeMeta } from '$lib/i18n/index.svelte.js';
  // Deliberately ./labels.js, not ./index.js: the home needs only the type
  // names, and going through index.js pulled both full content packs into the
  // home's eager bundle (audit aug 2026).
  import { getDisplayLabels } from '$lib/hd/content/labels.js';
  // The active language for URLs and text. Read from the route param (not the
  // i18n module state), since the home is prerendered (concurrent at build) and
  // the shared module locale can race; `tr` passes it explicitly to t().
  const lang = $derived($page.params.lang);
  const tr = (key, params) => t(key, params, lang);
  // Full type names come from the content pack (translated in Phase M turn 2).
  const typeLabels = $derived(getDisplayLabels(lang).type);
  const authorityLabels = $derived(getDisplayLabels(lang).authority);

  // Injected by Vite's `define` from package.json (see vite.config.js).
  const version = __APP_VERSION__;
  import CityAutocomplete from '$lib/components/CityAutocomplete.svelte';
  import DateField from '$lib/components/DateField.svelte';
  import { selectOnFocus } from '$lib/components/select-on-focus.js';
  import About from '$lib/components/About.svelte';
  import ReportBug from '$lib/components/ReportBug.svelte';
  import { install, promptInstall } from '$lib/pwa/install.svelte.js';
  import { dialog } from '$lib/components/dialog.svelte.js';
  import { cityCountry } from '$lib/geo/place.js';
  import { track } from '$lib/analytics.js';
  import {
    listCharts,
    renameChart,
    deleteChart,
    exportCharts,
    importCharts,
    syncDefaultLabels,
    reorderCharts,
    setChartType,
    ensureBackupRestored,
    listLabels,
    seedDefaultLabels,
    setChartLabels,
    createLabel,
    listComposites,
    updateCompositeNames,
    deleteComposite,
    reorderComposites,
    setCompositeLabels,
    setCompositeMeta,
    onBackupFull
  } from '$lib/db/charts.js';
  import CompositeCreate from '$lib/components/CompositeCreate.svelte';
  import CompositeNames from '$lib/components/CompositeNames.svelte';
  import { computeComposite, compositeTitle } from '$lib/hd/composite.js';
  import StorageInfo from '$lib/components/StorageInfo.svelte';
  import LabelManager from '$lib/components/LabelManager.svelte';
  import HomeFaq from '$lib/components/HomeFaq.svelte';
  import { faqJsonLd, WHAT_IS_ID } from '$lib/components/home-faq.js';
  import { computeChart } from '$lib/hd/chart.js';
  import { computeDayRange } from '$lib/hd/day-range.js';

  // ── SEO (Phase L, step 2 · per-language in Phase M) ───────────────────
  // The home is prerendered (see +page.js), so these tags land in the real
  // static HTML that crawlers and social scrapers read. Absolute URLs use the
  // custom domain (Phase L, step 3). Each language has its own canonical URL;
  // hreflang alternates cross-link them, with x-default on the bare root (the
  // Worker negotiates it). www redirects to the root at Cloudflare.
  const SITE_URL = 'https://hdchart.app';
  const seoTitle = $derived(tr('seo.title'));
  const seoDesc = $derived(tr('seo.description'));
  const canonical = $derived(`${SITE_URL}/${lang}`);
  const ogLocale = $derived(localeMeta(lang).ogLocale);
  // The app plus the FAQ at the foot of the page. No `offers`: a price of 0
  // in a currency said nothing `isAccessibleForFree` doesn't (MKT-6).
  const jsonLd = $derived(
    `<script type="application/ld+json">` +
      JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: 'Human Design Chart',
            url: canonical,
            description: seoDesc,
            applicationCategory: 'LifestyleApplication',
            operatingSystem: 'Web',
            inLanguage: lang,
            isAccessibleForFree: true,
            author: { '@type': 'Person', name: 'Javi G.O.' }
          },
          faqJsonLd(lang)
        ]
      }) +
      `<\/script>`
  );

  // "¿Qué es el Diseño Humano?" under the tagline: unfold the first FAQ answer
  // at the foot of the page and bring it into view (it replaced a modal,
  // 2026-12-17). Without JS the plain #anchor still lands on the question.
  function openWhatIs(e) {
    const el = document.getElementById(WHAT_IS_ID);
    if (!el) return;
    e.preventDefault();
    el.setAttribute('open', '');
    // Focus before scrolling: a focus() during a smooth scroll can cancel it.
    el.querySelector('summary')?.focus({ preventScroll: true });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  let name = $state('');
  let date = $state('');
  let time = $state('');

  // Footer: the donate modal's "send me a message" reaches into the ReportBug
  // component to open it with the suggestion type preselected.
  let reportBug = $state();

  /** @type {{ label: string, latitude: number, longitude: number, timezone: string } | null} */
  let place = $state(null);

  // Remounts CityAutocomplete on form clear (its free-text query is
  // internal state that a null `place` deliberately doesn't wipe).
  let formEpoch = $state(0);

  function clearForm() {
    name = '';
    date = '';
    time = '';
    place = null;
    unknownTime = false;
    sliderVal = 24;
    error = null;
    sessionStorage.removeItem('birthData');
    formEpoch++;
  }

  // From the About modal's "Manifestor" link (no drawer system on the home
  // page): open the author's own chart — a Manifestor — titled orangeman7557,
  // and ask the chart page to open the matching element drawer on arrival.
  function openAuthorChartWithInfo(kind, key) {
    const birth = {
      name: 'Javi G.O.',
      date: '1984-03-13',
      time: '09:30',
      timezone: 'Europe/Madrid',
      latitude: 40.4168,
      longitude: -3.7038,
      placeLabel: 'Madrid, Comunidad de Madrid, España'
    };
    sessionStorage.setItem('birthData', JSON.stringify(birth));
    sessionStorage.setItem('hd:openInfo', `${kind}:${key}`);
    goto(`/${lang}/chart`);
  }

  // "instalar como app" link (top of the home). Chromium → native prompt;
  // iOS Safari → manual "Add to Home Screen" instructions. The link only shows
  // when install.mode is set (see install.svelte.js).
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

  let submitting = $state(false);
  /** @type {string | null} */
  let error = $state(null);

  // Clear a submit error as soon as the user fixes what it complained about.
  // Otherwise "select a city from the list" stayed on screen, in red, next to
  // a field already showing its green confirmation tick, until the next
  // submit — the form looked broken after the user had done the right thing.
  $effect(() => {
    if (date && place) error = null;
  });

  // ── Unknown birth time (Phase 4) ──────────────────────────────────────
  // Checking the box disables manual time entry and reveals a 0-24h
  // slider (half-hour steps). The slider hour is written into `time`, so
  // submitting works unchanged; a live preview shows the resulting type.
  // Checking seeds the slider from any manually entered hour (nearest
  // half-hour); unchecking leaves the slider's hour in the time field.
  let unknownTime = $state(false);
  let sliderVal = $state(24); // half-hours → 12:00
  /** @type {HTMLInputElement | undefined} */
  let timeEl = $state();

  // Toggling "unknown time": when checking the box, seed the slider from the
  // hour already entered (nearest half-hour) BEFORE flipping `unknownTime` —
  // the `time = sliderTime` sync effect below runs the instant `unknownTime`
  // becomes true and would otherwise clobber the entered hour with the
  // slider's default (12:00). `unknownTime` is set manually (not `bind:checked`)
  // so the seed is guaranteed to run first. The hour is read from the state
  // AND from the live input as fallback: the browser's own form restoration
  // (back/forward) can repopulate the field without input events, leaving
  // `time` empty while the field visibly shows an hour (author repro,
  // 2026-07-06). Single-digit hours and trailing seconds are tolerated.
  function toggleUnknownTime(e) {
    const checked = e.currentTarget.checked;
    if (checked) {
      const raw = /^\d{1,2}:\d{2}/.test(time) ? time : timeEl?.value || '';
      const m = /^(\d{1,2}):(\d{2})/.exec(raw);
      if (m) sliderVal = Math.min(47, Number(m[1]) * 2 + Math.round(Number(m[2]) / 30));
    }
    unknownTime = checked;
  }
  /** @type {{ type: string, profile: string, authority: string } | null} */
  let preview = $state(null);
  let previewBusy = $state(false);
  let previewSeq = 0;

  const sliderTime = $derived(
    `${String(Math.floor(sliderVal / 2)).padStart(2, '0')}:${sliderVal % 2 === 0 ? '00' : '30'}`
  );

  // Map of the whole day: which type results from each half-hour. Computed
  // once per date/place (48 chart computations) and rendered as a segmented
  // band over the slider, like classic HD birth-time rectifiers.
  /** @type {{ type: string | null, span: number, from: number }[]} */
  let typeBands = $state([]);
  let bandsBusy = $state(false);
  let bandSeq = 0;

  $effect(() => {
    if (!unknownTime || !place) {
      typeBands = [];
      bandsBusy = false;
      return;
    }
    const d = date;
    const pl = place;
    const seq = ++bandSeq;
    bandsBusy = true;
    typeBands = [];
    (async () => {
      const { slots } = await computeDayRange({ date: d, ...pl });
      if (seq !== bandSeq) return;
      const types = slots.map((x) => x?.type ?? null);
      const bands = [];
      for (let i = 0; i < types.length; i++) {
        const last = bands[bands.length - 1];
        if (last && last.type === types[i]) last.span++;
        else bands.push({ type: types[i], span: 1, from: i });
      }
      typeBands = bands;
      bandsBusy = false;
    })();
  });

  $effect(() => {
    if (unknownTime) time = sliderTime;
  });

  $effect(() => {
    if (!unknownTime || !place) {
      preview = null;
      previewBusy = false;
      return;
    }
    const birth = {
      name: null,
      date,
      time: sliderTime,
      timezone: place.timezone,
      latitude: place.latitude,
      longitude: place.longitude
    };
    const seq = ++previewSeq;
    previewBusy = true;
    const t = setTimeout(async () => {
      try {
        const { type, profile, authority } = await computeChart(birth);
        if (seq === previewSeq) preview = { type, profile, authority };
      } catch {
        if (seq === previewSeq) preview = null;
      } finally {
        if (seq === previewSeq) previewBusy = false;
      }
    }, 150);
    return () => clearTimeout(t);
  });

  function submit(e) {
    e.preventDefault();
    error = null;

    // The DateField segments are `required` (empty blocks natively), but a
    // filled-yet-impossible date (31/02) composes to '' — catch it here.
    if (!date) {
      error = tr('form.errInvalidDate');
      return;
    }

    if (!place) {
      error = tr('form.errNoCity');
      return;
    }

    submitting = true;
    try {
      const birth = {
        name: name.trim() || null,
        date,
        time,
        timezone: place.timezone,
        latitude: place.latitude,
        longitude: place.longitude,
        placeLabel: place.label
      };
      // Only present when true, so charts entered with a known time keep the
      // exact same stored shape as before (and match their saved copies).
      if (unknownTime) birth.timeUnknown = true;
      sessionStorage.setItem('birthData', JSON.stringify(birth));
      // The chart page saves it on arrival (unless already saved).
      sessionStorage.setItem('hd:autosave', '1');
      // A chart created from the form (not a shared-link open or a re-opened
      // saved chart). `notime` additionally flags the unknown-time path.
      track('chart');
      if (unknownTime) track('notime');
      goto(`/${lang}/chart`);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
      submitting = false;
    }
  }

  /** @type {import('$lib/db/charts.js').SavedChart[]} */
  let savedCharts = $state([]);
  /** @type {import('$lib/db/charts.js').SavedComposite[]} */
  let savedComposites = $state([]);
  // Fase 8: which list the saved section shows — individual charts or
  // composites. One label list and one search/filter row serve both.
  /** @type {'ind' | 'comp'} */
  let tab = $state('ind');
  let createOpen = $state(false);
  // COD-3: the cookie backup has no room left (see db/charts.js).
  let backupFull = $state(false);
  const items = $derived(tab === 'ind' ? savedCharts : savedComposites);
  const hasAny = $derived(savedCharts.length > 0 || savedComposites.length > 0);
  // False until the first IndexedDB read ends, so the empty message doesn't flash.
  let listLoaded = $state(false);
  /** @type {string | null} */
  let listError = $state(null);
  /** @type {HTMLInputElement | undefined} */
  let importInput = $state();

  // ── Labels + search (2026-08-09) ──────────────────────────────────────────
  /** @type {import('$lib/db/charts.js').Label[]} global list, in order */
  let labels = $state([]);
  let search = $state('');
  /** true while the filter menu (labels + types) hangs off the funnel button */
  let filterOpen = $state(false);
  /** @type {string[]} label names being filtered on */
  let filterLabels = $state([]);
  /** @type {string[]} type keys being filtered on */
  let filterTypes = $state([]);
  /** chart id whose label menu is open, or null */
  let labelMenuFor = $state(null);
  let labelManagerOpen = $state(false);
  /** inline "new label" field inside the assign menu */
  let menuNewName = $state('');
  /** @type {HTMLInputElement | undefined} */
  let searchInput = $state();

  // Accent- and case-insensitive: "alva" must find "Álvaro".
  const norm = (s) =>
    (s ?? '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const isFiltering = $derived(
    !!search.trim() || filterLabels.length > 0 || filterTypes.length > 0
  );

  // The five HD types, in the community's canonical order (G, MG, P, M, R).
  const TYPE_ORDER = ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector'];
  const typeEntries = $derived(
    TYPE_ORDER.filter((k) => typeLabels[k]).map((k) => ({ key: k, label: typeLabels[k] }))
  );

  // Free text searches what the chip shows: name, type, date, place, labels.
  function matchesText(c, q) {
    const fields = c.a
      ? [c.name, typeLabels[c.type] ?? c.type, c.a.first, c.a.last, c.b.first, c.b.last, ...(c.labels ?? [])]
      : [c.name, typeLabels[c.type] ?? c.type, formatDate(c), cityCountry(c.birth?.placeLabel), ...(c.labels ?? [])];
    return fields.some((v) => norm(v).includes(q));
  }

  // Picked filters add up inside a group and narrow between groups: "Familia or
  // Trabajo" AND "a Generator". The type match is by key, never by its label —
  // a "Generador" filter must not drag the Generadores manifestantes along.
  const filteredCharts = $derived.by(() => {
    const q = norm(search).trim();
    if (!q && !filterLabels.length && !filterTypes.length) return items;
    return items.filter((c) => {
      if (q && !matchesText(c, q)) return false;
      if (filterLabels.length && !(c.labels ?? []).some((n) => filterLabels.includes(n))) return false;
      if (filterTypes.length && !filterTypes.includes(c.type)) return false;
      return true;
    });
  });

  // The chips under the search row, labels first, in the global label order.
  const activeFilters = $derived([
    ...filterLabels.map((name) => ({ kind: 'label', value: name, text: name })),
    ...filterTypes.map((key) => ({ kind: 'type', value: key, text: typeLabels[key] ?? key }))
  ]);

  // Keep the search box from moving while filtering: reserve the list's natural
  // (unfiltered) height so the whole centred block doesn't re-center as rows drop.
  /** @type {HTMLElement | undefined} */
  let listWrap = $state();
  let reservedH = $state(0);
  $effect(() => {
    items.length; // re-measure when the full set (or the tab) changes
    if (!isFiltering && listWrap) reservedH = listWrap.offsetHeight;
  });

  onMount(() => {
    restoreLastBirth();
    restoreHomeState();
    initLists();
    return onBackupFull((full) => (backupFull = full));
  });

  // Back from a chart, the list is as it was left: same tab, same label and
  // type filters (spec, decision 7). The search text is not kept. Session only.
  function restoreHomeState() {
    try {
      const st = JSON.parse(sessionStorage.getItem('hd:home') ?? 'null');
      if (!st) return;
      if (st.tab === 'comp' || st.tab === 'ind') tab = st.tab;
      if (Array.isArray(st.labels)) filterLabels = st.labels.filter((n) => typeof n === 'string');
      if (Array.isArray(st.types)) filterTypes = st.types.filter((k) => TYPE_ORDER.includes(k));
    } catch {
      // ignore malformed storage
    }
  }
  $effect(() => {
    const st = { tab, labels: filterLabels, types: filterTypes };
    try {
      sessionStorage.setItem('hd:home', JSON.stringify(st));
    } catch {
      // storage unavailable — the list simply starts fresh next time
    }
  });

  function setTab(next) {
    if (tab === next) return;
    tab = next;
    labelMenuFor = null;
    filterOpen = false;
  }

  function openComposite(k) {
    sessionStorage.setItem('hd:composite', JSON.stringify({ id: k.id, name: k.name, a: k.a, b: k.b }));
    track('comp');
    goto(`/${lang}/composite`);
  }

  async function onCompositeCreated(id) {
    createOpen = false;
    tab = 'comp';
    await refreshList();
    const k = savedComposites.find((x) => x.id === id);
    if (k) openComposite(k);
  }

  async function initLists() {
    // refreshList runs the cookie-vault restore first (which may bring labels
    // back too); only then does seeding get a chance, and it no-ops unless the
    // table is genuinely untouched.
    await refreshList();
    await seedDefaultLabels(defaultLabels());
    // The cookie-vault restore inside refreshList may have brought labels back,
    // so run the language pass again over whatever is there now.
    syncedLang = null;
    await syncLabels();
  }

  // Switching language is a client-side navigation between /es and /en: the
  // page's load runs again but onMount does not, so the sync hangs off `lang`
  // instead — the labels change with everything else, no reload.
  let syncedLang = null;
  async function syncLabels() {
    if (syncedLang === lang) return;
    syncedLang = lang;
    // A translated label is a rename, so the charts already listed still carry
    // the old word: reload them too.
    if (await syncDefaultLabels(defaultLabels(), defaultLabelsByLocale())) await refreshList();
    await refreshLabels();
    // A seeded label translated by that sync is a rename, so a filter holding
    // the old word would match nothing: drop the names that no longer exist.
    const known = new Set(labels.map((l) => l.name));
    filterLabels = filterLabels.filter(
      (n) => known.has(n) || [...savedCharts, ...savedComposites].some((c) => (c.labels ?? []).includes(n))
    );
  }
  $effect(() => {
    lang;
    syncLabels();
  });

  // The seeded labels ("Familia", "Trabajo"…) are UI text, so they follow the
  // app's language — this runs on every load, which is also every language
  // switch (the language lives in the URL, so the home remounts). A label the
  // user writes, or renames, is their word and is never touched: the DB layer
  // decides, from the `def` key each seeded row carries.
  const defaultLabels = () =>
    Object.entries(tr('labels.defaults') ?? {}).map(([key, name]) => ({ key, name }));
  const defaultLabelsByLocale = () =>
    Object.fromEntries(LOCALES.map((l) => [l.code, t('labels.defaults', null, l.code) ?? {}]));

  async function refreshLabels() {
    try {
      labels = await listLabels();
    } catch {
      // leave the previous list; the manage modal surfaces real failures
    }
  }

  function clearSearch() {
    search = '';
    searchInput?.blur();
  }

  // The funnel button owns the filter menu; the field is plain text again.
  function toggleFilterMenu() {
    filterOpen = !filterOpen;
    labelMenuFor = null;
  }

  // Every entry point into the filter goes through these two, so a label tapped
  // on a chart row and one ticked in the menu do exactly the same thing.
  function toggleLabelFilter(name) {
    const next = filterLabels.includes(name)
      ? filterLabels.filter((n) => n !== name)
      : [...filterLabels, name];
    // Chips read in the global label order, whatever order they were picked in;
    // a name only an imported chart carries goes last.
    const order = labels.map((l) => l.name);
    filterLabels = [...order.filter((n) => next.includes(n)), ...next.filter((n) => !order.includes(n))];
  }

  function toggleTypeFilter(key) {
    filterTypes = filterTypes.includes(key)
      ? filterTypes.filter((k) => k !== key)
      : TYPE_ORDER.filter((k) => k === key || filterTypes.includes(k));
  }

  const removeFilter = (f) =>
    f.kind === 'label' ? toggleLabelFilter(f.value) : toggleTypeFilter(f.value);

  function onFilterKey(e, kind, value) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (kind === 'label') toggleLabelFilter(value);
      else toggleTypeFilter(value);
    }
  }

  function onSearchKeydown(e) {
    if (e.key === 'Escape') clearSearch();
  }

  // Labels in the global order, restricted to those assigned to this chart
  // (plus any name not in the global list — e.g. imported — appended).
  function assignedNames(c) {
    const set = new Set(c.labels ?? []);
    const ordered = labels.filter((l) => set.has(l.name)).map((l) => l.name);
    for (const n of c.labels ?? []) if (!ordered.includes(n)) ordered.push(n);
    return ordered;
  }

  const isAssigned = (c, name) => (c.labels ?? []).includes(name);

  function toggleLabelMenu(id) {
    labelMenuFor = labelMenuFor === id ? null : id;
    menuNewName = '';
    filterOpen = false;
  }

  // The menu stays open while labels are ticked, so several can be set in one
  // go; it closes on the button again, or on a click outside (author request
  // 2026-08-24, reversing the close-on-pick of aug 2026).
  async function toggleLabel(c, name) {
    const cur = c.labels ?? [];
    const next = cur.includes(name) ? cur.filter((n) => n !== name) : [...cur, name];
    c.labels = next;
    if (c.a) {
      savedComposites = [...savedComposites];
      await setCompositeLabels(c.id, next);
    } else {
      savedCharts = [...savedCharts];
      await setChartLabels(c.id, next);
    }
  }

  // Create a label from the inline field at the bottom of the assign menu, then
  // assign it to this chart. The menu stays open, like any other assignment.
  async function createFromMenu(c) {
    const res = await createLabel(menuNewName);
    if ('error' in res) {
      if (res.error === 'duplicate') await dialog.alert({ message: tr('labels.duplicate') });
      return;
    }
    const name = menuNewName.trim();
    menuNewName = '';
    await refreshLabels();
    await toggleLabel(c, name);
  }

  function openManager() {
    labelMenuFor = null;
    labelManagerOpen = true;
  }

  async function onLabelsChanged() {
    // A rename/delete rewrites chart labels, so reload both lists.
    await refreshLabels();
    await refreshList();
  }

  // Coming back from the chart page, the form keeps the data of the last
  // chart that was on screen.
  function restoreLastBirth() {
    try {
      const b = JSON.parse(sessionStorage.getItem('birthData'));
      if (!b?.date) return;
      name = b.name ?? '';
      date = b.date;
      time = b.time ?? '';
      // Back from an unknown-time chart: reopen the slider at the hour used.
      // sliderVal goes first — the `time = sliderTime` effect fires as soon as
      // unknownTime flips and would otherwise reset the hour to 12:00.
      const m = /^(\d{1,2}):(\d{2})/.exec(time);
      if (b.timeUnknown && m) {
        sliderVal = Math.min(47, Number(m[1]) * 2 + Math.round(Number(m[2]) / 30));
        unknownTime = true;
      }
      if (b.placeLabel && b.timezone) {
        place = {
          label: b.placeLabel,
          latitude: b.latitude,
          longitude: b.longitude,
          timezone: b.timezone
        };
      }
    } catch {
      // ignore malformed storage
    }
  }

  // Back from a chart or a composite (their ← arrow sets the flag): land on the
  // saved list, not the top of the form. afterNavigate, not onMount, because
  // the router resets the scroll after mounting; the list must have loaded so
  // the section sits at its final height.
  let scrollToSaved = $state(false);
  /** @type {HTMLElement | undefined} */
  let savedSection = $state();
  afterNavigate(() => {
    try {
      if (sessionStorage.getItem('hd:toSaved')) {
        sessionStorage.removeItem('hd:toSaved');
        scrollToSaved = true;
      }
    } catch {}
  });
  $effect(() => {
    if (!scrollToSaved || !listLoaded || !savedSection) return;
    scrollToSaved = false;
    tick().then(() => savedSection?.scrollIntoView({ block: 'start' }));
  });

  async function refreshList() {
    try {
      // If the browser purged the local DB, the cookie-vault restore must
      // land before listing (charts.js) — a no-op after the first await.
      await ensureBackupRestored();
      savedCharts = await listCharts();
      savedComposites = await listComposites();
      backfillTypes();
      backfillComposites();
    } catch (e) {
      listError = e instanceof Error ? e.message : String(e);
    } finally {
      listLoaded = true;
    }
  }

  // Charts saved before 3.E (or imported without it) lack the denormalised
  // type — compute it once and persist it.
  async function backfillTypes() {
    for (const c of savedCharts) {
      if (c.type) continue;
      try {
        const { type } = await computeChart(c.birth);
        await setChartType(c.id, type);
        c.type = type;
      } catch {
        // leave untyped; the chart page will surface any real data problem
      }
    }
  }

  // Composites saved without their denormalised pair type / theme /
  // definition, or with a typed title from before titles became «A + B».
  async function backfillComposites() {
    for (const k of savedComposites) {
      const title = compositeTitle(k.a, k.b);
      if (k.name !== title) {
        await setCompositeMeta(k.id, { name: title });
        k.name = title;
      }
      if (k.type && k.theme && k.definition) continue;
      try {
        const [ca, cb] = await Promise.all([computeChart(k.a.birth), computeChart(k.b.birth)]);
        const { type, theme, definition } = computeComposite(ca, cb);
        await setCompositeMeta(k.id, { type, theme, definition });
        k.type = type;
        k.theme = theme;
        k.definition = definition;
      } catch {
        // leave as is; the composite page surfaces any real data problem
      }
    }
    savedComposites = [...savedComposites];
  }

  // Drag & drop reordering (HTML5 DnD; list order persisted on drop).
  /** @type {number | null} */
  let dragIndex = $state(null);

  function dragStart(i) {
    dragIndex = i;
  }
  function dragOver(e, i) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === i) return;
    const arr = [...items];
    const [moved] = arr.splice(dragIndex, 1);
    arr.splice(i, 0, moved);
    if (tab === 'ind') savedCharts = arr;
    else savedComposites = arr;
    dragIndex = i;
  }
  async function dragEnd() {
    if (dragIndex === null) return;
    dragIndex = null;
    if (tab === 'ind') await reorderCharts(savedCharts.map((c) => c.id));
    else await reorderComposites(savedComposites.map((c) => c.id));
  }

  function openSaved(c) {
    if (c.a) return openComposite(c);
    // The saved (possibly renamed) chart name wins over whatever name was
    // typed in the form before saving.
    sessionStorage.setItem('birthData', JSON.stringify({ ...c.birth, name: c.name }));
    goto(`/${lang}/chart`);
  }

  // A composite's title is «A + B»: its pencil edits the two first names.
  /** @type {any} */
  let namesFor = $state(null);
  /** @param {{ a: string, b: string, swap: boolean }} patch */
  async function saveCompositeNames({ a, b, swap }) {
    const k = namesFor;
    namesFor = null;
    if (!k) return;
    await updateCompositeNames(k.id, { a: { first: a, last: '' }, b: { first: b, last: '' }, swap });
    await refreshList();
  }

  async function renameSaved(c) {
    if (c.a) {
      namesFor = c;
      return;
    }
    const name = await dialog.prompt({
      title: tr('dialog.rename.title'),
      defaultValue: c.name,
      placeholder: tr('dialog.rename.placeholder'),
      confirmLabel: tr('dialog.rename.confirm')
    });
    if (name === null || !name.trim()) return;
    await renameChart(c.id, name.trim());
    await refreshList();
  }

  async function deleteSaved(c) {
    const ok = await dialog.confirm({
      title: tr('dialog.delete.title'),
      message: c.a ? tr('composite.deleteMessage', { name: c.name }) : tr('dialog.delete.message', { name: c.name }),
      confirmLabel: tr('dialog.delete.confirm'),
      danger: true
    });
    if (!ok) return;
    if (c.a) await deleteComposite(c.id);
    else await deleteChart(c.id);
    await refreshList();
  }

  // Backups are JSON *inside a .txt* (aug 2026). Chromium's Web Share checks
  // both the file extension and the MIME type against allowlists, and neither
  // ".json" nor "application/json" is on them — so a .json backup can't be sent
  // through a share sheet at all, while ".txt" + "text/plain" (declared exactly
  // like that, no charset suffix) passes everywhere. Same bytes either way, so
  // download and send share one file; import still accepts the old .json.
  async function backupFile() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const name = `hdchart-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.txt`;
    return new File([await exportCharts()], name, { type: 'text/plain' });
  }

  function downloadFile(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function doExport() {
    downloadFile(await backupFile());
  }

  // "Send the charts": hands the backup to the OS share sheet, where mail apps
  // sit alongside everything else — a backup by email without any mail plumbing
  // on our side. The subject/body travel as share title/text; whether the
  // receiving app uses them is its call. No share sheet (desktop Firefox) or a
  // refused file falls back to the plain download.
  async function doSend() {
    listError = null;
    const file = await backupFile();
    if (!navigator.canShare?.({ files: [file] })) {
      downloadFile(file);
      return;
    }
    try {
      await navigator.share({
        files: [file],
        title: tr('saved.sendSubject'),
        text: tr('saved.sendBody')
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        listError = tr('saved.errSend', { msg: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  async function doImport(e) {
    listError = null;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { imported, duplicates, invalid } = await importCharts(await file.text());
      await refreshList();
      const parts = [tr('dialog.importImported', { n: imported })];
      if (duplicates) parts.push(tr('dialog.importDuplicates', { n: duplicates }));
      if (invalid) parts.push(tr('dialog.importInvalid', { n: invalid }));
      await dialog.alert({ message: parts.join(' ') });
    } catch (err) {
      listError =
        err?.code === 'BAD_FORMAT'
          ? tr('dialog.importBadFormat')
          : err instanceof Error
            ? err.message
            : String(err);
    } finally {
      e.target.value = '';
    }
  }

  // A saved chart's row must stay on ONE line (author request 2026-08-24).
  // The type gives way first — "Generador" → "Gen." — and only if the name is
  // still too long does CSS clip it with an ellipsis. The widths are measured
  // on a canvas rather than by rendering and re-measuring, so changing the
  // label can't feed back into the measurement. The search keeps matching the
  // full words: it reads the chart, not the row.
  /** @type {{ name: string, type: string, gap: number } | null} */
  let rowFont = $state(null);
  let nameBoxW = $state(0);
  /** @type {CanvasRenderingContext2D | null} */
  let textCanvas = null;

  function textWidth(text, font) {
    textCanvas ??= document.createElement('canvas').getContext('2d');
    if (!textCanvas) return 0;
    textCanvas.font = font;
    return textCanvas.measureText(text ?? '').width;
  }

  /** Action on the name row: the first one to mount publishes the two fonts
   *  (name and type) and the gap between them — every row shares them. */
  function rowMetrics(node) {
    if (rowFont) return;
    const font = (el) => {
      const cs = getComputedStyle(el);
      return `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    };
    const type = node.querySelector('.chart-type');
    rowFont = {
      name: font(node),
      type: type ? font(type) : font(node),
      gap: parseFloat(getComputedStyle(node).columnGap) || 0
    };
  }

  // The type now carries an icon (11px + its 0.22rem gap), which the name row
  // has to pay for before deciding whether the long label still fits.
  const TYPE_ICON_W = 15;

  function rowType(c) {
    const full = typeLabels[c.type] ?? c.type;
    if (!c.type || !rowFont || !nameBoxW) return full;
    const short = tr('types.short.' + c.type);
    if (!short || short === full) return full;
    const wide =
      textWidth(c.name, rowFont.name) + rowFont.gap + TYPE_ICON_W + textWidth(full, rowFont.type) >
      nameBoxW;
    return wide ? short : full;
  }

  // Every row in the list is the same height, so the cards — and the buttons
  // that stretch with them — never come in two sizes (author, 2026-08-24). The
  // tall height fits three lines; a card without labels centres its two inside
  // it. The list only pays for the third line when some chart actually has
  // labels, so a list with none stays as compact as it was. Both tabs share the
  // decision, so a composite card is as tall as an individual one and doesn't
  // grow when it gets its first label (author, 2026-12-16).
  const anyLabels = $derived(
    [...savedCharts, ...savedComposites].some((c) => (c.labels ?? []).length > 0)
  );

  // Same date shape as the chart subtitle ("13/03/1984, 09:30").
  function formatDate(c) {
    const [y, m, d] = (c.birth?.date ?? '').split('-');
    const date = d ? `${d}/${m}/${y}` : (c.birth?.date ?? '');
    const t = c.birth?.time ?? '';
    return [date, t].filter(Boolean).join(', ');
  }

  // Touch has no hover, so there a tap toggles the tooltip via the global
  // .tip-open class (see app.css). Buttons are excluded: on them the tap
  // already runs the action and the tooltip would linger on top of it.
  function tipTap(e) {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const el = touch ? e.target.closest('[data-tip]:not(button)') : null;
    for (const open of document.querySelectorAll('.tip-open')) {
      if (open !== el) open.classList.remove('tip-open');
    }
    el?.classList.toggle('tip-open');
  }
</script>

<svelte:window onclick={tipTap} />

<svelte:head>
  <title>{seoTitle}</title>
  <meta name="description" content={seoDesc} />
  <link rel="canonical" href={canonical} />
  {#each LOCALES as l}
    <link rel="alternate" hreflang={l.htmlLang} href="{SITE_URL}/{l.code}" />
  {/each}
  <link rel="alternate" hreflang="x-default" href={SITE_URL} />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Human Design Chart" />
  <meta property="og:title" content={seoTitle} />
  <meta property="og:description" content={seoDesc} />
  <meta property="og:url" content={canonical} />
  <meta property="og:image" content="{SITE_URL}/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Human Design Chart" />
  <meta property="og:locale" content={ogLocale} />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={seoTitle} />
  <meta name="twitter:description" content={seoDesc} />
  <meta name="twitter:image" content="{SITE_URL}/og-image.png" />

  {@html jsonLd}
</svelte:head>

<main>
  <header>
    <div class="brand">
      <h1>HD Chart</h1>
      <!-- The app icon doubles as the "instalar como app" affordance. -->
      <button class="app-icon" type="button" onclick={onInstallClick} aria-label={tr('install.aria')} title={tr('install.aria')}>
        <img src="/favicon.svg" alt="" width="28" height="28" />
      </button>
    </div>
    <p class="tagline">{tr('home.tagline')} <span class="tagline-more">{tr('home.taglineMore')}</span></p>
    <div class="what-hd">
      <a class="what-link" href="#{WHAT_IS_ID}" onclick={openWhatIs}>{tr('whatHd.link')}</a>
    </div>
  </header>

  <form onsubmit={submit}>
    <label>
      <span>{tr('form.name')}</span>
      <input type="text" bind:value={name} maxlength="40" autocomplete="off" use:selectOnFocus />
    </label>

    <!-- Own day/month/year entry (DateField) instead of the native date
         input: Android's picker leads with a ~100-year scroll, and a birth
         date is typed, not picked. -->
    <div class="field">
      <span class="field-head"><span>{tr('form.birthDate')}</span></span>
      <!-- {#key}: same pattern as CityAutocomplete — half-typed segments
           compose to the same '' as a cleared value, so clearing the form
           remounts the field instead of trying to signal it. -->
      {#key formEpoch}
        <DateField bind:value={date} />
      {/key}
    </div>

    <label>
      <span>{tr('form.birthPlace')}</span>
      {#key formEpoch}
        <CityAutocomplete bind:value={place} />
      {/key}
    </label>

    <div class="field">
      <span class="field-head">
        <span>{tr('form.birthTime')}</span>
      </span>
      {#if !unknownTime}
        <span class="dtwrap">
          <input type="time" bind:this={timeEl} bind:value={time} required aria-label={tr('form.birthTime')} />
          <span class="dt-value" class:muted={!time} aria-hidden="true">{time || '--:--'}</span>
        </span>
      {:else}
        <div class="slider-block">
          <p class="slider-hint">{tr('form.approxHint')}</p>
          <input
            type="range"
            min="0"
            max="47"
            step="1"
            bind:value={sliderVal}
            aria-label={tr('form.estimatedHour')}
          />
          {#if typeBands.length}
            <div class="bands" aria-hidden="true">
              {#each typeBands as b}
                {@const label = typeLabels[b.type] ?? '—'}
                {@const fits = label.length <= b.span * 1.3}
                <span
                  class="band"
                  class:active={sliderVal >= b.from && sliderVal < b.from + b.span}
                  style={`flex-grow:${b.span}`}
                  data-tip={fits ? undefined : label}
                >{fits ? label : b.type ? tr('types.abbr.' + b.type) : ''}</span>
              {/each}
            </div>
          {:else if bandsBusy}
            <p class="bands-busy">{tr('form.calcTypesBusy')}</p>
          {/if}
          <div class="slider-scale" aria-hidden="true">
            <span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span>
          </div>
          <div class="slider-info">
            <span class="slider-time">{sliderTime}</span>
            <span class="slider-type">
              {#if !place}
                {tr('form.selectCity')}
              {:else if previewBusy}
                …
              {:else}
                {#if preview}
                  {typeLabels[preview.type] ?? preview.type} · {preview.profile} · {authorityLabels[preview.authority] ?? preview.authority}
                {:else}
                  —
                {/if}
              {/if}
            </span>
          </div>
        </div>
      {/if}
      <label class="check">
        <input type="checkbox" checked={unknownTime} onchange={toggleUnknownTime} />
        {tr('form.unknownTime')}
      </label>
    </div>

    {#if error}
      <p class="error">{error}</p>
    {/if}

    <button type="submit" disabled={submitting}>
      {submitting ? tr('form.calculating') : tr('form.calculate')}
    </button>

    <!-- onclickcapture: direct listener, also usable when the page is
         driven programmatically (delegated handlers need trusted events). -->
    <button type="button" class="clear-link" onclickcapture={clearForm}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
      </svg>
      {tr('form.clearForm')}
    </button>
  </form>

  {#snippet tagIcon(size, filled = false)}
    <svg class="tag-ic" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <g transform="translate(24,0) scale(-1,1)">
        <path d="M3 6v5.172a2 2 0 0 0 .586 1.414l7.71 7.71a2.41 2.41 0 0 0 3.408 0l5.592-5.592a2.41 2.41 0 0 0 0-3.408l-7.71-7.71A2 2 0 0 0 11.172 3H6a3 3 0 0 0-3 3z" />
        {#if !filled}<circle cx="7.5" cy="7.5" r="1.2" />{/if}
      </g>
    </svg>
  {/snippet}

  {#snippet personIcon(size, filled = false)}
    <svg class="person-ic" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
    </svg>
  {/snippet}

  <!-- Fase 8: the type icon is a hexagon (two for a pair's type); the person
       icon now means "individual chart" (the tabs). -->
  {#snippet hexIcon(size, filled = false)}
    <svg class="person-ic" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
      <polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5" />
    </svg>
  {/snippet}

  {#snippet hex2Icon(size, filled = false)}
    <svg class="person-ic" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} fill-opacity={filled ? 0.55 : 0} stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
      <polygon points="9.5,5 15.6,8.5 15.6,15.5 9.5,19 3.4,15.5 3.4,8.5" />
      <polygon points="14.5,5 20.6,8.5 20.6,15.5 14.5,19 8.4,15.5 8.4,8.5" />
    </svg>
  {/snippet}

  {#snippet themeIcon(size)}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />
    </svg>
  {/snippet}

  {#snippet peopleIcon(size)}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1" />
      <path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8" /><path d="M18 14.2a5 5 0 0 1 3.5 4.8v1" />
    </svg>
  {/snippet}

  {#snippet typeIcon(size, filled = false)}
    {#if tab === 'comp'}{@render hex2Icon(size, filled)}{:else}{@render hexIcon(size, filled)}{/if}
  {/snippet}

  {#snippet funnelIcon(size, filled = false)}
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 4H3l7.2 8.5V19l3.6 1.8v-8.3L21 4z" />
    </svg>
  {/snippet}

  {#snippet gearIcon(size)}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  {/snippet}

  <section class="saved" bind:this={savedSection}>
    <div class="saved-head">
      <h2>{tr('saved.heading')}</h2>
      {#if hasAny}
        <div class="head-tools">
          <label class="search">
            <svg class="search-ic" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input
              bind:this={searchInput}
              class:has-value={search}
              type="text"
              bind:value={search}
              aria-label={tr('saved.searchAria')}
              onkeydown={onSearchKeydown}
            />
            {#if search}
              <button type="button" class="search-clear" onmousedown={(e) => e.preventDefault()} onclick={clearSearch} aria-label={tr('saved.searchClear')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
              </button>
            {/if}
          </label>
          {#if labels.length || typeEntries.length}
            <div class="filter-wrap">
              <button
                type="button"
                class="filter-btn"
                class:open={filterOpen}
                class:active={activeFilters.length > 0}
                onclick={toggleFilterMenu}
                aria-label={tr('saved.filterAria')}
                aria-haspopup="true"
                aria-expanded={filterOpen}
              >
                {@render funnelIcon(14, activeFilters.length > 0)}
              </button>

              {#if filterOpen}
                <div class="filter-dd" role="menu">
                  {#if labels.length}
                    <div class="dd-head-row">
                      <span class="dd-head">{tr('saved.searchLabels')}</span>
                      <button type="button" class="dd-gear" onclick={openManager} aria-label={tr('labels.managerAria')}>
                        {@render gearIcon(13)}
                      </button>
                    </div>
                    {#each labels as l}
                      <button
                        type="button"
                        class="lm-item"
                        class:sel={filterLabels.includes(l.name)}
                        role="menuitemcheckbox"
                        aria-checked={filterLabels.includes(l.name)}
                        onclick={() => toggleLabelFilter(l.name)}
                      >
                        {@render tagIcon(14, filterLabels.includes(l.name))}
                        <span class="lm-name">{l.name}</span>
                      </button>
                    {/each}
                  {/if}
                  {#if typeEntries.length}
                    {#if labels.length}<div class="dd-sep"></div>{/if}
                    <div class="dd-head">{tr('saved.searchTypes')}</div>
                    {#each typeEntries as ty}
                      <button
                        type="button"
                        class="lm-item"
                        class:sel={filterTypes.includes(ty.key)}
                        role="menuitemcheckbox"
                        aria-checked={filterTypes.includes(ty.key)}
                        onclick={() => toggleTypeFilter(ty.key)}
                      >
                        {@render typeIcon(14, filterTypes.includes(ty.key))}
                        <span class="lm-name">{ty.label}</span>
                      </button>
                    {/each}
                  {/if}
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </div>

    {#if listLoaded}
      <!-- Browser-style tabs on their own row (2026-12-11), so the heading row
           keeps room for the title and a wider search field. Shown even with
           both lists empty (2026-12-18): a remembered 'comp' tab otherwise
           left no way back to the individual list. -->
      <div class="tabs" role="tablist">
        <button type="button" role="tab" class:on={tab === 'ind'} aria-selected={tab === 'ind'} onclick={() => setTab('ind')}>
          {@render personIcon(15)}<span>{tr('composite.tabInd')}</span>
        </button>
        <button type="button" role="tab" class:on={tab === 'comp'} aria-selected={tab === 'comp'} onclick={() => setTab('comp')}>
          {@render peopleIcon(16)}<span>{tr('composite.tabComp')}</span>
        </button>
      </div>
    {/if}


    {#if activeFilters.length}
      <div class="filter-chips">
        {#each activeFilters as f (f.kind + f.value)}
          <span class="filter-chip">
            {#if f.kind === 'label'}{@render tagIcon(11, true)}{:else}{@render typeIcon(11, true)}{/if}
            <span class="filter-chip-text">{f.text}</span>
            <button
              type="button"
              class="filter-chip-x"
              onclick={() => removeFilter(f)}
              aria-label={tr('saved.filterRemove', { name: f.text })}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
            </button>
          </span>
        {/each}
      </div>
    {/if}

    {#if listError}
      <p class="error">{listError}</p>
    {/if}

    <div class="list-wrap" bind:this={listWrap} style:min-height={isFiltering ? reservedH + 'px' : null}>
    {#if items.length === 0}
      {#if listLoaded}<p class="empty">{tab === 'comp' ? tr('composite.empty') : tr('saved.empty')}</p>{/if}
    {:else if filteredCharts.length === 0}
      <p class="empty">{tab === 'comp' ? tr('composite.noMatches') : tr('saved.noMatches')}</p>
    {:else}
      <ul class:labelled={anyLabels}>
        {#each filteredCharts as c, i (c.id)}
          <li
            draggable={!isFiltering}
            class:dragging={dragIndex === i}
            ondragstart={() => dragStart(i)}
            ondragover={(e) => dragOver(e, i)}
            ondragend={dragEnd}
          >
            <span class="drag" aria-hidden="true">⠿</span>
            <div class="chart-card">
              <button class="chart-open" onclick={() => openSaved(c)}>
                <span class="chart-name" use:rowMetrics bind:clientWidth={nameBoxW}>
                  <span class="chart-name-text">{c.name}</span>
                  {#if c.type && !c.a}
                    <!-- Inside the open-chart button on purpose: the row's type
                         is a filter shortcut, exactly like its labels, so the
                         click stops here instead of opening the chart. -->
                    <span
                      class="chart-type"
                      class:on={filterTypes.includes(c.type)}
                      role="button"
                      tabindex="0"
                      onclick={(e) => { e.stopPropagation(); toggleTypeFilter(c.type); }}
                      onkeydown={(e) => { e.stopPropagation(); onFilterKey(e, 'type', c.type); }}
                    >{@render hexIcon(11, filterTypes.includes(c.type))}<span class="chart-type-text">{rowType(c)}</span></span>
                  {/if}
                </span>
                {#if c.a}
                  <!-- Composite row, line 2: the connection theme and the
                       composite definition (author, 2026-12-16: no type). -->
                  <span class="chart-meta comp-meta">
                    {#if c.theme}
                      {@const [def, open] = c.theme.split('-')}
                      <span class="comp-theme" data-tip={tr('composite.themeTip', { defined: def, open })}>{@render themeIcon(11)}{c.theme}</span>
                    {/if}
                    {#if c.theme && c.definition}<span class="comp-sep" aria-hidden="true">·</span>{/if}
                    {#if c.definition}
                      <span class="comp-def">{tr(`composite.defShort.${c.definition}`)}</span>
                    {/if}
                  </span>
                {:else}
                  <span class="chart-meta">{formatDate(c)} · {cityCountry(c.birth?.placeLabel)}</span>
                {/if}
              </button>
              {#if assignedNames(c).length}
                <div class="chart-labels">
                  {@render tagIcon(12)}
                  <span class="chart-labels-text">{#each assignedNames(c) as n, li}<span class="chip-label" class:on={filterLabels.includes(n)} role="button" tabindex="0" onclick={() => toggleLabelFilter(n)} onkeydown={(e) => onFilterKey(e, 'label', n)}>{n}</span>{#if li < assignedNames(c).length - 1}{', '}{/if}{/each}</span>
                </div>
              {/if}
            </div>
            <div class="actions">
              <button class="icon half edit" onclick={() => renameSaved(c)} aria-label={tr('saved.rename')}><PencilIcon /></button>
              <button
                class="icon half labels-btn"
                class:on={labelMenuFor === c.id}
                onclick={() => toggleLabelMenu(c.id)}
                aria-label={tr('saved.labelsAria')}
                aria-haspopup="true"
                aria-expanded={labelMenuFor === c.id}
              >
                {@render tagIcon(13, assignedNames(c).length > 0)}
              </button>
              <button class="icon del" onclick={() => deleteSaved(c)} aria-label={tr('saved.delete')}>✕</button>

              {#if labelMenuFor === c.id}
                <div class="label-menu" role="menu">
                  <div class="dd-head-row">
                    <span class="dd-head">{tr('saved.searchLabels')}</span>
                    <button type="button" class="dd-gear" onclick={openManager} aria-label={tr('labels.managerAria')}>
                      {@render gearIcon(14)}
                    </button>
                  </div>
                  {#each labels as l}
                    <button
                      type="button"
                      class="lm-item"
                      class:sel={isAssigned(c, l.name)}
                      role="menuitemcheckbox"
                      aria-checked={isAssigned(c, l.name)}
                      onclick={() => toggleLabel(c, l.name)}
                    >
                      {@render tagIcon(14, isAssigned(c, l.name))}
                      <span class="lm-name">{l.name}</span>
                    </button>
                  {/each}
                  <div class="dd-sep"></div>
                  <form class="lm-add" onsubmit={(e) => { e.preventDefault(); createFromMenu(c); }}>
                    <input
                      bind:value={menuNewName}
                      type="text"
                      maxlength="40"
                      placeholder={tr('labels.newPlaceholder')}
                      aria-label={tr('labels.newPlaceholder')}
                    />
                    <button type="button" class="lm-add-btn" onclick={() => createFromMenu(c)} aria-label={tr('labels.add')}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    </button>
                  </form>
                </div>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {/if}
    </div>

    {#if tab === 'comp'}
      <!-- Laid out like a saved row (an invisible handle and actions column),
           so the button lines up with the cards and is exactly as wide. -->
      <div class="comp-create-row">
        <span class="drag" aria-hidden="true" style:visibility="hidden">⠿</span>
        <button type="button" class="comp-create" onclick={() => (createOpen = true)} disabled={savedCharts.length < 2}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          {tr('composite.create')}
        </button>
        <span class="actions-spacer" aria-hidden="true"></span>
      </div>
      {#if savedCharts.length < 2}<p class="comp-need">{tr('composite.needTwo')}</p>{/if}
    {/if}

    {#if backupFull}
      <p class="backup-full">⚠ {tr('composite.backupFull')}</p>
    {/if}

    <div class="saved-foot">
      <div class="local-note">
        <p>{tr('saved.localNote')} <StorageInfo /></p>
      </div>
      <div class="io">
        <button
          class="io-btn"
          onclick={doExport}
          disabled={!hasAny}
          data-tip={tr('saved.export')}
          aria-label={tr('saved.export')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3v12" /><path d="m8 11 4 4 4-4" /><path d="M4 21h16" />
          </svg>
        </button>
        <button
          class="io-btn"
          onclick={() => importInput?.click()}
          data-tip={tr('saved.import')}
          aria-label={tr('saved.import')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 15V3" /><path d="m8 7 4-4 4 4" /><path d="M4 21h16" />
          </svg>
        </button>
        <button
          class="io-btn"
          onclick={doSend}
          disabled={!hasAny}
          data-tip={tr('saved.send')}
          aria-label={tr('saved.send')}
        >
          <!-- The plane's mass sits up and to the right of the 24×24 box's
               centre, so squared in the button it reads as off-centre. The
               group re-centres it on its own centroid and shrinks it 10% to
               fit (stroke bumped to 2.2 so it keeps the siblings' weight). -->
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <g transform="translate(12 12) scale(0.92) translate(-12.9 -11.1)" stroke-width="2.2">
              <path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4Z" />
            </g>
          </svg>
        </button>
        <input
          type="file"
          accept="text/plain,.txt,application/json,.json"
          bind:this={importInput}
          onchange={doImport}
          hidden
        />
      </div>
    </div>
  </section>

  {#if labelMenuFor !== null || filterOpen}
    <div class="menu-scrim" role="presentation" onclick={() => { labelMenuFor = null; filterOpen = false; }}></div>
  {/if}

  {#if labelManagerOpen}
    <LabelManager {labels} onClose={() => (labelManagerOpen = false)} onChanged={onLabelsChanged} />
  {/if}
  {#if createOpen}
    <CompositeCreate charts={savedCharts} {typeLabels} onClose={() => (createOpen = false)} onCreated={onCompositeCreated} />
  {/if}
  {#if namesFor}
    <CompositeNames a={namesFor.a.first} b={namesFor.b.first} onSave={saveCompositeNames} onClose={() => (namesFor = null)} />
  {/if}

  <HomeFaq {lang} />

  <footer>
    {#if install.mode}
      <div class="foot-install">
        <button class="install-link" type="button" onclick={onInstallClick}>{tr('install.link')}</button>
      </div>
    {/if}
    <div class="foot-line">
      <ReportBug bind:this={reportBug} version={version} />
      <span aria-hidden="true">·</span>
      <a class="foot-link" href={`/${lang}/privacy`}>{tr('footer.privacy')}</a>
      <span aria-hidden="true">·</span>
      <About version={version} onElement={openAuthorChartWithInfo} onMessage={() => reportBug?.openWith('sugerencia')} />
    </div>
  </footer>
</main>

<style>
  main {
    position: relative;
    max-width: 460px;
    margin: 0 auto;
    /* 1.75rem side air (author request 2026-07-03): fields and CTA breathe
       instead of running near the phone edge; only visible below max-width. */
    padding: 3rem 1.75rem 4rem;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  header {
    text-align: center;
    margin-bottom: 2.5rem;
  }
  /* Title + app icon on one centred row. */
  .brand {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    margin-bottom: 0.4rem;
  }
  h1 {
    font-size: clamp(1.6rem, 5vw, 2rem);
    font-weight: 500;
    margin: 0;
    letter-spacing: -0.01em;
  }
  .app-icon {
    display: inline-flex;
    align-items: center;
    padding: 0;
    background: none;
    border: none;
    cursor: pointer;
    line-height: 0;
    border-radius: 7px;
  }
  .app-icon img {
    width: 1.7rem;
    height: 1.7rem;
    display: block;
    /* A subtle frame so the icon reads as an app tile (its own background is
       the page colour, so without a border it looks like a floating glyph). */
    border: 1px solid var(--border);
    border-radius: 7px;
  }
  .app-icon:hover img {
    border-color: var(--accent);
  }
  .tagline {
    color: var(--text-muted);
    margin: 0;
    font-size: 0.9rem;
  }
  /* The promise goes on its own line, under what you came to do. */
  .tagline-more {
    display: block;
  }
  .what-hd {
    text-align: center;
    /* Hugs the tagline — reads as a line break under it, not a new paragraph. */
    margin-top: 0.15rem;
    /* Same size as the tagline; 0.8rem on mobile below. */
    font-size: 0.9rem;
  }
  /* Entry point in the accent (author, 2026-12-17): set apart from the two
     tagline sentences above and clearly clickable, without shouting. */
  .what-link {
    position: relative;
    display: inline-block;
    padding: 0.2rem 0.4rem;
    color: var(--accent);
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition: text-decoration-color 0.15s ease, color 0.15s ease;
  }
  /* Invisible touch area (UX-3): 12px above and below the line. */
  .what-link::after {
    content: '';
    position: absolute;
    inset: -12px 0;
  }
  .what-link:hover,
  .what-link:focus-visible {
    color: #e6bd72;
    text-decoration-color: currentColor;
    outline: none;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    min-width: 0;
  }
  label span {
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.72rem;
  }
  input {
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text);
    padding: 0.7rem 0.85rem;
    border-radius: var(--radius);
    font-size: 1rem;
    font-family: inherit;
    color-scheme: dark;
  }
  input:focus {
    outline: none;
    border-color: var(--accent);
  }
  input:disabled {
    opacity: 0.45;
  }
  /* Full-width, shrinkable entry fields. iOS Safari otherwise sizes native
     date/time inputs (and any input without an explicit width) to their
     intrinsic width and, as flex items with min-width:auto, refuses to shrink
     them — so on a phone the date/time/place fields misalign and overflow the
     form to the right. Checkbox and range keep their own sizing.
     appearance:none + border-box strip the iOS UA sizing entirely: real
     devices still overflowed with width/min-width alone (betatester, jul
     2026); without native appearance iOS honours the authored width. */
  input:not([type='checkbox']):not([type='range']) {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    -webkit-appearance: none;
    appearance: none;
    /* Uniform height: without native appearance each input type picks its
       own; 2.75rem ≈ 44px, the iOS minimum tap-target size. */
    height: 2.75rem;
  }
  /* The compact search box and the inline "new label" field opt out of the
     44px form-field min-height above (needs the higher specificity to win). */
  .saved-head .search input,
  .label-menu .lm-add input {
    height: auto;
  }
  /* iOS renders date/time values in a shadow div that collapses to zero
     height when empty once appearance is stripped; keep a text line alive. */
  input::-webkit-date-and-time-value {
    min-height: 1.2em;
    text-align: inherit;
  }

  /* Wrapper for date/time inputs: anchors the mobile-only centred value
     overlay (.dt-value, hidden on desktop — see the media query). */
  .dtwrap {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .dtwrap input {
    width: 100%;
  }
  .dt-value {
    display: none;
  }

  .field {
    /* Anchor for the absolutely-positioned checkbox on desktop. */
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    min-width: 0;
  }
  .field-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.72rem;
  }
  .check {
    /* Desktop: in the label row, top right (its classic spot). */
    position: absolute;
    top: 0;
    right: 0;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0.35rem;
    text-transform: none;
    letter-spacing: normal;
    font-size: 0.78rem;
    cursor: pointer;
    white-space: nowrap;
  }
  .check input[type='checkbox'] {
    accent-color: var(--accent);
    margin: 0;
    cursor: pointer;
  }

  /* Mobile: labels, field text and the checkbox centred; the checkbox
     moves below the time field, reading as the alternative to filling
     it in. */
  @media (max-width: 520px) {
    /* A touch smaller on phones, subtle enough not to read as a different size.
       Each of the tagline's two sentences fits its own line at 375px. */
    .tagline {
      font-size: 0.8rem;
    }
    .what-hd {
      font-size: 0.8rem;
    }
    label span,
    .field-head {
      text-align: center;
      justify-content: center;
    }
    form :global(input:not([type='checkbox']):not([type='range'])) {
      text-align: center;
    }
    /* Native date/time widgets ignore text-align and the shadow-part
       hacks on Android Chrome, so on small screens the real value is
       painted transparent and our own centred overlay shows it instead.
       The input keeps the taps, so the native picker opens as always. */
    .dtwrap input {
      color: transparent;
    }
    .dt-value {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      color: var(--text);
      font-size: 1rem;
      text-transform: none;
      letter-spacing: normal;
    }
    .dt-value.muted {
      color: var(--text-muted);
      opacity: 0.7;
    }
    .slider-hint {
      text-align: center;
    }
    .check {
      position: relative;
      justify-content: center;
      margin-top: 0.15rem;
    }
    .check::after {
      content: '';
      position: absolute;
      inset: -4px 0 -25px;
    }
  }

  /* Tablet range (incl. iPad portrait): the absolute top-right checkbox can ride
     over the time field on iOS Safari (its label metrics differ just enough).
     Drop it below the field, in flow, the same way mobile does — overlap-proof
     whatever the text width. Desktop (wider) keeps the classic top-right spot. */
  @media (min-width: 521px) and (max-width: 834px) {
    .check {
      position: relative;
      margin-top: 0.3rem;
    }
    .check::after {
      content: '';
      position: absolute;
      inset: -4px 0 -25px;
    }
  }

  .slider-block {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.7rem 0.85rem 0.55rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .slider-hint {
    margin: 0;
    font-size: 0.8rem;
    color: var(--text-muted);
  }
  /* overflow must stay visible so the [data-tip] tooltip isn't clipped;
     the rounded ends are applied per segment instead. */
  .bands {
    display: flex;
    width: 100%;
    height: 1.5rem;
    gap: 1px;
  }
  .band {
    flex-basis: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.68rem;
    color: var(--text-muted);
    background: var(--surface-2);
    min-width: 0;
    overflow: hidden;
  }
  .band:first-child {
    border-radius: 6px 0 0 6px;
  }
  .band:last-child {
    border-radius: 0 6px 6px 0;
  }
  .band[data-tip] {
    overflow: visible;
  }
  .band.active {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .bands-busy {
    margin: 0;
    font-size: 0.72rem;
    color: var(--text-muted);
    opacity: 0.7;
  }
  .slider-scale {
    display: flex;
    justify-content: space-between;
    font-size: 0.7rem;
    color: var(--text-muted);
    opacity: 0.8;
    margin-top: -0.3rem;
    font-variant-numeric: tabular-nums;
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
    padding: 0.3rem 0.55rem;
    border-radius: 7px;
    white-space: nowrap;
    pointer-events: none;
    z-index: 5;
  }
  .slider-block input[type='range'] {
    width: 100%;
    accent-color: var(--accent);
    padding: 0;
    margin: 0;
    background: none;
    border: none;
  }
  .slider-info {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .slider-time {
    font-size: 0.95rem;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .slider-type {
    font-size: 0.85rem;
    color: var(--accent);
    text-align: right;
  }

  button[type='submit'] {
    margin-top: 1rem;
    width: 100%;
    background: var(--accent);
    color: #1a1408;
    border: none;
    padding: 0.85rem 1rem;
    border-radius: var(--radius);
    font-size: 1rem;
    font-weight: 500;
    cursor: pointer;
    font-family: inherit;
  }
  button[type='submit']:disabled {
    opacity: 0.6;
    cursor: progress;
  }

  .error {
    color: var(--danger);
    font-size: 0.9rem;
    margin: 0;
  }
  /* Deliberately understated: a quiet escape hatch under the CTA, not a
     competing action. */
  .clear-link {
    position: relative;
    align-self: center;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    margin-top: -0.25rem;
    background: none;
    border: none;
    padding: 0.2rem 0.4rem;
    font-family: inherit;
    font-size: 0.72rem;
    color: var(--text-muted);
    opacity: 0.6;
    cursor: pointer;
  }
  /* Invisible touch area (UX-3): 10px up (the button above is 14px away) and
     14px down; the drawn text does not move. */
  .clear-link::after {
    content: '';
    position: absolute;
    inset: -10px 0 -14px;
  }
  .clear-link:hover {
    opacity: 1;
    color: var(--text);
  }

  .saved {
    margin-top: 2.75rem;
    border-top: 1px solid var(--border);
    padding-top: 1.75rem;
  }
  .saved li.dragging {
    opacity: 0.5;
  }
  .drag {
    align-self: center;
    color: var(--text-muted);
    opacity: 0.55;
    cursor: grab;
    font-size: 0.85rem;
    user-select: none;
  }
  /* The type is a filter shortcut too: its own icon, and the same discreet
     treatment as an assigned label (accent on hover, accent while filtering). */
  .chart-type {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
    flex: none;
    white-space: nowrap;
    color: var(--text-muted);
    font-weight: 400;
    font-size: 0.78rem;
    cursor: pointer;
  }
  .chart-type.on {
    color: var(--accent);
  }
  @media (hover: hover) {
    .chart-type:hover {
      color: var(--accent);
    }
  }
  .saved-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-top: 0.9rem;
  }
  .local-note {
    /* Dim colour instead of opacity: the StorageInfo modal renders inside
       this container, and opacity would bleed into the whole subtree. */
    color: #6f6f76;
    font-size: 0.75rem;
    margin: 0;
  }
  .local-note p {
    margin: 0;
  }
  .saved-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.5rem;
    margin-bottom: 0.75rem;
  }
  .saved h2 {
    font-size: 0.8rem;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    margin: 0;
    /* One line always: the search field gives up the room (2026-12-10). */
    white-space: nowrap;
    flex: none;
  }
  .io-btn {
    position: relative;
    display: grid;
    place-items: center;
    width: 1.9rem;
    height: 1.9rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text-muted);
    cursor: pointer;
  }
  /* Invisible touch area (UX-3): 7px up and down, half the 7px gap between
     buttons, and the outer two grow outwards. On ::before, because ::after
     is the [data-tip] tooltip: sharing it broke the tooltips. */
  .io-btn::before {
    content: '';
    position: absolute;
    inset: -7px -3px;
  }
  .io-btn:first-child::before {
    inset: -7px -3px -7px -14px;
  }
  .io-btn:last-of-type::before {
    inset: -7px -14px -7px -3px;
  }
  .io-btn:hover:not(:disabled) {
    color: var(--text);
    border-color: var(--accent);
  }
  .io-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .empty {
    color: var(--text-muted);
    font-size: 0.9rem;
    margin: 0;
  }
  .saved ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .saved li {
    display: flex;
    align-items: stretch;
    gap: 0.4rem;
  }
  /* The card carries the surface/border/hover; all cards share one height
     (sized for the tallest, 3-line, case) with the content centred — tight so
     2-line cards don't feel airy and 3-line ones read as denser (author, aug
     2026). The name/meta open the chart; the labels row is separately clickable. */
  .chart-card {
    flex: 1;
    min-width: 0;
    /* Fixed, not min-height: with the two text lines centred, one height
       serves both the labelled and the unlabelled card. See anyLabels. */
    height: 3.5rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.1rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.4rem 0.8rem;
  }
  .chart-card:hover {
    border-color: var(--accent);
  }
  .chart-open {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    text-align: left;
    background: none;
    border: none;
    color: var(--text);
    padding: 0;
    font-family: inherit;
    cursor: pointer;
  }
  .chart-name {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    min-width: 0;
    font-size: 0.95rem;
    font-weight: 500;
    line-height: 1.3;
  }
  .saved ul.labelled .chart-card {
    height: 4.25rem;
  }
  /* Desktop: 2px less air above and below, so the three-line card reads
     tighter (author, 2026-08-24). Mobile keeps its breathing room. */
  @media (min-width: 835px) {
    .chart-card {
      height: 3.25rem;
      padding-top: 0.275rem;
      padding-bottom: 0.275rem;
    }
    .saved ul.labelled .chart-card {
      height: 4rem;
    }
  }
  /* The name yields, the type never wraps — see rowType(). */
  .chart-name-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chart-meta {
    font-size: 0.78rem;
    line-height: 1.3;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chart-labels {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    /* Tighter than the meta line above it: the third line has to fit without
       making the whole list taller than it needs to be. */
    font-size: 0.72rem;
    line-height: 1.15;
    color: var(--text-muted);
    min-width: 0;
  }
  .chart-labels-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Each assigned label is a filter shortcut: no link chrome on desktop (just an
     accent hover), a plain underline on touch where there is no hover. */
  .chip-label {
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  @media (hover: hover) {
    .chip-label:hover {
      color: var(--accent);
    }
  }
  @media (hover: none) {
    .chip-label,
    .chart-type-text {
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
  .chip-label.on {
    color: var(--accent);
  }
  .tag-ic {
    flex: none;
    color: var(--text-muted);
  }

  /* Right-hand controls on a 2×2 grid: editar over etiquetas on the left,
     borrar on the right at full height. (The half-height, centred variant was
     tried twice — 2026-08-24 — and the tall one wins both times.) */
  .actions {
    position: relative;
    display: grid;
    grid-template-columns: 2.4rem 2.4rem;
    grid-template-rows: 1fr 1fr;
    grid-template-areas:
      'edit del'
      'labels del';
    gap: 0.4rem;
  }
  .icon {
    position: relative;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-muted);
    border-radius: var(--radius);
    cursor: pointer;
    font-size: 0.9rem;
    display: grid;
    place-items: center;
  }
  .icon.half {
    min-height: 0;
  }
  .icon.edit {
    grid-area: edit;
  }
  .labels-btn {
    grid-area: labels;
  }
  .icon.del {
    grid-area: del;
  }
  /* Invisible touch areas (UX-3). Rows are 8px apart and the three buttons 7px
     apart, so each takes half of the gap it shares and everything else it can
     (towards the card on the left, the page margin on the right). The stacked
     pair cannot reach 44px tall without a redesign. */
  .icon::after {
    content: '';
    position: absolute;
  }
  .icon.edit::after {
    inset: -4px -3px -3px -12px;
  }
  .icon.labels-btn::after {
    inset: -3px -3px -4px -12px;
  }
  .icon.del::after {
    inset: -4px -10px -4px -3px;
  }
  .icon:hover {
    color: var(--text);
    border-color: var(--accent);
  }
  .labels-btn {
    position: relative;
    grid-area: labels;
  }
  .icon.on {
    color: var(--accent);
    border-color: var(--accent);
  }

  /* Search box (top-right of the saved section) + its dropdown. Kept short —
     roughly the height of the "cartas guardadas" title — and narrow. */
  /* Field + funnel as one right-hand block. They are two separate controls
     with air between them — the button never sits on the field's edge. */
  .head-tools {
    display: flex;
    /* Stretch, so the funnel takes its height from the field beside it — the
       field is shorter on desktop and the two must still line up. */
    align-items: stretch;
    gap: 0.45rem;
    /* Right-aligned with air after the title; 175px on desktop and 161px on
       phones (author: 124px on 2026-12-11, then 30% wider on 2026-12-16). It
       may still shrink to make room for the title on the narrowest phones. */
    flex: 0 1 175px;
    margin-left: auto;
    min-width: 0;
  }
  .search {
    position: relative;
    /* Touch area (UX-3): the label grows 10px up and down around the field and
       the negative margin cancels it, so nothing moves; tapping it focuses the
       input. */
    padding-block: 10px;
    margin-block: -10px;
    /* Wrap the field, don't stretch to the heading's row height: the lupa is
       centred against THIS box, so a stretched one left it sitting high. */
    align-self: center;
    flex: 1 1 auto;
    min-width: 0;
  }
  .search-ic {
    position: absolute;
    left: 8px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-muted);
    pointer-events: none;
  }
  .search input {
    width: 100%;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    font-family: inherit;
    font-size: 0.82rem;
    line-height: 1.15;
    /* Short field — a bit shorter on touch, much shorter on desktop (override
       below). The lupa alone signals "search", so there's no placeholder. */
    padding: 0.22rem 0.55rem 0.22rem 1.6rem;
    outline: none;
  }
  .search input.has-value {
    padding-right: 1.5rem;
  }
  .search input:focus {
    border-color: var(--accent);
  }
  .search input::placeholder {
    color: var(--text-muted);
  }
  /* Clear "x", same right-hand slot pattern as the city field. */
  /* Wider than a phone: the heading row sits closer to the first card, so the
     invisible touch areas of the field and the funnel give back 3px. */
  @media (min-width: 521px) {
    .search {
      padding-block: 7px;
      margin-block: -7px;
    }
  }
  .search-clear {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 1.35rem;
    height: 1.35rem;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    border-radius: 50%;
  }
  .search-clear:hover {
    color: var(--text);
  }
  /* Desktop: notably shorter still (author, aug 2026) — but not cramped: a
     couple of pixels back on each side (2026-08-24). */
  @media (min-width: 835px) {
    .search input {
      padding-top: 0.2rem;
      padding-bottom: 0.2rem;
    }
  }

  /* Funnel: same chrome as the per-row icon buttons, so it reads as a control
     of the list and not as part of the field next to it. */
  .filter-wrap {
    position: relative;
    flex: none;
  }
  .filter-btn {
    position: relative;
    display: grid;
    place-items: center;
    width: 1.6rem;
    height: 100%;
    padding: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text-muted);
    cursor: pointer;
  }
  /* Invisible touch area (UX-3): into the page margin on the right, half the
     gap towards the field on the left. */
  .filter-btn::after {
    content: '';
    position: absolute;
    inset: -10px -15px -10px -3px;
  }
  @media (min-width: 521px) {
    .filter-btn::after {
      inset: -4px -15px -4px -3px;
    }
  }
  .filter-btn:hover {
    color: var(--text);
    border-color: var(--accent);
  }
  .filter-btn.open {
    color: var(--accent);
    border-color: var(--accent);
  }
  /* Filtering: the funnel fills in, like a row's tag icon with labels on it. */
  /* The list tabs (individual / composite), browser style on their own row
     under the heading (2026-12-11). Both outlined; the active one in gold
     (border and text) on the neutral surface, open at the bottom so it joins
     the baseline. Each tab is as wide as its text. */
  .tabs {
    display: flex;
    align-items: flex-end;
    gap: 0.4rem;
    padding-left: 0.5rem;
    margin-bottom: 0.85rem;
    border-bottom: 1px solid var(--border);
  }
  .tabs button {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    flex: 0 1 auto;
    min-width: 0;
    margin-bottom: -1px;
    padding: 0.55rem 0.95rem 0.5rem;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: var(--radius) var(--radius) 0 0;
    color: var(--text-muted);
    font: inherit;
    /* Uppercase like the app's other headings (author, 2026-12-11). */
    font-size: 0.75rem;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    white-space: nowrap;
    cursor: pointer;
  }
  /* Lower on desktop, where the phone-sized touch height looked oversized. */
  @media (min-width: 521px) {
    .tabs button {
      padding-block: 0.38rem 0.34rem;
    }
  }
  .tabs button span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tabs button :global(svg) {
    flex: none;
  }
  .tabs button.on {
    color: var(--accent);
    background: var(--surface);
    border-color: var(--accent);
    border-bottom-color: var(--surface);
  }
  @media (hover: hover) {
    .tabs button:not(.on):hover {
      color: var(--text);
    }
  }
  /* Narrow phones: tighter tabs so the English labels ("Individual Charts",
     "Composite Charts") still fit side by side. */
  @media (max-width: 420px) {
    .tabs {
      padding-left: 0;
      gap: 0.25rem;
    }
    .tabs button {
      gap: 0.35rem;
      padding-inline: 0.5rem;
      font-size: 0.7rem;
      letter-spacing: 0.02em;
    }
  }
  @media (max-width: 520px) {
    .head-tools {
      flex-basis: 161px;
    }
  }
  @media (max-width: 380px) {
    .tabs button {
      font-size: 0.66rem;
      letter-spacing: 0;
      padding-inline: 0.4rem;
    }
  }
  /* Same shape as "Calcular carta" (full width, solid, same padding and
     radius) but quieter: the gold goes to the border and text on a soft gold
     fill, so the form's CTA stays the page's main action. */
  .comp-create {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    flex: 1;
    min-width: 0;
    padding: 0.5rem 0.8rem;
    background: var(--accent-soft);
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    color: var(--accent);
    font: inherit;
    font-size: 0.88rem;
    font-weight: 500;
    cursor: pointer;
  }
  .comp-create-row {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0.8rem 0 0.4rem;
  }
  .actions-spacer {
    flex: none;
    width: 5.2rem;
  }
  .comp-create:hover:not(:disabled) {
    background: #d4a65738;
  }
  .comp-create:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .comp-need {
    text-align: center;
    margin: 0.1rem 0 0.4rem;
    font-size: 0.8rem;
    color: var(--text-muted);
  }
  .comp-meta {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }
  .comp-theme {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
  .backup-full {
    margin: 0.8rem 0 0;
    padding: 0.6rem 0.75rem;
    border: 1px solid #d4a65755;
    border-radius: var(--radius);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 0.8rem;
    line-height: 1.45;
  }
  .filter-btn.active {
    color: var(--accent);
    background: var(--accent-soft);
    border-color: #d4a65755;
  }

  /* The picked filters, one chip each, on their own line under the field. */
  .filter-chips {
    display: flex;
    flex-wrap: wrap;
    /* Left, not under the funnel: the open menu drops over its own corner and
       would hide the chips it is filling in. */
    gap: 0.35rem;
    margin: -0.35rem 0 0.7rem;
  }
  .filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    max-width: 100%;
    padding: 0.14rem 0.26rem 0.14rem 0.42rem;
    background: var(--accent-soft);
    border: 1px solid #d4a65755;
    border-radius: 999px;
    color: var(--accent);
    font-size: 0.74rem;
    line-height: 1.3;
  }
  .filter-chip :global(svg) {
    flex: none;
  }
  .filter-chip-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .filter-chip-x {
    display: grid;
    place-items: center;
    width: 1.05rem;
    height: 1.05rem;
    flex: none;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    opacity: 0.75;
    cursor: pointer;
    border-radius: 50%;
  }
  .filter-chip-x:hover {
    opacity: 1;
    background: #d4a65722;
  }

  /* Shared dropdown look for the filter menu and the chip label menu. */
  .filter-dd,
  .label-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 45;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 4px;
    box-shadow: 0 10px 30px #0009;
    max-height: 60vh;
    overflow-y: auto;
  }
  .filter-dd {
    width: 200px;
    max-width: 80vw;
  }
  .label-menu {
    width: 200px;
  }
  .dd-head {
    font-size: 0.62rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    padding: 0.35rem 0.55rem 0.2rem;
  }
  /* "Etiquetas" header: the gear sits right after the title (small gap), not
     pushed to the far edge. */
  .dd-head-row {
    display: flex;
    align-items: center;
    gap: 0.15rem;
  }
  .dd-gear {
    display: grid;
    place-items: center;
    width: 1.2rem;
    height: 1.2rem;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    border-radius: 6px;
  }
  .dd-gear:hover {
    color: var(--text);
  }
  .lm-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    text-align: left;
    padding: 0.42rem 0.5rem;
    border: none;
    border-radius: 7px;
    background: none;
    color: var(--text);
    font-family: inherit;
    font-size: 0.84rem;
    cursor: pointer;
  }
  .lm-item:hover {
    background: #ffffff08;
  }
  .lm-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Ticked row: no check column — the icon itself turns filled + accent. */
  .lm-item .tag-ic,
  .lm-item .person-ic {
    flex: none;
  }
  .lm-item.sel .tag-ic,
  .lm-item.sel .person-ic {
    color: var(--accent);
  }
  /* Inline "new label" field, last row of the assign menu. `.lm-add` is a
     <form>, so it must override the birth form's column flex explicitly. */
  .lm-add {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0.3rem;
    padding: 0.15rem 0.15rem 0.15rem 0.35rem;
  }
  .lm-add input {
    flex: 1;
    min-width: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 7px;
    color: var(--text);
    font-family: inherit;
    font-size: 0.82rem;
    line-height: 1.15;
    /* Left-aligned everywhere (some mobile UAs centre a bare input) and short —
       a touch less on mobile, much less on desktop (override below). */
    text-align: left;
    padding: 0.26rem 0.45rem;
    outline: none;
  }
  @media (min-width: 835px) {
    .lm-add input {
      padding-top: 0.12rem;
      padding-bottom: 0.12rem;
    }
    .lm-add-btn {
      width: 1.5rem;
      height: 1.5rem;
    }
  }
  .lm-add input:focus {
    border-color: var(--accent);
  }
  .lm-add input::placeholder {
    color: var(--text-muted);
    text-align: left;
  }
  .lm-add-btn {
    display: grid;
    place-items: center;
    width: 1.7rem;
    height: 1.7rem;
    flex: none;
    background: var(--accent-soft);
    border: 1px solid transparent;
    border-radius: 7px;
    color: var(--accent);
    cursor: pointer;
  }
  .lm-add-btn:hover {
    border-color: var(--accent);
  }
  .dd-sep {
    height: 1px;
    background: var(--border);
    margin: 4px 2px;
  }
  .menu-scrim {
    position: fixed;
    inset: 0;
    z-index: 40;
  }
  .io {
    display: flex;
    gap: 0.4rem;
  }

  /* Footer links ("instalar como app" · "acerca de"): the footer sets the
     size/colour; this just matches About's link. */
  .install-link {
    position: relative;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  /* Invisible touch area (UX-3): this row grows upwards, the links row below it
     grows downwards, and they split the 8px between them. */
  .install-link::after {
    content: '';
    position: absolute;
    inset: -25px -5px -4px;
  }
  .install-link:hover {
    color: var(--text-muted);
  }

  /* Footer "privacidad" link: overrides the global accent-coloured anchor so it
     matches the muted "acerca de" / "notificar un fallo" siblings. */
  .foot-link {
    position: relative;
    color: inherit;
    text-decoration: none;
  }
  .foot-link::after {
    content: '';
    position: absolute;
    inset: -4px -5px -25px;
  }
  .foot-link:hover {
    color: var(--text-muted);
  }

  /* "Instalar como app" sits on its own line above the rest of the footer
     links (author request aug 2026); it hides entirely when already installed
     (the {#if install.mode} guard). */
  .foot-install {
    margin-bottom: 0.5rem;
  }

  footer {
    margin-top: 4rem;
    text-align: center;
    font-size: 0.8rem;
    /* Dim via colour, not opacity: opacity<1 makes the footer a stacking
       context and would render the About modal (a descendant) semi-transparent
       and trapped below the page. This colour matches the old muted-at-0.6 look. */
    color: #64646a;
  }
</style>
