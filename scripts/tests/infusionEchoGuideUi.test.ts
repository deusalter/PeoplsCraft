// Milestone C22 QA Tests:
// 1. weaponInfusionModel Pure Model & Store Verification (all 4 weapon infusions: ember_edge,
//    frost_rime, storm_arc, void_eclipse; normalizeInfusionId aliases; catalyst readiness via
//    inv.count(...) 0/4 -> 2/4 -> 4/4 ready & flags infusion:*; custom onBindInfusion callback &
//    store helpers bindWeaponInfusion/getInfusionEchoState/getInfusionEchoRev/
//    resetInfusionEchoState; strict pixel-font safety: ASCII + Ā ā ī ū, zero ś/#/°/…/·/emoji/tofu).
// 2. echoResonanceModel & Full 4x4 Elemental Combo Reaction Matrix Verification (all 4 Echo Summons:
//    solar_flare_echo, frost_valkyrie_echo, tempest_drake_echo, nightlord_reaper_echo;
//    normalizeEchoSummonId aliases; all 16 (infusion, echo) combinations of computeElementalCombo
//    including Thermal Shatter, Eclipse Overload, Solar Tempest, Abyssal Melt, Glacial Arc,
//    Void Freeze, and same-element bursts; starter 1/4 open vs endgame 4/4 open via flags/inv/
//    unlockedEchoIds override; custom & store-backed onAttuneEcho/attuneEchoSummon; strict
//    pixel-font safety).
// 3. Interactive Journal Atlas <-> Grimoire Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' with onGrimoireMode +
//    grimoireTab (jr.atlas.standing/town/atlas/grimoire) -> standingMode: 'grimoire' (gr.mode.*),
//    gr.left.head, gr.right.tally, all 4 infusion cards (gr.inf.*), all 4 echo cards (gr.echo.*),
//    live combo reaction banner (gr.combo.card), clicking every infusion & echo card with dynamic
//    combo updates, keyboard nav (1..4, ArrowLeft/ArrowRight, ArrowUp/ArrowDown, Enter), round-trip
//    mode pills, ZERO overlaps, ZERO bounds violations, ZERO pill/chip ellipsis, and ZERO tofu.
// 4. Endgame (4/4 Ready Infusions + 4/4 Open Echoes + Eclipse Overload / Thermal Shatter combos) &
//    Starter (0/4 Need Mat + 1/4 Open Dawn Seraph + Solar Surge) Audit across 320x240, 400x240,
//    427x240, and 480x270.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import {
  type AtlasRealmGroup,
  type AtlasSpreadView,
  type AtlasSpreadWords,
  atlasPages,
} from '../../src/ui/kit/screens/books/atlas';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  ECHO_SUMMON_KEYS,
  type EchoSummonKey,
  INFUSION_KEYS,
  type InfusionGrimoireSpreadView,
  type InfusionGrimoireWords,
  type InfusionKey,
  infusionGrimoirePages,
} from '../../src/ui/kit/screens/books/grimoire';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  COMBO_REACTION_IDS,
  type ComboReactionId,
  ECHO_SUMMON_IDS,
  type EchoResonanceModel,
  type EchoSummonId,
  INFUSION_IDS,
  type InfusionId,
  type WeaponInfusionModel,
  attuneEchoSummon,
  bindWeaponInfusion,
  computeElementalCombo,
  echoResonanceModel,
  getInfusionEchoRev,
  getInfusionEchoState,
  normalizeEchoSummonId,
  normalizeInfusionId,
  resetInfusionEchoState,
  weaponInfusionModel,
} from '../../src/ui/models/infusionEchoGuide';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };
const PAGE_W = PAGE_TEXT.w;
const PAGE_H = PAGE_BOTTOM - PAGE_TEXT.top;

const ALL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [400, 240],
  [427, 240],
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

function pointerEv(x = 4, y = 4, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

function keyEv(key: string): KeyEv {
  return { key, code: key, shift: false, ctrl: false, alt: false, repeat: false };
}

function activateNode(n: Node): void {
  const ev = pointerEv();
  if (n.on?.click) n.on.click(ev);
  else if (n.on?.down) n.on.down(ev);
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

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

/**
 * Strict pixel-font safety check for Weapon Infusion & Echo Grimoire display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertGrimoirePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('#'), `${label}: forbidden hash glyph "#" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('°'), `${label}: forbidden degree glyph "°" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in ${JSON.stringify(text)}`);
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in ${JSON.stringify(text)}`,
  );
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(text)}`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'catalystKey',
  'activeInfusionId',
  'selectedEchoId',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertGrimoirePixelFontSafe(value, path, TEXT);
      assertGrimoirePixelFontSafe(value, path, SMALL);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllDisplayStringsSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'function') continue;
      assertAllDisplayStringsSafe(v, `${path}.${k}`, k);
    }
  }
}

interface AuditingSurfaceHandle {
  surf: GridSurface;
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.grimoire',
  'jr.atlas.g.',
  'gr.mode.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph, forbidden ś/#/°/…/·, or pill/chip ellipsis fails immediately.
 */
function makeAuditingSurface(
  w: number,
  h: number,
  tag: string,
  violations: string[],
): AuditingSurfaceHandle {
  const surf = new GridSurface(w, h);
  surf.strict = true;
  surf.setIcons(lookupIcon);
  let activeNodeId = '';

  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    const bad = tokens(str, f).filter((tk) => tk.g === f.tofu);
    if (bad.length > 0) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: tofu rendered in ${f.name} face [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('ś') || str.includes('#') || str.includes('°') || str.includes('·')) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden glyph (ś/#/°/·) rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('gr.'))) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden ellipsis glyph "…" rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    if (
      ZERO_ELLIPSIS_NODE_PREFIXES.some((prefix) => activeNodeId.startsWith(prefix)) &&
      (str.includes('...') || str.includes('…'))
    ) {
      violations.push(
        `${tag}/${activeNodeId}: pill/chip label truncated with ellipsis: ${JSON.stringify(str)}`,
      );
    }
    return origText(str, x, y, c, shadow, face);
  };

  return {
    surf,
    setActiveNodeId(id: string) {
      activeNodeId = id;
    },
  };
}

function paintTreeAudited(
  node: Node,
  handle: AuditingSurfaceHandle,
  live: Live = LIVE_IDLE,
): void {
  handle.surf.translate(node.x, node.y);
  handle.setActiveNodeId(node.id ?? '');
  node.paint?.(handle.surf, live);
  if (node.kids?.length) {
    if (node.clip) handle.surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTreeAudited(k, handle, live);
    if (node.clip) handle.surf.unclip();
  }
  handle.surf.translate(-node.x, -node.y);
}

function extractBookPages(screen: Node): { left: Node[]; right: Node[] } {
  const bk = screen.kids?.find((k) => k.id === 'jr.book');
  assert.ok(bk, 'journalScreen contains jr.book');
  const leftBox = bk.kids?.find(
    (k) => k.x === PAGE_TEXT.left && k.y === PAGE_TEXT.top && k.w === PAGE_W && k.h === PAGE_H,
  );
  const rightBox = bk.kids?.find(
    (k) => k.x === PAGE_TEXT.right && k.y === PAGE_TEXT.top && k.w === PAGE_W && k.h === PAGE_H,
  );
  assert.ok(leftBox, 'jr.book contains left page container');
  assert.ok(rightBox, 'jr.book contains right page container');
  return { left: leftBox.kids ?? [], right: rightBox.kids ?? [] };
}

function checkPageNodesBoundsAndOverlaps(
  nodes: readonly Node[],
  tag: string,
  violations: string[],
): void {
  const checkSiblingGroup = (siblings: readonly Node[], scope: string, ox: number, oy: number) => {
    for (let i = 0; i < siblings.length; i++) {
      const a = siblings[i];
      const ax = ox + a.x;
      const ay = oy + a.y;
      const aLabel = a.id || `${scope}[${i}]`;

      if (
        !Number.isInteger(a.x) ||
        !Number.isInteger(a.y) ||
        !Number.isInteger(a.w) ||
        !Number.isInteger(a.h)
      ) {
        violations.push(`${tag}/${aLabel}: non-integer bounds (${a.x},${a.y},${a.w}x${a.h})`);
      }
      if (ax < 0 || ay < 0 || ax + a.w > PAGE_W || ay + a.h > PAGE_H) {
        violations.push(
          `${tag}/${aLabel}: out of page bounds [0..${PAGE_W}]x[0..${PAGE_H}] -> (${ax},${ay},${a.w}x${a.h})`,
        );
      }
      if (a.w <= 0 || a.h <= 0) continue;

      for (let j = i + 1; j < siblings.length; j++) {
        const b = siblings[j];
        if (b.w <= 0 || b.h <= 0) continue;
        const bx = ox + b.x;
        const by = oy + b.y;
        if (rectsOverlap({ x: ax, y: ay, w: a.w, h: a.h }, { x: bx, y: by, w: b.w, h: b.h })) {
          const bLabel = b.id || `${scope}[${j}]`;
          violations.push(
            `${tag}: sibling overlap ${aLabel} (${ax},${ay},${a.w}x${a.h}) vs ${bLabel} (${bx},${by},${b.w}x${b.h})`,
          );
        }
      }

      if (a.kids?.length) {
        checkSiblingGroup(a.kids, aLabel, ax, ay);
      }
    }
  };

  checkSiblingGroup(nodes, 'page', 0, 0);
}

// ============================================================================
// 1. weaponInfusionModel Pure Model & Store Verification
// ============================================================================

test('weaponInfusionModel covers all 4 infusions, alias normalization, catalyst readiness (0/4 -> 2/4 -> 4/4) & infusion:* flags, custom callback/store helpers, and strict pixel-font safety', () => {
  resetInfusionEchoState();

  assert.deepEqual([...INFUSION_IDS], [
    'ember_edge',
    'frost_rime',
    'storm_arc',
    'void_eclipse',
  ]);
  assert.deepEqual([...INFUSION_KEYS], [...INFUSION_IDS]);

  // 1a. Alias normalization (normalizeInfusionId)
  const infusionAliases: readonly [string | null | undefined, InfusionId | null][] = [
    ['ember_edge', 'ember_edge'],
    ['ember', 'ember_edge'],
    ['fire', 'ember_edge'],
    ['cinder', 'ember_edge'],
    ['  EMBER  ', 'ember_edge'],
    ['frost_rime', 'frost_rime'],
    ['frost', 'frost_rime'],
    ['ice', 'frost_rime'],
    ['rime', 'frost_rime'],
    ['storm_arc', 'storm_arc'],
    ['storm', 'storm_arc'],
    ['lightning', 'storm_arc'],
    ['gale', 'storm_arc'],
    ['arc', 'storm_arc'],
    ['void_eclipse', 'void_eclipse'],
    ['void', 'void_eclipse'],
    ['eclipse', 'void_eclipse'],
    ['rift', 'void_eclipse'],
    ['night', 'void_eclipse'],
    ['  VOID_ECLIPSE  ', 'void_eclipse'],
    ['', null],
    ['   ', null],
    ['unknown_infusion', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of infusionAliases) {
    assert.equal(normalizeInfusionId(raw), expected, `normalizeInfusionId(${JSON.stringify(raw)})`);
  }

  // 1b. Starter (0/4 ready via empty inv & empty flags)
  const starter: WeaponInfusionModel = weaponInfusionModel({
    inv: { count: () => 0 },
    flags: new Set(),
  });
  assert.equal(starter.readyCount, 0);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.infusions.length, 4);
  assert.equal(starter.tallyText, tx('ui.books:gr_bound_tally', { n: 0 }) || '0/4 Ready');
  assert.equal(starter.activeInfusionId, 'ember_edge');

  const expectedCatalysts: readonly [InfusionId, string, string][] = [
    ['ember_edge', 'ember_dust', 'EMBER'],
    ['frost_rime', 'mana_crystal', 'FROST'],
    ['storm_arc', 'lumenite', 'STORM'],
    ['void_eclipse', 'seam_essence', 'VOID'],
  ];
  for (let i = 0; i < expectedCatalysts.length; i++) {
    const [id, catKey, elTag] = expectedCatalysts[i];
    const entry = starter.infusions[i];
    assert.equal(entry.id, id);
    assert.equal(entry.catalystKey, catKey);
    assert.equal(entry.elementTag, elTag);
    assert.equal(entry.catalystHave, 0);
    assert.equal(entry.catalystNeed, 2);
    assert.equal(entry.catalystCountText, '0/2');
    assert.equal(entry.ready, false);
    assert.equal(entry.statusLabel, tx('ui.books:gr_need') || 'Need Mat');
    assert.equal(entry.bound, i === 0);
    assert.equal(
      entry.bindLabel,
      i === 0 ? (tx('ui.books:gr_bound') || 'Bound') : (tx('ui.books:gr_bind') || 'Bind'),
    );
  }
  assertAllDisplayStringsSafe(starter, 'weaponInfusionModel(starter)');

  // 1c. Midgame (2/4 ready via inv.count thresholds)
  const midCounts = new Map<string, number>([
    ['ember_dust', 2],
    ['mana_crystal', 1],
    ['lumenite', 5],
    ['seam_essence', 0],
  ]);
  const mid: WeaponInfusionModel = weaponInfusionModel({
    inv: { count: (k) => midCounts.get(k) ?? 0 },
    flags: new Set(),
    activeInfusionId: 'storm_arc',
  });
  assert.equal(mid.readyCount, 2);
  assert.equal(mid.tallyText, tx('ui.books:gr_bound_tally', { n: 2 }) || '2/4 Ready');
  assert.equal(mid.activeInfusionId, 'storm_arc');
  assert.deepEqual(
    mid.infusions.map((e) => e.ready),
    [true, false, true, false],
    '2/4 ready when ember_dust=2 and lumenite=5 while mana_crystal=1 and seam_essence=0',
  );
  assert.deepEqual(
    mid.infusions.map((e) => e.catalystCountText),
    ['2/2', '1/2', '5/2', '0/2'],
  );
  assert.deepEqual(
    mid.infusions.map((e) => e.statusLabel),
    [
      tx('ui.books:gr_ready') || 'Ready',
      tx('ui.books:gr_need') || 'Need Mat',
      tx('ui.books:gr_ready') || 'Ready',
      tx('ui.books:gr_need') || 'Need Mat',
    ],
  );
  assert.equal(mid.infusions[2].bound, true);
  assert.equal(mid.infusions[2].bindLabel, tx('ui.books:gr_bound') || 'Bound');
  assertAllDisplayStringsSafe(mid, 'weaponInfusionModel(mid2of4)');

  // 1d. Endgame (4/4 ready via inv.count >= 2)
  const fullInv: WeaponInfusionModel = weaponInfusionModel({
    inv: { count: () => 4 },
    flags: new Set(),
    activeInfusionId: 'void_eclipse',
  });
  assert.equal(fullInv.readyCount, 4);
  assert.equal(fullInv.tallyText, tx('ui.books:gr_bound_tally', { n: 4 }) || '4/4 Ready');
  assert.ok(fullInv.infusions.every((e) => e.ready && e.catalystCountText === '4/2'));
  assert.equal(fullInv.infusions[3].bound, true);
  assertAllDisplayStringsSafe(fullInv, 'weaponInfusionModel(endgameInv)');

  // 1e. Flag-based readiness (infusion:<id>, infusion:<alias>, and infusion:all)
  const flagTwo = weaponInfusionModel({
    inv: { count: () => 0 },
    flags: new Set(['infusion:ember_edge', 'infusion:frost']),
  });
  assert.equal(flagTwo.readyCount, 2);
  assert.deepEqual(
    flagTwo.infusions.map((e) => e.ready),
    [true, true, false, false],
    'infusion:* flags mark matching infusions ready even with 0 catalysts',
  );

  const flagAll = weaponInfusionModel({
    inv: { count: () => 0 },
    flags: new Set(['infusion:all']),
  });
  assert.equal(flagAll.readyCount, 4);
  assert.equal(flagAll.tallyText, tx('ui.books:gr_bound_tally', { n: 4 }) || '4/4 Ready');
  assert.ok(flagAll.infusions.every((e) => e.ready));
  assertAllDisplayStringsSafe(flagAll, 'weaponInfusionModel(flagAll)');

  // 1f. Custom onBindInfusion callback does not mutate module store
  const boundLog: InfusionId[] = [];
  const revBeforeCustom = getInfusionEchoRev();
  const customM = weaponInfusionModel({
    activeInfusionId: 'frost_rime',
    onBindInfusion: (id) => boundLog.push(id),
  });
  customM.onBindInfusion('void_eclipse');
  assert.deepEqual(boundLog, ['void_eclipse']);
  assert.equal(getInfusionEchoRev(), revBeforeCustom, 'custom onBindInfusion does not mutate store');

  // 1g. Store helpers: bindWeaponInfusion, getInfusionEchoState, getInfusionEchoRev, resetInfusionEchoState
  resetInfusionEchoState();
  let rev = getInfusionEchoRev();
  assert.deepEqual(getInfusionEchoState(), {
    activeInfusionId: 'ember_edge',
    selectedEchoId: 'solar_flare_echo',
  });

  bindWeaponInfusion('ember_edge');
  assert.equal(getInfusionEchoRev(), rev, 'binding already-bound infusion is a no-op');

  bindWeaponInfusion('frost_rime');
  assert.equal(getInfusionEchoRev(), ++rev, 'bindWeaponInfusion bumps rev');
  assert.equal(getInfusionEchoState().activeInfusionId, 'frost_rime');

  const storeBacked = weaponInfusionModel();
  assert.equal(storeBacked.activeInfusionId, 'frost_rime');
  storeBacked.onBindInfusion('void_eclipse');
  assert.equal(getInfusionEchoRev(), ++rev, 'default onBindInfusion mutates store');
  assert.equal(getInfusionEchoState().activeInfusionId, 'void_eclipse');

  resetInfusionEchoState();
  assert.equal(getInfusionEchoRev(), ++rev, 'resetInfusionEchoState bumps rev when dirty');
  assert.deepEqual(getInfusionEchoState(), {
    activeInfusionId: 'ember_edge',
    selectedEchoId: 'solar_flare_echo',
  });
  resetInfusionEchoState();
  assert.equal(getInfusionEchoRev(), rev, 'second resetInfusionEchoState is idempotent');

  // 1h. Strict pixel-font safety on all ui.books:gr_* localization tokens (TEXT + SMALL)
  const grimoireTokens = [
    'ui.books:gr_tab',
    'ui.books:gr_left_title',
    'ui.books:gr_right_title',
    'ui.books:gr_bound',
    'ui.books:gr_bind',
    'ui.books:gr_ready',
    'ui.books:gr_need',
    'ui.books:gr_attuned',
    'ui.books:gr_attune',
    'ui.books:gr_in_n.ember_edge',
    'ui.books:gr_in_n.frost_rime',
    'ui.books:gr_in_n.storm_arc',
    'ui.books:gr_in_n.void_eclipse',
    'ui.books:gr_in_p.ember_edge',
    'ui.books:gr_in_p.frost_rime',
    'ui.books:gr_in_p.storm_arc',
    'ui.books:gr_in_p.void_eclipse',
    'ui.books:gr_in_m.ember_edge',
    'ui.books:gr_in_m.frost_rime',
    'ui.books:gr_in_m.storm_arc',
    'ui.books:gr_in_m.void_eclipse',
    'ui.books:gr_ec_n.solar_flare_echo',
    'ui.books:gr_ec_n.frost_valkyrie_echo',
    'ui.books:gr_ec_n.tempest_drake_echo',
    'ui.books:gr_ec_n.nightlord_reaper_echo',
    'ui.books:gr_ec_s.solar_flare_echo',
    'ui.books:gr_ec_s.frost_valkyrie_echo',
    'ui.books:gr_ec_s.tempest_drake_echo',
    'ui.books:gr_ec_s.nightlord_reaper_echo',
    'ui.books:gr_rx_n.thermal_shatter',
    'ui.books:gr_rx_e.thermal_shatter',
    'ui.books:gr_rx_n.eclipse_overload',
    'ui.books:gr_rx_e.eclipse_overload',
    'ui.books:gr_rx_n.solar_tempest',
    'ui.books:gr_rx_e.solar_tempest',
    'ui.books:gr_rx_n.abyssal_melt',
    'ui.books:gr_rx_e.abyssal_melt',
    'ui.books:gr_rx_n.glacial_arc',
    'ui.books:gr_rx_e.glacial_arc',
    'ui.books:gr_rx_n.void_freeze',
    'ui.books:gr_rx_e.void_freeze',
    'ui.books:gr_rx_n.solar_flare',
    'ui.books:gr_rx_e.solar_flare',
    'ui.books:gr_rx_n.permafrost',
    'ui.books:gr_rx_e.permafrost',
    'ui.books:gr_rx_n.thunder_chain',
    'ui.books:gr_rx_e.thunder_chain',
    'ui.books:gr_rx_n.eclipse_rend',
    'ui.books:gr_rx_e.eclipse_rend',
  ];
  for (const key of grimoireTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertGrimoirePixelFontSafe(val, key, TEXT);
    assertGrimoirePixelFontSafe(val, key, SMALL);
  }
  assertGrimoirePixelFontSafe(tx('ui.books:gr_cd', { s: 24 }), 'gr_cd', SMALL);
  assertGrimoirePixelFontSafe(tx('ui.books:gr_poise', { n: 110 }), 'gr_poise', SMALL);
  assertGrimoirePixelFontSafe(tx('ui.books:gr_combo_head', { name: 'Thermal Shatter' }), 'gr_combo_head', SMALL);
  assertGrimoirePixelFontSafe(tx('ui.books:gr_bound_tally', { n: 4 }), 'gr_bound_tally', SMALL);
  assertGrimoirePixelFontSafe(tx('ui.books:gr_echo_tally', { n: 4 }), 'gr_echo_tally', SMALL);
});

// ============================================================================
// 2. echoResonanceModel & Full 4x4 Elemental Combo Reaction Matrix Verification
// ============================================================================

test('echoResonanceModel covers all 4 echoes, alias normalization, full 16-cell 4x4 combo reaction matrix, starter 1/4 vs endgame 4/4 unlocks, custom/store attunement, and strict pixel-font safety', () => {
  resetInfusionEchoState();

  assert.deepEqual([...ECHO_SUMMON_IDS], [
    'solar_flare_echo',
    'frost_valkyrie_echo',
    'tempest_drake_echo',
    'nightlord_reaper_echo',
  ]);
  assert.deepEqual([...ECHO_SUMMON_KEYS], [...ECHO_SUMMON_IDS]);
  assert.equal(COMBO_REACTION_IDS.length, 10);

  // 2a. Alias normalization (normalizeEchoSummonId)
  const echoAliases: readonly [string | null | undefined, EchoSummonId | null][] = [
    ['solar_flare_echo', 'solar_flare_echo'],
    ['solar_flare', 'solar_flare_echo'],
    ['solar', 'solar_flare_echo'],
    ['seraph', 'solar_flare_echo'],
    ['dawn', 'solar_flare_echo'],
    ['dawn_seraph', 'solar_flare_echo'],
    ['  DAWN_SERAPH  ', 'solar_flare_echo'],
    ['frost_valkyrie_echo', 'frost_valkyrie_echo'],
    ['frost_valkyrie', 'frost_valkyrie_echo'],
    ['frost', 'frost_valkyrie_echo'],
    ['valkyrie', 'frost_valkyrie_echo'],
    ['glacial', 'frost_valkyrie_echo'],
    ['tempest_drake_echo', 'tempest_drake_echo'],
    ['tempest_drake', 'tempest_drake_echo'],
    ['tempest', 'tempest_drake_echo'],
    ['drake', 'tempest_drake_echo'],
    ['storm_drake', 'tempest_drake_echo'],
    ['nightlord_reaper_echo', 'nightlord_reaper_echo'],
    ['nightlord_reaper', 'nightlord_reaper_echo'],
    ['nightlord', 'nightlord_reaper_echo'],
    ['reaper', 'nightlord_reaper_echo'],
    ['eclipse_reaper', 'nightlord_reaper_echo'],
    ['  REAPER  ', 'nightlord_reaper_echo'],
    ['', null],
    ['   ', null],
    ['unknown_echo', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of echoAliases) {
    assert.equal(normalizeEchoSummonId(raw), expected, `normalizeEchoSummonId(${JSON.stringify(raw)})`);
  }

  // 2b. Full 4x4 (16-cell) Elemental Combo Reaction Matrix verification
  const expectedMatrix: readonly [InfusionId, EchoSummonId, ComboReactionId, string, string][] = [
    ['ember_edge', 'solar_flare_echo', 'solar_flare', 'Solar Surge', 'EMBER + EMBER'],
    ['ember_edge', 'frost_valkyrie_echo', 'thermal_shatter', 'Thermal Shatter', 'EMBER + FROST'],
    ['ember_edge', 'tempest_drake_echo', 'solar_tempest', 'Solar Tempest', 'EMBER + STORM'],
    ['ember_edge', 'nightlord_reaper_echo', 'abyssal_melt', 'Abyssal Melt', 'EMBER + VOID'],
    ['frost_rime', 'solar_flare_echo', 'thermal_shatter', 'Thermal Shatter', 'FROST + EMBER'],
    ['frost_rime', 'frost_valkyrie_echo', 'permafrost', 'Permafrost', 'FROST + FROST'],
    ['frost_rime', 'tempest_drake_echo', 'glacial_arc', 'Glacial Arc', 'FROST + STORM'],
    ['frost_rime', 'nightlord_reaper_echo', 'void_freeze', 'Void Freeze', 'FROST + VOID'],
    ['storm_arc', 'solar_flare_echo', 'solar_tempest', 'Solar Tempest', 'STORM + EMBER'],
    ['storm_arc', 'frost_valkyrie_echo', 'glacial_arc', 'Glacial Arc', 'STORM + FROST'],
    ['storm_arc', 'tempest_drake_echo', 'thunder_chain', 'Thunder Chain', 'STORM + STORM'],
    ['storm_arc', 'nightlord_reaper_echo', 'eclipse_overload', 'Eclipse Overload', 'STORM + VOID'],
    ['void_eclipse', 'solar_flare_echo', 'abyssal_melt', 'Abyssal Melt', 'VOID + EMBER'],
    ['void_eclipse', 'frost_valkyrie_echo', 'void_freeze', 'Void Freeze', 'VOID + FROST'],
    ['void_eclipse', 'tempest_drake_echo', 'eclipse_overload', 'Eclipse Overload', 'VOID + STORM'],
    ['void_eclipse', 'nightlord_reaper_echo', 'eclipse_rend', 'Eclipse Rend', 'VOID + VOID'],
  ];
  assert.equal(expectedMatrix.length, 16, 'matrix covers all 16 (infusion, echo) pairs');

  const seenComboIds = new Set<ComboReactionId>();
  for (const [inf, echo, expectedId, expectedName, expectedPairTag] of expectedMatrix) {
    const combo = computeElementalCombo(inf, echo);
    seenComboIds.add(combo.id);
    assert.equal(combo.id, expectedId, `combo(${inf}, ${echo}).id`);
    assert.equal(combo.name, expectedName, `combo(${inf}, ${echo}).name`);
    assert.equal(combo.headerText, `Combo: ${expectedName}`, `combo(${inf}, ${echo}).headerText`);
    assert.equal(combo.pairTag, expectedPairTag, `combo(${inf}, ${echo}).pairTag`);
    assert.ok(combo.effectText.length > 0, `combo(${inf}, ${echo}).effectText non-empty`);
    assertAllDisplayStringsSafe(combo, `computeElementalCombo(${inf},${echo})`);
  }
  assert.equal(seenComboIds.size, COMBO_REACTION_IDS.length, 'all 10 unique combo reactions appear in 4x4 matrix');

  // 2c. Starter (1/4 open: Dawn Seraph unlocked by default, Solar Surge combo)
  const starter: EchoResonanceModel = echoResonanceModel({
    flags: new Set(),
    inv: { count: () => 0 },
  });
  assert.equal(starter.unlockedCount, 1);
  assert.equal(starter.totalCount, 4);
  assert.equal(starter.echoes.length, 4);
  assert.equal(starter.tallyText, tx('ui.books:gr_echo_tally', { n: 1 }) || '1/4 Open');
  assert.equal(starter.activeInfusionId, 'ember_edge');
  assert.equal(starter.selectedEchoId, 'solar_flare_echo');
  assert.deepEqual(
    starter.echoes.map((e) => e.unlocked),
    [true, false, false, false],
    'starter unlocks only Dawn Seraph (solar_flare_echo)',
  );
  assert.equal(starter.echoes[0].name, 'Dawn Seraph');
  assert.equal(starter.echoes[0].attuned, true);
  assert.equal(starter.echoes[0].attuneLabel, tx('ui.books:gr_attuned') || 'Attuned');
  assert.equal(starter.echoes[0].cooldownText, tx('ui.books:gr_cd', { s: 16 }) || '16s CD');
  assert.equal(starter.echoes[0].poiseText, tx('ui.books:gr_poise', { n: 72 }) || 'Poise 72');
  assert.equal(starter.combo.id, 'solar_flare');
  assert.equal(starter.combo.name, 'Solar Surge');
  assert.equal(starter.combo.headerText, 'Combo: Solar Surge');
  assertAllDisplayStringsSafe(starter, 'echoResonanceModel(starter)');

  // 2d. Endgame 4/4 open via flags (boss/domain_boss/echo:all)
  const endgameFlags: EchoResonanceModel = echoResonanceModel({
    flags: new Set(['domain_boss:domain_frost', 'domain_boss:domain_tempest', 'domain_boss:domain_void']),
    activeInfusionId: 'ember_edge',
    selectedEchoId: 'frost_valkyrie_echo',
  });
  assert.equal(endgameFlags.unlockedCount, 4);
  assert.equal(endgameFlags.tallyText, tx('ui.books:gr_echo_tally', { n: 4 }) || '4/4 Open');
  assert.ok(endgameFlags.echoes.every((e) => e.unlocked));
  assert.equal(endgameFlags.combo.id, 'thermal_shatter');
  assert.equal(endgameFlags.combo.headerText, 'Combo: Thermal Shatter');
  assertAllDisplayStringsSafe(endgameFlags, 'echoResonanceModel(endgameFlags)');

  const viaEchoAllFlag = echoResonanceModel({
    flags: new Set(['echo:all']),
    activeInfusionId: 'void_eclipse',
    selectedEchoId: 'tempest_drake_echo',
  });
  assert.equal(viaEchoAllFlag.unlockedCount, 4);
  assert.equal(viaEchoAllFlag.combo.id, 'eclipse_overload');
  assert.equal(viaEchoAllFlag.combo.headerText, 'Combo: Eclipse Overload');

  // 2e. Endgame 4/4 open via inventory echo item counts
  const echoInvCounts = new Map<string, number>([
    ['spore_sprite_echo', 1],
    ['storm_owl_echo', 1],
    ['cleft_moon_echo', 1],
  ]);
  const viaInv = echoResonanceModel({
    flags: new Set(),
    inv: { count: (k) => echoInvCounts.get(k) ?? 0 },
  });
  assert.equal(viaInv.unlockedCount, 4, 'inventory companion keys unlock all 4 echoes');

  // 2f. Endgame 4/4 open via unlockedEchoIds override (array aliases + Set with prefix)
  const viaOverrideArr = echoResonanceModel({
    flags: new Set(),
    unlockedEchoIds: ['valkyrie', 'storm_drake', 'echo:reaper'],
  });
  assert.equal(viaOverrideArr.unlockedCount, 4, 'unlockedEchoIds aliases unlock all 4 echoes');

  const viaOverrideAll = echoResonanceModel({
    flags: new Set(),
    unlockedEchoIds: new Set(['echo:all']),
  });
  assert.equal(viaOverrideAll.unlockedCount, 4, 'unlockedEchoIds Set("echo:all") unlocks all 4 echoes');

  // 2g. Custom onAttuneEcho callback does not mutate module store
  const attuneLog: EchoSummonId[] = [];
  const revBeforeCustom = getInfusionEchoRev();
  const customE = echoResonanceModel({
    selectedEchoId: 'tempest_drake_echo',
    onAttuneEcho: (id) => attuneLog.push(id),
  });
  customE.onAttuneEcho('nightlord_reaper_echo');
  assert.deepEqual(attuneLog, ['nightlord_reaper_echo']);
  assert.equal(getInfusionEchoRev(), revBeforeCustom, 'custom onAttuneEcho does not mutate store');

  // 2h. Store-backed attuneEchoSummon & reactive state
  resetInfusionEchoState();
  let rev = getInfusionEchoRev();

  attuneEchoSummon('solar_flare_echo');
  assert.equal(getInfusionEchoRev(), rev, 'attuning already-selected echo is a no-op');

  attuneEchoSummon('frost_valkyrie_echo');
  assert.equal(getInfusionEchoRev(), ++rev, 'attuneEchoSummon bumps rev');
  assert.equal(getInfusionEchoState().selectedEchoId, 'frost_valkyrie_echo');

  const storeBacked = echoResonanceModel();
  assert.equal(storeBacked.selectedEchoId, 'frost_valkyrie_echo');
  assert.equal(storeBacked.combo.id, 'thermal_shatter', 'store-backed model computes live combo from store');

  storeBacked.onAttuneEcho('nightlord_reaper_echo');
  assert.equal(getInfusionEchoRev(), ++rev, 'default onAttuneEcho updates store');
  assert.equal(getInfusionEchoState().selectedEchoId, 'nightlord_reaper_echo');

  resetInfusionEchoState();
});

// ============================================================================
// Shared Journal Atlas <-> Grimoire Interactive Harness for Tests 3 & 4
// ============================================================================

const JOURNAL_WORDS: JournalWords = {
  tabs: ['Guide', 'Awakening', 'Asked', 'Standing', 'Crew'],
  asked: 'Asked',
  open: null,
  none: 'Nothing asked yet.',
  tonight: 'Tonight',
  standing: 'Standing',
  raised: 'Raised by',
  lowered: 'Lowered by',
  opens: 'Opens',
  crew: 'Crew',
  level: 'Lv',
  away: 'away',
  worn: 'Worn',
  said: 'Said',
  skills: 'Skills',
};

const ATLAS_WORDS: AtlasSpreadWords = {
  title: tx('ui.books:atl_title') || 'Realm Atlas',
  standingTab: tx('ui.books:atl_tab_standing') || 'Standing',
  townTab: tx('ui.books:twn_tab') || 'Town',
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  studioTab: tx('ui.books:jk_tab') || 'Music',
  shrinesTab: tx('ui.books:sh_tab') || 'Gates',
  reliquaryTab: tx('ui.books:mr_tab') || 'Market',
  grimoireTab: tx('ui.books:gr_tab') || 'Echoes',
  groupLabels: {
    all: tx('ui.books:atl_g.all') || 'All',
    overworld: tx('ui.books:atl_g.overworld') || 'Overworld',
    dungeons: tx('ui.books:atl_g.dungeons') || 'Dungeons',
    hollow: tx('ui.books:atl_g.hollow') || 'Hollow',
    islands: tx('ui.books:atl_g.islands') || 'Islands',
    domains: tx('ui.books:atl_g.domains') || 'Domains',
  },
  hereTag: tx('ui.books:atl_here') || 'Here',
  unlockedTag: tx('ui.books:atl_open') || 'Open',
  lockedTag: tx('ui.books:atl_locked') || 'Sealed',
  linkedTag: tx('ui.books:atl_linked') || 'Waystone',
  bossSlainTag: tx('ui.books:atl_slain') || 'Slain',
  bossLiveTag: tx('ui.books:atl_live') || 'Active',
  travelBtn: tx('ui.books:atl_travel') || 'Travel',
  travelLocked: tx('ui.books:atl_travel_locked') || 'Sealed',
  emptyText: tx('ui.books:atl_empty') || 'No destinations found.',
};

const GRIMOIRE_WORDS: InfusionGrimoireWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  shrinesTab: tx('ui.books:sh_tab') || 'Gates',
  reliquaryTab: tx('ui.books:mr_tab') || 'Market',
  grimoireTab: tx('ui.books:gr_tab') || 'Echoes',
  leftTitle: tx('ui.books:gr_left_title') || 'Infusions',
  rightTitle: tx('ui.books:gr_right_title') || 'Echo Resonance',
};

function createInteractiveGrimoireJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  invCounts?: Readonly<Record<string, number>>;
  unlockedEchoIds?: readonly string[];
  activeInfusionId?: InfusionKey;
  selectedEchoId?: EchoSummonKey;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    activeInfusionId: (opts.activeInfusionId ?? 'ember_edge') as InfusionKey,
    selectedEchoId: (opts.selectedEchoId ?? 'solar_flare_echo') as EchoSummonKey,
  };

  const inv = {
    count: (key: string) => opts.invCounts?.[key] ?? 0,
  };

  const buildView = (): JournalView => {
    const wt = waystoneTravelModel({
      dim: 0,
      flags: opts.flags,
      activeGroup: state.atlasGroup,
      waystoneCharges: 3,
      recallStones: 2,
    });

    const atlas: AtlasSpreadView = {
      activeGroup: state.atlasGroup,
      rows: wt.entries.map((e) => ({
        id: e.id,
        name: e.name,
        realmLabel: e.realmLabel,
        summary: e.summary,
        powerLabel: e.powerLabel,
        tier: e.tier,
        bossName: e.bossName,
        bossDefeated: e.bossDefeated,
        discovered: e.discovered,
        unlocked: e.unlocked,
        activeRealm: e.activeRealm,
        waystoneLinked: e.waystoneLinked,
        travelReady: e.travelReady,
      })),
      rowIdx: state.atlasRow,
      scroll: state.atlasScroll,
      tallyText: `${wt.counts.unlocked}/${wt.counts.all} Open`,
      chargesText: `Waystone Charges: ${wt.waystoneCharges}`,
      words: ATLAS_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onShrinesMode: () => {
        state.standingMode = 'shrines';
      },
      onReliquaryMode: () => {
        state.standingMode = 'reliquary';
      },
      onGrimoireMode: () => {
        state.standingMode = 'grimoire';
      },
      onGroup: (g) => {
        state.atlasGroup = g;
        state.atlasRow = 0;
        state.atlasScroll = 0;
      },
      onRow: (i) => {
        state.atlasRow = i;
      },
      onScroll: (d) => {
        state.atlasScroll = Math.max(0, state.atlasScroll + d);
      },
      onTravel() {},
    };

    const wi = weaponInfusionModel({
      inv,
      flags: opts.flags,
      activeInfusionId: state.activeInfusionId,
      onBindInfusion: (id) => {
        state.activeInfusionId = id;
      },
    });

    const er = echoResonanceModel({
      flags: opts.flags,
      inv,
      activeInfusionId: state.activeInfusionId,
      selectedEchoId: state.selectedEchoId,
      unlockedEchoIds: opts.unlockedEchoIds,
      onAttuneEcho: (id) => {
        state.selectedEchoId = id;
      },
    });

    const grimoire: InfusionGrimoireSpreadView = {
      infusions: wi.infusions.map((inf) => ({
        id: inf.id,
        name: inf.name,
        procSummary: inf.procSummary,
        bossMatchup: inf.bossMatchup,
        catalystCountText: inf.catalystCountText,
        ready: inf.ready,
        statusLabel: inf.statusLabel,
        bound: inf.bound,
        bindLabel: inf.bindLabel,
        accent: inf.accent,
      })),
      readyTally: wi.tallyText,
      activeInfusionId: wi.activeInfusionId,
      echoes: er.echoes.map((ec) => ({
        id: ec.id,
        name: ec.name,
        signatureSkill: ec.signatureSkill,
        cooldownText: ec.cooldownText,
        poiseText: ec.poiseText,
        unlocked: ec.unlocked,
        attuned: ec.attuned,
        attuneLabel: ec.attuneLabel,
        accent: ec.accent,
      })),
      echoTally: er.tallyText,
      selectedEchoId: er.selectedEchoId,
      combo: {
        id: er.combo.id,
        headerText: er.combo.headerText,
        effectText: er.combo.effectText,
        pairTag: er.combo.pairTag,
        accent: er.combo.accent,
      },
      words: GRIMOIRE_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onShrinesMode: () => {
        state.standingMode = 'shrines';
      },
      onReliquaryMode: () => {
        state.standingMode = 'reliquary';
      },
      onBindInfusion: (id) => wi.onBindInfusion(id),
      onAttuneEcho: (id) => er.onAttuneEcho(id),
    };

    return {
      section: 'standing',
      words: JOURNAL_WORDS,
      chapters: [
        {
          title: 'First Steps',
          steps: [
            {
              title: 'Kindle Hearth',
              state: 'done',
              hint: 'Light the town cairn.',
              said: null,
              count: null,
              where: null,
              gives: null,
            },
          ],
        },
      ],
      chapter: 0,
      step: 0,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [
        {
          name: 'Hearthfolk',
          holds: 'Wardens of the sanctuary fires.',
          notchText: '2 of 4',
          notches: 4,
          notch: 2,
          toward: 0.4,
          rises: ['Share crafted supplies.'],
          falls: ['Leave stalls unguarded.'],
          opens: [{ text: 'Sanctuary trade discounts.', state: 'open' }],
        },
      ],
      people: 0,
      standingMode: state.standingMode,
      onStandingMode: (m) => {
        state.standingMode = m;
      },
      atlas,
      grimoire,
      crew: [],
      member: 0,
      onSection() {},
      onPage() {},
      onChoose() {},
    };
  };

  return { state, buildView };
}

function auditBookSpread(
  view: JournalView,
  ui: Ui,
  w: number,
  h: number,
  tag: string,
  violations: string[],
): { screen: Node; nodes: AbsNode[] } {
  const screen = journalScreen(view, ui);
  assert.equal(screen.w, w, `${tag}: screen width matches ${w}`);
  assert.equal(screen.h, h, `${tag}: screen height matches ${h}`);

  const pages = extractBookPages(screen);
  assert.ok(pages.left.length > 0 && pages.right.length > 0, `${tag}: both book pages non-empty`);
  checkPageNodesBoundsAndOverlaps(pages.left, `${tag}/left`, violations);
  checkPageNodesBoundsAndOverlaps(pages.right, `${tag}/right`, violations);

  const auditSurf = makeAuditingSurface(w, h, tag, violations);
  paintTreeAudited(screen, auditSurf);
  assert.ok(countPaintedPixels(auditSurf.surf) > 0, `${tag}: journalScreen paints non-zero pixels`);

  const nodes = collectAbsNodes(screen);
  for (const an of nodes) {
    if (an.node.tip) {
      const tip = an.node.tip(LIVE_HOVER);
      if (tip) {
        for (const line of tip.lines) {
          if (line.text) {
            const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
            if (bad.length > 0) {
              violations.push(`${tag}/${an.id || 'tip'}: tooltip tofu in ${JSON.stringify(line.text)}`);
            }
          }
        }
      }
    }
  }
  return { screen, nodes };
}

// ============================================================================
// 3. Interactive Journal Atlas <-> Grimoire Spread Audit (4 Viewports)
// ============================================================================

test('Journal Atlas <-> Grimoire spread switches modes, clicks every infusion & echo card with dynamic combo updates, runs keyboard nav (1..4, Arrows, Enter) & round-trips pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');
  assert.equal(typeof infusionGrimoirePages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveGrimoireJournal({
      standingMode: 'atlas',
      flags: new Set([
        'dim:1',
        'dim:2',
        'domain_boss:domain_frost',
        'domain_boss:domain_tempest',
        'domain_boss:domain_void',
      ]),
      invCounts: {
        ember_dust: 4,
        mana_crystal: 4,
        lumenite: 3,
        seam_essence: 2,
      },
      activeInfusionId: 'ember_edge',
      selectedEchoId: 'frost_valkyrie_echo',
    });

    // 1. Render standingMode: 'atlas' with 4-pill header (STANDING | TOWN | ATLAS | ECHOES) & click jr.atlas.grimoire
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-4pill/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.grimoire',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.grimoire')!.node);
    assert.equal(
      harness.state.standingMode,
      'grimoire',
      `${w}x${h}: clicking jr.atlas.grimoire enters grimoire mode`,
    );

    // 2. Render standingMode: 'grimoire' and verify all required node IDs exist
    const grInit = auditBookSpread(harness.buildView(), ui, w, h, `gr-init/${w}x${h}`, violations);
    const requiredIds = [
      'gr.mode.atlas',
      'gr.mode.shrines',
      'gr.mode.reliquary',
      'gr.mode.grimoire',
      'gr.left.head',
      'gr.right.tally',
      'gr.inf.ember_edge',
      'gr.inf.frost_rime',
      'gr.inf.storm_arc',
      'gr.inf.void_eclipse',
      'gr.echo.solar_flare_echo',
      'gr.echo.frost_valkyrie_echo',
      'gr.echo.tempest_drake_echo',
      'gr.echo.nightlord_reaper_echo',
      'gr.combo.card',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        grInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Grimoire spread mounts required node "${reqId}"`,
      );
    }

    // 3. Click every infusion card (gr.inf.*) and verify live Combo Reaction updates dynamically
    for (const infId of INFUSION_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `gr-pre-inf-${infId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `gr.inf.${infId}`);
      assert.ok(card, `${w}x${h}: infusion card gr.inf.${infId} present`);
      activateNode(card.node);
      assert.equal(harness.state.activeInfusionId, infId, `${w}x${h}: clicking gr.inf.${infId} binds it`);

      const nextView = harness.buildView();
      const expectedCombo = computeElementalCombo(infId, harness.state.selectedEchoId);
      assert.equal(
        nextView.grimoire!.combo.id,
        expectedCombo.id,
        `${w}x${h}: live combo updates to ${expectedCombo.id} on binding ${infId}`,
      );
      const post = auditBookSpread(nextView, ui, w, h, `gr-inf-${infId}/${w}x${h}`, violations);
      const comboNode = post.nodes.find((n) => n.id === 'gr.combo.card');
      assert.ok(comboNode, `${w}x${h}: gr.combo.card mounted after binding ${infId}`);
      assert.ok(
        comboNode.node.read?.text?.includes(expectedCombo.headerText),
        `${w}x${h}: gr.combo.card read text includes ${expectedCombo.headerText}`,
      );
    }

    // 4. Click every echo card (gr.echo.*) and verify live Combo Reaction updates dynamically
    for (const echoId of ECHO_SUMMON_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `gr-pre-echo-${echoId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `gr.echo.${echoId}`);
      assert.ok(card, `${w}x${h}: echo card gr.echo.${echoId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedEchoId, echoId, `${w}x${h}: clicking gr.echo.${echoId} attunes it`);

      const nextView = harness.buildView();
      const expectedCombo = computeElementalCombo(harness.state.activeInfusionId, echoId);
      assert.equal(
        nextView.grimoire!.combo.id,
        expectedCombo.id,
        `${w}x${h}: live combo updates to ${expectedCombo.id} on attuning ${echoId}`,
      );
      const post = auditBookSpread(nextView, ui, w, h, `gr-echo-${echoId}/${w}x${h}`, violations);
      const comboNode = post.nodes.find((n) => n.id === 'gr.combo.card');
      assert.ok(comboNode, `${w}x${h}: gr.combo.card mounted after attuning ${echoId}`);
      assert.ok(
        comboNode.node.read?.text?.includes(expectedCombo.headerText),
        `${w}x${h}: gr.combo.card read text includes ${expectedCombo.headerText}`,
      );
    }

    // 5. Keyboard nav: '1'..'4' bind infusions 0..3
    for (let i = 0; i < INFUSION_KEYS.length; i++) {
      const expectedInf = INFUSION_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(
        harness.state.activeInfusionId,
        expectedInf,
        `${w}x${h}: key "${i + 1}" binds ${expectedInf}`,
      );
      assert.equal(ui.focused(), `gr.inf.${expectedInf}`, `${w}x${h}: key "${i + 1}" focuses gr.inf.${expectedInf}`);
    }

    // ArrowRight / ArrowLeft cycle infusions with wrap-around
    harness.state.activeInfusionId = 'ember_edge';
    const kRight1 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-r1/${w}x${h}`, violations);
    kRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeInfusionId, 'frost_rime', `${w}x${h}: ArrowRight moves ember_edge -> frost_rime`);

    const kRight2 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-r2/${w}x${h}`, violations);
    kRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.activeInfusionId, 'storm_arc', `${w}x${h}: ArrowRight moves frost_rime -> storm_arc`);

    const kLeft1 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-l1/${w}x${h}`, violations);
    kLeft1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.activeInfusionId, 'frost_rime', `${w}x${h}: ArrowLeft moves storm_arc -> frost_rime`);

    const kLeft2 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-l2/${w}x${h}`, violations);
    kLeft2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.activeInfusionId, 'ember_edge', `${w}x${h}: ArrowLeft moves frost_rime -> ember_edge`);

    const kLeftWrap = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-lwrap/${w}x${h}`, violations);
    kLeftWrap.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.activeInfusionId, 'void_eclipse', `${w}x${h}: ArrowLeft wraps ember_edge -> void_eclipse`);

    // ArrowDown / ArrowUp move attuned Echo Summon
    harness.state.selectedEchoId = 'solar_flare_echo';
    const kDn1 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-dn1/${w}x${h}`, violations);
    kDn1.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.selectedEchoId,
      'frost_valkyrie_echo',
      `${w}x${h}: ArrowDown moves solar_flare_echo -> frost_valkyrie_echo`,
    );
    assert.equal(ui.focused(), 'gr.echo.frost_valkyrie_echo');

    const kDn2 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-dn2/${w}x${h}`, violations);
    kDn2.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(
      harness.state.selectedEchoId,
      'tempest_drake_echo',
      `${w}x${h}: ArrowDown moves frost_valkyrie_echo -> tempest_drake_echo`,
    );

    const kUp1 = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-up1/${w}x${h}`, violations);
    kUp1.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(
      harness.state.selectedEchoId,
      'frost_valkyrie_echo',
      `${w}x${h}: ArrowUp moves tempest_drake_echo -> frost_valkyrie_echo`,
    );

    // Enter when focused on an infusion binds that infusion; Enter when focused on an echo attunes that echo
    ui.focusOn('gr.inf.storm_arc');
    const kEnterInf = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-enter-inf/${w}x${h}`, violations);
    kEnterInf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.activeInfusionId,
      'storm_arc',
      `${w}x${h}: Enter on focused gr.inf.storm_arc binds storm_arc`,
    );

    ui.focusOn('gr.echo.nightlord_reaper_echo');
    const kEnterEcho = auditBookSpread(harness.buildView(), ui, w, h, `gr-k-enter-echo/${w}x${h}`, violations);
    kEnterEcho.screen.on?.key?.(keyEv('Enter'));
    assert.equal(
      harness.state.selectedEchoId,
      'nightlord_reaper_echo',
      `${w}x${h}: Enter on focused gr.echo.nightlord_reaper_echo attunes nightlord_reaper_echo`,
    );
    assert.equal(
      harness.buildView().grimoire!.combo.id,
      'eclipse_overload',
      `${w}x${h}: storm_arc + nightlord_reaper_echo yields eclipse_overload`,
    );

    // 6. Round-trip mode pills (gr.mode.shrines, gr.mode.reliquary, gr.mode.atlas -> jr.atlas.grimoire)
    const grRound = auditBookSpread(harness.buildView(), ui, w, h, `gr-round/${w}x${h}`, violations);
    activateNode(grRound.nodes.find((n) => n.id === 'gr.mode.shrines')!.node);
    assert.equal(harness.state.standingMode, 'shrines', `${w}x${h}: gr.mode.shrines switches to shrines`);
    activateNode(grRound.nodes.find((n) => n.id === 'gr.mode.reliquary')!.node);
    assert.equal(harness.state.standingMode, 'reliquary', `${w}x${h}: gr.mode.reliquary switches to reliquary`);
    activateNode(grRound.nodes.find((n) => n.id === 'gr.mode.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas', `${w}x${h}: gr.mode.atlas switches to atlas`);

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.grimoire')!.node);
    assert.equal(harness.state.standingMode, 'grimoire', `${w}x${h}: jr.atlas.grimoire round-trips back to grimoire`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Grimoire layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame (4/4 Ready Infusions + 4/4 Open Echoes + Eclipse Overload / Thermal Shatter)
//    & Starter (0/4 Need Mat + 1/4 Open Dawn Seraph + Solar Surge) Audit (4 Viewports)
// ============================================================================

test('Endgame (4/4 Ready Infusions + 4/4 Open Echoes + Thermal Shatter / Eclipse Overload) and Starter (0/4 Need Mat + 1/4 Open Dawn Seraph + Solar Surge) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Endgame — Thermal Shatter (Ember Edge + Frost Valkyrie, 4/4 Ready, 4/4 Open)
    const thermalHarness = createInteractiveGrimoireJournal({
      standingMode: 'grimoire',
      flags: new Set([
        'dim:1',
        'dim:2',
        'domain_boss:domain_frost',
        'domain_boss:domain_tempest',
        'domain_boss:domain_void',
      ]),
      invCounts: {
        ember_dust: 6,
        mana_crystal: 5,
        lumenite: 4,
        seam_essence: 3,
      },
      activeInfusionId: 'ember_edge',
      selectedEchoId: 'frost_valkyrie_echo',
    });

    const thermalView = thermalHarness.buildView();
    assert.equal(thermalView.grimoire!.readyTally, tx('ui.books:gr_bound_tally', { n: 4 }) || '4/4 Ready');
    assert.equal(thermalView.grimoire!.echoTally, tx('ui.books:gr_echo_tally', { n: 4 }) || '4/4 Open');
    assert.equal(thermalView.grimoire!.infusions.filter((inf) => inf.ready).length, 4);
    assert.equal(thermalView.grimoire!.echoes.filter((ec) => ec.unlocked).length, 4);
    assert.equal(thermalView.grimoire!.combo.id, 'thermal_shatter');
    assert.equal(thermalView.grimoire!.combo.headerText, 'Combo: Thermal Shatter');
    auditBookSpread(thermalView, ui, w, h, `endgame-thermal-shatter/${w}x${h}`, violations);

    // 4b. Endgame — Eclipse Overload (Void Eclipse + Storm Drake, 4/4 Ready, 4/4 Open)
    thermalHarness.state.activeInfusionId = 'void_eclipse';
    thermalHarness.state.selectedEchoId = 'tempest_drake_echo';
    const overloadView = thermalHarness.buildView();
    assert.equal(overloadView.grimoire!.combo.id, 'eclipse_overload');
    assert.equal(overloadView.grimoire!.combo.headerText, 'Combo: Eclipse Overload');
    auditBookSpread(overloadView, ui, w, h, `endgame-eclipse-overload/${w}x${h}`, violations);

    // 4c. Endgame — Additional cross-element reactions (Abyssal Melt, Void Freeze, Glacial Arc, Solar Tempest)
    const extraPairs: readonly [InfusionKey, EchoSummonKey, ComboReactionId][] = [
      ['ember_edge', 'nightlord_reaper_echo', 'abyssal_melt'],
      ['frost_rime', 'nightlord_reaper_echo', 'void_freeze'],
      ['frost_rime', 'tempest_drake_echo', 'glacial_arc'],
      ['storm_arc', 'solar_flare_echo', 'solar_tempest'],
    ];
    for (const [infId, echoId, expectedComboId] of extraPairs) {
      thermalHarness.state.activeInfusionId = infId;
      thermalHarness.state.selectedEchoId = echoId;
      const v = thermalHarness.buildView();
      assert.equal(v.grimoire!.combo.id, expectedComboId);
      auditBookSpread(v, ui, w, h, `endgame-${expectedComboId}/${w}x${h}`, violations);
    }

    // 4d. Starter — 0/4 Need Mat + 1/4 Open Dawn Seraph + Solar Surge
    const starterHarness = createInteractiveGrimoireJournal({
      standingMode: 'grimoire',
      flags: new Set(),
      invCounts: {},
      activeInfusionId: 'ember_edge',
      selectedEchoId: 'solar_flare_echo',
    });

    const starterView = starterHarness.buildView();
    assert.equal(starterView.grimoire!.readyTally, tx('ui.books:gr_bound_tally', { n: 0 }) || '0/4 Ready');
    assert.equal(starterView.grimoire!.echoTally, tx('ui.books:gr_echo_tally', { n: 1 }) || '1/4 Open');
    assert.equal(starterView.grimoire!.infusions.filter((inf) => inf.ready).length, 0);
    assert.ok(
      starterView.grimoire!.infusions.every((inf) => inf.statusLabel === (tx('ui.books:gr_need') || 'Need Mat')),
    );
    assert.equal(starterView.grimoire!.echoes.filter((ec) => ec.unlocked).length, 1);
    assert.equal(starterView.grimoire!.echoes[0].name, 'Dawn Seraph');
    assert.equal(starterView.grimoire!.echoes[0].unlocked, true);
    assert.equal(starterView.grimoire!.combo.id, 'solar_flare');
    assert.equal(starterView.grimoire!.combo.headerText, 'Combo: Solar Surge');
    auditBookSpread(starterView, ui, w, h, `starter-0of4-1of4/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Grimoire layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
