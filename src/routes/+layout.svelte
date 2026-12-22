<script>
  import '../app.css';
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { afterNavigate } from '$app/navigation';
  import Dialog from '$lib/components/Dialog.svelte';
  import LangSwitch from '$lib/components/LangSwitch.svelte';
  import { getLocale } from '$lib/i18n/index.svelte.js';
  import { ensureBackupRestored } from '$lib/db/charts.js';
  import { trackOpen } from '$lib/analytics.js';
  let { children } = $props();

  // Environment badge driven by the hostname at runtime, not by a build flag:
  // the same code ships everywhere and only lights up on staging hosts
  // (staging.hdchart.app or the *-staging.workers.dev fallback URL).
  const staging = browser && /^staging\.|-staging\./.test(location.hostname);

  // The language tab aligns to the right edge of the page's content column, so
  // it needs that column's width. Each page sets its own `main { max-width }`;
  // keep these in sync if a page's width changes.
  const contentMax = $derived(
    /\/chart(\/|$)/.test($page.url.pathname)
      ? 720
      : /\/privacy(\/|$)/.test($page.url.pathname)
        ? 640
        : 460
  );

  // Keep <html lang> in sync with the active language on client-side navigation
  // (first paint is already correct via the prerendered HTML / the Worker's
  // transformPageChunk), and remember the choice in the `hdl` cookie so the
  // bare-root `/` redirect can honour it (see hooks.server.js). Effects are
  // client-only, so this never runs during prerender.
  $effect(() => {
    const lang = getLocale();
    document.documentElement.lang = lang;
    document.cookie = `hdl=${lang}; path=/; max-age=34560000; samesite=lax`;
  });

  // Kick the cookie-vault restore at boot, whatever the entry route: if the
  // browser purged the local DB (iOS ~7-day rule) the charts come back before
  // the user can act. The home additionally awaits it before listing.
  onMount(() => {
    ensureBackupRestored();
    // One anonymous "open" per app load: a visit, a first-seen device (once
    // ever), and the active language. Buffered and sent on page hide.
    trackOpen(getLocale());
  });

  // A shared link's HTML carries that person's data as a hidden block for AI
  // readers (hooks.server.js). It is only meant for the page it arrived with:
  // once the app navigates on the client it has no reader left, so it goes
  // instead of riding along to the home (test battery 2026-12-18). Never on
  // the first load, so tools that run the page's JS still see it: SvelteKit
  // can report a `from` there too, hence the type and URL checks.
  afterNavigate(({ type, from, to }) => {
    if (type === 'enter' || !from || !to || from.url.href === to.url.href) return;
    document.getElementById('hd-share-fallback')?.remove();
    document.getElementById('hd-json-alt')?.remove();
  });
</script>

<LangSwitch {contentMax} />

{#if staging}
  <div class="env-badge">
    <span>staging</span>
    <a class="stats-link" href="/stats" aria-label="Panel de uso" title="Panel de uso">
      <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
        <rect x="3" y="13" width="4" height="8" rx="1" fill="currentColor" />
        <rect x="10" y="8" width="4" height="13" rx="1" fill="currentColor" />
        <rect x="17" y="4" width="4" height="17" rx="1" fill="currentColor" />
      </svg>
    </a>
  </div>
{/if}

{@render children()}

<!-- Single themed-dialog host for the whole app (prompt / confirm / alert). -->
<Dialog />

<style>
  .env-badge {
    position: fixed;
    top: env(safe-area-inset-top);
    left: 50%;
    transform: translateX(-50%);
    z-index: 1000;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.12rem 0.55rem;
    border: 1px solid var(--accent);
    border-top: none;
    border-radius: 0 0 10px 10px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 0.62rem;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  /* The badge itself ignores pointer events (it overlays the top of the page);
     only the dashboard link is clickable. */
  .env-badge > span {
    pointer-events: none;
  }
  .stats-link {
    display: inline-flex;
    align-items: center;
    color: var(--accent);
    opacity: 0.8;
    pointer-events: auto;
  }
  .stats-link:hover {
    opacity: 1;
  }
</style>
