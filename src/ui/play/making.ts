// The recipe panel and the grid's state for any station, from the game's recipes (docs/ui/WIRING.md 2.1): the pack's
// two by two and the stations' three by three. A press on a pattern sends `lay` or `book`, the result slot `out`, as the
// web window did; lane A's stations compose the same view.
import { tx } from '../../core/text';
import { BLOCKS } from '../../data/blocks';
import { RARITY, item } from '../../data/items';
import { RECIPES, type Recipe, STATION_NAMES } from '../../data/recipes';
import { type Slot, matchRecipe, recipesFor } from '../../sim/inventory';
import type { Tip } from '../kit/node';
import type { CraftFilterChip, MakingSource, PanelState, PatternCell } from '../kit/screens/play/making';
import type { Stack } from '../kit/screens/play/port';
import { CRAFT_FILTER_KEYS, type CraftFilterKey, craftFilterModel } from '../models/craftFilter';
import type { PlayGame } from './game';
import type { GameHand } from './hand';
import { itemTip, recipeTip } from './stack';
import { TONE } from './tones';

/** The one order of the stations' tabs on every making screen, and the item each tab shows. */
const ORDER = ['hand', 'workbench', 'anvil', 'runeloom', 'tinker'];
const TAB_ICON: Record<string, string> = { hand: 'mark:hand', workbench: 'workbench', anvil: 'anvil', runeloom: 'runeloom', tinker: 'tinker_bench' };

/** Stations whose patterns can be read here: the one in use, then any the player has built, in the one order. */
export function readable(g: PlayGame, station: string): string[] {
  const out = [station];
  for (const st of ORDER) if (st !== 'hand' && st !== station && g.flags.has('craft:' + (BLOCKS.find((b) => b.use === st)?.key ?? st))) out.push(st);
  return out;
}

const EMPTY: Slot[] = [];

export interface GridView { store: string; ghost: (string | null)[]; result: Stack | null; matched: boolean; resultTip(): Tip | null; take(shift: boolean): boolean }

/** What a making screen remembers: the panel's state and the pattern last laid out, whose places still empty are drawn
 *  as the kinds they want. */
export interface MakingState { panel: PanelState; laid: Recipe | null }

export function makingState(): MakingState { return { panel: { search: '', canMake: false, tab: 0, ['filter']: 'all' }, laid: null }; }

/** Where each kind of a pattern lies on a grid `w` wide, as `lay` puts it: a shape from the top left, loose things in order. */
function layoutOf(r: Recipe, w: number): (string | null)[] {
  const out: (string | null)[] = new Array(w * w).fill(null);
  if (r.shape) r.shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ' ' && r.key?.[ch]) out[y * w + x] = r.key[ch]; }));
  else { let i = 0; for (const [k, n] of r.in ?? []) for (let j = 0; j < n && i < out.length; j++) out[i++] = k; }
  return out;
}

/** The kind a wanted tag stands for when a thing of it must be drawn: any planks are oak planks. */
const concrete = (want: string): string => (want === '#planks' ? 'oak_planks' : want === '#log' ? 'oak_log' : want.startsWith('#') ? 'oak_planks' : want);

export function gridView(g: PlayGame, hand: GameHand, station: string, w: number, ms: MakingState): GridView {
  const cells = g.inv.craft.slice(0, w * w);
  const r = matchRecipe(cells, w, station);
  let ghost: (string | null)[] = new Array(w * w).fill(null);
  if (ms.laid && !r) {
    const want = layoutOf(ms.laid, w);
    ghost = want.map((k, i) => (k && !cells[i] ? concrete(k) : null));
    if (ghost.every((k) => !k)) ms.laid = null;
  }
  const out: Stack | null = r ? { key: r.out, n: r.n } : null;
  return {
    store: 'grid', ghost, result: out, matched: !!r,
    resultTip: () => (out ? { ...itemTip({ k: out.key, n: out.n }, { inv: g.inv, stats: g.stats, flags: g.flags, kind: 'out', i: 0 }) } : null),
    take: (shift) => hand.takeResult(shift),
  };
}

export function makingSource(g: PlayGame, station: string, w: number, ms: MakingState): MakingSource {
  const stations = readable(g, station);
  const at = (st: PanelState): string => stations[Math.min(st.tab, stations.length - 1)];
  const recipesForTab = (st: PanelState): { list: Recipe[]; here: boolean; grid: Slot[]; laid: Recipe | null } => {
    const s = at(st), here = st.tab === 0, inv = g.inv;
    const grid = inv.craft.slice(0, w * w), laid = here ? matchRecipe(grid, w, station) : null;
    // the station's own patterns first, then those made by hand, as the web book listed them
    const list = here ? recipesFor(station, w) : RECIPES.filter((r) => r.station === s);
    if (here && station !== 'hand') list.sort((a, b) => (a.station === 'hand' ? 1 : 0) - (b.station === 'hand' ? 1 : 0));
    return { list, here, grid, laid };
  };
  return {
    words: { search: tx('win:search'), canMake: tx('win:can_make'), layOut: tx('ui.core:lay_out'), make: tx('ui.core:make'), noneMatch: tx('win:none_match'), of: (n, of) => tx('ui.core:of', { n, of }) },
    // A station's screen always draws the five tabs, those not read here flat with the lock (T1 to T5), so that a tab
    // never moves and a new arrival sees where other patterns will be read; the pack's panel has none until another
    // station's patterns may be read from it (R0).
    tabs: station === 'hand' && stations.length === 1 ? [] : ORDER.map((s) => ({ id: `tab:${s}`, icon: TAB_ICON[s], name: STATION_NAMES[s], off: !stations.includes(s), why: tx('ui.core:not_read_here') })),
    chosen: (st) => ORDER.indexOf(at(st)),
    choose: (st, i) => { const j = stations.indexOf(ORDER[i]); if (j < 0) return false; st.tab = j; return true; },
    // R1: the pack's panel lists what two hands make; a station's slab already names it, so its own list is "Patterns",
    // and another station's tab names whose patterns they are
    title: (st) => {
      const tab = Math.min(st.tab, stations.length - 1), s = stations[tab];
      if (tab === 0) return station === 'hand' ? tx('ui.core:by_hand') : tx('ui.core:patterns');
      return s === 'hand' ? tx('ui.core:patterns_by_hand') : tx('ui.core:patterns_of', { station: STATION_NAMES[s] });
    },
    filters: (st): readonly CraftFilterChip[] => {
      const { list, here, grid, laid } = recipesForTab(st);
      const countsModel = craftFilterModel({
        recipes: list,
        inv: g.inv,
        grid: here ? grid : EMPTY,
        laidRecipe: laid,
        search: st.search,
        ['filter']: 'all',
        canMakeOnly: false,
      });
      const activeKey: CraftFilterKey = st.filter ?? 'all';
      return CRAFT_FILTER_KEYS.map((key) => {
        const count = countsModel.counts[key];
        const name = tx('ui.core:cf_n.' + key);
        return {
          key,
          label: tx('ui.core:cf_s.' + key),
          count,
          active: activeKey === key,
          tip: `${name} (${count})`,
        };
      });
    },
    onFilter: (st, key) => { st.filter = key; },
    cells: (st) => {
      const { list, here, grid, laid } = recipesForTab(st);
      const inv = g.inv;
      const filtered = craftFilterModel({
        recipes: list,
        inv,
        grid: here ? grid : EMPTY,
        laidRecipe: laid,
        search: st.search,
        ['filter']: st.filter ?? 'all',
        canMakeOnly: st.canMake,
      });
      return filtered.entries.map((entry): PatternCell => {
        const r = entry.recipe;
        const ri = entry.recipeIndex;
        return {
          id: `pattern:${ri}`,
          icon: r.out,
          n: r.n,
          makeable: entry.makeable,
          laid: r === laid,
          pinned: entry.isPinned || undefined,
          tip: () => recipeTip(r, inv, g.stats, g.flags, here),
          press: (e) => {
            if (!here) { g.toast(tx('toast:made_at', { station: STATION_NAMES[r.station] }), TONE.refused); g.audio.play('error', 0.5); return false; }
            if (e.button === 2 || (e.button === 0 && e.shift)) {
              // made straight into the pack: once, or as often as the pack allows
              const max = e.shift ? 64 : 1, res = g.invc.send({ o: 'book', r: ri, max });
              if (res.msg) g.toast(res.msg, TONE.refused);
              if (res.ok && res.n) { g.audio.play('craft'); if (max > 1) g.toast(tx('toast:made_n', { n: res.n, item: item(r.out).name }), RARITY[item(r.out).rarity].color); return true; }
              g.audio.play('error', 0.5);
              return false;
            }
            if (e.button !== 0) return true;
            const res = g.invc.send({ o: 'lay', r: ri });
            if (res.ok) ms.laid = r;
            if (res.ok && res.snd === 'click') g.audio.play('click'); else g.audio.play('error', res.ok ? 0.6 : 0.5);
            return res.ok;
          },
        };
      });
    },
  };
}
