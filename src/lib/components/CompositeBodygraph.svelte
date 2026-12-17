<!-- Composite bodygraph (Fase 8, 2026-12-09). Same geometry as Bodygraph.svelte, -->
<!-- different colour logic, so it is its own component instead of a mode of the -->
<!-- individual one. Spec: docs/fase-8-carta-compuesta.md, decisions 10-12.      -->
<!--                                                                            -->
<!-- view 'together' (Juntas): A blue, B green, both = blue/green diagonal       -->
<!--   stripes, centres defined only by the pair gold. Gold halo on the          -->
<!--   electromagnetic channels and on the only-together centres.                -->
<!-- view 'a' / 'b' (one person's point of view): their own gates, channels and  -->
<!--   centres in their colour; from the other person only what is new for them  -->
<!--   (gates that complete a channel with theirs, the channels that creates)    -->
<!--   in the other's colour, the rest of the other's gates dimmed. Halo on      -->
<!--   electromagnetic channels, on centres the other brings (other's colour)    -->
<!--   and on only-together centres (gold). Gates that close one of this         -->
<!--   person's splits: white disc, halo in the bringer's colour (2026-12-10).     -->
<script>
  import { CENTERS, CHANNELS, CENTER_BY_GATE } from '$lib/hd/constants.js';
  import {
    VIEWBOX,
    CENTER_POS,
    CENTER_SHAPES,
    GATE_POSITIONS,
    INTEGRATION_CHANNEL_PATHS,
    centerPoints
  } from '$lib/hd/bodygraph-geometry.js';
  import { channelBolts } from './channel-bolts.js';

  /**
   * @type {{
   *   composite: import('$lib/hd/composite.js').Composite,
   *   chartA: any,
   *   chartB: any,
   *   view?: 'together' | 'a' | 'b',
   *   highlight?: { centers: string[], gates: number[], channels: string[] },
   *   onCenterHover?: ((center: string | null) => void) | null,
   *   onCenterClick?: ((event: MouseEvent, center: string) => void) | null,
   *   onGateClick?: ((event: MouseEvent, gate: number) => void) | null
   * }}
   */
  let {
    composite,
    chartA,
    chartB,
    view = 'together',
    highlight = { centers: [], gates: [], channels: [] },
    onCenterHover = null,
    onCenterClick = null,
    onGateClick = null
  } = $props();

  const BLUE = '#6fa3e6';
  const GREEN = '#6ec48a';
  const GOLD = '#d4a657';
  const GRAY = '#606070';
  const UNDEF_FILL = '#181823';
  const UNDEF_STROKE = '#46465a';

  // Unique ids: the PNG export clones the SVG, and two instances must not
  // share pattern/filter ids.
  const uid = 'cb' + Math.random().toString(36).slice(2, 8);
  const STRIPES = `url(#${uid}-st)`;
  // The halos breathe (5.5 s, holding the peak for about a third), unless the device asks for less motion.
  const pulse = typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function dimColor(hex, t = 0.72) {
    if (hex.startsWith('url')) return '#2a3330';
    const bg = [11, 11, 13];
    const n = hex.replace('#', '');
    const c = (i) => parseInt(n.slice(i * 2, i * 2 + 2), 16);
    const mix = (i) => Math.round(c(i) + (bg[i] - c(i)) * t);
    return `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
  }

  function roundedPolyPath(center, r = 16) {
    const pts = centerPoints(center).trim().split(/\s+/).map((p) => p.split(',').map(Number));
    const n = pts.length;
    let d = '';
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const cur = pts[i];
      const next = pts[(i + 1) % n];
      const v1 = [cur[0] - prev[0], cur[1] - prev[1]];
      const v2 = [next[0] - cur[0], next[1] - cur[1]];
      const l1 = Math.hypot(v1[0], v1[1]);
      const l2 = Math.hypot(v2[0], v2[1]);
      const r1 = Math.min(r, l1 / 2);
      const r2 = Math.min(r, l2 / 2);
      d +=
        (i === 0 ? 'M ' : ' L ') +
        `${cur[0] - (v1[0] / l1) * r1} ${cur[1] - (v1[1] / l1) * r1} Q ${cur[0]} ${cur[1]} ` +
        `${cur[0] + (v2[0] / l2) * r2} ${cur[1] + (v2[1] / l2) * r2}`;
    }
    return d + ' Z';
  }

  const hlCenters = $derived(new Set(highlight.centers));
  const hlGates = $derived(new Set(highlight.gates));
  const hlChannels = $derived(new Set(highlight.channels));
  const dimming = $derived(hlCenters.size + hlGates.size + hlChannels.size > 0);

  // Everything the drawing needs for the current view, in one place.
  const model = $derived.by(() => {
    const owner = composite.owner;
    const P = view === 'a' ? chartA : view === 'b' ? chartB : null;
    const other = view === 'a' ? chartB : chartA;
    const side = view === 'a' || view === 'b' ? composite.sides[view] : null;
    const mineOwner = view; // 'a' | 'b'
    const meCol = view === 'b' ? GREEN : BLUE;
    const otCol = view === 'b' ? BLUE : GREEN;
    const isMine = (g) => owner(g) === mineOwner || owner(g) === 'both';
    const em = new Set(composite.channels.filter((c) => c.kind === 'electromagnetic').map((c) => c.gates.join('-')));
    const newKeys = new Set((side?.newChannels ?? []).map((g) => g.join('-')));
    const bridges = new Set(side?.bridgeGates ?? []);
    const splitGates = new Set(side?.splitGates ?? []);
    const inNew = (g) => (side?.newChannels ?? []).some(([x, y]) => x === g || y === g);

    /** colour and level of a gate (and of the channel half that starts at it) */
    function gate(g) {
      const o = owner(g);
      if (o === 'none') return { color: GRAY, level: 'off' };
      if (!P) return { color: o === 'a' ? BLUE : o === 'b' ? GREEN : STRIPES, level: 'full' };
      if (isMine(g)) return { color: meCol, level: 'full' };
      if (bridges.has(g) || inNew(g)) return { color: otCol, level: 'full' };
      return { color: dimColor(otCol, 0.75), level: 'dim' };
    }

    const halves = [];
    for (const [g1, g2] of CHANNELS) {
      const key = `${g1}-${g2}`;
      const custom = INTEGRATION_CHANNEL_PATHS[key];
      const p1 = GATE_POSITIONS[g1];
      const p2 = GATE_POSITIONS[g2];
      for (const [g, half] of /** @type {const} */ ([[g1, 'a'], [g2, 'b']])) {
        const { color } = gate(g);
        const z = owner(g) === 'none' ? 0 : em.has(key) ? 2 : 1;
        halves.push({
          key,
          z,
          color,
          glow: em.has(key),
          custom: !!custom,
          points: custom ? (half === 'a' ? custom.pathA : custom.pathB) : '',
          x1: half === 'a' ? p1.x : (p1.x + p2.x) / 2,
          y1: half === 'a' ? p1.y : (p1.y + p2.y) / 2,
          x2: half === 'a' ? (p1.x + p2.x) / 2 : p2.x,
          y2: half === 'a' ? (p1.y + p2.y) / 2 : p2.y
        });
      }
    }
    halves.sort((x, y) => x.z - y.z);

    const compDefined = new Set(composite.definedCenters);
    const centers = CENTERS.map((c) => {
      const st = composite.centerState[c];
      let fill = UNDEF_FILL;
      let glow = false;
      if (!P) {
        fill = st === 'a' ? BLUE : st === 'b' ? GREEN : st === 'both' ? STRIPES : st === 'together' ? GOLD : UNDEF_FILL;
        glow = st === 'together';
      } else if (P.definedCenters.includes(c)) {
        fill = meCol;
      } else if (compDefined.has(c)) {
        fill = other.definedCenters.includes(c) ? otCol : GOLD;
        glow = true;
      }
      return { c, fill, glow, defined: fill !== UNDEF_FILL };
    });

    const gates = Object.entries(GATE_POSITIONS).map(([gs, pos]) => {
      const g = Number(gs);
      const { color, level } = gate(g);
      const centreDefined = P
        ? P.definedCenters.includes(CENTER_BY_GATE[g]) || compDefined.has(CENTER_BY_GATE[g])
        : composite.centerState[CENTER_BY_GATE[g]] !== 'none';
      return { g, pos, color, level, split: splitGates.has(g), centreDefined };
    });

    // Channel bolts run only along channels drawn at full strength: in one
    // person's view, the other's own channels are dimmed and stay quiet.
    const bolts = composite.activeChannels
      .filter(([g1, g2]) => gate(g1).level === 'full' && gate(g2).level === 'full')
      .map(([g1, g2]) => `${g1}-${g2}`);

    return { halves, centers, gates, bolts };
  });

  const bust =
    'M524 118 C 440 118, 398 190, 398 290 C 398 360, 430 425, 468 452 C 480 470, 482 485, 480 505 ' +
    'C 430 540, 345 562, 285 612 C 250 660, 140 840, 30 1000 L 1018 1000 C 908 840, 798 660, 763 612 ' +
    'C 703 562, 618 540, 568 505 C 566 485, 568 470, 580 452 C 618 425, 650 360, 650 290 ' +
    'C 650 190, 608 118, 524 118 Z';
  // Two overlapped busts: A in front, B shifted right and behind; the selected
  // person's is reinforced (and B comes to the front in B's view).
  const silA = $derived(view === 'a' ? '#26406a' : view === 'b' ? '#141c2b' : '#1c2b46');
  const silB = $derived(view === 'b' ? '#1d3a2a' : view === 'a' ? '#121c16' : '#162a1e');

  const channelDim = (h) => dimming && !hlChannels.has(h.key);
  const hlHalf = (h) => dimming && hlChannels.has(h.key);
  const centerDim = (c) => dimming && !hlCenters.has(c);
  // Only the gates named stay lit: lighting every gate of a highlighted
  // centre kept unrelated hanging gates bright on a channel hover.
  const gateDim = (g) => dimming && !hlGates.has(g);
</script>

<div class="bodygraph-wrap">
  <svg viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bodygraph"
    use:channelBolts={{ channels: model.bolts, paused: dimming }}>
    <defs>
      <!-- Stripes twice as wide as at first (18 units each): thinner ones blurred
           into a muddy mix of the two colours. -->
      <pattern id={`${uid}-st`} patternUnits="userSpaceOnUse" width="36" height="36" patternTransform="rotate(45)">
        <rect width="18" height="36" fill={BLUE} /><rect x="18" width="18" height="36" fill={GREEN} />
      </pattern>
      <filter id={`${uid}-bl`} x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
        <feGaussianBlur stdDeviation="6" />
      </filter>
      <filter id={`${uid}-gold`} x="-60%" y="-60%" width="220%" height="220%">
        <feDropShadow dx="0" dy="0" stdDeviation="5" flood-color={GOLD} flood-opacity="1">
          {#if pulse}<animate attributeName="flood-opacity" values="1;1;0.35;1" keyTimes="0;0.3;0.65;1" dur="5.5s" repeatCount="indefinite" />{/if}
        </feDropShadow>
        <feDropShadow dx="0" dy="0" stdDeviation="9" flood-color={GOLD} flood-opacity="0.7">
          {#if pulse}<animate attributeName="flood-opacity" values="1;1;0.08;1" keyTimes="0;0.3;0.65;1" dur="5.5s" repeatCount="indefinite" />{/if}
        </feDropShadow>
      </filter>
      <!-- Glowing channels go through this one, as a single group in user
           space: a box-relative region collapses on straight horizontal or
           vertical stretches (zero-height or zero-width box) and hid them. -->
      <filter id={`${uid}-goldch`} filterUnits="userSpaceOnUse" x="-100" y="-100" width="1300" height="1900">
        <feDropShadow dx="0" dy="0" stdDeviation="5" flood-color={GOLD} flood-opacity="1">
          {#if pulse}<animate attributeName="flood-opacity" values="1;1;0.35;1" keyTimes="0;0.3;0.65;1" dur="5.5s" repeatCount="indefinite" />{/if}
        </feDropShadow>
        <feDropShadow dx="0" dy="0" stdDeviation="9" flood-color={GOLD} flood-opacity="0.7">
          {#if pulse}<animate attributeName="flood-opacity" values="1;1;0.08;1" keyTimes="0;0.3;0.65;1" dur="5.5s" repeatCount="indefinite" />{/if}
        </feDropShadow>
      </filter>
      <!-- A split-closing gate glows in the colour of whoever brings it
           (2026-12-10); the disc itself stays white. -->
      {#each [['a', BLUE], ['b', GREEN]] as [who, col]}
        <filter id={`${uid}-glow-${who}`} x="-80%" y="-80%" width="260%" height="260%">
          <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color={col} flood-opacity="1" />
          <feDropShadow dx="0" dy="0" stdDeviation="9" flood-color={col} flood-opacity="0.9">
            {#if pulse}<animate attributeName="flood-opacity" values="1;1;0.08;1" keyTimes="0;0.3;0.65;1" dur="5.5s" repeatCount="indefinite" />{/if}
          </feDropShadow>
        </filter>
      {/each}
      <linearGradient id={`${uid}-fade`} x1="0" y1="100" x2="0" y2="945" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#fff" /><stop offset="0.6" stop-color="#fff" /><stop offset="1" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <mask id={`${uid}-mfade`}><rect x="-200" y="0" width="1500" height="1100" fill={`url(#${uid}-fade)`} /></mask>
    </defs>

    <g mask={`url(#${uid}-mfade)`} filter={`url(#${uid}-bl)`} pointer-events="none" aria-hidden="true">
      {#if view === 'b'}
        <path transform="translate(-28 0)" d={bust} fill={silA} />
        <path transform="translate(36 0)" d={bust} fill={silB} />
      {:else}
        <path transform="translate(36 0)" d={bust} fill={silB} />
        <path transform="translate(-28 0)" d={bust} fill={silA} />
      {/if}
    </g>

    <g>
      {#snippet half(h)}
        {@const color = channelDim(h) ? dimColor(h.color, 0.78) : h.color}
        {#if h.custom}
          <polyline points={h.points} fill="none" stroke={color} stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
        {:else}
          <line x1={h.x1} y1={h.y1} x2={h.x2} y2={h.y2} stroke={color} stroke-width="12" stroke-linecap="butt" />
        {/if}
      {/snippet}
      <!-- Three passes, so a highlighted channel is never painted over: the
           rest (dimmed while something is highlighted), then the glowing ones,
           then highlighted channels without a glow on top. Integration
           channels share their trunk, and a dimmed 10-20 drawn after a
           highlighted 10-57 used to hide it (bug 2026-12-10). -->
      {#each model.halves as h}
        {#if !hlHalf(h) && !(h.glow && !channelDim(h))}{@render half(h)}{/if}
      {/each}
      <g filter={`url(#${uid}-goldch)`}>
        {#each model.halves as h}
          {#if h.glow && !channelDim(h)}{@render half(h)}{/if}
        {/each}
      </g>
      {#each model.halves as h}
        {#if hlHalf(h) && !h.glow}{@render half(h)}{/if}
      {/each}
    </g>

    <!-- Channel bolts (1.6.8), drawn by channel-bolts.js; skipped by the export. -->
    <g class="bolts" data-bolts="flow" pointer-events="none" aria-hidden="true"></g>

    <g>
      {#each model.centers as m}
        {@const pos = CENTER_POS[m.c]}
        {@const s = CENTER_SHAPES[m.c]}
        {@const hl = hlCenters.has(m.c)}
        {@const dim = centerDim(m.c)}
        {@const fill = dim ? dimColor(m.fill) : m.fill}
        {@const stroke = hl ? (m.defined ? GOLD : '#ffffff') : m.glow ? (dim ? dimColor(GOLD) : GOLD) : m.defined ? 'none' : UNDEF_STROKE}
        <!-- Centres with a halo also get a clear gold rim (2026-12-10), so the
             mark doesn't vanish when the halo breathes out. -->
        {@const sw = hl ? 6 : m.glow ? 8 : 3}
        {@const filter = m.glow && !dim ? `url(#${uid}-gold)` : undefined}
        {#if s.type === 'rect'}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <rect x={pos.x - s.w / 2} y={pos.y - s.h / 2} width={s.w} height={s.h} rx="11"
            {fill} {stroke} stroke-width={sw} {filter} class="center-shape"
            onmouseenter={() => onCenterHover?.(m.c)} onmouseleave={() => onCenterHover?.(null)}
            onclick={(e) => onCenterClick?.(e, m.c)} />
        {:else}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <path d={roundedPolyPath(m.c)} {fill} {stroke} stroke-width={sw} stroke-linejoin="round" {filter} class="center-shape"
            onmouseenter={() => onCenterHover?.(m.c)} onmouseleave={() => onCenterHover?.(null)}
            onclick={(e) => onCenterClick?.(e, m.c)} />
        {/if}
      {/each}
    </g>

    <g class="bolts" data-bolts="top" pointer-events="none" aria-hidden="true"></g>

    <g pointer-events="none">
      {#each model.gates as g}
        {@const gd = gateDim(g.g) || g.level === 'dim'}
        {#if g.level !== 'off'}
          {@const ring = g.split ? (view === 'b' ? BLUE : GREEN) : g.color.startsWith('url') ? '#9ab8a8' : g.color}
          <circle cx={g.pos.x} cy={g.pos.y} r="16"
            fill={g.split ? '#ffffff' : '#15151c'}
            stroke={g.split || g.level === 'dim' || !gateDim(g.g) ? ring : dimColor(ring, 0.6)}
            stroke-width="4"
            opacity={g.split && gateDim(g.g) ? 0.35 : 1}
            filter={g.split && !gateDim(g.g) ? `url(#${uid}-glow-${view === 'b' ? 'a' : 'b'})` : undefined} />
          {#if g.color.startsWith('url') && !g.split}
            <circle cx={g.pos.x} cy={g.pos.y} r="16" fill="none" stroke={STRIPES} stroke-width="4" opacity={gateDim(g.g) ? 0.3 : 1} />
          {/if}
          <text x={g.pos.x} y={g.pos.y} text-anchor="middle" dominant-baseline="central" font-size="17"
            font-weight={g.split ? 700 : 600} font-family="system-ui, sans-serif"
            fill={g.split ? '#15151c' : gd ? dimColor('#ffffff', 0.5) : '#ffffff'}>{g.g}</text>
        {:else}
          <text x={g.pos.x} y={g.pos.y} text-anchor="middle" dominant-baseline="central" font-size="19"
            font-family="system-ui, sans-serif" fill={g.centreDefined ? '#1c1c26' : '#aaaab4'}
            opacity={g.centreDefined ? 0.75 : gateDim(g.g) ? 0.4 : 1}>{g.g}</text>
        {/if}
      {/each}
    </g>

    <!-- Pointer shortcuts: the centres and the chart's gates also have buttons
         in the lists beside the graph, so these SVG hit areas (and the centre
         shapes above) stay out of the tab order: 64 gates would swamp it.
         Hence the svelte-ignores. -->
    {#if onGateClick}
      <g>
        {#each model.gates as g}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
          <circle cx={g.pos.x} cy={g.pos.y} r="15" fill="transparent" class="gate-hit" role="button"
            aria-label={`Gate ${g.g}`}
            onclick={(e) => { e.stopPropagation(); onGateClick(e, g.g); }} />
        {/each}
      </g>
    {/if}
  </svg>

</div>

<style>
  .bodygraph-wrap {
    width: 100%;
    max-width: 420px;
    margin: 0 auto 0.25rem;
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .center-shape,
  .gate-hit {
    cursor: pointer;
  }
</style>
