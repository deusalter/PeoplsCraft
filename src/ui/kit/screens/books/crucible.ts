// Interactive Crucible Trials & World-Events Briefing spread inside the Journal's Guide section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const CRUCIBLE_TIER_KEYS = ['ash', 'stone', 'gale', 'rift', 'night'] as const;
export type CrucibleTierKey = (typeof CRUCIBLE_TIER_KEYS)[number];

export const CRUCIBLE_MOD_KEYS = ['fury_surge', 'iron_posture', 'void_eclipse', 'dry_flask'] as const;
export type CrucibleModKey = (typeof CRUCIBLE_MOD_KEYS)[number];

export const BRIEFING_EVENT_KEYS = [
  'blood_moon',
  'sky_storm',
  'gloom_march',
  'solar_eclipse',
  'night_wake',
] as const;
export type BriefingEventKey = (typeof BRIEFING_EVENT_KEYS)[number];

export type CrucibleGradeLetter = 'S' | 'A' | 'B' | 'C';

export interface CrucibleTierChipView {
  readonly id: CrucibleTierKey;
  readonly roman: string;
  readonly name: string;
  readonly gpText: string;
  readonly bestGrade: CrucibleGradeLetter | null;
  readonly gradeText: string;
  readonly cleared: boolean;
  readonly accent: Colour;
}

export interface CrucibleModRowView {
  readonly id: CrucibleModKey;
  readonly name: string;
  readonly effect: string;
  readonly bonusText: string;
  readonly active: boolean;
  readonly accent: Colour;
}

export interface WorldEventRowView {
  readonly id: BriefingEventKey;
  readonly name: string;
  readonly locus: string;
  readonly powerTag: string;
  readonly dropsSummary: string;
  readonly active: boolean;
  readonly tracked: boolean;
  readonly accent: Colour;
}

export interface CrucibleBriefingWords {
  readonly tasksTab: string;
  readonly bestiaryTab: string;
  readonly worldTab: string;
  readonly crucibleTab: string;
  readonly modsHead: string;
  readonly rewardLabel: string;
  readonly beginBtn: string;
  readonly eventsTitle: string;
  readonly evLive: string;
  readonly evTracked: string;
  readonly evDormant: string;
}

export interface CrucibleBriefingSpreadView {
  readonly selectedTier: CrucibleTierKey;
  readonly tiers: readonly CrucibleTierChipView[];
  readonly mods: readonly CrucibleModRowView[];
  readonly parLine: string;
  readonly sParTag: string;
  readonly rewardMultiplier: number;
  readonly multiplierText: string;
  readonly events: readonly WorldEventRowView[];
  readonly activeEventCount: number;
  readonly trackedEventId: BriefingEventKey | null;
  readonly eventsTally: string;
  readonly words: CrucibleBriefingWords;
  onTasksMode(): void;
  onBestiaryMode(): void;
  onEncountersMode(): void;
  onSelectTier(id: CrucibleTierKey): void;
  onToggleMod(id: CrucibleModKey): void;
  onBeginTrial(): void;
  onFocusEvent(id: BriefingEventKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const TIER_CHIPS_LAYOUT: readonly [number, number][] = [
  [0, 24],
  [26, 24],
  [51, 24],
  [76, 24],
  [102, 24],
];
const MOD_TOP = 57;
const MOD_STEP = 14;
const MOD_H = 13;
const EVENT_TOP = 14;
const EVENT_STEP = 26;
const EVENT_H = 25;
const BEGIN_Y = Math.min(131, PAGE_FOOT - 17);

/** Normalize text to the exact glyph set supported by SMALL (ASCII uppercase/digits + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\|/g, '/')
    .replace(/;/g, ',')
    .replace(/&/g, '+')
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

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

function gradeDotColour(grade: CrucibleGradeLetter): Colour {
  if (grade === 'S') return 'ember.hi';
  if (grade === 'A') return 'growth.lt';
  if (grade === 'B') return 'arm.lt';
  return 'clay.lt';
}

function gradeTextColour(grade: CrucibleGradeLetter | null): Colour {
  if (grade === 'S') return 'ember.dk';
  if (grade === 'A') return 'growth.dk';
  if (grade === 'B') return 'arm.dk';
  if (grade === 'C') return 'ink';
  return 'ink.faded';
}

/** Build the left and right page nodes (each 126 x 148) for the Crucible Trials & World-Events Briefing spread. */
export function crucibleBriefingPages(v: CrucibleBriefingSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const tiers = v.tiers.slice(0, 5);
  const sel = tiers.find((t) => t.id === v.selectedTier) ?? tiers[0] ?? null;
  const mods = v.mods.slice(0, 4);
  const activeModCount = mods.filter((m) => m.active).length;

  // ---- Left Page (126 x 148): 4 Mode Pills + 5 Tier Chips + Tier Card + 4 Mods + Footer + Begin ----
  const left: Node[] = [
    smallPill('cr.mode.tasks', 0, 0, 25, cutSmall(w.tasksTab, 21), false, () => v.onTasksMode()),
    smallPill('cr.mode.bestiary', 27, 0, 29, cutSmall(w.bestiaryTab, 25), false, () => v.onBestiaryMode()),
    smallPill('cr.mode.encounters', 58, 0, 27, cutSmall(w.worldTab, 23), false, () => v.onEncountersMode()),
    smallPill('cr.mode.crucible', 87, 0, 39, cutSmall(w.crucibleTab, 35), true, () => {}, { activeBg: 'blood.dk' }),
  ];

  // y = 14..24: 5 Tier Selector Chips across 126px
  tiers.forEach((tier, i) => {
    const [tx, tw] = TIER_CHIPS_LAYOUT[i];
    const active = sel !== null && tier.id === sel.id;
    const romanTxt = cutSmall(tier.roman, tw - 6);
    const dotCol = tier.bestGrade ? gradeDotColour(tier.bestGrade) : null;
    left.push({
      id: `cr.tier.${tier.id}`,
      x: tx,
      y: 14,
      w: tw,
      h: 10,
      takes: true,
      focus: true,
      read: { label: tier.name, on: active },
      on: { click: () => v.onSelectTier(tier.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
        const fill: Colour = active ? tier.accent : live.hover ? 'clay.lt' : 'clay.face';
        const textCol: Colour = active ? 'salt' : 'ink';
        g.fill(0, 0, tw, 10, border);
        g.fill(1, 1, tw - 2, 8, fill);
        g.text(romanTxt, centreX(romanTxt, 0, tw, SMALL), 2, textCol, false, SMALL);
        if (dotCol) {
          g.fill(tw - 4, 2, 2, 2, dotCol);
        }
      },
    });
  });

  // y = 27..45: Selected Tier Info Card (w = 126, h = 18, recessed clay box)
  const parTxt = cutSmall(v.parLine, 118);
  const gradeTxt = sel ? cutSmall(sel.bestGrade ?? '--', 16) : '--';
  const gradeW = measure(gradeTxt, SMALL);
  const gpTxt = sel ? cutSmall(sel.gpText, 36) : '';
  const gpW = gpTxt ? measure(gpTxt, SMALL) : 0;
  const gradeX = PW - 3 - gradeW;
  const gpX = gpW > 0 ? gradeX - 4 - gpW : gradeX;
  const selNameMaxW = Math.min(74, Math.max(20, gpX - 5 - 3));
  const selNameTxt = sel ? cutSmall(sel.name, selNameMaxW) : '';

  left.push({
    id: 'cr.tier.card',
    x: 0,
    y: 27,
    w: PW,
    h: 18,
    read: { text: sel ? `${sel.name} ${sel.gpText} ${sel.gradeText} ${v.parLine}` : v.parLine },
    paint: (g) => {
      g.fill(0, 0, PW, 18, 'clay.sh');
      g.fill(1, 1, PW - 2, 16, 'clay.face');
      if (sel) {
        g.fill(1, 1, 2, 16, sel.accent);
        g.text(selNameTxt, 5, 2, 'ink', false, SMALL);
        if (gpTxt) g.text(gpTxt, gpX, 2, 'ink.faded', false, SMALL);
        g.text(gradeTxt, gradeX, 2, gradeTextColour(sel.bestGrade), false, SMALL);
      }
      g.text(parTxt, 5, 10, 'ink.faded', false, SMALL);
    },
  });

  // y = 48..55: Modifiers header (merged node -> zero overlap)
  const modCountTxt = cleanSmall(`${activeModCount}/${mods.length}`);
  const modCountW = measure(modCountTxt, SMALL);
  const modsHeadTxt = cutSmall(w.modsHead, Math.max(24, PW - modCountW - 4));
  left.push({
    x: 0,
    y: 48,
    w: PW,
    h: 7,
    read: { text: `${w.modsHead} ${activeModCount}/${mods.length}` },
    paint: (g) => {
      g.text(modsHeadTxt, 0, 1, 'ink.faded', false, SMALL);
      g.text(modCountTxt, PW - modCountW, 1, activeModCount > 0 ? 'ember.dk' : 'ink.faded', false, SMALL);
    },
  });

  // y = 57..112: 4 Modifier Toggle Rows (y = 57 + i * 14, h = 13, w = 126)
  mods.forEach((mod, i) => {
    const my = MOD_TOP + i * MOD_STEP;
    const bonusTxt = cutSmall(mod.bonusText, 34);
    const bonusW = measure(bonusTxt, SMALL);
    const nameMaxW = Math.max(24, PW - 3 - bonusW - 4 - 5);
    const nameTxt = cutSmall(mod.name, nameMaxW);
    const effectTxt = cutSmall(mod.effect, 118);

    left.push({
      id: `cr.mod.${mod.id}`,
      x: 0,
      y: my,
      w: PW,
      h: MOD_H,
      takes: true,
      focus: true,
      read: { label: `${mod.name} ${mod.bonusText}`, on: mod.active },
      on: { click: () => v.onToggleMod(mod.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : mod.active ? 'root.0' : 'clay.sh';
        const fill: Colour = mod.active
          ? (live.hover ? 'root.2' : 'root.1')
          : (live.hover ? 'clay.lt' : 'clay.face');
        g.fill(0, 0, PW, MOD_H, border);
        g.fill(1, 1, PW - 2, MOD_H - 2, fill);
        if (mod.active) {
          g.fill(1, 1, 2, MOD_H - 2, mod.accent);
        }
        g.text(nameTxt, 5, 1, mod.active ? 'salt' : 'ink', false, SMALL);
        g.text(bonusTxt, PW - 3 - bonusW, 1, mod.active ? 'ember.hi' : 'ink.faded', false, SMALL);
        g.text(effectTxt, 5, 7, mod.active ? 'root.4' : 'ink.faded', false, SMALL);
      },
    });
  });

  // y = 115: Divider rule
  left.push(rule(115));

  // y = 118..128: Live Multiplier & S-Par Footer (merged node)
  const sParTxt = cutSmall(v.sParTag, 56);
  const sParW = measure(sParTxt, SMALL);
  const multTxt = cutSmall(v.multiplierText, 28);
  const multW = measure(multTxt, SMALL);
  const rewardLabelMaxW = Math.max(16, PW - sParW - multW - 8);
  const rewardLabelTxt = cutSmall(w.rewardLabel, rewardLabelMaxW);
  const rewardLabelW = measure(rewardLabelTxt, SMALL);
  const boosted = v.rewardMultiplier > 1.001;

  left.push({
    id: 'cr.footer',
    x: 0,
    y: 118,
    w: PW,
    h: 10,
    read: { text: `${w.rewardLabel} ${v.multiplierText} ${v.sParTag}` },
    paint: (g) => {
      g.text(rewardLabelTxt, 0, 2, 'ink.faded', false, SMALL);
      g.text(multTxt, rewardLabelW + 3, 2, boosted ? 'ember.dk' : 'ink', false, SMALL);
      g.text(sParTxt, PW - sParW, 2, 'ink.faded', false, SMALL);
    },
  });

  // y = 131..145: Begin Trial Button (x = 0, y = 131, w = 126, h = 14, activeBg: 'blood.dk')
  const beginTxt = cutSmall(w.beginBtn, PW - 8);
  left.push({
    id: 'cr.btn.begin',
    x: 0,
    y: BEGIN_Y,
    w: PW,
    h: 14,
    takes: true,
    focus: true,
    read: { label: w.beginBtn, on: true },
    on: { click: () => v.onBeginTrial() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      const fill: Colour = live.hover ? 'blood' : 'blood.dk';
      g.fill(0, 0, PW, 14, border);
      g.fill(1, 1, PW - 2, 12, fill);
      g.text(beginTxt, centreX(beginTxt, 0, PW, SMALL), Math.floor((14 - SMALL.height) / 2), 'salt', false, SMALL);
    },
  });

  // ---- Right Page (126 x 148): World Events Briefing ----
  const tallyTxt = cutSmall(v.eventsTally, 36);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 88, text: cut(w.eventsTitle, 88) }),
    {
      x: 90,
      y: 0,
      w: 36,
      h: 12,
      read: { text: v.eventsTally },
      paint: (g) => {
        g.text(tallyTxt, 36 - tallyW, 3, v.activeEventCount > 0 ? 'blood.dk' : 'ink.faded', false, SMALL);
        g.fill(0, 11, 36, 1, 'clay.sh');
      },
    },
  ];

  // y = 14..143: 5 World-Event Briefing Cards (y = 14 + i * 26, h = 25, w = 126)
  const events = v.events.slice(0, 5);
  events.forEach((ev, i) => {
    const ey = EVENT_TOP + i * EVENT_STEP;
    const isHighlighted = ev.active || ev.tracked;
    const statusRaw = ev.active ? w.evLive : ev.tracked ? w.evTracked : w.evDormant;
    const statusTxt = cutSmall(statusRaw, 38);
    const statusW = measure(statusTxt, SMALL);
    const pillPad = ev.active || ev.tracked ? 4 : 0;
    const pillW = statusW + pillPad;
    const pillX = PW - 3 - pillW;
    const nameMaxW = Math.min(78, Math.max(24, pillX - 5 - 3));
    const nameTxt = cutSmall(ev.name, nameMaxW);

    const powerTxt = cutSmall(ev.powerTag, 36);
    const powerW = measure(powerTxt, SMALL);
    const locusMaxW = Math.min(80, Math.max(24, PW - 3 - powerW - 3 - 5));
    const locusTxt = cutSmall(ev.locus, locusMaxW);
    const dropsTxt = cutSmall(ev.dropsSummary, 118);

    right.push({
      id: `cr.ev.${ev.id}`,
      x: 0,
      y: ey,
      w: PW,
      h: EVENT_H,
      takes: true,
      focus: true,
      read: { label: `${ev.name} ${statusRaw}`, on: isHighlighted },
      on: { click: () => v.onFocusEvent(ev.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : isHighlighted ? 'root.0' : 'clay.sh';
        const fill: Colour = ev.tracked || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, EVENT_H, border);
        g.fill(1, 1, PW - 2, EVENT_H - 2, fill);
        g.fill(1, 1, 2, EVENT_H - 2, ev.accent);

        // Row 1 (y = 2): Event name + right-aligned Status Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        if (ev.active) {
          g.fill(pillX, 1, pillW, 7, 'blood.dk');
          g.text(statusTxt, centreX(statusTxt, pillX, pillW, SMALL), 2, 'salt', false, SMALL);
        } else if (ev.tracked) {
          g.fill(pillX, 1, pillW, 7, 'ember.dk');
          g.text(statusTxt, centreX(statusTxt, pillX, pillW, SMALL), 2, 'salt', false, SMALL);
        } else {
          g.text(statusTxt, PW - 3 - statusW, 2, 'ink.faded', false, SMALL);
        }

        // Row 2 (y = 10): Locus on left + right-aligned powerTag
        g.text(locusTxt, 5, 10, 'ink.faded', false, SMALL);
        g.text(powerTxt, PW - 3 - powerW, 10, 'ember.dk', false, SMALL);

        // Row 3 (y = 17): Drops summary
        g.text(dropsTxt, 5, 17, 'ink', false, SMALL);
      },
    });
  });

  return { left, right };
}
