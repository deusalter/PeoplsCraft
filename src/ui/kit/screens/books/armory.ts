// Interactive Boss Trophies & Phalanx Arsenal spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const BOSS_TROPHY_KEYS = [
  'solar_seraph_plinth',
  'glacial_sovereign_plinth',
  'tempest_dragon_plinth',
  'nightlord_eclipse_plinth',
] as const;
export type BossTrophyKey = (typeof BOSS_TROPHY_KEYS)[number];

export const TROPHY_FILTER_KEYS = ['all', 'claimed', 'unclaimed'] as const;
export type TrophyFilterKey = (typeof TROPHY_FILTER_KEYS)[number];

export const ARSENAL_FORM_KEYS = [
  'solar_phalanx_blades',
  'glacial_crystal_swords',
  'tempest_arc_drones',
  'nightlord_eclipse_daggers',
] as const;
export type ArsenalFormKey = (typeof ARSENAL_FORM_KEYS)[number];

export const ARSENAL_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type ArsenalFilterKey = (typeof ARSENAL_FILTER_KEYS)[number];

export interface BossTrophyCardView {
  readonly id: BossTrophyKey;
  readonly name: string;
  readonly emblemTitle: string;
  readonly auraBoon: string;
  readonly claimed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ArsenalFormCardView {
  readonly id: ArsenalFormKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly weaponCount: number;
  readonly countLabel: string;
  readonly cadenceSummary: string;
  readonly cooldownSec: number;
  readonly cooldownText: string;
  readonly mastered: boolean;
  readonly pinned: boolean;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface ArmoryWords {
  readonly atlasTab: string;
  readonly sanctumTab: string;
  readonly atelierTab: string;
  readonly armoryTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly trophyFilters: Readonly<Record<TrophyFilterKey, string>>;
  readonly arsenalFilters: Readonly<Record<ArsenalFilterKey, string>>;
  readonly emptyTrophy: string;
  readonly emptyForm: string;
}

export interface ArmorySpreadView {
  readonly trophyFilter: TrophyFilterKey;
  readonly trophies: readonly BossTrophyCardView[];
  readonly trophyShortTally: string;
  readonly trophyTally: string;
  readonly selectedTrophyId: BossTrophyKey | null;
  readonly arsenalFilter: ArsenalFilterKey;
  readonly forms: readonly ArsenalFormCardView[];
  readonly arsenalTally: string;
  readonly pinnedFormId: ArsenalFormKey | null;
  readonly words: ArmoryWords;
  onAtlasMode(): void;
  onSanctumMode(): void;
  onAtelierMode(): void;
  onTrophyFilter(f: TrophyFilterKey): void;
  onSelectTrophy(id: BossTrophyKey): void;
  onArsenalFilter(el: ArsenalFilterKey): void;
  onPinForm(id: ArsenalFormKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const TROPHY_ICONS: Readonly<Record<BossTrophyKey, PixelMap>> = {
  solar_seraph_plinth: pixmap({
    rows: [
      'h..w..h',
      'hlhwhlh',
      '.hlhlh.',
      '..dhd..',
      '..sss..',
      '.ssiss.',
      'sssssss',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt', s: 'stone.dk', i: 'stone.lt' },
  }, 'ar.ico.seraph'),
  glacial_sovereign_plinth: pixmap({
    rows: [
      '.w.c.w.',
      '.cwcwc.',
      '..dwd..',
      '..cwc..',
      '..sss..',
      '.ssiss.',
      'sssssss',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt', s: 'stone.dk', i: 'stone.lt' },
  }, 'ar.ico.sovereign'),
  tempest_dragon_plinth: pixmap({
    rows: [
      '..hbb..',
      '.hb.db.',
      '.b.wdb.',
      '..bdb..',
      '..sss..',
      '.ssiss.',
      'sssssss',
    ],
    key: { h: 'ember.hi', b: 'arm.lt', d: 'arm.dk', w: 'salt', s: 'stone.dk', i: 'stone.lt' },
  }, 'ar.ico.dragon'),
  nightlord_eclipse_plinth: pixmap({
    rows: [
      '..rvr..',
      '.vdkdv.',
      'rdkwkdr',
      '.vdkdv.',
      '..sss..',
      '.ssiss.',
      'sssssss',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt', s: 'stone.dk', i: 'stone.lt' },
  }, 'ar.ico.nightlord'),
};

const ARSENAL_ICONS: Readonly<Record<ArsenalFormKey, PixelMap>> = {
  solar_phalanx_blades: pixmap({
    rows: [
      'h..w..h',
      '.h.h.h.',
      '.lhwhl.',
      '..hlh..',
      '.dlhld.',
      '..dwd..',
      '...d...',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt' },
  }, 'ar.ico.phalanx'),
  glacial_crystal_swords: pixmap({
    rows: [
      '..w.w..',
      '.cw.wc.',
      '.cwcwc.',
      'dcwcwcd',
      '.dcwcd.',
      '..dwd..',
      '...d...',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'ar.ico.estocs'),
  tempest_arc_drones: pixmap({
    rows: [
      '...h...',
      '..bwb..',
      '.bdhdb.',
      'h.bwb.h',
      '..t.t..',
      '.th.ht.',
      '...h...',
    ],
    key: { h: 'ember.hi', b: 'arm.lt', d: 'arm.dk', w: 'salt', t: 'timber.lt' },
  }, 'ar.ico.drones'),
  nightlord_eclipse_daggers: pixmap({
    rows: [
      '..rvr..',
      '.v...v.',
      'r.dkd.r',
      'v.kwk.v',
      'r.dkd.r',
      '.v...v.',
      '..rvr..',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'ar.ico.daggers'),
};

/** Normalize text to the exact glyph set supported by SMALL (ASCII uppercase/digits + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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

/** Wrap text for SMALL font to at most `maxLines` lines, truncating overflow with ASCII dots. */
function wrapSmall(text: string, maxW: number, maxLines: number): string[] {
  const clean = cleanSmall(text);
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next, SMALL) <= maxW) {
      cur = next;
      continue;
    }
    if (lines.length + 1 >= maxLines) {
      const rest = cur ? `${cur} ${words.slice(i).join(' ')}` : words.slice(i).join(' ');
      lines.push(cutSmall(rest, maxW));
      return lines;
    }
    if (cur) {
      lines.push(cur);
      cur = word;
    } else {
      lines.push(cutSmall(word, maxW));
      cur = '';
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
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

function filterChip(
  id: string,
  x: number,
  y: number,
  w: number,
  label: string,
  active: boolean,
  activeBg: Colour,
  onPress: () => void,
): Node {
  const txt = cutSmall(label, w - 4);
  return {
    id,
    x,
    y,
    w,
    h: 10,
    takes: true,
    focus: true,
    read: { label, on: active },
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 10, border);
      g.fill(1, 1, w - 2, 8, active ? activeBg : live.hover ? 'clay.lt' : 'clay.face');
      g.text(txt, centreX(txt, 0, w, SMALL), 2, active ? 'salt' : 'ink', false, SMALL);
    },
  };
}

function emptyCard(id: string, text: string): Node {
  const lines = wrapSmall(text, PW - 10, 2);
  return {
    id,
    x: 0,
    y: EMPTY_CARD_Y,
    w: PW,
    h: EMPTY_CARD_H,
    read: { text },
    paint: (g) => {
      g.fill(0, 0, PW, EMPTY_CARD_H, 'clay.sh');
      g.fill(1, 1, PW - 2, EMPTY_CARD_H - 2, 'clay.face');
      if (lines.length === 1) {
        g.text(lines[0], centreX(lines[0], 0, PW, SMALL), 11, 'ink.faded', false, SMALL);
      } else {
        lines.forEach((line, idx) => {
          g.text(line, centreX(line, 0, PW, SMALL), 7 + idx * 8, 'ink.faded', false, SMALL);
        });
      }
    },
  };
}

/** Resolve the primary focusable node ID on the left page (boss trophy plinths). */
export function armoryFocusId(v: ArmorySpreadView): string {
  const trophies = v.trophies.slice(0, 4);
  if (v.selectedTrophyId && trophies.some((tr) => tr.id === v.selectedTrophyId)) {
    return `ar.tr.${v.selectedTrophyId}`;
  }
  if (trophies.length > 0) return `ar.tr.${trophies[0].id}`;
  return `ar.tf.${v.trophyFilter}`;
}

/** Resolve the primary focusable node ID on the right page (phalanx arsenal formations). */
export function armoryRightFocusId(v: ArmorySpreadView): string {
  const forms = v.forms.slice(0, 4);
  if (v.pinnedFormId && forms.some((fm) => fm.id === v.pinnedFormId)) {
    return `ar.fm.${v.pinnedFormId}`;
  }
  if (forms.length > 0) return `ar.fm.${forms[0].id}`;
  return `ar.ef.${v.arsenalFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, trophy filters, and Boss Trophy Plinth cards. */
export function armoryLeftPage(v: ArmorySpreadView): Node[] {
  const w = v.words;
  const trophies = v.trophies.slice(0, 4);
  const anyClaimed =
    trophies.some((tr) => tr.claimed) ||
    /^([1-9]\d*)\//.test(v.trophyShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.trophyTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 34 = 126)
  const left: Node[] = [
    smallPill('ar.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('ar.tab.sanctum', 28, 0, 30, cutSmall(w.sanctumTab, 26), false, () => v.onSanctumMode()),
    smallPill('ar.tab.atelier', 60, 0, 30, cutSmall(w.atelierTab, 26), false, () => v.onAtelierMode()),
    smallPill('ar.tab.armory', 92, 0, 34, cutSmall(w.armoryTab, 30), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Trophy Filter Chips (20 + 2 + 36 + 2 + 26 = 86) + right-aligned short tally
  const shortTxt = cutSmall(v.trophyShortTally, 38);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('ar.tf.all', 0, 13, 20, w.trophyFilters.all, v.trophyFilter === 'all', 'root.2', () => v.onTrophyFilter('all')),
    filterChip('ar.tf.claimed', 22, 13, 36, w.trophyFilters.claimed, v.trophyFilter === 'claimed', 'growth.dk', () => v.onTrophyFilter('claimed')),
    filterChip('ar.tf.unclaimed', 60, 13, 26, w.trophyFilters.unclaimed, v.trophyFilter === 'unclaimed', 'ember.dk', () => v.onTrophyFilter('unclaimed')),
    {
      id: 'ar.left.tally',
      x: 88,
      y: 14,
      w: 38,
      h: 8,
      read: { text: `${w.leftTitle} ${v.trophyTally}` },
      paint: (g) => {
        g.text(shortTxt, 38 - shortW, 1, anyClaimed ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Boss Trophy Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!trophies.length) {
    left.push(emptyCard('ar.tr.empty', w.emptyTrophy));
    return left;
  }

  trophies.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Trophy Boss Name + right-aligned Status Pill (Claimed / Open)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Emblem Title + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const emblemRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const emblemMaxW = Math.max(20, emblemRightLimit - 14 - 2);
    const emblemTxt = cutSmall(card.emblemTitle, emblemMaxW);

    // Row 3 (y = 19): Sanctuary aura boon summary (full 118px width)
    const boonTxt = cutSmall(card.auraBoon, 118);

    left.push({
      id: `ar.tr.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${card.emblemTitle} ${card.auraBoon}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectTrophy(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(TROPHY_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Boss Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.claimed ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.claimed ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Emblem Title + Focused/Select Action
        g.text(emblemTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Sanctuary aura boon
        g.text(boonTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Phalanx Arsenal cards. */
export function armoryRightPage(v: ArmorySpreadView): Node[] {
  const w = v.words;
  const forms = v.forms.slice(0, 4);
  const anyMastered =
    forms.some((fm) => fm.mastered) ||
    /^([1-9]\d*)\//.test(v.arsenalTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.arsenalTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'ar.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.arsenalTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('ar.ef.all', 0, 13, 20, w.arsenalFilters.all, v.arsenalFilter === 'all', 'root.2', () => v.onArsenalFilter('all')),
    filterChip('ar.ef.solar', 21, 13, 26, w.arsenalFilters.solar, v.arsenalFilter === 'solar', 'ember.dk', () => v.onArsenalFilter('solar')),
    filterChip('ar.ef.frost', 48, 13, 26, w.arsenalFilters.frost, v.arsenalFilter === 'frost', 'cyan.dk', () => v.onArsenalFilter('frost')),
    filterChip('ar.ef.storm', 75, 13, 27, w.arsenalFilters.storm, v.arsenalFilter === 'storm', 'arm.dk', () => v.onArsenalFilter('storm')),
    filterChip('ar.ef.void', 103, 13, 23, w.arsenalFilters.void, v.arsenalFilter === 'void', 'violet.dk', () => v.onArsenalFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Arsenal Formation Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!forms.length) {
    right.push(emptyCard('ar.fm.empty', w.emptyForm));
    return right;
  }

  forms.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Formation Name + right-aligned Cooldown Pill (12s / 10s / 14s / 15s)
    const cdTxt = cutSmall(card.cooldownText, 28);
    const cdW = measure(cdTxt, SMALL);
    const cdPillW = cdW + 4;
    const cdPillX = PW - 3 - cdPillW;
    const nameMaxW = Math.max(20, cdPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Weapon Count Label + right-aligned Pin Badge (Pinned / Pin)
    const pinTxt = cutSmall(card.pinLabel, 34);
    const pinW = measure(pinTxt, SMALL);
    const pinPillW = pinW + 4;
    const pinPillX = PW - 3 - pinPillW;
    const cntRightLimit = card.pinned ? pinPillX : PW - 3 - pinW;
    const cntMaxW = Math.max(20, cntRightLimit - 14 - 3);
    const cntTxt = cutSmall(card.countLabel, cntMaxW);

    // Row 3 (y = 19): Volley Cadence Summary (112px) + 4x4 mastery pip at (119, 20)
    const cadTxt = cutSmall(card.cadenceSummary, 112);

    right.push({
      id: `ar.fm.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.cooldownText} ${card.countLabel} ${card.pinLabel} ${card.cadenceSummary}`,
        on: card.pinned,
      },
      on: { click: () => v.onPinForm(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.pinned ? 'root.0' : 'clay.sh';
        const fill: Colour = card.pinned || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(ARSENAL_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Name + Cooldown Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(cdPillX, 1, cdPillW, 7, accentTextCol);
        g.text(cdTxt, centreX(cdTxt, cdPillX, cdPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Weapon Count + Pin Badge
        g.text(cntTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.pinned) {
          g.fill(pinPillX, 10, pinPillW, 7, 'ember.dk');
          g.text(pinTxt, centreX(pinTxt, pinPillX, pinPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(pinTxt, PW - 3 - pinW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Volley Cadence + 4x4 mastery pip
        g.text(cadTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Boss Trophies & Phalanx Arsenal spread. */
export function armoryPages(v: ArmorySpreadView): { left: Node[]; right: Node[] } {
  return {
    left: armoryLeftPage(v),
    right: armoryRightPage(v),
  };
}
