<script>
  // The chart (or composite) as plain text, folded at the foot of the page
  // (2026-12-19): to copy by hand, and for AI readers of a shared link. Same
  // block the Worker renders without JS (lib/hd/chart-text.js); once this one
  // is on the page, the Worker's copy is removed so it never shows twice.
  import { onMount } from 'svelte';
  import { chartTextSections, compositeTextSections, sectionsToText, textCopy } from '$lib/hd/chart-text.js';

  /** @type {{ kind: 'chart' | 'composite', data: any, jsonUrl: string | null, lang: string }} */
  let { kind, data, jsonUrl, lang } = $props();

  const C = $derived(textCopy(lang));
  const sections = $derived(kind === 'chart' ? chartTextSections(data) : compositeTextSections(data));
  const heading = $derived(kind === 'chart' ? C.summary : C.summaryComp);
  let copied = $state(false);

  onMount(() => {
    document.getElementById('hd-share-fallback')?.remove();
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(sectionsToText(heading, sections, jsonUrl, lang));
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      // Clipboard refused (old browser, no permission): the text stays selectable.
    }
  }
</script>

<details class="text-data">
  <summary>{heading}</summary>
  <div class="td-body">
  <p class="td-note">{C.computed}</p>
  {#each sections as s}
    {#if s.title}<h3>{s.title}</h3>{/if}
    <dl>
      {#each s.rows as [label, value]}
        <dt>{`${label}: `}</dt><dd>{value}</dd>
      {/each}
    </dl>
  {/each}
  {#if jsonUrl}
    <p class="td-json">{C.json} <a href={jsonUrl}>{jsonUrl}</a></p>
  {/if}
  <button type="button" class="td-copy" onclick={copy}>{copied ? `✓ ${C.copied}` : C.copy}</button>
  </div>
</details>

<style>
  /* Deliberately quiet (author, 2026-12-19): just «Chart data» and the
     arrow, right-aligned on the footer's own line (the page's .foot-wrap is
     position: relative); the panel only shows when opened, below it. */
  .text-data {
    text-align: left;
  }
  summary {
    position: absolute;
    top: 0;
    right: 0;
    display: inline-flex;
    align-items: baseline;
    gap: 0.35rem;
    cursor: pointer;
    font-size: inherit;
    color: inherit;
    list-style: none;
  }
  @media (max-width: 520px) {
    /* No room beside the footer links on a phone: its own line, centred.
       Its own padded touch area, painted above the links' invisible ones so a
       tap on it never lands on «privacy» or «about» (2026-12-20). */
    .text-data { text-align: center; margin-top: 0.5rem; }
    summary { position: relative; z-index: 1; padding: 0.55rem 1rem; }
    .td-body { text-align: left; }
  }
  summary::-webkit-details-marker { display: none; }
  summary::before { content: '▸'; }
  .text-data[open] summary::before { content: '▾'; }
  summary:hover { color: var(--text-muted); }
  .td-body {
    font-size: 0.85rem;
    margin-top: 0.6rem;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    color: var(--text-muted);
    padding-top: 0.5rem;
  }
  h3 {
    margin: 1rem 1rem 0.5rem;
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--accent);
  }
  dl {
    margin: 0;
    padding: 0 1rem 0.5rem;
    display: grid;
    grid-template-columns: minmax(9rem, max-content) 1fr;
    gap: 0.35rem 1rem;
  }
  dt { color: var(--text-muted); }
  dd { margin: 0; color: var(--text); overflow-wrap: anywhere; white-space: pre-line; }
  @media (max-width: 520px) {
    dl { grid-template-columns: 1fr; gap: 0.1rem; }
    dd { margin-bottom: 0.5rem; }
  }
  .td-note { margin: 0; padding: 0 1rem 0.5rem; }
  .td-json { margin: 0; padding: 0.5rem 1rem 0.25rem; color: var(--text-muted); overflow-wrap: anywhere; }
  .td-json a { color: var(--accent); }
  .td-copy {
    margin: 0.5rem 1rem 1rem;
    padding: 0.5rem 0.9rem;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface-2);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .td-copy:hover { border-color: var(--accent); }
</style>
