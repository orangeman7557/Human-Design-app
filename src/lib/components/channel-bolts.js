// Channel bolts (1.6.8, reworked 2026-12-18): soft gold bolts run along the
// chart's complete channels, there and back, shedding a few sparks, and the
// centre each one reaches glows for a moment.
//   - Volleys: every 10 s every channel fires once, each bolt leaving within
//     ~0.8 s of the others at its own speed, so it reads as a wave rather than
//     one blow. (1.6.8 fired one bolt at a time on a random channel.)
//   - Current: while the page focuses the definition (`current`, the channels
//     to run), the volleys give way to soft pulses of light that travel along
//     those channels without pause, both ways at once: two trains per channel
//     that cross (author's choice 2026-12-18, "Pulsos · cruzados").
// Mockup and the author's choices: docs/mockups/animacion-canales/
// mockup-peticiones-1-5-6.html.
//
// Built to stay smooth on a 17-channel composite on a phone. What made the
// first try stall:
//   - a blur filter on every stroke: dozens of full-graph blurs per frame.
//     Strokes now go into one group per filter, blurred once;
//   - sparks and the arrival bloom, which are born and die all the time:
//     a radial gradient instead of a blur, so they cost nothing to redraw;
//   - the arrival glow of a centre stacked once per bolt reaching it: now
//     once per centre per volley, its top wash sharing a single blur;
//   - per-frame script: the browser moves the strokes (keyframes sampled from
//     the easing) and sparks and arrivals are timed in advance. Above 8
//     channels each bolt sheds half the sparks.
// Nothing runs when the user asks for reduced motion, while the graph is off
// screen or the tab hidden, or while the page highlights something other than
// the definition (`paused`, e.g. hovering a centre dims the rest). The layers
// carry the class `bolts`, which the PNG/PDF export skips.
//
// Usage: the SVG holds two empty groups, `<g class="bolts" data-bolts="flow">`
// between the channels and the centres, and `<g class="bolts" data-bolts="top">`
// between the centres and the gate markers (so the numbers stay crisp), and
// the action goes on the <svg>:
//   use:channelBolts={{ channels: ['10-57', '35-36'], paused, current }}
//
// The blur filters use userSpaceOnUse: with the default objectBoundingBox a
// perfectly vertical channel (zero-width box) is not drawn at all.

import {
  VIEWBOX,
  CENTER_POS,
  CENTER_SHAPES,
  GATE_POSITIONS,
  INTEGRATION_CHANNEL_PATHS
} from '$lib/hd/bodygraph-geometry.js';

const NS = 'http://www.w3.org/2000/svg';
const GOLD = '#d4a657';
const easeInOut = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
/** Inverse of easeInOut: when does the eased progress reach `u`? */
const timeAt = (u) => Math.acos(1 - 2 * Math.min(1, Math.max(0, u))) / Math.PI;

const VOLLEY_EVERY = 10000;
const VOLLEY_SPREAD = 800;
const MANY_CHANNELS = 8;
const KEYFRAMES = 24;
// Current: on each train, a pulse every PERIOD units along the channel, one
// lap per LAP ms (sparser than a one-way train, so the crossing stays clean).
const PERIOD = 420;
const LAP = 3000;

/** Polyline points of a channel, gate to gate (integration paths joined). */
function channelPoints(key) {
  const custom = INTEGRATION_CHANNEL_PATHS[key];
  if (custom) return `${custom.pathA} ${custom.pathB.trim().split(/\s+/).slice(1).join(' ')}`;
  const [g1, g2] = key.split('-').map(Number);
  const a = GATE_POSITIONS[g1];
  const b = GATE_POSITIONS[g2];
  return `${a.x},${a.y} ${b.x},${b.y}`;
}

/** Outline of a centre for its glow (rects as polygons; the blur hides corners). */
function centrePoints(name) {
  const s = CENTER_SHAPES[name];
  if (s.type === 'polygon') return s.points;
  const p = CENTER_POS[name];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    .map(([dx, dy]) => `${p.x + (dx * s.w) / 2},${p.y + (dy * s.h) / 2}`)
    .join(' ');
}

function nearestCentre(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const [name, p] of Object.entries(CENTER_POS)) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) (best = name), (bestD = d);
  }
  return best;
}

let instances = 0;

/**
 * Svelte action for a bodygraph <svg>.
 * @param {SVGSVGElement} svg
 * @param {{ channels: string[], paused?: boolean, current?: string[] }} params
 */
export function channelBolts(svg, params) {
  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return {};

  const flow = svg.querySelector('g[data-bolts="flow"]');
  const top = svg.querySelector('g[data-bolts="top"]');
  if (!flow || !top) return {};

  // Unique ids: two bodygraphs can share a page.
  const id = `bolt${++instances}`;
  const region = `filterUnits="userSpaceOnUse" x="-100" y="-100" width="${VIEWBOX.w + 200}" height="${VIEWBOX.h + 200}"`;
  const spark = (name, color, core) =>
    `<radialGradient id="${id}-${name}"><stop offset="0" stop-color="${core}"/><stop offset=".22" stop-color="${color}" stop-opacity=".95"/><stop offset=".5" stop-color="${color}" stop-opacity=".3"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  const defs = document.createElementNS(NS, 'defs');
  defs.innerHTML = `
    <filter id="${id}-glow" ${region}>
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="${id}-haze" ${region}><feGaussianBlur stdDeviation="16"/></filter>
    <filter id="${id}-soft" ${region}>
      <feGaussianBlur stdDeviation="3.5" result="b"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="w"/>
      <feMerge><feMergeNode in="w"/><feMergeNode in="b"/></feMerge>
    </filter>
    ${spark('spark', '#ffd27a', '#fff3d0')}
    ${spark('spark-gold', GOLD, '#ffe2a0')}
    <radialGradient id="${id}-bloom"><stop offset="0" stop-color="#f2c46a" stop-opacity=".9"/><stop offset=".4" stop-color="#f2c46a" stop-opacity=".45"/><stop offset="1" stop-color="#f2c46a" stop-opacity="0"/></radialGradient>`;
  flow.appendChild(defs);
  const url = (/** @type {string} */ name) => `url(#${id}-${name})`;

  let channels = params.channels ?? [];
  let paused = !!params.paused;
  let current = params.current ?? [];
  let visible = true;
  let gen = 0; // bumped on stop: timers of older runs bail out
  /** @type {ReturnType<typeof setTimeout>[]} */
  let timers = [];
  /** @type {Set<Animation>} */
  const anims = new Set();
  /** Centres already lit in this volley. */
  let lit = new Set();

  const make = (parent, tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    parent.appendChild(e);
    return e;
  };

  // One blurred group per filter and layer, created as needed, in order of
  // first use (haze under the bolt, the bolt over it, sparks on top).
  /** @type {Map<string, Element>} */
  const groups = new Map();
  function group(layer, filter, blend = false) {
    const key = `${layer === top ? 't' : 'f'}${filter}`;
    let g = groups.get(key);
    if (!g || !g.isConnected) {
      g = make(layer, 'g', { filter: url(filter) });
      if (blend) /** @type {SVGGElement} */ (g).style.mixBlendMode = 'screen';
      groups.set(key, g);
    }
    return g;
  }
  const line = (parent, pts, attrs) =>
    make(parent, 'polyline', { points: pts, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs });

  /** Runs an animation; `drop` is removed when it ends. */
  const animate = (e, frames, opts, drop = e) => {
    const a = e.animate(frames, { fill: 'forwards', ...opts });
    anims.add(a);
    a.onfinish = () => {
      anims.delete(a);
      drop?.remove();
    };
    return a;
  };

  function glowCentre(x, y) {
    const name = nearestCentre(x, y);
    if (lit.has(name)) return;
    lit.add(name);
    const pts = centrePoints(name);
    const halo = make(group(flow, 'haze'), 'polygon', { points: pts, fill: '#e8b85a', stroke: '#e8b85a', 'stroke-width': 30, 'stroke-linejoin': 'round', opacity: 0 });
    const wash = make(group(top, 'glow', true), 'polygon', { points: pts, fill: '#ffe6a8', opacity: 0 });
    animate(halo, [{ opacity: 0 }, { opacity: 0.55, offset: 0.2 }, { opacity: 0 }], { duration: 1800, easing: 'ease-out' });
    animate(wash, [{ opacity: 0 }, { opacity: 0.22, offset: 0.15 }, { opacity: 0 }], { duration: 1400, easing: 'ease-out' });
  }

  /**
   * One leg of a bolt along `pts`; `back` sends it home afterwards.
   * @param {string} pts
   * @param {boolean} back
   * @param {number} sparkGap multiplier on the distance between sparks
   */
  function shoot(pts, back, sparkGap) {
    const myGen = gen;
    const probe = /** @type {SVGPolylineElement} */ (line(flow, pts, { stroke: 'none' }));
    const L = probe.getTotalLength();
    const M = 240; // longest moving piece
    const dur = (280 + L * 0.5) * (0.75 + Math.random() * 0.5);
    const tail = L + M + 50;
    const frames = (/** @type {(front: number) => number} */ at) =>
      Array.from({ length: KEYFRAMES + 1 }, (_, k) => ({ strokeDashoffset: at((L + M) * easeInOut(k / KEYFRAMES)) }));

    const after = line(group(flow, 'haze'), pts, { stroke: GOLD, 'stroke-width': 26, opacity: 0.5, 'stroke-dasharray': `${L} ${tail}`, 'stroke-dashoffset': L });
    animate(after, frames((f) => L - Math.min(f, L)), { duration: dur }, null);
    const moving = /** @type {const} */ ([
      [240, 56, '#c8902e', 0.5, 'haze'], // haze cloud
      [150, 8, '#e0b25e', 0.5, 'soft'], // tail
      [36, 7, '#ffd27a', 0.75, 'soft'] // head
    ]).map(([len, w, color, op, f]) => {
      const e = line(group(flow, f), pts, { stroke: color, 'stroke-width': w, opacity: op, 'stroke-dasharray': `${len} ${tail}`, 'stroke-dashoffset': len });
      animate(e, frames((front) => len - front), { duration: dur }, null);
      return e;
    });

    const later = (/** @type {number} */ ms, /** @type {() => void} */ fn) =>
      timers.push(setTimeout(() => gen === myGen && fn(), ms));

    for (let at = 22 + Math.random() * 30; at < L; at += (22 + Math.random() * 30) * sparkGap) {
      const p = probe.getPointAtLength(at);
      later(dur * timeAt(at / (L + M)), () => {
        const r = 1.5 + Math.random() * 2.5;
        const sp = make(flow, 'circle', { cx: p.x, cy: p.y, r: r * 2.5 + 9, fill: url(Math.random() < 0.6 ? 'spark' : 'spark-gold') });
        const dx = (Math.random() - 0.5) * 40;
        const dy = (Math.random() - 0.5) * 40 - 12;
        animate(sp, [{ transform: 'translate(0,0)', opacity: 0.9 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 0 }], { duration: 900 + Math.random() * 900, easing: 'ease-out' });
      });
    }

    const end = probe.getPointAtLength(L);
    later(dur * timeAt(L / (L + M)), () => {
      const bloom = make(flow, 'circle', { cx: end.x, cy: end.y, r: 30, fill: url('bloom'), opacity: 0.8 });
      /** @type {SVGCircleElement} */ (bloom).style.transformOrigin = `${end.x}px ${end.y}px`;
      animate(bloom, [{ transform: 'scale(.6)', opacity: 0.85 }, { transform: 'scale(5.5)', opacity: 0 }], { duration: 1600, easing: 'ease-out' });
      glowCentre(end.x, end.y);
      if (back) later(140, () => shoot(pts.split(' ').reverse().join(' '), false, sparkGap));
    });
    later(dur, () => {
      for (const e of moving) e.remove();
      probe.remove();
      animate(after, [{ opacity: 0.5 }, { opacity: 0 }], { duration: 3000 + Math.random() * 1400, easing: 'ease-out' });
    });
  }

  const randomWay = (/** @type {string} */ key) => {
    const raw = channelPoints(key).split(' ');
    return (Math.random() < 0.5 ? raw : raw.reverse()).join(' ');
  };

  function volley() {
    const myGen = gen;
    lit = new Set();
    const sparkGap = channels.length > MANY_CHANNELS ? 2 : 1;
    for (const key of channels) {
      timers.push(setTimeout(() => gen === myGen && shoot(randomWay(key), true, sparkGap), Math.random() * VOLLEY_SPREAD));
    }
  }

  function schedule(delay = VOLLEY_EVERY) {
    const myGen = gen;
    timers.push(setTimeout(() => {
      if (gen !== myGen) return;
      if (!document.hidden) volley(); // animations are frozen while hidden; skip this one
      schedule();
    }, delay));
  }

  /** Continuous pulses along each channel, one train each way: haze, tail and head, heads aligned. */
  function flowCurrent() {
    for (const key of current) {
      const way = channelPoints(key);
      for (const pts of [way, way.split(' ').reverse().join(' ')]) pulseTrain(pts);
    }
  }

  function pulseTrain(/** @type {string} */ pts) {
    const start = Math.random() * PERIOD;
    for (const [len, w, color, op, f] of /** @type {const} */ ([
      [140, 40, '#c8902e', 0.4, 'haze'],
      [90, 8, '#e0b25e', 0.55, 'soft'],
      [26, 6, '#ffd27a', 0.85, 'soft']
    ])) {
      const e = line(group(flow, f), pts, { stroke: color, 'stroke-width': w, opacity: op, 'stroke-dasharray': `${len} ${PERIOD - len}` });
      anims.add(e.animate(
        [{ strokeDashoffset: start + len }, { strokeDashoffset: start + len - PERIOD }],
        { duration: LAP, iterations: Infinity }
      ));
    }
  }

  function stop() {
    gen++;
    timers.forEach(clearTimeout);
    timers = [];
    anims.forEach((a) => a.cancel());
    anims.clear();
    groups.clear();
    for (const g of [flow, top]) for (const c of [...g.children]) if (c !== defs) c.remove();
  }

  function sync() {
    stop();
    if (!visible) return;
    if (current.length) flowCurrent();
    else if (!paused && channels.length) schedule(400 + Math.random() * 1500);
  }

  const io =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([e]) => {
          if (e.isIntersecting !== visible) {
            visible = e.isIntersecting;
            sync();
          }
        })
      : null;
  io?.observe(svg);
  sync();

  return {
    /** @param {{ channels: string[], paused?: boolean, current?: string[] }} p */
    update(p) {
      const next = p.channels ?? [];
      const nextCurrent = p.current ?? [];
      const changed =
        next.join() !== channels.join() ||
        nextCurrent.join() !== current.join() ||
        !!p.paused !== paused;
      channels = next;
      current = nextCurrent;
      paused = !!p.paused;
      if (changed) sync();
    },
    destroy() {
      stop();
      io?.disconnect();
      defs.remove();
    }
  };
}
