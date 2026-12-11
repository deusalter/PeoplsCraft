// Interactive Biome Ruins Survey & Dungeon Vault Traps Counterplay spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const BIOME_RUIN_KEYS = [
  'sunstone_aqueduct_arch',
  'glacial_observatory_dome',
  'basalt_forge_monolith',
  'void_spire_obelisk',
] as const;
export type BiomeRuinKey = (typeof BIOME_RUIN_KEYS)[number];

export const DUNGEON_TRAP_KEYS = [
  'swinging_pendulum_arch',
  'ember_brazier_jet',
  'frost_spike_portcullis',
  'eclipse_prism_turret',
] as const;
export type DungeonTrapKey = (typeof DUNGEON_TRAP_KEYS)[number];

export interface BiomeRuinCardView {
  readonly id: BiomeRuinKey;
  readonly name: string;
  readonly bearingTag: string;
  readonly traversalSkill: string;
  readonly rewardHint: string;
  readonly discovered: boolean;
  readonly surveyed: boolean;
  readonly statusLabel: string;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface DungeonTrapCardView {
  readonly id: DungeonTrapKey;
  readonly name: string;
  readonly telegraphCue: string;
  readonly counterEdge: string;
  readonly dangerBadge: string;
  readonly windowText: string;
  readonly pinned: boolean;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface PinnedCounterBannerView {
  readonly headerText: string;
  readonly counterEdge: string;
  readonly dangerBadge: string;
  readonly hasPin: boolean;
  readonly accent: Colour;
}

export interface ExpeditionsWords {
  readonly atlasTab: string;
  readonly reliquaryTab: string;
  readonly grimoireTab: string;
  readonly expeditionsTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
}

export interface ExpeditionsSpreadView {
  readonly ruins: readonly BiomeRuinCardView[];
  readonly ruinsTally: string;
  readonly trackedRuinId: BiomeRuinKey | null;
  readonly traps: readonly DungeonTrapCardView[];
  readonly trapsTally: string;
  readonly pinnedTrapId: DungeonTrapKey | null;
  readonly pinnedBanner: PinnedCounterBannerView;
  readonly words: ExpeditionsWords;
  onAtlasMode(): void;
  onReliquaryMode(): void;
  onGrimoireMode(): void;
  onTrackRuin(id: BiomeRuinKey): void;
  onPinCounter(id: DungeonTrapKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const RUIN_CARD_TOP = 25;
const RUIN_CARD_STEP = 30;
const RUIN_CARD_H = 28;
const TRAP_CARD_TOP = 14;
const TRAP_CARD_STEP = 26;
const TRAP_CARD_H = 24;
const PIN_BANNER_Y = 122;
const PIN_BANNER_H = 23;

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

/** Build the left and right page nodes (each 126 x 148) for the Biome Ruins Survey & Vault Traps Counterplay spread. */
export function expeditionsPages(v: ExpeditionsSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const ruins = v.ruins.slice(0, 4);
  const traps = v.traps.slice(0, 4);
  const anyDiscovered = ruins.some((r) => r.discovered);
  const anyPinned = v.pinnedTrapId !== null || traps.some((t) => t.pinned);

  // ---- Left Page (126 x 148): Biome Ruins Survey ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 32 + 2 + 32 + 2 + 30 = 126)
  const left: Node[] = [
    smallPill('ex.mode.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('ex.mode.reliquary', 28, 0, 32, cutSmall(w.reliquaryTab, 28), false, () => v.onReliquaryMode()),
    smallPill('ex.mode.grimoire', 62, 0, 32, cutSmall(w.grimoireTab, 28), false, () => v.onGrimoireMode()),
    smallPill('ex.mode.expeditions', 96, 0, 30, cutSmall(w.expeditionsTab, 26), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..20 (h = 8): Left Header Bar + 1px divider rule at y = 22
  const ruinsTallyTxt = cutSmall(v.ruinsTally, 56);
  const ruinsTallyW = measure(ruinsTallyTxt, SMALL);
  const leftTitleTxt = cutSmall(w.leftTitle, Math.max(24, PW - ruinsTallyW - 4));
  left.push({
    id: 'ex.left.head',
    x: 0,
    y: 13,
    w: PW,
    h: 8,
    read: { text: `${w.leftTitle} ${v.ruinsTally}` },
    paint: (g) => {
      g.text(leftTitleTxt, 0, 1, 'ink', false, SMALL);
      g.text(ruinsTallyTxt, PW - ruinsTallyW, 1, anyDiscovered ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });
  left.push(rule(22));

  // y = 25..143: 4 Biome Ruin Cards (y = 25 + i * 30, h = 28, w = 126)
  ruins.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - RUIN_CARD_H, RUIN_CARD_TOP + i * RUIN_CARD_STEP);

    // Row 1 (y = 2): Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 44);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Bearing tag + right-aligned Traversal skill
    const skillTxt = cutSmall(card.traversalSkill, 48);
    const skillW = measure(skillTxt, SMALL);
    const bearingMaxW = Math.max(20, PW - 3 - skillW - 3 - 5);
    const bearingTxt = cutSmall(card.bearingTag, bearingMaxW);

    // Row 3 (y = 19): Reward hint + right-aligned Track pill/label
    const trackTxt = cutSmall(card.trackLabel, 38);
    const trackW = measure(trackTxt, SMALL);
    const trackPillW = trackW + 4;
    const trackPillX = PW - 3 - trackPillW;
    const rewardRightEdge = card.tracked ? trackPillX : PW - 3 - trackW;
    const rewardMaxW = Math.max(20, rewardRightEdge - 5 - 3);
    const rewardTxt = cutSmall(card.rewardHint, rewardMaxW);

    const accentTextCol = darkAccent(card.accent);
    const statusBg: Colour = card.surveyed ? 'growth.dk' : card.discovered ? 'arm.dk' : 'clay.sh';
    const statusFg: Colour = card.surveyed || card.discovered ? 'salt' : 'ink.faded';

    left.push({
      id: `ex.ruin.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: RUIN_CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.bearingTag} ${card.traversalSkill} ${card.rewardHint} ${card.statusLabel}`,
        on: card.tracked,
      },
      on: { click: () => v.onTrackRuin(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.tracked ? 'root.0' : 'clay.sh';
        const fill: Colour = card.tracked || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, RUIN_CARD_H, border);
        g.fill(1, 1, PW - 2, RUIN_CARD_H - 2, fill);
        g.fill(1, 1, 2, RUIN_CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Status Pill
        g.text(nameTxt, 5, 2, card.discovered ? 'ink' : 'ink.faded', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, statusBg);
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, statusFg, false, SMALL);

        // Row 2 (y = 11): Bearing tag + Traversal skill
        g.text(bearingTxt, 5, 11, card.discovered ? accentTextCol : 'ink.faded', false, SMALL);
        g.text(skillTxt, PW - 3 - skillW, 11, 'ink', false, SMALL);

        // Row 3 (y = 19): Reward hint + Track pill/text
        g.text(rewardTxt, 5, 19, 'ink.faded', false, SMALL);
        if (card.tracked) {
          g.fill(trackPillX, 18, trackPillW, 7, 'ember.dk');
          g.text(trackTxt, centreX(trackTxt, trackPillX, trackPillW, SMALL), 19, 'salt', false, SMALL);
        } else {
          g.text(trackTxt, PW - 3 - trackW, 19, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // ---- Right Page (126 x 148): Dungeon Vault Traps & Counterplay ----
  // y = 0..11: Page heading (x=0, w=78) + right-aligned traps tally (x=80, y=2, w=46, h=9)
  const trapsTallyTxt = cutSmall(v.trapsTally, 46);
  const trapsTallyW = measure(trapsTallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 78, text: cut(w.rightTitle, 78) }),
    {
      id: 'ex.right.tally',
      x: 80,
      y: 2,
      w: 46,
      h: 9,
      read: { text: v.trapsTally },
      paint: (g) => {
        g.text(trapsTallyTxt, 46 - trapsTallyW, 2, anyPinned ? 'violet.dk' : 'ink.faded', false, SMALL);
      },
    },
  ];

  // y = 14..116: 4 Vault Trap Cards (y = 14 + i * 26, h = 24, w = 126)
  traps.forEach((card, i) => {
    const cy = TRAP_CARD_TOP + i * TRAP_CARD_STEP;
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Name + right-aligned Danger badge pill
    const dangerTxt = cutSmall(card.dangerBadge, 28);
    const dangerW = measure(dangerTxt, SMALL);
    const dangerPillW = dangerW + 4;
    const dangerPillX = PW - 3 - dangerPillW;
    const nameMaxW = Math.max(20, dangerPillX - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 9): Telegraph cue + right-aligned Window text
    const winTxt = cutSmall(card.windowText, 36);
    const winW = measure(winTxt, SMALL);
    const cueMaxW = Math.max(20, PW - 3 - winW - 3 - 5);
    const cueTxt = cutSmall(card.telegraphCue, cueMaxW);

    // Row 3 (y = 16): Counter edge + right-aligned Pin pill/label
    const pinTxt = cutSmall(card.pinLabel, 38);
    const pinW = measure(pinTxt, SMALL);
    const pinPillW = pinW + 4;
    const pinPillX = PW - 3 - pinPillW;
    const edgeRightEdge = card.pinned ? pinPillX : PW - 3 - pinW;
    const edgeMaxW = Math.max(20, edgeRightEdge - 5 - 3);
    const edgeTxt = cutSmall(card.counterEdge, edgeMaxW);

    right.push({
      id: `ex.trap.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: TRAP_CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.telegraphCue} ${card.windowText} ${card.counterEdge} ${card.dangerBadge}`,
        on: card.pinned,
      },
      on: { click: () => v.onPinCounter(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.pinned ? 'root.0' : 'clay.sh';
        const fill: Colour = card.pinned || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, TRAP_CARD_H, border);
        g.fill(1, 1, PW - 2, TRAP_CARD_H - 2, fill);
        g.fill(1, 1, 2, TRAP_CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Danger Badge Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(dangerPillX, 1, dangerPillW, 7, accentTextCol);
        g.text(dangerTxt, centreX(dangerTxt, dangerPillX, dangerPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 9): Telegraph Cue + Window Text
        g.text(cueTxt, 5, 9, accentTextCol, false, SMALL);
        g.text(winTxt, PW - 3 - winW, 9, 'ink', false, SMALL);

        // Row 3 (y = 16): Counter Edge + Pin pill/text
        g.text(edgeTxt, 5, 16, 'ink.faded', false, SMALL);
        if (card.pinned) {
          g.fill(pinPillX, 15, pinPillW, 7, 'violet.dk');
          g.text(pinTxt, centreX(pinTxt, pinPillX, pinPillW, SMALL), 16, 'salt', false, SMALL);
        } else {
          g.text(pinTxt, PW - 3 - pinW, 16, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // y = 119 (h = 1): divider rule
  right.push(rule(119));

  // y = 122..145 (h = 23): Pinned Counterplay Quick-Card Banner
  const banner = v.pinnedBanner;
  const bannerDark = darkAccent(banner.accent);

  if (banner.hasPin) {
    const headTxt = cutSmall(banner.headerText, PW - 8);
    const badgeTxt = cutSmall(banner.dangerBadge, 28);
    const badgeW = measure(badgeTxt, SMALL);
    const badgePillW = badgeW + 4;
    const badgePillX = PW - 3 - badgePillW;
    const edgeMaxW = Math.max(20, badgePillX - 5 - 3);
    const edgeTxt = cutSmall(banner.counterEdge, edgeMaxW);

    right.push({
      id: 'ex.pin.card',
      x: 0,
      y: PIN_BANNER_Y,
      w: PW,
      h: PIN_BANNER_H,
      read: { text: `${banner.headerText} ${banner.counterEdge} ${banner.dangerBadge}` },
      paint: (g) => {
        g.fill(0, 0, PW, PIN_BANNER_H, bannerDark);
        g.fill(1, 1, PW - 2, PIN_BANNER_H - 2, 'clay.lt');
        g.fill(1, 1, 2, PIN_BANNER_H - 2, banner.accent);

        // Row 1 (y = 3): Header text
        g.text(headTxt, 5, 3, bannerDark, false, SMALL);

        // Row 2 (y = 13): Counter edge + right-aligned danger badge pill
        g.text(edgeTxt, 5, 13, 'ink', false, SMALL);
        g.fill(badgePillX, 12, badgePillW, 7, bannerDark);
        g.text(badgeTxt, centreX(badgeTxt, badgePillX, badgePillW, SMALL), 13, 'salt', false, SMALL);
      },
    });
  } else {
    const emptyLines = wrapSmall(banner.headerText, PW - 8, 2);
    right.push({
      id: 'ex.pin.card',
      x: 0,
      y: PIN_BANNER_Y,
      w: PW,
      h: PIN_BANNER_H,
      read: { text: banner.headerText },
      paint: (g) => {
        g.fill(0, 0, PW, PIN_BANNER_H, 'clay.sh');
        g.fill(1, 1, PW - 2, PIN_BANNER_H - 2, 'clay.face');
        if (emptyLines.length === 1) {
          g.text(emptyLines[0], centreX(emptyLines[0], 0, PW, SMALL), 9, 'ink.faded', false, SMALL);
        } else {
          emptyLines.forEach((line, idx) => {
            g.text(line, centreX(line, 0, PW, SMALL), 5 + idx * 8, 'ink.faded', false, SMALL);
          });
        }
      },
    });
  }

  return { left, right };
}
