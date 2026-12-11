// Milestone C8 QA Tests:
// 1. Controls Sheet View-Model & Categories (movement, combat, world; >= 25 bindings; exact core &
//    endgame entries; clean left/right column split; strict pixel-font glyph compliance)
// 2. Audio & Graphics Mixer Summary Model (default, muted, custom preset, legacy missing-master;
//    Master/OST/SFX bars & graphics preset/renderDist/fov/resolutionPct/activeEffects summary)
// 3. Town Bounty Board Quick-Tracker Model (null/empty guards, ready-first prioritization, 2-row cap,
//    accurate active/ready counts, headline & progressLabel formatting)
// 4. Headless Zero-Overlap Layout & Tofu-Glyph Audits across ALL 4 viewports (320x240, 400x240,
//    427x240, 480x270) for controlsScreen (all 3 categories + tab switching), settingsScreen
//    (picture graphics summary + sound Master/OST/SFX mixer bars + tab switching), and pauseScreen
//    (Audio/Gfx status inset + Town Bounty Quick-Tracker with 2 bounties + 4 doors)
import assert from 'node:assert/strict';
import test from 'node:test';
import type { RpgMirror } from '../../src/client/rpg';
import type { BountyWire, TownWire } from '../../src/net/protocol';
import { PRESETS } from '../../src/render/gfx';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { layout } from '../../src/ui/kit/scale';
import {
  type Binding,
  type Cap,
  type ControlsView,
  type ControlsWords,
  controlsScreen,
} from '../../src/ui/kit/screens/menus/controls';
import {
  type PauseView,
  type PauseWords,
  pauseScreen,
} from '../../src/ui/kit/screens/menus/pause';
import {
  type Setting,
  type SettingsTab,
  type SettingsView,
  settingsScreen,
} from '../../src/ui/kit/screens/menus/settings';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  type AudioGraphicsSummaryModel,
  type BountyQuickTrackerModel,
  CONTROL_CATEGORIES,
  type ControlCategoryId,
  type ControlEntry,
  type ControlsSheetModel,
  type MixerSettingsInput,
  allControlEntries,
  audioGraphicsSummaryModel,
  bountyQuickTrackerModel,
  controlsSheetModel,
  entriesForCategory,
} from '../../src/ui/models/controlsSheet';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };

const VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [400, 240],
  [427, 240],
  [480, 270],
];

const CONTROLS_WORDS: ControlsWords = {
  title: 'Controls',
  done: 'Done',
  mouse: { left: 'Left', right: 'Right', middle: 'Middle' },
};

const PAUSE_WORDS: PauseWords = {
  title: 'Paused',
  back: 'Back to the game',
  settings: 'Settings',
  controls: 'Controls',
  crew: 'Crew',
  leave: 'Save and leave',
  leaveServer: 'Leave',
  retry: 'Save again',
  leaveUnsaved: 'Leave without saving',
};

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

function overlapArea(a: Rect, b: Rect): { w: number; h: number } | null {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  if (x1 > x0 && y1 > y0) return { w: x1 - x0, h: y1 - y0 };
  return null;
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

/** Strict pixel-font safety check for model strings (ASCII + Ā ā ī ū, no ś / … / ·, zero tofu). */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in "${text}"`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in "${text}"`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in "${text}"`);
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

const MACHINE_FIELDS = new Set(['id', 'key', 'category', 'presetKey', 'accent', 'color', 'colour', 'mouse']);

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
 * Creates a strict GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph rendered at paint time fails the audit immediately.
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

/**
 * Checks whether a 1px horizontal overlap between two siblings is an intentional shared-outline
 * kit primitive:
 *  - `tabbedSlab` adjacent top tabs (`id.startsWith('tab:')`, TAB_PITCH=23, TAB_SIZE=24)
 *  - Multi-keycap run inside a single binding row (`parentId.startsWith('ctl.')`, keycap h=14)
 */
function isSharedOutlinePrimitive(
  parentId: string,
  a: Node,
  b: Node,
  ov: { w: number; h: number },
): boolean {
  if (ov.w !== 1) return false;
  if ((a.id ?? '').startsWith('tab:') && (b.id ?? '').startsWith('tab:')) return true;
  if (parentId.startsWith('ctl.') && a.h === 14 && b.h === 14 && !a.id && !b.id) return true;
  return false;
}

/**
 * Full-screen layout & overlap auditor for menu screens (`controls`, `settings`, `pause`):
 *  - Every non-clipped node has integer bounds and stays strictly within `[0..w] x [0..h]`
 *  - Every child inside a slab stays within the slab's bounds (respecting top tabs on `set.slab`
 *    and clipped scroll children inside `clip: true` viewports)
 *  - Zero sibling overlaps anywhere in the tree (except documented 1px shared-outline primitives)
 *  - Paints onto an auditing GridSurface to guarantee non-empty rendering & zero TEXT/SMALL tofu
 *  - Checks every hover tooltip in the tree for zero tofu glyphs
 */
function auditMenuScreen(
  screen: Node,
  w: number,
  h: number,
  tag: string,
  violations: string[],
): AbsNode[] {
  assert.equal(screen.w, w, `${tag}: root width matches viewport ${w}`);
  assert.equal(screen.h, h, `${tag}: root height matches viewport ${h}`);

  const walk = (
    parent: Node,
    parentScope: string,
    ox: number,
    oy: number,
    clipRect: Rect | null,
    insideSlabBody: Rect | null,
  ): void => {
    const kids = parent.kids ?? [];
    const nextClip: Rect | null = parent.clip
      ? { x: ox, y: oy, w: parent.w, h: parent.h }
      : clipRect;

    for (let i = 0; i < kids.length; i++) {
      const a = kids[i];
      const ax = ox + a.x;
      const ay = oy + a.y;
      const aLabel = a.id || `${parentScope}[${i}]`;
      const aRect: Rect = { x: ax, y: ay, w: a.w, h: a.h };

      if (
        !Number.isInteger(a.x) ||
        !Number.isInteger(a.y) ||
        !Number.isInteger(a.w) ||
        !Number.isInteger(a.h)
      ) {
        violations.push(`${tag}/${aLabel}: non-integer geometry (${a.x},${a.y},${a.w}x${a.h})`);
      }

      if (nextClip) {
        // Inside a clipped scroll viewport (e.g. settings rows area): visible rows must stay
        // strictly inside the viewport & slab bounds and within the horizontal clip (allowing the
        // pre-existing 1px right-edge bevel clip on settings checkboxes at x=213, w=12 inside w=224).
        const verticallyVisible = ay + a.h > nextClip.y && ay < nextClip.y + nextClip.h;
        if (verticallyVisible) {
          if (ax < nextClip.x || ax + a.w > nextClip.x + nextClip.w + 1) {
            violations.push(
              `${tag}/${aLabel}: visible clipped child out of horizontal clip [${nextClip.x}..${nextClip.x + nextClip.w}] -> (${ax},${ay},${a.w}x${a.h})`,
            );
          }
          if (
            insideSlabBody &&
            (ax < insideSlabBody.x || ax + a.w > insideSlabBody.x + insideSlabBody.w)
          ) {
            violations.push(
              `${tag}/${aLabel}: visible clipped child overflows slab [${insideSlabBody.x}..${insideSlabBody.x + insideSlabBody.w}] -> (${ax},${ay},${a.w}x${a.h})`,
            );
          }
        }
      } else {
        if (ax < 0 || ay < 0 || ax + a.w > w || ay + a.h > h) {
          violations.push(
            `${tag}/${aLabel}: out of viewport [0..${w}]x[0..${h}] -> (${ax},${ay},${a.w}x${a.h})`,
          );
        }
        const isTopTab = (a.id ?? '').startsWith('tab:');
        if (insideSlabBody && !isTopTab) {
          if (
            ax < insideSlabBody.x ||
            ay < insideSlabBody.y ||
            ax + a.w > insideSlabBody.x + insideSlabBody.w ||
            ay + a.h > insideSlabBody.y + insideSlabBody.h
          ) {
            violations.push(
              `${tag}/${aLabel}: overflows slab [${insideSlabBody.x},${insideSlabBody.y},${insideSlabBody.w}x${insideSlabBody.h}] -> (${ax},${ay},${a.w}x${a.h})`,
            );
          }
        }
      }

      if (a.w > 0 && a.h > 0) {
        for (let j = i + 1; j < kids.length; j++) {
          const b = kids[j];
          if (b.w <= 0 || b.h <= 0) continue;
          const bRect: Rect = { x: ox + b.x, y: oy + b.y, w: b.w, h: b.h };
          const ov = overlapArea(aRect, bRect);
          if (ov && !isSharedOutlinePrimitive(parent.id ?? '', a, b, ov)) {
            const bLabel = b.id || `${parentScope}[${j}]`;
            violations.push(
              `${tag}: sibling overlap ${aLabel} (${aRect.x},${aRect.y},${aRect.w}x${aRect.h}) vs ${bLabel} (${bRect.x},${bRect.y},${bRect.w}x${bRect.h}) [${ov.w}x${ov.h}]`,
            );
          }
        }
      }

      if (a.kids?.length) {
        const isSlabNode =
          a.id === 'ctl.slab' || a.id === 'set.slab' || a.id === 'pause.slab';
        const childSlabBounds = isSlabNode ? aRect : insideSlabBody;
        walk(a, aLabel, ax, ay, nextClip, childSlabBounds);
      }
    }
  };

  walk(screen, screen.id || 'root', screen.x, screen.y, null, null);

  // Render onto strict auditing GridSurface (catches any TEXT or SMALL tofu at paint time)
  const surf = makeAuditingSurface(w, h, tag, violations);
  paintTree(screen, surf);
  assert.ok(countPaintedPixels(surf) > 0, `${tag}: screen paints non-zero pixels`);

  const allNodes = collectAbsNodes(screen);
  for (const an of allNodes) {
    if (an.node.tip) {
      const tip = an.node.tip(LIVE_HOVER);
      if (tip) {
        for (const line of tip.lines) {
          if (line.text) {
            const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
            if (bad.length > 0) {
              violations.push(
                `${tag}/${an.id || 'tip'}: tooltip tofu [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(line.text)}`,
              );
            }
            if (line.text.includes('ś')) {
              violations.push(`${tag}/${an.id || 'tip'}: forbidden "ś" in tooltip ${JSON.stringify(line.text)}`);
            }
          }
        }
      }
    }
  }

  return allNodes;
}

function entryId(e: ControlEntry): string {
  const rec = e as unknown as Record<string, unknown>;
  return String(rec.id ?? rec.key ?? '');
}

function entryCapsCompact(e: ControlEntry): string {
  return (e.caps as readonly Cap[])
    .map((c) => (typeof c === 'string' ? c : c.mouse))
    .join(' ');
}

function entryToBinding(e: ControlEntry): Binding {
  const rec = e as unknown as Record<string, unknown>;
  const does = typeof rec.label === 'string' ? rec.label : String(rec.does ?? '');
  const tip =
    typeof rec.detail === 'string'
      ? rec.detail
      : typeof rec.tip === 'string'
        ? rec.tip
        : undefined;
  return {
    caps: [...e.caps],
    does,
    fixed: Boolean(rec.fixed),
    tip,
  };
}

function buildSettingsTabs(s: MixerSettingsInput): SettingsTab[] {
  const master = s.master ?? 1;
  return [
    {
      key: 'picture',
      name: 'Picture',
      icon: 'mark:picture',
      rows: [
        { kind: 'choice', key: 'preset', label: 'Preset', values: ['Low', 'Medium', 'High'], at: s.preset === 'low' ? 0 : s.preset === 'high' ? 2 : 1 },
        { kind: 'measure', key: 'distance', label: 'View distance', min: 4, max: 16, step: 1, value: s.gfx.renderDist, said: `${s.gfx.renderDist} chunks` },
        { kind: 'measure', key: 'fov', label: 'Field of view', min: 60, max: 100, step: 1, value: s.gfx.fov },
        { kind: 'measure', key: 'resolution', label: 'Resolution', min: 10, max: 20, step: 1, value: Math.round(s.gfx.scale * 20), outOf: true },
        { kind: 'switch', key: 'autoScale', label: 'Adaptive scale', on: !!s.gfx.autoScale },
        { kind: 'choice', key: 'filtering', label: 'Filtering', values: ['Off', '2x', '4x', '8x', '16x'], at: 2 },
        { kind: 'switch', key: 'msaa', label: 'MSAA', on: !!s.gfx.msaa },
        { kind: 'switch', key: 'fxaa', label: 'FXAA', on: !!s.gfx.fxaa },
        { kind: 'switch', key: 'shadows', label: 'Shadows', on: !!s.gfx.shadows },
        { kind: 'switch', key: 'bloom', label: 'Bloom', on: !!s.gfx.bloom },
        { kind: 'switch', key: 'tonemap', label: 'Tonemap', on: !!s.gfx.tonemap },
        { kind: 'switch', key: 'adapt', label: 'Eye adapt', on: !!s.gfx.adapt },
        { kind: 'switch', key: 'vignette', label: 'Vignette', on: !!s.gfx.vignette },
        { kind: 'switch', key: 'clouds', label: 'Clouds', on: !!s.gfx.clouds },
        { kind: 'switch', key: 'sway', label: 'Foliage sway', on: !!s.gfx.sway },
      ],
    },
    {
      key: 'play',
      name: 'Play',
      icon: 'mark:play',
      rows: [
        { kind: 'measure', key: 'sensitivity', label: 'Sensitivity', min: 30, max: 250, step: 5, value: 100 },
        { kind: 'switch', key: 'raw', label: 'Raw mouse', on: false },
        { kind: 'switch', key: 'bob', label: 'View bob', on: true },
        { kind: 'measure', key: 'shake', label: 'Screen shake', min: 0, max: 10, step: 1, value: 10, outOf: true, zero: 'Off' },
        { kind: 'switch', key: 'autojump', label: 'Auto jump', on: false },
        { kind: 'switch', key: 'autotool', label: 'Auto tool', on: true },
        { kind: 'switch', key: 'fly', label: 'Double-jump fly', on: true },
      ],
    },
    {
      key: 'sound',
      name: 'Sound',
      icon: 'mark:sound',
      rows: [
        { kind: 'measure', key: 'master', label: 'Master', min: 0, max: 10, step: 1, value: Math.round(master * 10), outOf: true, zero: 'Off' },
        { kind: 'measure', key: 'music', label: 'Music', min: 0, max: 10, step: 1, value: Math.round(s.music * 10), outOf: true, zero: 'Off' },
        { kind: 'measure', key: 'effects', label: 'Effects', min: 0, max: 10, step: 1, value: Math.round(s.sfx * 10), outOf: true, zero: 'Off' },
      ],
    },
    {
      key: 'interface',
      name: 'Interface',
      icon: 'mark:interface',
      rows: [
        { kind: 'choice', key: 'scale', label: 'UI scale', values: ['Auto', '2', '1'], at: 0 },
        { kind: 'switch', key: 'coords', label: 'Coordinates', on: false },
      ],
    },
  ];
}

function makeTownWithBounties(bounties: BountyWire[], rank = 4, housed = 6): TownWire {
  return {
    rank,
    score: rank * 250,
    housed,
    bosses: 5,
    acts: 2,
    aura: 3,
    freeCharges: 2,
    hub: [12, 64, -8],
    bounties,
  };
}

// ============================================================================
// 1. Controls Sheet Model & Categories
// ============================================================================

test('controlsSheetModel exposes all 3 categories, >=25 core+endgame controls, clean splits & pixel-font compliance', () => {
  assert.deepEqual([...CONTROL_CATEGORIES], ['movement', 'combat', 'world']);

  const all = allControlEntries();
  assert.ok(all.length >= 25, `expected >= 25 total control entries, got ${all.length}`);

  // No duplicate entry IDs across the whole sheet
  const allIds = all.map(entryId);
  assert.equal(new Set(allIds).size, allIds.length, 'all control entry IDs are unique');

  const expectedByCategory: Record<ControlCategoryId, readonly (readonly [string, string | null])[]> = {
    movement: [
      ['move', 'WASD'],
      ['jump_glide', 'SPACE'],
      ['sprint', null],
      ['sneak_slide', 'SHIFT'],
      ['dash', null],
      ['grapple', 'F'],
      ['dive_slam', 'X'],
      ['updraft', null],
      ['mount', 'Z'],
      ['zipline', null],
    ],
    combat: [
      ['light_combo', null],
      ['heavy_art', null],
      ['parry', null],
      ['skill_cast', 'B'],
      ['skill_cycle', 'N'],
      ['resonance_ult', 'R'],
      ['flask_salve', 'H'],
      ['hotbar', '1-9'],
      ['drop', 'Q'],
    ],
    world: [
      ['interact', null],
      ['pack_craft', 'E'],
      ['journal', 'G'],
      ['world_map', 'M'],
      ['codex', 'K'],
      ['skills_tree', 'J'],
      ['pause_hud', 'ESC'],
    ],
  };

  let categorySum = 0;

  for (const cat of CONTROL_CATEGORIES) {
    const catEntries = entriesForCategory(cat);
    assert.ok(catEntries.length > 0, `category "${cat}" is non-empty`);
    categorySum += catEntries.length;

    const model: ControlsSheetModel = controlsSheetModel(cat);
    assert.equal(model.activeCategory, cat, `activeCategory matches "${cat}"`);
    assert.equal(model.categories.length, 3, 'controlsSheetModel exposes all 3 category tabs');
    assert.equal(model.totalCount, all.length, 'totalCount matches allControlEntries().length');
    assert.equal(model.entries.length, catEntries.length, `${cat}: model.entries matches entriesForCategory`);

    // Left + right split covers every entry in the active category with zero duplicates or omissions
    const combined = [...model.left, ...model.right];
    assert.equal(
      combined.length,
      model.entries.length,
      `${cat}: left (${model.left.length}) + right (${model.right.length}) equals entries (${model.entries.length})`,
    );
    const combinedIds = combined.map(entryId);
    const entryIds = model.entries.map(entryId);
    assert.equal(new Set(combinedIds).size, combinedIds.length, `${cat}: no duplicate rows across left/right`);
    assert.deepEqual(
      [...combinedIds].sort(),
      [...entryIds].sort(),
      `${cat}: left/right split contains exact same entries as model.entries`,
    );

    // Verify required core & endgame bindings + keycaps exist in this category
    const byId = new Map(catEntries.map((e) => [entryId(e), e]));
    for (const [reqId, expectedCap] of expectedByCategory[cat]) {
      const entry = byId.get(reqId);
      assert.ok(entry, `${cat}: missing required control entry "${reqId}"`);
      assert.ok(entry.caps.length > 0, `${cat}/${reqId}: has at least one keycap`);
      if (expectedCap) {
        const capStr = entryCapsCompact(entry).replace(/\s+/g, '').toUpperCase();
        assert.ok(
          capStr.includes(expectedCap),
          `${cat}/${reqId}: expected cap containing "${expectedCap}", got "${entryCapsCompact(entry)}"`,
        );
      }
    }

    // Strict pixel-font compliance for every string in the model (no ś, …, ·, or tofu)
    assertAllDisplayStringsSafe(model, `controlsSheetModel(${cat})`);
  }

  assert.equal(categorySum, all.length, 'sum of category entries equals allControlEntries().length');

  // Default call without argument defaults cleanly to 'movement'
  const defModel = controlsSheetModel();
  assert.equal(defModel.activeCategory, 'movement');
  assertAllDisplayStringsSafe(defModel, 'controlsSheetModel(default)');
});

// ============================================================================
// 2. Audio & Graphics Mixer Summary Model
// ============================================================================

test('audioGraphicsSummaryModel handles default, muted, custom preset & legacy missing-master settings', () => {
  // 2a. Default settings (medium, master: 1, sfx: 0.8, music: 0.45, renderDist: 12, fov: 75)
  const defInput: MixerSettingsInput = {
    preset: 'medium',
    gfx: { ...PRESETS.medium },
    master: 1,
    sfx: 0.8,
    music: 0.45,
  };
  const def: AudioGraphicsSummaryModel = audioGraphicsSummaryModel(defInput);

  assert.equal(def.audio.length, 3, 'default: exposes exactly 3 audio mixer bars (master, ost, sfx)');
  const mBar = def.audio[0];
  const oBar = def.audio[1];
  const sBar = def.audio[2];
  assert.equal(mBar.key, 'master');
  assert.equal(oBar.key, 'ost');
  assert.equal(sBar.key, 'sfx');

  assert.equal(mBar.fraction, 1);
  assert.equal(mBar.tenths, 10);
  assert.equal(mBar.percent, 100);
  assert.equal(mBar.muted, false);
  assert.notEqual(mBar.readout, 'Off');

  assert.ok(Math.abs(oBar.fraction - 0.45) < 1e-6, `ost fraction 0.45, got ${oBar.fraction}`);
  assert.equal(oBar.tenths, 5);
  assert.equal(oBar.percent, 45);
  assert.equal(oBar.muted, false);
  assert.notEqual(oBar.readout, 'Off');

  assert.ok(Math.abs(sBar.fraction - 0.8) < 1e-6, `sfx fraction 0.8, got ${sBar.fraction}`);
  assert.equal(sBar.tenths, 8);
  assert.equal(sBar.percent, 80);
  assert.equal(sBar.muted, false);
  assert.notEqual(sBar.readout, 'Off');

  assert.equal(def.graphics.presetKey, 'medium');
  assert.ok(def.graphics.presetLabel.length > 0);
  assert.equal(def.graphics.renderDist, 12);
  assert.equal(def.graphics.fov, 75);
  assert.equal(def.graphics.resolutionPct, 100);
  assert.ok(def.graphics.totalEffects > 0, 'totalEffects > 0');
  assert.ok(
    def.graphics.activeEffects > 0 && def.graphics.activeEffects <= def.graphics.totalEffects,
    `medium activeEffects (${def.graphics.activeEffects}) within 1..${def.graphics.totalEffects}`,
  );
  assert.ok(def.graphics.summaryLine.length > 0);
  assert.ok(def.graphics.detailLine.length > 0);
  assert.ok(def.audioCompactLine.length > 0);
  assertAllDisplayStringsSafe(def, 'audioGraphicsSummary(default)');

  // 2b. Muted state (master: 0, sfx: 0, music: 0)
  const muted = audioGraphicsSummaryModel({
    preset: 'medium',
    gfx: { ...PRESETS.medium },
    master: 0,
    sfx: 0,
    music: 0,
  });
  assert.equal(muted.audio.length, 3);
  for (const bar of muted.audio) {
    assert.equal(bar.fraction, 0, 'muted bar fraction is 0');
    assert.equal(bar.tenths, 0, 'muted bar tenths is 0');
    assert.equal(bar.percent, 0, 'muted bar percent is 0');
    assert.equal(bar.muted, true, 'muted bar flagged muted=true');
    assert.equal(bar.readout, 'Off', 'muted bar readout is "Off"');
  }
  assertAllDisplayStringsSafe(muted, 'audioGraphicsSummary(muted)');

  // 2c. Custom preset with tweaked renderDist, fov, resolution & effects
  const custom = audioGraphicsSummaryModel({
    preset: 'custom',
    gfx: {
      ...PRESETS.high,
      renderDist: 16,
      fov: 90,
      scale: 0.85,
      bloom: false,
      vignette: false,
    },
    master: 0.7,
    sfx: 0.6,
    music: 0.5,
  });
  assert.equal(custom.graphics.presetKey, 'custom');
  assert.ok(custom.graphics.presetLabel.length > 0);
  assert.equal(custom.graphics.renderDist, 16);
  assert.equal(custom.graphics.fov, 90);
  assert.equal(custom.graphics.resolutionPct, 85);
  assert.equal(custom.audio[0].tenths, 7);
  assert.equal(custom.audio[0].percent, 70);
  assert.equal(custom.audio[1].tenths, 5);
  assert.equal(custom.audio[1].percent, 50);
  assert.equal(custom.audio[2].tenths, 6);
  assert.equal(custom.audio[2].percent, 60);
  assertAllDisplayStringsSafe(custom, 'audioGraphicsSummary(custom)');

  // 2d. Legacy settings without `master` property (must default cleanly to full master volume)
  const legacy = audioGraphicsSummaryModel({
    preset: 'low',
    gfx: { ...PRESETS.low },
    sfx: 0.8,
    music: 0.45,
  });
  assert.equal(legacy.audio[0].fraction, 1, 'legacy missing master defaults to 1.0');
  assert.equal(legacy.audio[0].tenths, 10);
  assert.equal(legacy.audio[0].percent, 100);
  assert.equal(legacy.audio[0].muted, false);
  assert.equal(legacy.graphics.presetKey, 'low');
  assert.equal(legacy.graphics.renderDist, 8);
  assert.equal(legacy.graphics.fov, 75);
  assert.equal(legacy.graphics.resolutionPct, 75);
  assert.ok(
    legacy.graphics.activeEffects < def.graphics.activeEffects,
    `low preset activeEffects (${legacy.graphics.activeEffects}) < medium (${def.graphics.activeEffects})`,
  );
  assertAllDisplayStringsSafe(legacy, 'audioGraphicsSummary(legacy)');
});

// ============================================================================
// 3. Town Bounty Board Quick-Tracker Model
// ============================================================================

test('bountyQuickTrackerModel handles null/empty towns, prioritizes ready before active, caps to 2 rows & formats clean labels', () => {
  assert.equal(bountyQuickTrackerModel(null), null, 'null town returns null');
  assert.equal(bountyQuickTrackerModel(undefined), null, 'undefined town returns null');

  const emptyTown: RpgMirror['town'] = makeTownWithBounties([], 1, 0);
  assert.equal(bountyQuickTrackerModel(emptyTown), null, 'town with 0 bounties returns null');

  // 2 ready + 2 active + 1 offered: must prioritize ready ahead of active and cap rows to 2
  const crowdedTown = makeTownWithBounties(
    [
      ['ow_woodland_cull', 1, 3, 6],      // active
      ['sand_ember_patrol', 2, 6, 6],     // ready
      ['hollow_spore_purge', 1, 5, 8],    // active
      ['islands_skyrift_cull', 2, 8, 8],  // ready
      ['ow_briar_relic', 0, 0, 1],        // offered
    ],
    4,
    6,
  );
  const tracker: BountyQuickTrackerModel | null = bountyQuickTrackerModel(crowdedTown);
  assert.ok(tracker, 'populated town produces tracker model');
  assert.equal(tracker.rank, 4);
  assert.equal(tracker.housed, 6);
  assert.equal(tracker.readyCount, 2, 'counts 2 ready bounties');
  assert.equal(tracker.activeCount, 2, 'counts 2 active bounties');
  assert.ok(tracker.totalCount >= 4, `totalCount >= 4, got ${tracker.totalCount}`);
  assert.equal(tracker.rows.length, 2, 'caps rows to at most 2');
  assert.ok(tracker.headline.length > 0, 'headline is non-empty');

  const readyIds = new Set(['sand_ember_patrol', 'islands_skyrift_cull']);
  for (const row of tracker.rows) {
    const rec = row as unknown as Record<string, unknown>;
    const rowId = String(rec.id ?? '');
    if (rowId) {
      assert.ok(readyIds.has(rowId), `expected ready bounty prioritized, got "${rowId}"`);
    }
    const isReady = rec.ready === true || rec.state === 'ready' || rec.state === 2;
    assert.equal(isReady, true, 'both capped rows are ready bounties');
    assert.ok(
      typeof rec.progressLabel === 'string' && rec.progressLabel.length > 0,
      'row exposes non-empty progressLabel',
    );
  }
  assertAllDisplayStringsSafe(tracker, 'bountyQuickTracker(2ready+2active)');

  // 1 ready + 2 active: row[0] must be the ready bounty, row[1] must be an active bounty
  const mixedTown = makeTownWithBounties(
    [
      ['ow_woodland_cull', 1, 4, 6],      // active (listed first in wire)
      ['hollow_spore_purge', 2, 8, 8],    // ready (listed second in wire)
      ['sand_ashen_vanguard', 1, 2, 8],   // active
    ],
    3,
    4,
  );
  const mixed = bountyQuickTrackerModel(mixedTown);
  assert.ok(mixed, 'mixed town produces tracker model');
  assert.equal(mixed.readyCount, 1);
  assert.equal(mixed.activeCount, 2);
  assert.equal(mixed.rows.length, 2);
  const firstRec = mixed.rows[0] as unknown as Record<string, unknown>;
  const secondRec = mixed.rows[1] as unknown as Record<string, unknown>;
  assert.equal(
    firstRec.ready === true || firstRec.state === 'ready' || firstRec.state === 2,
    true,
    'rows[0] is the ready bounty ahead of active bounties',
  );
  assert.equal(
    secondRec.ready === true || secondRec.state === 'ready' || secondRec.state === 2,
    false,
    'rows[1] is an active bounty',
  );
  assert.ok(typeof firstRec.progressLabel === 'string' && firstRec.progressLabel.length > 0);
  assert.ok(typeof secondRec.progressLabel === 'string' && secondRec.progressLabel.length > 0);
  assertAllDisplayStringsSafe(mixed, 'bountyQuickTracker(1ready+2active)');
});

// ============================================================================
// 4. Headless Zero-Overlap Layout Audits across ALL 4 Viewports
//    (320x240, 400x240, 427x240, 480x270)
// ============================================================================

test('controlsScreen renders all 3 categories with zero overlaps, in-bounds layout, zero tofu & working category tab switches across all 4 viewports', () => {
  const violations: string[] = [];

  for (const [w, h] of VIEWPORTS) {
    const ui = makeUi(w, h);
    let activeCat: ControlCategoryId = 'movement';
    const switchedTo: ControlCategoryId[] = [];

    const buildControls = (cat: ControlCategoryId, over: 'ground' | 'world'): Node => {
      const sheet = controlsSheetModel(cat);
      const catTab = sheet.categories.find((c) => c.id === cat);
      const bannerLabel = catTab ? `${catTab.label} (${sheet.entries.length} bindings)` : undefined;
      const view: ControlsView = {
        words: CONTROLS_WORDS,
        still: true,
        left: sheet.left.map(entryToBinding),
        right: sheet.right.map(entryToBinding),
        over,
        listen: null,
        onListen: () => {},
        onSet: () => {},
        onDone: () => {},
        categories: sheet.categories.map((c) => ({ id: c.id, label: c.shortLabel, count: c.count })),
        activeCategory: sheet.activeCategory,
        onCategory: (next: string) => {
          const catId = next as ControlCategoryId;
          activeCat = catId;
          switchedTo.push(catId);
        },
        categoryBanner: bannerLabel,
      };
      return controlsScreen(view, ui);
    };

    // Audit every category at this viewport
    for (const cat of CONTROL_CATEGORIES) {
      const screen = buildControls(cat, cat === 'world' ? 'ground' : 'world');
      const nodes = auditMenuScreen(screen, w, h, `controls/${cat}/${w}x${h}`, violations);
      assert.ok(nodes.some((n) => n.id === 'ctl.slab'), `${w}x${h}/${cat}: ctl.slab present`);
      assert.ok(nodes.some((n) => n.id === 'ctl.detail'), `${w}x${h}/${cat}: ctl.detail present`);
      assert.ok(nodes.some((n) => n.id === 'ctl.cat.movement'), `${w}x${h}/${cat}: ctl.cat.movement present`);
      assert.ok(nodes.some((n) => n.id === 'ctl.cat.combat'), `${w}x${h}/${cat}: ctl.cat.combat present`);
      assert.ok(nodes.some((n) => n.id === 'ctl.cat.world'), `${w}x${h}/${cat}: ctl.cat.world present`);
      assert.ok(nodes.some((n) => n.id === 'btn:done'), `${w}x${h}/${cat}: btn:done present`);
      assert.ok(nodes.some((n) => n.id.startsWith('ctl.0.')), `${w}x${h}/${cat}: left column rows present`);
    }

    // Verify interactive category switching via onCategory on rendered tab buttons
    const initialNodes = collectAbsNodes(buildControls('movement', 'world'));
    const findCategoryTabNode = (nodes: AbsNode[], targetCat: ControlCategoryId): AbsNode | undefined => {
      const sheet = controlsSheetModel(targetCat);
      const targetLabel = (sheet.categories.find((c) => c.id === targetCat)?.label ?? targetCat).toLowerCase();
      return nodes.find((n) => {
        if (!n.node.takes || (!n.node.on?.down && !n.node.on?.click)) return false;
        if (n.id === 'btn:done' || n.id.startsWith('ctl.0.') || n.id.startsWith('ctl.1.')) return false;
        const idLower = n.id.toLowerCase();
        const readText = `${n.node.read?.label ?? ''} ${n.node.read?.text ?? ''}`.toLowerCase();
        return idLower.includes(targetCat) || readText.includes(targetLabel);
      });
    };

    const combatTab = findCategoryTabNode(initialNodes, 'combat');
    assert.ok(combatTab, `${w}x${h}: controlsScreen exposes clickable "combat" category tab`);
    activateNode(combatTab.node);
    assert.equal(activeCat, 'combat', `${w}x${h}: activating combat tab invokes onCategory('combat')`);

    const combatNodes = collectAbsNodes(buildControls(activeCat, 'world'));
    const worldTab = findCategoryTabNode(combatNodes, 'world');
    assert.ok(worldTab, `${w}x${h}: controlsScreen exposes clickable "world" category tab`);
    activateNode(worldTab.node);
    assert.equal(activeCat, 'world', `${w}x${h}: activating world tab invokes onCategory('world')`);

    const worldNodes = collectAbsNodes(buildControls(activeCat, 'world'));
    const moveTab = findCategoryTabNode(worldNodes, 'movement');
    assert.ok(moveTab, `${w}x${h}: controlsScreen exposes clickable "movement" category tab`);
    activateNode(moveTab.node);
    assert.equal(activeCat, 'movement', `${w}x${h}: activating movement tab invokes onCategory('movement')`);
    assert.deepEqual(switchedTo, ['combat', 'world', 'movement']);
  }

  assert.deepEqual(
    violations,
    [],
    `controlsScreen layout/glyph violations:\n${violations.join('\n')}`,
  );
});

test('settingsScreen renders Picture graphics summary and Sound Master/OST/SFX mixer bars with zero overlaps, zero tofu & working tab switches across all 4 viewports', () => {
  const violations: string[] = [];

  const settingsInput: MixerSettingsInput = {
    preset: 'medium',
    gfx: { ...PRESETS.medium },
    master: 0.9,
    sfx: 0.8,
    music: 0.5,
  };
  const ag = audioGraphicsSummaryModel(settingsInput);
  const tabs = buildSettingsTabs(settingsInput);

  for (const [w, h] of VIEWPORTS) {
    const ui = makeUi(w, h);
    let activeTab = 0;

    const buildSettings = (tabIdx: number): Node => {
      const tabKey = tabs[tabIdx].key;
      const summary =
        tabKey === 'picture'
          ? {
              gfxLine: ag.graphics.summaryLine,
              gfxDetail: ag.graphics.detailLine,
            }
          : tabKey === 'sound'
            ? {
                audioTitle: 'Audio Mixer',
                audioBars: [...ag.audio],
              }
            : undefined;
      const view: SettingsView = {
        tabs,
        tab: tabIdx,
        over: 'world',
        done: 'Done',
        summary,
        onTab: (i: number) => {
          activeTab = i;
        },
        onChange: (_ti: number, _ri: number, _s: Setting) => {},
        onDone: () => {},
      };
      return settingsScreen(view, ui);
    };

    // Audit Picture tab (index 0) with Graphics summary card
    const picScreen = buildSettings(0);
    const picNodes = auditMenuScreen(picScreen, w, h, `settings/picture/${w}x${h}`, violations);
    assert.ok(picNodes.some((n) => n.id === 'set.slab'), `${w}x${h}/picture: set.slab present`);
    assert.ok(picNodes.some((n) => n.id === 'set.gfx.summary'), `${w}x${h}/picture: set.gfx.summary present`);
    assert.ok(picNodes.some((n) => n.id === 'btn:done'), `${w}x${h}/picture: btn:done present`);

    // Click Sound tab (`tab:sound`) and audit Sound tab with Master/OST/SFX mixer bars
    const soundTabNode = picNodes.find((n) => n.id === 'tab:sound');
    assert.ok(soundTabNode, `${w}x${h}: tab:sound exists on settingsScreen`);
    activateNode(soundTabNode.node);
    assert.equal(activeTab, 2, `${w}x${h}: clicking tab:sound switches to tab index 2`);

    const soundScreen = buildSettings(activeTab);
    const soundNodes = auditMenuScreen(soundScreen, w, h, `settings/sound/${w}x${h}`, violations);
    assert.ok(soundNodes.some((n) => n.id === 'set.audio.mixer'), `${w}x${h}/sound: set.audio.mixer present`);
    assert.ok(soundNodes.some((n) => n.id === 'set.sound.0'), `${w}x${h}/sound: master slider present`);
    assert.ok(soundNodes.some((n) => n.id === 'set.sound.1'), `${w}x${h}/sound: music slider present`);
    assert.ok(soundNodes.some((n) => n.id === 'set.sound.2'), `${w}x${h}/sound: sfx slider present`);

    // Keyboard tab cycling (E -> Interface, Q -> Sound -> Play -> Picture)
    soundScreen.on?.key?.(keyEv('e'));
    assert.equal(activeTab, 3, `${w}x${h}: pressing E cycles from Sound (2) to Interface (3)`);
    const ifaceScreen = buildSettings(activeTab);
    auditMenuScreen(ifaceScreen, w, h, `settings/interface/${w}x${h}`, violations);

    const picTabNode = soundNodes.find((n) => n.id === 'tab:picture');
    assert.ok(picTabNode, `${w}x${h}: tab:picture exists on settingsScreen`);
    activateNode(picTabNode.node);
    assert.equal(activeTab, 0, `${w}x${h}: clicking tab:picture switches back to tab index 0`);
  }

  assert.deepEqual(
    violations,
    [],
    `settingsScreen layout/glyph violations:\n${violations.join('\n')}`,
  );
});

test('pauseScreen renders Audio/Gfx status inset, Town Bounty Quick-Tracker (2 bounties) & 4 doors with zero overlaps and zero tofu across all 4 viewports', () => {
  const violations: string[] = [];

  const ag = audioGraphicsSummaryModel({
    preset: 'high',
    gfx: { ...PRESETS.high },
    master: 0.9,
    sfx: 0.8,
    music: 0.5,
  });
  const town = makeTownWithBounties(
    [
      ['sand_ember_patrol', 2, 6, 6],    // ready
      ['hollow_spore_purge', 1, 5, 8],   // active
      ['islands_skyrift_cull', 1, 2, 8], // extra active (capped to 2 rows)
    ],
    4,
    6,
  );
  const tracker = bountyQuickTrackerModel(town);
  assert.ok(tracker, 'demo town produces bounty tracker');
  assert.equal(tracker.rows.length, 2);

  for (const [w, h] of VIEWPORTS) {
    const ui = makeUi(w, h);
    const view: PauseView = {
      words: PAUSE_WORDS,
      world: 'Cairnlight Valley',
      server: false,
      saved: { text: 'Saved just now', ok: true },
      alone: 'Alone - the world stands still',
      status: {
        audioLine: ag.audioCompactLine,
        gfxLine: ag.graphics.summaryLine,
      },
      bounties: {
        headline: tracker.headline,
        rows: tracker.rows.map((r) => ({
          title: r.title,
          progress: r.progressLabel,
          ready: r.state === 'ready',
        })),
      },
      onBack: () => {},
      onSettings: () => {},
      onControls: () => {},
      onLeave: () => {},
      opening: 1,
    };

    const screen = pauseScreen(view, ui);
    const nodes = auditMenuScreen(screen, w, h, `pause/${w}x${h}`, violations);

    assert.ok(nodes.some((n) => n.id === 'pause.slab'), `${w}x${h}: pause.slab present`);
    assert.ok(nodes.some((n) => n.id === 'pause.status'), `${w}x${h}: pause.status present`);
    assert.ok(nodes.some((n) => n.id === 'pause.bounties'), `${w}x${h}: pause.bounties present`);
    for (const doorId of ['btn:resume', 'btn:settings', 'btn:controls', 'btn:leave']) {
      assert.ok(nodes.some((n) => n.id === doorId), `${w}x${h}: pause door "${doorId}" present`);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `pauseScreen layout/glyph violations:\n${violations.join('\n')}`,
  );
});
