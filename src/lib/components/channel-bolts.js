// Channel bolts (1.6.8): now and then a soft gold bolt runs along one of the
// chart's complete channels, there and back, shedding a few sparks, and the
// centre it reaches glows for a moment. A decorative touch, so it is built to
// cost nothing when idle:
//   - one bolt at a time per bodygraph, whatever the number of channels; the
//     next is only scheduled once the current one is home (4-13 s apart,
//     now and then a quicker echo or a longer silence), so a busy composite is
//     no busier than a two-channel chart;
//   - a requestAnimationFrame loop runs only while a bolt is travelling;
//   - nothing runs when the user asks for reduced motion, while the graph is
//     off screen or the tab hidden, or while the page highlights something
//     (`paused`, e.g. hovering a centre dims the rest);
//   - the layers carry the class `bolts`, which the PNG/PDF export skips.
//
// Usage: the SVG holds two empty groups, `<g class="bolts" data-bolts="flow">`
// between the channels and the centres, and `<g class="bolts" data-bolts="top">`
// between the centres and the gate markers (so the numbers stay crisp), and
// the action goes on the <svg>:
//   use:channelBolts={{ channels: ['10-57', '35-36'], paused }}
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

function nextDelay() {
  const r = Math.random();
  // A bolt every ~10 s on average (bolt included). The first release fired
  // every ~4.5 s, which the author found too busy in the real app; ~14 s
  // then felt too sparse.
  if (r < 0.2) return 1400 + Math.random() * 1800; // quick echo
  if (r < 0.85) return 4200 + Math.random() * 8400; // the usual pause
  return 15400 + Math.random() * 8400; // a long silence
}

let instances = 0;

/**
 * Svelte action for a bodygraph <svg>.
 * @param {SVGSVGElement} svg
 * @param {{ channels: string[], paused?: boolean }} params
 */
export function channelBolts(svg, params) {
  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return {};

  const flow = svg.querySelector('g[data-bolts="flow"]');
  const top = svg.querySelector('g[data-bolts="top"]');
  if (!flow || !top) return {};

  // Unique filter ids: two bodygraphs can share a page.
  const id = `bolt${++instances}`;
  const region = `filterUnits="userSpaceOnUse" x="-100" y="-100" width="${VIEWBOX.w + 200}" height="${VIEWBOX.h + 200}"`;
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
    </filter>`;
  flow.appendChild(defs);
  const F = { glow: `url(#${id}-glow)`, haze: `url(#${id}-haze)`, soft: `url(#${id}-soft)` };

  let channels = params.channels ?? [];
  let paused = !!params.paused;
  let visible = true;
  let gen = 0; // bumped on stop: in-flight frames and timers of older runs bail out
  /** @type {ReturnType<typeof setTimeout>[]} */
  let timers = [];
  /** @type {Animation[]} */
  let anims = [];
  let last = -1;

  const make = (parent, tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    parent.appendChild(e);
    return e;
  };
  const line = (pts, attrs) =>
    make(flow, 'polyline', { points: pts, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs });
  const animate = (e, frames, opts) => {
    const a = e.animate(frames, { easing: 'ease-out', fill: 'forwards', ...opts });
    anims.push(a);
    a.onfinish = () => {
      e.remove();
      anims = anims.filter((x) => x !== a);
    };
  };

  function glowCentre(x, y) {
    const pts = centrePoints(nearestCentre(x, y));
    const halo = make(flow, 'polygon', { points: pts, fill: '#e8b85a', stroke: '#e8b85a', 'stroke-width': 30, 'stroke-linejoin': 'round', filter: F.haze, opacity: 0 });
    const wash = make(top, 'polygon', { points: pts, fill: '#ffe6a8', filter: F.glow, opacity: 0 });
    wash.style.mixBlendMode = 'screen';
    animate(halo, [{ opacity: 0 }, { opacity: 0.55, offset: 0.2 }, { opacity: 0 }], { duration: 1800 });
    animate(wash, [{ opacity: 0 }, { opacity: 0.22, offset: 0.15 }, { opacity: 0 }], { duration: 1400 });
  }

  /** One leg of a bolt along `pts`; `back` sends it home afterwards. */
  function shoot(pts, back, onDone) {
    const myGen = gen;
    const probe = line(pts, { stroke: 'none' });
    const L = /** @type {SVGPolylineElement} */ (probe).getTotalLength();
    const M = 240; // longest moving piece
    const dur = (280 + L * 0.5) * (0.75 + Math.random() * 0.5);
    const tail = L + M + 50;
    const after = line(pts, { stroke: GOLD, 'stroke-width': 26, filter: F.haze, opacity: 0.5, 'stroke-dasharray': `${L} ${tail}`, 'stroke-dashoffset': L });
    const moving = /** @type {const} */ ([
      [240, 56, '#c8902e', 0.5, F.haze], // haze cloud
      [150, 8, '#e0b25e', 0.5, F.soft], // tail
      [36, 7, '#ffd27a', 0.75, F.soft] // head
    ]).map(([len, w, color, op, f]) => /** @type {const} */ ([len, line(pts, { stroke: color, 'stroke-width': w, filter: f, opacity: op, 'stroke-dasharray': `${len} ${tail}`, 'stroke-dashoffset': len })]));
    let t0 = 0;
    let lastSpark = 0;
    let arrived = false;
    const step = (/** @type {number} */ now) => {
      if (gen !== myGen) return;
      t0 ||= now;
      const t = Math.min(1, (now - t0) / dur);
      const front = (L + M) * easeInOut(t);
      for (const [len, e] of moving) e.setAttribute('stroke-dashoffset', String(len - front));
      after.setAttribute('stroke-dashoffset', String(L - Math.min(front, L)));
      if (front < L && front - lastSpark > 22 + Math.random() * 30) {
        lastSpark = front;
        const p = /** @type {SVGPolylineElement} */ (probe).getPointAtLength(front);
        const sp = make(flow, 'circle', { cx: p.x, cy: p.y, r: 1.5 + Math.random() * 2.5, fill: Math.random() < 0.6 ? '#ffd27a' : GOLD, filter: F.glow });
        const dx = (Math.random() - 0.5) * 40;
        const dy = (Math.random() - 0.5) * 40 - 12;
        animate(sp, [{ transform: 'translate(0,0)', opacity: 0.9 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 0 }], { duration: 900 + Math.random() * 900 });
      }
      if (!arrived && front >= L) {
        arrived = true;
        const p = /** @type {SVGPolylineElement} */ (probe).getPointAtLength(L);
        const bloom = make(flow, 'circle', { cx: p.x, cy: p.y, r: 10, fill: '#f2c46a', filter: F.haze, opacity: 0.8 });
        bloom.style.transformOrigin = `${p.x}px ${p.y}px`;
        animate(bloom, [{ transform: 'scale(.6)', opacity: 0.85 }, { transform: 'scale(5.5)', opacity: 0 }], { duration: 1600 });
        glowCentre(p.x, p.y);
        if (back) timers.push(setTimeout(() => gen === myGen && shoot(pts.split(' ').reverse().join(' '), false, onDone), 140));
        else onDone?.();
      }
      if (t < 1) requestAnimationFrame(step);
      else {
        for (const [, e] of moving) e.remove();
        probe.remove();
        animate(after, [{ opacity: 0.5 }, { opacity: 0 }], { duration: 3000 + Math.random() * 1400 });
      }
    };
    requestAnimationFrame(step);
  }

  function fire() {
    if (!channels.length) return;
    let i = Math.floor(Math.random() * channels.length);
    if (channels.length > 1 && i === last) i = (i + 1) % channels.length;
    last = i;
    const raw = channelPoints(channels[i]).split(' ');
    const pts = (Math.random() < 0.5 ? raw : raw.reverse()).join(' ');
    shoot(pts, true, schedule);
  }

  function schedule(delay = nextDelay()) {
    const myGen = gen;
    timers.push(setTimeout(() => {
      if (gen !== myGen) return;
      if (document.hidden) return schedule(); // rAF is frozen anyway; check again later
      fire();
    }, delay));
  }

  function stop() {
    gen++;
    timers.forEach(clearTimeout);
    timers = [];
    anims.forEach((a) => a.cancel());
    anims = [];
    for (const g of [flow, top]) for (const c of [...g.children]) if (c !== defs) c.remove();
  }

  function sync() {
    stop();
    if (!paused && visible && channels.length) schedule(400 + Math.random() * 1500);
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
    /** @param {{ channels: string[], paused?: boolean }} p */
    update(p) {
      const next = p.channels ?? [];
      const changed = next.join() !== channels.join();
      const pauseChanged = !!p.paused !== paused;
      channels = next;
      paused = !!p.paused;
      if (changed || pauseChanged) sync();
    },
    destroy() {
      stop();
      io?.disconnect();
      defs.remove();
    }
  };
}
