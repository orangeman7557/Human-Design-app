// Server hook (Cloudflare Worker) — Phase L (per-chart previews) + Phase M
// (language routing). Runs for requests the static-asset layer doesn't serve
// (the bare root, legacy links, and the client-rendered /<lang>/chart), and at
// prerender time for the prerendered pages (where it fixes <html lang>).
//
// Responsibilities:
//   1. Bare root `/`     → 307 to /<lang> negotiated from the `hdl` cookie /
//                          Accept-Language (see lib/i18n/locales.js).
//   2. Legacy links      → pre-Phase-M `/chart` and `/privacy` had no language;
//                          all shared chart links were Spanish, so `/chart` →
//                          `/es/chart`; `/privacy` → negotiated.
//   3. /<lang>/chart     → for a person clicking the link (or a link-preview
//                          bot), rewrite <head> with chart-specific Open Graph
//                          in that language (social scrapers don't run the SPA's
//                          JS). For a programmatic client following a shared
//                          link (an AI, a script), serve the full computed
//                          profile as JSON instead — see the request-kind
//                          helpers below (aug 2026). Same for /<lang>/composite
//                          and, since 2026-12-16, the short /<lang>/i/<code>
//                          and /<lang>/c/<code> links, whose `.json` variant
//                          always answers with the raw JSON.
//   4. any /<lang>/…     → set <html lang> to the page's language.
//
// The JSON path decodes the share params and computes the chart edge-side, so
// this Worker now bundles the calc (astronomy-engine, luxon) and tz-lookup —
// unavoidable, since the SPA is client-rendered and a non-JS client can't get
// data any other way. The preview image stays the brand og-image.png (a
// per-chart image would need edge-side bodygraph rendering, out of scope).

import { building } from '$app/environment';
import { DEFAULT_LOCALE, LOCALE_CODES, negotiateLocale } from '$lib/i18n/locales.js';
import { decodeBirth, hasShareParams } from '$lib/hd/share-link.js';
import { computeChart } from '$lib/hd/chart.js';
import { buildProfileJson } from '$lib/hd/profile-json.js';
import { decodeComposite, hasCompositeParams } from '$lib/hd/composite-link.js';
import { computeComposite } from '$lib/hd/composite.js';
import { buildCompositeJson } from '$lib/hd/composite-json.js';
import { buildShortChartUrl, buildShortCompositeUrl, decodeShort, parseShortPath } from '$lib/hd/short-link.js';

/** Escape a string for use inside an HTML attribute / text node. */
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Open Graph copy per language for the /<lang>/chart share preview.
const OG = {
  en: {
    site: 'Human Design Chart',
    title: (name) => (name ? `${name} · Human Design Chart` : 'Human Design Chart'),
    desc: 'Type, strategy, authority, profile, centres and channels. Explore this Human Design chart on HDchart.app.'
  },
  es: {
    site: 'Human Design Chart',
    title: (name) => (name ? `${name} · Carta de Diseño Humano` : 'Carta de Diseño Humano'),
    desc: 'Tipo, estrategia, autoridad, perfil, centros y canales. Explora esta carta de Diseño Humano en HDchart.app.'
  }
};

const OG_LOCALE = { en: 'en_US', es: 'es_ES' };

// Composite share preview (Fase 8): «A + B · Composite Chart», with the two
// first names the link already carries (author, 2026-12-16: the individual
// preview names its person, so the composite should too).
const OG_COMPOSITE = {
  en: {
    site: 'Human Design Chart',
    title: (name) => (name ? `${name} · Composite Chart` : 'Composite Chart · HDchart.app'),
    desc: 'Two Human Design charts overlaid: the type, definition and channels the pair makes together.'
  },
  es: {
    site: 'Human Design Chart',
    title: (name) => (name ? `${name} · Carta compuesta` : 'Carta compuesta · HDchart.app'),
    desc: 'Dos cartas de Diseño Humano superpuestas: el tipo, la definición y los canales que forman juntas.'
  }
};

function chartMeta(url, lang, copy = OG, name = '') {
  const s = copy[lang] ?? copy[DEFAULT_LOCALE];
  const T = esc(s.title(name));
  const D = esc(s.desc);
  const U = esc(`${url.origin}${url.pathname}${url.search}`);
  const image = `${url.origin}/og-image.png`;

  return [
    `<title>${T}</title>`,
    `<meta name="description" content="${D}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(s.site)}" />`,
    `<meta property="og:title" content="${T}" />`,
    `<meta property="og:description" content="${D}" />`,
    `<meta property="og:url" content="${U}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:locale" content="${OG_LOCALE[lang] ?? OG_LOCALE[DEFAULT_LOCALE]}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${T}" />`,
    `<meta name="twitter:description" content="${D}" />`,
    `<meta name="twitter:image" content="${image}" />`
  ].join('\n    ');
}

// ── Shared-chart link: profile as JSON, no client detection (aug 2026) ───────
// The SAME /<lang>/chart?… link must serve the web page to a person AND make
// the computed profile readable to an AI following it from a prompt — WITHOUT
// trying to detect who is asking (header-based detection proved unreliable: a
// browsing AI goes through infra that rewrites headers, so Sec-Fetch/UA are not
// dependable). Instead:
//   - Everyone gets the same HTML, with the full profile embedded as a fallback
//     block (readable text + JSON). A JS client removes it instantly (inline
//     script, before paint); a client that can't run JS keeps and reads it.
//   - As a clean bonus, a client that explicitly asks for JSON only
//     (`Accept: application/json`, no text/html) gets the raw JSON directly.
// This means the chart is computed edge-side for every shared-link view, not
// only for bots — the accepted cost (see BACKLOG).

/** True when the client explicitly wants JSON and not HTML (a direct API/CLI
 *  fetch), so we can skip the HTML and return the raw profile. */
function wantsJsonOnly(req) {
  const accept = req.headers.get('accept') || '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

/** The shared chart's profile plus the short `.json` address of the same
 *  chart, or null if the link doesn't decode to a valid birth. */
async function chartProfile(birth, url, lang) {
  if (!birth) return null;
  // Never let a bad link take the page down: without a profile the route still
  // serves the normal shell, and the client shows its own "invalid link" state.
  try {
    const chart = await computeChart(birth);
    return {
      profile: buildProfileJson(chart, birth, lang),
      jsonUrl: `${buildShortChartUrl(birth, url.origin, lang)}.json`
    };
  } catch {
    return null;
  }
}

/** Compute a shared composite (two charts + the overlay) as JSON, or null.
 *  Measured 2026-12-09: ~1.3 ms warm in V8, about twice one chart. */
async function compositeProfile(rec, url, lang) {
  if (!rec) return null;
  try {
    const [a, b] = await Promise.all([computeChart(rec.a.birth), computeChart(rec.b.birth)]);
    return {
      profile: buildCompositeJson(rec, a, b, computeComposite(a, b), lang),
      jsonUrl: `${buildShortCompositeUrl(rec, url.origin, lang)}.json`
    };
  } catch {
    return null;
  }
}

/** A short composite code back into a composite record, or null. */
function shortComposite(code) {
  const pair = decodeShort(code, 2);
  if (!pair) return null;
  const person = ({ name, ...birth }) => ({ first: (name ?? '').trim() || '?', last: '', birth });
  const a = person(pair[0]);
  const b = person(pair[1]);
  return { name: `${a.first} + ${b.first}`, a, b };
}

/** The raw JSON answer (explicit JSON request or a `.json` address). */
function jsonResponse(profile) {
  return new Response(JSON.stringify(profile, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      'access-control-allow-origin': '*',
      'x-robots-tag': NOINDEX
    }
  });
}

/** Escape text for safe embedding inside a <pre> / HTML text node. Escaping `<`
 *  also neutralises any `</script>` inside the JSON. */
function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

// Fallback copy per language (the individual block used to be Spanish only).
const FB = {
  es: {
    chartH1: 'Carta de Diseño Humano',
    compH1: 'Carta compuesta de Diseño Humano',
    strategy: 'Estrategia', authority: 'Autoridad', profile: 'Perfil', definition: 'Definición', birth: 'Nacimiento',
    together: 'Juntas', theme: 'tema', channels: 'canales',
    fullChart: 'Perfil completo calculado (JSON):',
    fullComp: 'Compuesta completa calculada (JSON):',
    jsonAt: 'Los mismos datos, solo en JSON:'
  },
  en: {
    chartH1: 'Human Design Chart',
    compH1: 'Human Design Composite Chart',
    strategy: 'Strategy', authority: 'Authority', profile: 'Profile', definition: 'Definition', birth: 'Birth',
    together: 'Together', theme: 'theme', channels: 'channels',
    fullChart: 'Full computed profile (JSON):',
    fullComp: 'Full computed composite (JSON):',
    jsonAt: 'The same data, JSON only:'
  }
};

const fbCopy = (lang) => FB[lang] ?? FB.en;

/** The `.json` address line, as a plain link an AI can follow. */
function jsonLine(F, jsonUrl) {
  const u = escHtml(jsonUrl).replace(/"/g, '&quot;');
  return `<p>${F.jsonAt} <a href="${u}">${escHtml(jsonUrl)}</a></p>`;
}

// JS clients don't remove the block any more (author, 2026-12-17): tools that
// run the page's JavaScript before reading it (Firecrawl and the like) were
// left with no data. It is hidden from sight and made inert instead — out of
// the accessibility tree and the tab order — but stays in the DOM as text.
const REMOVE_FALLBACK =
  `<script>(function(){var e=document.getElementById('hd-share-fallback');if(e){e.inert=true;e.setAttribute('aria-hidden','true');e.style.cssText='position:absolute;left:0;top:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';}})();<\/script>`;

/** The body fallback block: a human-readable summary + the full JSON, plus an
 *  inline script that hides it (but keeps it in the DOM) for JS clients. */
function fallbackBlock({ profile, jsonUrl }) {
  const F = fbCopy(profile.language);
  const b = profile.birth || {};
  const name = b.name ? `${b.name} — ` : '';
  const summary =
    `${escHtml(name)}${escHtml(profile.typeLabel)}. ` +
    `${F.strategy}: ${escHtml(profile.strategyLabel)}. ${F.authority}: ${escHtml(profile.authorityLabel)}. ` +
    `${F.profile}: ${escHtml(profile.profile)}. ${F.definition}: ${escHtml(profile.definitionLabel)}. ` +
    `${F.birth}: ${escHtml(b.date ?? '')} ${escHtml(b.time ?? '')} · ${escHtml(b.place ?? '')}.`;
  const json = escHtml(JSON.stringify(profile));
  return (
    `<div id="hd-share-fallback">` +
    `<h1>${F.chartH1}</h1>` +
    `<p>${summary}</p>` +
    jsonLine(F, jsonUrl) +
    `<p>${F.fullChart}</p>` +
    `<pre>${json}</pre>` +
    `</div>` +
    REMOVE_FALLBACK
  );
}

/** Composite version of the fallback block: one line per person, one for the
 *  pair, then the full JSON. Hidden for JS clients, like the other. */
function compositeFallbackBlock({ profile: k, jsonUrl }) {
  const F = fbCopy(k.language);
  const who = (p) =>
    `${escHtml(p.birth?.name ?? '')}: ${escHtml(p.typeLabel)}, ${escHtml(p.authorityLabel)}, ${escHtml(p.profile)}, ${escHtml(p.definitionLabel)}.`;
  const t = k.together;
  const pair = `${F.together}: ${escHtml(t.typeLabel)}, ${escHtml(t.definitionLabel)}, ${F.theme} ${escHtml(t.theme)}, ${t.channels.length} ${F.channels}.`;
  const json = escHtml(JSON.stringify(k));
  return (
    `<div id="hd-share-fallback">` +
    `<h1>${F.compH1}</h1>` +
    `<p>${who(k.people.a)}<br>${who(k.people.b)}<br>${pair}</p>` +
    jsonLine(F, jsonUrl) +
    `<p>${F.fullComp}</p>` +
    `<pre>${json}</pre>` +
    `</div>` +
    REMOVE_FALLBACK
  );
}

// ── Security headers (audit aug 2026) ───────────────────────────────────────
// `static/_headers` only covers what Cloudflare serves as a static asset (the
// prerendered pages and the assets). Everything this Worker answers — the root
// redirect, the legacy redirects and above all `/<lang>/chart`, which is the
// URL people actually share — was going out with no security headers at all.
// The set below mirrors `_headers` so both paths agree; keep them in sync.
//
// `Referrer-Policy` is the one that matters most here: a shared chart URL
// carries the birth data in its query string, so without it the full URL would
// ride in the `Referer` header of any outbound click (the AI handoff links, the
// donate links) straight to a third party.
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  // Belt-and-braces against plain HTTP. The authoritative fix is Cloudflare's
  // "Always Use HTTPS" redirect; this stops a browser that has seen the site
  // once from ever trying HTTP again. No `preload` on purpose — that one is
  // effectively irreversible and needs a deliberate decision.
  'strict-transport-security': 'max-age=15552000; includeSubDomains'
};

// A shared chart URL carries the birth data (name, date, time, coordinates) in
// its query string, and since aug 2026 the Worker also embeds the computed
// profile in the HTML. `robots.txt` says `Allow: /`, so a link pasted on a
// public forum or blog was indexable — someone's birth data in Google's index,
// forever. Link previews are unaffected: social unfurlers don't obey this.
const NOINDEX = 'noindex, nofollow';

/** Staging/preview host? Same test as routes/api/stats and routes/robots.txt. */
function isStagingHost(url) {
  return /^staging\.|-staging\./.test(url.hostname);
}

/** Apply the baseline security headers to a response we are about to return. */
function secure(response) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) response.headers.set(k, v);
  return response;
}

/** The leading path segment if it's a known language, else null. */
function langOf(pathname) {
  const seg = pathname.split('/')[1];
  return LOCALE_CODES.includes(seg) ? seg : null;
}

/** app.html ships lang="en" (the default); swap it for other languages. */
function setHtmlLang(html, lang) {
  return lang === DEFAULT_LOCALE ? html : html.replace('<html lang="en"', `<html lang="${lang}"`);
}

function redirectTo(location) {
  return new Response(null, { status: 307, headers: { location } });
}

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
  const { url } = event;
  const path = url.pathname;

  // Prerender runs this hook too, but there is no real request to harden and
  // the headers belong to the served response, not the built HTML.
  if (building) return handleRequest({ event, resolve });

  return secure(await handleRequest({ event, resolve }));
}

/** @type {import('@sveltejs/kit').Handle} */
async function handleRequest({ event, resolve }) {
  const { url } = event;
  const path = url.pathname;

  // Root/legacy redirects are runtime-only. During prerender none of these
  // paths have a page and nothing links to them, and touching url.search then
  // throws — so skip the redirect logic while building.
  if (!building) {
    // 1. Bare root → negotiate a language and redirect.
    if (path === '/') {
      const lang = negotiateLocale(event.cookies.get('hdl'), event.request.headers.get('accept-language'));
      return redirectTo(`/${lang}${url.search}`);
    }

    // 1b. The analytics dashboard is staging-only, like the endpoint that feeds
    //     it (routes/api/stats). Its data was already gated — this closes the
    //     page itself, which answered 200 on production and advertised that a
    //     dashboard exists (audit aug 2026).
    if (path === '/stats' && !isStagingHost(url)) {
      return new Response('Not found', { status: 404 });
    }

    // 2. Legacy language-less links (pre-Phase-M).
    if (path === '/chart') return redirectTo(`/es/chart${url.search}`);
    if (path === '/privacy') {
      const lang = negotiateLocale(event.cookies.get('hdl'), event.request.headers.get('accept-language'));
      return redirectTo(`/${lang}/privacy`);
    }
  }

  const lang = langOf(path);

  // 3. Shared links. Three addresses carry a chart, all answered the same way:
  //    the short `/<lang>/i/<code>` and `/<lang>/c/<code>` (2026-12-16; the
  //    universal reroute hook sends them to the chart and composite pages) and
  //    the older `/<lang>/chart?…` and `/<lang>/composite?…`. Compute the data
  //    once, then either return it as raw JSON (a `.json` address, or an
  //    explicit JSON request) or embed it in the page as a non-JS fallback —
  //    no client detection (see the note above).
  const short = lang && !building ? parseShortPath(path) : null;
  const isChart = short ? short.kind === 'i' : lang && path === `/${lang}/chart`;
  const isComposite = short ? short.kind === 'c' : lang && path === `/${lang}/composite`;
  if (lang && (isChart || isComposite)) {
    let data = null;
    if (!building) {
      if (isChart) {
        const birth = short ? (decodeShort(short.code, 1)?.[0] ?? null) : hasShareParams(url.searchParams) ? decodeBirth(url.searchParams) : null;
        data = await chartProfile(birth, url, lang);
      } else {
        const rec = short ? shortComposite(short.code) : hasCompositeParams(url.searchParams) ? decodeComposite(url.searchParams) : null;
        data = await compositeProfile(rec, url, lang);
      }
    }

    if (short?.json) {
      if (!data) return new Response('Not found', { status: 404, headers: { 'x-robots-tag': NOINDEX } });
      return jsonResponse(data.profile);
    }
    if (data && wantsJsonOnly(event.request)) return jsonResponse(data.profile);

    // Everyone else → the page with chart-specific OG, plus the embedded fallback.
    const meta = isChart
      ? chartMeta(url, lang, OG, (data?.profile.birth?.name ?? url.searchParams.get('n') ?? '').trim())
      : chartMeta(url, lang, OG_COMPOSITE, (data?.profile.name ?? '').trim());
    const fallback = data ? (isChart ? fallbackBlock(data) : compositeFallbackBlock(data)) : '';
    const page = await resolve(event, {
      transformPageChunk: ({ html }) =>
        setHtmlLang(html.replace('<!--%og%-->', meta).replace('<!--%fallback%-->', fallback), lang)
    });
    page.headers.set('x-robots-tag', NOINDEX);
    return page;
  }

  // 4. Any other page under a language: fix <html lang> (prerender + SSR).
  if (lang) {
    return resolve(event, { transformPageChunk: ({ html }) => setHtmlLang(html, lang) });
  }

  return resolve(event);
}
