// Stand-in for jsPDF's optional dependencies (html2canvas, canvg, DOMPurify),
// aliased in vite.config.js. jsPDF only lazy-loads them for `.html()` and
// `addSvgAsImage()`, which report-pdf.js never calls; bundled for real they
// added ~400 kB of chunks that the service worker precached on every release.
// If a future jsPDF call does need one, it fails loudly here: remove the alias.
export default function notBundled() {
  throw new Error('jsPDF optional dependency not bundled (see vite.config.js)');
}
