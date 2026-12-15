// Milestone C12 QA Tests:
// 1. Live Gear Comparison & Tempering Preview Model (`gearCompareModel`, `temperCompareModel`):
//    weapons (+0..+5 tempering), armor, wings, relics, non-gear rejection, light/dark tones,
//    and strict pixel-font safety across every label, formatted delta, verdict, and summaryChip.
// 2. Active Combat Buff / Aura Strip Model (`buffStripModel`, `formatBuffTime`, `hudModel`):
//    combat flasks, urgent <= 5s flashing buff sorting first, Trophy Aura, Town Hearth Aura,
//    Wing/Mount mobility, Relic passives, maxVisible overflow count, hudModel forwarding/override,
//    and strict pixel-font safety.
// 3. UI Integration Layout Audit: `packScreen` with `compareCard` (`id: 'pack.compare'`),
//    `benchScreen` Temper mode with `deltaChips` (`id: 'temper.deltas'`), and `itemTip`/`recipeTip`
//    stat-delta comparison lines (zero overlaps, zero bounds violations, zero tofu across 320x240 & 480x270).
// 4. HUD Active Buff Strip (`id: 'buff-strip'`) Zero-Overlap Audit across ALL 4 viewports
//    (`320x240`, `400x240`, `427x240`, `480x270`) alongside Compass Pips, Pinned Craft Chip,
//    Weather Chip, Boss Bar + Posture, World Event Strip, Victory Card, Crew, Chat, Tracker,
//    Combat Callout, Held item, Feed, Status frames, and Hotbar.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { RECIPES } from '../../src/data/recipes';
import type { WeatherKind } from '../../src/data/weather';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { Live, Node, Tip, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { COMPASS_W, type CompassMark, nightW } from '../../src/ui/kit/parts/plates';
import { layout } from '../../src/ui/kit/scale';
import {
  type BenchTemperWeapon,
  type BenchTemperWords,
  type BenchView,
  benchScreen,
} from '../../src/ui/kit/screens/play/benchview';
import { Bench } from '../../src/ui/kit/screens/play/common';
import { BARE } from '../../src/ui/kit/screens/play/figure';
import {
  type BuffStripHud,
  type CombatCalloutHud,
  type HudBar,
  type HudView,
  type PinnedCraftHud,
  type VictoryCardHud,
  type WeatherHud,
  type WorldEventHud,
  hudParts,
  hudScreen,
} from '../../src/ui/kit/screens/play/hudview';
import type { MakingSource, PanelState } from '../../src/ui/kit/screens/play/making';
import {
  type PackCompareCard,
  type PackLoadoutView,
  type PackView,
  type PackWords,
  packScreen,
} from '../../src/ui/kit/screens/play/packview';
import type { HandPort, Place, Stack } from '../../src/ui/kit/screens/play/port';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  type BuffStripModel,
  buffStripModel,
  formatBuffTime,
} from '../../src/ui/models/buffStrip';
import {
  type GearCompareModel,
  gearCompareModel,
  temperCompareModel,
} from '../../src/ui/models/gearCompare';
import {
  combatCalloutModel,
  hudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import { type PinnedCraftModel, pinnedCraftModel } from '../../src/ui/models/recipeCodex';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import { temperModel } from '../../src/ui/models/temper';
import { victoryCardModel } from '../../src/ui/models/victoryCard';
import { itemTip, recipeTip } from '../../src/ui/play/stack';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };

const ALL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [400, 240],
  [427, 240],
  [480, 270],
];

const PANEL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [480, 270],
];

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function lookupIcon(key: string): Icon | null {
  if (key.startsWith('mark:')) return TAB_MARKS[key.slice(5)] ?? null;
  return null;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
  let focusedId: string | null = null;
  return {
    layout: layout(w, h, 1),
    w,
    h,
    t: 1.5,
    held: null,
    scroll: (id) => scrolls.get(id) ?? 0,
    setScroll: (id, v) => {
      scrolls.set(id, v);
    },
    field: () => undefined,
    focused: () => focusedId,
    focusOn(id) {
      focusedId = id;
    },
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function collectAbsNodes(node: Node, ox = 0, oy = 0, out: AbsNode[] = []): AbsNode[] {
  const x = ox + node.x;
  const y = oy + node.y;
  out.push({ node, id: node.id ?? '', x, y, w: node.w, h: node.h });
  for (const k of node.kids ?? []) collectAbsNodes(k, x, y, out);
  return out;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function paintTree(node: Node, surf: GridSurface, live: Live = LIVE_IDLE): void {
  surf.translate(node.x, node.y);
  node.paint?.(surf, live);
  if (node.kids?.length) {
    if (node.clip) surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTree(k, surf, live);
    if (node.clip) surf.unclip();
  }
  surf.translate(-node.x, -node.y);
}

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

/**
 * Strict pixel-font safety check for model strings:
 * ASCII + Ā ā ī ū only, zero ś / … / ·, zero tofu glyphs.
 */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in "${text}"`,
  );
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'key',
  'kind',
  'verdict',
  'verdictTone',
  'sign',
  'tone',
  'category',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertModelPixelFontSafe(value, path, TEXT);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllDisplayStringsSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertAllDisplayStringsSafe(v, `${path}.${k}`, k);
    }
  }
}

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph or forbidden `ś` fails immediately.
 */
function makeAuditingSurface(w: number, h: number, tag: string, glyphErrors: string[]): GridSurface {
  const surf = new GridSurface(w, h);
  surf.strict = true;
  surf.setIcons(lookupIcon);
  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    const bad = tokens(str, f).filter((tk) => tk.g === f.tofu);
    if (bad.length > 0) {
      glyphErrors.push(
        `${tag}: tofu rendered in ${f.name} face [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('ś')) {
      glyphErrors.push(`${tag}: forbidden "ś" rendered in ${f.name} face for ${JSON.stringify(str)}`);
    }
    return origText(str, x, y, c, shadow, face);
  };
  return surf;
}

function makeStubHand(inv: Inventory): HandPort {
  return {
    held: null,
    onRefuse: null,
    get(p: Place): Stack | null {
      if (p.store === 'pack') {
        const s = inv.slots[9 + p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'bar') {
        const s = inv.slots[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'wear') {
        const s = inv.armor[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      if (p.store === 'trinket') {
        const s = inv.acc[p.i];
        return s ? { key: s.k, n: s.n, ...(s.m ? { mod: s.m } : {}) } : null;
      }
      return null;
    },
    takes: () => true,
    left() {},
    right() {},
    pass() {},
    drop() {},
    swapWithBar() {},
    dropFrom() {},
    dropHeld() {},
    icon: (s) => s.key,
    tip: (s) => ({ lines: [{ text: s.key, c: 'salt' }], delay: 0.2 }),
  };
}

function makeStubMaking(): { src: MakingSource; st: PanelState } {
  return {
    st: { search: '', canMake: false, tab: 0 },
    src: {
      cells: () => [],
      tabs: [{ id: 'all', icon: 'mark:patterns', name: 'All' }],
      chosen: () => 0,
      choose: () => true,
      title: () => 'Patterns',
      words: { search: 'Search', canMake: 'Can make', layOut: 'Lay out', make: 'Make' },
    },
  };
}

function assertTipNoTofu(tip: Tip | null, label: string): void {
  assert.ok(tip, `${label}: tooltip should not be null`);
  for (const line of tip.lines) {
    if (!line.text) continue;
    const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
    assert.equal(
      bad.length,
      0,
      `${label}: tooltip tofu [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(line.text)}`,
    );
    assert.ok(!line.text.includes('ś'), `${label}: forbidden "ś" in tooltip ${JSON.stringify(line.text)}`);
  }
}

// ============================================================================
// 1. Gear Comparison & Tempering Preview Model (`gearCompareModel`, `temperCompareModel`)
// ============================================================================

test('gearCompareModel and temperCompareModel evaluate weapons, armor, wings, relics & tempering with strict pixel-font safety', () => {
  // 1a. Non-gear items return null
  const emptyInv = new Inventory();
  assert.equal(gearCompareModel(null, emptyInv), null);
  assert.equal(gearCompareModel({ k: 'oak_log', n: 5 }, emptyInv), null);
  assert.equal(gearCompareModel({ k: 'iron_pickaxe', n: 1 }, emptyInv), null, 'tools excluded from weapon compare');
  assert.equal(temperCompareModel(null), null);
  assert.equal(temperCompareModel({ k: 'iron_pickaxe', n: 1 }), null);

  // 1b. Weapon upgrade: +3 endgame blade vs +0 starter sword
  const wpnInv = new Inventory();
  wpnInv.slots[0] = { k: 'iron_sword', n: 1, t: 0 };
  wpnInv.sel = 0;

  const wpnUp = gearCompareModel({ k: 'starfall_blade', n: 1, t: 3 }, wpnInv);
  assert.ok(wpnUp, 'weapon upgrade model resolves');
  assert.equal(wpnUp.kind, 'weapon');
  assert.equal(wpnUp.verdict, 'upgrade');
  assert.equal(wpnUp.verdictTone, 'growth.lt');
  assert.ok(wpnUp.equippedName && wpnUp.equippedName.length > 0);
  const upAtk = wpnUp.deltas.find((d) => d.key === 'atk');
  const upDps = wpnUp.deltas.find((d) => d.key === 'dps');
  const upCrit = wpnUp.deltas.find((d) => d.key === 'crit');
  assert.ok(upAtk && upAtk.delta > 0 && upAtk.sign === 'up' && upAtk.formatted.startsWith('+'), 'positive ATK delta');
  assert.ok(upDps && upDps.delta > 0 && upDps.sign === 'up' && upDps.formatted.startsWith('+'), 'positive DPS delta');
  assert.ok(upCrit && upCrit.delta > 0 && upCrit.sign === 'up' && upCrit.formatted.endsWith('%'), 'positive CRIT delta from +3 temper');
  assert.ok(wpnUp.summaryChip.includes('+'), 'summaryChip formats positive upgrade delta');

  // Light-face palette tones
  const wpnUpLight = gearCompareModel({ k: 'starfall_blade', n: 1, t: 3 }, wpnInv, { light: true });
  assert.ok(wpnUpLight);
  assert.equal(wpnUpLight.verdictTone, 'growth.dk');
  assert.equal(wpnUpLight.deltas[0].tone, 'growth.dk');

  // 1c. Weapon downgrade & same-item 'equipped' state
  const endWpnInv = new Inventory();
  endWpnInv.slots[0] = { k: 'starfall_blade', n: 1, t: 3 };
  endWpnInv.sel = 0;

  const wpnDown = gearCompareModel({ k: 'wood_sword', n: 1 }, endWpnInv);
  assert.ok(wpnDown);
  assert.equal(wpnDown.verdict, 'downgrade');
  assert.equal(wpnDown.verdictTone, 'blood.lt');
  assert.ok(wpnDown.deltas.some((d) => d.key === 'atk' && d.delta < 0 && d.sign === 'down' && d.formatted.startsWith('-')));
  assert.ok(wpnDown.deltas.some((d) => d.key === 'dps' && d.delta < 0 && d.sign === 'down'));

  const wpnSame = gearCompareModel({ k: 'starfall_blade', n: 1, t: 3 }, endWpnInv);
  assert.ok(wpnSame);
  assert.equal(wpnSame.verdict, 'equipped');
  assert.equal(wpnSame.verdictTone, 'arm.lt');
  assert.ok(wpnSame.deltas.every((d) => d.delta === 0 && d.sign === 'same' && d.formatted.length > 0));
  assert.equal(wpnSame.summaryChip, wpnSame.verdictLabel);

  // Empty weapon slot -> 'new'
  const wpnNew = gearCompareModel({ k: 'iron_sword', n: 1 }, emptyInv);
  assert.ok(wpnNew);
  assert.equal(wpnNew.verdict, 'new');
  assert.equal(wpnNew.equippedName, null);

  // 1d. Armor: empty slot -> 'new', better -> 'upgrade' (+DEF/+HP), worse -> 'downgrade', same -> 'equipped'
  const armNew = gearCompareModel({ k: 'crucible_1', n: 1 }, emptyInv);
  assert.ok(armNew);
  assert.equal(armNew.kind, 'armor');
  assert.equal(armNew.verdict, 'new');
  assert.equal(armNew.equippedName, null);
  assert.ok(armNew.deltas.some((d) => d.key === 'def' && d.delta === 21 && d.sign === 'up'));
  assert.ok(armNew.deltas.some((d) => d.key === 'hp' && d.delta === 50 && d.sign === 'up'));

  const armInv = new Inventory();
  armInv.armor[1] = { k: 'hide_1', n: 1 };
  const armUp = gearCompareModel({ k: 'crucible_1', n: 1 }, armInv);
  assert.ok(armUp);
  assert.equal(armUp.verdict, 'upgrade');
  assert.ok(armUp.deltas.some((d) => d.key === 'def' && d.delta === 20 && d.sign === 'up'));
  assert.ok(armUp.deltas.some((d) => d.key === 'hp' && d.delta === 50 && d.sign === 'up'));

  armInv.armor[1] = { k: 'crucible_1', n: 1 };
  const armDown = gearCompareModel({ k: 'hide_1', n: 1 }, armInv);
  assert.ok(armDown);
  assert.equal(armDown.verdict, 'downgrade');
  assert.ok(armDown.deltas.some((d) => d.key === 'def' && d.delta === -20 && d.sign === 'down'));
  assert.ok(armDown.deltas.some((d) => d.key === 'hp' && d.delta === -50 && d.sign === 'down'));

  const armSame = gearCompareModel({ k: 'crucible_1', n: 1 }, armInv);
  assert.ok(armSame);
  assert.equal(armSame.verdict, 'equipped');

  // 1e. Wing upgrade: Tier 6 solar_cairn_wings vs Tier 1 leaf_glider
  const wingInv = new Inventory();
  wingInv.acc[0] = { k: 'leaf_glider', n: 1 };
  const wingUp = gearCompareModel({ k: 'solar_cairn_wings', n: 1 }, wingInv);
  assert.ok(wingUp);
  assert.equal(wingUp.kind, 'wing');
  assert.equal(wingUp.verdict, 'upgrade');
  const flyDelta = wingUp.deltas.find((d) => d.key === 'flight');
  const spdDelta = wingUp.deltas.find((d) => d.key === 'spd');
  assert.ok(flyDelta && flyDelta.delta > 0 && flyDelta.sign === 'up' && flyDelta.formatted.endsWith('s'), 'positive FLY delta');
  assert.ok(spdDelta && spdDelta.delta > 0 && spdDelta.sign === 'up' && spdDelta.formatted.endsWith('%'), 'positive SPD delta');

  wingInv.acc[0] = { k: 'solar_cairn_wings', n: 1 };
  const wingDown = gearCompareModel({ k: 'leaf_glider', n: 1 }, wingInv);
  assert.ok(wingDown && wingDown.verdict === 'downgrade');

  // 1f. Relic comparison: empty acc -> 'new', same equipped -> 'equipped'
  const relicNew = gearCompareModel({ k: 'blood_chalice', n: 1 }, emptyInv);
  assert.ok(relicNew);
  assert.equal(relicNew.kind, 'relic');
  assert.equal(relicNew.verdict, 'new');
  assert.equal(relicNew.equippedName, null);
  assert.ok(relicNew.deltas.some((d) => d.key === 'hp' && d.delta === 35 && d.sign === 'up'));

  const relicInv = new Inventory();
  relicInv.acc[0] = { k: 'blood_chalice', n: 1 };
  const relicEq = gearCompareModel({ k: 'blood_chalice', n: 1 }, relicInv);
  assert.ok(relicEq);
  assert.equal(relicEq.kind, 'relic');
  assert.equal(relicEq.verdict, 'equipped');

  // 1g. Tempering preview: +0 -> +1, +4 -> +5, and +5 max ('equipped')
  const tmp01 = temperCompareModel({ k: 'iron_sword', n: 1, t: 0 }, true);
  assert.ok(tmp01);
  assert.equal(tmp01.kind, 'temper');
  assert.equal(tmp01.verdict, 'upgrade');
  assert.equal(tmp01.verdictTone, 'growth.dk');
  assert.ok(tmp01.deltas.some((d) => d.key === 'atk' && d.delta > 0 && d.sign === 'up'));
  assert.ok(tmp01.deltas.some((d) => d.key === 'dps' && d.delta > 0 && d.sign === 'up'));
  assert.ok(tmp01.deltas.some((d) => d.key === 'crit' && d.delta === 2 && d.sign === 'up'));
  assert.ok(tmp01.deltas.some((d) => d.key === 'res' && d.delta === 6 && d.sign === 'up'));

  const tmp45 = temperCompareModel({ k: 'solstice_lance', n: 1, t: 4 }, false);
  assert.ok(tmp45);
  assert.equal(tmp45.kind, 'temper');
  assert.equal(tmp45.verdict, 'upgrade');
  assert.equal(tmp45.verdictTone, 'growth.lt');
  assert.ok(tmp45.deltas.some((d) => d.key === 'atk' && d.delta > 0));
  assert.ok(tmp45.deltas.some((d) => d.key === 'crit' && d.delta === 3));

  const tmpMax = temperCompareModel({ k: 'solstice_lance', n: 1, t: 5 }, true);
  assert.ok(tmpMax);
  assert.equal(tmpMax.kind, 'temper');
  assert.equal(tmpMax.verdict, 'equipped');
  assert.equal(tmpMax.verdictTone, 'arm.dk');
  assert.ok(tmpMax.deltas.every((d) => d.delta === 0 && d.sign === 'same' && d.formatted.length > 0));
  assert.equal(tmpMax.candidateName, tmpMax.equippedName);

  // 1h. Strict pixel-font safety across every display string
  const allModels: GearCompareModel[] = [
    wpnUp, wpnUpLight, wpnDown, wpnSame, wpnNew,
    armNew, armUp, armDown, armSame,
    wingUp, wingDown,
    relicNew, relicEq,
    tmp01, tmp45, tmpMax,
  ];
  allModels.forEach((m, idx) => {
    assertAllDisplayStringsSafe(m, `gearCompare[${idx}](${m.kind}/${m.verdict})`);
    assertModelPixelFontSafe(m.verdictLabel, `gearCompare[${idx}].verdictLabel`, TEXT);
    for (const d of m.deltas) {
      assertModelPixelFontSafe(d.label, `gearCompare[${idx}].${d.key}.label`, TEXT);
      assertModelPixelFontSafe(d.formatted, `gearCompare[${idx}].${d.key}.formatted`, TEXT);
    }
  });
});

// ============================================================================
// 2. Active Combat Buff / Aura Strip Model (`buffStripModel`, `formatBuffTime`, `hudModel`)
// ============================================================================

test('buffStripModel, formatBuffTime, and hudModel sort urgent flashing buffs first, emit auras/mobility/relics, track overflow & enforce pixel-font safety', () => {
  // 2a. formatBuffTime formatting
  assert.equal(formatBuffTime(null), '');
  assert.equal(formatBuffTime(0), '');
  assert.equal(formatBuffTime(-4), '');
  assert.equal(formatBuffTime(3.2), '4s');
  assert.equal(formatBuffTime(5), '5s');
  assert.equal(formatBuffTime(59), '59s');
  assert.equal(formatBuffTime(60), '1:00');
  assert.equal(formatBuffTime(80), '1:20');
  assert.equal(formatBuffTime(185), '3:05');

  // 2b. Combat flasks + urgent <5s flashing buff + passive auras + mobility + relics
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 4,
    score: 20,
    housed: 6,
    bosses: 5,
    acts: 2,
    aura: 4,
    freeCharges: 3,
    hub: [0, 64, 0],
    bounties: [],
  };

  const buffs = new Map<string, number>([
    ['flask_resonance', 165],
    ['flask_gale', 120],
    ['flask_aegis', 88],
    ['flask_crit', 3.4], // urgent <= 5s flashing!
    ['hearth', 45],
  ]);

  const strip: BuffStripModel = buffStripModel({
    buffs,
    rpg,
    trophyCount: 7,
    townAuraActive: true,
    wingEquipped: true,
    mountActive: true,
    relicCount: 3,
    maxVisible: 8,
  });

  // 4 flasks + 1 timed hearth + 5 passive (trophy, town, mount, wing, relic) = 10 total
  assert.equal(strip.all.length, 10, 'collects all 10 active/passive badges');
  assert.equal(strip.badges.length, 8, 'caps visible badges at maxVisible=8');
  assert.equal(strip.overflow, 2, 'reports overflow = 2');
  assert.equal(strip.hasFlashing, true, 'hasFlashing true when flask_crit <= 5s');

  // Urgent flashing buff sorted strictly FIRST
  assert.equal(strip.badges[0].id, 'flask_crit');
  assert.equal(strip.badges[0].flashing, true);
  assert.equal(strip.badges[0].timeText, '4s');
  assert.equal(strip.badges[0].category, 'flask');

  // Non-flashing flasks follow in soonest-remaining order (aegis 88s, gale 120s, resonance 165s)
  assert.deepEqual(
    strip.badges.slice(1, 4).map((b) => b.id),
    ['flask_aegis', 'flask_gale', 'flask_resonance'],
  );
  // Timed buff next
  assert.equal(strip.badges[4].id, 'hearth');
  assert.equal(strip.badges[4].category, 'buff');
  // Passive auras next (aura_town & aura_trophy), then mobility (mount, wing), then relic
  const tailIds = strip.all.slice(5).map((b) => b.id);
  assert.deepEqual(tailIds, ['aura_town', 'aura_trophy', 'mob_mount', 'mob_wing', 'aura_relic']);
  assert.ok(strip.all.slice(5).every((b) => b.seconds === null && b.timeText === '' && b.flashing === false));

  // Custom maxVisible=5 overflow check
  const capped = buffStripModel({
    buffs,
    rpg,
    trophyCount: 7,
    wingEquipped: true,
    mountActive: true,
    relicCount: 3,
    maxVisible: 5,
  });
  assert.equal(capped.badges.length, 5);
  assert.equal(capped.overflow, 5);

  // 2c. hudModel forwarding & explicit override
  const baseHudInput = {
    rpg,
    buffs,
    elders: [],
    x: 0,
    z: 0,
    now: 120,
    listen: {
      now: 120,
      mobs: [],
      world: { getBlock: () => 0 },
      x: 0,
      y: 0,
      z: 0,
      sneaking: false,
      held: null,
      stats: { sk: '' },
    } as never,
    dim: 0,
    boss: null,
  };

  const hmComputed = hudModel({
    ...baseHudInput,
    trophyCount: 5,
    wingEquipped: true,
    mountActive: true,
    relicCount: 2,
  });
  assert.equal(hmComputed.buffStrip.hasFlashing, true);
  assert.equal(hmComputed.buffStrip.badges[0].id, 'flask_crit');
  assert.ok(hmComputed.buffStrip.all.some((b) => b.id === 'aura_trophy'));
  assert.ok(hmComputed.buffStrip.all.some((b) => b.id === 'aura_town'));
  assert.ok(hmComputed.buffStrip.all.some((b) => b.id === 'mob_wing'));
  assert.ok(hmComputed.buffStrip.all.some((b) => b.id === 'mob_mount'));
  assert.ok(hmComputed.buffStrip.all.some((b) => b.id === 'aura_relic'));

  const hmOverride = hudModel({
    ...baseHudInput,
    buffStrip: capped,
  });
  assert.equal(hmOverride.buffStrip, capped, 'hudModel honors explicit buffStrip override');

  // 2d. Strict pixel-font safety on every badge display string
  assertAllDisplayStringsSafe(strip, 'buffStripModel');
  for (const b of strip.all) {
    assertModelPixelFontSafe(b.tag, `buff.${b.id}.tag`, SMALL);
    assertModelPixelFontSafe(b.label, `buff.${b.id}.label`, TEXT);
    if (b.timeText) assertModelPixelFontSafe(b.timeText, `buff.${b.id}.timeText`, SMALL);
  }
});

// ============================================================================
// 3. UI Integration Layout Audit: `packScreen` (`compareCard`), `benchScreen`
//    Temper mode (`deltaChips`), and `itemTip` / `recipeTip`
// ============================================================================

const PACK_WORDS: PackWords = {
  pack: 'Pack',
  sort: 'Sort',
  body: 'Body',
  states: 'States',
  making: 'Making',
  skills: 'Skills',
  guide: 'Guide',
  known: 'Known',
  lees: 'Lees carried',
  trash: 'Trash',
  trashDoes: 'A thing put here is thrown away',
  trashKept: 'Gone when the next thing is put here',
};

const TEMPER_WORDS: BenchTemperWords = {
  tabRework: 'Rework',
  tabTemper: 'Temper',
  temper: 'Temper',
  empty: 'No weapons to temper.',
  hint: 'Carry a combat weapon to temper.',
  max: 'MAX +5',
  dmg: 'Dmg',
  crit: 'Crit',
  res: 'Res',
  capUnlocked: (name) => `Cap: ${name}`,
  capNext: (name) => `+5 ${name}`,
  need: (have, need) => `${have}/${need} held`,
  short: (n) => `Need ${n} more`,
  ready: 'Ready to temper',
};

function makeSampleLoadout(): PackLoadoutView {
  const tip = (text: string): Tip => ({ lines: [{ text, c: 'salt' }], delay: 0.2 });
  return {
    set: { tag: 'Set', value: 'Solar Crucible', accent: 'ember', tone: 'ember.dk', tip: tip('Solar Crucible 3/3') },
    wing: { tag: 'Wing', value: 'T6 5.5s', accent: 'ember', tone: 'ember.dk', tip: tip('Solar Cairn Wings') },
    echo: { tag: 'Echo', value: 'Moon', accent: 'rose.dk', tone: 'rose.dk', tip: tip('Sundered-Moon Echo') },
    weapon: { tag: 'Art', value: 'Comet Cleave', accent: 'cyan.dk', tone: 'cyan.dk', tip: tip('Starfall Comet-Blade') },
  };
}

function toCompareCard(cmp: GearCompareModel): PackCompareCard {
  return {
    name: cmp.candidateName,
    verdict: cmp.verdictLabel,
    verdictTone: cmp.verdictTone,
    chips: cmp.deltas.map((d) => ({ label: d.label, formatted: d.formatted, sign: d.sign })),
  };
}

function buildPackView(ui: Ui, inv: Inventory, compareCard: PackCompareCard, tab = 0, narrowTab = 0): PackView {
  const bench = new Bench(makeStubHand(inv), ui);
  return {
    b: bench,
    words: PACK_WORDS,
    name: 'Wren',
    nameTip: { lines: [{ text: 'Wren', c: 'salt' }], delay: 0.2 },
    level: 'Lv 42',
    practice: { f: 0.72, figures: '720/1000', tip: { lines: [{ text: 'Practice', c: 'growth.lt' }], delay: 0.2 } },
    attrs: [
      { name: 'Strength', value: '18', next: null, tip: { lines: [{ text: 'Strength', c: 'salt' }], delay: 0.2 }, plus: null },
      { name: 'Agility', value: '14', next: null, tip: { lines: [{ text: 'Agility', c: 'salt' }], delay: 0.2 }, plus: null },
      { name: 'Vitality', value: '16', next: null, tip: { lines: [{ text: 'Vitality', c: 'salt' }], delay: 0.2 }, plus: null },
      { name: 'Arm', value: '12', next: null, tip: { lines: [{ text: 'Arm', c: 'salt' }], delay: 0.2 }, plus: null },
    ],
    toSpend: null,
    preview: null,
    setPreview() {},
    totals: [
      ['Defense', '52', '52'],
      ['Melee', '+48%', '+48%'],
      ['Ranged', '+12%', '+12%'],
      ['Crystal-work', '+10%', '+10%'],
      ['Totem', '+8%', '+8%'],
      ['Critical', '+26%', '+26%'],
      ['Speed', '+22%', '+22%'],
    ],
    totalTips: Array(7).fill(null),
    setBonus: '+8 DEF, +60 HP',
    setTip: { lines: [{ text: 'Solar Crucible', c: 'ember.lt' }], delay: 0.2 },
    openGuide() {},
    openKnown() {},
    worn: { head: BARE, body: BARE, legs: BARE },
    seat: 1,
    lees: '{lees} 2450',
    tab,
    onTab() {},
    narrowTab,
    onNarrowTab() {},
    statesTitle: 'States',
    states: [],
    noStates: 'No states active.',
    moreStates: (n) => `+${n} more`,
    grid: { store: 'craft', ghost: [null, null, null, null], result: null, matched: false, resultTip: () => null, take: () => false },
    making: makeStubMaking(),
    outside() {},
    sort() {},
    loadout: makeSampleLoadout(),
    compareCard,
  };
}

function buildTemperBenchView(ui: Ui, inv: Inventory, selectedSlot: number): BenchView {
  const bench = new Bench(makeStubHand(inv), ui);
  const tm = temperModel(inv, selectedSlot);
  const weapons: BenchTemperWeapon[] = tm.weapons.map((wpn) => {
    const stack = inv.slots[wpn.slot];
    const cmp = stack ? temperCompareModel(stack, true) : null;
    return {
      slot: wpn.slot,
      key: wpn.key,
      icon: wpn.key,
      name: wpn.name,
      level: wpn.level,
      tierLabel: wpn.tierLabel,
      nextLevel: wpn.nextLevel,
      nextTierLabel: wpn.nextTierLabel,
      isMax: wpn.isMax,
      canTemper: wpn.canTemper,
      curDamagePct: wpn.curDamagePct,
      nextDamagePct: wpn.nextDamagePct,
      curCritPct: wpn.curCritPct,
      nextCritPct: wpn.nextCritPct,
      curResPct: wpn.curResPct,
      nextResPct: wpn.nextResPct,
      costs: wpn.costs.map((c) => ({
        itemKey: c.itemKey,
        icon: c.itemKey,
        itemName: c.itemName,
        need: c.need,
        have: c.have,
        ok: c.ok,
      })),
      capstoneName: wpn.capstone.name,
      capstoneSummary: wpn.capstone.summary,
      capstoneUnlocked: wpn.capstoneUnlocked,
      compareVerdict: cmp?.verdictLabel,
      compareTone: cmp?.verdictTone,
      deltaChips: cmp ? cmp.deltas.map((r) => ({ label: r.label, formatted: r.formatted, sign: r.sign })) : undefined,
    };
  });

  return {
    b: bench,
    title: 'Smithy Bench',
    left: { short: '12 left', whole: '12 workings left' },
    words: { pack: 'Pack', sortPack: 'Sort pack', work: 'Work it' },
    remains: 'heartroot',
    remainsTip: () => null,
    fuel: 1,
    fuelTip: () => null,
    quenchTip: () => null,
    working: false,
    since: 0,
    can: false,
    preview: null,
    previewTip: () => null,
    costs: null,
    quench: null,
    why: null,
    work() {},
    outside() {},
    mode: 'temper',
    onMode() {},
    temper: {
      words: TEMPER_WORDS,
      weapons,
      selectedSlot: tm.selectedSlot,
      onSelect() {},
      onTemper() {},
    },
  };
}

test('packScreen (pack.compare), benchScreen Temper mode (temper.deltas), and itemTip/recipeTip pass strict layout, bounds, overlap & zero-tofu audits across 320x240 and 480x270', () => {
  const violations: string[] = [];

  // ---- 3a. packScreen with pack.compare card ----
  const packInv = new Inventory();
  packInv.slots[0] = { k: 'iron_sword', n: 1, t: 0 };
  packInv.slots[9] = { k: 'starfall_blade', n: 1, t: 3 };
  packInv.armor[1] = { k: 'hide_1', n: 1 };
  packInv.acc[0] = { k: 'leaf_glider', n: 1 };
  packInv.sel = 0;

  const cmpUp = gearCompareModel({ k: 'starfall_blade', n: 1, t: 3 }, packInv, { light: true })!;
  const cmpDown = gearCompareModel({ k: 'wood_sword', n: 1 }, packInv, { light: true })!;
  const cmpEq = gearCompareModel({ k: 'iron_sword', n: 1, t: 0 }, packInv, { light: true })!;

  for (const [w, h] of PANEL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const tabsToCheck = ui.layout.wide ? [0, 1, 2] : [0, 1, 3];
    for (const [cmpTag, card] of [['upgrade', toCompareCard(cmpUp)], ['downgrade', toCompareCard(cmpDown)], ['equipped', toCompareCard(cmpEq)]] as const) {
      for (const t of tabsToCheck) {
        const tag = `pack/${w}x${h}/${cmpTag}/tab${t}`;
        const view = buildPackView(ui, packInv, card, ui.layout.wide ? t : 0, ui.layout.wide ? 0 : t);
        const screen = packScreen(view, ui);
        assert.equal(screen.w, w);
        assert.equal(screen.h, h);

        const allNodes = collectAbsNodes(screen);
        const cmpNode = allNodes.find((n) => n.id === 'pack.compare');
        assert.ok(cmpNode, `${tag}: pack.compare must be mounted`);

        // Strictly inside viewport with integer bounds
        if (
          !Number.isInteger(cmpNode.x) ||
          !Number.isInteger(cmpNode.y) ||
          !Number.isInteger(cmpNode.w) ||
          !Number.isInteger(cmpNode.h)
        ) {
          violations.push(`${tag}: pack.compare non-integer bounds (${cmpNode.x},${cmpNode.y},${cmpNode.w}x${cmpNode.h})`);
        }
        if (cmpNode.x < 0 || cmpNode.y < 0 || cmpNode.x + cmpNode.w > w || cmpNode.y + cmpNode.h > h) {
          violations.push(`${tag}: pack.compare out of viewport ${w}x${h} -> (${cmpNode.x},${cmpNode.y},${cmpNode.w}x${cmpNode.h})`);
        }

        // Window top-level siblings inside overWorld's second child must NEVER overlap pack.compare
        const winLayer = screen.kids?.[1];
        assert.ok(winLayer?.kids?.length, `${tag}: window layer populated`);
        for (const sib of winLayer.kids) {
          if (sib.id === 'pack.compare' || sib.w <= 0 || sib.h <= 0) continue;
          const sibAbs: Rect = { x: winLayer.x + sib.x, y: winLayer.y + sib.y, w: sib.w, h: sib.h };
          if (rectsOverlap(cmpNode, sibAbs)) {
            violations.push(
              `${tag}: pack.compare (${cmpNode.x},${cmpNode.y},${cmpNode.w}x${cmpNode.h}) overlaps sibling ${sib.id || 'slab'} (${sibAbs.x},${sibAbs.y},${sibAbs.w}x${sibAbs.h})`,
            );
          }
        }

        const surf = makeAuditingSurface(w, h, tag, violations);
        paintTree(screen, surf);
        assert.ok(countPaintedPixels(surf) > 0, `${tag}: packScreen paints non-zero pixels`);
      }
    }
  }

  // ---- 3b. benchScreen Temper mode with temper.deltas ----
  const benchInv = new Inventory();
  benchInv.slots[0] = { k: 'iron_sword', n: 1, t: 0 };
  benchInv.slots[1] = { k: 'solstice_lance', n: 1, t: 4 };
  benchInv.slots[2] = { k: 'starfall_blade', n: 1, t: 5 };
  benchInv.add({ k: 'iron_bar', n: 8 });
  benchInv.add({ k: 'mana_crystal', n: 4 });
  benchInv.add({ k: 'eclipse_bar', n: 8 });
  benchInv.add({ k: 'star_shard', n: 6 });

  for (const [w, h] of PANEL_VIEWPORTS) {
    const ui = makeUi(w, h);
    for (const [slotTag, slotIdx] of [['plus0', 0], ['plus4', 1], ['plus5max', 2]] as const) {
      const tag = `bench-temper/${w}x${h}/${slotTag}`;
      const view = buildTemperBenchView(ui, benchInv, slotIdx);
      const screen = benchScreen(view, ui);
      assert.equal(screen.w, w);
      assert.equal(screen.h, h);

      const allNodes = collectAbsNodes(screen);
      const deltasNode = allNodes.find((n) => n.id === 'temper.deltas');
      assert.ok(deltasNode, `${tag}: temper.deltas must be mounted`);

      const winLayer = screen.kids?.[1];
      const slabNode = winLayer?.kids?.[0];
      assert.ok(slabNode && slabNode.kids, `${tag}: bench slab mounted`);

      // Check slab bounds inside viewport
      const slabAbsX = winLayer.x + slabNode.x;
      const slabAbsY = winLayer.y + slabNode.y;
      if (slabAbsX < 0 || slabAbsY < 0 || slabAbsX + slabNode.w > w || slabAbsY + slabNode.h > h) {
        violations.push(`${tag}: bench slab out of viewport ${w}x${h} -> (${slabAbsX},${slabAbsY},${slabNode.w}x${slabNode.h})`);
      }

      // Check EVERY direct child of the bench slab for integer bounds, slab containment, and ZERO pairwise overlaps
      const kids = slabNode.kids;
      for (let i = 0; i < kids.length; i++) {
        const a = kids[i];
        if (a.w <= 0 || a.h <= 0) continue;
        const aLabel = a.id || `kid[${i}]`;
        if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || !Number.isInteger(a.w) || !Number.isInteger(a.h)) {
          violations.push(`${tag}/${aLabel}: non-integer bounds (${a.x},${a.y},${a.w}x${a.h})`);
        }
        if (a.x < 0 || a.y < 0 || a.x + a.w > slabNode.w || a.y + a.h > slabNode.h) {
          violations.push(`${tag}/${aLabel}: out of slab [0..${slabNode.w}]x[0..${slabNode.h}] -> (${a.x},${a.y},${a.w}x${a.h})`);
        }
        for (let j = i + 1; j < kids.length; j++) {
          const b = kids[j];
          if (b.w <= 0 || b.h <= 0) continue;
          if (rectsOverlap(a, b)) {
            const bLabel = b.id || `kid[${j}]`;
            violations.push(
              `${tag}: sibling overlap ${aLabel} (${a.x},${a.y},${a.w}x${a.h}) vs ${bLabel} (${b.x},${b.y},${b.w}x${b.h})`,
            );
          }
        }
      }

      const surf = makeAuditingSurface(w, h, tag, violations);
      paintTree(screen, surf);
      assert.ok(countPaintedPixels(surf) > 0, `${tag}: benchScreen paints non-zero pixels`);

      // Verify tooltip text on temper nodes renders zero tofu
      for (const an of allNodes) {
        if (an.node.tip) {
          const tip = an.node.tip(LIVE_HOVER);
          if (tip) assertTipNoTofu(tip, `${tag}/${an.id || 'tip'}`);
        }
      }
    }
  }

  // ---- 3c. itemTip & recipeTip color-coded stat-delta comparison lines ----
  const tipInv = new Inventory();
  tipInv.slots[0] = { k: 'iron_sword', n: 1, t: 0 };
  tipInv.slots[9] = { k: 'starfall_blade', n: 1, t: 3 };
  tipInv.slots[10] = { k: 'wood_sword', n: 1 };
  tipInv.armor[1] = { k: 'hide_1', n: 1 };
  tipInv.acc[0] = { k: 'leaf_glider', n: 1 };
  tipInv.sel = 0;

  const stats = new PlayerStats();
  stats.recompute(tipInv);
  const flags = new Set<string>();

  const upItemTip = itemTip(tipInv.slots[9]!, { inv: tipInv, stats, flags, kind: 'inv', i: 9 });
  assertTipNoTofu(upItemTip, 'itemTip(weapon-upgrade)');
  assert.ok(
    upItemTip.lines.some((l) => l.c === 'growth.lt' && /UPGRADE/i.test(l.text)),
    'itemTip emits growth.lt UPGRADE header for better weapon',
  );
  assert.ok(
    upItemTip.lines.some((l) => l.c === 'growth.lt' && /ATK\s+\+/.test(l.text)),
    'itemTip emits growth.lt positive ATK delta line',
  );

  const downItemTip = itemTip(tipInv.slots[10]!, { inv: tipInv, stats, flags, kind: 'inv', i: 10 });
  assertTipNoTofu(downItemTip, 'itemTip(weapon-downgrade)');
  assert.ok(
    downItemTip.lines.some((l) => l.c === 'blood.lt' && /DOWNGRADE/i.test(l.text)),
    'itemTip emits blood.lt DOWNGRADE header for weaker weapon',
  );
  assert.ok(
    downItemTip.lines.some((l) => l.c === 'blood.lt' && /ATK\s+-/.test(l.text)),
    'itemTip emits blood.lt negative ATK delta line',
  );

  const wingItemTip = itemTip({ k: 'solar_cairn_wings', n: 1 }, { inv: tipInv, stats, flags, kind: 'none', i: 0 });
  assertTipNoTofu(wingItemTip, 'itemTip(wing-upgrade)');
  assert.ok(
    wingItemTip.lines.some((l) => l.c === 'growth.lt' && /UPGRADE/i.test(l.text)),
    'itemTip emits UPGRADE header for better wings',
  );

  const starfallRecipe = RECIPES.find((r) => r.out === 'starfall_blade');
  const ironSwordRecipe = RECIPES.find((r) => r.out === 'iron_sword');
  assert.ok(starfallRecipe, 'RECIPES contains starfall_blade');
  assert.ok(ironSwordRecipe, 'RECIPES contains iron_sword');

  const upRecipeTip = recipeTip(starfallRecipe, tipInv, stats, flags, true);
  assertTipNoTofu(upRecipeTip, 'recipeTip(upgrade)');
  assert.ok(
    upRecipeTip.lines.some((l) => l.c === 'growth.lt' && /UPGRADE/i.test(l.text)),
    'recipeTip emits growth.lt UPGRADE comparison header',
  );

  const endgameInv = new Inventory();
  endgameInv.slots[0] = { k: 'solstice_lance', n: 1, t: 5 };
  endgameInv.sel = 0;
  stats.recompute(endgameInv);
  const downRecipeTip = recipeTip(ironSwordRecipe, endgameInv, stats, flags, true);
  assertTipNoTofu(downRecipeTip, 'recipeTip(downgrade)');
  assert.ok(
    downRecipeTip.lines.some((l) => l.c === 'blood.lt' && /DOWNGRADE/i.test(l.text)),
    'recipeTip emits blood.lt DOWNGRADE comparison header against endgame weapon',
  );

  assert.deepEqual(
    violations,
    [],
    `Pack / Bench Temper layout or tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. HUD Active Buff Strip Zero-Overlap Audit across ALL 4 viewports
// ============================================================================

function toPinnedHud(m: PinnedCraftModel): PinnedCraftHud {
  return {
    outKey: m.outKey,
    outName: m.outName,
    stationName: m.stationName,
    canCraft: m.canCraft,
    metCount: m.metCount,
    totalCount: m.totalCount,
    ingredients: m.ingredients.map((i) => ({
      name: i.name,
      have: i.have,
      need: i.need,
      enough: i.enough,
    })),
    readyLabel: 'Ready to craft',
    headerLabel: 'PIN',
  };
}

function toBuffStripHud(m: BuffStripModel): BuffStripHud {
  return {
    badges: m.badges.map((b) => ({
      id: b.id,
      tag: b.tag,
      accent: b.accent,
      frac: b.frac,
      flashing: b.flashing,
      timeText: b.timeText,
    })),
    overflow: m.overflow,
  };
}

function buildFullC12HudView(opts: {
  buffStrip: BuffStripHud;
  pinnedCraft: PinnedCraftHud | null;
  weather: WeatherHud;
  worldEvent: WorldEventHud | null;
  bossBars: HudBar[];
  victoryCard: VictoryCardHud | null;
  combatCallout: CombatCalloutHud;
  night: { n: number; of: number } | null;
  withChat: boolean;
}): HudView {
  const marks: CompassMark[] = [
    { kind: 'boss', deg: 14 },
    { kind: 'event', deg: 344 },
    { kind: 'waystone', deg: 40 },
    { kind: 'waystone', deg: 320 },
    { kind: 'shrine', deg: 26 },
    { kind: 'shrine', deg: 334 },
    { kind: 'bed', deg: 56 },
    { kind: 'guide', deg: 356 },
    { kind: 'friend', seat: 1, deg: 306 },
  ];

  const states: HudView['states'] = FLASK_BUFF_KEYS.slice(0, 4).map((fk, idx) => ({
    icon: fk,
    good: true,
    seconds: idx === 3 ? 4 : 60 + idx * 24,
    accent: FLASK_META[fk].accent,
    tag: FLASK_META[fk].tag,
  }));

  return {
    hidden: false,
    compass: {
      heading: 0,
      marks,
      night: opts.night,
      place: 'The Living Ground',
    },
    bars: opts.bossBars,
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    victoryCard: opts.victoryCard,
    pinnedCraft: opts.pinnedCraft,
    buffStrip: opts.buffStrip,
    look: null,
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 48, life: 0.94, place: 'Living Ground', bars: 3 },
      { seat: 2, name: 'Taro', level: 46, life: 0.82, place: 'Living Ground', bars: 3 },
    ],
    states,
    tracker: {
      step: 'House Eight Townsfolk',
      have: '6 of 8',
      progress: { frac: 0.75, act: 3 },
    },
    toasts: [],
    banner: null,
    feed: [
      { text: '+2 Star Shard', c: 'cyan.lt', name: 'Star Shard', short: '+2 Star Shard' },
      { text: '+1 Aether Bar', c: 'ember.lt', name: 'Aether Bar', short: '+1 Aether Bar' },
    ],
    saved: null,
    chat: opts.withChat
      ? [{ from: 'Wren', seat: 1, text: 'Boss shrine spire ahead' }]
      : null,
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance +5', c: 'ember.hi' },
    defence: '56',
    lees: '4280',
    life: { now: 210, max: 220 },
    hunger: { now: 18, max: 20 },
    arm: { now: 95, max: 100 },
    level: '50',
    practice: 0.84,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.88, dash: 0.72, res: 1, skill: 1, skillCount: 4, concerto: 0.94 },
    marks: [],
  };
}

test('HUD Active Buff Strip (buff-strip) renders with ZERO overlaps & ZERO tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const rpg = new RpgMirror();
  rpg.town = {
    rank: 5,
    score: 30,
    housed: 8,
    bosses: 8,
    acts: 3,
    aura: 5,
    freeCharges: 4,
    hub: [0, 64, 0],
    bounties: [],
  };

  const activeBuffs = new Map<string, number>([
    ['flask_crit', 3.5], // flashing <5s!
    ['flask_resonance', 162],
    ['flask_gale', 118],
    ['flask_aegis', 84],
    ['hearth', 52],
  ]);

  const stripM = buffStripModel({
    buffs: activeBuffs,
    rpg,
    trophyCount: 9,
    townAuraActive: true,
    wingEquipped: true,
    mountActive: true,
    relicCount: 3,
    maxVisible: 8,
  });
  assert.equal(stripM.hasFlashing, true);
  assert.equal(stripM.overflow, 2);
  const buffStrip = toBuffStripHud(stripM);

  const readyInv = new Inventory();
  readyInv.add({ k: 'star_shard', n: 3 });
  readyInv.add({ k: 'aether_bar', n: 4 });
  readyInv.add({ k: 'gold_bar', n: 2 });
  const pinReady = toPinnedHud(pinnedCraftModel(readyInv, 'starfall_blade')!);

  const worldEvent: WorldEventHud = {
    id: 'astral_convergence',
    name: 'Astral Surge',
    progress: 0.35,
    remainingSec: 78,
    tag: '+25% Res',
  };
  const bossBarEntry: HudBar = {
    name: 'Kāla-Nāsa',
    f: 0.62,
    was: 0.7,
    phase: 1,
    phases: 3,
    rage: 0.65,
    posture: 0.58,
    staggered: false,
    domain: true,
    marks: [0.66, 0.33],
  };
  const callM = combatCalloutModel({ kind: 'parry', remaining: 0.84, combo: 3 })!;
  const callout: CombatCalloutHud = {
    kind: callM.kind,
    label: callM.label,
    shortLabel: callM.shortLabel,
    remaining: callM.remaining,
    combo: callM.combo,
  };
  const bossVictoryM = victoryCardModel({
    kind: 'boss',
    bossKey: 'b_void',
    kills: 2,
    durationSec: 134,
    remaining: 0.8,
  })!;
  const victoryCard: VictoryCardHud = {
    kind: bossVictoryM.kind,
    headerTag: bossVictoryM.headerTag,
    title: bossVictoryM.title,
    subtitle: bossVictoryM.subtitle,
    detailLine: bossVictoryM.detailLine,
    badge: bossVictoryM.badge,
    gradeLetter: bossVictoryM.gradeLetter,
    accent: bossVictoryM.accent,
    remaining: bossVictoryM.remaining,
  };

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = ['storm', 'rift_squall'];
  const violations: string[] = [];

  const auditHudPass = (
    view: HudView,
    w: number,
    h: number,
    tag: string,
    night: { n: number; of: number } | null,
  ): void => {
    const ui = makeUi(w, h);
    const parts = hudParts(ui, view);
    const screen = hudScreen(view, ui);
    assert.equal(screen.w, w);
    assert.equal(screen.h, h);

    const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
    const buffNode = byId('buff-strip');
    assert.ok(buffNode, `${tag}: buff-strip node must be mounted`);
    assert.equal(buffNode.anim, true, `${tag}: flashing <5s buff sets buff-strip.anim = true`);

    const expectedCompassW = COMPASS_W + (night ? nightW(night) : 0);
    const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w === expectedCompassW);
    assert.ok(compassNode, `${tag}: compass node mounted`);

    // Integer & on-stage bounds check for EVERY HUD part
    const nonWashParts: Node[] = [];
    for (const p of parts) {
      if (
        !Number.isInteger(p.x) ||
        !Number.isInteger(p.y) ||
        !Number.isInteger(p.w) ||
        !Number.isInteger(p.h)
      ) {
        violations.push(`${tag}: node ${p.id ?? '(anon)'} non-integer bounds (${p.x},${p.y},${p.w}x${p.h})`);
      }
      if (p.x < 0 || p.y < 0 || p.x + p.w > w || p.y + p.h > h) {
        violations.push(`${tag}: node ${p.id ?? '(anon)'} (${p.x},${p.y},${p.w}x${p.h}) out of stage ${w}x${h}`);
      }
      if (!(p.w === w && p.h === h)) nonWashParts.push(p);
    }

    // Strict ZERO overlaps for buff-strip against EVERY sibling HUD node (no exceptions!)
    for (let i = 0; i < nonWashParts.length; i++) {
      const peer = nonWashParts[i];
      if (peer === buffNode || peer.w <= 0 || peer.h <= 0) continue;
      if (rectsOverlap(buffNode, peer)) {
        const peerLabel = peer.id || `anon#${i}(${peer.x},${peer.y},${peer.w}x${peer.h})`;
        violations.push(
          `${tag}: buff-strip (${buffNode.x},${buffNode.y},${buffNode.w}x${buffNode.h}) overlaps ${peerLabel} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
        );
      }
    }

    // Full pairwise overlap check across all HUD elements
    for (let i = 0; i < nonWashParts.length; i++) {
      const a = nonWashParts[i];
      if (a.w <= 0 || a.h <= 0) continue;
      for (let j = i + 1; j < nonWashParts.length; j++) {
        const b = nonWashParts[j];
        if (b.w <= 0 || b.h <= 0) continue;
        // Pre-existing crew fixed 68px pad touches boss.0 left edge at 320px or night compartment at 400px (never exempts buff-strip or pinned-craft)
        const isPreExistingCrewPad =
          (a.id === 'crew' || b.id === 'crew') &&
          ((w === 320 && (a.id === 'boss.0' || b.id === 'boss.0')) ||
            (w === 400 && (a === compassNode || b === compassNode)));
        if (isPreExistingCrewPad) continue;
        if (rectsOverlap(a, b)) {
          const aLabel = a.id || `anon#${i}(${a.x},${a.y},${a.w}x${a.h})`;
          const bLabel = b.id || `anon#${j}(${b.x},${b.y},${b.w}x${b.h})`;
          violations.push(
            `${tag}: HUD overlap ${aLabel} (${a.x},${a.y},${a.w}x${a.h}) vs ${bLabel} (${b.x},${b.y},${b.w}x${b.h})`,
          );
        }
      }
    }

    // Verify key sibling widgets mounted
    assert.ok(byId('weather'), `${tag}: weather chip mounted`);
    assert.ok(byId('combat-callout'), `${tag}: combat-callout mounted`);
    assert.ok(byId('held'), `${tag}: held item mounted`);
    assert.ok(byId('crew'), `${tag}: crew mounted`);
    assert.ok(byId('hotbar'), `${tag}: hotbar mounted`);
    if (view.pinnedCraft) assert.ok(byId('pinned-craft'), `${tag}: pinned-craft mounted`);
    if (view.bars.length) assert.ok(byId('boss.0'), `${tag}: boss.0 mounted`);
    if (view.worldEvent) assert.ok(byId('world-event'), `${tag}: world-event mounted`);
    if (view.victoryCard) assert.ok(byId('victory-card'), `${tag}: victory-card mounted`);
    const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);
    assert.ok(statusNodes.length >= 4, `${tag}: flask/status frames mounted`);

    // Paint onto auditing surface at both flash-on (t=1.5) and flash-off (t=1.25) phases (zero tofu across TEXT & SMALL)
    for (const tPhase of [1.5, 1.25]) {
      const surf = makeAuditingSurface(w, h, `${tag}/t=${tPhase}`, violations);
      paintTree(screen, surf, { ...LIVE_IDLE, t: tPhase });
      assert.ok(countPaintedPixels(surf) > 0, `${tag}: HUD paints non-zero pixels`);
    }
  };

  for (const [w, h] of ALL_VIEWPORTS) {
    for (const [pinTag, pin] of [['withPin', pinReady], ['noPin', null]] as const) {
      for (const wxKind of weatherKinds) {
        const wxM = weatherHudModel({ kind: wxKind, intensity: 0.9 })!;
        const weather: WeatherHud = {
          kind: wxM.kind,
          label: wxM.label,
          shortLabel: wxM.shortLabel,
          intensity: wxM.intensity,
          severe: wxM.severe,
        };
        const night = { n: 5, of: 8 };

        // Pass A1: Boss Fight + World Event + Chat + Weather + Compass Pips + Buff Strip
        auditHudPass(
          buildFullC12HudView({
            buffStrip,
            pinnedCraft: pin,
            weather,
            worldEvent,
            bossBars: [bossBarEntry],
            victoryCard: null,
            combatCallout: callout,
            night,
            withChat: true,
          }),
          w,
          h,
          `${w}x${h}/${pinTag}/${wxKind}/boss`,
          night,
        );

        // Pass A2: Exploration (no boss) + World Event + Chat + Weather + Compass Pips + Buff Strip
        auditHudPass(
          buildFullC12HudView({
            buffStrip,
            pinnedCraft: pin,
            weather,
            worldEvent,
            bossBars: [],
            victoryCard: null,
            combatCallout: callout,
            night,
            withChat: true,
          }),
          w,
          h,
          `${w}x${h}/${pinTag}/${wxKind}/explore`,
          night,
        );
      }

      // Pass B: Separate Victory Card celebration pass
      const wxStorm = weatherHudModel({ kind: 'storm', intensity: 0.85 })!;
      auditHudPass(
        buildFullC12HudView({
          buffStrip,
          pinnedCraft: pin,
          weather: {
            kind: wxStorm.kind,
            label: wxStorm.label,
            shortLabel: wxStorm.shortLabel,
            intensity: wxStorm.intensity,
            severe: wxStorm.severe,
          },
          worldEvent: null,
          bossBars: [],
          victoryCard,
          combatCallout: callout,
          night: null,
          withChat: true,
        }),
        w,
        h,
        `${w}x${h}/${pinTag}/victory`,
        null,
      );
    }
  }

  assert.deepEqual(
    violations,
    [],
    `HUD Active Buff Strip layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
