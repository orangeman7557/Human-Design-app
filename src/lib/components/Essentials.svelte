<script>
  // "Lo esencial" (UX-5, 2026-12-17): the chart in plain words, folding.
  // Shared by the individual chart and the composite; the page owns the
  // open state (it is remembered across charts and reset by shared links).
  // A click anywhere on the box folds or unfolds it (author, 2026-12-17),
  // except on links and buttons inside it (the newcomer hint, as `children`).
  import { renderInline } from '$lib/markup.js';

  /** @type {{ label: string, paragraphs: string[], open: boolean, ontoggle: () => void, children?: import('svelte').Snippet }} */
  let { label, paragraphs, open, ontoggle, children } = $props();

  /** @param {MouseEvent} e */
  function onBoxClick(e) {
    const el = /** @type {HTMLElement} */ (e.target);
    if (el.closest('.head')) return; // the header button handles itself
    if (el.closest('a, button, [data-link], .no-toggle')) return;
    if (window.getSelection?.()?.toString()) return; // selecting text, not folding
    ontoggle();
  }
</script>

<!-- The box click is a mouse/touch shortcut; keyboard users have the header button. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<section class="essentials" class:open onclick={onBoxClick}>
  <button type="button" class="head" aria-expanded={open} onclick={ontoggle}>
    <span class="label">{label}</span><span class="chev" aria-hidden="true"></span>
  </button>
  {#if open}
    <div class="body">
      {#each paragraphs as p}
        <p>{@html renderInline(p)}</p>
      {/each}
      {#if children}{@render children()}{/if}
    </div>
  {/if}
</section>

<style>
  .essentials {
    display: grid;
    grid-template-columns: 6.4rem 1fr;
    column-gap: 1.1rem;
    margin: 0 0 1.1rem;
    padding: 0.95rem 1.4rem 0.95rem 1.1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    cursor: pointer;
    /* A faint amber wash from the corner: set apart, without a loud border. */
    background:
      radial-gradient(120% 140% at 0% 0%, #d4a65714 0%, transparent 55%),
      var(--surface);
    transition: border-color 0.15s ease;
  }
  .essentials:hover {
    border-color: #3a3a40;
  }
  .essentials:not(.open) {
    padding-top: 0.7rem;
    padding-bottom: 0.7rem;
  }
  .head {
    all: unset;
    cursor: pointer;
    align-self: start;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding-top: 0.18rem;
  }
  .label {
    font-size: 0.66rem;
    font-weight: 500;
    letter-spacing: 0.12em;
    line-height: 1.5;
    text-transform: uppercase;
    color: var(--accent);
    white-space: nowrap;
  }
  .chev {
    flex: none;
    width: 0.36rem;
    height: 0.36rem;
    margin-top: -0.12rem;
    border-right: 1.5px solid var(--accent);
    border-bottom: 1.5px solid var(--accent);
    transform: rotate(45deg);
    transition: transform 0.18s ease;
  }
  .essentials:not(.open) .chev {
    margin-top: 0;
    transform: rotate(-45deg);
  }
  .head:focus-visible .label {
    text-decoration: underline;
  }
  .body {
    padding-left: 1.1rem;
    border-left: 1px solid #d4a65740;
  }
  .body p {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.62;
    color: #b4b4bc;
  }
  .body p + p {
    margin-top: 0.6rem;
  }
  .body :global(strong) {
    font-weight: 500;
    color: var(--text);
  }
  /* Phones: the label goes on top and the text keeps its indent and rule. */
  @media (max-width: 559px) {
    .essentials {
      grid-template-columns: 1fr;
      row-gap: 0.55rem;
      padding: 0.85rem 1rem 0.9rem;
    }
    .body {
      padding-left: 0.9rem;
    }
  }
</style>
