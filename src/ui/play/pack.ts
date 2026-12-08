// The pack: Body, States and Making on the kit's pack, and the Skills tab that opens the tree (docs/ui/WIRING.md 2.1).
// Everything it shows is read from the client's stores when they change; everything it does is an op the web window
// sent before it.
import { tx } from '../../core/text';
import { CODEX_NAMES } from '../../data/codex';
import { STYLE_INFO, item, setBonus } from '../../data/items';
import { ATTR_DESC, type Attr, BUFFS, PlayerStats, STAT_NAMES } from '../../sim/stats';
import type { Node, Ui } from '../kit/node';
import { heldStack } from '../kit/root';
import { Bench } from '../kit/screens/play/common';
import type { Part, Tones } from '../kit/screens/play/figure';
import { BARE } from '../kit/screens/play/figure';
import { type PackView, packScreen } from '../kit/screens/play/packview';
import { statesModel } from '../models/states';
import type { PlayGame } from './game';
import { GameHand } from './hand';
import type { PlayWindow } from './host';
import { gridView, makingSource, makingState } from './making';

export type PackTab = 'body' | 'states' | 'making' | null;

const ATTRS = Object.keys(STAT_NAMES) as Attr[];
const PARTS: Part[] = ['head', 'body', 'legs'];

/** What a worn piece's tones are on the figure, by the style its set serves: metal, leather, cloth, harness. */
export function tonesOf(k: string | undefined): Tones {
  if (!k) return BARE;
  const a = item(k).armor;
  if (!a) return BARE;
  const style = Object.entries(STYLE_INFO).find(([, v]) => v.set === a.set)?.[0] ?? (a.set in STYLE_INFO ? a.set : 'melee');
  return style === 'ranged' ? ['timber.lt', 'timber.face', 'timber.sh'] : style === 'magic' ? ['arm.lt', 'arm', 'arm.dk'] : style === 'summon' ? ['growth.lt', 'growth', 'growth.dk'] : ['stone.lt', 'stone.face', 'stone.sh'];
}

/** The picture each state is drawn with in its frame: the thing that gives it where there is one, else a mark of the
 *  interface's own. */
const STATE_ICON: Record<string, string> = {
  spore: 'spore_sac', ironbark: 'ironbark', swift: 'swiftroot', fed: 'cooked_meat', burn: 'mark:burn',
  draw: 'mark:draw', loose: 'mark:loose', overdrive: 'mark:overdrive', dawn: 'mark:rested', carry: 'mark:remains',
};
export const stateIcon = (key: string, icon: string): string => STATE_ICON[key] ?? icon;

/** The order the HUD's frames and the States tab share (DIRECTION, pack, States chosen): what harms first, then what
 *  helps, each soonest gone first; a state with no end of time after those that have one. */
export function soonestFirst<T extends { bad: boolean; seconds: number | null }>(rows: T[]): T[] {
  const at = (r: T): number => (r.seconds === null ? Infinity : r.seconds);
  return rows.map((r, i) => ({ r, i })).sort((a, b) => Number(b.r.bad) - Number(a.r.bad) || at(a.r) - at(b.r) || a.i - b.i).map((x) => x.r);
}

/** What a helping state does, from what it adds to the body ("+6 defense", "+50% healing, +5% speed"); a harming one
 *  says it in its own line of the step 5 text. */
export function buffDoes(key: string): string {
  const st = BUFFS[key]?.stats;
  if (!st) return '';
  const out: string[] = [];
  if (st.def) out.push(tx('ui.core:buff_def', { n: st.def }));
  if (st.regen) out.push(tx('ui.core:buff_heal', { n: Math.round(st.regen * 100) }));
  if (st.speed) out.push(tx('ui.core:buff_speed', { n: Math.round(st.speed * 100) }));
  return out.join(', ');
}

/** "0:38": minutes and seconds left. */
export const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const pct = (v: number): string => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';

/** The seven totals of the body panel, from a player's derived stats. */
function totals(st: PlayerStats): [string, string][] {
  const d = st.d;
  return [
    [tx('win:stats.defense'), String(Math.round(d.def * 10) / 10)],
    ...(['melee', 'ranged', 'magic', 'summon'] as const).map((s): [string, string] => [STYLE_INFO[s].label, pct(d[s] + d.dmg)]),
    [tx('win:stats.critical'), `${Math.round(d.crit * 100)}%`],
    [tx('win:stats.speed'), pct(d.speed)],
  ];
}

/** What a point in `a` would make of the totals: the same stats with the point spent, worked out on a copy. */
function after(g: PlayGame, a: Attr): PlayerStats {
  const s = g.stats, t = new PlayerStats();
  Object.assign(t.attr, s.attr); t.attr[a]++;
  t.level = s.level; t.buffs = new Map(s.buffs); t.sk = s.sk; t.sl = s.sl; t.sb = s.sb;
  t.spore = s.spore; t.od = s.od; t.burnT = s.burnT; t.looseT = s.looseT; t.draw = s.draw; t.carry = s.carry;
  t.recompute(g.inv);
  return t;
}

export interface PackOpens { skills(): void; guide(): void; known(): void }

export function packWindow(g: PlayGame, tab: PackTab, opens: PackOpens): PlayWindow {
  const hand = new GameHand(g);
  const ms = makingState();
  let bench: Bench | null = null;
  let tabI = tab === 'states' ? 1 : tab === 'making' ? 2 : 0, narrowTab = tab === 'making' ? 3 : tab === 'states' ? 2 : tab === 'body' ? 1 : 0;
  let preview: number | null = null, local = 0;
  const bump = (ui: Ui): void => { local++; ui.invalidate(); };

  const view = (ui: Ui): PackView => {
    const st = g.stats, inv = g.inv;
    st.sync(inv);
    const b = bench!;
    const name = g.social.member(g.social.slot)?.name ?? '';
    const level = tx('ui.core:level', { n: st.level }), need = st.xpNeeded();
    const prev = preview !== null && st.points > 0 ? after(g, ATTRS[preview]) : null;
    const rows = totals(st), next = prev ? totals(prev) : rows;
    const states = soonestFirst(statesModel({ buffs: st.buffs, rpg: g.rpg }));
    const sets = st.sets.map((k) => setBonus(k)?.text ?? '').filter(Boolean);
    return {
      b,
      words: { pack: tx('ui.core:pack'), sort: tx('win:sort'), body: tx('ui.core:body'), states: tx('ui.core:states'), making: tx('ui.core:making'), skills: tx('ui.core:skills'), lees: tx('ui.core:lees'), guide: tx('win:guide'), known: CODEX_NAMES.codex },
      name, nameTip: { lines: [{ text: name, c: 'salt' }, { text: level, c: 'root.4' }], delay: 0.2 },
      level,
      practice: { f: need ? st.xp / need : 0, figures: `${st.xp}/${need}`, tip: { lines: [{ text: tx('ui.core:practice'), c: 'growth.lt' }, { text: tx('ui.core:practice_to', { xp: st.xp, need, n: st.level + 1 }), c: 'root.4' }], delay: 0.2 } },
      attrs: ATTRS.map((a, i) => ({
        name: STAT_NAMES[a], value: String(st.attr[a]), next: st.points > 0 ? String(st.attr[a] + 1) : null,
        tip: { lines: [{ text: STAT_NAMES[a], c: 'salt' }, { text: ATTR_DESC[a], c: 'root.4' }], delay: 0.2 },
        plus: st.points > 0 ? () => { if (g.invc.send({ o: 'spend', a }).ok) g.audio.play('click'); if (g.stats.points <= 0) preview = null; bump(ui); } : null,
      })),
      toSpend: st.points > 0 ? tx('win:stats.to_spend', { n: st.points }) : null,
      preview, setPreview: (i) => { preview = i; bump(ui); },
      totals: rows.map(([k, v], i) => [k, v, next[i][1]]),
      // the old body panel's eighth row, how many small feeders, goes with the Totem figure as its tooltip
      totalTips: rows.map(([k], i) => (i === 4 ? { lines: [{ text: k, c: 'salt' }, { text: tx('ui.core:feeders', { n: st.d.minions }), c: 'root.4' }], delay: 0.2 } : null)),
      setBonus: sets.length ? sets.join('; ') : null,
      setTip: sets.length ? { lines: [{ text: tx('ui.core:whole_set'), c: 'arm.lt' }, ...sets.map((t) => ({ text: t, c: 'root.4' as const }))], delay: 0.2 } : null,
      openGuide: () => opens.guide(), openKnown: () => opens.known(),
      worn: Object.fromEntries(PARTS.map((p, i) => [p, tonesOf(inv.armor[i]?.k)])) as Record<Part, Tones>,
      seat: Math.max(1, Math.min(8, g.social.slot + 1)),
      lees: `{lees} ${inv.coins}`,
      tab: tabI,
      onTab: (i) => { if (i === 3) { opens.skills(); return; } tabI = i; ui.cue('tab'); bump(ui); },
      narrowTab, onNarrowTab: (i) => { narrowTab = i; ui.cue('tab'); bump(ui); },
      statesTitle: tx('ui.core:states'), noStates: tx('ui.core:no_states'), moreStates: (n: number) => tx('ui.core:states_more', { n }),
      states: states.map((s) => ({
        id: `state:${s.key}`, icon: stateIcon(s.key, s.icon), name: s.name, does: s.does || (s.bad ? '' : buffDoes(s.key)) || (s.stacks !== null ? String(s.stacks) : ''),
        time: s.seconds !== null ? clockText(s.seconds) : '', good: !s.bad, low: s.seconds !== null && s.seconds <= 10,
        tip: { lines: [
          { text: s.name, c: s.bad ? 'blood.lt' : 'growth.lt' },
          // what it does whole, since the row cuts it where the panel has no room
          ...(s.bad ? (s.does ? [{ text: s.does, c: 'root.4' as const }] : []) : buffDoes(s.key) ? [{ text: buffDoes(s.key), c: 'root.4' as const }] : []),
          { text: s.ends || tx('ui.core:buff_ends'), c: 'root.4' as const },
        ], delay: 0 },
      })),
      grid: gridView(g, hand, 'hand', 2, ms),
      making: { src: makingSource(g, 'hand', 2, ms), st: ms.panel },
      outside: () => { hand.dropHeld(); b.after(); },
      sort: () => hand.sort(0),
    };
  };

  return {
    name: 'pack',
    build: (ui: Ui): Node => {
      if (!bench || bench.ui !== ui) bench = new Bench(hand, ui);
      const c = g.inv.cursor;
      ui.held = c ? heldStack(c.k, c.n) : null;
      return packScreen(view(ui), ui);
    },
    // a state's time is shown in whole seconds, so the pack is built again once a second while one runs
    rev: () => `${g.inv.rev}|${g.stats.points}|${g.stats.level}|${g.stats.xp}|${g.rpg.rev.ps}|${g.stats.buffs.size ? Math.floor(performance.now() / 1000) : 0}|${local}|${g.flags.size}`,
    closed: (why, next) => { if (why === 'esc' || why === 'key') g.invc.send({ o: 'close' }); else if (why === 'cover') g.invc.send({ o: 'tidy', cover: !!next?.page }); },
    outside: () => hand.dropHeld(),
  };
}
