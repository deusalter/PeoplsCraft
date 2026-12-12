// Interactive Celestial Lantern-Trees & Elemental Gravity-Vortex Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const LANTERN_TREE_KEYS = [
  'solar_sunbough_tree',
  'glacial_frostwillow_tree',
  'tempest_galebanyan_tree',
  'nightlord_ashyew_tree',
] as const;
export type LanternTreeKey = (typeof LANTERN_TREE_KEYS)[number];

export const TREE_FILTER_KEYS = ['all', 'bloomed', 'slumbering'] as const;
export type TreeFilterKey = (typeof TREE_FILTER_KEYS)[number];

export const CELESTIAL_VORTEX_KEYS = [
  'solar_corona_maelstrom',
  'glacial_blizzard_gyre',
  'tempest_cyclone_eye',
  'nightlord_event_horizon',
] as const;
export type CelestialVortexKey = (typeof CELESTIAL_VORTEX_KEYS)[number];

export const VORTEX_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type VortexFilterKey = (typeof VORTEX_FILTER_KEYS)[number];

export interface LanternTreeCardView {
  readonly id: LanternTreeKey;
  readonly name: string;
  readonly groveLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly bloomed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CelestialVortexCardView {
  readonly id: CelestialVortexKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly pullTag: string;
  readonly wellSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface HalcyonWords {
  readonly atlasTab: string;
  readonly beaconTab: string;
  readonly eclipseTab: string;
  readonly halcyonTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly treeFilters: Readonly<Record<TreeFilterKey, string>>;
  readonly vortexFilters: Readonly<Record<VortexFilterKey, string>>;
  readonly emptyTree: string;
  readonly emptyVortex: string;
}

export interface HalcyonSpreadView {
  readonly treeFilter: TreeFilterKey;
  readonly trees: readonly LanternTreeCardView[];
  readonly treeShortTally: string;
  readonly treeTally: string;
  readonly selectedTreeId: LanternTreeKey | null;
  readonly vortexFilter: VortexFilterKey;
  readonly vortexes: readonly CelestialVortexCardView[];
  readonly vortexTally: string;
  readonly selectedVortexId: CelestialVortexKey | null;
  readonly words: HalcyonWords;
  onAtlasMode(): void;
  onBeaconMode(): void;
  onEclipseMode(): void;
  onTreeFilter(f: TreeFilterKey): void;
  onSelectTree(id: LanternTreeKey): void;
  onVortexFilter(el: VortexFilterKey): void;
  onSelectVortex(id: CelestialVortexKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const LANTERN_TREE_ICONS: Readonly<Record<LanternTreeKey, PixelMap>> = {
  solar_sunbough_tree: pixmap({
    rows: [
      '..ywy..',
      '.yowoy.',
      'yoOyOoy',
      '.w.t.w.',
      '..dtT..',
      '..tTt..',
      '.dTTTd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', t: 'timber.lt', T: 'timber.face', d: 'timber.dk' },
  }, 'hl.ico.sunbough'),
  glacial_frostwillow_tree: pixmap({
    rows: [
      '..cwc..',
      '.hcwch.',
      'cCshsCc',
      'c..s..c',
      'C..s..C',
      '..hsh..',
      '.ddddd.',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'hl.ico.frostwillow'),
  tempest_galebanyan_tree: pixmap({
    rows: [
      '.bBwyb.',
      'bBbwBBb',
      'dBBbBBd',
      '.t.T.t.',
      '.tTTTt.',
      'tTuTuTt',
      'dduuudd',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'hl.ico.galebanyan'),
  nightlord_ashyew_tree: pixmap({
    rows: [
      '.rv.vr.',
      'vVvwvVv',
      '.VpkpV.',
      '..rkp..',
      '..pkp..',
      '.ppkpp.',
      'ppVVVpp',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'hl.ico.ashyew'),
};

const CELESTIAL_VORTEX_ICONS: Readonly<Record<CelestialVortexKey, PixelMap>> = {
  solar_corona_maelstrom: pixmap({
    rows: [
      '..yyo..',
      '.oO..Oy',
      'O.ywy.o',
      'o.www.O',
      'o.ywy.O',
      'yO..Oo.',
      '..oyy..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember' },
  }, 'hl.ico.maelstrom'),
  glacial_blizzard_gyre: pixmap({
    rows: [
      '.bcc...',
      'C..cwc.',
      'c.C.b.c',
      'b.cwc.b',
      'c.b.C.c',
      '.cwc..C',
      '...ccb.',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', b: 'arm.lt' },
  }, 'hl.ico.gyre'),
  tempest_cyclone_eye: pixmap({
    rows: [
      '..bBy..',
      '.dB.bB.',
      'bB.w.By',
      'B.wyw.B',
      'yB.w.Bb',
      '.Bb.Bd.',
      '..yBb..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'hl.ico.cyclone'),
  nightlord_event_horizon: pixmap({
    rows: [
      '..rvV..',
      '.vV.rV.',
      'V.pkw.v',
      'r.kkk.r',
      'v.wkp.V',
      '.Vr.Vv.',
      '..Vvr..',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'hl.ico.horizon'),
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

/** Resolve the primary focusable node ID on the left page (Celestial Lantern-Trees). */
export function halcyonFocusId(v: HalcyonSpreadView): string {
  const trees = v.trees.slice(0, 4);
  if (v.selectedTreeId && trees.some((tr) => tr.id === v.selectedTreeId)) {
    return `hl.tr.${v.selectedTreeId}`;
  }
  if (trees.length > 0) return `hl.tr.${trees[0].id}`;
  return `hl.tf.${v.treeFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Elemental Gravity-Vortex Arts). */
export function halcyonRightFocusId(v: HalcyonSpreadView): string {
  const vortexes = v.vortexes.slice(0, 4);
  if (v.selectedVortexId && vortexes.some((vx) => vx.id === v.selectedVortexId)) {
    return `hl.vx.${v.selectedVortexId}`;
  }
  if (vortexes.length > 0) return `hl.vx.${vortexes[0].id}`;
  return `hl.ef.${v.vortexFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, tree filters, and Celestial Lantern-Tree cards. */
export function halcyonLeftPage(v: HalcyonSpreadView): Node[] {
  const w = v.words;
  const trees = v.trees.slice(0, 4);
  const anyBloomed =
    trees.some((tr) => tr.bloomed) ||
    /^([1-9]\d*)\//.test(v.treeShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.treeTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('hl.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('hl.tab.beacon', 28, 0, 30, cutSmall(w.beaconTab, 26), false, () => v.onBeaconMode()),
    smallPill('hl.tab.eclipse', 60, 0, 30, cutSmall(w.eclipseTab, 26), false, () => v.onEclipseMode()),
    smallPill('hl.tab.halcyon', 92, 0, 32, cutSmall(w.halcyonTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Tree Filter Chips (18 + 2 + 34 + 2 + 36 = 92) + right-aligned short tally
  const shortTxt = cutSmall(v.treeShortTally, 32);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('hl.tf.all', 0, 13, 18, w.treeFilters.all, v.treeFilter === 'all', 'root.2', () => v.onTreeFilter('all')),
    filterChip('hl.tf.bloomed', 20, 13, 34, w.treeFilters.bloomed, v.treeFilter === 'bloomed', 'growth.dk', () => v.onTreeFilter('bloomed')),
    filterChip('hl.tf.slumbering', 56, 13, 36, w.treeFilters.slumbering, v.treeFilter === 'slumbering', 'ember.dk', () => v.onTreeFilter('slumbering')),
    {
      id: 'hl.left.tally',
      x: 94,
      y: 14,
      w: 32,
      h: 8,
      read: { text: `${w.leftTitle} ${v.treeTally}` },
      paint: (g) => {
        g.text(shortTxt, 32 - shortW, 1, anyBloomed ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Tree Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!trees.length) {
    left.push(emptyCard('hl.tr.empty', w.emptyTree));
    return left;
  }

  trees.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Tree Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 38);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Grove Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const groveRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const groveMaxW = Math.max(20, groveRightLimit - 14 - 2);
    const groveAuraRaw = card.auraText ? `${card.groveLabel} ${card.auraText}` : card.groveLabel;
    const groveTxt = cutSmall(groveAuraRaw, groveMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `hl.tr.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${groveAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectTree(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(LANTERN_TREE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Tree Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.bloomed ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.bloomed ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Grove + Aura Radius + Focused/Select Action
        g.text(groveTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Aura Summary readout
        g.text(auraTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Elemental Gravity-Vortex Art cards. */
export function halcyonRightPage(v: HalcyonSpreadView): Node[] {
  const w = v.words;
  const vortexes = v.vortexes.slice(0, 4);
  const anyMastered =
    vortexes.some((vx) => vx.mastered) ||
    /^([1-9]\d*)\//.test(v.vortexTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.vortexTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'hl.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.vortexTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('hl.ef.all', 0, 13, 20, w.vortexFilters.all, v.vortexFilter === 'all', 'root.2', () => v.onVortexFilter('all')),
    filterChip('hl.ef.solar', 21, 13, 26, w.vortexFilters.solar, v.vortexFilter === 'solar', 'ember.dk', () => v.onVortexFilter('solar')),
    filterChip('hl.ef.frost', 48, 13, 26, w.vortexFilters.frost, v.vortexFilter === 'frost', 'cyan.dk', () => v.onVortexFilter('frost')),
    filterChip('hl.ef.storm', 75, 13, 27, w.vortexFilters.storm, v.vortexFilter === 'storm', 'arm.dk', () => v.onVortexFilter('storm')),
    filterChip('hl.ef.void', 103, 13, 23, w.vortexFilters.void, v.vortexFilter === 'void', 'violet.dk', () => v.onVortexFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Vortex Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!vortexes.length) {
    right.push(emptyCard('hl.vx.empty', w.emptyVortex));
    return right;
  }

  vortexes.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Vortex Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Well Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Pull Tag Badge
    const tagTxt = cutSmall(card.pullTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const wellMaxW = Math.max(20, tagPillX - 5 - 2);
    const wellTxt = cutSmall(card.wellSummary, wellMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `hl.vx.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.wellSummary} ${card.pullTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectVortex(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CELESTIAL_VORTEX_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Vortex Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Well Summary + Pull Tag Badge
        g.text(wellTxt, 5, 11, accentTextCol, false, SMALL);
        g.fill(tagPillX, 10, tagPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(tagTxt, centreX(tagTxt, tagPillX, tagPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Effect Summary + 4x4 mastery pip
        g.text(effectTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Celestial Lantern-Trees & Elemental Gravity-Vortex Arts spread. */
export function halcyonPages(v: HalcyonSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: halcyonLeftPage(v),
    right: halcyonRightPage(v),
  };
}
