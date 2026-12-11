// Interactive Treasure Caches & Elemental Ward Barriers spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { smallPill } from './recipes';

export const TREASURE_CACHE_KEYS = [
  'oak_wayfarer_chest',
  'gilt_crucible_coffer',
  'frost_vault_strongbox',
  'nightlord_eclipse_casket',
] as const;
export type TreasureCacheKey = (typeof TREASURE_CACHE_KEYS)[number];

export const WARD_BARRIER_KEYS = [
  'solar_aegis_dome',
  'frost_bastion_shell',
  'storm_deflect_lattice',
  'nightlord_eclipse_ward',
] as const;
export type WardBarrierKey = (typeof WARD_BARRIER_KEYS)[number];

export interface TreasureCacheCardView {
  readonly id: TreasureCacheKey;
  readonly name: string;
  readonly realmLocation: string;
  readonly lootSummary: string;
  readonly tierLabel: string;
  readonly progressText: string;
  readonly complete: boolean;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface WardBarrierCardView {
  readonly id: WardBarrierKey;
  readonly name: string;
  readonly absorbLabel: string;
  readonly breakLabel: string;
  readonly rippleCue: string;
  readonly pinned: boolean;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface PinnedWardBannerView {
  readonly headerText: string;
  readonly rippleCue: string;
  readonly absorbLabel: string;
  readonly hasPin: boolean;
  readonly accent: Colour;
}

export interface VaultsWardsWords {
  readonly atlasTab: string;
  readonly grimoireTab: string;
  readonly expeditionsTab: string;
  readonly vaultsTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
}

export interface VaultsWardsSpreadView {
  readonly caches: readonly TreasureCacheCardView[];
  readonly cachesTally: string;
  readonly trackedCacheId: TreasureCacheKey | null;
  readonly wards: readonly WardBarrierCardView[];
  readonly wardsTally: string;
  readonly pinnedWardId: WardBarrierKey | null;
  readonly pinnedBanner: PinnedWardBannerView;
  readonly words: VaultsWardsWords;
  onAtlasMode(): void;
  onGrimoireMode(): void;
  onExpeditionsMode(): void;
  onTrackCache(id: TreasureCacheKey): void;
  onPinWard(id: WardBarrierKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CACHE_CARD_TOP = 25;
const CACHE_CARD_STEP = 30;
const CACHE_CARD_H = 28;
const WARD_CARD_TOP = 14;
const WARD_CARD_STEP = 26;
const WARD_CARD_H = 24;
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

/** Build the left and right page nodes (each 126 x 148) for the Vault Caches & Ward Barriers spread. */
export function vaultsWardsPages(v: VaultsWardsSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const caches = v.caches.slice(0, 4);
  const wards = v.wards.slice(0, 4);
  const anyOpen =
    caches.some((c) => c.complete || /^([1-9]\d*)\//.test(c.progressText.trim())) ||
    /^([1-9]\d*)\//.test(v.cachesTally.trim());
  const anyPinned = v.pinnedWardId !== null || wards.some((wd) => wd.pinned);

  // ---- Left Page (126 x 148): Vault Caches & Coffers ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 32 + 2 + 28 + 2 + 34 = 126)
  const left: Node[] = [
    smallPill('vt.mode.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('vt.mode.grimoire', 28, 0, 32, cutSmall(w.grimoireTab, 28), false, () => v.onGrimoireMode()),
    smallPill('vt.mode.expeditions', 62, 0, 28, cutSmall(w.expeditionsTab, 24), false, () => v.onExpeditionsMode()),
    smallPill('vt.mode.vaults', 92, 0, 34, cutSmall(w.vaultsTab, 30), true, () => {}, { activeBg: 'cyan.dk' }),
  ];

  // y = 13..20 (h = 8): Left Header Bar + 1px divider rule at y = 22
  const cachesTallyTxt = cutSmall(v.cachesTally, 56);
  const cachesTallyW = measure(cachesTallyTxt, SMALL);
  const leftTitleTxt = cutSmall(w.leftTitle, Math.max(24, PW - cachesTallyW - 4));
  left.push({
    id: 'vt.left.head',
    x: 0,
    y: 13,
    w: PW,
    h: 8,
    read: { text: `${w.leftTitle} ${v.cachesTally}` },
    paint: (g) => {
      g.text(leftTitleTxt, 0, 1, 'ink', false, SMALL);
      g.text(cachesTallyTxt, PW - cachesTallyW, 1, anyOpen ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });
  left.push(rule(22));

  // y = 25..143: 4 Treasure Cache Cards (y = 25 + i * 30, h = 28, w = 126)
  caches.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CACHE_CARD_H, CACHE_CARD_TOP + i * CACHE_CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Name + right-aligned Tier Pill
    const tierTxt = cutSmall(card.tierLabel, 28);
    const tierW = measure(tierTxt, SMALL);
    const tierPillW = tierW + 4;
    const tierPillX = PW - 3 - tierPillW;
    const nameMaxW = Math.max(20, tierPillX - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Realm Location + right-aligned Progress Text
    const progTxt = cutSmall(card.progressText, 36);
    const progW = measure(progTxt, SMALL);
    const locMaxW = Math.max(20, PW - 3 - progW - 3 - 5);
    const locTxt = cutSmall(card.realmLocation, locMaxW);

    // Row 3 (y = 19): Loot Summary + right-aligned Track pill/label
    const trackTxt = cutSmall(card.trackLabel, 38);
    const trackW = measure(trackTxt, SMALL);
    const trackPillW = trackW + 4;
    const trackPillX = PW - 3 - trackPillW;
    const lootRightEdge = card.tracked ? trackPillX : PW - 3 - trackW;
    const lootMaxW = Math.max(20, lootRightEdge - 5 - 3);
    const lootTxt = cutSmall(card.lootSummary, lootMaxW);

    left.push({
      id: `vt.cache.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CACHE_CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.realmLocation} ${card.progressText} ${card.lootSummary} ${card.tierLabel}`,
        on: card.tracked,
      },
      on: { click: () => v.onTrackCache(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.tracked ? 'root.0' : 'clay.sh';
        const fill: Colour = card.tracked || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CACHE_CARD_H, border);
        g.fill(1, 1, PW - 2, CACHE_CARD_H - 2, fill);
        g.fill(1, 1, 2, CACHE_CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Tier Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(tierPillX, 1, tierPillW, 7, accentTextCol);
        g.text(tierTxt, centreX(tierTxt, tierPillX, tierPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Realm Location + Progress Text
        g.text(locTxt, 5, 11, accentTextCol, false, SMALL);
        g.text(progTxt, PW - 3 - progW, 11, card.complete ? 'growth.dk' : 'ink', false, SMALL);

        // Row 3 (y = 19): Loot Summary + Track pill/text
        g.text(lootTxt, 5, 19, 'ink.faded', false, SMALL);
        if (card.tracked) {
          g.fill(trackPillX, 18, trackPillW, 7, 'ember.dk');
          g.text(trackTxt, centreX(trackTxt, trackPillX, trackPillW, SMALL), 19, 'salt', false, SMALL);
        } else {
          g.text(trackTxt, PW - 3 - trackW, 19, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // ---- Right Page (126 x 148): Active Ward Barriers & Shatter Tactics ----
  // y = 0..11: Page heading (x=0, w=78) + right-aligned wards tally (x=80, y=2, w=46, h=9)
  const wardsTallyTxt = cutSmall(v.wardsTally, 46);
  const wardsTallyW = measure(wardsTallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 78, text: cut(w.rightTitle, 78) }),
    {
      id: 'vt.right.tally',
      x: 80,
      y: 2,
      w: 46,
      h: 9,
      read: { text: v.wardsTally },
      paint: (g) => {
        g.text(wardsTallyTxt, 46 - wardsTallyW, 2, anyPinned ? 'violet.dk' : 'ink.faded', false, SMALL);
      },
    },
  ];

  // y = 14..116: 4 Ward Barrier Cards (y = 14 + i * 26, h = 24, w = 126)
  wards.forEach((card, i) => {
    const cy = WARD_CARD_TOP + i * WARD_CARD_STEP;
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Name + right-aligned Absorb Pill
    const absorbTxt = cutSmall(card.absorbLabel, 40);
    const absorbW = measure(absorbTxt, SMALL);
    const absorbPillW = absorbW + 4;
    const absorbPillX = PW - 3 - absorbPillW;
    const nameMaxW = Math.max(20, absorbPillX - 5 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 9): Break Label
    const breakTxt = cutSmall(card.breakLabel, PW - 8);

    // Row 3 (y = 16): Ripple Cue + right-aligned Pin pill/label
    const pinTxt = cutSmall(card.pinLabel, 38);
    const pinW = measure(pinTxt, SMALL);
    const pinPillW = pinW + 4;
    const pinPillX = PW - 3 - pinPillW;
    const cueRightEdge = card.pinned ? pinPillX : PW - 3 - pinW;
    const cueMaxW = Math.max(20, cueRightEdge - 5 - 3);
    const cueTxt = cutSmall(card.rippleCue, cueMaxW);

    right.push({
      id: `vt.ward.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: WARD_CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.absorbLabel} ${card.breakLabel} ${card.rippleCue}`,
        on: card.pinned,
      },
      on: { click: () => v.onPinWard(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.pinned ? 'root.0' : 'clay.sh';
        const fill: Colour = card.pinned || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, WARD_CARD_H, border);
        g.fill(1, 1, PW - 2, WARD_CARD_H - 2, fill);
        g.fill(1, 1, 2, WARD_CARD_H - 2, card.accent);

        // Row 1 (y = 2): Name + Absorb Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(absorbPillX, 1, absorbPillW, 7, accentTextCol);
        g.text(absorbTxt, centreX(absorbTxt, absorbPillX, absorbPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 9): Break Label
        g.text(breakTxt, 5, 9, accentTextCol, false, SMALL);

        // Row 3 (y = 16): Ripple Cue + Pin pill/text
        g.text(cueTxt, 5, 16, 'ink.faded', false, SMALL);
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

  // y = 122..145 (h = 23): Pinned Ward Shatter Banner
  const banner = v.pinnedBanner;
  const bannerDark = darkAccent(banner.accent);

  if (banner.hasPin) {
    const headTxt = cutSmall(banner.headerText, PW - 8);
    const absorbTxt = cutSmall(banner.absorbLabel, 40);
    const absorbW = measure(absorbTxt, SMALL);
    const absorbPillW = absorbW + 4;
    const absorbPillX = PW - 3 - absorbPillW;
    const cueMaxW = Math.max(20, absorbPillX - 5 - 3);
    const cueTxt = cutSmall(banner.rippleCue, cueMaxW);

    right.push({
      id: 'vt.pin.card',
      x: 0,
      y: PIN_BANNER_Y,
      w: PW,
      h: PIN_BANNER_H,
      read: { text: `${banner.headerText} ${banner.rippleCue} ${banner.absorbLabel}` },
      paint: (g) => {
        g.fill(0, 0, PW, PIN_BANNER_H, bannerDark);
        g.fill(1, 1, PW - 2, PIN_BANNER_H - 2, 'clay.lt');
        g.fill(1, 1, 2, PIN_BANNER_H - 2, banner.accent);

        // Row 1 (y = 3): Header text
        g.text(headTxt, 5, 3, bannerDark, false, SMALL);

        // Row 2 (y = 13): Ripple cue + right-aligned absorb pill
        g.text(cueTxt, 5, 13, 'ink', false, SMALL);
        g.fill(absorbPillX, 12, absorbPillW, 7, bannerDark);
        g.text(absorbTxt, centreX(absorbTxt, absorbPillX, absorbPillW, SMALL), 13, 'salt', false, SMALL);
      },
    });
  } else {
    const emptyLines = wrapSmall(banner.headerText, PW - 8, 2);
    right.push({
      id: 'vt.pin.card',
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
