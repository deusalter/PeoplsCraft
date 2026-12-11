// Interactive Elemental Wayshrines & Realm Gateways spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const WAYSHRINE_KEYS = ['sunfire', 'tideglass', 'gale', 'starfall'] as const;
export type WayshrineKey = (typeof WAYSHRINE_KEYS)[number];

export const REALM_PORTAL_KEYS = [
  'hollow_caldera',
  'skyrift_citadel',
  'crucible_trial',
  'nightlord_rift',
] as const;
export type RealmPortalKey = (typeof REALM_PORTAL_KEYS)[number];

export interface WayshrineCardView {
  readonly id: WayshrineKey;
  readonly name: string;
  readonly boonTitle: string;
  readonly bonusText: string;
  readonly locationHint: string;
  readonly active: boolean;
  readonly remainingSec: number;
  readonly statusLabel: string;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface RealmPortalCardView {
  readonly id: RealmPortalKey;
  readonly name: string;
  readonly destinationRealm: string;
  readonly powerText: string;
  readonly bossThreat: string;
  readonly attuned: boolean;
  readonly focused: boolean;
  readonly statusLabel: string;
  readonly focusLabel: string;
  readonly accent: Colour;
}

export interface ShrinesPortalsWords {
  readonly standingTab: string;
  readonly townTab: string;
  readonly atlasTab: string;
  readonly shrinesTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
}

export interface ShrinesPortalsSpreadView {
  readonly shrines: readonly WayshrineCardView[];
  readonly activeTally: string;
  readonly trackedShrineId: WayshrineKey | null;
  readonly portals: readonly RealmPortalCardView[];
  readonly attunedTally: string;
  readonly focusedPortalId: RealmPortalKey | null;
  readonly words: ShrinesPortalsWords;
  onStandingMode(): void;
  onTownMode(): void;
  onAtlasMode(): void;
  onTrackShrine(id: WayshrineKey): void;
  onFocusPortal(id: RealmPortalKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 25;
const CARD_STEP = 30;
const CARD_H = 28;
const PIP_XS: readonly number[] = [0, 6, 12, 18];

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

/** Build the left and right page nodes (each 126 x 148) for the Elemental Wayshrines & Realm Gateways spread. */
export function shrinesPortalsPages(v: ShrinesPortalsSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const shrines = v.shrines.slice(0, 4);
  const portals = v.portals.slice(0, 4);
  const anyActive = shrines.some((s) => s.active);
  const anyAttuned = portals.some((p) => p.attuned);

  // ---- Left Page (126 x 148): Elemental Wayshrines ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills matching atlas.ts
  const left: Node[] = [
    smallPill('sh.mode.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
    smallPill('sh.mode.town', 40, 0, 26, cutSmall(w.townTab, 22), false, () => v.onTownMode()),
    smallPill('sh.mode.atlas', 68, 0, 28, cutSmall(w.atlasTab, 24), false, () => v.onAtlasMode()),
    smallPill('sh.mode.shrines', 98, 0, 28, cutSmall(w.shrinesTab, 24), true, () => {}, { activeBg: 'cyan.dk' }),
  ];

  // y = 13..20 (h = 8): Left Header Bar + 1px divider rule at y = 22
  const activeTallyTxt = cutSmall(v.activeTally, 56);
  const activeTallyW = measure(activeTallyTxt, SMALL);
  const leftTitleTxt = cutSmall(w.leftTitle, Math.max(24, PW - activeTallyW - 4));
  left.push({
    id: 'sh.left.head',
    x: 0,
    y: 13,
    w: PW,
    h: 8,
    read: { text: `${w.leftTitle} ${v.activeTally}` },
    paint: (g) => {
      g.text(leftTitleTxt, 0, 1, 'ink', false, SMALL);
      g.text(activeTallyTxt, PW - activeTallyW, 1, anyActive ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });
  left.push(rule(22));

  // y = 25..143: 4 Wayshrine Cards (y = 25 + i * 30, h = 28, w = 126)
  shrines.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);

    // Row 1: Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 48);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2: Boon title + right-aligned bonus text (leave >= 3px gap)
    const bonusTxt = cutSmall(card.bonusText, 64);
    const bonusW = measure(bonusTxt, SMALL);
    const boonMaxW = Math.max(20, PW - 3 - bonusW - 3 - 5);
    const boonTxt = cutSmall(card.boonTitle, boonMaxW);

    // Row 3: Location hint + right-aligned Track pill/label
    const trackTxt = cutSmall(card.trackLabel, 38);
    const trackW = measure(trackTxt, SMALL);
    const trackPillW = trackW + 4;
    const trackPillX = PW - 3 - trackPillW;
    const locRightEdge = card.tracked ? trackPillX : PW - 3 - trackW;
    const locMaxW = Math.max(20, locRightEdge - 5 - 3);
    const locTxt = cutSmall(card.locationHint, locMaxW);

    const accentTextCol = darkAccent(card.accent);

    left.push({
      id: `sh.card.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.boonTitle} ${card.bonusText} ${card.statusLabel}`,
        on: card.tracked || card.active,
      },
      on: { click: () => v.onTrackShrine(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.tracked ? 'root.0' : 'clay.sh';
        const fill: Colour = card.tracked || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Status Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.active ? 'growth.dk' : 'clay.sh');
        g.text(
          statusTxt,
          centreX(statusTxt, statusPillX, statusPillW, SMALL),
          2,
          card.active ? 'salt' : 'ink.faded',
          false,
          SMALL,
        );

        // Row 2 (y = 11): Boon title + Bonus text
        g.text(boonTxt, 5, 11, accentTextCol, false, SMALL);
        g.text(bonusTxt, PW - 3 - bonusW, 11, 'ink', false, SMALL);

        // Row 3 (y = 19): Location hint + Track pill/text
        g.text(locTxt, 5, 19, 'ink.faded', false, SMALL);
        if (card.tracked) {
          g.fill(trackPillX, 18, trackPillW, 7, 'ember.dk');
          g.text(trackTxt, centreX(trackTxt, trackPillX, trackPillW, SMALL), 19, 'salt', false, SMALL);
        } else {
          g.text(trackTxt, PW - 3 - trackW, 19, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // ---- Right Page (126 x 148): Realm Gateways ----
  // y = 0..11: Page heading
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.rightTitle, PW) }),
  ];

  // y = 13..20 (h = 8): 4-pip attuned indicator left + attunedTally right + divider at y = 22
  const attunedTallyTxt = cutSmall(v.attunedTally, PW - 26);
  const attunedTallyW = measure(attunedTallyTxt, SMALL);
  right.push({
    id: 'sh.right.head',
    x: 0,
    y: 13,
    w: PW,
    h: 8,
    read: { text: `${w.rightTitle} ${v.attunedTally}` },
    paint: (g) => {
      for (let k = 0; k < PIP_XS.length; k++) {
        const p = portals[k];
        g.fill(PIP_XS[k], 2, 4, 4, p && p.attuned ? p.accent : 'clay.sh');
      }
      g.text(attunedTallyTxt, PW - attunedTallyW, 1, anyAttuned ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });
  right.push(rule(22));

  // y = 25..143: 4 Dimensional Portal Cards (y = 25 + i * 30, h = 28, w = 126)
  portals.forEach((portal, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);

    // Row 1: Name + right-aligned Status Pill
    const statusTxt = cutSmall(portal.statusLabel, 44);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 5 - 3);
    const nameTxt = cutSmall(portal.name, nameMaxW);

    // Row 2: Destination Realm + right-aligned Power Text
    const powerTxt = cutSmall(portal.powerText, 44);
    const powerW = measure(powerTxt, SMALL);
    const realmMaxW = Math.max(20, PW - 3 - powerW - 3 - 5);
    const realmTxt = cutSmall(portal.destinationRealm, realmMaxW);

    // Row 3: Boss Threat + right-aligned Focus pill/label
    const focusTxt = cutSmall(portal.focusLabel, 38);
    const focusW = measure(focusTxt, SMALL);
    const focusPillW = focusW + 4;
    const focusPillX = PW - 3 - focusPillW;
    const threatRightEdge = portal.focused ? focusPillX : PW - 3 - focusW;
    const threatMaxW = Math.max(20, threatRightEdge - 5 - 3);
    const threatTxt = cutSmall(portal.bossThreat, threatMaxW);

    const accentTextCol = darkAccent(portal.accent);

    right.push({
      id: `sh.portal.${portal.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${portal.name} ${portal.destinationRealm} ${portal.powerText} ${portal.statusLabel}`,
        on: portal.focused || portal.attuned,
      },
      on: { click: () => v.onFocusPortal(portal.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : portal.focused ? 'root.0' : 'clay.sh';
        const fill: Colour = portal.focused || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, portal.accent);

        // Row 1 (y = 2): Name + Attuned/Sealed Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, portal.attuned ? 'growth.dk' : 'blood.dk');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Destination Realm + Gear Power
        g.text(realmTxt, 5, 11, accentTextCol, false, SMALL);
        g.text(powerTxt, PW - 3 - powerW, 11, 'ink', false, SMALL);

        // Row 3 (y = 19): Boss Threat + Focus pill/text
        g.text(threatTxt, 5, 19, 'ink.faded', false, SMALL);
        if (portal.focused) {
          g.fill(focusPillX, 18, focusPillW, 7, 'ember.dk');
          g.text(focusTxt, centreX(focusTxt, focusPillX, focusPillW, SMALL), 19, 'salt', false, SMALL);
        } else {
          g.text(focusTxt, PW - 3 - focusW, 19, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  return { left, right };
}
