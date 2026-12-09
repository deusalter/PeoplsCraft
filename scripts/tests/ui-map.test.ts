// Map and Skills UI tests: unique row/tab IDs past 8 players, and map fit() correctness + O(n) performance.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CELL } from '../../src/data/map';
import { RpgMirror } from '../../src/client/rpg';
import { type Member, Social } from '../../src/client/social';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import type { Node, Ui } from '../../src/ui/kit/node';
import { layout } from '../../src/ui/kit/scale';
import type { MapModel } from '../../src/ui/models/map';
import type { PlayGame } from '../../src/ui/play/game';
import { mapWindow } from '../../src/ui/play/map';
import { skillsWindow } from '../../src/ui/play/skills';

function fakeMember(slot: number, name: string, self = false): Member {
  return { slot, name, dim: 0, level: 5, armor: ['', '', ''], held: '', bed: null, sk: '', self, x: slot * 10, z: 0, placed: true, flags: 0, lost: false };
}

function collectIds(n: Node, out: string[] = []): string[] {
  if (n.id) out.push(n.id);
  for (const k of n.kids ?? []) collectIds(k, out);
  return out;
}

function fakeUi(): Ui {
  const L = layout(1280, 720);
  const scroll = new Map<string, number>();
  const pan = new Map<string, { x: number; y: number }>();
  return {
    w: L.w, h: L.h, layout: L, t: 0,
    invalidate() {}, wake() {}, focusOn() {}, focused: () => null,
    scroll: (id: string) => scroll.get(id) ?? 0,
    setScroll: (id: string, v: number) => { scroll.set(id, v); },
    pan: (id: string) => pan.get(id) ?? { x: 0, y: 0 },
    setPan: (id: string, x: number, y: number) => { pan.set(id, { x, y }); },
    field: () => null,
    held: null,
  } as unknown as Ui;
}

test('map friend rows and skills crew tabs keep unique IDs past 8 players while cycling seat palette 1..8', () => {
  const members: Member[] = [];
  for (let slot = 1; slot <= 10; slot++) members.push(fakeMember(slot, `Player${slot}`, slot === 1));
  const social = new Social();
  social.slot = 1;
  for (const m of members) social.members.set(m.slot, m);
  const rpg = new RpgMirror();
  const inv = new Inventory();
  const stats = new PlayerStats();

  const mapModelData: MapModel = {
    tab: 0,
    tabs: [{ key: 0, name: 'Living Ground' }],
    scale: 4,
    centre: { x: 0, z: 0 },
    me: { x: 0, z: 0, yaw: 0 },
    friends: members.filter((m) => !m.self).map((m) => ({ seat: m.slot, name: m.name, x: m.x, z: m.z, exact: true })),
    places: [], gates: [], held: [], marks: [], nearEnds: [], pings: [],
    bed: null, fall: null,
    cells: () => [], store: null, plan: null,
    travel: { can: false, cooling: 0, why: null },
    sub: () => null,
  };

  const g = {
    inv, stats, rpg, social, dim: 0, clock: 0.25,
    player: { x: 0, y: 64, z: 0, yaw: 0 },
    worldSpawn: [0, 0] as [number, number],
    climate: { biomeAt: () => 0 },
    invc: { send: () => ({ ok: true }) },
    session: { send() {}, act() {} },
    mapInput: () => mapModelData,
  } as unknown as PlayGame;

  const ui = fakeUi();
  const mw = mapWindow(g, () => {});
  const mapIds = collectIds(mw.build(ui)).filter((id) => id.startsWith('row:map.friend.'));
  assert.equal(mapIds.length, 9, 'all 9 friends have map rows');
  assert.equal(new Set(mapIds).size, 9, `friend row IDs must be unique past 8 players, got: ${mapIds.join(', ')}`);

  const sw = skillsWindow(g);
  const skillIds = collectIds(sw.build(ui)).filter((id) => id.startsWith('sk.who.'));
  assert.equal(skillIds.length, 10, 'all 10 crew members have skills tabs');
  assert.equal(new Set(skillIds).size, 10, `skills crew tab IDs must be unique past 8 players, got: ${skillIds.join(', ')}`);
});

test('map fit() bridges gaps <= 2 cells, excludes far disconnected patches, and runs in O(n) without hitching', () => {
  const makeGame = (coords: number[], me: { x: number; z: number } | null) => {
    const social = new Social();
    social.slot = 1;
    const rpg = new RpgMirror();
    rpg.known.add(0, coords);
    let lastScale = 0;
    const model = (scale: 8 | 4 | 2): MapModel => {
      lastScale = scale;
      return {
        tab: 0, tabs: [{ key: 0, name: 'Living Ground' }], scale,
        centre: { x: 0, z: 0 },
        me: me ? { x: me.x, z: me.z, yaw: 0 } : null,
        friends: [], places: [], gates: [], held: [], marks: [], nearEnds: [], pings: [],
        bed: null, fall: null, cells: () => [], store: null, plan: null,
        travel: { can: false, cooling: 0, why: null }, sub: () => null,
      };
    };
    const g = {
      inv: new Inventory(), stats: new PlayerStats(), rpg, social, dim: 0, clock: 0.25,
      player: { x: me?.x ?? 0, y: 64, z: me?.z ?? 0, yaw: 0 },
      worldSpawn: [0, 0] as [number, number],
      climate: { biomeAt: () => 0 },
      invc: { send: () => ({ ok: true }) },
      session: { send() {}, act() {} },
      mapInput: (_tab: unknown, scale: 8 | 4 | 2) => model(scale),
    } as unknown as PlayGame;
    return { g, getScale: () => lastScale };
  };

  // Correctness: cluster around (0,0), bridged cell at cx=3 (gap of 2 cells -> |3-0|<=3),
  // and disconnected far patch at cx=20 (gap > 2 cells, within reach=720) that must NOT zoom out the map.
  const sparse = [0, 0, 3, 0, 20, 0];
  const s1 = makeGame(sparse, { x: 4, z: 4 });
  mapWindow(s1.g, () => {});
  assert.equal(s1.getScale(), 2, 'disconnected far patch does not force far zoom');

  // When no crew is in the realm, all known cells within reach are fitted (forcing far zoom: 21*32 = 672).
  const s2 = makeGame(sparse, null);
  mapWindow(s2.g, () => {});
  assert.equal(s2.getScale(), 8, 'without crew in realm, all known cells within reach are included');

  // Performance: ~1936 known cells (44x44 patch within reach) must open quickly (O(n), well under 5 ms).
  const dense: number[] = [];
  for (let cz = -22; cz < 22; cz++) for (let cx = -22; cx < 22; cx++) dense.push(cx, cz);
  const s3 = makeGame(dense, { x: 0, z: 0 });
  // Warm up JIT once, then measure
  mapWindow(s3.g, () => {});
  const t0 = performance.now();
  for (let k = 0; k < 5; k++) mapWindow(s3.g, () => {});
  const avg = (performance.now() - t0) / 5;
  assert.ok(avg < 5, `mapWindow open with ${dense.length / 2} known cells averaged ${avg.toFixed(1)} ms (expected < 5 ms)`);
  void CELL;
});
