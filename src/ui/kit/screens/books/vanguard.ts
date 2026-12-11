// Interactive Sky-Ship Docks Network & Blade-Wave Techniques spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SKY_DOCK_KEYS = [
  'harbor_gondola_crane',
  'sky_skiff_mooring',
  'siege_sun_ballista',
  'rift_anchor_winch',
] as const;
export type SkyDockKey = (typeof SKY_DOCK_KEYS)[number];

export const SKY_DOCK_FILTER_KEYS = ['all', 'active', 'unbuilt'] as const;
export type SkyDockFilterKey = (typeof SKY_DOCK_FILTER_KEYS)[number];

export const BLADE_WAVE_KEYS = [
  'solar_dawn_wave',
  'glacial_moonlight_arc',
  'tempest_gale_crescent',
  'nightlord_destined_cleave',
] as const;
export type BladeWaveKey = (typeof BLADE_WAVE_KEYS)[number];

export const WAVE_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type WaveFilterKey = (typeof WAVE_FILTER_KEYS)[number];

export interface SkyDockCardView {
  readonly id: SkyDockKey;
  readonly name: string;
  readonly zoneLabel: string;
  readonly perkSummary: string;
  readonly active: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface BladeWaveCardView {
  readonly id: BladeWaveKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly speedMps: number;
  readonly speedText: string;
  readonly spanM: number;
  readonly spanText: string;
  readonly arcSummary: string;
  readonly counterCue: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface VanguardWords {
  readonly atlasTab: string;
  readonly armoryTab: string;
  readonly horizonTab: string;
  readonly vanguardTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly dockFilters: Readonly<Record<SkyDockFilterKey, string>>;
  readonly waveFilters: Readonly<Record<WaveFilterKey, string>>;
  readonly emptyDock: string;
  readonly emptyWave: string;
}

export interface VanguardSpreadView {
  readonly dockFilter: SkyDockFilterKey;
  readonly docks: readonly SkyDockCardView[];
  readonly dockShortTally: string;
  readonly dockTally: string;
  readonly selectedDockId: SkyDockKey | null;
  readonly waveFilter: WaveFilterKey;
  readonly waves: readonly BladeWaveCardView[];
  readonly waveTally: string;
  readonly selectedWaveId: BladeWaveKey | null;
  readonly words: VanguardWords;
  onAtlasMode(): void;
  onArmoryMode(): void;
  onHorizonMode(): void;
  onDockFilter(f: SkyDockFilterKey): void;
  onSelectDock(id: SkyDockKey): void;
  onWaveFilter(el: WaveFilterKey): void;
  onSelectWave(id: BladeWaveKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SKY_DOCK_ICONS: Readonly<Record<SkyDockKey, PixelMap>> = {
  harbor_gondola_crane: pixmap({
    rows: [
      '.ttttt.',
      '.t..s.t',
      '.t..s..',
      '.t.hhh.',
      '.t.hlh.',
      '.t.ddd.',
      'sssssss',
    ],
    key: { t: 'timber.dk', s: 'stone.dk', h: 'ember.hi', l: 'ember.lt', d: 'ember.dk' },
  }, 'vg.ico.crane'),
  sky_skiff_mooring: pixmap({
    rows: [
      '...w...',
      '..cw...',
      '.ccwc..',
      '..cwc..',
      'hlllllh',
      '.ddddd.',
      '..kkk..',
    ],
    key: { w: 'salt', c: 'cyan.lt', h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', k: 'cyan.dk' },
  }, 'vg.ico.skiff'),
  siege_sun_ballista: pixmap({
    rows: [
      '...w...',
      '.b.h.b.',
      'b..l..b',
      'dwwhwwd',
      '..dld..',
      '..d.d..',
      '.dd.dd.',
    ],
    key: { w: 'salt', h: 'ember.hi', l: 'ember.lt', b: 'arm.lt', d: 'arm.dk' },
  }, 'vg.ico.ballista'),
  rift_anchor_winch: pixmap({
    rows: [
      '.svvvs.',
      '.sddds.',
      '...v...',
      '..dwd..',
      'v..d..v',
      '.v.d.v.',
      '..kvk..',
    ],
    key: { s: 'stone.dk', v: 'violet.lt', d: 'violet.dk', w: 'salt', k: 'root.0' },
  }, 'vg.ico.winch'),
};

const BLADE_WAVE_ICONS: Readonly<Record<BladeWaveKey, PixelMap>> = {
  solar_dawn_wave: pixmap({
    rows: [
      '.h...h.',
      'hl...lh',
      'l.hwh.l',
      'd.www.d',
      '.dlhld.',
      '..ddd..',
      '.......',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt' },
  }, 'vg.ico.dawn'),
  glacial_moonlight_arc: pixmap({
    rows: [
      '....cwc',
      '...cwcd',
      '..cwc.d',
      '.cwc..d',
      'cwc..d.',
      'wc..d..',
      'c......',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'vg.ico.moon'),
  tempest_gale_crescent: pixmap({
    rows: [
      '..bbb..',
      '.bwwwb.',
      'd...bbd',
      '..bbb..',
      '.bwwwb.',
      'd...bbd',
      '..ddd..',
    ],
    key: { b: 'arm.lt', d: 'arm.dk', w: 'salt' },
  }, 'vg.ico.gale'),
  nightlord_destined_cleave: pixmap({
    rows: [
      '..rrrv.',
      '.rwwwvk',
      'r..dvvk',
      '...dvdk',
      '..dv.d.',
      '.rv..k.',
      'r......',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', w: 'salt', k: 'root.0' },
  }, 'vg.ico.scythe'),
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

/** Resolve the primary focusable node ID on the left page (sky-ship docks). */
export function vanguardFocusId(v: VanguardSpreadView): string {
  const docks = v.docks.slice(0, 4);
  if (v.selectedDockId && docks.some((dk) => dk.id === v.selectedDockId)) {
    return `vg.dk.${v.selectedDockId}`;
  }
  if (docks.length > 0) return `vg.dk.${docks[0].id}`;
  return `vg.df.${v.dockFilter}`;
}

/** Resolve the primary focusable node ID on the right page (blade-wave techniques). */
export function vanguardRightFocusId(v: VanguardSpreadView): string {
  const waves = v.waves.slice(0, 4);
  if (v.selectedWaveId && waves.some((wv) => wv.id === v.selectedWaveId)) {
    return `vg.wv.${v.selectedWaveId}`;
  }
  if (waves.length > 0) return `vg.wv.${waves[0].id}`;
  return `vg.wf.${v.waveFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, sky-dock filters, and Sky-Ship Dock cards. */
export function vanguardLeftPage(v: VanguardSpreadView): Node[] {
  const w = v.words;
  const docks = v.docks.slice(0, 4);
  const anyActive =
    docks.some((dk) => dk.active) ||
    /^([1-9]\d*)\//.test(v.dockShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.dockTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 34 + 2 + 30 = 126)
  const left: Node[] = [
    smallPill('vg.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('vg.tab.armory', 28, 0, 30, cutSmall(w.armoryTab, 26), false, () => v.onArmoryMode()),
    smallPill('vg.tab.horizon', 60, 0, 34, cutSmall(w.horizonTab, 30), false, () => v.onHorizonMode()),
    smallPill('vg.tab.vanguard', 96, 0, 30, cutSmall(w.vanguardTab, 26), true, () => {}, { activeBg: 'arm.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Sky-Dock Filter Chips (20 + 2 + 32 + 2 + 26 = 82) + right-aligned short tally
  const shortTxt = cutSmall(v.dockShortTally, 42);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('vg.df.all', 0, 13, 20, w.dockFilters.all, v.dockFilter === 'all', 'root.2', () => v.onDockFilter('all')),
    filterChip('vg.df.active', 22, 13, 32, w.dockFilters.active, v.dockFilter === 'active', 'growth.dk', () => v.onDockFilter('active')),
    filterChip('vg.df.unbuilt', 56, 13, 26, w.dockFilters.unbuilt, v.dockFilter === 'unbuilt', 'ember.dk', () => v.onDockFilter('unbuilt')),
    {
      id: 'vg.left.tally',
      x: 84,
      y: 14,
      w: 42,
      h: 8,
      read: { text: `${w.leftTitle} ${v.dockTally}` },
      paint: (g) => {
        g.text(shortTxt, 42 - shortW, 1, anyActive ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Sky-Dock Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!docks.length) {
    left.push(emptyCard('vg.dk.empty', w.emptyDock));
    return left;
  }

  docks.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Dock Name + right-aligned Status Pill (Active / Plan)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Zone Label + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const zoneRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const zoneMaxW = Math.max(20, zoneRightLimit - 14 - 2);
    const zoneTxt = cutSmall(card.zoneLabel, zoneMaxW);

    // Row 3 (y = 19): Route/siege perk summary (full 118px width)
    const perkTxt = cutSmall(card.perkSummary, 118);

    left.push({
      id: `vg.dk.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${card.zoneLabel} ${card.perkSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectDock(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SKY_DOCK_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Dock Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.active ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.active ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Zone Label + Focused/Select Action
        g.text(zoneTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Route/siege perk readout
        g.text(perkTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Blade-Wave cards. */
export function vanguardRightPage(v: VanguardSpreadView): Node[] {
  const w = v.words;
  const waves = v.waves.slice(0, 4);
  const anyMastered =
    waves.some((wv) => wv.mastered) ||
    /^([1-9]\d*)\//.test(v.waveTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.waveTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'vg.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.waveTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('vg.wf.all', 0, 13, 20, w.waveFilters.all, v.waveFilter === 'all', 'root.2', () => v.onWaveFilter('all')),
    filterChip('vg.wf.solar', 21, 13, 26, w.waveFilters.solar, v.waveFilter === 'solar', 'ember.dk', () => v.onWaveFilter('solar')),
    filterChip('vg.wf.frost', 48, 13, 26, w.waveFilters.frost, v.waveFilter === 'frost', 'cyan.dk', () => v.onWaveFilter('frost')),
    filterChip('vg.wf.storm', 75, 13, 27, w.waveFilters.storm, v.waveFilter === 'storm', 'arm.dk', () => v.onWaveFilter('storm')),
    filterChip('vg.wf.void', 103, 13, 23, w.waveFilters.void, v.waveFilter === 'void', 'violet.dk', () => v.onWaveFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Blade-Wave Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!waves.length) {
    right.push(emptyCard('vg.wv.empty', w.emptyWave));
    return right;
  }

  waves.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Wave Name + right-aligned Speed Pill (22m/s / 20m/s / 26m/s / 24m/s)
    const spdTxt = cutSmall(card.speedText, 30);
    const spdW = measure(spdTxt, SMALL);
    const spdPillW = spdW + 4;
    const spdPillX = PW - 3 - spdPillW;
    const nameMaxW = Math.max(20, spdPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Arc Summary + right-aligned Span Badge (6m / 5m / 7m / 8m)
    const spanTxt = cutSmall(card.spanText, 24);
    const spanW = measure(spanTxt, SMALL);
    const spanPillW = spanW + 4;
    const spanPillX = PW - 3 - spanPillW;
    const arcMaxW = Math.max(20, spanPillX - 14 - 3);
    const arcTxt = cutSmall(card.arcSummary, arcMaxW);

    // Row 3 (y = 19): Counter-Play Cue (112px) + 4x4 mastery pip at (119, 20)
    const cueTxt = cutSmall(card.counterCue, 112);

    right.push({
      id: `vg.wv.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.speedText} ${card.arcSummary} ${card.spanText} ${card.counterCue}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectWave(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(BLADE_WAVE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Wave Name + Speed Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(spdPillX, 1, spdPillW, 7, accentTextCol);
        g.text(spdTxt, centreX(spdTxt, spdPillX, spdPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Arc Summary + Span Badge
        g.text(arcTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(spanPillX, 10, spanPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(spanTxt, centreX(spanTxt, spanPillX, spanPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Counter-Play Cue + 4x4 mastery pip
        g.text(cueTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Sky-Ship Docks & Blade-Wave Techniques spread. */
export function vanguardPages(v: VanguardSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: vanguardLeftPage(v),
    right: vanguardRightPage(v),
  };
}
