// Data for the home FAQ (HomeFaq.svelte) and its schema.org FAQPage markup.
// Everything takes the route's language explicitly: the home is prerendered
// for every language in parallel, so nothing here may read the module locale.
import { t } from '$lib/i18n/index.svelte.js';
import { WHAT_IS } from '$lib/hd/content/what-is.js';

/** Anchor of the first question; the link under the tagline jumps here. */
export const WHAT_IS_ID = 'what-is-human-design';

// Order agreed with the author (2026-12-17): what HD is, then the AI question,
// then the way in for someone overwhelmed (start, types, strategy and
// authority), then the doubts someone has in front of the form.
const KEYS = ['ai', 'start', 'types', 'strat', 'data', 'time', 'free', 'others', 'accuracy'];

const stripLinks = (s) => String(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const plain = (s) => stripLinks(s).replace(/\*\*?([^*]+)\*\*?/g, '$1');

/**
 * The report's opening as FAQ answer blocks: the intro and the ant analogy run
 * on as prose (the question already names the subject), the experiment keeps
 * its heading. In-text drawer links ([label](kind:key)) become plain text:
 * there are no drawers on the home.
 * @param {string} lang
 * @returns {({ subhead: string } | { text: string })[]}
 */
export function whatIsBlocks(lang) {
  const w = WHAT_IS[lang] ?? WHAT_IS.en;
  const out = [];
  for (const p of w.intro.paragraphs) out.push({ text: stripLinks(p) });
  for (const p of w.ants.paragraphs) out.push({ text: stripLinks(p) });
  out.push({ subhead: w.experiment.title });
  for (const p of w.experiment.paragraphs) out.push({ text: stripLinks(p) });
  return out;
}

/**
 * The short questions after the first one.
 * @param {string} lang
 */
export function faqItems(lang) {
  return KEYS.map((key) => ({ key, q: t(`faq.${key}Q`, null, lang), a: t(`faq.${key}A`, null, lang) }));
}

/**
 * schema.org FAQPage with the same questions and answers the page shows.
 * @param {string} lang
 */
export function faqJsonLd(lang) {
  const whatIs = whatIsBlocks(lang)
    .filter((b) => 'text' in b)
    .map((b) => plain(b.text))
    .join(' ');
  const entries = [{ q: t('whatHd.link', null, lang), a: whatIs }, ...faqItems(lang)];
  return {
    '@type': 'FAQPage',
    inLanguage: lang,
    mainEntity: entries.map((e) => ({
      '@type': 'Question',
      name: e.q,
      acceptedAnswer: { '@type': 'Answer', text: e.a }
    }))
  };
}
