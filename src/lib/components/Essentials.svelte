<script>
  // "Lo esencial de tu carta" (UX-5, 2026-12-17): the chart in plain words,
  // folding. Shared by the individual chart and the composite; the page owns
  // the open state (remembered across charts, reset by shared links).
  //
  // - A click anywhere on the box folds or unfolds it, except on links and
  //   buttons inside it (the newcomer hint, passed as `children`, sits on top).
  // - `wide`: the full-width box. Open, it spans the page; folded on desktop it
  //   hides, because the page shows a `compact` copy in its left column
  //   instead, so the bodygraph and the centres can start at the top. On
  //   phones the wide box stays, folded or not.
  // - The title stays put when folding: same padding in both states.
  import { renderInline } from '$lib/markup.js';

  /** @type {{ label: string, labelMore?: string, paragraphs: string[], open: boolean, ontoggle: () => void, wide?: boolean, compact?: boolean, lift?: boolean, children?: import('svelte').Snippet, footer?: import('svelte').Snippet }} */
  let { label, labelMore = '', paragraphs, open, ontoggle, wide = false, compact = false, lift = false, children, footer } = $props();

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
<section class="essentials" class:open class:wide class:compact class:lift onclick={onBoxClick}>
  <button type="button" class="head" aria-expanded={open} onclick={ontoggle}>
    <span class="label"
      >{label}{#if labelMore && !compact}<span class="more">{" "}{labelMore}<span class="chev" aria-hidden="true"></span></span>{:else}<span class="chev" aria-hidden="true"></span>{/if}</span
    >
  </button>
  {#if open}
    <div class="body">
      {#if children}{@render children()}{/if}
      {#each paragraphs as p}
        <p>{@html renderInline(p)}</p>
      {/each}
      {#if footer}{@render footer()}{/if}
    </div>
  {/if}
</section>

<style>
  .essentials {
    display: grid;
    grid-template-columns: max-content 1fr;
    column-gap: 1.1rem;
    padding: 0.8rem 1.4rem 0.8rem 1.1rem;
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
  /* Same width as the graph block below (its side cards line up with it) and
     the same gap the cards keep between them. */
  .wide {
    max-width: 660px;
    margin: 0 auto 0.45rem;
  }
  .essentials:not(.open) {
    grid-template-columns: 1fr;
  }
  /* Same top and left padding as the wide box, so the title does not move
     when it folds into the column. */
  .compact {
    padding: 0.8rem 0.6rem 0.8rem 1.1rem;
  }
  /* Individual chart: the folded graph sits 0.2rem lower than the open box
     (its top margin wins over the header's), so the compact box is lifted. */
  .compact.lift {
    margin-top: -0.2rem;
  }
  .head {
    all: unset;
    cursor: pointer;
    align-self: start;
  }
  .label {
    display: inline;
    font-size: 0.66rem;
    font-weight: 500;
    letter-spacing: 0.12em;
    line-height: 1.6;
    text-transform: uppercase;
    color: var(--accent);
  }
  /* Desktop, open: "Lo esencial" / "de tu carta" on two lines, so the label
     column keeps its width; folded, one line. */
  .open .more {
    display: block;
  }
  .chev {
    display: inline-block;
    width: 0.36rem;
    height: 0.36rem;
    margin-left: 0.5rem;
    vertical-align: 0.18em;
    border-right: 1.5px solid var(--accent);
    border-bottom: 1.5px solid var(--accent);
    transform: rotate(-45deg);
    transition: transform 0.18s ease;
  }
  .open .chev {
    vertical-align: 0.3em;
    transform: rotate(45deg);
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
  /* Desktop: folded, the wide box gives way to the compact one. */
  @media (min-width: 680px) {
    .wide:not(.open) {
      display: none;
    }
    /* The graph below carries a 1.7rem top margin that collapses with this
       one: -1.25rem leaves the 0.45rem the side cards keep between them. */
    .wide {
      margin-bottom: -1.25rem;
    }
  }
  @media (max-width: 679px) {
    .compact {
      display: none;
    }
    .wide {
      margin-bottom: 0.5rem;
    }
  }
  /* Phones: the label goes on top, on one line, and the text runs full width
     without the side rule (author, 2026-12-17). */
  @media (max-width: 559px) {
    .essentials {
      grid-template-columns: 1fr;
      row-gap: 0.55rem;
      padding: 0.8rem 1rem;
    }
    .open .more {
      display: inline;
    }
    .body {
      padding-left: 0;
      border-left: none;
    }
  }
</style>
