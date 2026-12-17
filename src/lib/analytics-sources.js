// Where a visit came from, folded into a short, fixed list of buckets
// (2026-12-17). Shared by the client (lib/analytics.js, which classifies) and
// the write endpoint (routes/api/stat, which only accepts these names), so the
// counters stay a closed set: no URL, path or full host is ever sent or kept.
//
// Order matters: the first match wins, so the AI products that live on a
// search company's domain (Gemini on google.com, Copilot on microsoft.com) come
// before the search engines.

/** @type {[string, RegExp][]} */
export const SOURCES = [
  ['chatgpt', /(^|\.)(chatgpt\.com|openai\.com)$/],
  ['claude', /(^|\.)claude\.ai$/],
  ['perplexity', /(^|\.)perplexity\.ai$/],
  ['gemini', /(^|\.)gemini\.google\.com$/],
  ['copilot', /(^|\.)copilot\.microsoft\.com$/],
  ['google', /(^|\.)google\.(com|co|[a-z]{2})(\.[a-z]{2})?$/],
  ['bing', /(^|\.)bing\.com$/],
  ['duckduckgo', /(^|\.)duckduckgo\.com$/],
  ['ecosia', /(^|\.)ecosia\.org$/],
  ['yahoo', /(^|\.)yahoo\.(com|[a-z]{2})(\.[a-z]{2})?$/],
  ['reddit', /(^|\.)reddit\.com$/],
  ['facebook', /(^|\.)(facebook\.com|fb\.com|fb\.me)$/],
  ['instagram', /(^|\.)instagram\.com$/],
  ['x', /(^|\.)(t\.co|twitter\.com|x\.com)$/],
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/],
  ['pinterest', /(^|\.)pinterest\.(com|[a-z]{2})(\.[a-z]{2})?$/],
  ['telegram', /(^|\.)(t\.me|telegram\.org)$/],
  ['whatsapp', /(^|\.)whatsapp\.com$/]
];

/** Every source counter name the server accepts. */
export const SOURCE_KEYS = [
  ...SOURCES.map(([id]) => 'src.' + id),
  'src.other', // some other site linked here
  'src.direct', // typed, bookmarked, an app that sends no referrer (WhatsApp…)
  'land.link' // the visit opened a shared chart link, whatever brought it
];

/**
 * Bucket for a referrer host or a utm_source value (which may be a bare name
 * like "chatgpt.com" or "reddit"). Unknown → 'other'.
 * @param {string} value
 */
export function classifySource(value) {
  const v = String(value || '').toLowerCase().trim();
  if (!v) return 'other';
  const host = v.replace(/^https?:\/\//, '').split('/')[0];
  for (const [id, re] of SOURCES) {
    if (re.test(host) || host === id) return id;
  }
  return 'other';
}
