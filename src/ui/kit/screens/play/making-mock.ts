// The mock's making: the sample patterns of play-patterns.ts behind the recipe panel, and the grid, its result and the
// hand's own laying out and making, played on the sample stores.
import type { Node, PointerEv, TipLine } from '../../node';
import type { Ramp } from '../../palette';
import { PATTERNS, type Pattern, fits, layout, matchGrid, needs } from '../../sample/play-patterns';
import { type Stack, stackTip, thing } from '../../sample/play-items';
import { type Bench, stackSlot } from './common';
import type { Hand } from './hand';
import { type MakingSource, type PanelOpts as Opts, type PanelState, RECIPE_W, recipeControls as controls, recipePanel as panel } from './making';

export { RECIPE_W, type PanelState };
export type Station = Pattern['station'];

export const STATION_NAME: Record<Station, string> = {
  hand: 'By hand', workbench: 'Workbench', anvil: 'Anvil', runeloom: 'Line Frame', tinker: 'Joining Bench',
};
export const STATION_ICON: Record<Station, string> = {
  hand: 'hand', workbench: 'workbench', anvil: 'anvil', runeloom: 'runeloom', tinker: 'tinker_bench',
};
/** The one order of the tabs on every making screen, so that each station's tab keeps its place from screen to screen. */
const ORDER: Station[] = ['hand', 'workbench', 'anvil', 'runeloom', 'tinker'];
/** "Made at the Anvil": where a pattern read through another station's tab is made. */
const MADE_AT: Record<Station, string> = {
  hand: 'Made by hand', workbench: 'Made at the Workbench', anvil: 'Made at the Anvil', runeloom: 'Made at the Line Frame', tinker: 'Made at the Joining Bench',
};

export const CARRIED = ['pack', 'bar'];

/** The key a wanted kind stands for when a thing of it must be named: any planks are oak planks. */
function concrete(want: string): string { return want === '#planks' ? 'oak_planks' : want === '#log' ? 'oak_log' : want; }

export function haveFor(h: Hand, want: string, stores = CARRIED): number { return h.have((k) => fits(want, k), stores); }

export function canMake(h: Hand, p: Pattern, stores = CARRIED): boolean {
  return needs(p).every(([w, n]) => haveFor(h, w, stores) >= n);
}

/** Makes one straight into the pack (a right press on a cell); false when the pack cannot afford it. */
export function makeOne(h: Hand, p: Pattern): boolean {
  if (!canMake(h, p)) return false;
  for (const [w, n] of needs(p)) h.spend((k) => fits(w, k), n, CARRIED);
  const left = h.into({ key: p.out, n: p.n }, CARRIED);
  if (left) h.dropped.push({ key: p.out, n: left });
  return true;
}

export interface Grid {
  /** The store of the grid's slots, `w` by `w`. */
  store: string;
  w: number;
  /** Kinds laid out that the pack could not fill, drawn as silhouettes. */
  ghost: (string | null)[];
  among: Pattern[];
}

export function gridMatch(h: Hand, g: Grid): Pattern | null {
  return matchGrid(h.stores[g.store].map((s) => s?.key ?? null), g.w, g.among);
}

/** Lays a pattern on the grid: what is there goes back to the pack, then each cell takes one of its kind from the pack. */
export function layOut(h: Hand, g: Grid, p: Pattern): void {
  const st = h.stores[g.store];
  st.forEach((s, i) => { if (s) { const left = h.into(s, CARRIED); if (left) h.dropped.push({ ...s, n: left }); st[i] = null; } });
  const want = layout(p, g.w);
  g.ghost = want.map(() => null);
  want.forEach((w, i) => {
    if (!w) return;
    let got: string | null = null;
    h.spend((k) => { if (!got && fits(w, k)) { got = k; return true; } return false; }, 1, CARRIED);
    if (got) st[i] = { key: got, n: 1 }; else g.ghost[i] = concrete(w);
  });
}

/** Takes what the grid makes: into the hand, or with shift as many as it can make into the pack. */
export function takeResult(h: Hand, g: Grid, shift: boolean): boolean {
  let made = false;
  for (let guard = 0; guard < 99; guard++) {
    const p = gridMatch(h, g);
    if (!p) break;
    const out: Stack = { key: p.out, n: p.n };
    if (shift) {
      if (h.into({ ...out }, CARRIED, undefined) !== 0) break;
      h.into(out, CARRIED);
    } else {
      if (h.held && (h.held.key !== out.key || h.held.n + out.n > thing(out.key).stack)) break;
      if (h.held) h.held.n += out.n; else h.held = out;
    }
    const st = h.stores[g.store];
    st.forEach((s, i) => { if (s) { s.n -= 1; if (!s.n) st[i] = null; } });
    made = true;
    if (!shift) break;
  }
  return made;
}

/** The result slot: shows what the grid makes; a press takes it. */
export function resultSlot(b: Bench, g: Grid, x: number, y: number, ramp: Ramp, large: boolean): Node {
  const h = b.hand as Hand;
  const p = gridMatch(h, g);
  const out: Stack | null = p ? { key: p.out, n: p.n } : null;
  return stackSlot(b, { store: `${g.store}.out`, i: 0 }, {
    x, y, ramp, large, show: out,
    tip: () => (out ? stackTip(out, '{lmb} take   Shift {lmb} take all') : null),
    press: (e: PointerEv) => { if (e.button === 0 && !takeResult(h, g, e.shift)) b.refuse(`${g.store}.out.0`); return true; },
  });
}

function patternTip(h: Hand, p: Pattern, here: boolean, station: Station): ReturnType<typeof stackTip> {
  const extra: TipLine[] = needs(p).map(([w, n]) => ({
    text: `${n} ${thing(concrete(w)).name}`,
    c: haveFor(h, w) >= n ? 'growth.lt' : 'blood.lt',
  }));
  if (!here) extra.push({ text: MADE_AT[station], c: 'blood.lt' });
  return stackTip({ key: p.out, n: p.n }, here ? '{lmb} lay out   {rmb} make' : 'none', extra);
}

export interface PanelOpts extends Omit<Opts, 'src'> {
  /** The stations whose patterns may be read here; the first is the one in use. */
  stations: Station[];
  /** The grid patterns are laid on; a pattern that does not fit it cannot be laid. */
  grid: Grid | null;
}

/** The sample's patterns as a recipe panel's source. */
export function mockSource(b: Bench, stations: Station[], grid: Grid | null): MakingSource {
  const h = b.hand as Hand;
  const station = (st: PanelState): Station => stations[Math.min(st.tab, stations.length - 1)];
  return {
    words: { search: 'Search', canMake: 'Can make', layOut: 'lay out', make: 'make', noneMatch: 'Nothing here matches', of: (n, all) => `${n} of ${all}` },
    tabs: stations.length === 1 ? [] : ORDER.map((s) => ({ id: `tab.${s}`, icon: STATION_ICON[s], name: STATION_NAME[s], off: !stations.includes(s), why: 'Its patterns are not read here' })),
    chosen: (st) => ORDER.indexOf(station(st)),
    choose: (st, i) => { const j = stations.indexOf(ORDER[i]); if (j < 0) return false; st.tab = j; return true; },
    // The main slab already names the station, so the panel says what it lists: this station's patterns, or, through
    // another tab, whose patterns they are.
    title: (st) => { const tab = Math.min(st.tab, stations.length - 1), s = stations[tab]; return tab === 0 ? (stations[0] === 'hand' ? 'By hand' : 'Patterns') : s === 'hand' ? 'Patterns by hand' : `${STATION_NAME[s]} patterns`; },
    cells: (st) => {
      const s = station(st), here = st.tab === 0, q = st.search.trim().toLowerCase();
      const laid = here && grid ? gridMatch(h, grid) : null;
      return PATTERNS.filter((p) => p.station === s && (!q || thing(p.out).name.toLowerCase().includes(q)) && (!st.canMake || canMake(h, p) || p === laid)).map((p) => {
        const fitsGrid = !grid || layout(p, grid.w).filter((x) => x).length === needs(p).reduce((a, [, n]) => a + n, 0);
        return {
          id: `cell.${p.out}`, icon: thing(p.out).icon, n: p.n,
          // The pattern the grid holds can be made by taking the result, whatever the pack holds besides: it never wears
          // the lock while the chain beside it stands ready.
          makeable: canMake(h, p) || p === laid, laid: p === laid,
          tip: () => patternTip(h, p, here && fitsGrid, s),
          press: (e) => {
            if (!here || !fitsGrid) return false;
            if (e.button === 2 || (e.button === 0 && e.shift)) {
              let k = 0;
              do { if (!makeOne(h, p)) break; k++; } while (e.shift && k < 64);
              return k > 0;
            }
            if (e.button === 0 && grid) layOut(h, grid, p);
            return true;
          },
        };
      });
    },
  };
}

export function recipeControls(o: PanelOpts): Node[] { return controls({ ...o, src: mockSource(o.b, o.stations, o.grid) }); }
export function recipePanel(o: PanelOpts): Node { return panel({ ...o, src: mockSource(o.b, o.stations, o.grid) }); }
