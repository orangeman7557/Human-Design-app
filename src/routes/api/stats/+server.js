// Usage-analytics read endpoint powering the mini-dashboard (2026-08).
// Deliberately gated to staging hosts: staging is unlinked and blocked to
// crawlers (see routes/robots.txt), so it's where the private dashboard lives.
// On production this 404s. It reads the daily documents written by /api/stat
// and aggregates them; no personal data exists to return.
import { json } from '@sveltejs/kit';

const WRITE_LIMIT = 1000; // KV free-tier writes/day (account-wide; see below)
// Open-Meteo free tier: 10,000 calls/day. It is counted per IP (and per
// application), and our calls leave each visitor's browser, so this is a
// conservative reference for the summed total, not a shared quota.
const GEO_LIMIT = 10000;

function isStagingHost(url) {
  return /^staging\.|-staging\./.test(url.hostname);
}

const nz = (v) => Number(v) || 0;

export async function GET({ url, platform }) {
  if (!isStagingHost(url)) return new Response('Not found', { status: 404 });

  const kv = platform?.env?.STATS;
  if (!kv) return json({ error: 'no-kv', writeLimit: WRITE_LIMIT });

  // `?env=staging` inspects staging's own suffixed keys (for verifying the
  // pipeline from staging itself); the default shows the real production data.
  const wantStaging = url.searchParams.get('env') === 'staging';

  const listed = await kv.list({ prefix: 'stat:' });
  const days = listed.keys
    .map((k) => ({ name: k.name, staging: k.name.endsWith(':staging') }))
    .filter((k) => k.staging === wantStaging)
    .map((k) => ({ name: k.name, date: k.name.slice('stat:'.length).replace(/:staging$/, '') }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const docs = await Promise.all(
    days.map((d) =>
      kv.get(d.name).then((v) => {
        try {
          return JSON.parse(v || '{}');
        } catch {
          return {};
        }
      })
    )
  );

  const today = new Date().toISOString().slice(0, 10);
  const totals = {};
  const series = []; // one entry per day with data, ascending; the chart buckets it
  let writesToday = 0;
  let geoToday = { om: 0, photon: 0, fail: 0 };

  days.forEach((d, i) => {
    const doc = docs[i];
    for (const [k, v] of Object.entries(doc)) {
      if (k === '_puts') continue;
      totals[k] = nz(totals[k]) + nz(v);
    }
    // Every counter of the day (2026-12-17): the dashboard's range selector now
    // filters the whole page, not just the chart, so it needs them all.
    const row = { date: d.date };
    for (const [k, v] of Object.entries(doc)) if (k !== '_puts') row[k] = nz(v);
    series.push(row);
    if (d.date === today) {
      writesToday = nz(doc._puts);
      geoToday = { om: nz(doc['geo.om']), photon: nz(doc['geo.photon']), fail: nz(doc['geo.fail']) };
    }
  });

  const devices = nz(totals.device);
  const charts = nz(totals.chart);

  return json({
    env: wantStaging ? 'staging' : 'prod',
    generatedAt: new Date().toISOString(),
    totals,
    devices,
    charts,
    // "Charts per device": a ratio of two aggregates — no one is tracked.
    chartsPerDevice: devices ? charts / devices : 0,
    milestones: { m2: nz(totals.m2), m3: nz(totals.m3), m5: nz(totals.m5), m10: nz(totals.m10) },
    langs: { es: nz(totals['lang.es']), en: nz(totals['lang.en']) },
    installs: nz(totals.install),
    // Whole history, not a 30-day window: the dashboard's range selector
    // (month / 3 months / year / all) buckets it client-side. One small object
    // per day with traffic, so even years of it stay a few KB.
    series,
    writesToday,
    writeLimit: WRITE_LIMIT,
    geoToday,
    geoLimit: GEO_LIMIT
  });
}
