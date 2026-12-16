<!-- Edit a composite's two first names, or swap who is A and who is B -->
<!-- (2026-12-16). The title is always «A + B» and can't be typed, so this -->
<!-- dialog only shows it as it will read. Shared by the home's pencil and the -->
<!-- composite page. routeT because the home trigger is prerendered. -->
<script>
  import { fade } from 'svelte/transition';
  import { routeT } from '$lib/i18n/route-t.svelte.js';
  import { focusTrap } from './focus-trap.js';
  import { scrollLock } from './scroll-lock.js';

  /**
   * @type {{
   *   a: string,
   *   b: string,
   *   onSave: (patch: { a: string, b: string, swap: boolean }) => void,
   *   onClose: () => void
   * }}
   */
  let { a, b, onSave, onClose } = $props();

  const t = routeT();

  // The props only seed the fields: the dialog is mounted fresh each time.
  // svelte-ignore state_referenced_locally
  let fA = $state(a);
  // svelte-ignore state_referenced_locally
  let fB = $state(b);
  let swapped = $state(false);
  const origA = () => (swapped ? b : a);
  const origB = () => (swapped ? a : b);
  const title = $derived(`${fA.trim() || origA()} + ${fB.trim() || origB()}`);

  function swap() {
    [fA, fB] = [fB, fA];
    swapped = !swapped;
  }
  function save() {
    onSave({ a: fA.trim() || origA(), b: fB.trim() || origB(), swap: swapped });
  }
  function onkeydown(e) {
    if (e.key === 'Escape') onClose();
  }
</script>

<svelte:window {onkeydown} />

<div class="scrim" onclick={onClose} role="presentation" transition:fade={{ duration: 120 }}></div>
<div class="modal" role="dialog" aria-modal="true" aria-label={t('composite.editNames')} use:focusTrap use:scrollLock>
  <h2 class="mh">{t('composite.editNames')}</h2>
  <p class="preview">{title}</p>
  <div class="pair">
    <div class="pf a">
      <label class="fl" for="cn-a-f"><b>A</b> · {t('composite.firstName')}</label>
      <input id="cn-a-f" class="fi" type="text" maxlength="40" bind:value={fA} />
    </div>
    <button type="button" class="swap" onclick={swap} aria-label={t('composite.swap')} title={t('composite.swap')}>⇄</button>
    <div class="pf b">
      <label class="fl" for="cn-b-f"><b>B</b> · {t('composite.firstName')}</label>
      <input id="cn-b-f" class="fi" type="text" maxlength="40" bind:value={fB} />
    </div>
  </div>
  <div class="mfoot">
    <button type="button" class="btn" onclick={onClose}>{t('composite.cancel')}</button>
    <button type="button" class="btn primary" onclick={save}>{t('composite.saveNames')}</button>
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
    overflow-y: auto;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.2rem 1.2rem;
    text-align: left;
  }
  .mh {
    margin: 0 0 0.4rem;
    font-size: 1rem;
    font-weight: 500;
    color: var(--accent);
  }
  .preview {
    margin: 0 0 0.4rem;
    font-size: 0.95rem;
    color: var(--text);
    overflow-wrap: anywhere;
  }
  .fl {
    display: block;
    margin: 0.6rem 0 0.3rem;
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .fi {
    width: 100%;
    box-sizing: border-box;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    font: inherit;
    padding: 0.55rem 0.65rem;
    outline: none;
  }
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: end;
    gap: 0.5rem;
    margin-top: 0.3rem;
  }
  .swap {
    width: 2.6rem;
    height: 2.45rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    cursor: pointer;
    font-size: 1rem;
  }
  .pf.a .fl b { color: var(--comp-a); }
  .pf.b .fl b { color: var(--comp-b); }
  .pf.a .fi:focus { border-color: var(--comp-a); }
  .pf.b .fi:focus { border-color: var(--comp-b); }
  .mfoot {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;
  }
  .btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text);
    border-radius: var(--radius);
    padding: 0.55rem 1.1rem;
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
</style>
