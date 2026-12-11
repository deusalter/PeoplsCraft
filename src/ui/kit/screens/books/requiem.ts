// Interactive Grand Citadel War-Monuments & Execution Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const WAR_MONUMENT_KEYS = [
  'dawn_paladin_cenotaph',
  'glacial_vanguard_stele',
  'tempest_valkyrie_obelisk',
  'nightlord_requiem_spire',
] as const;
export type WarMonumentKey = (typeof WAR_MONUMENT_KEYS)[number];

export const MONUMENT_FILTER_KEYS = ['all', 'honored', 'unclaimed'] as const;
export type MonumentFilterKey = (typeof MONUMENT_FILTER_KEYS)[number];

export const EXECUTION_BURST_KEYS = [
  'solar_verdict_cleave',
  'glacial_shatter_judgment',
  'tempest_thunder_verdict',
  'nightlord_destined_end',
] as const;
export type ExecutionBurstKey = (typeof EXECUTION_BURST_KEYS)[number];

export const EXECUTION_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type ExecutionFilterKey = (typeof EXECUTION_FILTER_KEYS)[number];

export interface WarMonumentCardView {
  readonly id: WarMonumentKey;
  readonly name: string;
  readonly courtLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly honored: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ExecutionBurstCardView {
  readonly id: ExecutionBurstKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly verdictTag: string;
  readonly burstSummary: string;
  readonly finisherSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface RequiemWords {
  readonly atlasTab: string;
  readonly wellspringTab: string;
  readonly chronicleTab: string;
  readonly requiemTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly monumentFilters: Readonly<Record<MonumentFilterKey, string>>;
  readonly executionFilters: Readonly<Record<ExecutionFilterKey, string>>;
  readonly emptyMonument: string;
  readonly emptyExecution: string;
}

export interface RequiemSpreadView {
  readonly monumentFilter: MonumentFilterKey;
  readonly monuments: readonly WarMonumentCardView[];
  readonly monumentShortTally: string;
  readonly monumentTally: string;
  readonly selectedMonumentId: WarMonumentKey | null;
  readonly executionFilter: ExecutionFilterKey;
  readonly executions: readonly ExecutionBurstCardView[];
  readonly executionTally: string;
  readonly selectedExecutionId: ExecutionBurstKey | null;
  readonly words: RequiemWords;
  onAtlasMode(): void;
  onWellspringMode(): void;
  onChronicleMode(): void;
  onMonumentFilter(f: MonumentFilterKey): void;
  onSelectMonument(id: WarMonumentKey): void;
  onExecutionFilter(el: ExecutionFilterKey): void;
  onSelectExecution(id: ExecutionBurstKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const WAR_MONUMENT_ICONS: Readonly<Record<WarMonumentKey, PixelMap>> = {
  dawn_paladin_cenotaph: pixmap({
    rows: [
      '...w...',
      '...y...',
      '..oyo..',
      '.yowoy.',
      '..gog..',
      '.hsssh.',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', g: 'gilt.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'rq.ico.cenotaph'),
  glacial_vanguard_stele: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.hscsh.',
      '.scwcs.',
      '.ssCss.',
      '..sCs..',
      '..ddd..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'rq.ico.stele'),
  tempest_valkyrie_obelisk: pixmap({
    rows: [
      '...w...',
      '..oBo..',
      'b.oBo.b',
      '.BbwBb.',
      'd.tBt.d',
      '..utu..',
      '..uuu..',
    ],
    key: { w: 'salt', b: 'arm.lt', B: 'arm', d: 'arm.dk', o: 'timber.lt', t: 'timber.face', u: 'timber.dk' },
  }, 'rq.ico.obelisk'),
  nightlord_requiem_spire: pixmap({
    rows: [
      '.g.r.g.',
      '.gvwvg.',
      '..vkv..',
      '.pVwVp.',
      '..pVp..',
      '.pkvkp.',
      '.ppppp.',
    ],
    key: { w: 'salt', v: 'violet.lt', V: 'violet.dk', r: 'rose.lt', g: 'gilt.dk', k: 'root.0', p: 'stone.pit' },
  }, 'rq.ico.spire'),
};

const EXECUTION_BURST_ICONS: Readonly<Record<ExecutionBurstKey, PixelMap>> = {
  solar_verdict_cleave: pixmap({
    rows: [
      '...y...',
      '...w...',
      '..owo..',
      'yowwwoy',
      '..owo..',
      '..OyO..',
      '..uuu..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', u: 'ember.dk' },
  }, 'rq.ico.verdict'),
  glacial_shatter_judgment: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.csCsc.',
      'wcCwCcw',
      '.csCsc.',
      '..cCc..',
      '...C...',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', s: 'stone.hi' },
  }, 'rq.ico.shatter'),
  tempest_thunder_verdict: pixmap({
    rows: [
      'b..w..b',
      '.b.y.b.',
      '.B.w.B.',
      'dB.y.Bd',
      '.d.w.d.',
      '..bwb..',
      '...d...',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'rq.ico.thunder'),
  nightlord_destined_end: pixmap({
    rows: [
      'y..r..y',
      '.vkVkv.',
      '..rkr..',
      'rkvwvkr',
      '..rkr..',
      '.vkVkv.',
      'y..r..y',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', y: 'ember.lt', k: 'root.0' },
  }, 'rq.ico.end'),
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

/** Resolve the primary focusable node ID on the left page (War-Monuments). */
export function requiemFocusId(v: RequiemSpreadView): string {
  const monuments = v.monuments.slice(0, 4);
  if (v.selectedMonumentId && monuments.some((mn) => mn.id === v.selectedMonumentId)) {
    return `rq.mn.${v.selectedMonumentId}`;
  }
  if (monuments.length > 0) return `rq.mn.${monuments[0].id}`;
  return `rq.mf.${v.monumentFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Execution Arts). */
export function requiemRightFocusId(v: RequiemSpreadView): string {
  const executions = v.executions.slice(0, 4);
  if (v.selectedExecutionId && executions.some((ex) => ex.id === v.selectedExecutionId)) {
    return `rq.ex.${v.selectedExecutionId}`;
  }
  if (executions.length > 0) return `rq.ex.${executions[0].id}`;
  return `rq.ef.${v.executionFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, monument filters, and War-Monument cards. */
export function requiemLeftPage(v: RequiemSpreadView): Node[] {
  const w = v.words;
  const monuments = v.monuments.slice(0, 4);
  const anyHonored =
    monuments.some((mn) => mn.honored) ||
    /^([1-9]\d*)\//.test(v.monumentShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.monumentTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('rq.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('rq.tab.wellspring', 28, 0, 30, cutSmall(w.wellspringTab, 26), false, () => v.onWellspringMode()),
    smallPill('rq.tab.chronicle', 60, 0, 30, cutSmall(w.chronicleTab, 26), false, () => v.onChronicleMode()),
    smallPill('rq.tab.requiem', 92, 0, 32, cutSmall(w.requiemTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Monument Filter Chips (17 + 1 + 34 + 1 + 44 = 97) + right-aligned short tally
  const shortTxt = cutSmall(v.monumentShortTally, 27);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('rq.mf.all', 0, 13, 17, w.monumentFilters.all, v.monumentFilter === 'all', 'root.2', () => v.onMonumentFilter('all')),
    filterChip('rq.mf.honored', 18, 13, 34, w.monumentFilters.honored, v.monumentFilter === 'honored', 'growth.dk', () => v.onMonumentFilter('honored')),
    filterChip('rq.mf.unclaimed', 53, 13, 44, w.monumentFilters.unclaimed, v.monumentFilter === 'unclaimed', 'ember.dk', () => v.onMonumentFilter('unclaimed')),
    {
      id: 'rq.left.tally',
      x: 99,
      y: 14,
      w: 27,
      h: 8,
      read: { text: `${w.leftTitle} ${v.monumentTally}` },
      paint: (g) => {
        g.text(shortTxt, 27 - shortW, 1, anyHonored ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 War-Monument Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!monuments.length) {
    left.push(emptyCard('rq.mn.empty', w.emptyMonument));
    return left;
  }

  monuments.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Monument Name + right-aligned Status Pill (Honored / Unclaimed)
    const statusTxt = cutSmall(card.statusLabel, 42);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Court Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const courtRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const courtMaxW = Math.max(20, courtRightLimit - 14 - 2);
    const courtAuraRaw = card.auraText ? `${card.courtLabel} ${card.auraText}` : card.courtLabel;
    const courtTxt = cutSmall(courtAuraRaw, courtMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `rq.mn.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${courtAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectMonument(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(WAR_MONUMENT_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Monument Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.honored ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.honored ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Court + Aura Radius + Focused/Select Action
        g.text(courtTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Execution Burst cards. */
export function requiemRightPage(v: RequiemSpreadView): Node[] {
  const w = v.words;
  const executions = v.executions.slice(0, 4);
  const anyMastered =
    executions.some((ex) => ex.mastered) ||
    /^([1-9]\d*)\//.test(v.executionTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.executionTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'rq.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.executionTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('rq.ef.all', 0, 13, 20, w.executionFilters.all, v.executionFilter === 'all', 'root.2', () => v.onExecutionFilter('all')),
    filterChip('rq.ef.solar', 21, 13, 26, w.executionFilters.solar, v.executionFilter === 'solar', 'ember.dk', () => v.onExecutionFilter('solar')),
    filterChip('rq.ef.frost', 48, 13, 26, w.executionFilters.frost, v.executionFilter === 'frost', 'cyan.dk', () => v.onExecutionFilter('frost')),
    filterChip('rq.ef.storm', 75, 13, 27, w.executionFilters.storm, v.executionFilter === 'storm', 'arm.dk', () => v.onExecutionFilter('storm')),
    filterChip('rq.ef.void', 103, 13, 23, w.executionFilters.void, v.executionFilter === 'void', 'violet.dk', () => v.onExecutionFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Execution Burst Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!executions.length) {
    right.push(emptyCard('rq.ex.empty', w.emptyExecution));
    return right;
  }

  executions.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Execution Name + right-aligned Radius Badge (e.g. "6.5m", "7.5m")
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Burst Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Verdict Tag Badge
    const verdictTxt = cutSmall(card.verdictTag, 46);
    const verdictW = measure(verdictTxt, SMALL);
    const verdictPillW = verdictW + 4;
    const verdictPillX = PW - 3 - verdictPillW;
    const burstMaxW = Math.max(20, verdictPillX - 5 - 2);
    const burstTxt = cutSmall(card.burstSummary, burstMaxW);

    // Row 3 (y = 19): Finisher Summary (112px) + 4x4 mastery pip at (119, 20)
    const finisherTxt = cutSmall(card.finisherSummary, 112);

    right.push({
      id: `rq.ex.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.burstSummary} ${card.verdictTag} ${card.finisherSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectExecution(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(EXECUTION_BURST_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Execution Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Burst Summary + Verdict Tag Badge
        g.text(burstTxt, 5, 11, accentTextCol, false, SMALL);
        g.fill(verdictPillX, 10, verdictPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(verdictTxt, centreX(verdictTxt, verdictPillX, verdictPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Finisher Summary + 4x4 mastery pip
        g.text(finisherTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the War-Monuments & Execution Arts spread. */
export function requiemPages(v: RequiemSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: requiemLeftPage(v),
    right: requiemRightPage(v),
  };
}
