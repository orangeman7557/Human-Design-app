<script>
  // "Lo esencial" (UX-5, 2026-12-17): the chart in plain words, folding.
  // Shared by the individual chart and the composite; the page owns the
  // open state (it is remembered across charts and reset by shared links).
  import { renderInline } from '$lib/markup.js';

  /** @type {{ label: string, paragraphs: string[], open: boolean, ontoggle: () => void }} */
  let { label, paragraphs, open, ontoggle } = $props();
</script>

<section class="essentials" class:open>
  <button type="button" class="head" aria-expanded={open} onclick={ontoggle}>
    <span class="label">{label}</span>
    <span class="chev" aria-hidden="true"></span>
  </button>
  {#if open}
    <div class="body">
      {#each paragraphs as p}
        <p>{@html renderInline(p)}</p>
      {/each}
    </div>
  {/if}
</section>

<style>
  .essentials {
    position: relative;
    display: grid;
    grid-template-columns: 6.2rem 1fr;
    column-gap: 1.1rem;
    margin: 0 0 1.1rem;
    padding: 0.95rem 2.6rem 0.95rem 1.1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    /* A faint amber wash from the corner: set apart, without a loud border. */
    background:
      radial-gradient(120% 140% at 0% 0%, #d4a65714 0%, transparent 55%),
      var(--surface);
  }
  .essentials:not(.open) {
    padding-top: 0.7rem;
    padding-bottom: 0.7rem;
  }
  .head {
    all: unset;
    cursor: pointer;
    align-self: start;
  }
  .label {
    display: block;
    padding-top: 0.18rem;
    font-size: 0.66rem;
    font-weight: 500;
    letter-spacing: 0.12em;
    line-height: 1.5;
    text-transform: uppercase;
    color: var(--accent);
  }
  /* The chevron sits in the box's top-right corner; it belongs to the button,
     so the whole header row (label + corner) toggles. */
  .chev {
    position: absolute;
    top: 0.95rem;
    right: 1.05rem;
    width: 0.42rem;
    height: 0.42rem;
    border-right: 1.5px solid var(--text-muted);
    border-bottom: 1.5px solid var(--text-muted);
    transform: rotate(45deg);
    transition: transform 0.18s ease, border-color 0.15s ease;
  }
  .essentials:not(.open) .chev {
    top: 0.8rem;
    transform: rotate(-45deg);
  }
  .head:hover .chev,
  .head:focus-visible .chev {
    border-color: var(--accent);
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
      padding: 0.85rem 2.4rem 0.9rem 1rem;
    }
    .body {
      margin-right: -1.4rem;
      padding-left: 0.9rem;
    }
    .chev {
      top: 0.9rem;
    }
  }
</style>
