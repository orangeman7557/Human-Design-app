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
  const shown = $derived.by(() => {
    const q = norm(search).trim();
    return q ? charts.filter((c) => norm(c.name).includes(q) || norm(typeLabels[c.type]).includes(q)) : charts;
  });

  $effect(() => {
    if (nameTouched) return;
    name = a && b ? suggestCompositeName(a.name, b.name) : '';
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
  const person = (c, type) => ({ ...splitName(c.name), type, birth: $state.snapshot(c.birth) });

  async function create() {
    if (!a || !b || busy) return;
    busy = true;
    try {
      const dup = await findComposite(a.birth, b.birth);
      if (dup) {
        const ok = await dialog.confirm({
          message: t('composite.duplicate', { a: splitName(a.name).first, b: splitName(b.name).first }),
          confirmLabel: t('composite.duplicateConfirm')
        });
        if (!ok) return;
      }
      const [ca, cb] = await Promise.all([computeChart(a.birth), computeChart(b.birth)]);
      const k = computeComposite(ca, cb);
      const id = await saveComposite({
        name: name.trim() || suggestCompositeName(a.name, b.name),
        a: person(a, ca.type),
        b: person(b, cb.type),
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

  <label class="search">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
    <input type="text" bind:value={search} placeholder={t('composite.search')} aria-label={t('composite.search')} />
  </label>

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
