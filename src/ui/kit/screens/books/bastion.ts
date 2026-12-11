// Interactive Citadel Gates & Rift Tears spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const CITADEL_GATE_KEYS = [
  'dawn_triumphal_arch',
  'frost_iron_portcullis',
  'tempest_aether_pylon_gate',
  'nightlord_obsidian_gate',
] as const;
export type CitadelGateKey = (typeof CITADEL_GATE_KEYS)[number];

export const GATE_FILTER_KEYS = ['all', 'unsealed', 'locked'] as const;
export type GateFilterKey = (typeof GATE_FILTER_KEYS)[number];

export const RIFT_TEAR_KEYS = [
  'solar_corona_rent',
  'glacial_mirror_fracture',
  'tempest_void_slipstream',
  'nightlord_destined_fissure',
] as const;
export type RiftTearKey = (typeof RIFT_TEAR_KEYS)[number];

export const RIFT_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type RiftFilterKey = (typeof RIFT_FILTER_KEYS)[number];

export interface CitadelGateCardView {
  readonly id: CitadelGateKey;
  readonly name: string;
  readonly roadLabel: string;
  readonly passageM: number;
  readonly passageText: string;
  readonly craftSummary: string;
  readonly unsealed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface RiftTearCardView {
  readonly id: RiftTearKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly slashLenM: number;
  readonly slashText: string;
  readonly cutTag: string;
  readonly seamSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface BastionWords {
  readonly atlasTab: string;
  readonly dominionTab: string;
  readonly firmamentTab: string;
  readonly bastionTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly gateFilters: Readonly<Record<GateFilterKey, string>>;
  readonly riftFilters: Readonly<Record<RiftFilterKey, string>>;
  readonly emptyGate: string;
  readonly emptyTear: string;
}

export interface BastionSpreadView {
  readonly gateFilter: GateFilterKey;
  readonly gates: readonly CitadelGateCardView[];
  readonly gateShortTally: string;
  readonly gateTally: string;
  readonly selectedGateId: CitadelGateKey | null;
  readonly tearFilter: RiftFilterKey;
  readonly tears: readonly RiftTearCardView[];
  readonly tearTally: string;
  readonly selectedTearId: RiftTearKey | null;
  readonly words: BastionWords;
  onAtlasMode(): void;
  onDominionMode(): void;
  onFirmamentMode(): void;
  onGateFilter(f: GateFilterKey): void;
  onSelectGate(id: CitadelGateKey): void;
  onTearFilter(el: RiftFilterKey): void;
  onSelectTear(id: RiftTearKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const CITADEL_GATE_ICONS: Readonly<Record<CitadelGateKey, PixelMap>> = {
  dawn_triumphal_arch: pixmap({
    rows: [
      '..ywy..',
      '.hoOoh.',
      'hhssshh',
      'hs...sh',
      'hs...sh',
      'ds...sd',
      'dd...dd',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'bs.ico.arch'),
  frost_iron_portcullis: pixmap({
    rows: [
      'c..w..c',
      'ddddddd',
      'dsdsdsd',
      'dcdcddd',
      'dsdsdsd',
      'dsksksd',
      'c.k.k.c',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk', s: 'stone.lt', k: 'stone.dk' },
  }, 'bs.ico.portcullis'),
  tempest_aether_pylon_gate: pixmap({
    rows: [
      '.y...y.',
      'ob.w.bo',
      'dbbbdbd',
      'ou...uo',
      'db...bd',
      'sb...bs',
      'ss...ss',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', u: 'ember.dk', b: 'arm.lt', d: 'arm.dk', s: 'stone.dk' },
  }, 'bs.ico.pylon'),
  nightlord_obsidian_gate: pixmap({
    rows: [
      '..rvr..',
      '.kkvkk.',
      'kkkwkkk',
      'kdv.vdk',
      'kd...dk',
      'kp...pk',
      'pp...pp',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', p: 'stone.pit', w: 'salt' },
  }, 'bs.ico.obsidian'),
};

const RIFT_TEAR_ICONS: Readonly<Record<RiftTearKey, PixelMap>> = {
  solar_corona_rent: pixmap({
    rows: [
      '.....y.',
      '....yw.',
      '...ywo.',
      '..owoa.',
      '.awoy..',
      '.wou...',
      'uu.....',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', a: 'ember', u: 'ember.dk' },
  }, 'bs.ico.rent'),
  glacial_mirror_fracture: pixmap({
    rows: [
      '..c.w..',
      '.cwc.c.',
      'c.w.dc.',
      '.dwwdc.',
      'c.d.wc.',
      '.cd.cd.',
      '..d....',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk' },
  }, 'bs.ico.mirror'),
  tempest_void_slipstream: pixmap({
    rows: [
      '...y.b.',
      '..bwb..',
      '.dbwbd.',
      'bbw.ybd',
      '.dbwbd.',
      '..bdb..',
      '.d.....',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', d: 'arm.dk' },
  }, 'bs.ico.slipstream'),
  nightlord_destined_fissure: pixmap({
    rows: [
      '....rv.',
      '...vkw.',
      '..rkvk.',
      '.vkwwv.',
      '.kdkvr.',
      'vdkk...',
      'dr.....',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'bs.ico.fissure'),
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

/** Resolve the primary focusable node ID on the left page (Citadel Gates). */
export function bastionFocusId(v: BastionSpreadView): string {
  const gates = v.gates.slice(0, 4);
  if (v.selectedGateId && gates.some((gt) => gt.id === v.selectedGateId)) {
    return `bs.gt.${v.selectedGateId}`;
  }
  if (gates.length > 0) return `bs.gt.${gates[0].id}`;
  return `bs.gf.${v.gateFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Rift Tears). */
export function bastionRightFocusId(v: BastionSpreadView): string {
  const tears = v.tears.slice(0, 4);
  if (v.selectedTearId && tears.some((rt) => rt.id === v.selectedTearId)) {
    return `bs.rt.${v.selectedTearId}`;
  }
  if (tears.length > 0) return `bs.rt.${tears[0].id}`;
  return `bs.rf.${v.tearFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, gate filters, and Citadel Gate cards. */
export function bastionLeftPage(v: BastionSpreadView): Node[] {
  const w = v.words;
  const gates = v.gates.slice(0, 4);
  const anyUnsealed =
    gates.some((gt) => gt.unsealed) ||
    /^([1-9]\d*)\//.test(v.gateShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.gateTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('bs.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('bs.tab.dominion', 28, 0, 30, cutSmall(w.dominionTab, 26), false, () => v.onDominionMode()),
    smallPill('bs.tab.firmament', 60, 0, 30, cutSmall(w.firmamentTab, 26), false, () => v.onFirmamentMode()),
    smallPill('bs.tab.bastion', 92, 0, 32, cutSmall(w.bastionTab, 28), true, () => {}, { activeBg: 'violet.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Gate Filter Chips (20 + 2 + 26 + 2 + 32 = 82) + right-aligned short tally
  const shortTxt = cutSmall(v.gateShortTally, 42);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('bs.gf.all', 0, 13, 20, w.gateFilters.all, v.gateFilter === 'all', 'root.2', () => v.onGateFilter('all')),
    filterChip('bs.gf.unsealed', 22, 13, 26, w.gateFilters.unsealed, v.gateFilter === 'unsealed', 'growth.dk', () => v.onGateFilter('unsealed')),
    filterChip('bs.gf.locked', 50, 13, 32, w.gateFilters.locked, v.gateFilter === 'locked', 'ember.dk', () => v.onGateFilter('locked')),
    {
      id: 'bs.left.tally',
      x: 84,
      y: 14,
      w: 42,
      h: 8,
      read: { text: `${w.leftTitle} ${v.gateTally}` },
      paint: (g) => {
        g.text(shortTxt, 42 - shortW, 1, anyUnsealed ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Citadel Gate Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!gates.length) {
    left.push(emptyCard('bs.gt.empty', w.emptyGate));
    return left;
  }

  gates.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Gate Name + right-aligned Status Pill (Open / Locked)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Road Label + Passage Span + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const roadRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const roadMaxW = Math.max(20, roadRightLimit - 14 - 2);
    const roadSpanRaw = card.passageText ? `${card.roadLabel} ${card.passageText}` : card.roadLabel;
    const roadTxt = cutSmall(roadSpanRaw, roadMaxW);

    // Row 3 (y = 19): Craft readout (full 118px width)
    const craftTxt = cutSmall(card.craftSummary, 118);

    left.push({
      id: `bs.gt.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${roadSpanRaw} ${card.craftSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectGate(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CITADEL_GATE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Gate Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.unsealed ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.unsealed ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Road + Passage Span + Focused/Select Action
        g.text(roadTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Craft readout
        g.text(craftTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Rift Tear cards. */
export function bastionRightPage(v: BastionSpreadView): Node[] {
  const w = v.words;
  const tears = v.tears.slice(0, 4);
  const anyMastered =
    tears.some((rt) => rt.mastered) ||
    /^([1-9]\d*)\//.test(v.tearTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.tearTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'bs.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.tearTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('bs.rf.all', 0, 13, 20, w.riftFilters.all, v.tearFilter === 'all', 'root.2', () => v.onTearFilter('all')),
    filterChip('bs.rf.solar', 21, 13, 26, w.riftFilters.solar, v.tearFilter === 'solar', 'ember.dk', () => v.onTearFilter('solar')),
    filterChip('bs.rf.frost', 48, 13, 26, w.riftFilters.frost, v.tearFilter === 'frost', 'cyan.dk', () => v.onTearFilter('frost')),
    filterChip('bs.rf.storm', 75, 13, 27, w.riftFilters.storm, v.tearFilter === 'storm', 'arm.dk', () => v.onTearFilter('storm')),
    filterChip('bs.rf.void', 103, 13, 23, w.riftFilters.void, v.tearFilter === 'void', 'violet.dk', () => v.onTearFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Rift Tear Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!tears.length) {
    right.push(emptyCard('bs.rt.empty', w.emptyTear));
    return right;
  }

  tears.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Tear Name + right-aligned Slash Length Badge (6m / 5.5m / 7m / 7.5m)
    const slashTxt = cutSmall(card.slashText, 24);
    const slashW = measure(slashTxt, SMALL);
    const slashPillW = slashW + 4;
    const slashPillX = PW - 3 - slashPillW;
    const nameMaxW = Math.max(20, slashPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Seam Summary + right-aligned Cut Tag Badge (Solar Cut / Frost Cut / Storm Cut / Void Cut)
    const cutTxt = cutSmall(card.cutTag, 46);
    const cutW = measure(cutTxt, SMALL);
    const cutPillW = cutW + 4;
    const cutPillX = PW - 3 - cutPillW;
    const seamMaxW = Math.max(20, cutPillX - 14 - 3);
    const seamTxt = cutSmall(card.seamSummary, seamMaxW);

    // Row 3 (y = 19): Effect Readout (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `bs.rt.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.slashText} ${card.seamSummary} ${card.cutTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectTear(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(RIFT_TEAR_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Tear Name + Slash Length Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(slashPillX, 1, slashPillW, 7, accentTextCol);
        g.text(slashTxt, centreX(slashTxt, slashPillX, slashPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Seam Summary + Cut Tag Badge
        g.text(seamTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(cutPillX, 10, cutPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(cutTxt, centreX(cutTxt, cutPillX, cutPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Effect Readout + 4x4 mastery pip
        g.text(effectTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Citadel Gates & Rift Tears spread. */
export function bastionPages(v: BastionSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: bastionLeftPage(v),
    right: bastionRightPage(v),
  };
}
