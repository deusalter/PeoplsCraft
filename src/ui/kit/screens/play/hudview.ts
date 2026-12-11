// The HUD of section 6 as a pure screen of a view, laid out on the stage: each part keeps its distance from the stage's
// edge, its top or bottom, or its centre line, as the wireframe's third it stands in says. The HUD takes no pointer.
// The mock (play/hud.ts) fills the view from the sample crew; the game from its mirrors (src/ui/play/hud.ts).
import { SMALL, TEXT } from '../../font/face';
import { centreX, clock, measure, rightX } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { Node, Ui } from '../../node';
import type { Colour } from '../../palette';
import type { Surface } from '../../surface';
import { CARRIED_MARKS } from '../../art/hud';
import { PLATE } from '../../art/slab';
import { type HitLook, crosshair, hotbar, paintStrip, pips, strip } from '../../parts/hud';
import { type BossOpts, STATUS_H, TOAST_GAP, TOAST_W, banner, bannerHeight, bannerWidth, bossBar, bossPhaseLabel, heldChip, statusFrame, toast, toastHeight } from '../../parts/notices';
import { CHAT_WRAP, CREW_ROW, type ChatLine, type CompassMark, type Member, READOUT_H, READOUT_W, type ReadoutOpts, chat, compass, crew, nightW, readout } from '../../parts/plates';
import type { WeatherKind } from '../../../../data/weather';

export { bossPhaseLabel };

/** The first boss bar: 4 under the compass's plate, which ends at y 13. */
const BOSS_Y = 18;
/** The most bars under the compass: with a fourth the readout under them reached the crosshair. */
const BARS_MOST = 3;
/** The pickups' column (H9) on a narrow stage: 108 wide, ending 4 from the stage's right edge, above the pips. On a
 *  wider one it runs to 4 right of the hotbar's column, 128 at most. Either way "+3 Oak Log, 15 held" stands whole. */
const FEED_W = 108, FEED_W_MOST = 128;
/** The readout of what is looked at: 6 under the compass's plate, or 4 under the last boss strip while one is up. */
const READOUT_Y = 20;
/** From one status frame to the next: the frame of 18 and 4 clear. */
const STATUS_PITCH = 22;
/** The most status frames; with more, the last says how many are not shown. */
const STATUS_MOST = 5;
/** The height of the Guide's present step on the HUD: one line on a strip of the chat wash. */
export const TRACKER_H = 12;

export interface WorldEventHud {
  id: 'blood_eclipse' | 'solar_flare' | 'astral_convergence';
  name: string;
  /** 0..1 elapsed progress (0 = just started, 1 = finished). */
  progress: number;
  /** Optional remaining seconds for MM:SS countdown readout. */
  remainingSec?: number;
  /** Optional short bonus tag (e.g. "+16% Crit"). */
  tag?: string;
  /** Optional compact wave badge (e.g. "W2/4"). */
  waveTag?: string;
}

export interface WeatherHud {
  kind: Exclude<WeatherKind, 'clear'>;
  label: string;
  shortLabel?: string;
  intensity?: number;
  severe?: boolean;
}

export type CombatCalloutKind = 'parry' | 'dodge' | 'stagger' | 'resonance';

export interface CombatCalloutHud {
  kind: CombatCalloutKind;
  label: string;
  shortLabel?: string;
  /** 0..1 remaining decay fraction. */
  remaining: number;
  /** Combo chain count (>= 1). */
  combo?: number;
}

export interface VictoryCardHud {
  readonly kind: 'boss' | 'trial';
  readonly headerTag: string;
  readonly title: string;
  readonly subtitle: string;
  readonly detailLine: string;
  readonly badge: string;
  readonly gradeLetter?: 'S' | 'A' | 'B' | 'C' | null;
  readonly accent: Colour;
  readonly remaining: number;
}

export interface PinnedCraftHud {
  readonly outKey: string;
  readonly outName: string;
  readonly stationName: string;
  readonly canCraft: boolean;
  readonly metCount: number;
  readonly totalCount: number;
  readonly ingredients: readonly { readonly name: string; readonly have: number; readonly need: number; readonly enough: boolean }[];
  readonly readyLabel: string;
  readonly headerLabel: string;
}

export interface BuffStripBadgeHud {
  readonly id: string;
  readonly tag: string;
  readonly accent: Colour;
  readonly frac: number;
  readonly flashing: boolean;
  readonly timeText: string;
}

export interface BuffStripHud {
  readonly badges: readonly BuffStripBadgeHud[];
  readonly overflow: number;
}

export interface CombatReadyPipHud {
  readonly key: 'parry' | 'flask' | 'mount' | 'echo';
  readonly tag: string;
  readonly keyHint: string;
  readonly state: 'ready' | 'active' | 'cooling' | 'empty' | 'none';
  readonly frac: number;
  readonly badge: string;
  readonly accent: Colour;
  readonly label: string;
}

export interface CombatReadyHud {
  readonly pips: readonly CombatReadyPipHud[];
}

export interface StateFrame { icon: string; good: boolean; seconds: number | null; stacks?: number; accent?: Colour; tag?: string }
export interface ToastView { frame: Colour; icon?: string; title: string; line?: string; slide?: number }
export interface HudBar extends Omit<BossOpts, 'x' | 'y'> {
  /** Active boss phase index (0 = Phase 1, 1 = Phase 2, 2 = Phase 3+). */
  phase?: number;
  /** Total boss phases. */
  phases?: number;
  /** Smoothed boss phase intensity (0..1). */
  rage?: number;
  /** 0..1 stance/posture gauge toward break. */
  posture?: number;
  /** True while posture-broken / riposte window is active. */
  staggered?: boolean;
  /** True for Domain Bosses (b_eclipse, b_tempest, b_glacies, b_ignis, b_void). */
  domain?: boolean;
  /** Optional localized stagger break tag (defaults to 'BREAK'). */
  staggerLabel?: string;
  /** Optional localized tactical phase stage pill (e.g. 'P1', 'P2 FURY', 'P3 AWAKENED'). */
  phaseStageLabel?: string;
}
export interface TrackerProgress { frac: number; act?: number }

export interface HudView {
  hidden: boolean;
  /** A window stands over the HUD: nothing of it is drawn but the washes and the toasts (DIRECTION, the HUD). */
  covered?: boolean;
  /** What the window covers, as last placed: toasts stand only clear of it, and wait while there is no room. */
  cover?: { x: number; y: number; w: number; h: number } | null;
  /** The screen at a fall stands over the HUD: no crosshair under its lines (DIRECTION, the screen at a fall). */
  fallen?: boolean;
  compass: { heading: number; marks: CompassMark[]; night: { n: number; of: number } | null; place?: string; winds?: string[] };
  /** The column under the compass: a great feeder, an older animal, the world event, held great stones. */
  bars: HudBar[];
  /** Active dynamic world event strip (Blood-Eclipse Surge, Solar-Flare Tempest, Astral Convergence). */
  worldEvent?: WorldEventHud | null;
  /** Active non-clear biome weather indicator chip seated beside the compass. */
  weather?: WeatherHud | null;
  /** Active combat feedback callout chip (Parry Clash, Perfect Dodge, Stagger Break, Resonance Burst). */
  combatCallout?: CombatCalloutHud | null;
  /** Boss victory or Crucible trial clear celebration card. */
  victoryCard?: VictoryCardHud | null;
  /** Pinned crafting goal tracker chip seated in the left HUD column. */
  pinnedCraft?: PinnedCraftHud | null;
  /** Active combat buff / flask / aura badge strip seated in the left HUD column. */
  buffStrip?: BuffStripHud | null;
  /** Bottom-left Combat Readiness Strip (Parry, Flask, Mount, Echo). */
  combatReady?: CombatReadyHud | null;
  look: Omit<ReadoutOpts, 'cx' | 'y'> | null;
  /** A line in the readout's place when nothing is looked at: "Click to take control". */
  prompt: string | null;
  /** The site's line, or an older animal's first: under the readout for a while. */
  sight: string | null;
  crew: Member[] | null;
  states: StateFrame[];
  tracker: { step: string; have: string; progress?: TrackerProgress } | null;
  /** The toasts to show, the first oldest: two at most, as room allows. */
  toasts: ToastView[];
  banner: { frame: Colour; title: string; line?: string; colour?: Colour } | null;
  /** Pickups, newest last; `name` is the thing's name inside `text`, the part cut when the line is too wide. */
  /** A pickup: `text` with the count held, `short` without it, given up first when the name would be cut. */
  feed: { text: string; c: Colour; name?: string; short?: string }[];
  saved: string | null;
  chat: ChatLine[] | null;
  /** The chat entry is open along the bottom: the crew list and the prompt make way. */
  entry: boolean;
  hit: HitLook;
  held: { text: string; c: Colour } | null;
  defence: string; lees: string;
  life: { now: number; max: number; mending?: boolean; shake?: boolean };
  hunger: { now: number; max: number };
  arm: { now: number; max: number };
  /** The level over the practice strip; null while the strip is empty. */
  level: string | null;
  practice: number;
  hotbar: { cells: ({ icon: string; n: number } | null)[]; chosen: number; cooling: (number | undefined)[]; keys?: (string | null)[] };
  /** Washes over the whole stage, in quarters: a blow taken (blood), standing in a gate (violet or ember). */
  wash: { blow: 0 | 1 | 2; gate: 0 | 1 | 2 | 3; gold: boolean };
  /** Active mobility, resonance, skill & concerto gauges. */
  mobility?: {
    wing: number | null;
    dash: number | null;
    res?: number | null;
    skill?: number | null;
    skillCd?: number;
    skillCount?: number;
    skillIcon?: string;
    concerto?: number | null;
  } | null;
  /** Marks in the world, already placed on the screen: name tags, pings, floating numbers. */
  marks: Node[];
}

function rightLine(right: number, y: number, text: string, c: Colour, face = TEXT): Node {
  return { x: rightX(text, right, face), y, w: measure(text, face) + 1, h: face.height + 1, read: { text }, paint: (s) => { s.text(text, 0, 0, c, true, face); } };
}

/**
 * A line on a strip of the chat wash 10 tall reaching 2 past its words on each side (the shadow counted), at `x`: the
 * held thing's name and each pickup. In its grade's colour bare on the world, a green name vanished into noon grass
 * and only its shadow read, as a smudge.
 */
export function washedLine(x: number, y: number, text: string, c: Colour, id?: string): Node {
  const w = measure(text) + 1 + 4;
  return { id, x, y, w, h: 10, read: { text }, paint: (s) => { s.wash(0, 0, w, 10, 'root.0', 3); s.text(text, 2, 0, c, true); } };
}

/** The widest the Guide's step stands: its column over the status frames, 323 to 423 on a stage 427 wide. */
export const TRACKER_W = 100;

/**
 * The Guide's present step (H8), right-aligned at `right` and at most TRACKER_W wide: the step mark, the step in salt and
 * the count in `root.4`, on one strip of the chat wash a unit wider than the text all round, with no frame, as chat
 * has. A step longer than the column wraps to a second row, cut there with `…`; the count ends the last row. As one
 * line "Ready a room for a householder" ran 168 wide, over the compass's right end and the boss strip under it.
 */
export function tracker(right: number, y: number, step: string, have: string, progress?: TrackerProgress): Node {
  const c = have ? `  ${have}` : '';
  const one = `{step} ${step}`;
  const room = TRACKER_W - 2, indent = measure('{step} ');
  let rows: string[];
  if (measure(one) + measure(c) <= room) rows = [one];
  else {
    const b = box(one, room - indent, 2);
    rows = b.lines.map((l) => l.text);
    // the count ends the last row: when it does not fit there the row is cut to make room
    if (c && measure(rows[rows.length - 1]) + measure(c) > room) {
      if (rows.length < 2) rows.push('');
      else rows[1] = cut(rows[1], room - indent - measure(c));
    }
  }
  const last = rows.length - 1;
  const w = Math.max(progress ? 40 : 0, ...rows.map((r, i) => (i ? indent : 0) + measure(r) + (i === last ? measure(c) : 0))) + 1;
  const h = rows.length * 10 + (progress ? 5 : 2);
  return {
    id: 'tracker', x: right - w - 1, y, w: w + 2, h, read: { text: have ? `${step} ${have}` : step },
    paint: (s) => {
      s.wash(0, 0, w + 2, h, 'root.0', 3);
      if (progress) s.fill(0, 1, 1, h - 2, 'ember.lt');
      rows.forEach((r, i) => {
        // a wrapped row stands under the step's words, clear of the mark
        const x0 = i ? 1 + indent : 1, x = x0 + s.text(r, x0, 1 + i * 10, 'salt', true);
        if (i === last && c) s.text(c, x, 1 + i * 10, 'root.4', true);
      });
      if (progress) {
        const py = h - 3;
        const act = Math.max(1, Math.min(4, Math.floor(progress.act ?? 1)));
        for (let i = 0; i < 4; i++) {
          const col: Colour = i + 1 < act ? 'growth.lt' : i + 1 === act ? 'ember.hi' : 'root.3';
          s.fill(2 + i * 4, py, 3, 2, col);
        }
        const bx = 20, bw = Math.max(8, w - bx);
        s.fill(bx, py, bw, 2, 'root.2');
        const fw = Math.round(Math.max(0, Math.min(1, progress.frac)) * bw);
        if (fw > 0) {
          s.fill(bx, py, fw, 1, 'ember.lt');
          s.fill(bx, py + 1, fw, 1, 'ember');
        }
      }
    },
  };
}

/** 5 by 5 dual-swap emblem for the Concerto Quick-Swap cap. */
const SWAP_MARK = [
  '.###.',
  '#..##',
  '.....',
  '##..#',
  '.###.',
];

/** Draws a 9 by 9 cut-corner key/emblem badge for the Combat Gauge Strip. */
function paintKeyCap(s: Surface, x: number, y: number, border: Colour, bg: Colour): void {
  s.fill(x + 1, y, 7, 1, 'root.0');
  s.fill(x + 1, y + 8, 7, 1, 'root.0');
  s.fill(x, y + 1, 1, 7, 'root.0');
  s.fill(x + 8, y + 1, 1, 7, 'root.0');
  s.fill(x + 1, y + 1, 7, 7, border);
  s.fill(x + 2, y + 2, 5, 5, bg);
}

/** 7 by 7 bespoke pixel glyphs for the seven active non-clear weather kinds: `#` primary, `+` accent. */
const WEATHER_MARKS: Readonly<Record<WeatherHud['kind'], readonly string[]>> = {
  rain: [
    '..#..+.',
    '.#..+..',
    '#..+..#',
    '..+..#.',
    '.+..#..',
    '...#..+',
    '..#..+.',
  ],
  storm: [
    '+..##..',
    '..##..+',
    '.###...',
    '.#####.',
    '...##..',
    '+.##...',
    '..#...+',
  ],
  blizzard: [
    '...#...',
    '+.#+#.+',
    '..###..',
    '##+#+##',
    '..###..',
    '+.#+#.+',
    '...#...',
  ],
  ashfall: [
    '.#...++',
    '.....+.',
    '...##..',
    '.+.###.',
    '....#..',
    '.##...+',
    '..#....',
  ],
  rift_squall: [
    '..###..',
    '.#...+.',
    '#..##.#',
    '#.#++.#',
    '#.+##..',
    '.+...#.',
    '..###..',
  ],
  dust_squall: [
    '.++++..',
    '####.#.',
    '.....+#',
    '..####.',
    '+++....',
    '.#####.',
    '...+++.',
  ],
  petal_drift: [
    '.##....',
    '#+##...',
    '.##...+',
    '....##.',
    '.+.#+##',
    '....##.',
    '..##...',
  ],
};

const WEATHER_THEMES: Readonly<Record<WeatherHud['kind'], { primary: Colour; accent: Colour; label: Colour }>> = {
  rain: { primary: 'cyan.lt', accent: 'arm.lt', label: 'salt' },
  storm: { primary: 'ember.hi', accent: 'cyan.lt', label: 'ember.hi' },
  blizzard: { primary: 'salt', accent: 'cyan.lt', label: 'cyan.lt' },
  ashfall: { primary: 'ember.lt', accent: 'rose.lt', label: 'ember.lt' },
  rift_squall: { primary: 'violet.lt', accent: 'cyan.lt', label: 'violet.lt' },
  dust_squall: { primary: 'ember.lt', accent: 'clay.lt', label: 'ember.lt' },
  petal_drift: { primary: 'rose.lt', accent: 'salt', label: 'rose.lt' },
};

/** 5 by 5 bespoke micro-emblems for combat callout chips: `#` core, `+` accent rim. */
const COMBAT_CALLOUT_MARKS: Readonly<Record<CombatCalloutKind, readonly string[]>> = {
  parry: [
    '..#..',
    '.+#+#',
    '##+##',
    '.+#+#',
    '..#..',
  ],
  dodge: [
    '..+#.',
    '.+#..',
    '+#...',
    '.+#..',
    '..+#.',
  ],
  stagger: [
    '#...#',
    '.+#+.',
    '..#..',
    '.+#+.',
    '#...#',
  ],
  resonance: [
    '..+..',
    '.###.',
    '+###+',
    '.###.',
    '..+..',
  ],
};

const COMBAT_CALLOUT_THEMES: Readonly<Record<CombatCalloutKind, {
  accentHi: Colour;
  accentMid: Colour;
  markCore: Colour;
  markRim: Colour;
  text: Colour;
  combo: Colour;
  barTop: Colour;
}>> = {
  parry: {
    accentHi: 'ember.hi',
    accentMid: 'ember',
    markCore: 'salt',
    markRim: 'ember.hi',
    text: 'ember.hi',
    combo: 'salt',
    barTop: 'ember.hi',
  },
  dodge: {
    accentHi: 'cyan.lt',
    accentMid: 'arm',
    markCore: 'salt',
    markRim: 'cyan.lt',
    text: 'cyan.lt',
    combo: 'salt',
    barTop: 'cyan.lt',
  },
  stagger: {
    accentHi: 'rose.lt',
    accentMid: 'blood',
    markCore: 'ember.hi',
    markRim: 'rose.lt',
    text: 'rose.lt',
    combo: 'ember.hi',
    barTop: 'rose.lt',
  },
  resonance: {
    accentHi: 'violet.lt',
    accentMid: 'violet.dk',
    markCore: 'cyan.lt',
    markRim: 'violet.lt',
    text: 'violet.lt',
    combo: 'cyan.lt',
    barTop: 'cyan.lt',
  },
};

/**
 * Compact 13px combat callout HUD chip centred on `cx`: cut-corner dark plate, 2px themed left accent bar,
 * 5x5 micro-emblem, crisp SMALL label, optional right-aligned `xN` combo badge, and 1px decaying remaining bar.
 */
export function combatCalloutChip(cx: number, y: number, c: CombatCalloutHud, maxW = 90): Node {
  const theme = COMBAT_CALLOUT_THEMES[c.kind];
  const mark = COMBAT_CALLOUT_MARKS[c.kind];
  const combo = Math.max(1, Math.floor(c.combo ?? 1));
  const comboText = combo > 1 ? `x${combo}` : '';
  const comboW = comboText ? measure(comboText, SMALL) : 0;
  const textX = 12;
  const rightPad = comboText ? 3 + comboW + 3 : 3;
  const availLabel = Math.max(10, maxW - textX - rightPad);
  let text = c.label;
  if (measure(text, SMALL) > availLabel) {
    if (c.shortLabel && measure(c.shortLabel, SMALL) <= availLabel) text = c.shortLabel;
    else text = cut(c.shortLabel ?? c.label, availLabel, SMALL);
  }
  const w = Math.min(maxW, textX + measure(text, SMALL) + rightPad);
  const x = cx - Math.floor(w / 2);
  const rem = Math.max(0, Math.min(1, c.remaining));
  const readText = combo > 1 ? `${c.label} (${combo})` : c.label;

  return {
    id: 'combat-callout',
    x,
    y,
    w,
    h: 13,
    read: { text: readText },
    paint: (s) => {
      // Cut-corner dark plate (h = 13)
      s.fill(1, 0, w - 2, 1, 'root.0');
      s.fill(1, 12, w - 2, 1, 'root.0');
      s.fill(0, 1, 1, 11, 'root.0');
      s.fill(w - 1, 1, 1, 11, 'root.0');
      s.fill(1, 1, w - 2, 11, 'root.1');

      // 2px themed left accent bar with bright upper glint
      s.fill(1, 1, 2, 11, theme.accentMid);
      s.fill(1, 1, 2, 5, theme.accentHi);

      // 5x5 micro-emblem at (5, 3)
      mark.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '#') s.fill(5 + i, 3 + j, 1, 1, theme.markCore);
          else if (ch === '+') s.fill(5 + i, 3 + j, 1, 1, theme.markRim);
        }
      });

      // SMALL label + optional xN combo badge
      s.text(text, textX, 3, theme.text, false, SMALL);
      if (comboText) {
        s.text(comboText, w - 3 - comboW, 3, theme.combo, false, SMALL);
      }

      // 1px decaying remaining bar along y = 11
      const trackW = Math.max(4, w - 6);
      s.fill(4, 11, trackW, 1, 'root.2');
      const fw = Math.round(rem * trackW);
      if (fw > 0) {
        s.fill(4, 11, fw, 1, theme.barTop);
        if (fw > 1 && fw < trackW) s.fill(4 + fw - 1, 11, 1, 1, 'salt');
      }
    },
  };
}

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

/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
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

/**
 * Boss victory / Crucible trial clear celebration card centred on `cx`, `h = 44`:
 * dark root frame with accent inner trim, left 24x28 medal box with grade/tier badge,
 * 4 crisp detail rows on the right, and a 2px decaying progress bar along the bottom.
 */
export function victoryCardNode(cx: number, y: number, w: number, vc: VictoryCardHud): Node {
  const h = 44;
  const x = cx - Math.floor(w / 2);
  const textX = 36;
  const textW = Math.max(24, w - textX - 6);
  const header = cutSmall(vc.headerTag, textW);
  const title = cut(vc.title, textW);
  const sub = cutSmall(vc.subtitle, textW);
  const detail = cutSmall(vc.detailLine, textW);
  const medalRaw = vc.gradeLetter ?? vc.badge;
  const medalUseText = measure(medalRaw) <= 20;
  const medalText = medalUseText ? medalRaw : cutSmall(medalRaw, 20);
  const rem = Math.max(0, Math.min(1, vc.remaining));
  const readText = [vc.headerTag, vc.title, vc.subtitle, vc.detailLine].filter(Boolean).join(' ');

  return {
    id: 'victory-card',
    x,
    y,
    w,
    h,
    read: { text: readText },
    paint: (s) => {
      // Sculpted dark frame: root.0 outer border, 1px vc.accent inner trim, root.1 interior wash
      s.fill(1, 0, w - 2, 1, 'root.0');
      s.fill(1, h - 1, w - 2, 1, 'root.0');
      s.fill(0, 1, 1, h - 2, 'root.0');
      s.fill(w - 1, 1, 1, h - 2, 'root.0');
      s.fill(1, 1, w - 2, h - 2, vc.accent);
      s.fill(2, 2, w - 4, h - 4, 'root.1');

      // Left medal box (w = 24, h = 28 at x = 6, y = 6)
      s.fill(6, 6, 24, 28, 'root.0');
      s.fill(7, 7, 22, 26, 'root.2');
      s.fill(7, 7, 22, 1, vc.accent);
      s.fill(7, 32, 22, 1, vc.accent);
      s.fill(8, 8, 20, 24, 'root.1');
      if (medalUseText) {
        s.text(medalText, centreX(medalText, 6, 24), 15, vc.accent, true);
      } else {
        s.text(medalText, centreX(medalText, 6, 24, SMALL), 17, vc.accent, false, SMALL);
      }

      // Right text block (x = 36 .. w - 6)
      if (header) s.text(header, textX, 4, vc.accent, false, SMALL);
      if (title) s.text(title, textX, 13, 'salt', true);
      if (sub) s.text(sub, textX, 24, 'salt', false, SMALL);
      if (detail) s.text(detail, textX, 32, 'stone.lt', false, SMALL);

      // 2px decay bar along the bottom (y = 40, x = 4, w = w - 8)
      const trackW = Math.max(8, w - 8);
      s.fill(4, 40, trackW, 2, 'root.2');
      const fw = Math.round(trackW * rem);
      if (fw > 0) {
        s.fill(4, 40, fw, 2, vc.accent);
        if (fw > 1 && fw < trackW) s.fill(4 + fw - 1, 40, 1, 2, 'salt');
      }
    },
  };
}

/**
 * Sculpted dark-plate Pinned Craft Tracker chip seated in the left HUD column:
 * adapts cleanly between compact (`w < 84`, h = 28) and full (`w >= 84`, up to h = 38) modes.
 */
export function pinnedCraftChip(
  x: number,
  y: number,
  w: number,
  pin: PinnedCraftHud,
  compact: boolean,
): Node {
  const accent: Colour = pin.canCraft ? 'growth' : 'ember';
  const trim: Colour = pin.canCraft ? 'growth.dk' : 'ember.dk';
  const shownIngs = [...pin.ingredients.filter((i) => !i.enough), ...pin.ingredients.filter((i) => i.enough)].slice(0, 2);
  const h = compact ? 28 : 18 + Math.min(2, shownIngs.length) * 8 + 4;
  const readText = [
    pin.headerLabel,
    pin.outName,
    pin.canCraft ? pin.readyLabel : `${pin.metCount}/${pin.totalCount}`,
    pin.stationName,
  ].filter(Boolean).join(' ');

  if (compact) {
    const row1Text = pin.canCraft
      ? cutSmall(pin.readyLabel, w - 7)
      : cutSmall(`${pin.headerLabel} ${pin.metCount}/${pin.totalCount}`, w - 7);
    const row2Text = cutSmall(pin.outName, w - 7);
    const nextMissing = pin.ingredients.find((ing) => !ing.enough) ?? pin.ingredients[0] ?? null;
    const row3Station = cutSmall(pin.stationName, w - 7);
    const missCnt = nextMissing ? `${nextMissing.have}/${nextMissing.need}` : '';
    const missCntW = missCnt ? measure(missCnt, SMALL) : 0;
    const missName = nextMissing ? cutSmall(nextMissing.name, Math.max(10, w - 7 - missCntW - 2)) : '';

    return {
      id: 'pinned-craft',
      x,
      y,
      w,
      h,
      read: { text: readText },
      paint: (s) => {
        s.fill(0, 0, w, h, 'root.0');
        s.fill(1, 1, w - 2, h - 2, 'root.1');
        s.fill(1, 1, 1, h - 2, accent);
        s.fill(2, 1, w - 3, 1, trim);
        s.fill(2, h - 2, w - 3, 1, 'root.2');

        s.text(row1Text, 4, 3, pin.canCraft ? 'growth.lt' : 'ember.lt', false, SMALL);
        s.text(row2Text, 4, 11, 'salt', false, SMALL);
        if (pin.canCraft || !nextMissing) {
          s.text(row3Station, 4, 19, pin.canCraft ? 'growth.lt' : 'stone.lt', false, SMALL);
        } else {
          s.text(missName, 4, 19, 'stone.lt', false, SMALL);
          s.text(missCnt, w - 3 - missCntW, 19, nextMissing.enough ? 'growth.lt' : 'blood.lt', false, SMALL);
        }
      },
    };
  }

  const readyWord = pin.readyLabel.trim().split(/\s+/)[0] || `${pin.metCount}/${pin.totalCount}`;
  const statusText = pin.canCraft ? cutSmall(readyWord, 30) : `${pin.metCount}/${pin.totalCount}`;
  const statusW = measure(statusText, SMALL);
  const nameText = cutSmall(pin.outName, Math.max(16, w - 7 - statusW - 3));
  const subText = pin.canCraft ? cutSmall(pin.readyLabel, w - 8) : cutSmall(pin.stationName, w - 8);
  const ingRows = shownIngs.map((ing) => {
    const cnt = `${ing.have}/${ing.need}`;
    const cntW = measure(cnt, SMALL);
    const name = cutSmall(ing.name, Math.max(12, w - 7 - cntW - 3));
    return { name, cnt, cntW, enough: ing.enough };
  });

  return {
    id: 'pinned-craft',
    x,
    y,
    w,
    h,
    read: { text: readText },
    paint: (s) => {
      s.fill(0, 0, w, h, 'root.0');
      s.fill(1, 1, w - 2, h - 2, 'root.1');
      s.fill(1, 1, 1, h - 2, accent);
      s.fill(2, 1, w - 3, 1, trim);
      s.fill(2, h - 2, w - 3, 1, 'root.2');

      s.text(nameText, 4, 3, 'salt', false, SMALL);
      s.text(statusText, w - 3 - statusW, 3, pin.canCraft ? 'growth.lt' : 'ember.lt', false, SMALL);
      s.text(subText, 4, 11, pin.canCraft ? 'growth.lt' : 'stone.lt', false, SMALL);
      ingRows.forEach((ir, i) => {
        const ry = 20 + i * 8;
        s.text(ir.name, 4, ry, ir.enough ? 'stone.lt' : 'salt', false, SMALL);
        s.text(ir.cnt, w - 3 - ir.cntW, ry, ir.enough ? 'growth.lt' : 'blood.lt', false, SMALL);
      });
    },
  };
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

/**
 * Compact active combat buff / flask / aura / mobility / charm badge strip seated in the left HUD lane.
 * Uses 28x13 badges in up to 2 rows (2..4 columns depending on lane width) with a 2px bottom countdown bar
 * and a pulsing blood.lt rim when a timed buff is expiring (< 5s).
 */
export function buffStripNode(
  x: number,
  y: number,
  maxW: number,
  strip: BuffStripHud,
  t = 0,
): Node | null {
  if (!strip.badges.length && strip.overflow <= 0) return null;
  const bw = 28;
  const bh = 13;
  const gap = 2;
  const cols = Math.max(2, Math.floor((maxW + gap) / (bw + gap)));
  const maxShown = cols * 2;
  const baseOverflow = Math.max(0, Math.trunc(strip.overflow));
  const needsOverflow = strip.badges.length > maxShown || baseOverflow > 0;
  let shown: readonly BuffStripBadgeHud[];
  let extra = 0;
  if (needsOverflow) {
    if (strip.badges.length >= maxShown) {
      shown = strip.badges.slice(0, maxShown - 1);
      extra = (strip.badges.length - (maxShown - 1)) + baseOverflow;
    } else {
      shown = strip.badges;
      extra = baseOverflow;
    }
  } else {
    shown = strip.badges;
  }
  const slotCount = shown.length + (extra > 0 ? 1 : 0);
  if (slotCount <= 0) return null;
  const usedCols = Math.min(cols, slotCount);
  const rows = Math.ceil(slotCount / cols);
  const w = usedCols * bw + Math.max(0, usedCols - 1) * gap;
  const h = rows * bh + Math.max(0, rows - 1) * gap;
  const overflowTag = extra > 0 ? `+${extra}` : '';
  const hasFlashing = shown.some((b) => b.flashing);
  const readText = [
    ...shown.map((b) => (b.timeText ? `${b.tag} ${b.timeText}` : b.tag)),
    ...(overflowTag ? [overflowTag] : []),
  ].join(' ');

  return {
    id: 'buff-strip',
    x,
    y,
    w,
    h,
    anim: hasFlashing || undefined,
    read: { text: readText },
    paint: (s, live) => {
      const now = live.t > 0 ? live.t : t;
      const flashOn = Math.floor(now * 4) % 2 === 0;
      const barW = bw - 5;
      shown.forEach((b, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const bx = col * (bw + gap);
        const by = row * (bh + gap);
        const border: Colour = b.flashing && flashOn ? 'blood.lt' : 'root.0';
        s.fill(bx, by, bw, 1, border);
        s.fill(bx, by + bh - 1, bw, 1, border);
        s.fill(bx, by + 1, 1, bh - 2, border);
        s.fill(bx + bw - 1, by + 1, 1, bh - 2, border);
        s.fill(bx + 1, by + 1, bw - 2, bh - 2, 'root.1');
        s.fill(bx + 1, by + 1, 2, bh - 2, b.accent);

        const tag = cutSmall(b.tag, 22);
        if (tag) s.text(tag, bx + 4, by + 2, 'salt', false, SMALL);

        s.fill(bx + 3, by + 10, barW, 2, 'root.2');
        const fw = Math.round(barW * clamp01(b.frac));
        if (fw > 0) s.fill(bx + 3, by + 10, fw, 2, b.flashing ? 'blood.lt' : b.accent);
      });

      if (extra > 0) {
        const idx = shown.length;
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const bx = col * (bw + gap);
        const by = row * (bh + gap);
        s.fill(bx, by, bw, 1, 'root.0');
        s.fill(bx, by + bh - 1, bw, 1, 'root.0');
        s.fill(bx, by + 1, 1, bh - 2, 'root.0');
        s.fill(bx + bw - 1, by + 1, 1, bh - 2, 'root.0');
        s.fill(bx + 1, by + 1, bw - 2, bh - 2, 'root.1');
        s.fill(bx + 1, by + 1, 2, bh - 2, 'root.4');
        const tag = cutSmall(overflowTag, 22);
        s.text(tag, centreX(tag, bx + 3, bw - 4, SMALL), by + 3, 'salt', false, SMALL);
        s.fill(bx + 3, by + 10, barW, 2, 'root.2');
      }
    },
  };
}

/**
 * Compact bottom-left Combat Readiness Strip (Parry, Flask, Mount, Echo):
 * - Compact 2x2 grid (`compact === true`, 59x17) for 320x240 narrow stages.
 * - Wide 1x4 horizontal row (`compact === false`, up to 118x14) for 400+ stages.
 */
export function combatReadyStrip(
  x: number,
  y: number,
  w: number,
  cr: CombatReadyHud,
  compact: boolean,
): Node {
  const pipsList = cr.pips.slice(0, 4);
  const count = pipsList.length;
  const readText = pipsList.map((p) => (p.badge ? `${p.tag} ${p.badge}` : p.tag)).join(' ');
  const anyActive = pipsList.some((p) => p.state === 'active');

  if (compact) {
    const pipW = 29;
    const pipH = 8;
    const gap = 1;
    const cols = 2;
    const usedCols = Math.min(cols, Math.max(1, count));
    const rows = Math.max(1, Math.ceil(count / cols));
    const totalW = usedCols * pipW + Math.max(0, usedCols - 1) * gap;
    const totalH = rows * pipH + Math.max(0, rows - 1) * gap;
    return {
      id: 'combat-ready',
      x,
      y,
      w: totalW,
      h: totalH,
      anim: anyActive || undefined,
      read: { text: readText },
      paint: (s) => {
        const barW = pipW - 3;
        pipsList.forEach((p, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const bx = col * (pipW + gap);
          const by = row * (pipH + gap);
          const isReady = p.state === 'ready' || p.state === 'active';
          const leftAccent: Colour = isReady ? p.accent : p.state === 'cooling' ? 'root.4' : 'root.3';
          const tagCol: Colour =
            p.state === 'active'
              ? p.accent
              : p.state === 'ready'
                ? 'salt'
                : p.state === 'cooling'
                  ? 'stone.lt'
                  : 'root.4';
          const badgeCol: Colour =
            p.state === 'active'
              ? 'salt'
              : p.state === 'ready'
                ? p.accent
                : p.state === 'cooling'
                  ? 'ember.lt'
                  : p.state === 'empty'
                    ? 'blood.lt'
                    : 'root.3';

          s.fill(bx, by, pipW, 1, 'root.0');
          s.fill(bx, by + pipH - 1, pipW, 1, 'root.0');
          s.fill(bx, by + 1, 1, pipH - 2, 'root.0');
          s.fill(bx + pipW - 1, by + 1, 1, pipH - 2, 'root.0');
          s.fill(bx + 1, by + 1, pipW - 2, pipH - 2, 'root.1');
          s.fill(bx + 1, by + 1, 1, pipH - 2, leftAccent);

          const tag = cutSmall(p.tag, 15);
          const tagW = tag ? measure(tag, SMALL) : 0;
          if (tag) s.text(tag, bx + 3, by + 1, tagCol, false, SMALL);

          const badgeRoom = Math.max(4, pipW - 2 - (3 + tagW + 1));
          const badge = cutSmall(p.badge, badgeRoom);
          if (badge) {
            const bw = measure(badge, SMALL);
            s.text(badge, bx + pipW - 2 - bw, by + 1, badgeCol, false, SMALL);
          }

          s.fill(bx + 2, by + 6, barW, 1, 'root.2');
          const fw = Math.round(barW * clamp01(p.frac));
          if (fw > 0) {
            const barCol: Colour = p.state === 'empty' ? 'blood.dk' : p.state === 'none' ? 'root.3' : p.accent;
            s.fill(bx + 2, by + 6, fw, 1, barCol);
          }
        });
      },
    };
  }

  const gap = 2;
  const pipW = Math.min(28, Math.max(20, Math.floor((w - gap * Math.max(0, count - 1)) / Math.max(1, count))));
  const pipH = 14;
  const totalW = count * pipW + Math.max(0, count - 1) * gap;
  return {
    id: 'combat-ready',
    x,
    y,
    w: totalW,
    h: pipH,
    anim: anyActive || undefined,
    read: { text: readText },
    paint: (s) => {
      const barW = pipW - 3;
      pipsList.forEach((p, idx) => {
        const bx = idx * (pipW + gap);
        const isReady = p.state === 'ready' || p.state === 'active';
        const topTrim: Colour = p.state === 'active' ? p.accent : 'root.0';
        const leftAccent: Colour = isReady ? p.accent : p.state === 'cooling' ? 'root.4' : 'root.2';
        const tagCol: Colour =
          p.state === 'active'
            ? p.accent
            : p.state === 'ready'
              ? 'salt'
              : p.state === 'cooling'
                ? 'stone.lt'
                : 'root.4';
        const badgeCol: Colour =
          p.state === 'active'
            ? 'salt'
            : p.state === 'ready'
              ? p.accent
              : p.state === 'cooling'
                ? 'ember.lt'
                : p.state === 'empty'
                  ? 'blood.lt'
                  : 'root.3';

        // Sculpted cut-corner dark plate (h = 14)
        s.fill(bx + 1, 0, pipW - 2, 1, topTrim);
        s.fill(bx + 1, 13, pipW - 2, 1, 'root.0');
        s.fill(bx, 1, 1, 12, 'root.0');
        s.fill(bx + pipW - 1, 1, 1, 12, 'root.0');
        s.fill(bx + 1, 1, pipW - 2, 12, 'root.1');
        s.fill(bx + 1, 1, 1, 12, leftAccent);

        const innerW = pipW - 3;
        const tag = cutSmall(p.tag, innerW);
        if (tag) s.text(tag, centreX(tag, bx + 2, innerW, SMALL), 1, tagCol, false, SMALL);

        const badge = cutSmall(p.badge, innerW);
        if (badge) s.text(badge, centreX(badge, bx + 2, innerW, SMALL), 7, badgeCol, false, SMALL);

        s.fill(bx + 2, 12, barW, 1, 'root.2');
        const fw = Math.round(barW * clamp01(p.frac));
        if (fw > 0) {
          const barCol: Colour = p.state === 'empty' ? 'blood.dk' : p.state === 'none' ? 'root.3' : p.accent;
          s.fill(bx + 2, 12, fw, 1, barCol);
        }
      });
    },
  };
}

/**
 * Compact 12px dark-plate weather chip seated beside the compass strip: 7x7 weather glyph + optional SMALL label
 * (`full`, `short`, or `icon`-only) with a subtle themed accent glint during severe weather.
 */
export function weatherChip(
  x: number,
  y: number,
  w: WeatherHud,
  mode: 'full' | 'short' | 'icon' = 'full',
  attach?: 'left' | 'right',
): Node {
  const theme = WEATHER_THEMES[w.kind];
  const mark = WEATHER_MARKS[w.kind];
  const text = mode === 'icon' ? '' : mode === 'short' ? (w.shortLabel ?? w.label) : w.label;
  const width = mode === 'icon' ? 13 : 3 + 7 + 2 + measure(text, SMALL) + 3;
  return {
    id: 'weather',
    x,
    y,
    w: width,
    h: 12,
    read: { text: w.label },
    paint: (s) => {
      s.nine(PLATE, 0, 0, width, 12);
      if (attach === 'left') s.fill(0, 0, 1, 12, 'root.0');
      else if (attach === 'right') s.fill(width - 1, 0, 1, 12, 'root.0');
      if (w.severe) {
        s.fill(1, 1, 1, 10, theme.primary);
        s.fill(1, 1, Math.min(width - 2, 6), 1, theme.primary);
      }
      mark.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '#') s.fill(3 + i, 2 + j, 1, 1, theme.primary);
          else if (ch === '+') s.fill(3 + i, 2 + j, 1, 1, theme.accent);
        }
      });
      if (text) s.text(text, 12, 3, w.severe ? theme.label : 'salt', false, SMALL);
    },
  };
}

/** 5 by 5 celestial micro-emblems for dynamic world events: `#` bright core, `+` accent rim. */
const WORLD_EVENT_MARKS: Record<WorldEventHud['id'], readonly string[]> = {
  blood_eclipse: [
    '.###.',
    '##+..',
    '#+...',
    '##+..',
    '.###.',
  ],
  solar_flare: [
    '+.#.+',
    '.###.',
    '#####',
    '.###.',
    '+.#.+',
  ],
  astral_convergence: [
    '..+..',
    '.+#+.',
    '+#.#+',
    '.+#+.',
    '..+..',
  ],
};

const WORLD_EVENT_THEMES: Record<WorldEventHud['id'], {
  accentHi: Colour;
  accentMid: Colour;
  barTop: Colour;
  barBot: Colour;
  markCore: Colour;
  markRim: Colour;
  timeCol: Colour;
}> = {
  blood_eclipse: {
    accentHi: 'rose.lt',
    accentMid: 'blood.lt',
    barTop: 'rose.lt',
    barBot: 'blood',
    markCore: 'blood.lt',
    markRim: 'rose.lt',
    timeCol: 'rose.lt',
  },
  solar_flare: {
    accentHi: 'ember.hi',
    accentMid: 'ember.lt',
    barTop: 'ember.hi',
    barBot: 'ember',
    markCore: 'ember.hi',
    markRim: 'ember.lt',
    timeCol: 'ember.hi',
  },
  astral_convergence: {
    accentHi: 'cyan.lt',
    accentMid: 'violet.lt',
    barTop: 'cyan.lt',
    barBot: 'violet.dk',
    markCore: 'cyan.lt',
    markRim: 'violet.lt',
    timeCol: 'cyan.lt',
  },
};

/**
 * Active Dynamic World Event HUD strip: crisp dark plate (`root.0` border, `root.1` fill), 2px themed left accent bar,
 * 5x5 celestial micro-emblem, compact event title + right-aligned `MM:SS` countdown timer, and sleek remaining progress bar.
 */
export function worldEventStrip(x: number, y: number, w: number, ev: WorldEventHud, h = 19): Node {
  const theme = WORLD_EVENT_THEMES[ev.id];
  const mark = WORLD_EVENT_MARKS[ev.id];
  const timeText = ev.remainingSec !== undefined ? clock(ev.remainingSec) : '';
  const waveText = ev.waveTag ? cutSmall(ev.waveTag, 32) : '';
  const readText = [ev.name, waveText, timeText, ev.tag ?? ''].filter(Boolean).join(' ');
  const rem = Math.max(0, Math.min(1, 1 - ev.progress));
  return {
    id: 'world-event',
    x,
    y,
    w,
    h,
    read: { text: readText },
    paint: (s) => {
      // Cut-corner dark plate
      s.fill(1, 0, w - 2, 1, 'root.0');
      s.fill(1, h - 1, w - 2, 1, 'root.0');
      s.fill(0, 1, 1, h - 2, 'root.0');
      s.fill(w - 1, 1, 1, h - 2, 'root.0');
      s.fill(1, 1, w - 2, h - 2, 'root.1');

      // 2px themed left accent bar with bright upper glint
      s.fill(1, 1, 2, h - 2, theme.accentMid);
      s.fill(1, 1, 2, Math.min(4, Math.floor((h - 2) / 2)), theme.accentHi);

      // 5x5 celestial micro-emblem
      const markY = h <= 18 ? 3 : 4;
      mark.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '#') s.fill(5 + i, markY + j, 1, 1, theme.markCore);
          else if (ch === '+') s.fill(5 + i, markY + j, 1, 1, theme.markRim);
        }
      });

      // Top row: right-aligned MM:SS timer (SMALL) + optional wave pill + cleanly truncated event title (TEXT)
      const titleX = 12;
      const titleY = h <= 18 ? 1 : 2;
      const timeY = h <= 18 ? 3 : 4;
      const timeW = timeText ? measure(timeText, SMALL) : 0;
      const timeX = timeText ? w - 3 - timeW : w - 3;
      if (timeText) s.text(timeText, timeX, timeY, theme.timeCol, false, SMALL);

      const rightBound = timeText ? timeX - 4 : w - 3;
      const wavePillW = waveText ? measure(waveText, SMALL) + 4 : 0;
      const showWave = Boolean(waveText) && rightBound - wavePillW - 4 - titleX >= 36;
      const titleRight = showWave ? rightBound - wavePillW - 4 : rightBound;
      const maxTitleW = Math.max(12, titleRight - titleX);
      const title = cut(ev.name, maxTitleW);
      s.text(title, titleX, titleY, 'salt', true);

      if (showWave) {
        const pillX = rightBound - wavePillW;
        const pillY = h <= 18 ? 2 : 3;
        s.fill(pillX, pillY, wavePillW, 7, 'root.0');
        s.fill(pillX + 1, pillY + 1, wavePillW - 2, 5, 'root.2');
        s.text(waveText, pillX + 2, pillY + 1, theme.accentHi, false, SMALL);
      } else if (ev.tag && timeText) {
        // When no wave badge is shown and extra horizontal width is available, show optional short bonus tag clear of title & timer
        const tagClean = cutSmall(ev.tag, 48);
        const tagW = measure(tagClean, SMALL);
        const titleEnd = titleX + measure(title);
        const tagX = timeX - 5 - tagW;
        if (tagClean && tagX >= titleEnd + 5) {
          s.text(tagClean, tagX, timeY, 'root.4', false, SMALL);
        }
      }

      // Bottom row: sleek themed remaining duration progress bar with bright leading pip
      const barX = 5;
      const barY = h - 6;
      const barW = Math.max(12, w - 8);
      s.fill(barX, barY, barW, 4, 'root.0');
      const innerW = barW - 2;
      s.fill(barX + 1, barY + 1, innerW, 2, 'root.2');
      const fw = Math.round(rem * innerW);
      if (fw > 0) {
        s.fill(barX + 1, barY + 1, fw, 1, theme.barTop);
        s.fill(barX + 1, barY + 2, fw, 1, theme.barBot);
        if (fw > 1 && fw < innerW) s.fill(barX + fw, barY + 1, 1, 2, 'salt');
      }
    },
  };
}

/**
 * Boss bar wrapper that keeps the kit's 182-wide bossBar contract intact while layering crisp phase-threshold
 * notches, animated Phase 2+ rim, and optional Posture / Stagger Break sub-bar (y = 22..26, height 27).
 */
function bossNode(b: HudBar, x: number, y: number, id: string): Node {
  const base = bossBar({ ...b, x, y });
  if (b.event || b.elder) return { ...base, id, read: { text: b.name } };
  const phase = b.phase ?? 0;
  const rage = b.rage ?? 0;
  const enraged = rage > 0.05 || phase >= 1;
  const fierce = phase >= 2 || rage >= 0.85;
  const hasPosture = b.posture !== undefined || !!b.staggered;
  const stageText = b.phaseStageLabel ? cutSmall(b.phaseStageLabel, 64) : '';
  const showPhaseStage = hasPosture && Boolean(stageText);
  const staggerTag = b.staggerLabel ? cutSmall(b.staggerLabel, 48) : '';
  const phaseNum = (b.phases ?? 0) >= 2 ? bossPhaseLabel(phase, b.phases!) : '';
  const readText = [
    b.name,
    phaseNum,
    stageText && stageText !== phaseNum ? stageText : '',
    b.staggered ? staggerTag : '',
  ].filter(Boolean).join(' ');
  return {
    ...base,
    h: showPhaseStage ? 29 : hasPosture ? 27 : 22,
    id,
    anim: enraged || !!b.staggered || (hasPosture && (b.posture ?? 0) >= 0.85) || undefined,
    read: { text: readText },
    paint: (s, live) => {
      base.paint?.(s, live);
      const fillW = Math.round(Math.max(0, Math.min(1, b.f)) * 180);
      if (enraged) {
        const pulse = Math.sin(live.t * (fierce ? 6.5 : 3.8)) * 0.5 + 0.5;
        const hi: Colour = fierce ? (pulse > 0.5 ? 'ember.hi' : 'blood.lt') : (pulse > 0.5 ? 'ember.hi' : 'ember.lt');
        const mid: Colour = fierce ? (pulse > 0.45 ? 'blood.lt' : 'ember') : (pulse > 0.45 ? 'ember.lt' : 'ember');
        const dim: Colour = fierce ? 'blood.dk' : 'ember.dk';
        if (fillW > 0) {
          s.fill(1, 12, fillW, 1, mid);
          s.fill(1, 20, fillW, 1, mid);
        }
        if (fillW < 180) {
          s.fill(1 + fillW, 12, 180 - fillW, 1, dim);
          s.fill(1 + fillW, 20, 180 - fillW, 1, dim);
        }
        s.fill(0, 13, 1, 7, hi);
        s.fill(181, 13, 1, 7, fierce ? hi : dim);
        s.fill(1, 12, 2, 1, hi);
        s.fill(1, 20, 2, 1, hi);
        s.fill(179, 12, 2, 1, hi);
        s.fill(179, 20, 2, 1, hi);
        if (fillW > 1 && fillW < 180) s.fill(fillW, 14, 1, 5, pulse > 0.5 ? 'salt' : 'ember.hi');
      }
      for (const m of b.marks ?? []) {
        const mx = Math.max(2, Math.min(179, 1 + Math.round(m * 180)));
        if (b.f <= m + 0.001) {
          s.fill(mx, 12, 1, 1, 'blood.lt');
          s.fill(mx, 14, 1, 5, 'root.3');
          s.fill(mx, 20, 1, 1, 'blood.lt');
        } else {
          s.fill(mx - 1, 12, 3, 1, 'root.0');
          s.fill(mx, 12, 1, 1, 'ember.hi');
          s.fill(mx, 13, 1, 1, 'salt');
          s.fill(mx, 14, 1, 5, 'ember.hi');
          s.fill(mx, 19, 1, 1, 'salt');
          s.fill(mx - 1, 20, 3, 1, 'root.0');
          s.fill(mx, 20, 1, 1, 'ember.hi');
        }
      }
      if (hasPosture) {
        const p = Math.max(0, Math.min(1, b.staggered ? 1 : (b.posture ?? 0)));
        const pulse = Math.sin(live.t * 8.5) * 0.5 + 0.5;
        const borderCol: Colour = b.staggered ? (pulse > 0.5 ? 'salt' : 'ember.hi') : 'root.0';

        let top: Colour, mid: Colour, bot: Colour;
        if (b.staggered) {
          top = pulse > 0.5 ? 'salt' : 'ember.hi';
          mid = pulse > 0.5 ? 'ember.hi' : 'ember.lt';
          bot = 'ember';
        } else if (p >= 0.75) {
          top = p >= 0.85 && pulse > 0.5 ? 'salt' : 'ember.hi';
          mid = 'ember.hi';
          bot = 'ember.lt';
        } else if (b.domain) {
          top = 'cyan.lt';
          mid = 'violet.lt';
          bot = 'violet.dk';
        } else {
          top = 'ember.hi';
          mid = 'ember.lt';
          bot = 'ember';
        }

        if (showPhaseStage) {
          // Phase Stage + Posture Tactical Row (y = 22..28, strictly within h = 29)
          const stageCol: Colour = phase >= 2 || (b.domain && phase >= 1)
            ? 'violet.lt'
            : phase >= 1
              ? 'blood.lt'
              : 'ember.hi';
          const stageBarCol: Colour = phase >= 2 || (b.domain && phase >= 1)
            ? 'violet.dk'
            : phase >= 1
              ? 'blood.dk'
              : 'ember.dk';
          const stageW = measure(stageText, SMALL);
          const phaseW = Math.min(76, Math.max(18, stageW + 8));
          // Left dark-framed phase pill (x = 0..phaseW - 1, y = 22..28)
          s.fill(1, 22, phaseW - 2, 1, 'root.0');
          s.fill(1, 28, phaseW - 2, 1, 'root.0');
          s.fill(0, 23, 1, 5, 'root.0');
          s.fill(phaseW - 1, 23, 1, 5, 'root.0');
          s.fill(1, 23, phaseW - 2, 5, 'root.1');
          s.fill(1, 23, 1, 5, stageBarCol);
          s.text(stageText, 4, 23, stageCol, false, SMALL);

          // Right Stagger/Posture progress meter (x = phaseW + 2 .. 181, y = 23..27)
          const barX = phaseW + 2;
          const barW = Math.max(16, 182 - barX);
          const innerW = Math.max(8, barW - 2);
          s.fill(barX + 1, 23, innerW, 1, borderCol);
          s.fill(barX + 1, 27, innerW, 1, borderCol);
          s.fill(barX, 24, 1, 3, borderCol);
          s.fill(barX + barW - 1, 24, 1, 3, borderCol);
          s.fill(barX + 1, 24, innerW, 3, 'root.1');

          const pw = Math.round(p * innerW);
          if (pw > 0) {
            s.fill(barX + 1, 24, pw, 1, top);
            s.fill(barX + 1, 25, pw, 1, mid);
            s.fill(barX + 1, 26, pw, 1, bot);
            if (!b.staggered && pw > 1 && pw < innerW) s.fill(barX + pw, 24, 1, 3, 'salt');
          }

          if (!b.staggered) {
            for (const q of [0.25, 0.5, 0.75]) {
              s.fill(barX + 1 + Math.round(q * innerW), 26, 1, 1, 'root.0');
            }
          } else if (staggerTag) {
            const breakText = cutSmall(staggerTag, Math.max(12, barW - 8));
            const tagW = measure(breakText, SMALL);
            const pillW = Math.min(barW, tagW + 8);
            const pillX = barX + Math.floor((barW - pillW) / 2);
            const rimCol: Colour = pulse > 0.5 ? 'salt' : 'ember.hi';
            s.fill(pillX + 1, 22, pillW - 2, 1, rimCol);
            s.fill(pillX + 1, 28, pillW - 2, 1, rimCol);
            s.fill(pillX, 23, 1, 5, rimCol);
            s.fill(pillX + pillW - 1, 23, 1, 5, rimCol);
            s.fill(pillX + 1, 23, pillW - 2, 5, 'root.0');
            s.text(breakText, centreX(breakText, pillX, pillW, SMALL), 23, rimCol, false, SMALL);
          }
        } else {
          // 182x5 cut-corner posture bar frame at y = 22..26
          s.fill(1, 22, 180, 1, borderCol);
          s.fill(1, 26, 180, 1, borderCol);
          s.fill(0, 23, 1, 3, borderCol);
          s.fill(181, 23, 1, 3, borderCol);
          s.fill(1, 23, 180, 3, 'root.1');

          const pw = Math.round(p * 180);
          if (pw > 0) {
            s.fill(1, 23, pw, 1, top);
            s.fill(1, 24, pw, 1, mid);
            s.fill(1, 25, pw, 1, bot);
            if (!b.staggered && pw > 1 && pw < 180) s.fill(pw, 23, 1, 3, 'salt');
          }

          // Quarter gauge notches along the bottom interior edge when not staggered
          if (!b.staggered) {
            for (const qx of [46, 91, 136]) s.fill(qx, 25, 1, 1, 'root.0');
          } else if (staggerTag) {
            // Centred dark-backed BREAK micro-tag strictly inside y = 20..26 (within h = 27)
            const tagW = measure(staggerTag, SMALL);
            const pillW = tagW + 8;
            const pillX = Math.floor((182 - pillW) / 2);
            const rimCol: Colour = pulse > 0.5 ? 'salt' : 'ember.hi';
            s.fill(pillX + 1, 20, pillW - 2, 1, rimCol);
            s.fill(pillX + 1, 26, pillW - 2, 1, rimCol);
            s.fill(pillX, 21, 1, 5, rimCol);
            s.fill(pillX + pillW - 1, 21, 1, 5, rimCol);
            s.fill(pillX + 1, 21, pillW - 2, 5, 'root.0');
            s.text(staggerTag, centreX(staggerTag, pillX, pillW, SMALL), 21, rimCol, false, SMALL);
          }
        }
      }
    },
  };
}

/**
 * Unified horizontal Combat Gauge Strip (Resonance [R], Active Skill [B], Concerto Quick-Swap) seated cleanly over
 * the hotbar vitals (at most 180 wide, 9 tall), pulsing brightly when Resonance or Concerto is ready.
 */
function combatStrip(cx: number, y: number, m: NonNullable<HudView['mobility']>): Node | null {
  const hasRes = m.res !== undefined && m.res !== null;
  const hasSkill = m.skill !== undefined && m.skill !== null;
  const hasCon = m.concerto !== undefined && m.concerto !== null;
  if (!hasRes && !hasSkill && !hasCon) return null;
  const parts: ('res' | 'skill' | 'con')[] = [];
  if (hasRes) parts.push('res');
  if (hasSkill) parts.push('skill');
  if (hasCon) parts.push('con');
  const widths = { res: 62, skill: 58, con: 52 } as const;
  const gap = 4;
  const totalW = parts.reduce((a, k) => a + widths[k], 0) + gap * (parts.length - 1);
  const resReady = hasRes && m.res! >= 0.999;
  const conReady = hasCon && m.concerto! >= 0.999;
  return {
    id: 'combat',
    x: cx - Math.floor(totalW / 2),
    y,
    w: totalW,
    h: 9,
    anim: resReady || conReady || undefined,
    paint: (s, live) => {
      let ox = 0;
      for (const p of parts) {
        if (p === 'res') {
          const f = m.res!;
          const ready = f >= 0.999;
          const pulse = ready ? Math.sin(live.t * 6) * 0.5 + 0.5 : 0;
          paintKeyCap(s, ox, 0, ready ? (pulse > 0.5 ? 'ember.hi' : 'ember.lt') : 'violet.lt', ready && pulse > 0.55 ? 'ember.dk' : 'root.1');
          s.text('R', centreX('R', ox + 2, 5, SMALL), 2, ready ? 'salt' : 'violet.lt', false, SMALL);
          if (ready) {
            const rim: Colour = pulse > 0.5 ? 'ember.hi' : 'ember.lt';
            s.fill(ox + 11, 0, 50, 1, rim);
            s.fill(ox + 11, 8, 50, 1, pulse > 0.5 ? 'ember.hi' : 'ember');
          }
          const tones: [Colour, Colour, Colour] = ready
            ? (pulse > 0.5 ? ['ember.hi', 'ember.lt', 'ember'] : ['ember.lt', 'ember', 'ember.dk'])
            : ['violet.lt', 'violet.lt', 'violet.dk'];
          paintStrip(s, { x: 0, y: 0, w: 52, f, tones, segments: 5, onWorld: true }, ox + 10, 1);
          if (!ready && f > 0.04) {
            const fw = Math.round(f * 50);
            if (fw > 1 && fw < 50) s.fill(ox + 10 + fw, 2, 1, 5, 'salt');
          } else if (ready) {
            const g = Math.floor((live.t * 44) % 58) - 4;
            for (let k = 0; k < 3; k++) {
              const gx = g + k;
              if (gx >= 0 && gx < 50) s.fill(ox + 11 + gx, 2, 1, k === 1 ? 3 : 2, k === 1 ? 'salt' : 'ember.hi');
            }
          }
          ox += widths.res + gap;
        } else if (p === 'skill') {
          const f = m.skill!;
          const ready = f >= 0.999;
          paintKeyCap(s, ox, 0, ready ? 'growth.lt' : 'root.3', 'root.1');
          s.text('B', centreX('B', ox + 2, 5, SMALL), 2, ready ? 'growth.lt' : 'root.4', false, SMALL);
          paintStrip(s, { x: 0, y: 0, w: 38, f, tones: ready ? ['growth.lt', 'growth', 'growth.dk'] : ['arm.lt', 'arm', 'arm.dk'], segments: 4, onWorld: true }, ox + 10, 1);
          if (!ready && f > 0.04) {
            const fw = Math.round(f * 36);
            if (fw > 1 && fw < 36) s.fill(ox + 10 + fw, 2, 1, 5, 'salt');
          }
          s.fill(ox + 50, 1, 7, 1, 'root.0');
          s.fill(ox + 50, 7, 7, 1, 'root.0');
          s.fill(ox + 49, 2, 1, 5, 'root.0');
          s.fill(ox + 57, 2, 1, 5, 'root.0');
          s.fill(ox + 50, 2, 7, 5, 'root.1');
          if (!ready && (m.skillCd ?? 0) > 0.05) {
            const sec = String(Math.min(99, Math.ceil(m.skillCd!)));
            s.text(sec, centreX(sec, ox + 50, 7, SMALL), 2, 'salt', false, SMALL);
          } else if ((m.skillCount ?? 0) > 1) {
            s.text('N', centreX('N', ox + 50, 7, SMALL), 2, 'root.4', false, SMALL);
          } else {
            s.fill(ox + 53, 3, 1, 3, 'growth.lt');
            s.fill(ox + 52, 4, 3, 1, 'growth.lt');
            s.fill(ox + 53, 4, 1, 1, 'salt');
          }
          ox += widths.skill + gap;
        } else {
          const f = m.concerto!;
          const ready = f >= 0.999;
          const pulse = ready ? Math.sin(live.t * 6.4 + 1.1) * 0.5 + 0.5 : 0;
          paintKeyCap(s, ox, 0, ready ? (pulse > 0.5 ? 'ember.hi' : 'cyan.lt') : 'cyan.dk', ready && pulse > 0.55 ? 'cyan.dk' : 'root.1');
          const mc: Colour = ready ? (pulse > 0.5 ? 'salt' : 'ember.hi') : 'cyan.lt';
          SWAP_MARK.forEach((row, j) => {
            for (let i = 0; i < row.length; i++) if (row[i] === '#') s.fill(ox + 2 + i, 2 + j, 1, 1, mc);
          });
          if (ready) {
            const rim: Colour = pulse > 0.5 ? 'ember.hi' : 'cyan.lt';
            s.fill(ox + 11, 0, 40, 1, rim);
            s.fill(ox + 11, 8, 40, 1, rim);
          }
          const tones: [Colour, Colour, Colour] = ready
            ? (pulse > 0.5 ? ['ember.hi', 'dusk.lt', 'ember'] : ['cyan.lt', 'ember.lt', 'ember'])
            : ['cyan.lt', 'arm', 'cyan.dk'];
          paintStrip(s, { x: 0, y: 0, w: 42, f, tones, segments: 4, onWorld: true }, ox + 10, 1);
          if (!ready && f > 0.04) {
            const fw = Math.round(f * 40);
            if (fw > 1 && fw < 40) s.fill(ox + 10 + fw, 2, 1, 5, 'salt');
          } else if (ready) {
            const g = Math.floor((live.t * 40 + 12) % 48) - 4;
            for (let k = 0; k < 3; k++) {
              const gx = g + k;
              if (gx >= 0 && gx < 40) s.fill(ox + 11 + gx, 2, 1, k === 1 ? 3 : 2, k === 1 ? 'salt' : 'ember.hi');
            }
          }
          ox += widths.con + gap;
        }
      }
    },
  };
}

/**
 * A line wrapped to `most` and centred on `cx`, each row on its own strip of the chat wash 10 tall reaching 2 past its
 * words on each side: a site's line or an older animal's first, in the band under the readout.
 */
function washedBlock(cx: number, y: number, text: string, most: number, id: string): Node {
  const rows = box(text, most - 5, 3).lines.map((l) => l.text);
  const ws = rows.map((r) => measure(r) + 5), w = Math.max(...ws);
  const x = cx - Math.floor(w / 2);
  return {
    id, x, y, w, h: rows.length * 10, read: { text },
    paint: (s) => rows.forEach((r, i) => {
      const dx = Math.floor((w - ws[i]) / 2);
      s.wash(dx, i * 10, ws[i], 10, 'root.0', 3);
      s.text(r, dx + 2, i * 10, 'salt', true);
    }),
  };
}

/**
 * Where chat wraps on a stage: the setting's width less 3 (237 at Middle), and always clear of the prompt centred
 * under the crosshair.
 */
export function chatWrap(stageW: number, width = CHAT_WRAP + 3): number { return Math.min(width - 3, Math.floor(stageW / 2) - 64); }

/**
 * The bottom of the newest chat line. When chat with its wash ends 4 left of the hotbar's column, it comes down to 48
 * above the stage's bottom, level with the top of the hotbar's measures; when it reaches over that column it stands
 * 68 above, clear of the name of the thing in hand.
 */
export function chatBottom(stageW: number, stageH: number, width?: number): number {
  // 4 clear of the hotbar's column: at 1 the chat's wash seemed to run into the pips and the hotbar.
  const clear = 4 + chatWrap(stageW, width) + 3 <= Math.floor(stageW / 2) - 91 - 4;
  return stageH - (clear ? 48 : 68);
}

type Rect = { x: number; y: number; w: number; h: number };
const meets = (a: Rect, b: Rect, gap = 0): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const span = (a: Rect | null, b: Rect): Rect => {
  if (!a) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

/** A pickup's line cut to `room`. The count held gives way first, then the name is cut at its end, never inside its
 *  first word ("+99 Mahakaddam Re…"); only when the first word itself will not fit is it cut in its middle with its
 *  last word kept. Cut in the middle by default, "Mahakaddam Remains" and "Mahakantak Remains" read "Mahakad…Remains"
 *  and "Mahakan…Remains": the word that told them apart was the one cut. */
function feedText(l: HudView['feed'][number], room: number): string {
  if (measure(l.text) <= room) return l.text;
  const base = l.short ?? l.text;
  if (measure(base) <= room) return base;
  if (l.name && base.includes(l.name)) {
    const first = base.indexOf(l.name) + (l.name.indexOf(' ') > 0 ? l.name.indexOf(' ') : l.name.length);
    const t = cut(base, room);
    if (t.replace(/…$/, '').trimEnd().length >= first) return t;
    const rest = measure(base.replace(l.name, ''));
    for (let k = 0; k < 4; k++) {
      const t = base.replace(l.name, cutMiddle(l.name, room - rest - k));
      if (measure(t) <= room) return t;
    }
  }
  return cut(base, room);
}

/** A name cut before its last word, which is kept whole: "Mahak…Remains". With one word, or no room for the last, cut at the end. */
export function cutMiddle(name: string, room: number): string {
  if (measure(name) <= room) return name;
  const sp = name.lastIndexOf(' ');
  if (sp > 0) {
    const last = name.slice(sp + 1);
    for (let k = sp; k >= 3; k--) {
      const t = `${name.slice(0, k).trimEnd()}…${last}`;
      if (measure(t) <= room) return t;
    }
  }
  return cut(name, room);
}

export function hudParts(ui: Ui, v: HudView): Node[] {
  const st = ui.layout.stage;
  const W = st.w, H = st.h, cx = Math.floor(W / 2);
  const narrow = W < 400;
  const L = (x: number) => st.x + x;
  const R = (fromRight: number) => st.x + W - fromRight;
  const under: Node[] = [];
  if (v.wash.gate) under.push({ x: 0, y: 0, w: ui.w, h: ui.h, paint: (s) => s.wash(0, 0, ui.w, ui.h, v.wash.gold ? 'ember' : 'violet.dk', v.wash.gate as 1 | 2 | 3) });
  if (v.wash.blow) {
    // a blow taken: the stage's edge washed in blood for a moment, six units in, never a glow
    const e = 6, q = v.wash.blow as 1 | 2;
    under.push({ x: 0, y: 0, w: ui.w, h: ui.h, paint: (s) => { s.wash(0, 0, ui.w, e, 'blood', q); s.wash(0, ui.h - e, ui.w, e, 'blood', q); s.wash(0, e, e, ui.h - 2 * e, 'blood', q); s.wash(ui.w - e, e, e, ui.h - 2 * e, 'blood', q); } });
  }
  if (v.hidden) return [...under, ...v.marks];
  const hotbarNode = { ...hotbar({ x: L(cx - 91), y: H - 24, chosen: v.hotbar.chosen, cells: v.hotbar.cells, cooling: v.hotbar.cooling, keys: v.hotbar.keys }), id: 'hotbar' };
  const out: Node[] = [];

  // While bars or an active dynamic world event stand under the compass its place line is left out so coords never collide.
  const place = v.bars.length || v.worldEvent ? undefined : v.compass.place;
  out.push(compass({ x: L(cx - 91), y: 2, heading: v.compass.heading, marks: v.compass.marks, night: v.compass.night ?? undefined, place, winds: v.compass.winds }));
  // In a fight a held stone's strip folds into a chip right of the compass, sharing its outline column, when every chip
  // fits there clear of the status frames' row; else it keeps its place in the column.
  const lowY = narrow ? 26 : 4;
  // How many status frames fit per row right of the compass/boss column without overlap at every virtual width
  // (3 at 320, 4 at 400, 5 at 427/480/573).
  const availStatusR = R(4) - (L(cx + 91) + 2);
  const statusPerRow = Math.min(STATUS_MOST, Math.max(1, Math.floor((availStatusR - 18) / STATUS_PITCH) + 1));
  const maxStatusRows = statusPerRow <= 3 ? 3 : 2;
  const statusRoom = maxStatusRows * statusPerRow;
  const topStatusCount = Math.min(statusPerRow, Math.min(v.states.length, statusRoom));
  const topStatusRect: Rect | null = topStatusCount ? { x: R(4 + 18 + (topStatusCount - 1) * STATUS_PITCH), y: lowY, w: 18 + (topStatusCount - 1) * STATUS_PITCH, h: STATUS_H } : null;
  const showCrew = !!v.crew?.length && !v.entry;
  const crewNode = showCrew ? { ...crew({ x: L(4), y: lowY, members: v.crew! }), id: 'crew' } : null;
  const chips: Node[] = [];
  let colBars = v.bars;
  if (v.bars.some((b) => !b.event)) {
    const held = v.bars.filter((b) => b.event === 'arm' && b.roads);
    let x = L(cx + 91) - 1;
    for (const b of held) {
      const c = { ...heldChip({ x, y: 2, f: b.f, roads: b.roads! }), id: `held.${chips.length}`, read: { text: b.name } };
      chips.push(c);
      x += c.w - 1;
    }
    if (held.length && x + 1 <= R(4) && !(topStatusRect && chips.some((c) => meets(c, topStatusRect, 2)))) {
      out.push(...chips);
      colBars = v.bars.filter((b) => !held.includes(b));
    } else chips.length = 0;
  }
  // Compact active weather chip seated beside the compass (Slot A right of compass/held chips, Slot B fallback left).
  let weatherNode: Node | null = null;
  if (v.weather) {
    const nw = v.compass.night ? nightW(v.compass.night) : 0;
    const compassLeft = L(cx - 91) - nw;
    const rightAnchor = chips.length ? chips[chips.length - 1].x + chips[chips.length - 1].w : L(cx + 91);
    const trySlotA = (mode: 'full' | 'short' | 'icon'): Node | null => {
      const cand = weatherChip(rightAnchor + 1, 2, v.weather!, mode);
      const gap = mode === 'icon' ? 1 : 2;
      return cand.x + cand.w <= R(4) && !(topStatusRect && meets(cand, topStatusRect, gap)) ? cand : null;
    };
    const trySlotB = (mode: 'full' | 'short' | 'icon'): Node | null => {
      const probe = weatherChip(0, 2, v.weather!, mode);
      const cand = { ...probe, x: compassLeft - probe.w - 1 };
      const gap = mode === 'icon' ? 1 : 2;
      return cand.x >= L(4) && !(crewNode && meets(cand, crewNode, gap)) ? cand : null;
    };
    const trySlotC = (mode: 'full' | 'short' | 'icon'): Node | null => {
      const cy = crewNode ? crewNode.y + crewNode.h + 2 : lowY;
      const cand = weatherChip(L(4), cy, v.weather!, mode);
      const maxX = L(cx - 91) - 2;
      return cand.x + cand.w <= maxX && cand.y + cand.h <= H - 52 ? cand : null;
    };
    weatherNode =
      trySlotA('full') ??
      trySlotA('short') ??
      trySlotB('full') ??
      trySlotB('short') ??
      trySlotA('icon') ??
      trySlotB('icon') ??
      trySlotC('full') ??
      trySlotC('short') ??
      trySlotC('icon');
    if (weatherNode) out.push(weatherNode);
  }
  // What stands in the centre column under the compass's line, which the toast must keep 4 clear of.
  let centre: Rect | null = null;
  // the readout's place with the place line on, which the toast's slot keeps to whether or not the line shows
  const lookY0 = READOUT_Y + (v.compass.place ? 9 : 0);
  let lookY = READOUT_Y + (place ? 9 : 0);
  if (colBars.length) {
    const bars = colBars.slice(0, BARS_MOST);
    let barY = BOSS_Y;
    let lastBottom = BOSS_Y;
    for (let i = 0; i < bars.length; i++) {
      const node = bossNode(bars[i], L(cx - 91), barY, `boss.${i}`);
      out.push(node);
      const hasPosture = !bars[i].event && !bars[i].elder && (bars[i].posture !== undefined || bars[i].staggered);
      lastBottom = barY + (hasPosture ? node.h : 18);
      barY += hasPosture ? node.h + 2 : node.h;
    }
    centre = { x: L(cx - 91), y: BOSS_Y, w: 182, h: lastBottom - BOSS_Y };
    lookY = centre.y + centre.h + 4;
  }

  // On narrow stages (< 400), seat the dynamic world event strip cleanly in the centre column under boss bars (or compass),
  // shrinking horizontally if needed so it never touches the left crew list or right status frames.
  let worldEventNode: Node | null = null;
  if (narrow && v.worldEvent) {
    const evY = centre ? centre.y + centre.h + 2 : BOSS_Y;
    const crewRight = crewNode && evY < crewNode.y + crewNode.h + 2 ? crewNode.x + crewNode.w + 2 : L(cx - 91);
    const evLeft = Math.max(L(cx - 91), crewRight);
    const evRight = L(cx + 91);
    const symHalf = Math.min(91, L(cx) - evLeft);
    const useSym = symHalf * 2 >= 120;
    const fx = useSym ? L(cx) - symHalf : evLeft;
    const fw = useSym ? symHalf * 2 : Math.max(96, evRight - evLeft);
    worldEventNode = worldEventStrip(fx, evY, fw, v.worldEvent, 18);
    out.push(worldEventNode);
    centre = span(centre, worldEventNode);
    lookY = centre.y + centre.h + 4;
  }
  // A creature already named on a bar is not named again by the readout under it: Mahatam was shown twice.
  const named = v.look && colBars.slice(0, BARS_MOST).some((b) => b.name === v.look!.name || b.name.startsWith(`${v.look!.name}, `));
  if (v.look && !named) {
    const r = { ...readout({ ...v.look, cx: L(cx), y: lookY }), id: 'look' };
    out.push(r);
    centre = span(centre, r);
  } else if (v.prompt && !v.entry) {
    const t = v.prompt, w = measure(t) + 5;
    out.push({ ...washedLine(L(cx) - Math.floor(w / 2), lookY, t, 'salt'), id: 'prompt' });
  }

  if (crewNode) out.push(crewNode);

  // Bottom-left Combat Readiness Strip (Parry, Flask, Mount, Echo), seated clear of level, hotbar, and chat.
  let combatReadyNode: Node | null = null;
  if (v.combatReady && v.combatReady.pips.length > 0 && !v.entry && !v.fallen) {
    const crAvailW = L(cx - 91) - L(4) - 3;
    if (crAvailW >= 59) {
      const crCompact = crAvailW < 100;
      const crY = crCompact ? H - 4 - 17 : H - 4 - 14;
      combatReadyNode = combatReadyStrip(L(4), crY, crAvailW, v.combatReady, crCompact);
      out.push(combatReadyNode);
    }
  }
  const leftLaneFloor = combatReadyNode ? Math.min(H - 56, combatReadyNode.y - 3) : H - 56;

  // Pinned Craft Tracker chip seated cleanly in the left column, clear of compass, crew, weather, chat, and bottom vitals.
  let pinNode: Node | null = null;
  if (v.pinnedCraft && !v.entry) {
    const pinW = Math.min(126, L(cx - 91) - L(4) - 2);
    if (pinW >= 58) {
      const compactPin = pinW < 84;
      const wxOverlapsPinX = Boolean(
        weatherNode && weatherNode.x < L(4) + pinW + 2 && weatherNode.x + weatherNode.w > L(4) - 2,
      );
      const pinY = Math.max(
        lowY,
        crewNode ? crewNode.y + crewNode.h + 4 : lowY,
        wxOverlapsPinX && weatherNode ? weatherNode.y + weatherNode.h + 2 : 0,
      );
      const cand = pinnedCraftChip(L(4), pinY, pinW, v.pinnedCraft, compactPin);
      if (pinY + cand.h <= leftLaneFloor) {
        pinNode = cand;
        out.push(pinNode);
      }
    }
  }

  // Active Combat Buff / Flask / Aura Strip seated cleanly in the left column below pinned craft / crew / weather.
  let buffNode: Node | null = null;
  if (v.buffStrip && (v.buffStrip.badges.length > 0 || v.buffStrip.overflow > 0) && !v.entry) {
    const leftLaneW = Math.min(126, L(cx - 91) - L(4) - 2);
    if (leftLaneW >= 58) {
      const wxOverlapsLeftX = Boolean(
        weatherNode && weatherNode.x < L(4) + leftLaneW + 2 && weatherNode.x + weatherNode.w > L(4) - 2,
      );
      const buffY = pinNode
        ? pinNode.y + pinNode.h + 2
        : Math.max(
            lowY,
            crewNode ? crewNode.y + crewNode.h + 4 : lowY,
            wxOverlapsLeftX && weatherNode ? weatherNode.y + weatherNode.h + 2 : 0,
          );
      const cand = buffStripNode(L(4), buffY, leftLaneW, v.buffStrip, ui.t);
      if (cand && buffY + cand.h <= leftLaneFloor) {
        buffNode = cand;
        out.push(buffNode);
      }
    }
  }

  // Chat is laid out before the band under the readout, which keeps clear of its column.
  let chatNode: Node | null = null;
  if (v.chat?.length) {
    const wxBottom = weatherNode && weatherNode.x === L(4) ? weatherNode.y + weatherNode.h + 2 : 0;
    const pinBottom = pinNode ? pinNode.y + pinNode.h + 2 : 0;
    const buffBottom = buffNode ? buffNode.y + buffNode.h + 2 : 0;
    const top = Math.max(showCrew ? lowY + v.crew!.length * CREW_ROW + 1 : 4, wxBottom, pinBottom, buffBottom);
    const chatBot = combatReadyNode ? Math.min(chatBottom(W, H), combatReadyNode.y - 3) : chatBottom(W, H);
    const maxRows = Math.floor((chatBot - top) / 10);
    if (maxRows > 0) {
      chatNode = { ...chat({ x: L(4), bottom: chatBot, lines: v.chat, wrap: chatWrap(W), most: maxRows }), id: 'chat' };
    }
  }

  // The status frames keep the top right corner and the Guide's step stands 2 under their times, whether or not a
  // toast shows; toasts come in under the step at the stage's right edge.
  const tx = R(TOAST_W);
  const statusY = lowY;
  // Past one row of status frames, wrap into additional rows (up to 2 rows at 400+, 3 rows at 320 so 6 flasks + 2
  // buffs fit cleanly without colliding with the compass, boss bars, or pickups).
  const room = statusRoom;
  const shownStates = v.states.length > room ? v.states.slice(0, room - 1) : v.states;
  const frames = shownStates.map((s): Parameters<typeof statusFrame>[0] => ({ ...s, x: 0, y: statusY }));
  // the fold takes the harm outline while any state it holds is bad, so that a harm is never hidden under a good frame
  if (v.states.length > room) frames.push({ x: 0, y: statusY, icon: '', good: v.states.slice(room - 1).every((s) => s.good), seconds: null, more: v.states.length - room + 1 });
  const n = frames.length;
  const rowDy = STATUS_H + 2;
  frames.forEach((f, k) => {
    const r = Math.floor(k / statusPerRow), i = k % statusPerRow, inRow = Math.min(statusPerRow, n - r * statusPerRow);
    out.push(statusFrame({ ...f, x: R(4 + 18 + (inRow - 1 - i) * STATUS_PITCH), y: statusY + r * rowDy }));
  });
  const statusRows = n ? Math.ceil(n / statusPerRow) : 0;
  const statusBottom = statusY + statusRows * rowDy;
  const stepY = statusBottom;
  let step: Node | null = v.tracker ? tracker(R(4), stepY, v.tracker.step, v.tracker.have, v.tracker.progress) : null;
  // a held stone's chip or weather chip in the step's row: the step stands 2 under them
  if (step && (chips.some((c) => meets(step!, c, 2)) || (weatherNode && meets(step, weatherNode, 2)))) step = tracker(R(4), 2 + 12 + 2, v.tracker!.step, v.tracker!.have, v.tracker!.progress);
  // On a narrow stage the step's row is the bars' row: while bars stand there the step waits, as the bar is the fight's.
  if (step && centre && meets(step, centre, 2)) step = null;
  if (step) out.push(step);

  // On wide stages (>= 400), seat the dynamic world event strip right-aligned under the tracker or status frames,
  // clamped strictly clear of the compass / boss bar column.
  if (!narrow && v.worldEvent) {
    let evY = step ? step.y + step.h + 2 : statusBottom;
    const maxEvW = R(4) - (L(cx + 91) + 4);
    const evW = Math.min(maxEvW, Math.max(96, Math.min(140, maxEvW)));
    const evX = R(4) - evW;
    let evNode = worldEventStrip(evX, evY, evW, v.worldEvent, 19);
    if (chips.some((c) => meets(evNode, c, 2)) || (weatherNode && meets(evNode, weatherNode, 2))) {
      evY = Math.max(evY, 2 + 12 + 2);
      evNode = worldEventStrip(evX, evY, evW, v.worldEvent, 19);
    }
    worldEventNode = evNode;
    out.push(worldEventNode);
  }

  // The band under the readout: the victory card, banner, or else a site's line, one at a time. It is centred in the
  // hotbar's column, clear of chat's, and stands 4 under the readout's place whether or not the readout shows, so it
  // does not jump as the look moves; where that would reach the crosshair it stands under the crosshair instead.
  // Open chat stands on the layer over the HUD, its wash over its whole column: a tag or the banner behind it showed
  // through.
  const combatNode = !v.fallen && v.mobility ? combatStrip(L(cx), H - 64, v.mobility) : null;
  const heldY = combatNode ? H - 76 : H - 66;
  const mobBottom = !v.fallen && v.mobility
    ? Math.floor(H / 2) + 10 + (v.mobility.wing !== null ? 6 : 0) + (v.mobility.dash !== null ? 6 : 0)
    : 0;
  const calloutY = Math.max(mobBottom, heldY - 16);
  const calloutNode = !v.fallen && v.combatCallout
    ? combatCalloutChip(L(cx), calloutY, v.combatCallout, Math.min(92, narrow ? 88 : 112))
    : null;

  const openChat: Rect | null = v.entry ? { x: L(4), y: 0, w: chatWrap(W) + 3, h: chatBottom(W, H) } : null;
  const chatR = openChat ? openChat.x + openChat.w : chatNode ? chatNode.x + chatNode.w : -Infinity;
  const bandL = Math.max(L(cx - 91), chatR + 4), bandR = L(cx + 91);
  const bandW = bandR - bandL, bandCx = bandL + Math.floor(bandW / 2);
  const showLook = !!(v.look && !named);
  const crossTop = Math.floor(H / 2) - 4;
  if (v.victoryCard) {
    const vcW = Math.min(bandW, narrow ? 176 : 210);
    if (vcW >= 96) {
      const vcH = 44;
      const minAboveY = Math.max(st.y + 18, (centre ? centre.y + centre.h : 0) + 4, showLook ? lookY + READOUT_H + 4 : 0);
      let vcY = Math.max(st.y + 44, (centre ? centre.y + centre.h : 0) + 4, showLook ? lookY + READOUT_H + 4 : 0);
      let vcNode: Node | null = victoryCardNode(bandCx, vcY, vcW, v.victoryCard);
      if (step && meets(vcNode, step, 2)) {
        const belowStepY = step.y + step.h + 4;
        if (belowStepY + vcH <= crossTop - 2) {
          vcY = belowStepY;
          vcNode = { ...vcNode, y: vcY };
        } else if (narrow && !v.bars.length && Math.min(vcY, crossTop - 2 - vcH) >= minAboveY) {
          // On a narrow stage (320x240), the Guide step yields briefly to the celebration card just as it yields to boss bars.
          const si = out.indexOf(step);
          if (si >= 0) out.splice(si, 1);
          step = null;
        } else {
          vcY = belowStepY;
          vcNode = { ...vcNode, y: vcY };
        }
      }
      if (vcNode.y + vcH > crossTop - 2) {
        if (!v.bars.length) {
          const clampedY = crossTop - 2 - vcH;
          const clampedCand = { ...vcNode, y: clampedY };
          const belowY = crossTop + 13;
          const lowerLimit = (calloutNode ? calloutNode.y : heldY) - 2;
          if (clampedY >= minAboveY && !(step && meets(clampedCand, step, 2))) {
            vcNode = clampedCand;
          } else if (belowY + vcH <= lowerLimit) {
            vcNode = { ...vcNode, y: belowY };
          } else {
            vcNode = null;
          }
        } else {
          vcNode = null;
        }
      }
      if (vcNode) {
        out.push(vcNode);
        centre = span(centre, vcNode);
      }
    }
  } else {
    let band: Node | null = null;
    if (v.banner) {
      const o = { ...v.banner, most: bandW }, w = bannerWidth(o);
      band = { ...banner({ ...o, x: bandCx - Math.floor(w / 2), y: 0 }), id: 'banner', read: { text: v.banner.title } };
    } else if (v.sight) band = washedBlock(bandCx, 0, v.sight, bandW, 'sight');
    if (band) {
      band.y = Math.max(st.y + 56, (centre ? centre.y + centre.h : 0) + 4, lookY + READOUT_H + 4);
      if (step && meets(band, step, 4)) band.y = step.y + step.h + 4;
      // While bars stand the band keeps out of the 60 units round the crosshair, where the feeder comes up: with no
      // room for it between the bars and that square it waits (the HUD holds its time), as a region's plate under the
      // crosshair covered the Mahatam's ground in a fight.
      if (v.bars.length && band.y + band.h > crossTop + 4 - 30) band = null;
      else if (band.y + band.h > crossTop - 2) band.y = crossTop + 9 + 4;
      if (band) {
        out.push(band);
        centre = span(centre, band);
      }
    }
  }

  // Toasts have one slot under the step, fixed: 2 under the status frames' times and the step's two rows, and 4 under
  // the readout's place where the toast's column reaches it, whether or not those show. Where the bars, the readout or
  // the band under it reach into that slot (a fight), they come in over the pickups instead, and with no room there
  // either they wait. A second stands 2 under the first when it fits.
  // While a great feeder's or an older animal's bar stands, toasts wait, their time not running, unless a window is
  // open: in a fight the bars and the readout pushed the toast down to the crosshair's height, over the animal's body
  // and the friends' tags.
  const placed: Node[] = [];
  const fight = v.bars.some((b) => !b.event);
  if (v.toasts.length && !(fight && !v.covered)) {
    const reach = tx < L(cx) + READOUT_W / 2 + 4;
    const evBottom = !narrow && worldEventNode ? worldEventNode.y + worldEventNode.h + 4 : 0;
    const topY = Math.max(statusY + Math.max(1, statusRows) * (STATUS_H + 2) + 2 * 10 + 2 + 4, reach ? lookY0 + READOUT_H + 4 : 0, evBottom);
    const crossY = Math.floor(H / 2) - 4;
    // what a toast may not cover: the centre column, the world event strip, the crosshair, the combat callout, the name in hand, the combat strip, the pickups
    const keep: Rect[] = [
      ...(centre ? [centre] : []),
      ...(worldEventNode ? [worldEventNode] : []),
      ...(calloutNode ? [calloutNode] : []),
      { x: L(cx - 4), y: crossY, w: 9, h: 9 },
      { x: L(cx - 91), y: heldY, w: 182, h: combatNode ? 22 : 10 },
    ];
    const feedTop = (narrow ? (combatNode ? 142 : 150) : H - 54) - 4;
    const fits = (r: Rect) => r.y + r.h <= feedTop && !keep.some((k) => meets(r, k, 2));
    const first = v.toasts[0], h0 = toastHeight(first);
    // Under a window a toast stands only where it meets nothing of the window: at the right edge, else at the left,
    // in the slot's row. Over the window it hid a price column or a page's lines; with no room beside the window it
    // waits, its time not running, and comes when the window closes.
    const cover = v.covered ? v.cover ?? null : null;
    const clear = (r: Rect) => !!cover && !meets(r, cover, 2);
    let x = tx;
    if (v.covered) {
      const at = [tx, L(4)].find((xx) => clear({ x: xx, y: topY, w: TOAST_W, h: h0 }));
      x = at ?? -1;
    }
    let y: number | null = null;
    if (v.covered) y = x >= 0 ? topY : null;
    else if (fits({ x: tx, y: topY, w: TOAST_W, h: h0 })) y = topY;
    else if (fits({ x: tx, y: feedTop - 4 - h0, w: TOAST_W, h: h0 })) y = feedTop - 4 - h0;
    if (y !== null) {
      placed.push({ ...toast({ x, y, ...first }), id: 'toast.0', read: { text: first.line ? `${first.title} ${first.line}` : first.title } });
      const second = v.toasts[1];
      if (second && y === topY) {
        const r = { x, y: y + h0 + TOAST_GAP, w: TOAST_W, h: toastHeight(second) };
        if (v.covered ? clear(r) : fits(r)) placed.push({ ...toast({ x, y: r.y, ...second }), id: 'toast.1', read: { text: second.line ? `${second.title} ${second.line}` : second.title } });
      }
    }
  }

  // Pickups keep their column, ending 4 from the stage's edge, and never reach into the hotbar's: a long name is cut
  // before its count.
  const feed = v.feed.slice(narrow ? -3 : -4);
  const feedR = R(4), feedL = narrow ? feedR - FEED_W : Math.max(feedR - FEED_W_MOST, L(cx + 91) + 4);
  const y0 = (narrow ? (combatNode ? 142 : 150) : H - 54) - Math.max(0, feed.length - (narrow ? 3 : 4)) * 10;
  feed.forEach((l, i) => { const t = feedText(l, feedR - feedL - 5); out.push(washedLine(feedR - measure(t) - 5, y0 + i * 10, t, l.c, `feed.${i}`)); });
  if (v.saved) out.push({ ...rightLine(R(4), H - 12, v.saved, 'salt', TEXT), id: 'saved' });

  if (chatNode) out.push(chatNode);

  const cross = v.fallen ? null : crosshair({ x: L(cx - 4), y: Math.floor(H / 2) - 4, hit: v.hit });
  if (cross) out.push(cross);
  if (!v.fallen && v.mobility) {
    let my = Math.floor(H / 2) + 10;
    if (v.mobility.wing !== null) {
      out.push(strip({ x: L(cx - 28), y: my, w: 56, f: v.mobility.wing, tones: ['arm.lt', 'arm', 'arm.dk'], segments: 8, thin: true, onWorld: true }));
      my += 6;
    }
    if (v.mobility.dash !== null) {
      out.push(strip({ x: L(cx - 20), y: my, w: 40, f: v.mobility.dash, tones: ['ember.lt', 'ember', 'ember.dk'], segments: 4, thin: true, onWorld: true }));
    }
  }
  if (calloutNode) out.push(calloutNode);
  if (combatNode) out.push(combatNode);
  if (v.held) out.push(washedLine(L(cx - Math.floor(measure(v.held.text) / 2)) - 2, heldY, v.held.text, v.held.c, 'held'));
  // Each figure stands 2 right of its mark, its digits centred on the mark's 9 rows.
  const leesX = 9 + 2 + measure(v.defence) + 8;
  out.push({
    id: 'carried', x: L(cx - 91), y: H - 53, w: leesX + 11 + measure(v.lees) + 1, h: 10, read: { text: `${v.defence} ${v.lees}` },
    paint: (s) => {
      s.map(CARRIED_MARKS.defence, 0, 0);
      s.text(v.defence, 11, 0, 'salt', true);
      s.map(CARRIED_MARKS.lees, leesX, 0);
      s.text(v.lees, leesX + 11, 0, 'salt', true);
    },
  });
  out.push(pips({ x: L(cx + 10), y: H - 53, kind: 'arm', now: v.arm.now, max: v.arm.max, fromRight: true }));
  out.push(pips({ x: L(cx - 91), y: H - 42, kind: 'life', now: v.life.now, max: v.life.max, mending: !!v.life.mending, shake: !!v.life.shake }));
  // The level stands at the practice strip's left end, its last column 3 clear of the strip and its figures centred on
  // the strip's rows, in growth.lt with the shadow every line on the world has. Between the two pip rows, ringed in
  // root.0, it was the one figure on the world drawn unlike the rest and stood a unit from the first bowl.
  // While the strip is empty at level 1 no level is written: a lone 1 beside an empty strip read as a stray figure. Past
  // level 1 it is always written: just after a level was gained, a level 12 showed nowhere on the HUD.
  if (v.level !== null && (v.practice > 0 || v.level !== '1')) {
    const level = v.level, lw = measure(level);
    out.push({
      id: 'level', x: L(cx - 91) - 3 - lw, y: H - 33, w: lw + 1, h: 10, read: { text: level },
      paint: (s) => { s.text(level, 0, 0, 'growth.lt', true); },
    });
  }
  out.push(pips({ x: L(cx + 10), y: H - 42, kind: 'hunger', now: v.hunger.now, max: v.hunger.max, fromRight: true }));
  out.push(strip({ x: L(cx - 91), y: H - 31, w: 182, f: v.practice, tones: ['growth.lt', 'growth', 'growth.dk'], segments: 18, thin: true, onWorld: true }));
  out.push(hotbarNode);

  // Marks in the world stand under the HUD, and one whose plate meets a part of it is left out: a name tag behind a
  // bare strip's name mixed its letters with the strip's ("Cyaruhar Altar"). The crosshair is the one part a mark may
  // stand under: a ping set where one looks, or the tag of the friend one looks at, stands at it, and was left out
  // whole; a ping's distance keeps clear of it on its own (5.25).
  // A toast stands over the marks and leaves out one it meets too: the lower half of a tag's letters showed under it.
  const marks = v.marks.filter((m) => !out.some((p) => p !== cross && meets(m, p)) && !placed.some((t) => meets(m, t)) && !(openChat && meets(m, openChat)));
  // Under a window the HUD is left out, the hotbar with it, and the toasts stand over the window: cut by the slab's
  // edge, the compass, the look plate, the pips and the hotbar showed half a word or half a row round every window.
  // Every window carries the pack's hotbar row of its own.
  if (v.covered) return [...under, ...placed];
  return [...under, ...marks, ...out, ...placed];
}

/** The HUD as a screen: the world clear, nothing dimmed, nothing taking the pointer. */
export function hudScreen(v: HudView, ui: Ui, over: Node[] = []): Node {
  return { id: 'hud', x: 0, y: 0, w: ui.w, h: ui.h, takes: false, kids: [...hudParts(ui, v), ...over] };
}
