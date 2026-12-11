// Interactive Elemental Weapon Infusions & Echo Resonance Grimoire spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const INFUSION_KEYS = ['ember_edge', 'frost_rime', 'storm_arc', 'void_eclipse'] as const;
export type InfusionKey = (typeof INFUSION_KEYS)[number];

export const ECHO_SUMMON_KEYS = [
  'solar_flare_echo',
  'frost_valkyrie_echo',
  'tempest_drake_echo',
  'nightlord_reaper_echo',
] as const;
export type EchoSummonKey = (typeof ECHO_SUMMON_KEYS)[number];

export interface InfusionCardView {
  readonly id: InfusionKey;
  readonly name: string;
  readonly procSummary: string;
  readonly bossMatchup: string;
  readonly catalystCountText: string;
  readonly ready: boolean;
  readonly statusLabel: string;
  readonly bound: boolean;
  readonly bindLabel: string;
  readonly accent: Colour;
}

export interface EchoCardView {
  readonly id: EchoSummonKey;
  readonly name: string;
  readonly signatureSkill: string;
  readonly cooldownText: string;
  readonly poiseText: string;
  readonly unlocked: boolean;
  readonly attuned: boolean;
  readonly attuneLabel: string;
  readonly accent: Colour;
}

export interface ComboReactionView {
  readonly id: string;
  readonly headerText: string;
  readonly effectText: string;
  readonly pairTag: string;
  readonly accent: Colour;
}

export interface InfusionGrimoireWords {
  readonly atlasTab: string;
  readonly shrinesTab: string;
  readonly reliquaryTab: string;
  readonly grimoireTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
}

export interface InfusionGrimoireSpreadView {
  readonly infusions: readonly InfusionCardView[];
  readonly readyTally: string;
  readonly activeInfusionId: InfusionKey;
  readonly echoes: readonly EchoCardView[];
  readonly echoTally: string;
  readonly selectedEchoId: EchoSummonKey;
  readonly combo: ComboReactionView;
  readonly words: InfusionGrimoireWords;
  onAtlasMode(): void;
  onShrinesMode(): void;
  onReliquaryMode(): void;
  onBindInfusion(id: InfusionKey): void;
  onAttuneEcho(id: EchoSummonKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const INF_CARD_TOP = 25;
const INF_CARD_STEP = 30;
const INF_CARD_H = 28;
const ECHO_CARD_TOP = 14;
const ECHO_CARD_STEP = 26;
const ECHO_CARD_H = 24;
const COMBO_Y = 122;
const COMBO_H = 23;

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

/** Build the left and right page nodes (each 126 x 148) for the Elemental Weapon Infusions & Echo Resonance Grimoire spread. */
export function infusionGrimoirePages(v: InfusionGrimoireSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const infusions = v.infusions.slice(0, 4);
  const echoes = v.echoes.slice(0, 4);
  const anyReady = infusions.some((inf) => inf.ready);
  const anyEchoUnlocked = echoes.some((ec) => ec.unlocked);

  // ---- Left Page (126 x 148): Elemental Weapon Infusions ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 26 + 2 + 32 + 2 + 36 = 126)
  const left: Node[] = [
    smallPill('gr.mode.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('gr.mode.shrines', 28, 0, 26, cutSmall(w.shrinesTab, 22), false, () => v.onShrinesMode()),
    smallPill('gr.mode.reliquary', 56, 0, 32, cutSmall(w.reliquaryTab, 28), false, () => v.onReliquaryMode()),
    smallPill('gr.mode.grimoire', 90, 0, 36, cutSmall(w.grimoireTab, 32), true, () => {}, { activeBg: 'violet.dk' }),
  ];

  // y = 13..20 (h = 8): Left Header Bar + 1px divider rule at y = 22
  const readyTallyTxt = cutSmall(v.readyTally, 56);
  const readyTallyW = measure(readyTallyTxt, SMALL);
  const leftTitleTxt = cutSmall(w.leftTitle, Math.max(24, PW - readyTallyW - 4));
  left.push({
    id: 'gr.left.head',
    x: 0,
    y: 13,
    w: PW,
    h: 8,
    read: { text: `${w.leftTitle} ${v.readyTally}` },
    paint: (g) => {
      g.text(leftTitleTxt, 0, 1, 'ink', false, SMALL);
      g.text(readyTallyTxt, PW - readyTallyW, 1, anyReady ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });
  left.push(rule(22));

  // y = 25..143: 4 Infusion Cards (y = 25 + i * 30, h = 28, w = 126)
  infusions.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - INF_CARD_H, INF_CARD_TOP + i * INF_CARD_STEP);

    // Row 1: Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 44);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2: Proc Summary + right-aligned Catalyst Count
    const catTxt = cutSmall(card.catalystCountText, 44);
    const catW = measure(catTxt, SMALL);
    const procMaxW = Math.max(20, PW - 3 - catW - 3 - 5);
    const procTxt = cutSmall(card.procSummary, procMaxW);

    // Row 3: Boss Matchup + right-aligned Bind pill/label
    const bindTxt = cutSmall(card.bindLabel, 38);
    const bindW = measure(bindTxt, SMALL);
    const bindPillW = bindW + 4;
    const bindPillX = PW - 3 - bindPillW;
    const matchRightEdge = card.bound ? bindPillX : PW - 3 - bindW;
    const matchMaxW = Math.max(20, matchRightEdge - 5 - 3);
    const matchTxt = cutSmall(card.bossMatchup, matchMaxW);

    const accentTextCol = darkAccent(card.accent);

    left.push({
      id: `gr.inf.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: INF_CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.procSummary} ${card.catalystCountText} ${card.statusLabel}`,
        on: card.bound,
      },
      on: { click: () => v.onBindInfusion(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.bound ? 'root.0' : 'clay.sh';
        const fill: Colour = card.bound || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, INF_CARD_H, border);
        g.fill(1, 1, PW - 2, INF_CARD_H - 2, fill);
        g.fill(1, 1, 2, INF_CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Status Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.ready ? 'growth.dk' : 'blood.dk');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Proc Summary + Catalyst Count
        g.text(procTxt, 5, 11, accentTextCol, false, SMALL);
        g.text(catTxt, PW - 3 - catW, 11, card.ready ? 'growth.dk' : 'blood.dk', false, SMALL);

        // Row 3 (y = 19): Boss Matchup + Bind pill/text
        g.text(matchTxt, 5, 19, 'ink.faded', false, SMALL);
        if (card.bound) {
          g.fill(bindPillX, 18, bindPillW, 7, 'ember.dk');
          g.text(bindTxt, centreX(bindTxt, bindPillX, bindPillW, SMALL), 19, 'salt', false, SMALL);
        } else {
          g.text(bindTxt, PW - 3 - bindW, 19, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // ---- Right Page (126 x 148): Echo Resonance & Live Combo Reaction ----
  // y = 0..11: Page heading (x=0, w=82) + right-aligned echo tally (x=84, y=2, w=42, h=9)
  const echoTallyTxt = cutSmall(v.echoTally, 42);
  const echoTallyW = measure(echoTallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 82, text: cut(w.rightTitle, 82) }),
    {
      id: 'gr.right.tally',
      x: 84,
      y: 2,
      w: 42,
      h: 9,
      read: { text: v.echoTally },
      paint: (g) => {
        g.text(echoTallyTxt, 42 - echoTallyW, 2, anyEchoUnlocked ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
  ];

  // y = 14..116: 4 Echo Cards (y = 14 + i * 26, h = 24, w = 126)
  echoes.forEach((card, i) => {
    const cy = ECHO_CARD_TOP + i * ECHO_CARD_STEP;

    // Row 1 (y = 2): Name + right-aligned Attune pill/label
    const attuneTxt = cutSmall(card.attuneLabel, 40);
    const attuneW = measure(attuneTxt, SMALL);
    const attunePillW = attuneW + 4;
    const attunePillX = PW - 3 - attunePillW;
    const nameRightEdge = card.attuned ? attunePillX : PW - 3 - attuneW;
    const nameMaxW = Math.max(20, nameRightEdge - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 9): Signature Skill + right-aligned Poise
    const poiseTxt = cutSmall(card.poiseText, 44);
    const poiseW = measure(poiseTxt, SMALL);
    const skillMaxW = Math.max(20, PW - 3 - poiseW - 3 - 5);
    const skillTxt = cutSmall(card.signatureSkill, skillMaxW);

    // Row 3 (y = 16): Cooldown text + right-aligned unlock indicator pip
    const cdTxt = cutSmall(card.cooldownText, PW - 16);

    const accentTextCol = darkAccent(card.accent);

    right.push({
      id: `gr.echo.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: ECHO_CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.signatureSkill} ${card.poiseText} ${card.cooldownText}`,
        on: card.attuned,
      },
      on: { click: () => v.onAttuneEcho(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.attuned ? 'root.0' : 'clay.sh';
        const fill: Colour = card.attuned || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, ECHO_CARD_H, border);
        g.fill(1, 1, PW - 2, ECHO_CARD_H - 2, fill);
        g.fill(1, 1, 2, ECHO_CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Attune pill/text
        g.text(nameTxt, 5, 2, card.unlocked ? 'ink' : 'ink.faded', false, SMALL);
        if (card.attuned) {
          g.fill(attunePillX, 1, attunePillW, 7, 'violet.dk');
          g.text(attuneTxt, centreX(attuneTxt, attunePillX, attunePillW, SMALL), 2, 'salt', false, SMALL);
        } else {
          g.text(attuneTxt, PW - 3 - attuneW, 2, 'ink.faded', false, SMALL);
        }

        // Row 2 (y = 9): Signature Skill + Poise
        g.text(skillTxt, 5, 9, card.unlocked ? accentTextCol : 'ink.faded', false, SMALL);
        g.text(poiseTxt, PW - 3 - poiseW, 9, card.unlocked ? 'ink' : 'ink.faded', false, SMALL);

        // Row 3 (y = 16): Cooldown + unlock pip
        g.text(cdTxt, 5, 16, 'ink.faded', false, SMALL);
        g.fill(PW - 7, 17, 4, 4, card.unlocked ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  // y = 119 (h = 1): divider rule
  right.push(rule(119));

  // y = 122..145 (h = 23): Live Elemental Combo Reaction Banner
  const combo = v.combo;
  const comboDark = darkAccent(combo.accent);
  const comboHeadTxt = cutSmall(combo.headerText, PW - 8);
  const pairTxt = cutSmall(combo.pairTag, 64);
  const pairW = measure(pairTxt, SMALL);
  const pairPillW = pairW + 4;
  const pairPillX = PW - 3 - pairPillW;
  const fullEffTxt = cutSmall(combo.effectText, PW - 8);
  const fullEffW = measure(fullEffTxt, SMALL);
  const fitsTwoRows = 5 + fullEffW + 3 <= pairPillX;
  const effTxt = fitsTwoRows ? fullEffTxt : cutSmall(combo.effectText, PW - 8);

  right.push({
    id: 'gr.combo.card',
    x: 0,
    y: COMBO_Y,
    w: PW,
    h: COMBO_H,
    read: { text: `${combo.headerText} ${combo.effectText} ${combo.pairTag}` },
    paint: (g) => {
      g.fill(0, 0, PW, COMBO_H, comboDark);
      g.fill(1, 1, PW - 2, COMBO_H - 2, 'clay.lt');
      g.fill(1, 1, 2, COMBO_H - 2, combo.accent);

      if (fitsTwoRows) {
        // Row 1 (y = 3): Combo header
        g.text(comboHeadTxt, 5, 3, comboDark, false, SMALL);
        // Row 2 (y = 12): Effect text + right-aligned pairTag pill
        g.text(effTxt, 5, 12, 'ink', false, SMALL);
        g.fill(pairPillX, 11, pairPillW, 7, comboDark);
        g.text(pairTxt, centreX(pairTxt, pairPillX, pairPillW, SMALL), 12, 'salt', false, SMALL);
      } else {
        // 3-row layout inside h = 23 (y = 2, 9, 16) so neither effectText nor pairTag truncates
        g.text(comboHeadTxt, 5, 2, comboDark, false, SMALL);
        g.text(effTxt, 5, 9, 'ink', false, SMALL);
        g.fill(pairPillX, 15, pairPillW, 7, comboDark);
        g.text(pairTxt, centreX(pairTxt, pairPillX, pairPillW, SMALL), 16, 'salt', false, SMALL);
      }
    },
  });

  return { left, right };
}
