<!-- Initial report (Phase 7). Full-screen overlay that assembles a plain-language -->
<!-- first reading of the chart from buildReport(), with a short table of contents, -->
<!-- in-text links that open the element drawers (delegated to the parent via -->
<!-- onnavigate), a card walk-through of the centres, and a closing "Saber más" -->
<!-- AI-handoff (modelled on the drawers' IA section) whose prompt is pre-filled -->
<!-- with the chart's essentials and left open-ended for the user to complete. -->
<script>
  import { t } from '$lib/i18n/index.svelte.js';
  import { untrack } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { renderInline } from '$lib/markup.js';
  import { buildReport, buildReportPrompt } from '$lib/hd/report.js';
  import { AIS, getPreferredAI, setPreferredAI, openAI } from '$lib/ai/handoff.js';
  import { focusTrap } from './focus-trap.js';
  import { scrollLock } from './scroll-lock.js';

  /**
   * @type {{
   *   open?: boolean,
   *   chart?: any,
   *   shareUrl?: string | null,
   *   startAt?: string | null,
   *   onclose: () => void,
   *   onnavigate?: (kind: string, key: string) => void,
   *   ondownloadpdf?: (data: { sections: any[] }) => Promise<void> | void,
   *   onshare?: () => void
   * }}
   */
  let { open = false, chart = null, shareUrl = null, startAt = null, onclose, onnavigate, ondownloadpdf, onshare } = $props();

  const sections = $derived(open && chart ? buildReport(chart) : []);
  const prompt = $derived(open && chart ? buildReportPrompt(chart, undefined, shareUrl) : '');

  // Short labels for the table of contents (section titles are longer).
  const TOC = $derived(t('reportUi.toc'));

  /** @type {HTMLDivElement | undefined} */
  let bodyEl = $state();

  // Scroll-spy: the TOC chip of the section currently in view lights up (and
  // updates as you scroll or when you click a chip). A rect-based scroll handler
  // rather than IntersectionObserver — it doesn't depend on the scroll root's
  // measured height, which the flex layout can report oddly mid-transition.
  // aug 2026.
  let activeSection = $state(null);
  $effect(() => {
    // Re-run once the sections are in the DOM (reading sections.length tracks it).
    if (!open || !bodyEl || !sections.length) return;
    const el = bodyEl;
    const onScroll = () => {
      const secs = [...el.querySelectorAll('section[id^="report-"]')];
      if (!secs.length) return;
      // The current section is the last one whose top has passed ~110px below
      // the scroll container's top edge.
      const mark = el.getBoundingClientRect().top + 110;
      let current = secs[0];
      for (const s of secs) {
        if (s.getBoundingClientRect().top <= mark) current = s;
      }
      activeSection = current.id.replace('report-', '');
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  });

  // ── "Saber más usando IA" handoff state (same machinery as the drawers). ──
  let aiOpen = $state(false);
  let showPrompt = $state(true); // visible by default here
  let copied = $state(false);
  let pdfBusy = $state(false);
  /** @type {{ id: string, label: string, icon: string } | null} */
  let preferred = $state(null);
  let editedPrompt = $state('');
  /** @type {HTMLTextAreaElement | undefined} */
  let promptEl = $state();
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let copyTimer;

  $effect(() => {
    if (!open) return;
    untrack(() => {
      if (bodyEl) bodyEl.scrollTop = 0;
      aiOpen = false;
      showPrompt = true;
      copied = false;
      pdfBusy = false;
      preferred = getPreferredAI();
    });
    // Re-seed the editable prompt whenever the chart's prompt changes.
    editedPrompt = prompt;
  });

  // Keep the textarea sized to its content.
  $effect(() => {
    editedPrompt;
    if (promptEl) {
      promptEl.style.height = 'auto';
      promptEl.style.height = promptEl.scrollHeight + 'px';
    }
  });

  // Opened at a given section (the chart's newcomer hint links straight to the
  // closing AI prompt): jump there once the sections are in the DOM.
  $effect(() => {
    if (!open || !startAt || !bodyEl || !sections.length) return;
    const id = startAt;
    untrack(() => requestAnimationFrame(() => bodyEl?.querySelector(`#report-${id}`)?.scrollIntoView({ block: 'start' })));
  });

  function onkeydown(e) {
    if (e.key === 'Escape' && open) onclose?.();
  }

  function scrollTo(id) {
    bodyEl?.querySelector(`#report-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // In-text links ([label](kind:key)) open the matching element drawer.
  function navFromEvent(e) {
    const link = e.target.closest?.('[data-link]');
    if (!link) return;
    e.preventDefault();
    const raw = link.dataset.link;
    const i = raw.indexOf(':');
    const kind = raw.slice(0, i);
    const key = raw.slice(i + 1);
    // `section:` links scroll within the report; everything else opens the
    // matching element drawer (owned by the parent).
    if (kind === 'section') scrollTo(key);
    else onnavigate?.(kind, key);
  }
  function onContentKeydown(e) {
    if (e.key === 'Enter' || e.key === ' ') navFromEvent(e);
  }

  function flagCopied() {
    copied = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), 2000);
  }
  function copyPrompt() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(editedPrompt).then(flagCopied).catch(() => fallbackCopy(editedPrompt));
    } else {
      fallbackCopy(editedPrompt);
    }
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) flagCopied();
    } catch {
      // Give up silently — the prompt is visible to copy by hand.
    }
  }
  async function downloadPdf() {
    if (pdfBusy) return;
    pdfBusy = true;
    try {
      // The parent owns the chart capture (the cover image) and the jsPDF call;
      // we hand it the assembled report sections so it doesn't re-derive them.
      // (The on-screen "Saber más" prompt below is intentionally not in the PDF.)
      await ondownloadpdf?.({ sections });
    } finally {
      pdfBusy = false;
    }
  }
  function aiButtonClick() {
    if (preferred) openAI(preferred, editedPrompt);
    else aiOpen = !aiOpen;
  }
  function chooseAI(ai) {
    setPreferredAI(ai.id);
    preferred = ai;
    aiOpen = false;
    openAI(ai, editedPrompt);
  }
</script>

<svelte:window {onkeydown} />

{#if open && chart}
  <div class="scrim" onclick={onclose} role="presentation" transition:fade={{ duration: 150 }}></div>
  <aside class="report" role="dialog" aria-modal="true" aria-label={t('reportUi.eyebrow')} use:focusTrap use:scrollLock transition:fly={{ y: 30, duration: 220 }}>
    <header>
      <div>
        <div class="eyebrow">{t('reportUi.eyebrow')}</div>
        <h2>{t('reportUi.title')}</h2>
      </div>
      <div class="head-actions">
        <button
          class="share-btn"
          type="button"
          onclick={() => onshare?.()}
          title="Compartir enlace al informe"
          aria-label={t('reportUi.shareAria')}
        >
          <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
        </button>
        <button
          class="pdf-btn"
          type="button"
          onclick={downloadPdf}
          disabled={pdfBusy}
          title={pdfBusy ? t('reportUi.pdfBusy') : t('reportUi.pdfAria')}
          aria-label={t('reportUi.pdfAria')}
        >
          {#if pdfBusy}
            <svg class="ic spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
          {:else}
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3v12" /><path d="m8 11 4 4 4-4" /><path d="M4 21h16" />
            </svg>
          {/if}
          <span class="pdf-lbl">PDF</span>
        </button>
        <button class="close" type="button" onclick={onclose} aria-label={t('drawerUi.close')}>✕</button>
      </div>
    </header>

    <nav class="toc" aria-label={t('reportUi.sectionsAria')}>
      {#each sections as s}
        <button class="toc-chip" class:hl={s.id === 'practice'} class:active={activeSection === s.id} type="button" onclick={() => scrollTo(s.id)}>{TOC[s.id] ?? s.title}</button>
      {/each}
      <button class="toc-chip" class:active={activeSection === 'handoff'} type="button" onclick={() => scrollTo('handoff')}>{t('reportUi.learnMore')}</button>
    </nav>

    <div class="body" bind:this={bodyEl} role="presentation" onclick={navFromEvent} onkeydown={onContentKeydown}>
      {#if chart?.meta?.birth?.timeUnknown}
        <!-- Same note (and gold triangle) the chart page shows under the birth
             line, so an unknown time is flagged before any personal claim. -->
        <p class="time-notice">
          <svg class="warn-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"
            ><path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /><path
              d="M8 6v3.6"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            /><circle cx="8" cy="11.6" r="0.9" fill="currentColor" /></svg
          >{t('chart.timeUnknownNote')}
        </p>
      {/if}
      {#each sections as s}
        <section id={`report-${s.id}`}>
          <h3>{s.title}</h3>
          {#each s.paragraphs as p}
            {#if typeof p === 'string'}
              <p>{@html renderInline(p)}</p>
            {:else if p.bullets}
              <ul class="rbullets">
                {#each p.bullets as b}
                  <li>
                    {#if Array.isArray(b)}
                      {#each b as par}<p class="bpar">{@html renderInline(par)}</p>{/each}
                    {:else if b && b.head}
                      <!-- Bullet with two sub-bullets then a tail paragraph (the
                           signals bullet: alignment / misalignment + the rest). -->
                      <p class="bpar">{@html renderInline(b.head)}</p>
                      <ul class="rsub">
                        {#each b.sub as sb}<li>{@html renderInline(sb)}</li>{/each}
                      </ul>
                      {#if b.tail}<p class="bpar">{@html renderInline(b.tail)}</p>{/if}
                    {:else}{@html renderInline(b)}{/if}
                  </li>
                {/each}
              </ul>
            {:else if p.subhead}
              <p class="subhead">{@html renderInline(p.subhead)}</p>
            {/if}
          {/each}
          {#if s.items}
            <div class="centres">
              {#each s.items as c}
                <div class="ccard" class:open={!c.defined}>
                  <div class="cchip">
                    <span class="cname">{c.title}</span>
                    <span class="ctag">{c.defined ? t('reportUi.tagDefined') : t('reportUi.tagOpen')}</span>
                  </div>
                  <p>{@html renderInline(c.fn)}</p>
                  <p>{@html renderInline(c.state)}</p>
                </div>
              {/each}
            </div>
          {/if}
        </section>
      {/each}

      <!-- Closing handoff, styled like the drawers' "Saber más usando IA". -->
      <section id="report-handoff" class="handoff">
        <h3>{t('reportUi.learnMore')}</h3>
        <p>{t('reportUi.closingNote')}</p>

        <div class="menu-head">
          <span class="ia-label">{t('ai.heading')}</span>
          <span class="ia-dash" aria-hidden="true">—</span>
          <span class="ia-angle">{t('ai.angleChart')}</span>
        </div>

        <div class="menu">
          {#if preferred}
            <div class="split" class:act={aiOpen}>
              <button class="split-go" type="button" onclick={() => openAI(preferred, editedPrompt)}>
                <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6" /><path d="M10 14 21 3" />
                </svg>
                {preferred.label}
                <svg class="ai-logo" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={preferred.icon} /></svg>
              </button>
              <button class="split-toggle" type="button" onclick={() => (aiOpen = !aiOpen)} aria-label={t('ai.switchAi')}>
                <svg class="chev" class:up={aiOpen} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
            </div>
          {:else}
            <button class="mbtn" class:act={aiOpen} type="button" onclick={aiButtonClick}>
              <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6" /><path d="M10 14 21 3" />
              </svg>
              Abrir IA
              <svg class="chev" class:up={aiOpen} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          {/if}
          <button class="mbtn" type="button" onclick={copyPrompt}>
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            Copiar prompt
          </button>
        </div>

        {#if aiOpen}
          <ul class="ai-list">
            {#each AIS as ai}
              <li>
                <button type="button" onclick={() => chooseAI(ai)}>
                  <svg class="ai-logo" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={ai.icon} /></svg>
                  {ai.label}
                </button>
              </li>
            {/each}
            <li class="note">{t('ai.otherNote')}</li>
          </ul>
        {/if}

        <div class="subrow">
          <button class="vedit" type="button" onclick={() => (showPrompt = !showPrompt)} aria-expanded={showPrompt}>
            {showPrompt ? t('reportUi.hidePrompt') : t('reportUi.showPrompt')}
          </button>
          {#if copied}
            <span class="copied" transition:fade={{ duration: 120 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 6" /></svg>
              Copiado
            </span>
          {/if}
        </div>

        {#if showPrompt}
          <textarea class="pbox" bind:this={promptEl} bind:value={editedPrompt}></textarea>
        {/if}
      </section>
    </div>
  </aside>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    z-index: 50;
  }
  .report {
    position: fixed;
    z-index: 51;
    left: 50%;
    bottom: 0;
    transform: translateX(-50%);
    width: 100%;
    max-width: 680px;
    /* dvh, not vh: on mobile the overlay is anchored to the bottom, and vh is the
       *large* viewport (address bar hidden), so a 92vh sheet pushed its top —
       header and close button — up behind the address bar, out of reach. dvh
       tracks the visible viewport, so the top stays on-screen. */
    height: 92vh;
    height: 92dvh;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 16px 16px 0 0;
    overflow: hidden;
  }
  @media (min-width: 720px) {
    .report {
      top: 50%;
      bottom: auto;
      transform: translate(-50%, -50%);
      height: 88vh;
      height: 88dvh;
      border-radius: 16px;
    }
  }
  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 1.1rem 1.2rem 0.8rem;
    border-bottom: 1px solid var(--border);
    flex: none;
  }
  .eyebrow {
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
  }
  h2 {
    font-size: 1.25rem;
    font-weight: 500;
    margin: 0.2rem 0 0;
  }
  .head-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: none;
  }
  /* Primary action in the header: a gold pill, matching the chart page's
     report button and the overlay's gold accents. */
  .pdf-btn,
  .share-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--accent-soft);
    border: 1px solid var(--accent);
    color: var(--accent);
    border-radius: 999px;
    padding: 0.32rem 0.7rem;
    font-family: inherit;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
  }
  .share-btn {
    padding: 0.32rem 0.55rem;
  }
  .pdf-btn:hover:not(:disabled),
  .share-btn:hover {
    background: var(--accent);
    color: #1a1408;
  }
  .pdf-btn:disabled {
    cursor: progress;
    opacity: 0.7;
  }
  .pdf-btn .ic,
  .share-btn .ic {
    width: 15px;
    height: 15px;
    flex: none;
  }
  .spin {
    animation: report-spin 0.8s linear infinite;
  }
  @keyframes report-spin {
    to {
      transform: rotate(360deg);
    }
  }
  .close {
    background: none;
    border: none;
    color: var(--text-muted);
    font-size: 1.1rem;
    cursor: pointer;
    padding: 0.2rem 0.4rem;
    line-height: 1;
  }
  .close:hover {
    color: var(--text);
  }
  .time-notice {
    margin: 0 0 1.2rem;
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--accent-soft);
    border-radius: 10px;
    background: var(--surface-2);
    color: var(--text-muted);
    font-size: 0.88rem;
    line-height: 1.5;
  }
  /* Not the ⚠ character: iOS draws it as a yellow emoji (same as the chart page). */
  .warn-icon {
    display: inline-block;
    width: 0.95em;
    height: 0.95em;
    margin-right: 0.35em;
    vertical-align: -0.12em;
    color: var(--accent);
  }
  .toc {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    padding: 0.7rem 1.2rem;
    border-bottom: 1px solid var(--border);
    flex: none;
  }
  .toc-chip {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 0.74rem;
    padding: 0.2rem 0.6rem;
    cursor: pointer;
  }
  .toc-chip:hover,
  .toc-chip:focus-visible {
    border-color: var(--accent);
    color: var(--text);
    outline: none;
  }
  /* "Vivir tu diseño" is the heart of the report, so its index chip is nudged
     forward with bold text — emphasis, NOT the active-chip look (author, aug
     2026: gold-active would read as "this section is selected"). */
  .toc-chip.hl {
    font-weight: 700;
    color: var(--text);
  }
  /* The section currently in view (scroll-spy): the active-chip gold treatment.
     Coexists with .hl (bold) when "Vivir tu diseño" is the one in view. */
  .toc-chip.active {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .body {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    padding: 0.5rem 1.2rem 2rem;
  }
  section {
    padding: 1.6rem 0;
    border-bottom: 1px solid #202024;
    scroll-margin-top: 0.5rem;
  }
  section:last-child {
    border-bottom: none;
  }
  /* Gold section titles, larger, with a touch of tracking, so the report reads
     as a sequence of clear chapters rather than a wall of text. */
  h3 {
    font-size: 1.12rem;
    font-weight: 600;
    color: var(--accent);
    letter-spacing: 0.01em;
    margin: 0 0 0.8rem;
  }
  /* Sub-heading inside a section (e.g. "Tú eres un Manifestador"). Styled as a
     soft accent pill — clearly a highlight, but distinct from the gold section
     titles so it can't be mistaken for one. */
  .subhead {
    display: inline-block;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
    background: var(--accent-soft);
    border: 1px solid var(--accent);
    border-radius: 999px;
    padding: 0.25rem 0.8rem;
    margin: 1.6rem 0 0.2rem;
  }
  /* Bulleted list (the five types in "Tu tipo"). */
  .rbullets {
    margin: 0.75rem 0 0;
    padding-left: 1.15rem;
  }
  .rbullets li {
    font-size: 0.92rem;
    line-height: 1.6;
    color: #c4c4ca;
    margin: 0.5rem 0 0;
  }
  .rbullets li::marker {
    color: var(--accent);
  }
  /* A bullet may carry several paragraphs (the two profile lines). They must
     share the bullet's left margin instead of dropping back to the section's. */
  .rbullets li .bpar {
    margin: 0;
  }
  .rbullets li .bpar + .bpar {
    margin-top: 0.55rem;
  }
  /* The tail paragraph follows the sub-bullet list (not another .bpar), so it
     needs its own top gap — a touch more air after "misalignment". */
  .rbullets li .rsub + .bpar {
    margin-top: 0.7rem;
  }
  /* Sub-bullets inside a bullet (alignment / misalignment under "Signals"). */
  .rsub {
    margin: 0.35rem 0 0;
    padding-left: 1.05rem;
    list-style: circle;
  }
  .rsub li {
    font-size: 0.9rem;
    line-height: 1.5;
    color: #c4c4ca;
    margin: 0.15rem 0 0;
  }
  .rsub li::marker {
    color: var(--text-muted);
  }
  p {
    font-size: 0.92rem;
    line-height: 1.65;
    color: #c4c4ca;
    margin: 0.75rem 0 0;
  }
  p:first-of-type {
    margin-top: 0;
  }
  /* {@html} content isn't scoped — target it globally inside the body. */
  .body :global(strong) {
    color: var(--text);
    font-weight: 600;
  }
  .body :global(em) {
    font-style: italic;
  }
  .body :global(.ilink) {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: #6a6a72;
    text-underline-offset: 2px;
    cursor: pointer;
  }
  .body :global(.ilink:hover),
  .body :global(.ilink:focus-visible) {
    color: var(--text);
    text-decoration-color: var(--accent);
    outline: none;
  }
  /* Centre walk-through as cards with a name chip + state tag. */
  .centres {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin-top: 1rem;
  }
  .ccard {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-left: 3px solid var(--accent);
    border-radius: 10px;
    padding: 0.8rem 0.9rem 0.9rem;
  }
  .ccard.open {
    border-left-color: #46465a;
  }
  .cchip {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    margin-bottom: 0.3rem;
  }
  .cname {
    font-size: 0.98rem;
    font-weight: 600;
    color: var(--text);
  }
  .ctag {
    font-size: 0.64rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .ccard.open .ctag {
    color: #8a8a93;
  }
  .ccard p {
    font-size: 0.88rem;
    margin-top: 0.45rem;
  }
  /* ── Handoff ("Saber más usando IA"), mirrors ElementInfo. ── */
  .handoff {
    margin-top: 0.4rem;
  }
  .menu-head {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.4rem;
    /* Clear air between the «Saber más» note and the AI block (author,
       2026-12-10): they read as one paragraph otherwise. */
    margin-top: 2.8rem;
  }
  .ia-label,
  .ia-angle {
    font-size: 0.7rem;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #8a8a93;
  }
  .ia-dash {
    color: #8a8a93;
  }
  .ia-angle {
    color: var(--accent);
  }
  .menu {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.9rem;
  }
  .mbtn,
  .split {
    flex: 1;
    min-width: 0;
  }
  .mbtn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 0.55rem 0.5rem;
    color: var(--text);
    font-family: inherit;
    font-size: 0.8rem;
    cursor: pointer;
    white-space: nowrap;
  }
  .mbtn:hover {
    border-color: #3a3a42;
  }
  .mbtn.act {
    border-color: var(--accent);
  }
  .split {
    display: flex;
    border: 1px solid var(--border);
    border-radius: 9px;
    overflow: hidden;
  }
  .split.act {
    border-color: var(--accent);
  }
  .split-go {
    flex: 1;
    min-width: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    background: var(--surface-2);
    border: none;
    color: var(--text);
    font-family: inherit;
    font-size: 0.8rem;
    padding: 0.55rem 0.4rem;
    cursor: pointer;
    white-space: nowrap;
  }
  .split-toggle {
    background: var(--surface-2);
    border: none;
    border-left: 1px solid var(--border);
    color: var(--text-muted);
    padding: 0 0.45rem;
    cursor: pointer;
  }
  .split-toggle:hover {
    color: var(--text);
  }
  .ic {
    width: 15px;
    height: 15px;
    color: var(--accent);
    flex: none;
  }
  .ai-logo {
    width: 15px;
    height: 15px;
    color: var(--text);
    flex: none;
  }
  .chev {
    width: 14px;
    height: 14px;
    color: var(--text-muted);
    transition: transform 120ms;
    flex: none;
  }
  .chev.up {
    transform: rotate(180deg);
    color: var(--accent);
  }
  .ai-list {
    list-style: none;
    margin: 0.6rem 0 0;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 9px;
    overflow: hidden;
  }
  .ai-list li {
    border-bottom: 1px solid var(--border);
  }
  .ai-list li:last-child {
    border-bottom: none;
  }
  .ai-list button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: none;
    border: none;
    color: var(--text);
    font-family: inherit;
    font-size: 0.82rem;
    padding: 0.6rem 0.7rem;
    cursor: pointer;
  }
  .ai-list button:hover {
    background: var(--surface-2);
  }
  .note {
    font-size: 0.72rem;
    line-height: 1.5;
    color: #76767e;
    padding: 0.55rem 0.7rem;
  }
  .subrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-top: 0.5rem;
  }
  .vedit {
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    font-family: inherit;
    font-size: 0.78rem;
    color: #8a8a93;
    cursor: pointer;
  }
  .vedit:hover {
    color: var(--text);
  }
  .copied {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--success);
    font-size: 0.78rem;
  }
  .copied svg {
    width: 14px;
    height: 14px;
  }
  .pbox {
    width: 100%;
    box-sizing: border-box;
    min-height: 5rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 0.6rem 0.7rem;
    margin-top: 0.6rem;
    font-family: inherit;
    font-size: 0.8rem;
    line-height: 1.55;
    color: var(--text);
    resize: vertical;
    overflow: hidden;
  }
  .pbox:focus {
    outline: none;
    border-color: var(--accent);
  }
</style>
