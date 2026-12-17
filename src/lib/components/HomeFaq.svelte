<!-- AI-authored — FAQ at the foot of the home (2026-12-17, marketing batch). -->
<!-- Replaces the "¿Qué es el Diseño Humano?" modal: its text (the initial -->
<!-- report's opening) is now the first, folded answer here, reached from the -->
<!-- link under the tagline. Being in the prerendered HTML, crawlers read it, -->
<!-- which the on-demand modal never let them do. Answers fold (<details>) so -->
<!-- the section stays short and never pushes the saved charts around. -->
<script>
  import { t } from '$lib/i18n/index.svelte.js';
  import { renderInline } from '$lib/markup.js';
  import { faqItems, whatIsBlocks, WHAT_IS_ID } from './home-faq.js';

  // Rendered inside the PRERENDERED home: the language comes from the route as
  // a prop, never from the shared module state (docs/fase-m-multilingue.md §3).
  /** @type {{ lang: string }} */
  let { lang } = $props();

  const tr = (k) => t(k, null, lang);
  const blocks = $derived(whatIsBlocks(lang));
  const items = $derived(faqItems(lang));

  // Accordion (author, 2026-12-17): opening one closes the others. The shared
  // name attribute does it natively in current browsers; this covers older
  // ones (Safari before 17.2, Firefox before 130).
  /** @param {Event} e */
  function onToggle(e) {
    const el = /** @type {HTMLDetailsElement} */ (e.currentTarget);
    if (!el.open) return;
    for (const d of el.parentElement?.querySelectorAll('details[open]') ?? []) {
      if (d !== el) d.removeAttribute('open');
    }
  }

  // "Rellena el formulario": back up to the form, focus on the first field.
  function toForm(e) {
    e.preventDefault();
    // Focus first: a focus() during a smooth scroll cancels the scroll in Chrome.
    document.querySelector('main form input')?.focus({ preventScroll: true });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
</script>

<section class="faq" aria-labelledby="faq-heading">
  <h2 id="faq-heading">{tr('faq.heading')}</h2>

  <details id={WHAT_IS_ID} name="home-faq" ontoggle={onToggle}>
    <summary>{tr('whatHd.link')}</summary>
    <div class="answer">
      {#each blocks as b}
        {#if b.subhead}
          <p class="subhead">{b.subhead}</p>
        {:else}
          <p>{@html renderInline(b.text)}</p>
        {/if}
      {/each}
      <p class="invite"><a href="#top" onclick={toForm}>{tr('whatHd.inviteLink')}</a>{tr('whatHd.inviteRest')}</p>
    </div>
  </details>

  {#each items as it (it.key)}
    <details name="home-faq" ontoggle={onToggle}>
      <summary>{it.q}</summary>
      <div class="answer">
        {#each it.blocks as b}
          {#if 'list' in b}
            <ul>{#each b.list as li}<li>{@html renderInline(li)}</li>{/each}</ul>
          {:else}
            <p>{@html renderInline(b.p)}</p>
          {/if}
        {/each}
      </div>
    </details>
  {/each}
</section>

<style>
  .faq {
    margin-top: 2.75rem;
    border-top: 1px solid var(--border);
    padding-top: 1.75rem;
    text-align: left;
  }
  h2 {
    font-size: 0.8rem;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    margin: 0 0 0.6rem;
  }
  details {
    border-bottom: 1px solid var(--border);
    /* Lands below the page top with some air when jumped to from the tagline. */
    scroll-margin-top: 1.5rem;
  }
  summary {
    list-style: none;
    cursor: pointer;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    /* Tall enough to be an easy tap target (UX-3). */
    padding: 0.8rem 0;
    font-size: 0.92rem;
    color: var(--text);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  /* A plus that turns into a minus: the same quiet affordance as a chevron,
     without an icon font. */
  summary::after {
    content: '+';
    flex: none;
    color: var(--text-muted);
    font-size: 1.05rem;
    line-height: 1;
  }
  details[open] summary::after {
    content: '−';
  }
  summary:hover,
  summary:hover::after,
  summary:focus-visible,
  details[open] > summary,
  details[open] > summary::after {
    color: var(--accent);
  }
  summary:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: 4px;
  }
  /* Each open answer sits in a box of its own (author, 2026-12-17). */
  .answer {
    margin: 0 0 1rem;
    padding: 0.85rem 1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .answer p {
    font-size: 0.88rem;
    line-height: 1.6;
    color: #c4c4ca;
    margin: 0.6rem 0 0;
  }
  .answer ul {
    margin: 0.5rem 0 0;
    padding-left: 1.1rem;
  }
  .answer li {
    font-size: 0.88rem;
    line-height: 1.6;
    color: #c4c4ca;
  }
  .answer li + li {
    margin-top: 0.2rem;
  }
  .answer li::marker {
    color: var(--accent);
  }
  .answer p:first-child {
    margin-top: 0;
  }
  .answer p.subhead {
    font-weight: 600;
    color: var(--accent);
    margin-top: 1.3rem;
  }
  .answer p.invite {
    margin-top: 1.3rem;
    color: var(--text);
  }
  .answer a {
    color: var(--accent);
    text-decoration: none;
  }
  .answer a:hover,
  .answer a:focus-visible {
    text-decoration: underline;
  }
  .answer :global(strong) {
    color: var(--text);
    font-weight: 600;
  }
  .answer :global(em) {
    font-style: italic;
  }
</style>
