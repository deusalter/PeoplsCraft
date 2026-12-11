// Interactive Forge Tempering Planner & Mastery Synergy Advisor spread inside the Journal's Crew section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const FORGE_SLOT_KEYS = ['weapon', 'head', 'chest', 'legs'] as const;
export type ForgeSlotKey = (typeof FORGE_SLOT_KEYS)[number];

export const FORGE_RANK_KEYS = [0, 1, 2, 3, 4, 5] as const;
export type ForgeRankKey = (typeof FORGE_RANK_KEYS)[number];

export interface ForgeSlotChipView {
  readonly id: ForgeSlotKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly itemName: string;
  readonly currentRank: ForgeRankKey;
  readonly equipped: boolean;
  readonly accent: Colour;
}

export interface ForgeStatBarView {
  readonly key: string;
  readonly label: string;
  readonly currentText: string;
  readonly targetText: string;
  readonly deltaText: string;
  readonly currentFrac: number;
  readonly targetFrac: number;
  readonly positive: boolean;
  readonly accent: Colour;
}

export interface ForgeCatalystView {
  readonly itemKey: string;
  readonly name: string;
  readonly countText: string;
  readonly met: boolean;
}

export interface SynergyPairCardView {
  readonly id: string;
  readonly role: 'offhand' | 'relic' | 'echo';
  readonly roleLabel: string;
  readonly itemName: string;
  readonly reason: string;
  readonly owned: boolean;
  readonly statusLabel: string;
  readonly accent: Colour;
}

export interface ForgePlannerWords {
  readonly crewTab: string;
  readonly buildTab: string;
  readonly presetsTab: string;
  readonly forgeTab: string;
  readonly synergyTitle: string;
  readonly catalystsHead: string;
  readonly readyTag: string;
  readonly needTag: string;
  readonly equippedTag: string;
  readonly previewTag: string;
  readonly baseNote: string;
  readonly reachedNote: string;
}

export interface ForgePlannerSpreadView {
  readonly selectedSlot: ForgeSlotKey;
  readonly slots: readonly ForgeSlotChipView[];
  readonly targetRank: ForgeRankKey;
  readonly rankLabel: string;
  readonly rankTransitionText: string;
  readonly statBars: readonly ForgeStatBarView[];
  readonly catalystMode: 'base' | 'upgrade' | 'reached';
  readonly catalysts: readonly ForgeCatalystView[];
  readonly allCatalystsMet: boolean;
  readonly resonanceUnlocked: boolean;
  readonly ascendedUnlocked: boolean;
  readonly milestoneCallout: string;
  readonly synergy: {
    readonly weaponClassLabel: string;
    readonly weaponName: string;
    readonly capstoneTag: string;
    readonly tallyText: string;
    readonly ownedCount: number;
    readonly totalCount: number;
    readonly summary: string;
    readonly pairings: readonly SynergyPairCardView[];
  };
  readonly words: ForgePlannerWords;
  onCrewMode(): void;
  onBuildMode(): void;
  onPresetsMode(): void;
  onSelectSlot(slot: ForgeSlotKey): void;
  onSelectRank(rank: ForgeRankKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;

const SLOT_CHIPS_LAYOUT: readonly [number, number][] = [
  [0, 30],
  [32, 30],
  [64, 31],
  [97, 29],
];

const RANK_CHIPS_LAYOUT: readonly [number, number][] = [
  [0, 20],
  [21, 20],
  [42, 20],
  [63, 20],
  [84, 20],
  [105, 21],
];

const STAT_TOP = 61;
const STAT_STEP = 10;
const STAT_H = 9;
const SYN_TOP = 37;
const SYN_STEP = 32;
const SYN_H = 29;
const MILESTONE_Y = Math.min(130, PAGE_FOOT - 18);
const FOOT_Y = Math.min(134, PAGE_FOOT - 14);

/** Normalize text to the exact glyph set supported by SMALL (ASCII uppercase/digits + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s*(?:->|→)\s*/g, ' to ')
    .replace(/\|/g, '/')
    .replace(/;/g, ',')
    .replace(/&/g, '+')
    .replace(/…/g, '...')
    .replace(/[^A-Za-z0-9 :.,\-+/%'()!?]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Truncate text for SMALL font using pure ASCII dots (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  const clean = cleanSmall(text);
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  if (dotsW > maxW) return '';
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd().replace(/[,:\s/-]+$/, '') + dots;
}

/** Wrap text into at most `maxLines` lines of SMALL font within `maxW`, truncating the final line cleanly. */
function wrapSmall(text: string, maxW: number, maxLines: number): string[] {
  const clean = cleanSmall(text);
  if (!clean || maxLines <= 0) return [];
  if (measure(clean, SMALL) <= maxW) return [clean];
  const words = clean.split(' ');
  const lines: string[] = [];
  let i = 0;
  while (i < words.length && lines.length < maxLines) {
    if (lines.length === maxLines - 1) {
      lines.push(cutSmall(words.slice(i).join(' '), maxW));
      break;
    }
    let line = words[i];
    i++;
    while (i < words.length && measure(`${line} ${words[i]}`, SMALL) <= maxW) {
      line = `${line} ${words[i]}`;
      i++;
    }
    if (measure(line, SMALL) > maxW) line = cutSmall(line, maxW);
    lines.push(line);
  }
  return lines;
}

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function rankFillColour(rank: ForgeRankKey): Colour {
  if (rank === 0) return 'clay.sh';
  if (rank === 1) return 'ink.faded';
  if (rank === 2) return 'ember.dk';
  if (rank === 3) return 'cyan.dk';
  if (rank === 4) return 'violet.dk';
  return 'ember.dk';
}

function rankTextColour(rank: ForgeRankKey): Colour {
  if (rank === 0 || rank === 1) return 'ink.faded';
  if (rank === 2) return 'ember.dk';
  if (rank === 3) return 'cyan.dk';
  if (rank === 4) return 'violet.dk';
  return 'ember.dk';
}

function darkAccent(c: Colour): Colour {
  if (c === 'ember.lt' || c === 'ember.hi' || c === 'ember' || c === 'dusk.lt') return 'ember.dk';
  if (c === 'cyan.lt') return 'cyan.dk';
  if (c === 'arm.lt' || c === 'arm') return 'arm.dk';
  if (c === 'growth.lt' || c === 'growth') return 'growth.dk';
  if (c === 'violet.lt') return 'violet.dk';
  if (c === 'rose.lt') return 'rose.dk';
  if (c === 'blood.lt' || c === 'blood') return 'blood.dk';
  return c;
}

function formatStatDeltaLine(bar: ForgeStatBarView): string {
  const cur = cleanSmall(bar.currentText);
  const tgt = cleanSmall(bar.targetText);
  const rawDelta = cleanSmall(bar.deltaText);
  const hasDelta = rawDelta.length > 0 && rawDelta !== '+0' && rawDelta !== '0' && rawDelta !== '0%' && rawDelta !== '+0%' && rawDelta !== '(+0)';
  if (cur === tgt && !hasDelta) return tgt;
  if (!hasDelta) return `${cur} to ${tgt}`;
  const wrappedDelta = rawDelta.startsWith('(') ? rawDelta : `(${rawDelta})`;
  return `${cur} to ${tgt} ${wrappedDelta}`;
}

/** Build the left and right page nodes (each 126 x 148) for the Forge Planner & Mastery Synergy spread. */
export function forgePlannerPages(v: ForgePlannerSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const slots = v.slots.slice(0, 4);
  const sel = slots.find((s) => s.id === v.selectedSlot) ?? slots[0] ?? null;

  // ---- Left Page (126 x 148): Tempering Simulator ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills
  const left: Node[] = [
    smallPill('fp.mode.crew', 0, 0, 25, cutSmall(w.crewTab, 21), false, () => v.onCrewMode()),
    smallPill('fp.mode.build', 27, 0, 28, cutSmall(w.buildTab, 24), false, () => v.onBuildMode()),
    smallPill('fp.mode.presets', 57, 0, 37, cutSmall(w.presetsTab, 33), false, () => v.onPresetsMode()),
    smallPill('fp.mode.forge', 96, 0, 30, cutSmall(w.forgeTab, 26), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 14..23 (h = 10): 4 Slot Selector Chips
  slots.forEach((slot, i) => {
    const [sx, sw] = SLOT_CHIPS_LAYOUT[i];
    const active = sel !== null && slot.id === sel.id;
    const chipTxt = cutSmall(slot.shortLabel, sw - 6);
    left.push({
      id: `fp.slot.${slot.id}`,
      x: sx,
      y: 14,
      w: sw,
      h: 10,
      takes: true,
      focus: true,
      read: { label: `${slot.label} ${slot.itemName}`, on: active },
      on: { click: () => v.onSelectSlot(slot.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
        const fill: Colour = active ? darkAccent(slot.accent) : live.hover ? 'clay.lt' : 'clay.face';
        const textCol: Colour = active ? 'salt' : 'ink';
        g.fill(0, 0, sw, 10, border);
        g.fill(1, 1, sw - 2, 8, fill);
        g.text(chipTxt, centreX(chipTxt, 0, sw, SMALL), 2, textCol, false, SMALL);
        if (slot.equipped) {
          const pipCol: Colour = slot.currentRank > 0 ? 'ember.hi' : active ? 'growth.lt' : 'growth.dk';
          g.fill(sw - 4, 2, 2, 2, pipCol);
        }
      },
    });
  });

  // y = 26..42 (h = 17): Selected Item Card
  const transTxt = cutSmall(v.rankTransitionText, 44);
  const transW = measure(transTxt, SMALL);
  const itemMaxW = Math.max(24, PW - 3 - transW - 4 - 5);
  const itemNameTxt = sel ? cutSmall(sel.itemName, itemMaxW) : '';

  const badgeRaw = sel?.equipped ? w.equippedTag : w.previewTag;
  const badgeTxt = cutSmall(badgeRaw, 42);
  const badgeW = measure(badgeTxt, SMALL);
  const badgePillW = badgeW + 4;
  const badgePillX = PW - 3 - badgePillW;
  const rankLblMaxW = Math.max(24, badgePillX - 3 - 5);
  const rankLblTxt = cutSmall(v.rankLabel, rankLblMaxW);

  left.push({
    id: 'fp.item.card',
    x: 0,
    y: 26,
    w: PW,
    h: 17,
    read: { text: sel ? `${sel.itemName} ${v.rankTransitionText} ${v.rankLabel} ${badgeRaw}` : `${v.rankLabel}` },
    paint: (g) => {
      g.fill(0, 0, PW, 17, 'clay.sh');
      g.fill(1, 1, PW - 2, 15, 'clay.face');
      g.fill(1, 1, 2, 15, sel ? sel.accent : 'clay.sh');
      g.text(itemNameTxt, 5, 2, 'ink', false, SMALL);
      g.text(transTxt, PW - 3 - transW, 2, 'ember.dk', false, SMALL);
      g.text(rankLblTxt, 5, 10, rankTextColour(v.targetRank), false, SMALL);
      g.fill(badgePillX, 9, badgePillW, 7, sel?.equipped ? 'growth.dk' : 'clay.sh');
      g.text(badgeTxt, centreX(badgeTxt, badgePillX, badgePillW, SMALL), 10, sel?.equipped ? 'salt' : 'ink', false, SMALL);
    },
  });

  // y = 46..57 (h = 12): Interactive +0..+5 Rank Stepper
  FORGE_RANK_KEYS.forEach((rk, i) => {
    const [rx, rw] = RANK_CHIPS_LAYOUT[i];
    const active = rk === v.targetRank;
    const isCurrent = sel !== null && rk === sel.currentRank;
    const rkTxt = `+${rk}`;
    left.push({
      id: `fp.rank.${rk}`,
      x: rx,
      y: 46,
      w: rw,
      h: 12,
      takes: true,
      focus: true,
      read: { label: rkTxt, on: active },
      on: { click: () => v.onSelectRank(rk) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
        const fill: Colour = active ? rankFillColour(rk) : live.hover ? 'clay.lt' : 'clay.face';
        const textCol: Colour = active ? 'salt' : 'ink';
        g.fill(0, 0, rw, 12, border);
        g.fill(1, 1, rw - 2, 10, fill);
        g.text(rkTxt, centreX(rkTxt, 0, rw, SMALL), 3, textCol, false, SMALL);
        if (isCurrent && !active) {
          g.fill(3, 10, rw - 6, 1, 'ember.dk');
        }
        if (rk === 3) {
          g.fill(rw - 4, 2, 2, 2, 'cyan.lt');
        } else if (rk === 5) {
          g.fill(rw - 4, 2, 2, 2, 'ember.hi');
        }
      },
    });
  });

  // y = 61..89: 3 Stat Delta Bars (h = 9, step = 10)
  const statBars = v.statBars.slice(0, 3);
  statBars.forEach((bar, i) => {
    const sy = STAT_TOP + i * STAT_STEP;
    const lblTxt = cutSmall(bar.label, 28);
    const lblW = measure(lblTxt, SMALL);
    const valLine = cutSmall(formatStatDeltaLine(bar), Math.max(24, PW - lblW - 4));
    const valW = measure(valLine, SMALL);
    const curW = Math.round((PW - 2) * clamp01(bar.currentFrac));
    const tgtW = Math.round((PW - 2) * clamp01(bar.targetFrac));

    left.push({
      id: `fp.stat.${i}`,
      x: 0,
      y: sy,
      w: PW,
      h: STAT_H,
      read: { text: `${bar.label} ${bar.currentText} -> ${bar.targetText} ${bar.deltaText}` },
      paint: (g) => {
        g.text(lblTxt, 0, 0, 'ink', false, SMALL);
        g.text(valLine, PW - valW, 0, bar.positive ? darkAccent(bar.accent) : 'ink.faded', false, SMALL);
        g.fill(0, 6, PW, 3, 'clay.pit');
        g.fill(1, 7, PW - 2, 1, 'clay.sh');
        if (tgtW >= curW) {
          if (tgtW > 0) g.fill(1, 7, tgtW, 1, bar.accent);
          if (curW > 0) g.fill(1, 7, curW, 1, 'clay.lt');
        } else {
          if (curW > 0) g.fill(1, 7, curW, 1, 'clay.lt');
          if (tgtW > 0) g.fill(1, 7, tgtW, 1, bar.accent);
        }
      },
    });
  });

  // y = 92: Divider rule
  left.push(rule(92));

  // y = 95..126: Catalyst Checklist
  const showUpgradeGrid = v.catalystMode === 'upgrade' && v.catalysts.length > 0;
  const catStatusRaw = v.catalystMode === 'upgrade'
    ? (v.allCatalystsMet ? w.readyTag : w.needTag)
    : v.catalystMode === 'reached'
      ? w.readyTag
      : '';
  const catStatusTxt = catStatusRaw ? cutSmall(catStatusRaw, 50) : '';
  const catStatusW = catStatusTxt ? measure(catStatusTxt, SMALL) : 0;
  const catHeadTxt = cutSmall(w.catalystsHead, Math.max(24, PW - (catStatusW > 0 ? catStatusW + 4 : 0)));

  left.push({
    id: 'fp.cat.head',
    x: 0,
    y: 95,
    w: PW,
    h: 8,
    read: { text: catStatusRaw ? `${w.catalystsHead} ${catStatusRaw}` : w.catalystsHead },
    paint: (g) => {
      g.text(catHeadTxt, 0, 1, 'ink.faded', false, SMALL);
      if (catStatusTxt) {
        const col: Colour = v.catalystMode === 'reached' || v.allCatalystsMet ? 'growth.dk' : 'blood.dk';
        g.text(catStatusTxt, PW - catStatusW, 1, col, false, SMALL);
      }
    },
  });

  if (!showUpgradeGrid) {
    const noteRaw = v.catalystMode === 'reached' ? w.reachedNote : w.baseNote;
    const noteLines = wrapSmall(noteRaw, PW - 8, 2);
    left.push({
      id: 'fp.cat.empty',
      x: 0,
      y: 105,
      w: PW,
      h: 20,
      read: { text: noteRaw },
      paint: (g) => {
        g.fill(0, 0, PW, 20, 'clay.sh');
        g.fill(1, 1, PW - 2, 18, 'clay.face');
        const startY = noteLines.length > 1 ? 3 : 7;
        noteLines.forEach((line, k) => {
          g.text(line, centreX(line, 0, PW, SMALL), startY + k * 8, 'ink.faded', false, SMALL);
        });
      },
    });
  } else {
    const cats = v.catalysts.slice(0, 4);
    cats.forEach((cat, i) => {
      const cx = (i % 2) * 64;
      const cy = 104 + Math.floor(i / 2) * 11;
      const cw = 62;
      const ch = 10;
      const cntTxt = cutSmall(cat.countText, 24);
      const cntW = measure(cntTxt, SMALL);
      const nameMaxW = Math.max(12, cw - 2 - cntW - 2 - 4);
      const nameTxt = cutSmall(cat.name, nameMaxW);

      left.push({
        id: `fp.cat.${i}`,
        x: cx,
        y: cy,
        w: cw,
        h: ch,
        read: { text: `${cat.name} ${cat.countText}` },
        paint: (g) => {
          g.fill(0, 0, cw, ch, 'clay.sh');
          g.fill(1, 1, cw - 2, ch - 2, 'clay.face');
          g.fill(1, 1, 2, ch - 2, cat.met ? 'growth.dk' : 'blood.dk');
          g.text(nameTxt, 4, 2, 'ink', false, SMALL);
          g.text(cntTxt, cw - 2 - cntW, 2, cat.met ? 'growth.dk' : 'blood.dk', false, SMALL);
        },
      });
    });
  }

  // y = 130..145 (h = 16): Milestone Unlock Callout
  const msLines = wrapSmall(v.milestoneCallout, PW - 8, 2);
  left.push({
    id: 'fp.milestone',
    x: 0,
    y: MILESTONE_Y,
    w: PW,
    h: 16,
    read: { text: v.milestoneCallout },
    paint: (g) => {
      const border: Colour = v.ascendedUnlocked ? 'ember.dk' : v.resonanceUnlocked ? 'cyan.dk' : 'clay.sh';
      const fill: Colour = v.ascendedUnlocked || v.resonanceUnlocked ? 'clay.lt' : 'clay.face';
      const strip: Colour = v.ascendedUnlocked ? 'ember.hi' : v.resonanceUnlocked ? 'cyan.lt' : 'clay.sh';
      const textCol: Colour = v.ascendedUnlocked ? 'ember.dk' : v.resonanceUnlocked ? 'cyan.dk' : 'ink.faded';
      g.fill(0, 0, PW, 16, border);
      g.fill(1, 1, PW - 2, 14, fill);
      g.fill(1, 1, 2, 14, strip);
      const startY = msLines.length > 1 ? 2 : 5;
      msLines.forEach((line, k) => {
        g.text(line, 5, startY + k * 7, textCol, false, SMALL);
      });
    },
  });

  // ---- Right Page (126 x 148): Mastery Synergy Advisor ----
  const syn = v.synergy;
  const clsTxt = cutSmall(syn.weaponClassLabel, 64);
  const clsPillW = measure(clsTxt, SMALL) + 4;
  const tallyTxt = cutSmall(syn.tallyText, Math.max(20, PW - 3 - (5 + clsPillW + 3)));
  const tallyW = measure(tallyTxt, SMALL);
  const allOwned = syn.totalCount > 0 && syn.ownedCount >= syn.totalCount;

  const capTxt = cutSmall(syn.capstoneTag, 64);
  const capW = measure(capTxt, SMALL);
  const wpnNameMaxW = Math.max(20, PW - 3 - capW - 4 - 5);
  const wpnNameTxt = cutSmall(syn.weaponName, wpnNameMaxW);

  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.synergyTitle, PW) }),

    // y = 14..33 (h = 20): Active Weapon Class & Capstone Banner
    {
      id: 'fp.syn.head',
      x: 0,
      y: 14,
      w: PW,
      h: 20,
      read: { text: `${syn.weaponClassLabel} ${syn.weaponName} ${syn.capstoneTag} ${syn.tallyText}` },
      paint: (g) => {
        g.fill(0, 0, PW, 20, 'clay.sh');
        g.fill(1, 1, PW - 2, 18, 'clay.face');
        g.fill(1, 1, 2, 18, 'ember.dk');
        g.fill(5, 2, clsPillW, 7, 'ember.dk');
        g.text(clsTxt, centreX(clsTxt, 5, clsPillW, SMALL), 3, 'salt', false, SMALL);
        g.text(tallyTxt, PW - 3 - tallyW, 3, allOwned ? 'growth.dk' : 'ink', false, SMALL);
        g.text(wpnNameTxt, 5, 12, 'ink', false, SMALL);
        g.text(capTxt, PW - 3 - capW, 12, 'violet.dk', false, SMALL);
      },
    },
  ];

  // y = 37..129: 3 Curated Synergy Pairing Cards (h = 29, step = 32)
  const pairings = syn.pairings.slice(0, 3);
  pairings.forEach((card, i) => {
    const cy = SYN_TOP + i * SYN_STEP;
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const pillW = statusW + 4;
    const pillX = PW - 3 - pillW;
    const roleMaxW = Math.max(20, pillX - 3 - 5);
    const roleTxt = cutSmall(card.roleLabel, roleMaxW);
    const itemTxt = cutSmall(card.itemName, 118);
    const reasonTxt = cutSmall(card.reason, 118);

    right.push({
      id: `fp.syn.${i}`,
      x: 0,
      y: cy,
      w: PW,
      h: SYN_H,
      read: { text: `${card.roleLabel} ${card.itemName} ${card.statusLabel} ${card.reason}` },
      paint: (g) => {
        const border: Colour = card.owned ? 'root.0' : 'clay.sh';
        const fill: Colour = card.owned ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, SYN_H, border);
        g.fill(1, 1, PW - 2, SYN_H - 2, fill);
        g.fill(1, 1, 2, SYN_H - 2, card.accent);

        // Row 1 (y = 2): Role label + Owned/Target pill
        g.text(roleTxt, 5, 3, 'ink.faded', false, SMALL);
        g.fill(pillX, 2, pillW, 7, card.owned ? 'growth.dk' : 'ember.dk');
        g.text(statusTxt, centreX(statusTxt, pillX, pillW, SMALL), 3, 'salt', false, SMALL);

        // Row 2 (y = 11): Item name
        g.text(itemTxt, 5, 11, 'ink', false, SMALL);

        // Row 3 (y = 20): Synergy reason
        g.text(reasonTxt, 5, 20, 'ink.faded', false, SMALL);
      },
    });
  });

  // y = 134..145 (h = 12): Synergy Footer Box
  const pipCount = Math.max(1, Math.min(3, syn.totalCount || 3));
  const pipBlockW = pipCount * 5 + 3;
  const sumTxt = cutSmall(syn.summary, Math.max(24, PW - 4 - pipBlockW - 3));

  right.push({
    id: 'fp.syn.foot',
    x: 0,
    y: FOOT_Y,
    w: PW,
    h: 12,
    read: { text: `${syn.summary} ${syn.tallyText}` },
    paint: (g) => {
      g.fill(0, 0, PW, 12, 'clay.sh');
      g.fill(1, 1, PW - 2, 10, 'clay.face');
      g.text(sumTxt, 4, 3, 'ink', false, SMALL);
      for (let k = 0; k < pipCount; k++) {
        const px = PW - 3 - (pipCount - k) * 5 + 1;
        g.fill(px, 4, 3, 4, k < syn.ownedCount ? 'growth.dk' : 'clay.sh');
      }
    },
  });

  return { left, right };
}
