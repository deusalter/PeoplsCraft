// Build Loadout Presets & Combat Telemetry spread inside the Journal's Crew section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const BUILD_ARCHETYPE_KEYS = ['vanguard', 'skirmisher', 'arcanist', 'nightstalker'] as const;
export type BuildArchetypeKey = (typeof BUILD_ARCHETYPE_KEYS)[number];

export const DAMAGE_CHANNEL_KEYS = ['physical', 'ember', 'storm', 'frost_rift'] as const;
export type DamageChannelKey = (typeof DAMAGE_CHANNEL_KEYS)[number];

export interface BuildPresetSlotView {
  readonly id: BuildArchetypeKey;
  readonly name: string;
  readonly roleTag: string;
  readonly accent: Colour;
  readonly saved: boolean;
  readonly active: boolean;
  readonly gearPower: number;
  readonly gearPowerText: string;
  readonly synergyBadge: string;
  readonly summaryLine: string;
  readonly detailLine: string;
}

export interface DamageShareRowView {
  readonly channel: DamageChannelKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly damage: number;
  readonly pct: number;
  readonly accent: Colour;
}

export interface CombatTelemetryView {
  readonly dpsText: string;
  readonly peakHitText: string;
  readonly parryLine: string;
  readonly staggerLine: string;
  readonly masteryLine: string;
  readonly hasData: boolean;
  readonly shares: readonly DamageShareRowView[];
}

export interface BuildPresetsWords {
  readonly crewTab: string;
  readonly buildTab: string;
  readonly presetsTab: string;
  readonly milestonesTab: string;
  readonly forgeTab?: string;
  readonly telemetryTitle: string;
  readonly saveBtn: string;
  readonly equipBtn: string;
  readonly activeBtn: string;
  readonly clearBtn: string;
  readonly resetBtn: string;
  readonly dpsLabel: string;
  readonly peakHitLabel: string;
  readonly sharesHead: string;
}

export interface BuildPresetsSpreadView {
  readonly slots: readonly BuildPresetSlotView[];
  readonly selectedSlotId: BuildArchetypeKey;
  readonly telemetry: CombatTelemetryView;
  readonly words: BuildPresetsWords;
  onCrewMode(): void;
  onBuildMode(): void;
  onMilestonesMode(): void;
  onForgeMode?(): void;
  onSelectSlot(id: BuildArchetypeKey): void;
  onSaveSlot(id: BuildArchetypeKey): void;
  onEquipSlot(id: BuildArchetypeKey): void;
  onClearSlot(id: BuildArchetypeKey): void;
  onResetTelemetry(): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_H = 25;
const CARD_STEP = 27;
const ACTION_Y = Math.min(132, PAGE_FOOT - 13);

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

function actionBtn(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  active: boolean,
  activeBg: Colour,
  onPress: () => void,
  disabled = false,
): Node {
  const txt = cutSmall(label, w - 6);
  return {
    id,
    x,
    y,
    w,
    h,
    takes: !disabled,
    focus: !disabled,
    read: { label, on: active },
    on: disabled ? undefined : { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = disabled ? 'clay.sh' : live.focus && !live.hover ? 'salt' : 'root.0';
      const fill: Colour = disabled
        ? 'clay.face'
        : active
          ? activeBg
          : live.hover
            ? 'clay.lt'
            : 'clay.face';
      const textCol: Colour = disabled ? 'ink.faded' : active ? 'salt' : 'ink';
      g.fill(0, 0, w, h, border);
      g.fill(1, 1, w - 2, h - 2, fill);
      g.text(txt, centreX(txt, 0, w, SMALL), Math.floor((h - SMALL.height) / 2), textCol, false, SMALL);
    },
  };
}

/** Build the left and right page nodes (each 126 x 148) for the Build Loadout Presets & Combat Telemetry spread. */
export function buildPresetsPages(v: BuildPresetsSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const slots = v.slots.slice(0, 4);
  const sel = slots.find((s) => s.id === v.selectedSlotId) ?? slots[0] ?? null;

  // ---- Left Page (126 x 148): 4 Mode Pills + 4 Archetype Loadout Cards + Action Bar ----
  const hasForge = Boolean(v.onForgeMode && w.forgeTab);
  const left: Node[] = hasForge
    ? [
      smallPill('bp.mode.crew', 0, 0, 25, cutSmall(w.crewTab, 21), false, () => v.onCrewMode()),
      smallPill('bp.mode.build', 27, 0, 28, cutSmall(w.buildTab, 24), false, () => v.onBuildMode()),
      smallPill('bp.mode.presets', 57, 0, 37, cutSmall(w.presetsTab, 33), true, () => {}, { activeBg: 'ember.dk' }),
      smallPill('bp.mode.forge', 96, 0, 30, cutSmall(w.forgeTab!, 26), false, () => v.onForgeMode?.()),
    ]
    : [
      smallPill('bp.mode.crew', 0, 0, 26, cutSmall(w.crewTab, 22), false, () => v.onCrewMode()),
      smallPill('bp.mode.build', 28, 0, 27, cutSmall(w.buildTab, 23), false, () => v.onBuildMode()),
      smallPill('bp.mode.presets', 57, 0, 34, cutSmall(w.presetsTab, 30), true, () => {}, { activeBg: 'ember.dk' }),
      smallPill('bp.mode.milestones', 93, 0, 33, cutSmall(w.milestonesTab, 29), false, () => v.onMilestonesMode()),
    ];

  // y = 14..120: 4 Archetype Loadout Cards (y = 14 + i * 27, h = 25, w = 126)
  slots.forEach((slot, i) => {
    const cy = 14 + i * CARD_STEP;
    const chosen = sel !== null && slot.id === sel.id;
    const gpTxt = cutSmall(slot.gearPowerText, 34);
    const gpW = measure(gpTxt, SMALL);
    const gpX = PW - 3 - gpW;
    const actTxt = slot.active ? cutSmall(w.activeBtn, 28) : '';
    const actPillW = actTxt ? measure(actTxt, SMALL) + 4 : 0;
    const actPillX = actPillW > 0 ? gpX - 3 - actPillW : gpX;
    const nameMaxW = Math.max(20, (actPillW > 0 ? actPillX : gpX) - 3 - 5);
    const nameTxt = cutSmall(slot.name, nameMaxW);
    const sumTxt = cutSmall(slot.summaryLine, 118);
    const synTxt = cutSmall(slot.synergyBadge, 36);
    const synW = synTxt ? measure(synTxt, SMALL) : 0;
    const detailMaxW = synW > 0 ? Math.min(80, Math.max(20, PW - 3 - synW - 3 - 5)) : 118;
    const detailTxt = cutSmall(slot.detailLine, detailMaxW);

    left.push({
      id: `bp.slot.${slot.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: { label: `${slot.name} ${slot.gearPowerText}`, on: chosen },
      on: { click: () => v.onSelectSlot(slot.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : chosen ? 'root.0' : 'clay.sh';
        const fill: Colour = chosen || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, slot.accent);

        // Row 1 (y = 2): Archetype name + optional ACTIVE pill + right-aligned Gear Power
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        if (actPillW > 0) {
          g.fill(actPillX, 1, actPillW, 7, 'growth.dk');
          g.text(actTxt, centreX(actTxt, actPillX, actPillW, SMALL), 2, 'salt', false, SMALL);
        }
        g.text(gpTxt, gpX, 2, slot.saved ? 'ember.dk' : 'ink.faded', false, SMALL);

        // Row 2 (y = 10): Summary line
        g.text(sumTxt, 5, 10, slot.saved ? 'ink' : 'ink.faded', false, SMALL);

        // Row 3 (y = 17): Detail line + right-aligned synergy badge
        g.text(detailTxt, 5, 17, 'ink.faded', false, SMALL);
        if (synTxt) {
          g.text(synTxt, PW - 3 - synW, 17, slot.saved ? slot.accent : 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // Subtle divider above action bar (y = 126)
  left.push(rule(126));

  // y = 132..145: Action Bar (Save / Equip / Clear)
  const canUseSel = sel !== null;
  const selSaved = sel !== null && sel.saved;
  const selActive = sel !== null && sel.active;
  left.push(
    actionBtn(
      'bp.btn.save',
      0,
      ACTION_Y,
      42,
      13,
      w.saveBtn,
      true,
      'growth.dk',
      () => { if (sel) v.onSaveSlot(sel.id); },
      !canUseSel,
    ),
    actionBtn(
      'bp.btn.equip',
      44,
      ACTION_Y,
      44,
      13,
      selActive ? w.activeBtn : w.equipBtn,
      selActive,
      'ember.dk',
      () => { if (sel && sel.saved) v.onEquipSlot(sel.id); },
      !selSaved,
    ),
    actionBtn(
      'bp.btn.clear',
      90,
      ACTION_Y,
      36,
      13,
      w.clearBtn,
      false,
      'blood.dk',
      () => { if (sel && sel.saved) v.onClearSlot(sel.id); },
      !selSaved,
    ),
  );

  // ---- Right Page (126 x 148): Combat Telemetry ----
  const tel = v.telemetry;
  const dpsLabelTxt = cutSmall(w.dpsLabel, 56);
  const peakLabelTxt = cutSmall(w.peakHitLabel, 55);
  const dpsValTxt = cut(tel.dpsText, 56);
  const peakValTxt = cut(tel.peakHitText, 55);

  const stagTxt = cutSmall(tel.staggerLine, 56);
  const stagW = measure(stagTxt, SMALL);
  const parryTxt = cutSmall(tel.parryLine, Math.max(20, PW - 8 - stagW - 4));
  const masteryTxt = cutSmall(tel.masteryLine, PW - 8);
  const sharesHeadTxt = cutSmall(w.sharesHead, PW);

  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.telemetryTitle, PW) }),

    // y = 14..42: Recessed DPS & Peak Hit Hero Box (w = PW, h = 28)
    {
      id: 'bp.tel.hero',
      x: 0,
      y: 14,
      w: PW,
      h: 28,
      read: { text: `${w.dpsLabel} ${tel.dpsText}, ${w.peakHitLabel} ${tel.peakHitText}` },
      paint: (g) => {
        g.fill(0, 0, PW, 28, 'clay.sh');
        g.fill(1, 1, PW - 2, 26, 'clay.face');
        g.text(dpsLabelTxt, 4, 3, 'ink.faded', false, SMALL);
        g.text(dpsValTxt, 4, 13, tel.hasData ? 'ember.dk' : 'ink.faded');
        g.fill(63, 4, 1, 20, 'clay.sh');
        g.text(peakLabelTxt, 67, 3, 'ink.faded', false, SMALL);
        g.text(peakValTxt, 67, 13, tel.hasData ? 'blood.dk' : 'ink.faded');
      },
    },

    // y = 45..67: Parry / Stagger / Mastery Counter Box (w = PW, h = 22)
    {
      id: 'bp.tel.counters',
      x: 0,
      y: 45,
      w: PW,
      h: 22,
      read: { text: `${tel.parryLine}, ${tel.staggerLine}, ${tel.masteryLine}` },
      paint: (g) => {
        g.fill(0, 0, PW, 22, 'clay.sh');
        g.fill(1, 1, PW - 2, 20, 'clay.face');
        g.text(parryTxt, 4, 3, 'cyan.dk', false, SMALL);
        g.text(stagTxt, PW - 4 - stagW, 3, 'ember.dk', false, SMALL);
        g.text(masteryTxt, 4, 13, 'violet.dk', false, SMALL);
      },
    },

    rule(70),

    // y = 73..80: Damage Split Header
    {
      x: 0,
      y: 73,
      w: PW,
      h: 7,
      read: { text: w.sharesHead },
      paint: (g) => {
        g.text(sharesHeadTxt, 0, 0, 'ink.faded', false, SMALL);
      },
    },
  ];

  // y = 82..126: 4 Damage Share Bars (y = 82 + i * 11, h = 10)
  const shares = tel.shares.slice(0, 4);
  shares.forEach((share, i) => {
    const ry = 82 + i * 11;
    const pctClamped = Math.max(0, Math.min(100, Math.round(share.pct)));
    const pctTxt = cleanSmall(`${pctClamped}%`);
    const pctW = measure(pctTxt, SMALL);
    const labelTxt = cutSmall(share.label, Math.max(20, PW - pctW - 4));
    const fillW = Math.round((PW - 2) * (pctClamped / 100));

    right.push({
      id: `bp.ch.${share.channel}`,
      x: 0,
      y: ry,
      w: PW,
      h: 10,
      read: { text: `${share.label} ${pctClamped}%` },
      paint: (g) => {
        g.text(labelTxt, 0, 0, 'ink', false, SMALL);
        g.text(pctTxt, PW - pctW, 0, pctClamped > 0 ? 'ink' : 'ink.faded', false, SMALL);
        g.fill(0, 7, PW, 3, 'clay.pit');
        g.fill(1, 8, PW - 2, 1, 'clay.sh');
        if (fillW > 0) g.fill(1, 8, fillW, 1, share.accent);
      },
    });
  });

  // y = 132..145: Reset Session Button
  right.push(
    actionBtn(
      'bp.btn.reset',
      0,
      ACTION_Y,
      PW,
      13,
      w.resetBtn,
      false,
      'blood.dk',
      () => v.onResetTelemetry(),
      false,
    ),
  );

  return { left, right };
}
