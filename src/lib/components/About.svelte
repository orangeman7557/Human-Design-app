<!-- AI-authored — "acerca de" footer link + light info modal (Phase 6.F). -->
<!-- A discreet, underlined footer link opens a compact modal: a few credit / -->
<!-- license lines plus minimal disclaimers (kept mainly for the US market). -->
<!-- "Reportar un fallo" lives in its own footer link; the support row (send -->
<!-- love + buy me a coffee) was added closing Phase L (jul 2026). -->
<script>
  import { getLocale } from '$lib/i18n/index.svelte.js';
  import { routeT } from '$lib/i18n/route-t.svelte.js';
  import { fade, fly } from 'svelte/transition';
  import { focusTrap } from './focus-trap.js';
  import { scrollLock } from './scroll-lock.js';

  /**
   * @type {{
   *   version?: string,
   *   onElement?: (kind: string, key: string) => void,
   *   onMessage?: () => void
   * }}
   * onElement (chart page only) opens an element's drawer — used by the
   * "Manifestador" link. Where it's not provided (home page, no drawer system)
   * the word renders as plain text.
   * onMessage opens the "report a bug" modal preset to a message; wired by the
   * footer to the sibling ReportBug component.
   */
  let { onElement, onMessage, version = '' } = $props();

  // Route-bound: the footer link renders inside the PRERENDERED home, where the
  // shared module locale races between /en and /es (see route-t.svelte.js).
  const t = routeT();

  // Two separate modals now (aug 2026): "acerca de" (credits + license) and
  // "donar" (the support cards + party). The donate modal is also reachable
  // from a link inside the about modal.
  let aboutOpen = $state(false);
  let donateOpen = $state(false);
  // Also opened from the chart page's menu (nov 2026), via bind:this.
  export function openAbout() {
    aboutOpen = true;
  }

  const COFFEE_URL = 'https://buymeacoffee.com/orangeman7557';

  // "Send love": each click cycles the heart through vivid colours, pops it,
  // and throws a deliberately over-the-top full-screen party (confetti burst
  // from the heart + emoji flyers) that breaks the app's sobriety for a few
  // seconds. A global click counter lives in Cloudflare KV (/api/love); the
  // party is fully local — if the API is unreachable the counter line hides.
  const BURST_COLORS = ['#e84672', '#d4a657', '#8e6cf0', '#6ec48a', '#5aa9e6', '#e8788a'];
  // No square-tile emojis here (e.g. 🌠 renders as a framed picture on Apple).
  const FLYERS = ['🌟', '⭐', '✨', '🌈', '🦄', '💫', '💖', '🎉'];
  const BASE_LABEL = $derived(t('about.loveBase'));
  // "MÁS" in caps + bold (rendered via {@html}) to invite another tap.
  const MORE_LABEL = $derived(t('about.loveMore'));
  // Escalating thank-yous: one step every 4 clicks so each stays readable,
  // more over-the-top the deeper into the spree.
  const THANKS = $derived(t('about.thanks'));

  /** @type {number | null} global click count; null = unknown → line hidden */
  let loveCount = $state(null);
  /** @type {number | null} distinct senders (approx., per device); null/0 hides the phrase tail */
  let loveSenders = $state(null);
  // "This device already sent love" flag — powers the approximate senders
  // counter (first batched POST carries first: true).
  const SENT_FLAG = 'hd:love-sent';
  let heartColor = $state('');
  // WHAT the heart says, not the words: null is the resting invitation, 'more'
  // the "…MÁS" nudge, a number the thank-you at that step. Holding the text
  // itself froze it in whatever language the modal was built in, so switching
  // language left a Spanish button on an English page (2026-08-24).
  let heartSays = $state(null);
  const heartLabel = $derived(
    heartSays === null ? BASE_LABEL : heartSays === 'more' ? MORE_LABEL : THANKS[heartSays]
  );
  let clicks = 0;
  let partyClicks = 0;
  let pending = 0;
  let flushTimer;
  let labelTimer;
  let heartEl = $state();
  let partyHost = $state();
  let numEl = $state();

  const reducedMotion =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  $effect(() => {
    if (donateOpen) loadCount();
  });

  export function openDonate() {
    aboutOpen = false;
    donateOpen = true;
  }

  function sendMessage() {
    donateOpen = false;
    onMessage?.();
  }

  async function loadCount() {
    try {
      const res = await fetch('/api/love');
      const data = await res.json();
      if (typeof data.count === 'number') loveCount = data.count;
      if (typeof data.senders === 'number') loveSenders = data.senders;
    } catch {
      // offline or counter not provisioned — the heart still works
    }
  }

  // Clicks are batched (900 ms of quiet) so a burst of taps is one request.
  function flushLater() {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(async () => {
      const n = pending;
      pending = 0;
      if (n < 1) return;
      let first = false;
      try {
        first = !localStorage.getItem(SENT_FLAG);
      } catch {
        // storage unavailable — just don't count this device
      }
      try {
        const res = await fetch('/api/love', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(first ? { n, first } : { n })
        });
        const data = await res.json();
        if (typeof data.count === 'number' && data.count > (loveCount ?? 0)) loveCount = data.count;
        if (typeof data.senders === 'number') loveSenders = data.senders;
        if (first && data.count !== null) {
          try {
            localStorage.setItem(SENT_FLAG, '1');
          } catch {
            // ignore — worst case this device counts again another day
          }
        }
      } catch {
        // keep the optimistic local count
      }
    }, 900);
  }

  function sendLove() {
    const color = BURST_COLORS[clicks++ % BURST_COLORS.length];
    heartColor = color;
    if (loveCount !== null) loveCount += 1;
    pending += 1;
    flushLater();

    heartSays = Math.min(Math.floor(partyClicks / 4), THANKS.length - 1);
    partyClicks += 1;
    clearTimeout(labelTimer);
    labelTimer = setTimeout(() => {
      heartSays = 'more';
      partyClicks = 0;
    }, 4000);

    if (reducedMotion) return;
    heartEl?.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.35) rotate(-7deg)', offset: 0.35 },
        { transform: 'scale(0.94)', offset: 0.7 },
        { transform: 'scale(1)' }
      ],
      { duration: 450, easing: 'ease-out' }
    );
    numEl?.animate(
      [
        { transform: 'scale(1.45)' },
        { transform: 'scale(1)' }
      ],
      { duration: 450, easing: 'ease-out' }
    );
    explode(color);
  }

  // Full-screen party: confetti shot from the heart across the viewport plus
  // emoji flyers crossing the screen; deeper into the spree the party jumps up
  // twice — fireworks join at ~8 clicks, light flashes and more of everything
  // at ~16. Elements are plain spans styled inline (Svelte scoping can't reach
  // JS-created nodes), animated with WAAPI and removed when done; a cap keeps
  // runaway clicking cheap.
  function explode(baseColor) {
    if (!partyHost || !heartEl) return;
    if (partyHost.childElementCount > 220) return;
    const tier = partyClicks >= 16 ? 2 : partyClicks >= 8 ? 1 : 0;
    const rect = heartEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const slow = 1 + tier * 0.25;

    for (let i = 0; i < 24 + tier * 8; i++) {
      const p = document.createElement('span');
      const color = i % 3 === 0 ? baseColor : BURST_COLORS[(Math.random() * BURST_COLORS.length) | 0];
      const size = 5 + Math.random() * 7;
      const round = Math.random() < 0.4;
      p.style.cssText = `position:absolute;left:${cx}px;top:${cy}px;width:${size}px;height:${size}px;background:${color};border-radius:${round ? '50%' : '2px'};`;
      partyHost.appendChild(p);
      const angle = Math.random() * 2 * Math.PI;
      const dist = (0.25 + Math.random() * 0.55) * Math.max(W, H);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist * 0.7;
      const fall = 140 + Math.random() * 320;
      p.animate(
        [
          { transform: 'translate(-50%, -50%)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) rotate(${(Math.random() * 360) | 0}deg)`,
            opacity: 1,
            offset: 0.55
          },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + fall}px)) rotate(${(Math.random() * 720 - 360) | 0}deg) scale(0.5)`,
            opacity: 0
          }
        ],
        { duration: (1800 + Math.random() * 1800) * slow, easing: 'cubic-bezier(0.2, 0.5, 0.4, 1)', fill: 'forwards' }
      ).onfinish = () => p.remove();
    }

    for (let i = 0; i < 4 + tier; i++) {
      const e = document.createElement('span');
      e.textContent = FLYERS[(Math.random() * FLYERS.length) | 0];
      const fromLeft = Math.random() < 0.5;
      const y0 = Math.random() * H * 0.85;
      const drift = (Math.random() * 0.5 - 0.25) * H;
      e.style.cssText = `position:absolute;left:${fromLeft ? -70 : W + 70}px;top:${y0}px;font-size:${22 + Math.random() * 22}px;line-height:1;`;
      partyHost.appendChild(e);
      const dx = (fromLeft ? 1 : -1) * (W + 160);
      const tilt = ((Math.random() * 60 - 30) | 0) * (fromLeft ? 1 : -1);
      e.animate(
        [
          { transform: 'translate(0, 0) rotate(0deg)', opacity: 0 },
          { opacity: 1, offset: 0.1 },
          { opacity: 1, offset: 0.85 },
          { transform: `translate(${dx}px, ${drift}px) rotate(${tilt}deg)`, opacity: 0 }
        ],
        { duration: (1600 + Math.random() * 2600) * slow, easing: 'linear', fill: 'forwards' }
      ).onfinish = () => e.remove();
    }

    if (tier >= 1) firework();
    if (tier >= 2) {
      firework();
      flash(W * (0.1 + Math.random() * 0.8), H * (0.1 + Math.random() * 0.5));
    }
  }

  // A rocket climbs from the bottom edge and pops into a radial spark burst
  // with a light flash at the apex.
  function firework() {
    if (!partyHost) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const x0 = W * (0.15 + Math.random() * 0.7);
    const x1 = x0 + (Math.random() * 120 - 60);
    const y1 = H * (0.12 + Math.random() * 0.35);
    const color = BURST_COLORS[(Math.random() * BURST_COLORS.length) | 0];
    const rocket = document.createElement('span');
    rocket.style.cssText = `position:absolute;left:${x0}px;top:${H + 12}px;width:5px;height:14px;border-radius:3px;background:${color};box-shadow:0 0 8px ${color};`;
    partyHost.appendChild(rocket);
    rocket.animate(
      [
        { transform: 'translate(0, 0)' },
        { transform: `translate(${x1 - x0}px, ${y1 - H - 12}px)` }
      ],
      { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)', fill: 'forwards' }
    ).onfinish = () => {
      rocket.remove();
      if (!partyHost) return;
      flash(x1, y1);
      for (let i = 0; i < 18; i++) {
        const s = document.createElement('span');
        const c = Math.random() < 0.3 ? '#fff2cf' : BURST_COLORS[(Math.random() * BURST_COLORS.length) | 0];
        const size = 3 + Math.random() * 4;
        s.style.cssText = `position:absolute;left:${x1}px;top:${y1}px;width:${size}px;height:${size}px;border-radius:50%;background:${c};box-shadow:0 0 6px ${c};`;
        partyHost.appendChild(s);
        const a = (i / 18) * 2 * Math.PI + Math.random() * 0.4;
        const d = 60 + Math.random() * 110;
        s.animate(
          [
            { transform: 'translate(-50%, -50%)', opacity: 1 },
            {
              transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d * 0.9}px))`,
              opacity: 1,
              offset: 0.6
            },
            {
              transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.15}px), calc(-50% + ${Math.sin(a) * d * 0.9 + 40}px)) scale(0.4)`,
              opacity: 0
            }
          ],
          { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(0.1, 0.6, 0.4, 1)', fill: 'forwards' }
        ).onfinish = () => s.remove();
      }
    };
  }

  // Soft radial glint that swells and fades — the "camera flash" sparkle.
  function flash(x, y) {
    if (!partyHost) return;
    const f = document.createElement('span');
    const size = 140 + Math.random() * 160;
    f.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle, rgba(255,250,235,0.95) 0%, rgba(255,220,160,0.35) 40%, rgba(255,220,160,0) 70%);`;
    partyHost.appendChild(f);
    f.animate(
      [
        { transform: 'scale(0.2)', opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { transform: 'scale(1.4)', opacity: 0 }
      ],
      { duration: 650, easing: 'ease-out', fill: 'forwards' }
    ).onfinish = () => f.remove();
  }

  function openElement(kind, key) {
    aboutOpen = false;
    onElement?.(kind, key);
  }

  function onkeydown(e) {
    if (e.key !== 'Escape') return;
    if (donateOpen) donateOpen = false;
    else if (aboutOpen) aboutOpen = false;
  }
</script>

<svelte:window {onkeydown} />

<button class="link" type="button" onclick={() => (donateOpen = true)}>{t('about.donateLink')}</button>
<span aria-hidden="true">·</span>
<button class="link" type="button" onclick={() => (aboutOpen = true)}>{t('about.link')}</button>

{#if aboutOpen}
  <div class="scrim" onclick={() => (aboutOpen = false)} role="presentation" transition:fade={{ duration: 120 }}></div>
  <div class="modal" role="dialog" aria-modal="true" aria-label={t('about.aria')} use:focusTrap use:scrollLock transition:fly={{ y: 12, duration: 180 }}>
    <header>
      <h2>{t('about.title')}</h2>
      <button class="close" type="button" onclick={() => (aboutOpen = false)} aria-label={t('bug.close')}>✕</button>
    </header>

    <div class="facts">
      <p>{t('about.licenseA')}<strong>{t('about.licenseB')}</strong>{t('about.licenseC')}</p>
      <p>
        {t('about.madeA')}{#if onElement}<button type="button" class="tlink" onclick={() => openElement('type', 'manifestor')}>{t('about.madeType')}</button>{:else}{t('about.madeType')}{/if}{t('about.madeB')}
      </p>
      <p>{t('about.contribA')}<button type="button" class="ilink-btn" onclick={openDonate}>{t('about.contribLink')}</button>{t('about.contribB')}</p>
      <p>{t('about.wishA')}<br />{t('about.wishB')}</p>
    </div>

    <p class="fine">
      {t('about.disclaimer')}
    </p>

    {#if version}<p class="fine ver">v{version}</p>{/if}
  </div>
{/if}

{#if donateOpen}
  <div class="scrim" onclick={() => (donateOpen = false)} role="presentation" transition:fade={{ duration: 120 }}></div>
  <div class="modal" role="dialog" aria-modal="true" aria-label={t('about.donateAria')} use:focusTrap use:scrollLock transition:fly={{ y: 12, duration: 180 }}>
    <header>
      <h2>{t('about.donateHeading')}</h2>
      <button class="close" type="button" onclick={() => (donateOpen = false)} aria-label={t('bug.close')}>✕</button>
    </header>

    <p class="donate-intro">{t('about.donateIntro')}</p>
    <p class="donate-intro donate-ways">{t('about.donateWays')}</p>

    <div class="support">
      <button type="button" class="scard" onclick={sendLove}>
        <span class="icon" bind:this={heartEl}>
          <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill={heartColor || 'none'}
              stroke={heartColor || 'currentColor'}
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <span class="slabel">{@html heartLabel}</span>
      </button>

      <a class="scard" href={COFFEE_URL} target="_blank" rel="noopener noreferrer">
        <span class="icon">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 10h12v5.5a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 4 15.5V10z" />
            <path d="M16 11.5h1.5a2.75 2.75 0 0 1 0 5.5H16" />
            <path d="M7.5 7V5.5M10 7V5M12.5 7V5.5" />
          </svg>
        </span>
        <span class="slabel">{t('about.coffee')}</span>
      </a>
    </div>

    {#if loveCount !== null}
      <p class="lovecount">
        <span class="num" bind:this={numEl} style:color={heartColor || null}>{loveCount.toLocaleString(getLocale())}</span>
        {(loveCount === 1 ? t('about.loveOne') : t('about.loveMany')) +
          (loveSenders
            ? t('about.fromWord') +
              loveSenders.toLocaleString(getLocale()) +
              ' ' +
              (loveSenders === 1 ? t('about.senderOne') : t('about.senderMany'))
            : '')}.
      </p>
    {/if}

    <p class="message-line">{t('about.messageA')}<button type="button" class="ilink-btn" onclick={sendMessage}>{t('about.messageLink')}</button>{t('about.messageB')}</p>
  </div>
  <!-- Party layer: sibling of .modal (its transform would trap position:fixed
       children and its overflow would clip the confetti). -->
  <div class="party" bind:this={partyHost} aria-hidden="true"></div>
{/if}

<style>
  /* The footer sets the size/colour; the link just adds a discreet underline. */
  .link {
    position: relative;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  /* Invisible touch area (UX-3): footer links share their line with nothing
     above but the install row, so they take 4px up and the space below. */
  .link::after {
    content: '';
    position: absolute;
    inset: -4px -5px -25px;
  }
  .link:hover {
    color: var(--text-muted);
  }
  .donate-intro {
    margin: 0.9rem 0 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: #c4c4ca;
  }
  /* Second intro paragraph ("Aquí te propongo dos maneras:") — tighter to the
     first, which it continues. */
  .donate-ways {
    margin-top: 0.5rem;
  }
  /* Inline text links inside the modals ("aquí" → donate, "enviarme un
     mensaje" → report form): a discreet underline that brightens on hover,
     matching the drawer's in-text links. */
  .ilink-btn {
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    font: inherit;
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }
  .ilink-btn:hover {
    color: var(--text);
  }
  /* Closing line of the donate modal. */
  .message-line {
    margin: 1rem 0 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: #c4c4ca;
  }
  /* Trailing heart glyph, twin of ReportBug's bug (same size, stroke and
     baseline); upright — only the bug gets the crawling-away tilt. */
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
    width: min(420px, calc(100vw - 2rem));
    max-height: 85vh;
    overflow-y: auto;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.3rem 1.3rem;
    text-align: left;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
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
    line-height: 1;
    padding: 0.15rem 0.3rem;
    cursor: pointer;
  }
  .close:hover {
    color: var(--text);
  }
  .facts {
    margin-top: 0.9rem;
  }
  .facts p {
    font-size: 0.88rem;
    line-height: 1.5;
    color: #c4c4ca;
    margin: 0.35rem 0 0;
  }
  .facts strong {
    font-weight: 600;
  }
  /* "Manifestador" → opens the author's own chart (chart page only). A hidden
     easter egg on purpose (author, jul 2026): it reads as plain body text —
     no underline, no colour, no pointer cursor — so only someone who happens
     to click the word finds it. Keyboard focus still shows a ring, so it is
     not invisible to assistive tech. */
  .tlink {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: inherit;
    cursor: inherit;
    text-decoration: none;
  }
  /* Support row: two sober cards; the heart deliberately breaks the sobriety
     when clicked (colour + full-screen party), the coffee card links to BMC. */
  .support {
    margin-top: 1rem;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
  .scard {
    display: flex;
    flex-direction: column;
    align-items: center;
    /* Centred so the cards stay balanced when a long thank-you label wraps
       to two lines mid-party (the grid row stretches both cards together). */
    justify-content: center;
    gap: 0.45rem;
    padding: 0.85rem 0.5rem 0.75rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.82rem;
    text-align: center;
    text-decoration: none;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
  }
  .scard:hover {
    border-color: #3f3f46;
    color: var(--text);
  }
  /* "MÁS" in the love label: {@html} content isn't scoped, so target it
     globally — bold + accent so it pops and invites another tap. */
  .slabel :global(strong) {
    font-weight: 700;
    color: var(--accent);
  }
  .icon {
    display: inline-flex;
    color: var(--accent);
  }
  .icon svg {
    display: block;
  }
  .icon path {
    transition: fill 0.25s, stroke 0.25s;
  }
  /* Counter line: same voice/size as the credits above; the number takes (and
     keeps) the heart's current colour once clicked. */
  .lovecount {
    margin: 0.6rem 0 0;
    font-size: 0.88rem;
    line-height: 1.5;
    color: #c4c4ca;
  }
  .num {
    display: inline-block;
    font-variant-numeric: tabular-nums;
    transition: color 0.25s;
  }
  .party {
    position: fixed;
    inset: 0;
    z-index: 72;
    pointer-events: none;
    overflow: hidden;
  }
  .fine {
    margin: 1rem 0 0;
    padding-top: 0.85rem;
    border-top: 1px solid var(--border);
    font-size: 0.76rem;
    line-height: 1.55;
    color: #82828a;
  }
  /* Version line: same muted disclaimer text, closing the modal — no second
     divider, just a small gap under the disclaimer. */
  .ver {
    margin-top: 0.6rem;
    padding-top: 0;
    border-top: none;
  }
</style>
