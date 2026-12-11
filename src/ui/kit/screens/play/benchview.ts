// The reworking benches (section 6, "Reworking bench", corrected in docs/ui/WIRING.md 3.11) as a pure screen of a view:
// the piece, the remains built in and the bars on one row joined by cut lines, the fire under the piece, the quench
// beside the arrow, the piece as it comes out and "Work it", with what a working costs written under the remains. When
// `temper` is supplied, a top mode toggle switches cleanly between Rework and Weapon Tempering (+1..+5 Mastery). The
// mock (screens/rework.ts) fills the view from sample stores, the game from its open bench (src/ui/play/containers.ts).
import { SLOT } from '../../art/slot';
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { Live, Node, Tip, Ui } from '../../node';
import { type Colour, tone } from '../../palette';
import { button } from '../../parts/button';
import { outline } from '../../parts/common';
import { burnGauge, progressArrow } from '../../parts/gauges';
import { plate, slab } from '../../parts/slab';
import { paintSlot } from '../../parts/slot';
import { type Bench, type PackWords, STILL, cutLine, ink, overWorld, packRows, place, stackSlot } from './common';
import type { Stack } from './port';

export interface BenchWords extends PackWords { work: string }

export interface BenchTemperWords {
  tabRework: string;
  tabTemper: string;
  temper: string;
  empty: string;
  hint: string;
  max: string;
  dmg: string;
  crit: string;
  res: string;
  capUnlocked(name: string): string;
  capNext(name: string): string;
  need(have: number, need: number): string;
  short(n: number): string;
  ready: string;
}

export interface BenchTemperCost {
  itemKey: string;
  icon: string;
  itemName: string;
  need: number;
  have: number;
  ok: boolean;
}

export interface BenchTemperWeapon {
  slot: number;
  key: string;
  icon: string;
  name: string;
  level: number;
  tierLabel: string;
  nextLevel: number | null;
  nextTierLabel: string;
  isMax: boolean;
  canTemper: boolean;
  curDamagePct: number;
  nextDamagePct: number;
  curCritPct: number;
  nextCritPct: number;
  curResPct: number;
  nextResPct: number;
  costs: readonly BenchTemperCost[];
  capstoneName: string;
  capstoneSummary: string;
  capstoneUnlocked: boolean;
  compareVerdict?: string;
  compareTone?: Colour;
  deltaChips?: readonly { readonly label: string; readonly formatted: string; readonly sign: 'up' | 'down' | 'same' }[];
  tip?(): Tip | null;
}

export interface BenchTemperView {
  words: BenchTemperWords;
  weapons: readonly BenchTemperWeapon[];
  selectedSlot: number | null;
  onSelect(slot: number): void;
  onTemper(slot: number): void;
}

export interface BenchView {
  b: Bench;
  /** The bench's name, and "11 left" right-aligned on the title row with "11 workings left" its tooltip. */
  title: string;
  left: { short: string; whole: string } | null;
  words: BenchWords;
  /** The remains built into the bench, and the tooltip of its locked slot. */
  remains: string;
  remainsTip(): Tip | null;
  /** Fuel laid in, for the flame, and the flame's tooltip. */
  fuel: number;
  fuelTip(): Tip | null;
  /** The quench slot's tooltip while it is empty. */
  quenchTip(): Tip | null;
  /** A `work` sent and not yet answered, and since when (the view's own clock, seconds). */
  working: boolean;
  since: number;
  /** "Work it" can be pressed. */
  can: boolean;
  /** The piece as it would come out, drawn as a silhouette in the large slot while a working can be pressed. */
  preview: Stack | null;
  /** The piece as the last working left it, drawn whole in the large slot until it is taken off the bench. */
  came?: Stack | null;
  previewTip(): Tip | null;
  /** What a working costs, and what the quench does; or the refusal in their place. */
  costs: string | null;
  quench: string | null;
  why: string | null;
  work(): void;
  outside(): void;
  /** Optional interactive Weapon Tempering (+1..+5 Mastery) tab view. */
  temper?: BenchTemperView;
  /** Active bench mode; defaults to `'rework'`. */
  mode?: 'rework' | 'temper';
  /** Called when switching between Rework and Temper modes. */
  onMode?(m: 'rework' | 'temper'): void;
}

/** Pack heading and slab height: plain bench vs bench with Tempering mode. */
const PACK_Y_BASE = 106;
const SLAB_H_BASE = 199;
const PACK_Y_TEMPER = 115;
const SLAB_H_TEMPER = 208;

/** How long the arrow runs while a working waits for the host. */
const WORK_S = 0.6;

/** Kit palette tier tones (0..5) for light stone faces and dark plates/badges. */
const TIER_LIGHT: readonly Colour[] = ['ink.faded', 'stone.dk', 'ember.dk', 'cyan.dk', 'violet.dk', 'gilt.dk'];
const TIER_DARK: readonly Colour[] = ['root.4', 'salt', 'ember.lt', 'cyan.lt', 'violet.lt', 'ember.hi'];

const clampTier = (lv: number): number => Math.max(0, Math.min(5, Math.trunc(lv)));
const tierLight = (lv: number): Colour => TIER_LIGHT[clampTier(lv)];
const tierDark = (lv: number): Colour => TIER_DARK[clampTier(lv)];

/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  const clean = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/=/g, '-').replace(/[^A-Za-z0-9 :.,\-+/%'()]/g, ' ').replace(/ {2,}/g, ' ').trim();
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  if (dotsW > maxW) return '';
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd() + dots;
}

// The bench on the slab's margin of 8, as the Joining Bench is: the chain of piece, remains and bars on the margin's
// row with the fire and fuel under its first slot, the arrow and the quench under it in the middle, and the result with
// "Work it" under it in one column ending 8 in from the right edge. Set 13 in, the chain left the margin under the
// title empty and the result's button stood 3 from the slab's edge.
const ROW = 28, PIECE = 8, REMAINS = 34, BARS = 60, ARROW = 99, OUT = 142, TEXT = REMAINS, TEXT_Y = 72;

/** Compact mode toggle pill on the slab title row: dark recessed ember tab when active, raised stone button when inactive. */
function modeToggle(id: string, x: number, y: number, w: number, label: string, active: boolean, onPress: () => void): Node {
  const h = 14;
  return {
    id, x, y, w, h,
    focus: true,
    takes: true,
    read: { label, on: active },
    paint: (s, live) => {
      const pressed = !active && live.down && live.hover;
      outline(s, 0, 0, w, h, live.focus && !live.hover ? 'salt' : 'root.0');
      if (active) {
        s.fill(1, 1, w - 2, h - 2, 'root.1');
        s.fill(1, 1, w - 2, 1, 'ember');
        s.fill(1, h - 2, w - 2, 1, 'root.2');
        const t = cut(label, w - 4);
        s.text(t, centreX(t, 0, w), Math.floor((h - 9) / 2), 'ember.hi', true);
        return;
      }
      if (pressed) {
        s.fill(1, 1, w - 2, h - 2, tone('stone', 'sh'));
        s.fill(1, 1, w - 3, 1, tone('stone', 'dk'));
        s.fill(1, 2, 1, h - 4, tone('stone', 'dk'));
      } else {
        s.fill(1, 1, w - 2, h - 2, tone('stone', live.hover ? 'lt' : 'face'));
        s.fill(2, h - 2, w - 3, 1, tone('stone', 'dk'));
        s.fill(w - 2, 2, 1, h - 4, tone('stone', 'dk'));
        s.fill(1, 1, w - 3, 1, tone('stone', 'hi'));
        s.fill(1, 2, 1, h - 4, tone('stone', 'hi'));
      }
      const d = pressed ? 1 : 0;
      const t = cut(label, w - 4);
      s.text(t, centreX(t, 0, w) + d, Math.floor((h - 9) / 2) + d, 'ink');
    },
    on: { click: () => onPress() },
  };
}

/** Paint a two-tone stat upgrade line (`Dmg +16% {right} +25%`), or a single max-tier stat line (`Dmg +48%`). */
function statNode(x: number, y: number, label: string, cur: number, next: number, isMax: boolean, alignRight?: number): Node {
  if (isMax) {
    const full = `${label} +${cur}%`;
    const w = Math.max(1, measure(full));
    const nx = alignRight !== undefined ? alignRight - w : x;
    return {
      x: nx, y, w, h: 10,
      read: { text: full },
      paint: (s) => { s.text(full, 0, 0, 'growth.dk'); },
    };
  }
  const head = `${label} +${cur}%`;
  const tail = `{right}+${next}%`;
  const hw = measure(head);
  const tw = measure(tail);
  const w = Math.max(1, hw + 2 + tw);
  const nx = alignRight !== undefined ? alignRight - w : x;
  return {
    x: nx, y, w, h: 10,
    read: { text: `${head} ${tail}` },
    paint: (s) => {
      s.text(head, 0, 0, 'ink');
      s.text(tail, hw + 2, 0, 'growth.dk');
    },
  };
}

/** Interactive Weapon Tempering (+1..+5 Mastery) body painted in the upper half of the bench slab. */
function temperBody(b: Bench, t: BenchTemperView, ui: Ui): Node[] {
  const tw = t.words;
  const out: Node[] = [];
  const weapons = t.weapons;
  const sel = weapons.find((q) => q.slot === t.selectedSlot) ?? weapons[0] ?? null;

  // 1. Weapon selector strip (up to 6 clickable slots + < / > paging arrows when > 6 weapons).
  const perPage = 6;
  const paged = weapons.length > perPage;
  const maxOff = Math.max(0, weapons.length - perPage);
  const off = Math.min(maxOff, Math.max(0, ui.scroll('temper.strip')));
  const visible = paged ? weapons.slice(off, off + perPage) : weapons;

  if (paged) {
    out.push(button({
      id: 'btn:temper-prev', x: 8, y: 21, w: 12, h: 16, ramp: 'stone', label: '<', disabled: off <= 0,
      onPress: () => { ui.setScroll('temper.strip', Math.max(0, off - 1)); ui.cue('page'); b.after(); },
    }));
  }

  const slotX0 = paged ? 29 : 8;
  visible.forEach((wpn, idx) => {
    const chosen = !!sel && sel.slot === wpn.slot;
    const badge = `+${wpn.level}`;
    const bw = measure(badge, SMALL) + 4;
    const bx = 17 - bw;
    out.push({
      id: `temper.wpn.${idx}`,
      x: slotX0 + idx * 20, y: 20, w: 18, h: 18,
      focus: true, takes: true,
      read: { label: `${wpn.name} ${wpn.tierLabel}`, on: chosen },
      paint: (s, live: Live) => {
        paintSlot(s, {
          ramp: 'stone',
          mark: chosen ? 'chosen' : undefined,
          stack: { icon: wpn.icon, n: 1 },
        }, live);
        s.fill(bx + 1, 10, bw - 2, 1, 'root.0');
        s.fill(bx, 11, bw, 5, 'root.0');
        s.fill(bx + 1, 16, bw - 2, 1, 'root.0');
        s.fill(bx + 1, 11, bw - 2, 5, 'root.1');
        s.text(badge, bx + 2, 11, tierDark(wpn.level), false, SMALL);
      },
      tip: () => (wpn.tip ? wpn.tip() : {
        lines: [
          { text: wpn.name, c: tierDark(wpn.level) },
          { text: wpn.tierLabel, c: 'root.4' },
        ],
        delay: 0.2,
      }),
      on: {
        click: () => { t.onSelect(wpn.slot); ui.cue('tab'); b.after(); },
        key: (k) => {
          if (k.key === 'Enter' || k.key === ' ') { t.onSelect(wpn.slot); ui.cue('tab'); b.after(); return true; }
          return false;
        },
      },
    });
  });

  if (paged) {
    out.push(button({
      id: 'btn:temper-next', x: 156, y: 21, w: 12, h: 16, ramp: 'stone', label: '>', disabled: off >= maxOff,
      onPress: () => { ui.setScroll('temper.strip', Math.min(maxOff, off + 1)); ui.cue('page'); b.after(); },
    }));
  }

  out.push(cutLine(8, 40, 160, 'stone'));

  const btnW = Math.max(44, measure(tw.temper) + 12);

  // Empty state when no temperable weapons are carried.
  if (!sel) {
    out.push(ink(8, 52, tw.empty, 'ink', 160));
    out.push(ink(8, 66, tw.hint, 'ink.faded', 160));
    out.push(button({ id: 'btn:temper', x: 168 - btnW, y: 90, w: btnW, h: 16, ramp: 'stone', label: tw.temper, disabled: true }));
    return out;
  }

  // 2. Selected weapon header + tier badge pill.
  const badgeText = cut(sel.tierLabel, 72, SMALL);
  const badgeW = measure(badgeText, SMALL) + 6;
  const badgeX = 168 - badgeW;
  out.push(ink(8, 44, sel.name, 'ink', Math.max(16, badgeX - 12)));
  out.push({
    id: 'temper.tier',
    x: badgeX, y: 44, w: badgeW, h: 9,
    read: { text: badgeText },
    paint: (s) => {
      outline(s, 0, 0, badgeW, 9, 'root.0');
      s.fill(1, 1, badgeW - 2, 7, 'root.1');
      s.text(badgeText, 3, 2, tierDark(sel.level), false, SMALL);
    },
  });

  // 3. 5-pip tier progression bar + next tier label.
  out.push({
    id: 'temper.pips',
    x: 8, y: 55, w: 78, h: 7,
    paint: (s) => {
      for (let i = 0; i < 5; i++) {
        const pip = i + 1;
        const px = i * 16;
        s.fill(px, 0, 14, 7, 'root.0');
        if (pip <= sel.level) {
          s.fill(px + 1, 1, 12, 5, tierDark(pip));
          s.fill(px + 1, 5, 12, 1, tierLight(pip));
        } else if (!sel.isMax && pip === sel.nextLevel) {
          s.fill(px + 1, 1, 12, 5, 'root.2');
          outline(s, px + 1, 1, 12, 5, tierDark(pip));
        } else {
          s.fill(px + 1, 1, 12, 5, 'stone.pit');
        }
      }
    },
  });

  const nextTxt = cut(sel.isMax ? tw.max : sel.nextTierLabel, 78, SMALL);
  const nextCol: Colour = sel.isMax ? 'gilt.dk' : tierLight(sel.nextLevel ?? 1);
  const nextW = Math.max(1, measure(nextTxt, SMALL));
  out.push({
    id: 'temper.next',
    x: 168 - nextW, y: 56, w: nextW, h: SMALL.height,
    read: { text: nextTxt },
    paint: (s) => { s.text(nextTxt, 0, 0, nextCol, false, SMALL); },
  });

  // 3b. Optional compact stat-delta chip row strictly clear of pips/next above and stat rows below.
  const deltaChips = sel.deltaChips ?? [];
  const deltaDy = deltaChips.length > 0 ? 11 : 0;
  if (deltaChips.length > 0) {
    const verdictTxt = sel.compareVerdict ? cutSmall(sel.compareVerdict, 48) : '';
    const chipSpecs = deltaChips.map((c) => ({
      text: cutSmall(`${c.label} ${c.formatted}`, 56),
      col: (c.sign === 'up' ? 'growth.dk' : c.sign === 'down' ? 'blood.dk' : 'ink.faded') as Colour,
    }));
    const readText = [sel.compareVerdict ?? '', ...deltaChips.map((c) => `${c.label} ${c.formatted}`)].filter(Boolean).join(' ');
    out.push({
      id: 'temper.deltas',
      x: 8, y: 64, w: 160, h: 9,
      read: { text: readText },
      paint: (s) => {
        let cx = 0;
        if (verdictTxt) {
          const vw = measure(verdictTxt, SMALL) + 4;
          if (cx + vw <= 160) {
            s.fill(cx, 0, vw, 9, 'stone.dk');
            s.fill(cx + 1, 1, vw - 2, 7, 'stone.hi');
            s.text(verdictTxt, cx + 2, 2, sel.compareTone ?? 'growth.dk', false, SMALL);
            cx += vw + 2;
          }
        }
        for (const ch of chipSpecs) {
          if (!ch.text) continue;
          const cw = measure(ch.text, SMALL) + 4;
          if (cx + cw > 160) break;
          s.fill(cx, 0, cw, 9, 'stone.dk');
          s.fill(cx + 1, 1, cw - 2, 7, 'stone.lt');
          s.text(ch.text, cx + 2, 2, ch.col, false, SMALL);
          cx += cw + 2;
        }
      },
    });
  }

  // 4. Exact stat preview (Damage, Crit, Resonance) + +4/+5 Capstone badge.
  out.push(statNode(8, 64 + deltaDy, tw.dmg, sel.curDamagePct, sel.nextDamagePct, sel.isMax));
  out.push(statNode(8, 64 + deltaDy, tw.crit, sel.curCritPct, sel.nextCritPct, sel.isMax, 168));
  out.push(statNode(8, 75 + deltaDy, tw.res, sel.curResPct, sel.nextResPct, sel.isMax));

  if (sel.level >= 4 && sel.capstoneName) {
    const capLabel = cut(sel.capstoneUnlocked ? tw.capUnlocked(sel.capstoneName) : tw.capNext(sel.capstoneName), 86, SMALL);
    const capW = measure(capLabel, SMALL) + 6;
    const capX = 168 - capW;
    const capLines = box(sel.capstoneSummary, 160, 4).lines;
    out.push({
      id: 'temper.capstone',
      x: capX, y: 76 + deltaDy, w: capW, h: 9,
      takes: true,
      read: { text: capLabel },
      paint: (s) => {
        outline(s, 0, 0, capW, 9, sel.capstoneUnlocked ? 'ember' : 'root.0');
        s.fill(1, 1, capW - 2, 7, 'root.1');
        s.text(capLabel, 3, 2, 'ember.hi', false, SMALL);
      },
      tip: () => ({
        lines: [
          { text: sel.capstoneName, c: 'ember.hi' },
          ...capLines.map((l) => ({ text: l.text, c: 'salt' as Colour })),
        ],
        frame: 'ember.hi',
        delay: 0.2,
      }),
    });
  }

  // 5. Material cost chips (up to 4) or Awakened Capstone summary plate + Temper button.
  if (!sel.isMax) {
    const chips = sel.costs.slice(0, 4);
    chips.forEach((c, i) => {
      const haveStr = c.have > 99 ? '99+' : String(c.have);
      const cnt = `${haveStr}/${c.need}`;
      const cw = Math.max(18, measure(cnt, SMALL));
      out.push({
        id: `temper.cost.${i}`,
        x: 8 + i * 26, y: 87 + deltaDy, w: cw, h: 25,
        takes: true,
        read: { text: `${c.itemName} ${cnt}` },
        paint: (s, live: Live) => {
          s.nine(SLOT, 0, 0, 18, 18, 'stone');
          if (live.hover) s.fill(1, 1, 16, 16, 'stone.lt');
          s.icon(c.icon, 1, 1);
          s.text(cnt, Math.max(0, centreX(cnt, 0, 18, SMALL)), 19, c.ok ? 'growth.dk' : 'blood.dk', false, SMALL);
        },
        tip: () => ({
          lines: [
            { text: c.itemName, c: 'salt' },
            { text: tw.need(c.have, c.need), c: c.ok ? 'growth.lt' : 'blood.lt' },
            ...(!c.ok ? [{ text: tw.short(c.need - c.have), c: 'root.4' as Colour }] : []),
          ],
          delay: 0.2,
        }),
      });
    });
  } else {
    const plateW = 168 - btnW - 12;
    const sumLines = box(sel.capstoneSummary, plateW - 8, 2).lines;
    const fullLines = box(sel.capstoneSummary, 160, 4).lines;
    out.push(plate({
      id: 'temper.capstone-box',
      x: 8, y: 87 + deltaDy, w: plateW, h: 24,
      frame: 'ember.hi',
      kids: [{
        x: 4, y: 2, w: plateW - 8, h: 20,
        takes: true,
        read: { text: sel.capstoneSummary },
        paint: (s) => {
          sumLines.forEach((l) => { s.text(l.text, 0, l.y, 'salt', true); });
        },
        tip: () => ({
          lines: [
            { text: sel.capstoneName, c: 'ember.hi' },
            ...fullLines.map((l) => ({ text: l.text, c: 'salt' as Colour })),
          ],
          frame: 'ember.hi',
          delay: 0.2,
        }),
      }],
    }));
  }

  out.push(button({
    id: 'btn:temper',
    x: 168 - btnW, y: 90 + deltaDy, w: btnW, h: 16,
    ramp: 'stone',
    label: tw.temper,
    disabled: !sel.canTemper,
    onPress: () => { t.onTemper(sel.slot); b.after(); },
    tip: () => (sel.canTemper ? {
      lines: [
        { text: tw.ready, c: 'growth.lt' },
        { text: `${sel.tierLabel} {right} ${sel.nextTierLabel}`, c: 'salt' },
      ],
      delay: 0.3,
    } : null),
  }));

  return out;
}

/** The four places of the bench's open box: `piece`, `bars`, `fuel`, `quench` (docs/ui/WIRING.md 1.6). */
export function benchScreen(v: BenchView, ui: Ui): Node {
  const b = v.b, w = v.words;
  const hasTemper = !!v.temper;
  const mode = hasTemper && v.mode === 'temper' ? 'temper' : 'rework';
  const temperSel = mode === 'temper' && v.temper
    ? (v.temper.weapons.find((q) => q.slot === v.temper!.selectedSlot) ?? v.temper.weapons[0] ?? null)
    : null;
  const deltaExtraH = temperSel?.deltaChips?.length ? 11 : 0;
  const packY = (hasTemper ? PACK_Y_TEMPER : PACK_Y_BASE) + deltaExtraH;
  const slabH = (hasTemper ? SLAB_H_TEMPER : SLAB_H_BASE) + deltaExtraH;

  // a line cut short says itself whole in its tooltip
  const line = (text: string, y: number, c: Colour): Node => {
    const t = cut(text, 168 - TEXT);
    return { x: TEXT, y, w: measure(t), h: 10, read: { text: t }, paint: (s) => { s.text(t, 0, 0, c); }, ...(t !== text ? { tip: () => ({ lines: [{ text, c: 'salt' }], delay: 0.4 }) } : {}) };
  };

  let titleRoom: number | undefined;
  const toggleNodes: Node[] = [];
  if (v.temper) {
    const tw = v.temper.words;
    const rw = measure(tw.tabRework) + 8;
    const twW = measure(tw.tabTemper) + 8;
    const tx2 = 168 - twW;
    const tx1 = tx2 - 2 - rw;
    titleRoom = 168 - tx1 + 4;
    toggleNodes.push(
      modeToggle('btn:mode-rework', tx1, 4, rw, tw.tabRework, mode === 'rework', () => { v.onMode?.('rework'); ui.cue('tab'); b.after(); }),
      modeToggle('btn:mode-temper', tx2, 4, twW, tw.tabTemper, mode === 'temper', () => { v.onMode?.('temper'); ui.cue('tab'); b.after(); }),
    );
  }

  let main: Node[];
  if (mode === 'temper' && v.temper) {
    main = [
      ...toggleNodes,
      ...temperBody(b, v.temper, ui),
      ...packRows(b, 'stone', packY, packY + 11, w, null),
    ];
  } else {
    main = [
      ...toggleNodes,
      // One row read left to right: the piece, the remains built into the bench, the bars, joined by cut lines, then the
      // arrow and what comes out. The fire stands under the piece, as under a furnace's ore.
      // After a working the piece is drawn once, whole in the large slot it came out to; here it stands as its outline,
      // and a press on either takes it. Whole in both, two swords stood where there was one.
      stackSlot(b, { store: 'piece', i: 0 }, { x: PIECE, y: ROW, ramp: 'stone', silhouette: 'rework', showAccepts: true, ...(v.came ? { show: null, missing: v.came.key } : {}) }),
      cutLine(PIECE + 18, ROW + 8, 8, 'stone'),
      stackSlot(b, { store: 'remains', i: 0 }, { x: REMAINS, y: ROW, ramp: 'stone', locked: { key: v.remains, n: 1 }, tip: () => v.remainsTip() }),
      cutLine(REMAINS + 18, ROW + 8, 8, 'stone'),
      stackSlot(b, { store: 'bars', i: 0 }, { x: BARS, y: ROW, ramp: 'stone', silhouette: 'bar', showAccepts: true }),
      { ...burnGauge({ x: PIECE + 2, y: ROW + 20, f: v.fuel, ramp: 'stone' }), id: 'bench.flame', takes: true, tip: () => v.fuelTip() },
      stackSlot(b, { store: 'fuel', i: 0 }, { x: PIECE, y: ROW + 37, ramp: 'stone', silhouette: 'fuel', showAccepts: true }),
      {
        x: ARROW, y: ROW + 2, w: 22, h: 15, anim: v.working && !STILL,
        paint: (s, live) => progressArrow({ x: 0, y: 0, f: v.working ? Math.min(1, (live.t - v.since) / WORK_S) : 0, ramp: 'stone' }).paint!(s, live),
      },
      // the quench under the arrow, joined to nothing: it may be left empty, as the pot's salt is
      stackSlot(b, { store: 'quench', i: 0 }, { x: ARROW + 2, y: ROW + 20, ramp: 'stone', silhouette: 'quench', showAccepts: true, tip: () => (b.hand.get({ store: 'quench', i: 0 }) ? b.hand.tip(b.hand.get({ store: 'quench', i: 0 })!, 'slot', [], { store: 'quench', i: 0 }) : v.quenchTip()) }),
      // What comes out: before a working the piece's silhouette; after one the piece whole as the working left it, in its
      // grade, so that a working is seen to have done something. Drawn flat both times, a working changed only "12 left".
      v.came
        ? stackSlot(b, { store: 'out', i: 0 }, {
          x: OUT, y: ROW - 4, ramp: 'stone', large: true, show: v.came, hint: 'none',
          press: (e) => { if (e.button === 0) b.hand.left({ store: 'piece', i: 0 }, e.shift, e.double); else b.hand.right({ store: 'piece', i: 0 }); b.ui.cue('take'); return true; },
        })
        : stackSlot(b, { store: 'out', i: 0 }, { x: OUT, y: ROW - 4, ramp: 'stone', large: true, show: null, missing: v.preview?.key, tip: () => v.previewTip(), press: () => true }),
      // the label with the buttons' padding of 6 a side, 4 clear under the large slot: 40 wide, "Work it" filled it edge to edge
      button({ id: 'btn:work', x: 168 - (measure(w.work) + 12), y: ROW + 26, w: measure(w.work) + 12, h: 14, ramp: 'stone', label: w.work, disabled: !v.can, onPress: () => { v.work(); b.after(); } }),
      // What a working takes and what it gives, under the remains, so that it is weighed before it is pressed.
      ...(v.why ? [line('{cross} ' + v.why, TEXT_Y, 'blood.dk')] : v.costs ? [line(v.costs, TEXT_Y, 'ink')] : []),
      // what the quench does, on two rows whole: cut at one, "No quench: the hamme…" said nothing
      ...(v.quench ? box(v.quench, 168 - TEXT, 2).lines.map((l) => line(l.text, TEXT_Y + 10 + l.y, 'ink.faded')) : []),
      // No Sort pack here (the diagram has none): the pack window sorts.
      ...packRows(b, 'stone', packY, packY + 11, w, null),
    ];
    // While a working waits for the host, the piece wears the refusal frame's shape in ember: a working that runs.
    if (v.working) main.push({ x: PIECE + 1, y: ROW + 1, w: 16, h: 16, paint: (s) => { s.fill(0, 0, 16, 1, 'ember'); s.fill(0, 15, 16, 1, 'ember'); s.fill(0, 1, 1, 14, 'ember'); s.fill(15, 1, 1, 14, 'ember'); } });
    // The workings left on a line of their own under the title, in faded ink; the whole line is the tooltip. On the
    // title's baseline it was crammed against the slab's top edge and read as part of the name.
    const left = v.left;
    // Written whole, "11 workings left": "11 left" had no noun and could not be told.
    if (left) main.push({ id: 'bench.left', x: 8, y: hasTemper ? 17 : 16, w: measure(left.whole), h: 10, read: { text: left.whole }, paint: (s) => { s.text(left.whole, 0, 0, 'ink.faded'); } });
  }

  const win = place(ui, 176, slabH);
  return overWorld(ui, win, [slab({ x: 0, y: 0, w: 176, h: slabH, ramp: 'stone', title: v.title, titleRoom, kids: main })], {
    outside: () => { v.outside(); b.after(); },
  });
}
