<!-- Private usage dashboard (2026-08; reorganised 2026-12-17). One screen, dark
     theme, no chrome of its own. Reads /api/stats, which only answers on staging
     hosts — on production this page loads but the fetch 404s and it shows
     "unavailable". Reachable from the tiny chart icon on the staging badge (see
     routes/+layout.svelte). Aggregate numbers only; nothing here identifies
     anyone.

     2026-12-17: the time range now filters the WHOLE page (it used to move only
     the chart while the numbers above stayed all-time), the headline numbers
     compare with the previous period, and the page reads top-down as questions:
     how many come, where from, what they do, whether they come back. -->
<script>
  import { onMount } from 'svelte';
  import { DateTime } from 'luxon';
  import { SOURCES } from '$lib/analytics-sources.js';

  let data = $state(null);
  let error = $state('');
  let loading = $state(true);
  let env = $state('prod'); // 'prod' | 'staging'

  async function load() {
    loading = true;
    error = '';
    try {
      const res = await fetch(`/api/stats?env=${env}`, { headers: { accept: 'application/json' } });
      if (!res.ok) {
        error = res.status === 404 ? 'unavailable' : `error ${res.status}`;
        data = null;
        return;
      }
      const json = await res.json();
      if (json.error === 'no-kv') {
        error = 'no-kv';
        data = null;
        return;
      }
      data = json;
    } catch {
      error = 'network';
      data = null;
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function setEnv(next) {
    if (env === next) return;
    env = next;
    load();
  }

  // Writes gauge — the binding KV free-tier limit is 1000 writes/day.
  const writePct = $derived(data ? Math.min(100, (data.writesToday / data.writeLimit) * 100) : 0);
  const geoPct = $derived(data?.geoToday ? Math.min(100, (data.geoToday.om / data.geoLimit) * 100) : 0);
  const geoLevel = $derived(geoPct >= 90 ? 'red' : geoPct >= 70 ? 'amber' : 'ok');
  const writeLevel = $derived(writePct >= 90 ? 'red' : writePct >= 70 ? 'amber' : 'ok');

  const fmt = (n) => (n ?? 0).toLocaleString('es-ES');
  const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0);

  // ── Time range: drives every number on the page ─────────────────────────
  // Each one fixes how far back the window reaches and the unit the chart's
  // daily rows are summed into, so a wider window doesn't turn into a hairball
  // of hundreds of points. 'todo' picks its unit from the history it finds.
  const RANGES = [
    { key: '1m', label: '1 mes', days: 30, unit: 'day', prev: 'los 30 días anteriores' },
    { key: '3m', label: '3 meses', days: 91, unit: 'week', prev: 'los 3 meses anteriores' },
    { key: '1y', label: '1 año', days: 365, unit: 'month', prev: 'el año anterior' },
    { key: 'all', label: 'todo', days: null, unit: 'auto', prev: '' }
  ];
  const UNIT_NAME = { day: 'día', week: 'semana', month: 'mes', year: 'año' };
  let range = $state('1m');
  /** index into `buckets`, or null: the point the pointer is on */
  let hover = $state(null);

  function setRange(next) {
    range = next;
    hover = null;
  }

  const R = $derived(RANGES.find((x) => x.key === range) ?? RANGES[0]);
  const today = DateTime.utc().startOf('day');
  const rows = $derived(data?.series ?? []);
  const start = $derived.by(() => {
    if (R.days) return today.minus({ days: R.days - 1 });
    return rows.length ? DateTime.fromISO(rows[0].date, { zone: 'utc' }) : today;
  });

  /** Sum every counter over rows whose date is in [from, to]. */
  function sumRows(from, to) {
    const out = {};
    const a = from.toISODate();
    const b = to.toISODate();
    for (const row of rows) {
      if (row.date < a || row.date > b) continue;
      for (const [k, v] of Object.entries(row)) if (k !== 'date') out[k] = (out[k] || 0) + v;
    }
    return out;
  }
  const S = $derived(sumRows(start, today));
  // The same-length window just before, for the "vs." line under each number.
  // Only when the history actually reaches back that far: a "+400 %" against a
  // period the app barely existed in would be noise.
  const P = $derived.by(() => {
    if (!R.days || !rows.length) return null;
    const pEnd = start.minus({ days: 1 });
    const pStart = start.minus({ days: R.days });
    if (rows[0].date > pStart.toISODate()) return null;
    return sumRows(pStart, pEnd);
  });
  const n = (key) => S[key] || 0;

  function delta(key) {
    if (!P) return null;
    const before = P[key] || 0;
    if (!before) return null;
    const d = Math.round(((n(key) - before) / before) * 100);
    return { d, text: `${d > 0 ? '+' : ''}${d} % vs. ${R.prev}` };
  }

  const KPIS = [
    {
      key: 'open',
      label: 'visitas',
      tip: 'Cada vez que se carga la app: incluye recargas y volver a abrirla. Una misma persona puede sumar varias.'
    },
    {
      key: 'device',
      label: 'personas nuevas',
      tip: 'Navegadores que abren la app por primera vez. Es lo más parecido a «personas nuevas»: quien usa móvil y ordenador cuenta dos veces, y quien borra los datos del navegador vuelve a contar.'
    },
    { key: 'chart', label: 'cartas calculadas', tip: 'Cada carta que se calcula y se muestra, incluidas las que se abren desde un enlace compartido.' },
    { key: 'save', label: 'cartas guardadas', tip: 'Cartas que alguien guarda en su lista para volver a ellas.' }
  ];

  // ── Where visits come from ────────────────────────────────────────────────
  const NAMES = {
    google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', ecosia: 'Ecosia', yahoo: 'Yahoo',
    chatgpt: 'ChatGPT', claude: 'Claude', perplexity: 'Perplexity', gemini: 'Gemini', copilot: 'Copilot',
    reddit: 'Reddit', facebook: 'Facebook', instagram: 'Instagram', x: 'X', youtube: 'YouTube',
    pinterest: 'Pinterest', telegram: 'Telegram', whatsapp: 'WhatsApp'
  };
  const GROUPS = [
    { label: 'Buscadores', ids: ['google', 'bing', 'duckduckgo', 'ecosia', 'yahoo'] },
    { label: 'Asistentes de IA', ids: ['chatgpt', 'claude', 'perplexity', 'gemini', 'copilot'] },
    { label: 'Redes y mensajería', ids: ['reddit', 'facebook', 'instagram', 'x', 'youtube', 'pinterest', 'telegram', 'whatsapp'] },
    { label: 'Otras webs', ids: ['other'] },
    {
      label: 'Directo',
      ids: ['direct'],
      tip: 'Sin web de origen: la dirección escrita a mano, un marcador, la app instalada o un enlace abierto desde una app que no dice de dónde viene (WhatsApp, Telegram y el correo suelen hacerlo así).'
    }
  ];
  // Every id the classifier knows must sit in some group, or its visits would
  // vanish from the card; this guard makes a forgotten one show up as its own row.
  const known = new Set(GROUPS.flatMap((g) => g.ids));
  const extra = SOURCES.map(([id]) => id).filter((id) => !known.has(id));

  const sources = $derived.by(() => {
    const groups = [...GROUPS, ...extra.map((id) => ({ label: NAMES[id] ?? id, ids: [id] }))].map((g) => {
      const parts = g.ids.map((id) => ({ id, name: NAMES[id] ?? '', v: n('src.' + id) })).filter((p) => p.v);
      return { ...g, v: parts.reduce((s, p) => s + p.v, 0), parts: parts.sort((a, b) => b.v - a.v) };
    });
    const total = groups.reduce((s, g) => s + g.v, 0);
    return { total, groups: groups.filter((g) => g.v).sort((a, b) => b.v - a.v) };
  });

  // ── What they do ──────────────────────────────────────────────────────────
  // Per 100 charts, so a busy month and a quiet one read the same way.
  const ACTIONS = [
    { key: 'save', label: 'Guardan la carta' },
    { key: 'report', label: 'Abren el informe inicial' },
    { key: 'ai', label: 'Usan «Saber más usando IA»' },
    { key: 'sharelink', label: 'Crean un enlace para compartir' },
    { key: 'share', label: 'Comparten la imagen' },
    { key: 'notime', label: 'Calculan con hora desconocida' },
    { key: 'compsave', label: 'Crean una carta compuesta' },
    { key: 'comp', label: 'Abren una carta compuesta' },
    { key: 'install', label: 'Instalan la app' }
  ];
  const actions = $derived.by(() => {
    const charts = n('chart');
    const list = ACTIONS.map((a) => ({ ...a, v: n(a.key), per100: charts ? (n(a.key) / charts) * 100 : 0 }));
    const max = Math.max(1, ...list.map((a) => a.v));
    return list.map((a) => ({ ...a, w: (a.v / max) * 100 }));
  });

  const MILESTONES = [2, 3, 5, 10];
  const langTotal = $derived(n('lang.es') + n('lang.en'));

  // ── Daily line chart ──────────────────────────────────────────────────────
  // Three series on one shared y-axis. They're all counts per day in the same
  // unit (new devices / opens / charts created), so a single scale keeps them
  // directly comparable — three axes would distort that comparison.
  const LINES = [
    { key: 'chart', label: 'cartas', color: 'var(--accent)' },
    { key: 'open', label: 'visitas', color: '#6ec48a' },
    { key: 'device', label: 'personas nuevas', color: '#e84672' }
  ];
  const CW = 640;
  const CH = 200;
  const PAD = { t: 14, r: 12, b: 24, l: 30 };
  const innerW = CW - PAD.l - PAD.r;
  const innerH = CH - PAD.t - PAD.b;

  // Dense buckets, zeros included: KV only holds a document for days with
  // traffic, so a chart built from the rows alone would silently close the gaps
  // and draw a quiet week as if it never happened.
  const buckets = $derived.by(() => {
    if (!rows.length) return { unit: 'day', items: [] };

    let unit = R.unit;
    if (unit === 'auto') {
      const months = today.diff(start, 'months').months;
      unit = months > 36 ? 'year' : months > 2 ? 'month' : 'day';
    }

    const step = { day: { days: 1 }, week: { weeks: 1 }, month: { months: 1 }, year: { years: 1 } }[unit];
    const items = [];
    const index = new Map();
    for (let t = start.startOf(unit); t <= today; t = t.plus(step)) {
      index.set(t.toISODate(), items.length);
      items.push({ at: t, chart: 0, open: 0, device: 0 });
    }

    for (const row of rows) {
      const d = DateTime.fromISO(row.date, { zone: 'utc' });
      if (d < start.startOf(unit) || d > today) continue;
      const i = index.get(d.startOf(unit).toISODate());
      if (i === undefined) continue;
      items[i].chart += row.chart || 0;
      items[i].open += row.open || 0;
      items[i].device += row.device || 0;
    }
    return { unit, items };
  });

  const yMax = $derived(Math.max(1, ...buckets.items.flatMap((b) => [b.chart, b.open, b.device])));

  const bx = (i) => {
    const count = buckets.items.length;
    return PAD.l + (count > 1 ? (i * innerW) / (count - 1) : innerW / 2);
  };
  const by = (v) => PAD.t + innerH - (v / yMax) * innerH;

  const coords = (key) => buckets.items.map((b, i) => ({ x: bx(i), y: by(b[key]) }));
  const pts = (ps) => ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // The last bucket always holds today, so it is always **in progress**: a
  // month three days in reads as a collapse unless it says so. Its segment is
  // drawn dashed, its dot hollow, and the readout and legend name it.
  const lastIdx = $derived(buckets.items.length - 1);
  const solidPoints = (key) => pts(coords(key).slice(0, -1));
  const tailPoints = (key) => pts(coords(key).slice(-2));

  // Axis ticks: short. Months go by name, not number — "8/26" next to a "3/9"
  // day tick reads as another day/month.
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function tickLabel(at, unit) {
    if (unit === 'year') return String(at.year);
    if (unit === 'month') return `${MONTHS[at.month - 1]} ${String(at.year).slice(2)}`;
    return `${at.day}/${at.month}`;
  }
  function fullLabel(at, unit) {
    if (unit === 'year') return String(at.year);
    if (unit === 'month') return at.setLocale('es').toFormat('LLLL yyyy');
    if (unit === 'week') return `semana del ${at.day}/${at.month}/${at.year}`;
    return at.setLocale('es').toFormat('d LLL yyyy');
  }

  // At most ~6 ticks, always including the last bucket, so labels never collide.
  const xLabels = $derived.by(() => {
    const { items, unit } = buckets;
    const count = items.length;
    if (!count) return [];
    const stride = Math.max(1, Math.ceil(count / 6));
    const out = [];
    for (let i = count - 1; i >= 0; i -= stride) out.unshift({ x: bx(i), label: tickLabel(items[i].at, unit) });
    return out;
  });

  /** Pointer → nearest bucket. The SVG scales, so map client px through its box. */
  function pointAt(e) {
    const count = buckets.items.length;
    if (!count) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * CW;
    const t = count > 1 ? (x - PAD.l) / innerW : 0;
    hover = Math.max(0, Math.min(count - 1, Math.round(t * (count - 1))));
  }

  // Touch destroys the pointer on lift, which fires pointerleave — so only a
  // mouse leaving clears the readout; a tap keeps it until the next tap.
  function onChartLeave(e) {
    if (e.pointerType === 'mouse') hover = null;
  }

  function onDocPointerDown(e) {
    if (hover !== null && !e.target.closest('.chart-wrap')) hover = null;
  }

  const hovered = $derived(hover !== null ? buckets.items[hover] : null);
  const partialNote = $derived(`${UNIT_NAME[buckets.unit]} en curso`);
  const periodLabel = $derived(
    R.days
      ? `${R.key === '1m' ? 'Últimos 30 días' : R.key === '3m' ? 'Últimos 3 meses' : 'Último año'} · desde el ${start.setLocale('es').toFormat('d LLL yyyy')}`
      : rows.length
        ? `Todo el historial · desde el ${start.setLocale('es').toFormat('d LLL yyyy')}`
        : 'Todo el historial'
  );
</script>

<svelte:window onpointerdown={onDocPointerDown} />

<svelte:head>
  <title>stats</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main>
  <header>
    <a class="back" href="/" aria-label="Volver a la home">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
    </a>
    <h1>Uso — <span class="env-name">{env === 'staging' ? 'staging (prueba)' : 'producción'}</span></h1>
    <div class="toggle" role="group" aria-label="Fuente de datos">
      <button class:active={env === 'prod'} onclick={() => setEnv('prod')}>producción</button>
      <button class:active={env === 'staging'} onclick={() => setEnv('staging')}>staging</button>
    </div>
  </header>

  {#if loading}
    <p class="muted">Cargando…</p>
  {:else if error === 'unavailable'}
    <p class="muted">El panel solo responde en el host de staging. Ábrelo en <code>staging.hdchart.app/stats</code>.</p>
  {:else if error === 'no-kv'}
    <p class="muted">El namespace KV <code>STATS</code> aún no está enlazado en este Worker.</p>
  {:else if error}
    <p class="muted">No se pudieron cargar los datos ({error}).</p>
  {:else if data}
    <div class="period">
      <span class="muted small">{periodLabel}</span>
      <div class="toggle range" role="group" aria-label="Periodo">
        {#each RANGES as r}
          <button class:active={range === r.key} onclick={() => setRange(r.key)}>{r.label}</button>
        {/each}
      </div>
    </div>

    <!-- 1 · How many -->
    <section class="big">
      {#each KPIS as k}
        {@const dl = delta(k.key)}
        <div class="stat">
          <span class="num">{fmt(n(k.key))}</span>
          <span class="lbl"><span class="tip" data-tip={k.tip}>{k.label}</span></span>
          {#if dl}
            <span class="delta" class:up={dl.d > 0} class:down={dl.d < 0}>{dl.text}</span>
          {/if}
        </div>
      {/each}
    </section>

    <section class="card">
      <div class="card-head"><span>Evolución por {UNIT_NAME[buckets.unit]}</span></div>
      {#if buckets.items.length}
        <div class="chart-wrap">
          <svg
            class="chart"
            viewBox="0 0 {CW} {CH}"
            role="img"
            aria-label={`Evolución por ${UNIT_NAME[buckets.unit]}: cartas, visitas y personas nuevas`}
            onpointermove={pointAt}
            onpointerdown={pointAt}
            onpointerleave={onChartLeave}
          >
            <line class="gridline" x1={PAD.l} y1={PAD.t} x2={CW - PAD.r} y2={PAD.t} />
            <line class="gridline" x1={PAD.l} y1={CH - PAD.b} x2={CW - PAD.r} y2={CH - PAD.b} />
            <text class="axis" x={PAD.l - 5} y={PAD.t + 4} text-anchor="end">{yMax}</text>
            <text class="axis" x={PAD.l - 5} y={CH - PAD.b} text-anchor="end">0</text>
            {#each xLabels as xl}
              <text class="axis" x={xl.x} y={CH - 7} text-anchor="middle">{xl.label}</text>
            {/each}
            {#if hover !== null}
              <line class="guide" x1={bx(hover)} y1={PAD.t} x2={bx(hover)} y2={CH - PAD.b} />
            {/if}
            {#each LINES as l}
              <polyline fill="none" stroke={l.color} stroke-width="2" stroke-linejoin="round" points={solidPoints(l.key)} />
              {#if buckets.items.length > 1}
                <polyline fill="none" stroke={l.color} stroke-width="2" stroke-linejoin="round" stroke-dasharray="4 3" points={tailPoints(l.key)} />
              {/if}
              {#each coords(l.key) as p, i}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hover === i ? 3.6 : 2.2}
                  fill={i === lastIdx ? 'var(--surface)' : l.color}
                  stroke={i === lastIdx ? l.color : 'none'}
                  stroke-width="1.5"
                />
              {/each}
            {/each}
          </svg>

          {#if hovered}
            <div class="readout" class:flip={bx(hover) > CW * 0.62} style="left:{(bx(hover) / CW) * 100}%">
              <span class="ro-when">{fullLabel(hovered.at, buckets.unit)}{hover === lastIdx ? ' · en curso' : ''}</span>
              {#each LINES as l}
                <span class="ro-row">
                  <i style="background:{l.color}"></i>{l.label}<b>{fmt(hovered[l.key])}</b>
                </span>
              {/each}
            </div>
          {/if}
        </div>
        <span class="legend under">
          {#each LINES as l}
            <span class="lg"><i style="background:{l.color}"></i>{l.label}</span>
          {/each}
          <span class="lg partial"><i class="dash"></i>{partialNote}</span>
        </span>
      {:else}
        <p class="muted small">Sin datos todavía.</p>
      {/if}
    </section>

    <!-- 2 · Where from -->
    <section class="card">
      <div class="card-head"><span>¿De dónde llegan?</span><span class="head-note">{fmt(sources.total)} llegadas</span></div>
      {#if sources.total}
        <ul class="bars">
          {#each sources.groups as g}
            <li>
              <div class="bar-top">
                <span>{#if g.tip}<span class="tip" data-tip={g.tip}>{g.label}</span>{:else}{g.label}{/if}</span>
                <b>{fmt(g.v)} <em>· {pct(g.v, sources.total)} %</em></b>
              </div>
              <div class="track"><div class="fill accent" style="width:{pct(g.v, sources.total)}%"></div></div>
              {#if g.parts.length > 1 || (g.parts[0] && g.parts[0].name)}
                <p class="parts">{g.parts.map((p) => `${p.name || p.id} ${fmt(p.v)}`).join(' · ')}</p>
              {/if}
            </li>
          {/each}
        </ul>
        <p class="muted small note">
          {fmt(n('land.link'))} de esas llegadas abrieron directamente una carta compartida por enlace.
          Cada pestaña cuenta una sola vez, aunque se recargue.
        </p>
      {:else}
        <p class="muted small">Sin datos en este periodo. Se mide desde el 17 de diciembre de 2026.</p>
      {/if}
    </section>

    <!-- 3 · What they do -->
    <section class="card">
      <div class="card-head">
        <span>¿Qué hacen?</span>
        <span class="head-note"><span class="tip tip-right" data-tip="Veces que pasa cada cosa por cada 100 cartas calculadas en el periodo. Puede pasar de 100: una misma carta se puede compartir o llevar a la IA varias veces.">por cada 100 cartas</span></span>
      </div>
      <ul class="bars">
        {#each actions as a}
          <li>
            <div class="bar-top">
              <span>{a.label}</span>
              <b>{fmt(a.v)} <em>· {Math.round(a.per100)}/100</em></b>
            </div>
            <div class="track"><div class="fill accent" style="width:{a.w}%"></div></div>
          </li>
        {/each}
      </ul>
    </section>

    <section class="grid">
      <!-- 4 · Do they come back -->
      <div class="card">
        <div class="card-head">
          <span class="tip" data-tip="Navegadores que en este periodo llegaron a su 2.ª, 3.ª, 5.ª o 10.ª carta calculada. El porcentaje es sobre las personas nuevas del periodo, así que es aproximado: alguien puede llegar a su 5.ª carta meses después de la primera.">¿Vuelven?</span>
        </div>
        <ul class="rows">
          {#each MILESTONES as m}
            <li><span>Llegan a {m} cartas</span><b>{fmt(n('m' + m))} <em>· {pct(n('m' + m), n('device'))} %</em></b></li>
          {/each}
        </ul>
      </div>

      <!-- 5 · Language -->
      <div class="card">
        <div class="card-head"><span class="tip" data-tip="Visitas según el idioma activo al cargar la app.">Idioma</span></div>
        <ul class="bars">
          {#each [['es', 'Español'], ['en', 'Inglés']] as [code, label]}
            <li>
              <div class="bar-top"><span>{label}</span><b>{fmt(n('lang.' + code))} <em>· {pct(n('lang.' + code), langTotal)} %</em></b></div>
              <div class="track"><div class="fill accent" style="width:{pct(n('lang.' + code), langTotal)}%"></div></div>
            </li>
          {/each}
        </ul>
      </div>
    </section>

    <!-- 6 · Service health (always today) -->
    <h2 class="section">Salud del servicio · hoy</h2>

    <section class="card gauge {writeLevel}">
      <div class="gauge-top">
        <span>Escrituras de estadísticas</span>
        <b>{fmt(data.writesToday)} / {fmt(data.writeLimit)}</b>
      </div>
      <div class="track"><div class="fill" style="width:{writePct}%"></div></div>
      <p class="muted small">
        Límite diario del plan gratuito de Cloudflare (KV), compartido por toda la cuenta (también el contador «amor»).
        {#if writeLevel === 'red'}<b class="warn">⚠ Cerca del límite.</b>{:else if writeLevel === 'amber'}<b class="warn">Vigila el margen.</b>{/if}
      </p>
    </section>

    {#if data.geoToday}
      <section class="card gauge {geoLevel}">
        <div class="gauge-top">
          <span>Consultas al buscador de lugares</span>
          <b>{fmt(data.geoToday.om)} / {fmt(data.geoLimit)}</b>
        </div>
        <div class="track"><div class="fill" style="width:{geoPct}%"></div></div>
        <p class="muted small">
          Open-Meteo (principal): {fmt(data.geoToday.om)} · Photon (reserva): {fmt(data.geoToday.photon)} · búsquedas fallidas: {fmt(data.geoToday.fail)}.
        </p>
        <p class="muted small">
          Open-Meteo gratis admite 10.000 consultas al día, pero las cuenta <b>por IP</b> (cada visitante consulta desde su navegador), no sumando a todos. Esta cifra es la suma de todos, así que por debajo de 10.000 no hay ningún riesgo, y por encima tampoco implica pasarse.
          {#if geoLevel === 'red'}<b class="warn">⚠ Mucho tráfico: conviene revisar.</b>{/if}
        </p>
      </section>
    {/if}

    <p class="muted small foot">
      Cifras aproximadas: cada sesión envía sus datos al cerrarse o pasar a segundo plano, y alguna se pierde.
      Actualizado {new Date(data.generatedAt).toLocaleString('es-ES')}.
    </p>
  {/if}
</main>

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 2.5rem 1.25rem 3rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1.5rem;
  }
  .back {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 2.1rem;
    height: 2.1rem;
    border-radius: 50%;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text);
  }
  .back:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  header .toggle {
    margin-left: auto;
  }
  h1 {
    font-size: 1.15rem;
    font-weight: 500;
    margin: 0;
    color: var(--text);
  }
  .env-name {
    color: var(--accent);
  }
  .toggle {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  .toggle button {
    background: var(--surface);
    color: var(--text-muted);
    border: none;
    padding: 0.3rem 0.7rem;
    font-size: 0.78rem;
    cursor: pointer;
  }
  .toggle button.active {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .big {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
    margin-bottom: 1rem;
  }
  .stat {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 1rem 0.75rem;
    text-align: center;
  }
  .num {
    display: block;
    font-size: 1.7rem;
    font-weight: 600;
    color: var(--text);
    line-height: 1.1;
  }
  .lbl {
    display: block;
    margin-top: 0.35rem;
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.9rem 1rem;
    margin-bottom: 1rem;
  }
  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    margin-bottom: 0.7rem;
  }
  .legend {
    display: inline-flex;
    gap: 0.7rem;
    text-transform: none;
    letter-spacing: 0;
  }
  .lg {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
  .lg i {
    width: 10px;
    height: 3px;
    border-radius: 2px;
    display: inline-block;
  }
  /* Range selector: the env toggle's chrome, one size down. */
  .toggle.range button {
    padding: 0.24rem 0.5rem;
    font-size: 0.72rem;
    text-transform: none;
    letter-spacing: 0;
  }
  .chart-wrap {
    position: relative;
  }
  .chart {
    width: 100%;
    height: auto;
    display: block;
    /* Reading a point is a tap or a drag along the line; the page must still
       scroll vertically under the finger. */
    touch-action: pan-y;
  }
  .chart .guide {
    stroke: var(--text-muted);
    stroke-width: 1;
    stroke-dasharray: 3 3;
    opacity: 0.6;
  }
  /* Readout: anchored to the hovered point, flipping to its left half-way
     across so it never runs off the card. */
  .readout {
    position: absolute;
    top: 0;
    display: grid;
    gap: 0.1rem;
    min-width: 8.5rem;
    padding: 0.45rem 0.55rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 8px 24px #0009;
    font-size: 0.74rem;
    color: var(--text);
    pointer-events: none;
    transform: translateX(10px);
    z-index: 5;
  }
  .readout.flip {
    transform: translateX(-100%) translateX(-10px);
  }
  .ro-when {
    color: var(--text-muted);
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.15rem;
  }
  .ro-row {
    display: grid;
    grid-template-columns: 10px 1fr auto;
    align-items: center;
    gap: 0.4rem;
    font-variant-numeric: tabular-nums;
  }
  .ro-row i {
    width: 10px;
    height: 3px;
    border-radius: 2px;
  }
  .ro-row b {
    font-weight: 600;
  }
  .legend.under {
    margin-top: 0.5rem;
    font-size: 0.72rem;
    color: var(--text-muted);
    flex-wrap: wrap;
  }
  /* Dashed swatch for the in-progress tail: the same key as the lines above,
     so the reader ties it to what they see instead of guessing. */
  .lg.partial {
    color: #82828a;
  }
  .lg i.dash {
    width: 14px;
    background: repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 7px);
  }
  /* On a phone the plot is only ~100 px tall, so the readout gives back what
     it can: less padding, tighter minimum, one step down in size. */
  @media (max-width: 520px) {
    .readout {
      min-width: 7.4rem;
      padding: 0.35rem 0.45rem;
      font-size: 0.7rem;
    }
    .readout .ro-when {
      font-size: 0.62rem;
    }
  }
  .chart .gridline {
    stroke: var(--border);
    stroke-width: 1;
  }
  .chart .axis {
    fill: var(--text-muted);
    font-size: 11px;
  }
  .tip {
    position: relative;
    text-decoration: underline dotted var(--text-muted);
    text-underline-offset: 3px;
    cursor: help;
  }
  /* Own hover tooltip — the native `title` only appears after a long delay. */
  .tip::after {
    content: attr(data-tip);
    position: absolute;
    left: 0;
    top: 100%;
    margin-top: 6px;
    width: max-content;
    max-width: 240px;
    padding: 0.5rem 0.6rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    font-size: 0.75rem;
    line-height: 1.4;
    font-weight: 400;
    text-transform: none;
    letter-spacing: 0;
    color: var(--text);
    white-space: normal;
    opacity: 0;
    transform: translateY(-2px);
    pointer-events: none;
    transition: opacity 0.1s ease, transform 0.1s ease;
    z-index: 50;
  }
  .tip:hover::after,
  .tip:focus-visible::after {
    opacity: 1;
    transform: translateY(0);
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    align-items: stretch;
  }
  /* Inside the two-column grid, cards use the grid `gap`, not their own
     bottom margin — the leftover margin would stop a card from stretching to
     the row height (the "Otros" column ends up short of the left column). */
  .grid .card {
    margin-bottom: 0;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .rows li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 0.28rem 0;
    font-size: 0.88rem;
    color: var(--text-muted);
    border-top: 1px solid var(--border);
  }
  .rows li:first-child {
    border-top: none;
  }
  .rows b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .gauge-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 0.88rem;
    color: var(--text-muted);
    margin-bottom: 0.5rem;
  }
  .gauge-top b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .track {
    height: 8px;
    border-radius: 5px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--success, #6ec48a);
    transition: width 0.3s ease;
  }
  .gauge.amber .fill {
    background: var(--accent);
  }
  .gauge.red .fill {
    background: var(--danger);
  }
  .warn {
    color: var(--danger);
  }
  .gauge.amber .warn {
    color: var(--accent);
  }
  .muted {
    color: var(--text-muted);
  }
  .small {
    font-size: 0.78rem;
  }
  .foot {
    margin-top: 1.5rem;
    text-align: center;
  }
  @media (max-width: 480px) {
    .grid {
      grid-template-columns: 1fr;
    }
  }
  /* ── 2026-12-17 reorganisation ─────────────────────────────────────── */
  .period {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.9rem;
  }
  .big {
    grid-template-columns: repeat(4, 1fr);
  }
  .delta {
    display: block;
    margin-top: 0.35rem;
    font-size: 0.68rem;
    color: var(--text-muted);
  }
  .delta.up {
    color: var(--success, #6ec48a);
  }
  .delta.down {
    color: var(--danger);
  }
  .head-note {
    text-transform: none;
    letter-spacing: 0;
    font-size: 0.75rem;
  }
  .bars {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.65rem;
  }
  .bar-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
    font-size: 0.86rem;
    color: var(--text-muted);
    margin-bottom: 0.25rem;
  }
  .bar-top b,
  .rows b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .bar-top em,
  .rows em {
    font-style: normal;
    font-weight: 400;
    color: #82828a;
  }
  .bars .track {
    height: 6px;
  }
  .fill.accent {
    background: var(--accent);
  }
  .parts {
    margin: 0.3rem 0 0;
    font-size: 0.74rem;
    color: #82828a;
  }
  .note {
    margin: 0.9rem 0 0;
  }
  h2.section {
    font-size: 0.72rem;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    margin: 1.75rem 0 0.6rem;
  }
  /* Tooltips near the right edge open leftwards so they stay on screen. */
  .tip.tip-right::after {
    left: auto;
    right: 0;
  }
  .stat .tip::after {
    left: 50%;
    transform: translateX(-50%) translateY(-2px);
    text-align: left;
  }
  .stat .tip:hover::after,
  .stat .tip:focus-visible::after {
    transform: translateX(-50%) translateY(0);
  }
  @media (max-width: 600px) {
    .big {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
