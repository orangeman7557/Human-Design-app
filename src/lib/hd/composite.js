// Composite (connection) chart — Fase 8 (2026-12-09).
//
// Two individual charts overlaid: the union of their gates is read with the
// ordinary bodygraph rules, so channels can complete across the two people and
// define centres neither defines alone. Everything here is derived from the two
// computed charts; nothing is stored. Spec: docs/fase-8-carta-compuesta.md.
//
// Vocabulary used throughout (and by the UI):
//   owner of a gate     'a' | 'b' | 'both' | 'none'
//   connection kind     per composite channel, the standard four:
//                       electromagnetic (each brings one gate), companionship
//                       (both have the whole channel), dominance (one has the
//                       whole channel, the other neither gate), compromise (one
//                       has the whole channel, the other only one gate)
//   centre state        'a' | 'b' | 'both' (each defines it alone) |
//                       'together' (defined only by the overlay) | 'none'
//   connection theme    "<defined>-<open>" over the nine centres, e.g. "7-2"

import { CHANNELS, CENTERS, CENTER_BY_GATE } from './constants.js';
import { computeDefinition, computeType } from './chart.js';

/** @typedef {'a'|'b'|'both'|'none'} Owner */
/** @typedef {'electromagnetic'|'companionship'|'dominance'|'compromise'} ConnectionKind */
/** @typedef {'a'|'b'} Side */

/**
 * @typedef {Object} CompositeChannel
 * @property {[number, number]} gates
 * @property {ConnectionKind} kind
 * @property {Side} [holder]  who has the whole channel (dominance / compromise)
 * @property {[Owner, Owner]} owners  owner of each gate, in channel order
 */

/**
 * @typedef {Object} SideView
 * @property {[number, number][]} newChannels  composite channels this person doesn't have complete
 * @property {number[]} bridgeGates  the other's gates that complete a channel with one of this person's gates
 * @property {number[]} splitGates   subset of bridgeGates whose new channel joins two of this person's groups
 * @property {string[]} newCenters   centres defined in the composite that this person leaves open
 */

/**
 * @typedef {Object} Composite
 * @property {(gate: number) => Owner} owner
 * @property {number[]} activeGates
 * @property {CompositeChannel[]} channels
 * @property {[number, number][]} activeChannels
 * @property {string[]} definedCenters
 * @property {Record<string, 'a'|'b'|'both'|'together'|'none'>} centerState
 * @property {string} definition
 * @property {string} type
 * @property {string} theme
 * @property {number[]} hangingGates  active gates outside every composite channel
 * @property {{ a: SideView, b: SideView }} sides
 */

/** Gate set of one computed chart. */
function gatesOf(chart) {
  if (chart.activeGates) return new Set(chart.activeGates);
  const s = new Set();
  for (const a of Object.values(chart.personality ?? {})) s.add(a.gate);
  for (const a of Object.values(chart.design ?? {})) s.add(a.gate);
  return s;
}

/**
 * Connected groups of defined centres: centre → group number (1-based).
 * @param {string[]} definedCenters @param {[number, number][]} channels
 */
export function centerGroups(definedCenters, channels) {
  /** @type {Record<string, Set<string>>} */
  const adj = {};
  for (const c of definedCenters) adj[c] = new Set();
  for (const [g1, g2] of channels) {
    const c1 = CENTER_BY_GATE[g1];
    const c2 = CENTER_BY_GATE[g2];
    if (c1 !== c2 && adj[c1] && adj[c2]) {
      adj[c1].add(c2);
      adj[c2].add(c1);
    }
  }
  /** @type {Record<string, number>} */
  const group = {};
  let n = 0;
  for (const c of definedCenters) {
    if (c in group) continue;
    n++;
    const queue = [c];
    while (queue.length) {
      const cur = queue.shift();
      if (cur in group) continue;
      group[cur] = n;
      for (const nb of adj[cur]) if (!(nb in group)) queue.push(nb);
    }
  }
  return group;
}

/**
 * @param {Set<number>} ga @param {Set<number>} gb @param {[number, number]} ch
 * @returns {{ kind: ConnectionKind, holder?: Side }}
 */
function connectionKind(ga, gb, [g1, g2]) {
  const fullA = ga.has(g1) && ga.has(g2);
  const fullB = gb.has(g1) && gb.has(g2);
  const countA = (ga.has(g1) ? 1 : 0) + (ga.has(g2) ? 1 : 0);
  const countB = (gb.has(g1) ? 1 : 0) + (gb.has(g2) ? 1 : 0);
  if (fullA && fullB) return { kind: 'companionship' };
  if (fullA) return { kind: countB === 0 ? 'dominance' : 'compromise', holder: 'a' };
  if (fullB) return { kind: countA === 0 ? 'dominance' : 'compromise', holder: 'b' };
  return { kind: 'electromagnetic' };
}

/**
 * What the overlay changes for one person (the "view A" of the toggle).
 * @param {any} chart  this person's computed chart
 * @param {Set<number>} mine @param {CompositeChannel[]} channels @param {string[]} compCenters
 * @returns {SideView}
 */
function sideView(chart, mine, channels, compCenters) {
  const own = new Set(chart.activeChannels.map(([x, y]) => `${x}-${y}`));
  const fresh = channels.filter((c) => !own.has(c.gates.join('-')));
  const groups = centerGroups(chart.definedCenters, chart.activeChannels);
  const bridge = new Set();
  const split = new Set();
  for (const { gates: [g1, g2] } of fresh) {
    if (mine.has(g1) === mine.has(g2)) continue; // not half-mine: nothing to bridge
    const theirs = mine.has(g1) ? g2 : g1;
    bridge.add(theirs);
    const k1 = groups[CENTER_BY_GATE[g1]];
    const k2 = groups[CENTER_BY_GATE[g2]];
    if (k1 && k2 && k1 !== k2) split.add(theirs);
  }
  return {
    newChannels: fresh.map((c) => c.gates),
    bridgeGates: [...bridge].sort((x, y) => x - y),
    splitGates: [...split].sort((x, y) => x - y),
    newCenters: compCenters.filter((c) => !chart.definedCenters.includes(c))
  };
}

/**
 * Overlay two computed charts (A first: the order is the user's choice and
 * decides colours and the left/right sides).
 * @param {any} chartA @param {any} chartB
 * @returns {Composite}
 */
export function computeComposite(chartA, chartB) {
  const ga = gatesOf(chartA);
  const gb = gatesOf(chartB);
  /** @type {(g: number) => Owner} */
  const owner = (g) => (ga.has(g) ? (gb.has(g) ? 'both' : 'a') : gb.has(g) ? 'b' : 'none');
  const union = new Set([...ga, ...gb]);
  const activeGates = [...union].sort((x, y) => x - y);

  const activeChannels = /** @type {[number, number][]} */ (
    CHANNELS.filter(([g1, g2]) => union.has(g1) && union.has(g2))
  );
  /** @type {CompositeChannel[]} */
  const channels = activeChannels.map((gates) => ({
    gates,
    ...connectionKind(ga, gb, gates),
    owners: [owner(gates[0]), owner(gates[1])]
  }));

  const defined = new Set(activeChannels.flatMap(([g1, g2]) => [CENTER_BY_GATE[g1], CENTER_BY_GATE[g2]]));
  const definedCenters = CENTERS.filter((c) => defined.has(c));
  const centerState = Object.fromEntries(
    CENTERS.map((c) => {
      const a = chartA.definedCenters.includes(c);
      const b = chartB.definedCenters.includes(c);
      return [c, a && b ? 'both' : a ? 'a' : b ? 'b' : defined.has(c) ? 'together' : 'none'];
    })
  );

  const inChannel = new Set(activeChannels.flat());
  return {
    owner,
    activeGates,
    channels,
    activeChannels,
    definedCenters,
    centerState,
    definition: computeDefinition(definedCenters, activeChannels),
    type: computeType(definedCenters, activeChannels).type,
    theme: `${definedCenters.length}-${CENTERS.length - definedCenters.length}`,
    hangingGates: activeGates.filter((g) => !inChannel.has(g)),
    sides: {
      a: sideView(chartA, ga, channels, definedCenters),
      b: sideView(chartB, gb, channels, definedCenters)
    }
  };
}

/** Suggested names from a full name: first word / the rest. */
export function splitName(full) {
  const words = String(full ?? '').trim().split(/\s+/).filter(Boolean);
  return { first: words[0] ?? '', last: words.slice(1).join(' ') };
}

/** Default composite title, "José + María". */
export function suggestCompositeName(nameA, nameB) {
  return `${splitName(nameA).first} + ${splitName(nameB).first}`;
}

/**
 * A composite's title is always «A + B» from the two first names (author,
 * 2026-12-16): it can't be typed, only follow the people.
 * @param {{ first: string }} a @param {{ first: string }} b
 */
export function compositeTitle(a, b) {
  return `${a?.first || 'A'} + ${b?.first || 'B'}`;
}
