// Interactive Clock-Towers & Astral Binding-Chains spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const CLOCK_TOWER_KEYS = [
  'dawn_horologium_tower',
  'glacial_pendulum_spire',
  'tempest_gearwork_belfry',
  'nightlord_hourglass_monolith',
] as const;
export type ClockTowerKey = (typeof CLOCK_TOWER_KEYS)[number];

export const TOWER_FILTER_KEYS = ['all', 'chiming', 'stilled'] as const;
export type TowerFilterKey = (typeof TOWER_FILTER_KEYS)[number];

export const ASTRAL_CHAIN_KEYS = [
  'solar_oath_shackles',
  'glacial_rime_fetters',
  'tempest_arc_tethers',
  'nightlord_destined_chains',
] as const;
export type AstralChainKey = (typeof ASTRAL_CHAIN_KEYS)[number];

export const CHAIN_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type ChainFilterKey = (typeof CHAIN_FILTER_KEYS)[number];

export interface ClockTowerCardView {
  readonly id: ClockTowerKey;
  readonly name: string;
  readonly plazaLabel: string;
  readonly chimeRadiusM: number;
  readonly chimeText: string;
  readonly craftSummary: string;
  readonly chiming: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface AstralChainCardView {
  readonly id: AstralChainKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly reachM: number;
  readonly reachText: string;
  readonly lockSec: number;
  readonly lockText: string;
  readonly bindTag: string;
  readonly linkSummary: string;
  readonly sealSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ChronicleWords {
  readonly atlasTab: string;
  readonly bastionTab: string;
  readonly wellspringTab: string;
  readonly chronicleTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly towerFilters: Readonly<Record<TowerFilterKey, string>>;
  readonly chainFilters: Readonly<Record<ChainFilterKey, string>>;
  readonly emptyTower: string;
  readonly emptyChain: string;
}

export interface ChronicleSpreadView {
  readonly towerFilter: TowerFilterKey;
  readonly towers: readonly ClockTowerCardView[];
  readonly towerShortTally: string;
  readonly towerTally: string;
  readonly selectedTowerId: ClockTowerKey | null;
  readonly chainFilter: ChainFilterKey;
  readonly chains: readonly AstralChainCardView[];
  readonly chainTally: string;
  readonly selectedChainId: AstralChainKey | null;
  readonly words: ChronicleWords;
  onAtlasMode(): void;
  onBastionMode(): void;
  onWellspringMode(): void;
  onTowerFilter(f: TowerFilterKey): void;
  onSelectTower(id: ClockTowerKey): void;
  onChainFilter(el: ChainFilterKey): void;
  onSelectChain(id: AstralChainKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const CLOCK_TOWER_ICONS: Readonly<Record<ClockTowerKey, PixelMap>> = {
  dawn_horologium_tower: pixmap({
    rows: [
      '...y...',
      '..hwh..',
      '.hyyyh.',
      '.hykyh.',
      '.hyoyh.',
      '.hsssh.',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk', k: 'root.0' },
  }, 'ch.ico.horologium'),
  glacial_pendulum_spire: pixmap({
    rows: [
      '..sss..',
      '.sfkfs.',
      '.s.c.s.',
      '.s.c.s.',
      '.scwcs.',
      '.skdks.',
      '.kkkkk.',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk', s: 'stone.lt', f: 'stone.face', k: 'stone.dk' },
  }, 'ch.ico.pendulum'),
  tempest_gearwork_belfry: pixmap({
    rows: [
      '.o.w.o.',
      'otbBbto',
      '.bBwBb.',
      'dB.w.Bd',
      '.otuto.',
      'o.tBt.o',
      '..uuu..',
    ],
    key: { w: 'salt', b: 'arm.lt', B: 'arm', d: 'arm.dk', o: 'timber.lt', t: 'timber.face', u: 'timber.dk' },
  }, 'ch.ico.gearwork'),
  nightlord_hourglass_monolith: pixmap({
    rows: [
      '.pgggp.',
      '.pvVvp.',
      '..kvk..',
      '...w...',
      '..kVk..',
      '.pvwvp.',
      '.ppppp.',
    ],
    key: { w: 'salt', v: 'violet.lt', V: 'violet.dk', g: 'gilt.dk', k: 'root.0', p: 'stone.pit' },
  }, 'ch.ico.hourglass'),
};

const ASTRAL_CHAIN_ICONS: Readonly<Record<AstralChainKey, PixelMap>> = {
  solar_oath_shackles: pixmap({
    rows: [
      '....yy.',
      '...ywy.',
      '..yoOy.',
      '.ywyO..',
      'yoOy...',
      'ywy....',
      '.uu....',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', u: 'ember.dk' },
  }, 'ch.ico.shackles'),
  glacial_rime_fetters: pixmap({
    rows: [
      '..cwc..',
      '.cw.wc.',
      'c.s.s.c',
      'w..c..w',
      'd.cwc.d',
      '.ddcdd.',
      '..ddd..',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk', s: 'stone.hi' },
  }, 'ch.ico.fetters'),
  tempest_arc_tethers: pixmap({
    rows: [
      '...bw..',
      '..bwy..',
      '.bBt...',
      'dBwyb..',
      '..tBb..',
      '.ywb...',
      '.dd....',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt' },
  }, 'ch.ico.tethers'),
  nightlord_destined_chains: pixmap({
    rows: [
      'y..v..y',
      '.kvkvk.',
      '..vrv..',
      'vkwkwkv',
      '..vrv..',
      '.kVkVk.',
      'y..V..y',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', y: 'ember.lt', k: 'root.0' },
  }, 'ch.ico.chains'),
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

/** Resolve the primary focusable node ID on the left page (Clock-Towers). */
export function chronicleFocusId(v: ChronicleSpreadView): string {
  const towers = v.towers.slice(0, 4);
  if (v.selectedTowerId && towers.some((tw) => tw.id === v.selectedTowerId)) {
    return `ch.tw.${v.selectedTowerId}`;
  }
  if (towers.length > 0) return `ch.tw.${towers[0].id}`;
  return `ch.tf.${v.towerFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Astral Binding-Chains). */
export function chronicleRightFocusId(v: ChronicleSpreadView): string {
  const chains = v.chains.slice(0, 4);
  if (v.selectedChainId && chains.some((cn) => cn.id === v.selectedChainId)) {
    return `ch.cn.${v.selectedChainId}`;
  }
  if (chains.length > 0) return `ch.cn.${chains[0].id}`;
  return `ch.cf.${v.chainFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, tower filters, and Clock-Tower cards. */
export function chronicleLeftPage(v: ChronicleSpreadView): Node[] {
  const w = v.words;
  const towers = v.towers.slice(0, 4);
  const anyChiming =
    towers.some((tw) => tw.chiming) ||
    /^([1-9]\d*)\//.test(v.towerShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.towerTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('ch.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('ch.tab.bastion', 28, 0, 30, cutSmall(w.bastionTab, 26), false, () => v.onBastionMode()),
    smallPill('ch.tab.wellspring', 60, 0, 30, cutSmall(w.wellspringTab, 26), false, () => v.onWellspringMode()),
    smallPill('ch.tab.chronicle', 92, 0, 32, cutSmall(w.chronicleTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Tower Filter Chips (20 + 2 + 34 + 2 + 34 = 92) + right-aligned short tally
  const shortTxt = cutSmall(v.towerShortTally, 32);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('ch.tf.all', 0, 13, 20, w.towerFilters.all, v.towerFilter === 'all', 'root.2', () => v.onTowerFilter('all')),
    filterChip('ch.tf.chiming', 22, 13, 34, w.towerFilters.chiming, v.towerFilter === 'chiming', 'growth.dk', () => v.onTowerFilter('chiming')),
    filterChip('ch.tf.stilled', 58, 13, 34, w.towerFilters.stilled, v.towerFilter === 'stilled', 'ember.dk', () => v.onTowerFilter('stilled')),
    {
      id: 'ch.left.tally',
      x: 94,
      y: 14,
      w: 32,
      h: 8,
      read: { text: `${w.leftTitle} ${v.towerTally}` },
      paint: (g) => {
        g.text(shortTxt, 32 - shortW, 1, anyChiming ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Clock-Tower Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!towers.length) {
    left.push(emptyCard('ch.tw.empty', w.emptyTower));
    return left;
  }

  towers.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Tower Name + right-aligned Status Pill (Chiming / Stilled)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Plaza Label + Chime Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const plazaRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const plazaMaxW = Math.max(20, plazaRightLimit - 14 - 2);
    const plazaChimeRaw = card.chimeText ? `${card.plazaLabel} ${card.chimeText}` : card.plazaLabel;
    const plazaTxt = cutSmall(plazaChimeRaw, plazaMaxW);

    // Row 3 (y = 19): Craft readout (full 118px width)
    const craftTxt = cutSmall(card.craftSummary, 118);

    left.push({
      id: `ch.tw.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${plazaChimeRaw} ${card.craftSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectTower(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CLOCK_TOWER_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Tower Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.chiming ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.chiming ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Plaza + Chime Radius + Focused/Select Action
        g.text(plazaTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Astral Binding-Chain cards. */
export function chronicleRightPage(v: ChronicleSpreadView): Node[] {
  const w = v.words;
  const chains = v.chains.slice(0, 4);
  const anyMastered =
    chains.some((cn) => cn.mastered) ||
    /^([1-9]\d*)\//.test(v.chainTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.chainTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'ch.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.chainTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('ch.cf.all', 0, 13, 20, w.chainFilters.all, v.chainFilter === 'all', 'root.2', () => v.onChainFilter('all')),
    filterChip('ch.cf.solar', 21, 13, 26, w.chainFilters.solar, v.chainFilter === 'solar', 'ember.dk', () => v.onChainFilter('solar')),
    filterChip('ch.cf.frost', 48, 13, 26, w.chainFilters.frost, v.chainFilter === 'frost', 'cyan.dk', () => v.onChainFilter('frost')),
    filterChip('ch.cf.storm', 75, 13, 27, w.chainFilters.storm, v.chainFilter === 'storm', 'arm.dk', () => v.onChainFilter('storm')),
    filterChip('ch.cf.void', 103, 13, 23, w.chainFilters.void, v.chainFilter === 'void', 'violet.dk', () => v.onChainFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Astral Binding-Chain Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!chains.length) {
    right.push(emptyCard('ch.cn.empty', w.emptyChain));
    return right;
  }

  chains.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Chain Name + right-aligned Reach & Lock Badge (e.g. "6m 4s" / "5.5m 4.5s")
    const reachLockRaw = card.lockText ? `${card.reachText} ${card.lockText}` : card.reachText;
    const reachTxt = cutSmall(reachLockRaw, 42);
    const reachW = measure(reachTxt, SMALL);
    const reachPillW = reachW + 4;
    const reachPillX = PW - 3 - reachPillW;
    const nameMaxW = Math.max(20, reachPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Link Summary + right-aligned Bind Tag Badge (Solar Bind / Frost Bind / Storm Bind / Void Bind)
    const bindTxt = cutSmall(card.bindTag, 46);
    const bindW = measure(bindTxt, SMALL);
    const bindPillW = bindW + 4;
    const bindPillX = PW - 3 - bindPillW;
    const linkMaxW = Math.max(20, bindPillX - 14 - 3);
    const linkTxt = cutSmall(card.linkSummary, linkMaxW);

    // Row 3 (y = 19): Seal Readout (112px) + 4x4 mastery pip at (119, 20)
    const sealTxt = cutSmall(card.sealSummary, 112);

    right.push({
      id: `ch.cn.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${reachLockRaw} ${card.linkSummary} ${card.bindTag} ${card.sealSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectChain(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(ASTRAL_CHAIN_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Chain Name + Reach/Lock Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(reachPillX, 1, reachPillW, 7, accentTextCol);
        g.text(reachTxt, centreX(reachTxt, reachPillX, reachPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Link Summary + Bind Tag Badge
        g.text(linkTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(bindPillX, 10, bindPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(bindTxt, centreX(bindTxt, bindPillX, bindPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Seal Readout + 4x4 mastery pip
        g.text(sealTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Clock-Towers & Astral Binding-Chains spread. */
export function chroniclePages(v: ChronicleSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: chronicleLeftPage(v),
    right: chronicleRightPage(v),
  };
}
