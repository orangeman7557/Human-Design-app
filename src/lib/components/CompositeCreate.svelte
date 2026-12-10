<!-- "New composite chart" modal (Fase 8, 2026-12-09). Pick two saved charts: -->
<!-- the first tap is A (blue), the second B (green), tapping again unpicks, ⇄ -->
<!-- swaps. The title is suggested ("José + María") until the user edits it. -->
<!-- Saving copies both births into the composite record (spec, decision 6). -->
<!-- routeT because the trigger lives on the prerendered home. -->
<script>
  import { fade, fly } from 'svelte/transition';
  import { routeT } from '$lib/i18n/route-t.svelte.js';
  import { focusTrap } from './focus-trap.js';
  import { scrollLock } from './scroll-lock.js';
  import { dialog } from './dialog.svelte.js';
  import { computeChart } from '$lib/hd/chart.js';
  import { computeComposite, splitName, suggestCompositeName } from '$lib/hd/composite.js';
  import { saveComposite, findComposite } from '$lib/db/charts.js';

  /**
   * @type {{
   *   charts: import('$lib/db/charts.js').SavedChart[],
   *   typeLabels: Record<string, string>,
   *   onClose: () => void,
   *   onCreated: (id: number) => void
   * }}
   */
  let { charts, typeLabels, onClose, onCreated } = $props();

  const t = routeT();

  /** @type {number | null} */
  let aId = $state(null);
  /** @type {number | null} */
  let bId = $state(null);
  let search = $state('');
  let name = $state('');
  // Once the user types their own title, picking other charts leaves it alone.
  let nameTouched = $state(false);
  let busy = $state(false);

  const byId = (id) => charts.find((c) => c.id === id) ?? null;
  const a = $derived(byId(aId));
  const b = $derived(byId(bId));

  const norm = (s) => (s ?? '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Filter like the home's: a funnel with labels first, then types. Picks add
  // up inside a group and narrow between groups.
  const allLabels = $derived([...new Set(charts.flatMap((c) => c.labels ?? []))].sort((x, y) => x.localeCompare(y)));
  const TYPE_ORDER = ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector'];
  const allTypes = $derived(TYPE_ORDER.filter((k) => charts.some((c) => c.type === k)));
  /** @type {string[]} */
  let pickedLabels = $state([]);
  /** @type {string[]} */
  let pickedTypes = $state([]);
  let filterOpen = $state(false);
  const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const filtering = $derived(pickedLabels.length + pickedTypes.length > 0);
  const shown = $derived.by(() => {
    const q = norm(search).trim();
    return charts.filter(
      (c) =>
        (!q || norm(c.name).includes(q) || norm(typeLabels[c.type]).includes(q)) &&
        (!pickedLabels.length || (c.labels ?? []).some((n) => pickedLabels.includes(n))) &&
        (!pickedTypes.length || pickedTypes.includes(c.type))
    );
  });

  // Each person goes into the composite by first name only (2026-12-10: the
  // surname adds nothing). Suggested from the chart's name, editable.
  let firstA = $state('');
  let firstB = $state('');
  // Re-run only when the picked chart changes, so typing is never overwritten
  // and swapping or re-picking a person brings their suggested name back.
  $effect(() => {
    firstA = a ? splitName(a.name).first : '';
  });
  $effect(() => {
    firstB = b ? splitName(b.name).first : '';
  });
  $effect(() => {
    if (nameTouched) return;
    name = a && b ? `${firstA.trim() || splitName(a.name).first} + ${firstB.trim() || splitName(b.name).first}` : '';
  });

  function pick(c) {
    if (aId === c.id) aId = null;
    else if (bId === c.id) bId = null;
    else if (aId === null) aId = c.id;
    else if (bId === null) bId = c.id;
    else bId = c.id; // both taken: the new pick replaces B
  }

  function swap() {
    [aId, bId] = [bId, aId];
  }

  // The charts come from the home's reactive list: IndexedDB can't clone
  // Svelte's state proxies, so the birth is copied out as plain data first.
  const person = (c, first, type) => ({ first: first.trim() || splitName(c.name).first, last: '', type, birth: $state.snapshot(c.birth) });

  async function create() {
    if (!a || !b || busy) return;
    busy = true;
    try {
      const dup = await findComposite(a.birth, b.birth);
      if (dup) {
        const ok = await dialog.confirm({
          message: t('composite.duplicate', { a: firstA.trim() || splitName(a.name).first, b: firstB.trim() || splitName(b.name).first }),
          confirmLabel: t('composite.duplicateConfirm')
        });
        if (!ok) return;
      }
      const [ca, cb] = await Promise.all([computeChart(a.birth), computeChart(b.birth)]);
      const k = computeComposite(ca, cb);
      const id = await saveComposite({
        name: name.trim() || suggestCompositeName(a.name, b.name),
        a: person(a, firstA, ca.type),
        b: person(b, firstB, cb.type),
        type: k.type,
        theme: k.theme,
        labels: []
      });
      onCreated(id);
    } catch (e) {
      console.error(e);
      await dialog.alert({ message: t('composite.createError', { msg: e instanceof Error ? e.message : String(e) }) });
    } finally {
      busy = false;
    }
  }

  function onkeydown(e) {
    if (e.key === 'Escape' && !dialog.active) onClose();
  }
</script>

<svelte:window {onkeydown} />

<div class="scrim" onclick={onClose} role="presentation" transition:fade={{ duration: 120 }}></div>
<div
  class="modal"
  role="dialog"
  aria-modal="true"
  aria-label={t('composite.newTitle')}
  use:focusTrap
  use:scrollLock
  transition:fly={{ y: 12, duration: 180 }}
>
  <header>
    <h2>{t('composite.newTitle')}</h2>
    <button class="close" type="button" onclick={onClose} aria-label={t('composite.cancel')}>✕</button>
  </header>
  <p class="sub">
    {t('composite.newSubA')}<b class="ta">A</b>{t('composite.newSubMid')}<b class="tb">B</b>{t('composite.newSubEnd')}
  </p>

  <div class="search-row">
    <label class="search">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
      <input type="text" bind:value={search} placeholder={t('composite.search')} aria-label={t('composite.search')} />
    </label>
    {#if allLabels.length || allTypes.length}
      <div class="filter-wrap">
        <button
          type="button"
          class="tag-btn"
          class:open={filterOpen}
          class:active={filtering}
          onclick={() => (filterOpen = !filterOpen)}
          aria-label={t('saved.filterAria')}
          aria-haspopup="true"
          aria-expanded={filterOpen}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill={filtering ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4H3l7.2 8.5V19l3.6 1.8v-8.3L21 4z" /></svg>
        </button>
        {#if filterOpen}
          <div class="filter-dd" role="menu">
            {#if allLabels.length}
              <div class="dd-head">{t('saved.searchLabels')}</div>
              {#each allLabels as n}
                <button type="button" class="dd-item" class:sel={pickedLabels.includes(n)} role="menuitemcheckbox" aria-checked={pickedLabels.includes(n)} onclick={() => (pickedLabels = toggleIn(pickedLabels, n))}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill={pickedLabels.includes(n) ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="translate(24,0) scale(-1,1)"><path d="M3 6v5.172a2 2 0 0 0 .586 1.414l7.71 7.71a2.41 2.41 0 0 0 3.408 0l5.592-5.592a2.41 2.41 0 0 0 0-3.408l-7.71-7.71A2 2 0 0 0 11.172 3H6a3 3 0 0 0-3 3z" />{#if !pickedLabels.includes(n)}<circle cx="7.5" cy="7.5" r="1.2" />{/if}</g></svg>
                  <span class="dd-name">{n}</span>
                </button>
              {/each}
            {/if}
            {#if allTypes.length}
              {#if allLabels.length}<div class="dd-sep"></div>{/if}
              <div class="dd-head">{t('saved.searchTypes')}</div>
              {#each allTypes as k}
                <button type="button" class="dd-item" class:sel={pickedTypes.includes(k)} role="menuitemcheckbox" aria-checked={pickedTypes.includes(k)} onclick={() => (pickedTypes = toggleIn(pickedTypes, k))}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill={pickedTypes.includes(k) ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5" /></svg>
                  <span class="dd-name">{typeLabels[k] ?? k}</span>
                </button>
              {/each}
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </div>
  {#if filtering}
    <div class="label-chips">
      {#each pickedLabels as n}
        <button type="button" class="lchip on" onclick={() => (pickedLabels = toggleIn(pickedLabels, n))} aria-label={t('saved.filterRemove', { name: n })}>{n} ✕</button>
      {/each}
      {#each pickedTypes as k}
        <button type="button" class="lchip on" onclick={() => (pickedTypes = toggleIn(pickedTypes, k))} aria-label={t('saved.filterRemove', { name: typeLabels[k] ?? k })}>{typeLabels[k] ?? k} ✕</button>
      {/each}
    </div>
  {/if}

  <div class="slots">
    <span class="slot sa" class:empty={!a}><b>A</b> <span>{a?.name ?? ''}</span></span>
    <button type="button" class="swap" onclick={swap} disabled={!a && !b} aria-label={t('composite.swap')}>⇄</button>
    <span class="slot sb" class:empty={!b}><b>B</b> <span>{b?.name ?? ''}</span></span>
  </div>

  <ul>
    {#each shown as c (c.id)}
      {@const role = c.id === aId ? 'a' : c.id === bId ? 'b' : null}
      <li>
        <button type="button" class="row" class:ra={role === 'a'} class:rb={role === 'b'} onclick={() => pick(c)} aria-pressed={!!role}>
          <span class="mark">{role ? role.toUpperCase() : ''}</span>
          <span class="txt">
            <span class="nm">{c.name}{#if c.birth?.timeUnknown}<span class="warn" aria-hidden="true"> ⚠</span>{/if}</span>
            {#if c.type}<span class="ty">⬡ {typeLabels[c.type] ?? c.type}</span>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>

  <div class="names">
    <div class="pf pa">
      <label class="name-l" for="comp-first-a"><b>A</b> · {t('composite.firstName')}</label>
      <input id="comp-first-a" class="name-in" type="text" maxlength="40" bind:value={firstA} disabled={!a} />
    </div>
    <div class="pf pb">
      <label class="name-l" for="comp-first-b"><b>B</b> · {t('composite.firstName')}</label>
      <input id="comp-first-b" class="name-in" type="text" maxlength="40" bind:value={firstB} disabled={!b} />
    </div>
  </div>
  <label class="name-l" for="comp-name">{t('composite.nameLabel')}</label>
  <input id="comp-name" class="name-in" type="text" maxlength="60" bind:value={name} oninput={() => (nameTouched = true)} />

  <div class="foot">
    <button type="button" class="btn" onclick={onClose}>{t('composite.cancel')}</button>
    <button type="button" class="btn primary" onclick={create} disabled={!a || !b || busy}>{t('composite.confirm')}</button>
  </div>
</div>

<style>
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
    display: flex;
    flex-direction: column;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.2rem 1.2rem;
    text-align: left;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    font-size: 1rem;
    font-weight: 500;
    margin: 0;
    color: var(--accent);
  }
  .close {
    background: none;
    border: none;
    color: var(--text-muted);
    font-size: 1rem;
    cursor: pointer;
    padding: 0.4rem;
  }
  .sub {
    margin: 0.4rem 0 0.8rem;
    font-size: 0.85rem;
    color: var(--text-muted);
  }
  .ta { color: var(--comp-a); }
  .tb { color: var(--comp-b); }
  .search-row {
    display: flex;
    gap: 0.4rem;
  }
  .search-row .search {
    flex: 1;
    min-width: 0;
  }
  .filter-wrap {
    position: relative;
    flex: none;
    display: flex;
  }
  .filter-dd {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 5;
    width: 210px;
    max-height: 50vh;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 4px;
    box-shadow: 0 10px 30px #0009;
  }
  .dd-head {
    font-size: 0.62rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    padding: 0.35rem 0.55rem 0.2rem;
  }
  .dd-sep {
    height: 1px;
    background: var(--border);
    margin: 4px 2px;
  }
  .dd-item {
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
    font: inherit;
    font-size: 0.84rem;
    cursor: pointer;
  }
  .dd-item:hover { background: #ffffff08; }
  .dd-item svg { flex: none; }
  .dd-item.sel svg { color: var(--accent); }
  .dd-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .names {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
  .pf {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .pf .name-in { min-width: 0; }
  .pa .name-l b { color: var(--comp-a); }
  .pb .name-l b { color: var(--comp-b); }
  .pa .name-in:focus { border-color: var(--comp-a); }
  .pb .name-in:focus { border-color: var(--comp-b); }
  .name-in:disabled { opacity: 0.45; }
  .tag-btn {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.4rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text-muted);
    cursor: pointer;
  }
  .tag-btn:hover,
  .tag-btn.open,
  .tag-btn.active {
    border-color: var(--accent);
    color: var(--accent);
  }
  .label-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.5rem;
  }
  .lchip {
    padding: 0.25rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface-2);
    color: var(--text-muted);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .lchip:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  .lchip.on {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .search {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0 0.7rem;
    color: var(--text-muted);
  }
  .search input {
    flex: 1;
    min-width: 0;
    background: none;
    border: none;
    outline: none;
    color: var(--text);
    font: inherit;
    font-size: 0.9rem;
    padding: 0.6rem 0;
  }
  .slots {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 0.4rem;
    margin: 0.6rem 0;
  }
  .slot {
    display: flex;
    gap: 0.35rem;
    align-items: center;
    min-height: 2.4rem;
    padding: 0 0.6rem;
    border-radius: var(--radius);
    font-size: 0.85rem;
    overflow: hidden;
    white-space: nowrap;
  }
  .slot span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sa { border: 1px solid var(--comp-a); color: var(--comp-a); background: var(--comp-a-soft); }
  .sb { border: 1px solid var(--comp-b); color: var(--comp-b); background: var(--comp-b-soft); }
  .slot.empty { border-style: dashed; background: none; opacity: 0.6; }
  .swap {
    width: 2.6rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    cursor: pointer;
    font-size: 1rem;
  }
  .swap:disabled { opacity: 0.4; cursor: default; }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    flex: 1;
    min-height: 6rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.55rem 0.7rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .row.ra { border-color: var(--comp-a); }
  .row.rb { border-color: var(--comp-b); }
  .mark {
    flex: none;
    display: grid;
    place-items: center;
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    border: 2px solid #46465a;
    font-size: 0.75rem;
    font-weight: 700;
    color: #0b0b0d;
  }
  .ra .mark { background: var(--comp-a); border-color: var(--comp-a); }
  .rb .mark { background: var(--comp-b); border-color: var(--comp-b); }
  .txt {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
  }
  .nm {
    font-size: 0.95rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .warn { color: var(--accent); }
  .ty {
    font-size: 0.78rem;
    color: var(--text-muted);
  }
  .name-l {
    display: block;
    margin: 0.9rem 0 0.35rem;
    font-size: 0.72rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .name-in {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    font: inherit;
    padding: 0.6rem 0.7rem;
    outline: none;
  }
  .name-in:focus { border-color: var(--accent); }
  .foot {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 0.9rem;
  }
  .btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text);
    border-radius: var(--radius);
    padding: 0.6rem 1.1rem;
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
  .btn:disabled { opacity: 0.45; cursor: default; }
</style>
