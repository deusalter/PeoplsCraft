// HUD unit tests for boss growth marks, elder bar rev, and elder.up hysteresis.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { RpgMirror } from '../../src/client/rpg';
import { BOSSES, MOBS } from '../../src/data/mobs';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import type { Node, Ui } from '../../src/ui/kit/node';
import { ci } from '../../src/ui/kit/palette';
import { layout } from '../../src/ui/kit/scale';
import { GridSurface } from '../../src/ui/kit/surface';
import { type HudGame, PlayHud } from '../../src/ui/play/hud';
import type { PlayHost } from '../../src/ui/play/host';

if (typeof globalThis.window === 'undefined') {
  (globalThis as unknown as { window: unknown }).window = { addEventListener() {}, removeEventListener() {} };
}

function fakeHud(opts: {
  boss?: { def: (typeof BOSSES)[number]; hp: number; maxHp: number } | null;
  elders?: { id: number; x: number; y: number; z: number; hp: number; maxHp: number; def: { key: string; name: string } }[];
  stones?: [number, number][];
} = {}) {
  const rpg = new RpgMirror();
  for (const [n, g] of opts.stones ?? []) rpg.stones.set(n, g);
  const inv = new Inventory();
  const stats = new PlayerStats();
  const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 100);
  const st = {
    boss: opts.boss ?? null,
    elders: opts.elders ?? [],
  };
  let buildFn: ((ui: Ui) => Node) | null = null;
  let revFn: (() => unknown) | null = null;
  const L = layout(1280, 720);
  const host = {
    window: null,
    modal: false,
    root: { layout: L, t: 0, focused: () => null, field: () => null, focusOn() {}, step() {} },
    hud(b: (ui: Ui) => Node, r: () => unknown) { buildFn = b; revFn = r; },
    over() {},
    windowRect: () => null,
  } as unknown as PlayHost;
  const g = {
    ready: true,
    paused: false,
    dim: 0,
    clock: 0.25,
    recallT: 0,
    spawn: null,
    worldSpawn: [0, 0] as [number, number],
    deathAt: null,
    inv,
    stats,
    rpg,
    event: { a: null, k: 0, g: 0, l: -10 },
    cfg: { settings: { coords: false } },
    gfx: { camera: cam },
    input: { uiMode: false, unlock() {}, lock: () => Promise.resolve(true) },
    session: { on() {}, send() {}, act() {} },
    world: { getBlock: () => 0 },
    player: { x: 0, y: 64, z: 0, yaw: 0, eye: 1.62, sneaking: false, dir: (v: THREE.Vector3) => v.set(0, 0, -1) },
    ents: {
      head: null,
      mobs: [],
      players: [],
      info: null,
      boss: () => st.boss,
      elder: () => st.elders,
      player: () => null,
    },
    quests: { target: null, tracker: () => ({ key: '', title: '', have: 0, need: 0, where: '' }) },
    cmd() {},
  } as unknown as HudGame;
  const hud = new PlayHud(g, host);
  (g as unknown as { social: typeof hud.social }).social = hud.social;
  const ui = { w: L.w, h: L.h, layout: L, t: 0, invalidate() {}, wake() {} } as unknown as Ui;
  return {
    hud, g, rpg, st,
    build: () => buildFn!(ui),
    rev: () => String(revFn!()),
  };
}

function findNode(n: Node, id: string): Node | null {
  if (n.id === id) return n;
  for (const k of n.kids ?? []) { const r = findNode(k, id); if (r) return r; }
  return null;
}

function paintBar(n: Node): GridSurface {
  const s = new GridSurface(n.w, n.h);
  n.paint?.(s, { hover: false, down: false, focus: false, t: 0 });
  return s;
}

/** Count contiguous horizontal groups of ember.lt pixels on the boss name row (y = 0..10). */
function countNameRowMarks(s: GridSurface): number {
  const ember = ci('ember.lt');
  let groups = 0, inGroup = false;
  for (let x = 0; x < s.w; x++) {
    let has = false;
    for (let y = 0; y <= 10; y++) if (s.at(x, y) === ember) { has = true; break; }
    if (has && !inGroup) { groups++; inGroup = true; }
    else if (!has) inGroup = false;
  }
  return groups;
}

test('grown boss bar draws growth marks beside the name and updates rev when stone growth changes', () => {
  const bDef = BOSSES[0];
  const { hud, rpg, build, rev } = fakeHud({
    boss: { def: bDef, hp: 500, maxHp: 1000 },
    stones: [[bDef.boss!.n, 0]],
  });
  hud.update(0.016);
  const bar0 = findNode(build(), 'boss.0');
  assert.ok(bar0, 'boss.0 node is built');
  assert.equal(countNameRowMarks(paintBar(bar0)), 0, 'ungrown boss has 0 growth marks');

  const r0 = rev();
  rpg.stones.set(bDef.boss!.n, 3);
  rpg.rev.stones++;
  assert.notEqual(rev(), r0, 'hud rev changes when stone growth changes');

  hud.update(0.016);
  const bar3 = findNode(build(), 'boss.0');
  assert.ok(bar3);
  assert.equal(countNameRowMarks(paintBar(bar3)), 3, 'boss grown 3 steps shows 3 growth marks beside name');
});

test('elder bar presence and HP changes update HUD rev within the same second', () => {
  const eDef = [...MOBS.values()].find((m) => m.elder)!;
  const elder = { id: 101, x: 50, y: 64, z: 0, hp: 500, maxHp: 500, def: { key: eDef.key, name: eDef.name } };
  const { hud, rev } = fakeHud({ elders: [elder] });
  hud.update(0.05);
  const rFar = rev();
  // Elder moves into AFTER_R (24 m) within the same whole second
  elder.x = 10;
  hud.update(0.05);
  const rNear = rev();
  assert.notEqual(rNear, rFar, 'HUD rev updates immediately when elder bar appears');
  // Elder takes damage within the same whole second
  elder.hp = 250;
  hud.update(0.05);
  const rHurt = rev();
  assert.notEqual(rHurt, rNear, 'HUD rev updates immediately when elder HP changes');
  // Elder leaves range within the same whole second
  elder.x = 50;
  hud.update(0.05);
  const rGone = rev();
  assert.notEqual(rGone, rHurt, 'HUD rev updates immediately when elder bar disappears');
});

test('elder.up line does not repeat when crossing the 24 m boundary or re-engaging right away', () => {
  const eDef = [...MOBS.values()].find((m) => m.elder)!;
  const elder = { id: 202, x: 23, y: 64, z: 0, hp: 500, maxHp: 500, def: { key: eDef.key, name: eDef.name } };
  const { hud, build } = fakeHud({ elders: [elder] });
  const hasSight = () => !!findNode(build(), 'sight');
  const hasElderBar = () => !!findNode(build(), 'boss.0');

  // First approach inside AFTER_R (24 m): sight line and bar both show
  hud.update(0.05);
  assert.equal(hasElderBar(), true, 'elder bar shows at 23 m');
  assert.equal(hasSight(), true, 'elder.up sight line shows on first approach');

  // Let sight line expire (SIGHT_S = 4 s) while staying in range
  for (let i = 0; i < 10; i++) { build(); hud.update(0.5); }
  assert.equal(hasSight(), false, 'sight line fades after SIGHT_S');

  // Step just outside AFTER_R (25 m, still inside BAR_R = 32 m): hysteresis keeps bar up and does not re-trigger sight
  elder.x = 25;
  hud.update(0.05);
  assert.equal(hasElderBar(), true, 'hysteresis keeps elder bar up at 25 m (< BAR_R)');
  elder.x = 23;
  hud.update(0.05);
  assert.equal(hasSight(), false, 'crossing back over 24 m does not repeat elder.up');

  // Retreat past BAR_R (35 m) so bar drops, then immediately re-enter at 23 m: cooldown prevents immediate repeat
  elder.x = 35;
  hud.update(0.05);
  assert.equal(hasElderBar(), false, 'elder bar drops beyond BAR_R');
  elder.x = 23;
  hud.update(0.05);
  assert.equal(hasSight(), false, 'immediate re-approach after dropping bar does not spam elder.up');
});
