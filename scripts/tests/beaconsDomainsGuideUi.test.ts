// Milestone C28 QA Tests:
// 1. waybeaconsModel & domainNovasModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 World Waybeacons: dawn_lighthouse_beacon,
//    frost_aurora_spire, sky_citadel_orrery, eclipse_omen_monolith; all 4 Domain Novas:
//    solar_corona_nova, glacial_absolute_zero, tempest_maelstrom_surge, nightlord_eclipse_domain;
//    exact sight radii 240m/220m/260m/200m, exact charge times 1.2s/1.1s/1.0s/1.4s, exact blast
//    radii 14m/12m/16m/18m, exact elements solar/frost/storm/void).
// 2. Horizon 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 active, 4/4 mastered, focused beacon + focused nova), starter empty
//    filter (lit when 0/4 + solar filter), endgame empty filter (unlit when 4/4 + void filter),
//    measure-based fit checks, horizontal gap between right heading and hz.right.tally,
//    ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis across all hz.* nodes
//    (hz.tab.*, hz.bf.*, hz.bc.*, hz.nf.*, hz.nv.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.horizon
//    (HORIZON) with zero overlap/truncation, switches to 'horizon', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across beacon filters, beacons, elemental nova
//    filters, domain novas (select/toggle), and tab jumps (atlas / atelier / armory) across
//    all 4 viewports.
// 4. Pixel-font safety & complete ui.books:hz_* catalog coverage:
//    every hz_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
//    double-spaces, zero [ui.books:...] fallback markers, and zero tofu in TEXT and SMALL faces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText, textIds, tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import { measure } from '../../src/ui/kit/font/measure';
import { cut } from '../../src/ui/kit/font/wrap';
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
  DOMAIN_NOVA_KEYS,
  type DomainNovaKey,
  type HorizonSpreadView,
  type HorizonWords,
  NOVA_FILTER_KEYS,
  type NovaFilterKey,
  WAYBEACON_FILTER_KEYS,
  WAYBEACON_KEYS,
  type WaybeaconFilterKey,
  type WaybeaconKey,
  horizonFocusId,
  horizonLeftPage,
  horizonPages,
  horizonRightFocusId,
  horizonRightPage,
} from '../../src/ui/kit/screens/books/horizon';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  DOMAIN_NOVA_IDS,
  type DomainNovaId,
  type DomainNovasModel,
  NOVA_ELEMENT_FILTERS,
  type NovaElementFilter,
  WAYBEACON_FILTERS,
  WAYBEACON_IDS,
  type WaybeaconFilter,
  type WaybeaconId,
  type WaybeaconsModel,
  domainNovasModel,
  getBeaconsDomainsRev,
  getBeaconsDomainsState,
  normalizeDomainNovaId,
  normalizeNovaElementFilter,
  normalizeWaybeaconFilter,
  normalizeWaybeaconId,
  resetBeaconsDomainsState,
  selectDomainNova,
  selectWaybeacon,
  setNovaElementFilter,
  setWaybeaconFilter,
  waybeaconsModel,
} from '../../src/ui/models/beaconsDomainsGuide';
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
 * Strict pixel-font safety check for Waybeacons & Domain Novas display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (horizon.ts folds macrons via NFD).
 */
function assertHorizonPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('#'), `${label}: forbidden hash glyph "#" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('°'), `${label}: forbidden degree glyph "°" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('!'), `${label}: forbidden exclamation glyph "!" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('  '), `${label}: forbidden double space in ${JSON.stringify(text)}`);
  assert.ok(
    !text.includes('[ui.books:'),
    `${label}: unresolved fallback marker in ${JSON.stringify(text)}`,
  );
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in ${JSON.stringify(text)}`,
  );
  const checkStr =
    face === SMALL ? text.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : text;
  const bad = tokens(checkStr, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(text)}`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'filter',
  'selectedBeaconId',
  'elementFilter',
  'selectedNovaId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertHorizonPixelFontSafe(value, path, TEXT);
      assertHorizonPixelFontSafe(value, path, SMALL);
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
  renderedTexts: { nodeId: string; text: string; face: string; w: number; x: number; y: number }[];
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.horizon',
  'jr.atlas.g.',
  'hz.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any raw tofu glyph, forbidden ś/#/°/…/·, or ellipsis fails immediately.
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
  const renderedTexts: {
    nodeId: string;
    text: string;
    face: string;
    w: number;
    x: number;
    y: number;
  }[] = [];

  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    renderedTexts.push({ nodeId: activeNodeId, text: str, face: f.name, w: measure(str, f), x, y });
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('hz.'))) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden ellipsis glyph "…" rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    if (
      ZERO_ELLIPSIS_NODE_PREFIXES.some((prefix) => activeNodeId.startsWith(prefix)) &&
      (str.includes('...') || str.includes('…'))
    ) {
      violations.push(
        `${tag}/${activeNodeId}: rendered text truncated with ellipsis: ${JSON.stringify(str)}`,
      );
    }
    return origText(str, x, y, c, shadow, face);
  };

  return {
    surf,
    renderedTexts,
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

  // Explicit pairwise overlap & page-bounds check across ALL focusable hit-boxes on the page
  const focusables: AbsNode[] = [];
  for (const n of nodes) {
    for (const an of collectAbsNodes(n)) {
      if (an.node.focus || an.node.takes) focusables.push(an);
    }
  }
  for (let i = 0; i < focusables.length; i++) {
    const a = focusables[i];
    if (a.x < 0 || a.y < 0 || a.x + a.w > PAGE_W || a.y + a.h > PAGE_H) {
      violations.push(
        `${tag}/focusable ${a.id}: out of page bounds (${a.x},${a.y},${a.w}x${a.h})`,
      );
    }
    for (let j = i + 1; j < focusables.length; j++) {
      const b = focusables[j];
      if (rectsOverlap(a, b)) {
        violations.push(
          `${tag}: focusable overlap ${a.id} (${a.x},${a.y},${a.w}x${a.h}) vs ${b.id} (${b.x},${b.y},${b.w}x${b.h})`,
        );
      }
    }
  }
}

// ============================================================================
// 1. waybeaconsModel & domainNovasModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('waybeaconsModel & domainNovasModel cover fresh state, exact sight radii/charges/blast radii/elements, alias normalization, active/dark & elemental filtering, empty states, custom callbacks, and store transitions', () => {
  resetBeaconsDomainsState();

  assert.deepEqual([...WAYBEACON_IDS], [
    'dawn_lighthouse_beacon',
    'frost_aurora_spire',
    'sky_citadel_orrery',
    'eclipse_omen_monolith',
  ]);
  assert.deepEqual([...WAYBEACON_KEYS], [...WAYBEACON_IDS]);
  assert.deepEqual([...WAYBEACON_FILTERS], ['all', 'lit', 'unlit']);
  assert.deepEqual([...WAYBEACON_FILTER_KEYS], [...WAYBEACON_FILTERS]);

  assert.deepEqual([...DOMAIN_NOVA_IDS], [
    'solar_corona_nova',
    'glacial_absolute_zero',
    'tempest_maelstrom_surge',
    'nightlord_eclipse_domain',
  ]);
  assert.deepEqual([...DOMAIN_NOVA_KEYS], [...DOMAIN_NOVA_IDS]);
  assert.deepEqual([...NOVA_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...NOVA_FILTER_KEYS], [...NOVA_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 active beacons & 0/4 mastered novas + exact stats
  const freshBeacons: WaybeaconsModel = waybeaconsModel({});
  assert.equal(freshBeacons.filter, 'all');
  assert.equal(freshBeacons.all.length, 4);
  assert.equal(freshBeacons.entries.length, 4);
  assert.equal(freshBeacons.litCount, 0);
  assert.equal(freshBeacons.totalCount, 4);
  assert.equal(freshBeacons.shortTally, tx('ui.books:hz_bc_short', { n: 0 }) || '0/4');
  assert.equal(freshBeacons.tallyText, tx('ui.books:hz_bc_tally', { n: 0 }) || '0/4 active');
  assert.equal(freshBeacons.selectedBeaconId, null);

  const expectedBeacons: readonly [WaybeaconId, number, string][] = [
    ['dawn_lighthouse_beacon', 240, '240m'],
    ['frost_aurora_spire', 220, '220m'],
    ['sky_citadel_orrery', 260, '260m'],
    ['eclipse_omen_monolith', 200, '200m'],
  ];
  for (let i = 0; i < expectedBeacons.length; i++) {
    const [id, sightRadiusM, radiusText] = expectedBeacons[i];
    const bc = freshBeacons.all[i];
    assert.equal(bc.id, id);
    assert.equal(bc.sightRadiusM, sightRadiusM);
    assert.equal(bc.radiusText, radiusText);
    assert.equal(bc.lit, false);
    assert.equal(bc.selected, false);
    assert.equal(bc.statusLabel, tx('ui.books:hz_bc_dark') || 'Dark');
    assert.equal(bc.actionLabel, tx('ui.books:hz_bc_pick') || 'Select');
  }
  assertAllDisplayStringsSafe(freshBeacons, 'waybeaconsModel(fresh)');

  const freshNovas: DomainNovasModel = domainNovasModel({});
  assert.equal(freshNovas.elementFilter, 'all');
  assert.equal(freshNovas.all.length, 4);
  assert.equal(freshNovas.entries.length, 4);
  assert.equal(freshNovas.masteredCount, 0);
  assert.equal(freshNovas.totalCount, 4);
  assert.equal(freshNovas.tallyText, tx('ui.books:hz_nv_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshNovas.selectedNovaId, null);

  const expectedNovas: readonly [
    DomainNovaId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    string,
    number,
    string,
  ][] = [
    ['solar_corona_nova', 'solar', 1.2, '1.2s', 14, '14m'],
    ['glacial_absolute_zero', 'frost', 1.1, '1.1s', 12, '12m'],
    ['tempest_maelstrom_surge', 'storm', 1.0, '1.0s', 16, '16m'],
    ['nightlord_eclipse_domain', 'void', 1.4, '1.4s', 18, '18m'],
  ];
  for (let i = 0; i < expectedNovas.length; i++) {
    const [id, element, chargeSec, chargeText, radiusM, radiusText] = expectedNovas[i];
    const entry = freshNovas.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.chargeSec, chargeSec);
    assert.equal(entry.chargeText, chargeText);
    assert.equal(entry.radiusM, radiusM);
    assert.equal(entry.radiusText, radiusText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.selected, false);
  }
  assertAllDisplayStringsSafe(freshNovas, 'domainNovasModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const beaconAliases: readonly [string | null | undefined, WaybeaconId | null][] = [
    ['dawn_lighthouse_beacon', 'dawn_lighthouse_beacon'],
    ['dawn_lighthouse', 'dawn_lighthouse_beacon'],
    ['dawn_beacon', 'dawn_lighthouse_beacon'],
    ['lighthouse', 'dawn_lighthouse_beacon'],
    ['plains_beacon', 'dawn_lighthouse_beacon'],
    ['coast', 'dawn_lighthouse_beacon'],
    ['  DAWN-LIGHTHOUSE  ', 'dawn_lighthouse_beacon'],
    ['frost_aurora_spire', 'frost_aurora_spire'],
    ['frost_aurora', 'frost_aurora_spire'],
    ['aurora_spire', 'frost_aurora_spire'],
    ['aurora', 'frost_aurora_spire'],
    ['frostpeak', 'frost_aurora_spire'],
    ['  Frost Spire ', 'frost_aurora_spire'],
    ['sky_citadel_orrery', 'sky_citadel_orrery'],
    ['sky_citadel', 'sky_citadel_orrery'],
    ['citadel_orrery', 'sky_citadel_orrery'],
    ['orrery', 'sky_citadel_orrery'],
    ['storm', 'sky_citadel_orrery'],
    ['  SKY-ORRERY  ', 'sky_citadel_orrery'],
    ['eclipse_omen_monolith', 'eclipse_omen_monolith'],
    ['eclipse_omen', 'eclipse_omen_monolith'],
    ['omen_monolith', 'eclipse_omen_monolith'],
    ['monolith', 'eclipse_omen_monolith'],
    ['hollow_abyss', 'eclipse_omen_monolith'],
    ['  Eclipse Monolith ', 'eclipse_omen_monolith'],
    ['', null],
    ['   ', null],
    ['unknown_beacon', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of beaconAliases) {
    assert.equal(normalizeWaybeaconId(raw), expected, `normalizeWaybeaconId(${JSON.stringify(raw)})`);
  }

  const beaconFilterAliases: readonly [string | null | undefined, WaybeaconFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['lit', 'lit'],
    ['active', 'lit'],
    ['on', 'lit'],
    ['kindled', 'lit'],
    ['burning', 'lit'],
    ['  ACTIVE  ', 'lit'],
    ['unlit', 'unlit'],
    ['dark', 'unlit'],
    ['off', 'unlit'],
    ['extinguished', 'unlit'],
    ['cold', 'unlit'],
    ['  DARK  ', 'unlit'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of beaconFilterAliases) {
    assert.equal(
      normalizeWaybeaconFilter(raw),
      expected,
      `normalizeWaybeaconFilter(${JSON.stringify(raw)})`,
    );
  }

  const novaAliases: readonly [string | null | undefined, DomainNovaId | null][] = [
    ['solar_corona_nova', 'solar_corona_nova'],
    ['solar_corona', 'solar_corona_nova'],
    ['corona_nova', 'solar_corona_nova'],
    ['corona', 'solar_corona_nova'],
    ['luminarch', 'solar_corona_nova'],
    ['  SOLAR-CORONA  ', 'solar_corona_nova'],
    ['glacial_absolute_zero', 'glacial_absolute_zero'],
    ['absolute_zero', 'glacial_absolute_zero'],
    ['glacial_zero', 'glacial_absolute_zero'],
    ['frost', 'glacial_absolute_zero'],
    ['glacies', 'glacial_absolute_zero'],
    ['  Absolute Zero ', 'glacial_absolute_zero'],
    ['tempest_maelstrom_surge', 'tempest_maelstrom_surge'],
    ['tempest_maelstrom', 'tempest_maelstrom_surge'],
    ['maelstrom_surge', 'tempest_maelstrom_surge'],
    ['maelstrom', 'tempest_maelstrom_surge'],
    ['lightning', 'tempest_maelstrom_surge'],
    ['  TEMPEST-SURGE  ', 'tempest_maelstrom_surge'],
    ['nightlord_eclipse_domain', 'nightlord_eclipse_domain'],
    ['nightlord_eclipse', 'nightlord_eclipse_domain'],
    ['eclipse_domain', 'nightlord_eclipse_domain'],
    ['kalanasa', 'nightlord_eclipse_domain'],
    ['void', 'nightlord_eclipse_domain'],
    ['  Eclipse Domain ', 'nightlord_eclipse_domain'],
    ['', null],
    ['   ', null],
    ['unknown_nova', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of novaAliases) {
    assert.equal(normalizeDomainNovaId(raw), expected, `normalizeDomainNovaId(${JSON.stringify(raw)})`);
  }

  const novaFilterAliases: readonly [string | null | undefined, NovaElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['radiant', 'solar'],
    ['corona', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['  ECLIPSE  ', 'void'],
    ['', null],
    ['   ', null],
    ['fire_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of novaFilterAliases) {
    assert.equal(
      normalizeNovaElementFilter(raw),
      expected,
      `normalizeNovaElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Active/dark filtering (all, lit, unlit) + empty filter states & progression sources
  const emptyLit = waybeaconsModel({ flags: new Set(), filter: 'lit' });
  assert.equal(emptyLit.filter, 'lit');
  assert.equal(emptyLit.all.length, 4);
  assert.equal(emptyLit.entries.length, 0, 'lit filter returns 0 entries at 0/4 active');
  assert.equal(emptyLit.litCount, 0);

  const allUnlit = waybeaconsModel({ flags: new Set(), filter: 'unlit' });
  assert.equal(allUnlit.entries.length, 4, 'unlit filter returns all 4 at 0/4 active');

  // Partial 2/4 via world/boss flags
  const midLit = waybeaconsModel({
    flags: new Set(['plains_beacon', 'domain_frost_cleared']),
    filter: 'lit',
    selectedBeaconId: 'frost_aurora_spire',
  });
  assert.equal(midLit.litCount, 2);
  assert.equal(midLit.shortTally, '2/4');
  assert.deepEqual(
    midLit.entries.map((bc) => bc.id),
    ['dawn_lighthouse_beacon', 'frost_aurora_spire'],
  );
  assert.equal(midLit.entries[1].selected, true);
  assert.equal(midLit.entries[1].actionLabel, tx('ui.books:hz_bc_sel') || 'Focused');
  assert.equal(midLit.entries[1].statusLabel, tx('ui.books:hz_bc_active') || 'Active');

  const midUnlit = waybeaconsModel({
    flags: new Set(['plains_beacon', 'domain_frost_cleared']),
    filter: 'unlit',
  });
  assert.deepEqual(
    midUnlit.entries.map((bc) => bc.id),
    ['sky_citadel_orrery', 'eclipse_omen_monolith'],
  );

  // Explicit litIds alias resolution
  const aliasLit = waybeaconsModel({
    litIds: ['lighthouse', 'monolith'],
  });
  assert.equal(aliasLit.litCount, 2);
  assert.deepEqual(
    aliasLit.all.map((bc) => bc.lit),
    [true, false, false, true],
  );

  // Full 4/4 via beacon:all -> unlit filter empty
  const fullBeacons = waybeaconsModel({
    flags: new Set(['beacon:all']),
    selectedBeaconId: 'eclipse_omen_monolith',
  });
  assert.equal(fullBeacons.litCount, 4);
  assert.equal(fullBeacons.shortTally, '4/4');
  assert.equal(fullBeacons.tallyText, tx('ui.books:hz_bc_tally', { n: 4 }) || '4/4 active');
  assert.ok(fullBeacons.all.every((bc) => bc.lit));
  assert.equal(fullBeacons.all[3].selected, true);
  assertAllDisplayStringsSafe(fullBeacons, 'waybeaconsModel(full)');

  const fullUnlitEmpty = waybeaconsModel({
    flags: new Set(['beacon:all']),
    filter: 'unlit',
  });
  assert.equal(fullUnlitEmpty.entries.length, 0, 'unlit filter returns 0 entries at 4/4 active');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<NovaElementFilter, readonly DomainNovaId[]>> = {
    all: DOMAIN_NOVA_IDS,
    solar: ['solar_corona_nova'],
    frost: ['glacial_absolute_zero'],
    storm: ['tempest_maelstrom_surge'],
    void: ['nightlord_eclipse_domain'],
  };
  for (const el of NOVA_ELEMENT_FILTERS) {
    const nm = domainNovasModel({
      flags: new Set(['nova:all']),
      elementFilter: el,
    });
    assert.equal(nm.elementFilter, el);
    assert.equal(nm.all.length, 4);
    assert.equal(nm.masteredCount, 4);
    assert.deepEqual(
      nm.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching domain nova(s)`,
    );
    assertAllDisplayStringsSafe(nm, `domainNovasModel(filter:${el})`);
  }

  // Partial nova mastery via boss flags and masteredIds aliases
  const midNovas = domainNovasModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    selectedNovaId: 'glacial_absolute_zero',
  });
  assert.equal(midNovas.masteredCount, 2);
  assert.equal(midNovas.tallyText, tx('ui.books:hz_nv_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midNovas.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midNovas.all[1].selected, true);

  const aliasNovas = domainNovasModel({
    masteredIds: ['maelstrom', 'kalanasa'],
  });
  assert.equal(aliasNovas.masteredCount, 2);
  assert.deepEqual(
    aliasNovas.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const bfLog: WaybeaconFilter[] = [];
  const bcLog: WaybeaconId[] = [];
  const nfLog: NovaElementFilter[] = [];
  const nvLog: DomainNovaId[] = [];
  const revBeforeCustom = getBeaconsDomainsRev();

  const customBc = waybeaconsModel({
    filter: 'lit',
    selectedBeaconId: 'sky_citadel_orrery',
    onFilter: (f) => bfLog.push(f),
    onSelectBeacon: (id) => bcLog.push(id),
  });
  customBc.onFilter('unlit');
  customBc.onSelectBeacon('eclipse_omen_monolith');

  const customNv = domainNovasModel({
    elementFilter: 'storm',
    selectedNovaId: 'tempest_maelstrom_surge',
    onElementFilter: (el) => nfLog.push(el),
    onSelectNova: (id) => nvLog.push(id),
  });
  customNv.onElementFilter('void');
  customNv.onSelectNova('nightlord_eclipse_domain');

  assert.deepEqual(bfLog, ['unlit']);
  assert.deepEqual(bcLog, ['eclipse_omen_monolith']);
  assert.deepEqual(nfLog, ['void']);
  assert.deepEqual(nvLog, ['nightlord_eclipse_domain']);
  assert.equal(getBeaconsDomainsRev(), revBeforeCustom, 'custom callbacks do not mutate module store');

  // 1f. Store transitions: setWaybeaconFilter, selectWaybeacon toggle on/off, setNovaElementFilter,
  //     selectDomainNova toggle on/off, getBeaconsDomainsRev bumps, resetBeaconsDomainsState
  resetBeaconsDomainsState();
  let rev = getBeaconsDomainsRev();
  assert.deepEqual(getBeaconsDomainsState(), {
    beaconFilter: 'all',
    selectedBeaconId: null,
    novaFilter: 'all',
    selectedNovaId: null,
  });

  setWaybeaconFilter('all');
  assert.equal(getBeaconsDomainsRev(), rev, 'setting identical beaconFilter is a no-op');
  setWaybeaconFilter('lit');
  assert.equal(getBeaconsDomainsRev(), ++rev, 'setWaybeaconFilter bumps rev');
  assert.equal(getBeaconsDomainsState().beaconFilter, 'lit');

  selectWaybeacon('dawn_lighthouse_beacon');
  assert.equal(getBeaconsDomainsRev(), ++rev, 'selectWaybeacon selects and bumps rev');
  assert.equal(getBeaconsDomainsState().selectedBeaconId, 'dawn_lighthouse_beacon');

  // Toggle off when selecting the already-selected waybeacon
  selectWaybeacon('dawn_lighthouse_beacon');
  assert.equal(getBeaconsDomainsRev(), ++rev, 'selectWaybeacon toggles off when re-selected');
  assert.equal(getBeaconsDomainsState().selectedBeaconId, null);

  selectWaybeacon(null);
  assert.equal(getBeaconsDomainsRev(), rev, 'selectWaybeacon(null) when already null is idempotent');

  selectWaybeacon('sky_citadel_orrery');
  assert.equal(getBeaconsDomainsRev(), ++rev);
  selectWaybeacon(null);
  assert.equal(getBeaconsDomainsRev(), ++rev, 'selectWaybeacon(null) clears active selection');
  assert.equal(getBeaconsDomainsState().selectedBeaconId, null);

  setNovaElementFilter('all');
  assert.equal(getBeaconsDomainsRev(), rev, 'setting identical novaFilter is a no-op');
  setNovaElementFilter('frost');
  assert.equal(getBeaconsDomainsRev(), ++rev, 'setNovaElementFilter bumps rev');
  assert.equal(getBeaconsDomainsState().novaFilter, 'frost');

  selectDomainNova('nightlord_eclipse_domain');
  assert.equal(getBeaconsDomainsRev(), ++rev, 'selectDomainNova selects and bumps rev');
  assert.equal(getBeaconsDomainsState().selectedNovaId, 'nightlord_eclipse_domain');

  // Toggle off when selecting the already-selected domain nova
  selectDomainNova('nightlord_eclipse_domain');
  assert.equal(getBeaconsDomainsRev(), ++rev, 'selectDomainNova toggles off when re-selected');
  assert.equal(getBeaconsDomainsState().selectedNovaId, null);

  selectDomainNova(null);
  assert.equal(getBeaconsDomainsRev(), rev, 'selectDomainNova(null) when already null is idempotent');

  selectDomainNova('solar_corona_nova');
  assert.equal(getBeaconsDomainsRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeBc = waybeaconsModel();
  assert.equal(storeBc.filter, 'lit');
  storeBc.onFilter('unlit');
  assert.equal(getBeaconsDomainsRev(), ++rev);
  storeBc.onSelectBeacon('eclipse_omen_monolith');
  assert.equal(getBeaconsDomainsRev(), ++rev);
  assert.equal(getBeaconsDomainsState().selectedBeaconId, 'eclipse_omen_monolith');

  const storeNv = domainNovasModel();
  assert.equal(storeNv.elementFilter, 'frost');
  assert.equal(storeNv.selectedNovaId, 'solar_corona_nova');
  storeNv.onElementFilter('void');
  assert.equal(getBeaconsDomainsRev(), ++rev);
  storeNv.onSelectNova('tempest_maelstrom_surge');
  assert.equal(getBeaconsDomainsRev(), ++rev);
  assert.equal(getBeaconsDomainsState().selectedNovaId, 'tempest_maelstrom_surge');

  resetBeaconsDomainsState();
  assert.equal(getBeaconsDomainsRev(), ++rev, 'resetBeaconsDomainsState bumps rev when dirty');
  assert.deepEqual(getBeaconsDomainsState(), {
    beaconFilter: 'all',
    selectedBeaconId: null,
    novaFilter: 'all',
    selectedNovaId: null,
  });
  resetBeaconsDomainsState();
  assert.equal(getBeaconsDomainsRev(), rev, 'second resetBeaconsDomainsState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Horizon Interactive Harness for Tests 2 & 3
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
  expeditionsTab: tx('ui.books:ex_tab') || 'Ruins',
  vaultsTab: tx('ui.books:vt_tab') || 'Vaults',
  sanctumTab: tx('ui.books:sn_tab') || 'Hearth',
  atelierTab: tx('ui.books:at_tab') || 'WORKS',
  armoryTab: tx('ui.books:ar_tab') || 'ARMORY',
  horizonTab: tx('ui.books:hz_tab') || 'HORIZON',
  groupLabels: {
    all: tx('ui.books:atl_g.all') || 'All',
    overworld: tx('ui.books:atl_g.overworld') || 'Ground',
    dungeons: tx('ui.books:atl_g.dungeons') || 'Vaults',
    hollow: tx('ui.books:atl_g.hollow') || 'Hollow',
    islands: tx('ui.books:atl_g.islands') || 'Islands',
    domains: tx('ui.books:atl_g.domains') || 'Domains',
  },
  hereTag: tx('ui.books:atl_here') || 'HERE',
  unlockedTag: tx('ui.books:atl_unlocked') || 'Waystone Open',
  lockedTag: tx('ui.books:atl_locked') || 'Uncharted',
  linkedTag: tx('ui.books:atl_linked') || 'Linked',
  bossSlainTag: tx('ui.books:atl_boss_slain') || 'Slain',
  bossLiveTag: tx('ui.books:atl_boss_live') || 'Active',
  travelBtn: tx('ui.books:atl_travel') || 'Fast Travel',
  travelLocked: tx('ui.books:atl_travel_locked') || 'Locked',
  emptyText: tx('ui.books:atl_empty') || 'No realms found',
};

const HORIZON_WORDS: HorizonWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  atelierTab: tx('ui.books:at_tab') || 'WORKS',
  armoryTab: tx('ui.books:ar_tab') || 'ARMORY',
  horizonTab: tx('ui.books:hz_tab') || 'HORIZON',
  leftTitle: tx('ui.books:hz_left_title') || 'Waybeacons',
  rightTitle: tx('ui.books:hz_right_title') || 'Domain Novas',
  beaconFilters: {
    all: tx('ui.books:hz_bf_all') || 'ALL',
    lit: tx('ui.books:hz_bf_lit') || 'ACTIVE',
    unlit: tx('ui.books:hz_bf_unlit') || 'DARK',
  },
  novaFilters: {
    all: tx('ui.books:hz_nf_all') || 'ALL',
    solar: tx('ui.books:hz_nf_solar') || 'SOLAR',
    frost: tx('ui.books:hz_nf_frost') || 'FROST',
    storm: tx('ui.books:hz_nf_storm') || 'STORM',
    void: tx('ui.books:hz_nf_void') || 'VOID',
  },
  emptyBeacon: tx('ui.books:hz_bc_empty') || 'No beacons in this filter',
  emptyNova: tx('ui.books:hz_nv_empty') || 'No novas in this element',
};

function createInteractiveHorizonJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  litIds?: readonly string[];
  masteredIds?: readonly string[];
  beaconFilter?: WaybeaconFilterKey;
  selectedBeaconId?: WaybeaconKey | null;
  novaFilter?: NovaFilterKey;
  selectedNovaId?: DomainNovaKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    beaconFilter: (opts.beaconFilter ?? 'all') as WaybeaconFilterKey,
    selectedBeaconId:
      opts.selectedBeaconId !== undefined
        ? opts.selectedBeaconId
        : (null as WaybeaconKey | null),
    novaFilter: (opts.novaFilter ?? 'all') as NovaFilterKey,
    selectedNovaId:
      opts.selectedNovaId !== undefined
        ? opts.selectedNovaId
        : (null as DomainNovaKey | null),
  };

  const buildView = (): JournalView => {
    const wt = waystoneTravelModel({
      dim: opts.dim ?? 0,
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
      onSanctumMode: () => {
        state.standingMode = 'sanctum';
      },
      onAtelierMode: () => {
        state.standingMode = 'atelier';
      },
      onArmoryMode: () => {
        state.standingMode = 'armory';
      },
      onHorizonMode: () => {
        state.standingMode = 'horizon';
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

    const bm = waybeaconsModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      litIds: opts.litIds,
      filter: state.beaconFilter,
      selectedBeaconId: state.selectedBeaconId,
      onFilter: (f) => {
        state.beaconFilter = f;
      },
      onSelectBeacon: (id) => {
        state.selectedBeaconId =
          opts.toggleSelection && state.selectedBeaconId === id ? null : id;
      },
    });

    const nm = domainNovasModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.novaFilter,
      selectedNovaId: state.selectedNovaId,
      onElementFilter: (el) => {
        state.novaFilter = el;
      },
      onSelectNova: (id) => {
        state.selectedNovaId =
          opts.toggleSelection && state.selectedNovaId === id ? null : id;
      },
    });

    const horizon: HorizonSpreadView = {
      beaconFilter: bm.filter,
      beacons: bm.entries.map((bc) => ({
        id: bc.id,
        name: bc.name,
        zoneLabel: bc.zoneLabel,
        sightRadiusM: bc.sightRadiusM,
        radiusText: bc.radiusText,
        perkSummary: bc.perkSummary,
        lit: bc.lit,
        statusLabel: bc.statusLabel,
        selected: bc.selected,
        actionLabel: bc.actionLabel,
        accent: bc.accent,
      })),
      beaconShortTally: bm.shortTally,
      beaconTally: bm.tallyText,
      selectedBeaconId: bm.selectedBeaconId,
      novaFilter: nm.elementFilter,
      novas: nm.entries.map((nv) => ({
        id: nv.id,
        element: nv.element,
        name: nv.name,
        chargeSec: nv.chargeSec,
        chargeText: nv.chargeText,
        radiusM: nv.radiusM,
        radiusText: nv.radiusText,
        phaseSummary: nv.phaseSummary,
        counterCue: nv.counterCue,
        mastered: nv.mastered,
        selected: nv.selected,
        accent: nv.accent,
      })),
      novaTally: nm.tallyText,
      selectedNovaId: nm.selectedNovaId,
      words: HORIZON_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onAtelierMode: () => {
        state.standingMode = 'atelier';
      },
      onArmoryMode: () => {
        state.standingMode = 'armory';
      },
      onBeaconFilter: (f) => bm.onFilter(f),
      onSelectBeacon: (id) => bm.onSelectBeacon(id),
      onNovaFilter: (el) => nm.onElementFilter(el),
      onSelectNova: (id) => nm.onSelectNova(id),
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
      horizon,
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
): {
  screen: Node;
  pages: { left: Node[]; right: Node[] };
  nodes: AbsNode[];
  renderedTexts: AuditingSurfaceHandle['renderedTexts'];
} {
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
  return { screen, pages, nodes, renderedTexts: auditSurf.renderedTexts };
}

// ============================================================================
// 2. Horizon 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('horizon 2-page spread renders endgame (4/4 active, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO ellipsis, and clean right-heading vs tally gap across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof horizonPages, 'function');
  assert.equal(typeof horizonLeftPage, 'function');
  assert.equal(typeof horizonRightPage, 'function');
  assert.equal(typeof horizonFocusId, 'function');
  assert.equal(typeof horizonRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(HORIZON_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(HORIZON_WORDS.atelierTab, SMALL) <= 24, 'atelierTab (WORKS) fits 28px pill');
  assert.ok(measure(HORIZON_WORDS.armoryTab, SMALL) <= 28, 'armoryTab (ARMORY) fits 32px pill');
  assert.ok(measure(HORIZON_WORDS.horizonTab, SMALL) <= 30, 'horizonTab (HORIZON) fits 34px pill');
  assert.ok(measure(HORIZON_WORDS.beaconFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(HORIZON_WORDS.beaconFilters.lit, SMALL) <= 28, 'ACTIVE fits 32px chip');
  assert.ok(measure(HORIZON_WORDS.beaconFilters.unlit, SMALL) <= 22, 'DARK fits 26px chip');
  assert.ok(measure(HORIZON_WORDS.novaFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(HORIZON_WORDS.novaFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(HORIZON_WORDS.novaFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(HORIZON_WORDS.novaFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(HORIZON_WORDS.novaFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 active + 4/4 mastered + focused beacon & focused nova
    const endgameHarness = createInteractiveHorizonJournal({
      standingMode: 'horizon',
      flags: new Set([
        'beacon:all',
        'nova:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      beaconFilter: 'all',
      selectedBeaconId: 'eclipse_omen_monolith',
      novaFilter: 'all',
      selectedNovaId: 'nightlord_eclipse_domain',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.horizon!.beaconShortTally, '4/4');
    assert.equal(endgameView.horizon!.beaconTally, tx('ui.books:hz_bc_tally', { n: 4 }) || '4/4 active');
    assert.equal(endgameView.horizon!.novaTally, tx('ui.books:hz_nv_tally', { n: 4 }) || '4/4 mastered');
    assert.equal(endgameView.horizon!.beacons.filter((bc) => bc.lit).length, 4);
    assert.equal(endgameView.horizon!.novas.filter((nv) => nv.mastered).length, 4);
    assert.equal(horizonFocusId(endgameView.horizon!), 'hz.bc.eclipse_omen_monolith');
    assert.equal(horizonRightFocusId(endgameView.horizon!), 'hz.nv.nightlord_eclipse_domain');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `horizon-endgame/${w}x${h}`,
      violations,
    );

    // Verify horizontal gap between hz right heading and hz.right.tally (node boxes AND painted ink)
    const rightHeadingNode = endgameAudit.pages.right.find((n) => n.x === 0 && n.y === 0);
    const rightTallyNode = endgameAudit.pages.right.find((n) => n.id === 'hz.right.tally');
    assert.ok(rightHeadingNode, `${w}x${h}: right page mounts pageHeading at (0,0)`);
    assert.ok(rightTallyNode, `${w}x${h}: right page mounts hz.right.tally`);
    assert.ok(
      rightHeadingNode.x + rightHeadingNode.w < rightTallyNode.x,
      `${w}x${h}: right heading box (${rightHeadingNode.x + rightHeadingNode.w}) leaves horizontal gap before hz.right.tally (${rightTallyNode.x})`,
    );
    assert.equal(
      cut(HORIZON_WORDS.rightTitle, rightHeadingNode.w),
      HORIZON_WORDS.rightTitle,
      `${w}x${h}: right heading "${HORIZON_WORDS.rightTitle}" fits without truncation inside w=${rightHeadingNode.w}`,
    );
    const headingTextRightEdge = rightHeadingNode.x + measure(HORIZON_WORDS.rightTitle, TEXT);
    const tallyDraw = endgameAudit.renderedTexts.find((t) => t.nodeId === 'hz.right.tally');
    assert.ok(tallyDraw, `${w}x${h}: hz.right.tally draws tally text`);
    const tallyTextLeftEdge = rightTallyNode.x + tallyDraw.x;
    assert.ok(
      tallyTextLeftEdge - headingTextRightEdge >= 2,
      `${w}x${h}: painted gap between right heading (${headingTextRightEdge}) and hz.right.tally (${tallyTextLeftEdge}) must be >= 2px`,
    );

    const expectedEndgameIds = [
      'hz.tab.atlas',
      'hz.tab.atelier',
      'hz.tab.armory',
      'hz.tab.horizon',
      'hz.bf.all',
      'hz.bf.lit',
      'hz.bf.unlit',
      'hz.left.tally',
      'hz.right.tally',
      'hz.nf.all',
      'hz.nf.solar',
      'hz.nf.frost',
      'hz.nf.storm',
      'hz.nf.void',
      'hz.bc.dawn_lighthouse_beacon',
      'hz.bc.frost_aurora_spire',
      'hz.bc.sky_citadel_orrery',
      'hz.bc.eclipse_omen_monolith',
      'hz.nv.solar_corona_nova',
      'hz.nv.glacial_absolute_zero',
      'hz.nv.tempest_maelstrom_surge',
      'hz.nv.nightlord_eclipse_domain',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Horizon mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'hz.tab.horizon' && t.text === 'HORIZON'),
      `${w}x${h}: hz.tab.horizon renders "HORIZON" without truncation`,
    );

    // 2b. Starter Empty Filter: lit when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveHorizonJournal({
      standingMode: 'horizon',
      flags: new Set(),
      dim: 0,
      beaconFilter: 'lit',
      selectedBeaconId: null,
      novaFilter: 'solar',
      selectedNovaId: 'solar_corona_nova',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.horizon!.beaconShortTally, '0/4');
    assert.equal(starterEmptyView.horizon!.beacons.length, 0);
    assert.deepEqual(
      starterEmptyView.horizon!.novas.map((nv) => nv.id),
      ['solar_corona_nova'],
    );
    assert.equal(horizonFocusId(starterEmptyView.horizon!), 'hz.bf.lit');
    assert.equal(horizonRightFocusId(starterEmptyView.horizon!), 'hz.nv.solar_corona_nova');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `horizon-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'hz.bc.empty'),
      `${w}x${h}: lit filter at 0/4 mounts hz.bc.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'hz.nv.solar_corona_nova'),
      `${w}x${h}: solar filter mounts hz.nv.solar_corona_nova`,
    );

    // 2c. Endgame Empty Filter: unlit when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveHorizonJournal({
      standingMode: 'horizon',
      flags: new Set(['beacon:all', 'nova:all']),
      dim: 3,
      beaconFilter: 'unlit',
      selectedBeaconId: null,
      novaFilter: 'void',
      selectedNovaId: 'nightlord_eclipse_domain',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.horizon!.beacons.length, 0);
    assert.deepEqual(
      endgameEmptyView.horizon!.novas.map((nv) => nv.id),
      ['nightlord_eclipse_domain'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `horizon-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'hz.bc.empty'),
      `${w}x${h}: unlit filter at 4/4 mounts hz.bc.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'hz.nv.nightlord_eclipse_domain'),
      `${w}x${h}: void filter mounts hz.nv.nightlord_eclipse_domain`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Horizon 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Horizon (HORIZON) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveHorizonJournal({
      standingMode: 'atlas',
      flags: new Set(['plains_beacon', 'domain_frost_cleared']),
      dim: 1,
      beaconFilter: 'all',
      selectedBeaconId: null,
      novaFilter: 'all',
      selectedNovaId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.horizon (HORIZON) cleanly
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-horizon/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.horizon',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.horizon' && t.text === 'HORIZON'),
      `${w}x${h}: jr.atlas.horizon renders "HORIZON" with zero truncation`,
    );

    // Activate jr.atlas.horizon -> switches to standingMode: 'horizon'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.horizon')!.node);
    assert.equal(
      harness.state.standingMode,
      'horizon',
      `${w}x${h}: activating jr.atlas.horizon enters horizon mode`,
    );

    // 3b. Click every waybeacon filter chip (hz.bf.lit / unlit / all)
    for (const bf of ['lit', 'unlit', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `hz-pre-bf-${bf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `hz.bf.${bf}`);
      assert.ok(chip, `${w}x${h}: beacon filter chip hz.bf.${bf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.beaconFilter, bf);
      const nextView = harness.buildView();
      assert.equal(nextView.horizon!.beaconFilter, bf);
      if (bf === 'lit') assert.equal(nextView.horizon!.beacons.length, 2);
      if (bf === 'unlit') assert.equal(nextView.horizon!.beacons.length, 2);
      if (bf === 'all') assert.equal(nextView.horizon!.beacons.length, 4);
      auditBookSpread(nextView, ui, w, h, `hz-bf-${bf}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental nova filter chip (hz.nf.solar / frost / storm / void / all)
    for (const nf of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `hz-pre-nf-${nf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `hz.nf.${nf}`);
      assert.ok(chip, `${w}x${h}: nova filter chip hz.nf.${nf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.novaFilter, nf);
      const nextView = harness.buildView();
      assert.equal(nextView.horizon!.novaFilter, nf);
      assert.equal(nextView.horizon!.novas.length, nf === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `hz-nf-${nf}/${w}x${h}`, violations);
    }

    // 3d. Click every waybeacon card (select & toggle off)
    for (const bcId of WAYBEACON_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `hz-pre-bc-${bcId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `hz.bc.${bcId}`);
      assert.ok(card, `${w}x${h}: beacon card hz.bc.${bcId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedBeaconId, bcId);
      auditBookSpread(harness.buildView(), ui, w, h, `hz-bc-${bcId}/${w}x${h}`, violations);
    }
    // Re-click currently focused beacon to verify toggle-off
    const curBcCard = auditBookSpread(harness.buildView(), ui, w, h, `hz-bc-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `hz.bc.${harness.state.selectedBeaconId}`)!;
    activateNode(curBcCard.node);
    assert.equal(harness.state.selectedBeaconId, null, `${w}x${h}: re-clicking beacon toggles focus off`);

    // 3e. Click every domain nova card (select & toggle off)
    for (const nvId of DOMAIN_NOVA_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `hz-pre-nv-${nvId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `hz.nv.${nvId}`);
      assert.ok(card, `${w}x${h}: nova card hz.nv.${nvId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedNovaId, nvId);
      auditBookSpread(harness.buildView(), ui, w, h, `hz-nv-${nvId}/${w}x${h}`, violations);
    }
    const curNvCard = auditBookSpread(harness.buildView(), ui, w, h, `hz-nv-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `hz.nv.${harness.state.selectedNovaId}`)!;
    activateNode(curNvCard.node);
    assert.equal(harness.state.selectedNovaId, null, `${w}x${h}: re-clicking nova toggles selection off`);

    // 3f. Keyboard navigation: '1'..'4' select beacons 0..3 and focus hz.bc.*
    harness.state.selectedBeaconId = null;
    for (let i = 0; i < WAYBEACON_KEYS.length; i++) {
      const expectedBc = WAYBEACON_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedBeaconId, expectedBc);
      assert.equal(ui.focused(), `hz.bc.${expectedBc}`);
    }

    // Left-page focus (hz.bc.* / hz.bf.*): ArrowRight / ArrowLeft cycle beacon filter chips
    ui.focusOn('hz.bf.all');
    harness.state.beaconFilter = 'all';
    const kBfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-bfr1/${w}x${h}`, violations);
    kBfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.beaconFilter, 'lit');
    assert.equal(ui.focused(), 'hz.bf.lit');

    const kBfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-bfr2/${w}x${h}`, violations);
    kBfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.beaconFilter, 'unlit');
    assert.equal(ui.focused(), 'hz.bf.unlit');

    const kBfLeft = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-bfl1/${w}x${h}`, violations);
    kBfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.beaconFilter, 'lit');
    assert.equal(ui.focused(), 'hz.bf.lit');

    // Enter on focused hz.bf.all restores 'all'
    ui.focusOn('hz.bf.all');
    const kEnterBf = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-enter-bf/${w}x${h}`, violations);
    kEnterBf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.beaconFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through beacons & Enter toggles selection
    harness.state.selectedBeaconId = 'dawn_lighthouse_beacon';
    ui.focusOn('hz.bc.dawn_lighthouse_beacon');
    const kBcDn = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-bcdn/${w}x${h}`, violations);
    kBcDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedBeaconId, 'frost_aurora_spire');
    assert.equal(ui.focused(), 'hz.bc.frost_aurora_spire');

    const kBcUp = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-bcup/${w}x${h}`, violations);
    kBcUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedBeaconId, 'dawn_lighthouse_beacon');
    assert.equal(ui.focused(), 'hz.bc.dawn_lighthouse_beacon');

    // Enter on focused hz.bc.sky_citadel_orrery selects it
    ui.focusOn('hz.bc.sky_citadel_orrery');
    const kEnterBc = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-enter-bc/${w}x${h}`, violations);
    kEnterBc.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedBeaconId, 'sky_citadel_orrery');

    // Right-page focus (hz.nf.* / hz.nv.*): ArrowRight / ArrowLeft cycle elemental nova filters
    ui.focusOn('hz.nf.all');
    harness.state.novaFilter = 'all';
    const kNfR1 = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-nfr1/${w}x${h}`, violations);
    kNfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.novaFilter, 'solar');
    assert.equal(ui.focused(), 'hz.nf.solar');

    const kNfR2 = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-nfr2/${w}x${h}`, violations);
    kNfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.novaFilter, 'frost');
    assert.equal(ui.focused(), 'hz.nf.frost');

    const kNfL1 = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-nfl1/${w}x${h}`, violations);
    kNfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.novaFilter, 'solar');

    // Enter on focused hz.nf.all restores 'all'
    ui.focusOn('hz.nf.all');
    const kEnterNf = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-enter-nf/${w}x${h}`, violations);
    kEnterNf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.novaFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through novas & Enter selects/toggles focused nova
    harness.state.selectedNovaId = 'solar_corona_nova';
    ui.focusOn('hz.nv.solar_corona_nova');
    const kNvDn = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-nvdn/${w}x${h}`, violations);
    kNvDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedNovaId, 'glacial_absolute_zero');
    assert.equal(ui.focused(), 'hz.nv.glacial_absolute_zero');

    const kNvUp = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-nvup/${w}x${h}`, violations);
    kNvUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedNovaId, 'solar_corona_nova');

    ui.focusOn('hz.nv.nightlord_eclipse_domain');
    const kEnterNv = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-enter-nv/${w}x${h}`, violations);
    kEnterNv.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedNovaId, 'nightlord_eclipse_domain');

    // Enter again on already-selected nova toggles selection off
    const kEnterNvOff = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-enter-nv-off/${w}x${h}`, violations);
    kEnterNvOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedNovaId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: atelier, armory, atlas -> round-trip to horizon
    ui.focusOn('hz.tab.atelier');
    const kTabAtelier = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-tab-at/${w}x${h}`, violations);
    kTabAtelier.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atelier');

    harness.state.standingMode = 'horizon';
    ui.focusOn('hz.tab.armory');
    const kTabArmory = auditBookSpread(harness.buildView(), ui, w, h, `hz-k-tab-ar/${w}x${h}`, violations);
    kTabArmory.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'armory');

    harness.state.standingMode = 'horizon';
    const hzRound = auditBookSpread(harness.buildView(), ui, w, h, `hz-round/${w}x${h}`, violations);
    activateNode(hzRound.nodes.find((n) => n.id === 'hz.tab.atelier')!.node);
    assert.equal(harness.state.standingMode, 'atelier');
    activateNode(hzRound.nodes.find((n) => n.id === 'hz.tab.armory')!.node);
    assert.equal(harness.state.standingMode, 'armory');
    activateNode(hzRound.nodes.find((n) => n.id === 'hz.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.horizon')!.node);
    assert.equal(harness.state.standingMode, 'horizon', `${w}x${h}: jr.atlas.horizon round-trips back to horizon`);
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Horizon navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:hz_* Catalog Coverage
// ============================================================================

test('all ui.books:hz_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedHzKeys = [
    'ui.books:hz_tab',
    'ui.books:hz_left_title',
    'ui.books:hz_right_title',
    'ui.books:hz_bf_all',
    'ui.books:hz_bf_lit',
    'ui.books:hz_bf_unlit',
    'ui.books:hz_bc_short',
    'ui.books:hz_bc_tally',
    'ui.books:hz_bc_active',
    'ui.books:hz_bc_dark',
    'ui.books:hz_bc_sel',
    'ui.books:hz_bc_pick',
    'ui.books:hz_bc_rad',
    'ui.books:hz_bc_empty',
    'ui.books:hz_bc_n.dawn_lighthouse_beacon',
    'ui.books:hz_bc_n.frost_aurora_spire',
    'ui.books:hz_bc_n.sky_citadel_orrery',
    'ui.books:hz_bc_n.eclipse_omen_monolith',
    'ui.books:hz_bc_z.dawn_lighthouse_beacon',
    'ui.books:hz_bc_z.frost_aurora_spire',
    'ui.books:hz_bc_z.sky_citadel_orrery',
    'ui.books:hz_bc_z.eclipse_omen_monolith',
    'ui.books:hz_bc_p.dawn_lighthouse_beacon',
    'ui.books:hz_bc_p.frost_aurora_spire',
    'ui.books:hz_bc_p.sky_citadel_orrery',
    'ui.books:hz_bc_p.eclipse_omen_monolith',
    'ui.books:hz_nf_all',
    'ui.books:hz_nf_solar',
    'ui.books:hz_nf_frost',
    'ui.books:hz_nf_storm',
    'ui.books:hz_nf_void',
    'ui.books:hz_nv_tally',
    'ui.books:hz_nv_chg',
    'ui.books:hz_nv_rad',
    'ui.books:hz_nv_empty',
    'ui.books:hz_nv_n.solar_corona_nova',
    'ui.books:hz_nv_n.glacial_absolute_zero',
    'ui.books:hz_nv_n.tempest_maelstrom_surge',
    'ui.books:hz_nv_n.nightlord_eclipse_domain',
    'ui.books:hz_nv_p.solar_corona_nova',
    'ui.books:hz_nv_p.glacial_absolute_zero',
    'ui.books:hz_nv_p.tempest_maelstrom_surge',
    'ui.books:hz_nv_p.nightlord_eclipse_domain',
    'ui.books:hz_nv_c.solar_corona_nova',
    'ui.books:hz_nv_c.glacial_absolute_zero',
    'ui.books:hz_nv_c.tempest_maelstrom_surge',
    'ui.books:hz_nv_c.nightlord_eclipse_domain',
  ] as const;

  // Verify every ui.books:hz_* key present in the catalog is covered and audited
  const catalogHzKeys = textIds().filter((id) => id.startsWith('ui.books:hz_'));
  assert.ok(catalogHzKeys.length >= expectedHzKeys.length, 'catalog includes all ui.books:hz_* keys');

  const allAuditKeys = Array.from(new Set([...expectedHzKeys, ...catalogHzKeys]));
  const sampleSlots = { n: 4, m: 260, s: '1.4' };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertHorizonPixelFontSafe(resolved, key, TEXT);
    assertHorizonPixelFontSafe(resolved, key, SMALL);
  }
});
