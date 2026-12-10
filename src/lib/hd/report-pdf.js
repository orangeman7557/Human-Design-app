// Initial-report PDF export (Phase 7 follow-up).
//
// Turns the assembled report (buildReport sections + buildReportPrompt) plus a
// pre-rendered "cover" image (the chart header + summary cards + bodygraph,
// captured on the chart page) into a downloadable PDF. The cover goes first
// (the chart's data + bodygraph), then the report is laid out as real,
// selectable text — so the file stays light and crisp instead of one long
// screenshot.
//
// Dark theme to match the app: the cover image already carries a dark
// background, so a dark page lets it sit seamlessly. jsPDF is imported lazily
// (it's heavy) so it never weighs on first paint.
//
// Pure layout: no calculation, no chart access — it only consumes the data the
// caller passes in, which keeps it testable in plain Node (see the cover image
// supplied as { dataUrl, width, height }).

// A4 in points (jsPDF unit 'pt').
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 48;
const MARGIN_TOP = 54;
const MARGIN_BOTTOM = 54;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const Y_MAX = PAGE_H - MARGIN_BOTTOM;

// App tokens (app.css), as RGB.
const C = {
  bg: [11, 11, 13], // --bg #0b0b0d
  surface2: [30, 30, 34], // --surface-2 #1e1e22
  border: [42, 42, 46], // --border #2a2a2e
  text: [232, 232, 234], // --text #e8e8ea
  muted: [160, 160, 168], // --text-muted #a0a0a8
  body: [196, 196, 202], // report body grey #c4c4ca
  accent: [212, 166, 87] // --accent #d4a657
};

// The in-app cross-reference links (`[label](kind:key)`) mean nothing in a PDF:
// the only live links in the file are the site and the chart's own URL.
const stripLinks = (input) => String(input ?? '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

/** Plain text for headings drawn with doc.text: no links, no emphasis markers. */
const plain = (input) => stripLinks(input).replace(/\*+/g, '');

/** Strip the in-text markup to styled runs: [{ text, bold, italic }]. */
function parseRuns(input) {
  const s = stripLinks(input);
  /** @type {{ text: string, bold: boolean, italic: boolean }[]} */
  const runs = [];
  let bold = false;
  let italic = false;
  let buf = '';
  const flush = () => {
    if (buf) runs.push({ text: buf, bold, italic });
    buf = '';
  };
  for (let i = 0; i < s.length; ) {
    if (s[i] === '*' && s[i + 1] === '*') {
      flush();
      bold = !bold;
      i += 2;
    } else if (s[i] === '*') {
      flush();
      italic = !italic;
      i += 1;
    } else {
      buf += s[i];
      i += 1;
    }
  }
  flush();
  return runs;
}

/** jsPDF layout engine over a single document, tracking the y cursor and
 *  paginating with the dark background repainted on every page. */
function makeLayout(doc, siteUrl) {
  let y = MARGIN_TOP;

  const paintBg = () => {
    doc.setFillColor(...C.bg);
    doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
    // Discreet site attribution at the top of every page (sits above the
    // content, which starts at MARGIN_TOP). Font/size/colour are document
    // state that must be restored: paintBg also runs on mid-paragraph page
    // breaks, and leaking the header style painted the rest of the paragraph
    // gold at 8pt (bug found 2026-07-06).
    const font = doc.getFont();
    const size = doc.getFontSize();
    const color = doc.getTextColor();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...C.accent);
    doc.text('HDchart.app', PAGE_W / 2, 30, { align: 'center', charSpace: 0.8 });
    if (siteUrl) {
      const w = doc.getTextWidth('HDchart.app') + 0.8 * 10;
      doc.link(PAGE_W / 2 - w / 2 - 4, 22, w + 8, 12, { url: siteUrl });
    }
    doc.setFont(font.fontName, font.fontStyle);
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  const newPage = () => {
    doc.addPage();
    paintBg();
    y = MARGIN_TOP;
  };
  // Make sure `space` points of vertical room remain; otherwise break.
  const ensure = (space) => {
    if (y + space > Y_MAX) newPage();
  };
  const setStyle = (bold, italic) =>
    doc.setFont('helvetica', bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal');

  // Word-wrap a run list within [x, x+maxW], advancing y. Whitespace between
  // words collapses at line breaks. y is the baseline of the line being drawn.
  // Font size, style and colour are jsPDF document state that survives addPage,
  // so they're set per-paragraph / per-run, not per word.
  const richText = (runs, { size, color, lineHeight, x = MARGIN_X, maxW = CONTENT_W }) => {
    doc.setFontSize(size);
    doc.setTextColor(...color);
    ensure(lineHeight);
    let cx = x;
    let atLineStart = true;
    for (const run of runs) {
      setStyle(run.bold, run.italic);
      for (const tok of run.text.split(/(\s+)/)) {
        if (!tok) continue;
        if (/^\s+$/.test(tok)) {
          if (!atLineStart) cx += doc.getTextWidth(tok);
          continue;
        }
        const w = doc.getTextWidth(tok);
        if (!atLineStart && cx + w > x + maxW) {
          cx = x;
          y += lineHeight;
          ensure(lineHeight);
        }
        doc.text(tok, cx, y);
        cx += w;
        atLineStart = false;
      }
    }
    y += lineHeight;
  };

  const gap = (h) => {
    y += h;
  };
  const divider = () => {
    ensure(12);
    y += 6;
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_X, y, MARGIN_X + CONTENT_W, y);
    y += 12;
  };

  return {
    paintBg,
    richText,
    gap,
    divider,
    ensure,
    setStyle,
    get y() {
      return y;
    },
    set y(v) {
      y = v;
    }
  };
}

/** Place the cover image fit to the content box, preserving aspect.
 *  `reserve` points are kept free below it (for the chart-link box).
 *  @returns {number} the y just below the image's frame */
function drawCover(doc, L, image, reserve = 0) {
  if (!image?.dataUrl || !image.width || !image.height) return 44;
  // Top-aligned just under the HDchart.app header (not vertically centred):
  // a wide cover left a big empty band above the chart's name.
  const coverTop = 44;
  const maxW = CONTENT_W;
  const maxH = Y_MAX - coverTop - reserve;
  const scale = Math.min(maxW / image.width, maxH / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  const x = MARGIN_X + (maxW - w) / 2;
  const yTop = coverTop;
  doc.addImage(image.dataUrl, 'PNG', x, yTop, w, h, undefined, 'FAST');
  // Subtle frame so the dark image reads as a contained figure.
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.5);
  doc.roundedRect(x - 6, yTop - 6, w + 12, h + 12, 6, 6, 'S');
  return yTop + h + 6;
}

/** Long URLs have no spaces to wrap at: cut them by width, character by character. */
function splitUrl(doc, url, maxW) {
  const lines = [];
  let cur = '';
  for (const ch of url) {
    if (cur && doc.getTextWidth(cur + ch) > maxW) {
      lines.push(cur);
      cur = '';
    }
    cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Height the chart-link box needs, measured with the fonts it will use. */
function chartLinkLayout(doc, url, COVER) {
  const innerW = CONTENT_W - 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const body = doc.splitTextToSize(COVER.linkBody, innerW);
  doc.setFontSize(8);
  const urlLines = splitUrl(doc, url, innerW);
  // Title baseline at +20, body from +34, then the URL lines; 9pt padding below.
  const height = 34 + body.length * 12.5 + 3 + urlLines.length * 11 + 1;
  return { body, urlLines, height, innerW };
}

/** The small "your chart online" box under the bodygraph, with the live link. */
function drawChartLink(doc, top, url, box) {
  const x = MARGIN_X;
  doc.setFillColor(...C.surface2);
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.5);
  // Same width as the cover's frame (which overhangs the image by 6pt).
  doc.roundedRect(x - 6, top, CONTENT_W + 12, box.height, 6, 6, 'FD');
  let y = top + 14 + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.accent);
  doc.text(box.title, x + 14, y, { charSpace: 0.8 });
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...C.body);
  for (const line of box.body) {
    doc.text(line, x + 14, y);
    y += 12.5;
  }
  y += 3;
  doc.setFontSize(8);
  doc.setTextColor(...C.accent);
  for (const line of box.urlLines) {
    doc.text(line, x + 14, y);
    doc.link(x + 14, y - 8, doc.getTextWidth(line), 11, { url });
    y += 11;
  }
}

/** The unknown-birth-time callout: a framed box with a gold warning triangle
 *  (drawn as vectors: the ⚠ glyph is not in jsPDF's standard fonts). */
function drawTimeNotice(doc, L, text) {
  const x = MARGIN_X;
  const textX = x + 30;
  const innerW = CONTENT_W - 44;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const lines = doc.splitTextToSize(plain(text), innerW);
  const lh = 13.5;
  const h = 12 + lines.length * lh + 6;
  L.gap(4);
  const top = L.y;
  doc.setFillColor(...C.surface2);
  doc.setDrawColor(...C.accent);
  doc.setLineWidth(0.5);
  doc.roundedRect(x, top, CONTENT_W, h, 6, 6, 'FD');
  // Triangle with an exclamation mark, aligned with the first line.
  const ty = top + 10;
  doc.setDrawColor(...C.accent);
  doc.setLineWidth(1);
  doc.triangle(x + 18, ty, x + 24.5, ty + 11, x + 11.5, ty + 11, 'S');
  doc.line(x + 18, ty + 4, x + 18, ty + 7.2);
  doc.setFillColor(...C.accent);
  doc.circle(x + 18, ty + 9, 0.6, 'F');
  doc.setTextColor(...C.body);
  let y = top + 12 + 9.5;
  for (const line of lines) {
    doc.text(line, textX, y);
    y += lh;
  }
  L.y = top + h + 10;
}

/** Render a centre walk-through card (name chip + state tag + two lines).
 *
 *  The left accent bar spans from the name down to the last text line, but the
 *  card can break across pages mid-paragraph. Drawing it as one line from the
 *  y captured before the text to the y after it produced broken bars — the
 *  second y belongs to a *different page*, so the line stretched, overlapped or
 *  vanished. The bar is therefore drawn as one segment per page it covers. */
function drawCentre(doc, L, c, COVER) {
  L.ensure(40);
  L.gap(6);
  const x = MARGIN_X;
  const barTop = L.y - 9;
  const startPage = doc.getNumberOfPages();
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...C.text);
  const name = plain(c.title);
  doc.text(name, x + 10, L.y);
  const nameW = doc.getTextWidth(name);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...(c.defined ? C.accent : C.muted));
  doc.text(c.defined ? COVER.defined : COVER.open, x + 10 + nameW + 8, L.y, { charSpace: 0.5 });
  L.y += 14;
  L.richText(parseRuns(c.fn), { size: 9.5, color: C.body, lineHeight: 13, x: x + 10, maxW: CONTENT_W - 10 });
  L.richText(parseRuns(c.state), { size: 9.5, color: C.body, lineHeight: 13, x: x + 10, maxW: CONTENT_W - 10 });
  const endPage = doc.getNumberOfPages();
  const endY = L.y - 11;
  doc.setDrawColor(...(c.defined ? C.accent : C.border));
  doc.setLineWidth(2);
  if (endPage === startPage) {
    if (endY > barTop) doc.line(x + 2, barTop, x + 2, endY);
  } else {
    // Split card: tail of the first page, full column on any page in between,
    // and the head of the last one. jsPDF draws on the current page, so we hop
    // back with setPage and return to where the layout left off.
    doc.setPage(startPage);
    doc.line(x + 2, barTop, x + 2, Y_MAX);
    for (let p = startPage + 1; p < endPage; p++) {
      doc.setPage(p);
      doc.line(x + 2, MARGIN_TOP - 9, x + 2, Y_MAX);
    }
    doc.setPage(endPage);
    if (endY > MARGIN_TOP - 9) doc.line(x + 2, MARGIN_TOP - 9, x + 2, endY);
  }
}

/**
 * Build the report PDF.
 * @param {{
 *   image?: { dataUrl: string, width: number, height: number } | null,
 *   sections: { id: string, title: string, paragraphs: any[], items?: any[] }[]
 * }} args
 * @returns {Promise<Blob>}
 */
export async function buildReportPdf({ image = null, sections = [], labels = {}, chartUrl = null, siteUrl = 'https://hdchart.app/', timeNotice = null }) {
  // Cover wording comes from the caller (Phase M) so this module stays free of
  // app imports and testable in plain Node.
  // Defaults are in the default locale (English), never Spanish: the caller
  // always passes translated `labels`, so these only ever surface if a call
  // site forgets one — and then it should fall back like the rest of i18n does.
  const COVER = {
    eyebrow: 'YOUR PERSONALISED INITIAL REPORT',
    title: 'Know Your Design',
    defined: 'DEFINED',
    open: 'OPEN',
    linkTitle: 'YOUR CHART ON HDCHART.APP',
    linkBody: 'Open this link to come back to your interactive chart. You can also use it to share your chart with your AI: it carries all your chart data.',
    ...labels
  };
  const { jsPDF } = await import('jspdf');
  // compress: zlib-deflate the content streams (off by default) — the cover
  // image plus the word-by-word text would otherwise bloat the file.
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const L = makeLayout(doc, siteUrl);

  // ── Cover: the chart's data + bodygraph (page 1). ──
  L.paintBg();
  if (image) {
    // The chart link sits in a small box under the bodygraph; the image gives
    // up the room it needs so both fit on the cover.
    const box = chartUrl ? { ...chartLinkLayout(doc, chartUrl, COVER), title: COVER.linkTitle } : null;
    const below = drawCover(doc, L, image, box ? box.height + 18 : 0);
    if (box) drawChartLink(doc, below + 10, chartUrl, box);
    doc.addPage();
    L.paintBg();
    L.y = MARGIN_TOP;
  }

  // ── Report header. ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...C.accent);
  doc.text(COVER.eyebrow, MARGIN_X, L.y, { charSpace: 1 });
  L.y += 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(20);
  doc.setTextColor(...C.text);
  doc.text(COVER.title, MARGIN_X, L.y);
  L.y += 14;
  L.divider();

  // ── Unknown birth time: the chart page's note, before any personal claim. ──
  if (timeNotice) drawTimeNotice(doc, L, timeNotice);

  // ── Sections. ──
  for (const s of sections) {
    L.gap(10);
    L.ensure(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...C.accent);
    // Section titles can be long ("Tus centros y tus condicionamientos") — wrap.
    for (const line of doc.splitTextToSize(plain(s.title), CONTENT_W)) {
      L.ensure(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(...C.accent);
      doc.text(line, MARGIN_X, L.y);
      L.y += 18;
    }
    L.gap(4);

    for (const p of s.paragraphs ?? []) {
      if (typeof p === 'string') {
        L.richText(parseRuns(p), { size: 10.5, color: C.body, lineHeight: 15.5 });
        L.gap(3);
      } else if (p && p.bullets) {
        // Bulleted list (the five types in "Tu tipo") — the overlay renders it
        // as <ul>; here each bullet is an indented paragraph with a gold dot.
        for (const b of p.bullets) {
          // An item may be an array (several paragraphs under a single dot,
          // all sharing the bullet indent) or a { head, sub, tail } object (the
          // "Signals" bullet: a lead line, two sub-bullets, then a paragraph).
          // Stringifying that object is what printed "[object Object]".
          const isObj = b && typeof b === 'object' && !Array.isArray(b);
          const pars = isObj ? [b.head] : Array.isArray(b) ? b : [b];
          const bx = MARGIN_X + 16;
          const opts = { size: 10.5, color: C.body, lineHeight: 15.5, x: bx, maxW: CONTENT_W - 16 };
          L.ensure(15.5);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(10.5);
          doc.setTextColor(...C.accent);
          doc.text('•', MARGIN_X + 4, L.y);
          pars.filter(Boolean).forEach((par, i) => {
            if (i > 0) L.gap(4);
            L.richText(parseRuns(par), opts);
          });
          if (isObj) {
            for (const sb of b.sub ?? []) {
              L.gap(2);
              L.ensure(15.5);
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(10.5);
              doc.setTextColor(...C.accent);
              doc.text('–', bx + 4, L.y);
              L.richText(parseRuns(sb), { ...opts, x: bx + 16, maxW: CONTENT_W - 32 });
            }
            if (b.tail) {
              L.gap(4);
              L.richText(parseRuns(b.tail), opts);
            }
          }
          L.gap(2);
        }
        L.gap(3);
      } else if (p && p.subhead) {
        // Through richText, not doc.text: the subheads carry in-app links
        // ("[Generator](type:generator)", the cross) and the cross name can
        // run longer than one line.
        L.gap(6);
        L.ensure(18);
        L.richText(
          parseRuns(p.subhead).map((r) => ({ ...r, bold: true })),
          { size: 11, color: C.text, lineHeight: 16 }
        );
      }
    }

    if (s.items?.length) {
      for (const c of s.items) drawCentre(doc, L, c, COVER);
    }

    L.divider();
  }

  return doc.output('blob');
}
