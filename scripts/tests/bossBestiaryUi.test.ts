// Milestone C6 QA Tests:
// 1. Boss Bestiary & Drop Table Codex View-Model: Complete 13-Boss (8 Story + 5 Domain) + 9-Elder Coverage & All 5 Filters
// 2. Defeat Flags, Elder Mirror Kills, Trophy Sanctuary Aura, Elemental Matter/Weaknesses & Live Pack Drop Ownership
// 3. Journal Bestiary Spread UI Layout, Guide Mode Round-Trips & Zero Overlaps (320x240 & 480x270)
// 4. Combat Callout (Parry / Perfect-Dodge / Stagger Break / Resonance Combo) HUD Model & Zero-Overlap Layout (320x240..480x270)
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { ITEMS } from '../../src/data/items';
import { BOSSES, MOBS } from '../../src/data/mobs';
import { BOSS_TROPHIES, DOMAIN_BOSS_TROPHIES, STORY_BOSS_TROPHIES } from '../../src/data/trophies';
import type { WeatherKind } from '../../src/data/weather';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import { SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { STATUS_H } from '../../src/ui/kit/parts/notices';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  BESTIARY_DROPS_VISIBLE,
  BESTIARY_LIST_VISIBLE,
  bestiaryPages,
} from '../../src/ui/kit/screens/books/bestiary';
import {
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  type CombatCalloutHud,
  type HudBar,
  type HudView,
  type ToastView,
  type WeatherHud,
  type WorldEventHud,
  combatCalloutChip,
  hudParts,
} from '../../src/ui/kit/screens/play/hudview';
import { GridSurface, WORLD } from '../../src/ui/kit/surface';
import {
  BESTIARY_FILTERS,
  bossBestiaryModel,
} from '../../src/ui/models/bossBestiary';
import {
  COMBAT_CALLOUT_KINDS,
  combatCalloutModel,
  hudModel,
  weatherHudModel,
} from '../../src/ui/models/hud';
import { FLASK_BUFF_KEYS, FLASK_META } from '../../src/ui/models/states';
import { journalView } from '../../src/ui/play/books';
import type { PlayGame } from '../../src/ui/play/game';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const PAGE_W = PAGE_TEXT.w;
const PAGE_H = PAGE_BOTTOM - PAGE_TEXT.top;

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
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
    focused: () => null,
    focusOn() {},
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

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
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

function pointerEv(x = 4, y = 4, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

function activateNode(n: Node): void {
  const ev = pointerEv();
  if (n.on?.click) n.on.click(ev);
  else if (n.on?.down) n.on.down(ev);
}

function assertPixelFontSafe(text: string, label: string, face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden unsupported glyph "ś" found in "${text}"`);
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

function makeFakeGame(
  inv: Inventory,
  opts?: { flags?: Iterable<string>; elders?: readonly [string, number][] },
): PlayGame {
  const rpg = new RpgMirror();
  for (const [k, day] of opts?.elders ?? []) rpg.elders.set(k, day);
  const stats = new PlayerStats();
  const flags = new Set<string>(
    opts?.flags ?? ['boss:1', 'boss:3', 'boss:5', 'boss:8', 'domain:moonsword', 'domain:void', 'cx:elder_shade:kill'],
  );
  return {
    inv,
    stats,
    rpg,
    flags,
    clock: 4.35,
    dim: 0,
    player: { x: 12, y: 64, z: -8 },
    quests: {
      index: 10,
      target: null,
      tracker: () => ({ key: 'lumenite', title: 'Find Hirak', have: 2, need: 3, where: '' }),
    },
    social: {
      slot: 1,
      rosterRev: 1,
      list: () => [
        {
          slot: 1,
          name: 'Wren',
          self: true,
          lost: false,
          flags: 0,
          sk: stats.sk,
          level: 28,
          armor: ['', '', ''],
          placed: true,
          dim: 0,
          x: 12,
          z: -8,
        },
      ],
      state: () => 'ok',
    },
    session: { send() {} },
  } as unknown as PlayGame;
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
// 1. Complete 13-Boss + 9-Elder Coverage, All 5 Filters & Pixel-Font Safety
// ============================================================================

const STORY_IDS = [
  'b_colossus',
  'b_maw',
  'b_warden',
  'b_sporemother',
  'b_regent',
  'b_luminarch',
  'b_hart',
  'b_sovereign',
] as const;

const DOMAIN_IDS = [
  'b_eclipse',
  'b_tempest',
  'b_glacies',
  'b_ignis',
  'b_void',
] as const;

const ELDER_IDS = [
  'elder_shade',
  'elder_lurker',
  'elder_gnawer',
  'elder_knight',
  'elder_stalker',
  'elder_thorn',
  'elder_bat',
  'elder_ray',
  'elder_shard',
] as const;

test('bossBestiaryModel covers all 8 story bosses, 5 domain bosses (including Kāla-Nāsa), and 9 elder beasts across all 5 filters', () => {
  assert.deepEqual([...BESTIARY_FILTERS], ['all', 'story', 'domain', 'elders', 'undefeated']);
  assert.equal(STORY_BOSS_TROPHIES.length, 8);
  assert.equal(DOMAIN_BOSS_TROPHIES.length, 5);
  assert.equal(BOSS_TROPHIES.length, 13);

  const emptyFlags = new Set<string>();
  const model = bossBestiaryModel(emptyFlags, null, null, 'all');

  // Counts verify 13 bosses (8 story + 5 domain) + 9 elders = 22 total
  assert.equal(model.all.length, 22, 'all list contains all 22 bosses & elders');
  assert.equal(model.counts.all, 22);
  assert.equal(model.counts.story, 8);
  assert.equal(model.counts.domain, 5);
  assert.equal(model.counts.elders, 9);
  assert.equal(model.counts.undefeated, 22);
  assert.equal(model.counts.bossesTotal, 13);
  assert.equal(model.counts.bossesDefeated, 0);
  assert.equal(model.counts.storyTotal, 8);
  assert.equal(model.counts.storyDefeated, 0);
  assert.equal(model.counts.domainTotal, 5);
  assert.equal(model.counts.domainDefeated, 0);
  assert.equal(model.counts.eldersTotal, 9);
  assert.equal(model.counts.eldersDefeated, 0);

  const byId = new Map(model.all.map((e) => [e.id, e]));
  assert.equal(byId.size, 22, 'all 22 bestiary entry IDs are unique');

  // Verify all 8 Story Bosses
  for (const id of STORY_IDS) {
    const e = byId.get(id);
    assert.ok(e, `story boss ${id} present`);
    assert.equal(e.category, 'story', `${id} has category 'story'`);
    assert.ok(e.trophyId, `${id} has canonical trophyId`);
    assert.equal(e.hp, MOBS.get(id)!.hp, `${id} HP matches MOBS`);
    assert.equal(e.dmg, MOBS.get(id)!.dmg, `${id} DMG matches MOBS`);
    assert.equal(e.def, MOBS.get(id)!.def, `${id} DEF matches MOBS`);
  }

  // Verify all 5 Domain Bosses + strict Kāla-Nāsa pixel-font spelling
  for (const id of DOMAIN_IDS) {
    const e = byId.get(id);
    assert.ok(e, `domain boss ${id} present`);
    assert.equal(e.category, 'domain', `${id} has category 'domain'`);
    assert.ok(e.trophyId, `${id} has canonical trophyId`);
    assert.ok(e.hp > 0 && e.dmg > 0 && e.def >= 0, `${id} has valid combat stats`);
  }
  const voidEntry = byId.get('b_void')!;
  assert.equal(voidEntry.name, 'Kāla-Nāsa', 'b_void uses pixel-font-safe spelling "Kāla-Nāsa"');
  assert.ok(!voidEntry.name.includes('ś'), 'b_void must never contain unsupported glyph ś');

  // Verify all 9 Elder Beasts
  for (const id of ELDER_IDS) {
    const e = byId.get(id);
    assert.ok(e, `elder beast ${id} present`);
    assert.equal(e.category, 'elder', `${id} categorized as 'elder'`);
    assert.equal(e.hp, MOBS.get(id)!.hp, `${id} HP matches MOBS`);
    assert.equal(e.dmg, MOBS.get(id)!.dmg, `${id} DMG matches MOBS`);
    assert.equal(e.def, MOBS.get(id)!.def, `${id} DEF matches MOBS`);
  }

  // Verify every entry's metadata & strict pixel-font glyph compliance
  for (const e of model.all) {
    assert.ok(e.name.length > 0, `${e.id}: non-empty name`);
    assert.ok(e.order >= 1, `${e.id}: positive order`);
    assert.ok(e.tier >= 1, `${e.id}: positive tier`);
    assert.ok(e.realmKey.length > 0, `${e.id}: non-empty realmKey`);
    assert.ok(e.realmLabel.length > 0, `${e.id}: non-empty realmLabel`);
    assert.ok(e.summonKey.length > 0, `${e.id}: non-empty summonKey`);
    assert.ok(e.summonHint.length > 0, `${e.id}: non-empty summonHint`);
    assert.ok(e.matter.length > 0, `${e.id}: non-empty matter`);
    assert.ok(e.matterLabel.length > 0, `${e.id}: non-empty matterLabel`);
    assert.equal(e.weaknessLabels.length, e.weaknesses.length, `${e.id}: weaknessLabels matches weaknesses`);
    assert.ok(e.iconKey.length > 0, `${e.id}: non-empty iconKey`);
    assert.equal(e.defeated, false, `${e.id}: undefeated with empty flags`);
    assert.equal(e.kills, 0, `${e.id}: 0 kills with empty flags`);
    assert.equal(e.trophyUnlocked, false, `${e.id}: trophy locked with empty flags`);

    assertPixelFontSafe(e.name, `${e.id}.name`);
    assertPixelFontSafe(e.realmLabel, `${e.id}.realmLabel`);
    assertPixelFontSafe(e.summonHint, `${e.id}.summonHint`);
    assertPixelFontSafe(e.matterLabel, `${e.id}.matterLabel`);
    for (const wl of e.weaknessLabels) assertPixelFontSafe(wl, `${e.id}.weaknessLabel`);
    if (e.auraLabel) assertPixelFontSafe(e.auraLabel, `${e.id}.auraLabel`);
    if (e.auraBonusText) assertPixelFontSafe(e.auraBonusText, `${e.id}.auraBonusText`);
    for (const d of e.drops) assertPixelFontSafe(d.name, `${e.id}.drop.${d.itemKey}`);
  }

  // Verify all 5 filters return exact subsets matching counts
  const storyM = bossBestiaryModel(emptyFlags, null, null, 'story');
  assert.deepEqual(
    storyM.entries.map((e) => e.id),
    [...STORY_IDS],
    'story filter returns all 8 story bosses in order',
  );

  const domainM = bossBestiaryModel(emptyFlags, null, null, 'domain');
  assert.deepEqual(
    domainM.entries.map((e) => e.id),
    [...DOMAIN_IDS],
    'domain filter returns all 5 domain bosses in order',
  );

  const eldersM = bossBestiaryModel(emptyFlags, null, null, 'elders');
  assert.equal(eldersM.entries.length, 9, 'elders filter returns all 9 elder beasts');
  assert.deepEqual(
    new Set(eldersM.entries.map((e) => e.id)),
    new Set(ELDER_IDS),
    'elders filter covers exact 9 elder IDs',
  );

  const undM = bossBestiaryModel(emptyFlags, null, null, 'undefeated');
  assert.equal(undM.entries.length, 22, 'undefeated filter returns all 22 when none defeated');
});

// ============================================================================
// 2. Defeat Flags, Elder Kills, Trophy Auras, Weaknesses & Live Pack Drops
// ============================================================================

test('bossBestiaryModel updates defeated, seen, kills, trophyUnlocked, Sanctuary Auras, weaknesses & live drop owned counts', () => {
  const flags = new Set<string>([
    'boss:1',
    'boss:3',
    'boss:6',
    'boss:8',
    'domain:moonsword',
    'domain:void',
    'cx:elder_shade.kill',
  ]);
  const rpg = new RpgMirror();
  rpg.elders.set('elder_lurker@swampMud:12,34', 5);

  const inv = new Inventory();
  inv.add({ k: 'heartroot', n: 7 });
  inv.add({ k: 'trophy_colossus', n: 1 });
  inv.add({ k: 'cairn_heart', n: 2 });
  inv.add({ k: 'trophy_void', n: 1 });
  inv.add({ k: 'eclipse_bar', n: 12 });
  inv.add({ k: 'shade_essence', n: 5 });

  const m = bossBestiaryModel(flags, rpg, inv, 'all');
  assert.equal(m.counts.storyDefeated, 4);
  assert.equal(m.counts.domainDefeated, 2);
  assert.equal(m.counts.bossesDefeated, 6);
  assert.equal(m.counts.eldersDefeated, 2);
  assert.equal(m.counts.undefeated, 22 - 8);

  const byId = new Map(m.all.map((e) => [e.id, e]));

  // Story boss defeated (Vanahar)
  const colossus = byId.get('b_colossus')!;
  assert.equal(colossus.defeated, true);
  assert.equal(colossus.seen, true);
  assert.ok(colossus.kills >= 1);
  assert.equal(colossus.trophyId, 'trophy_colossus');
  assert.equal(colossus.trophyUnlocked, true);
  assert.ok(colossus.auraLabel && colossus.auraLabel.length > 0, 'b_colossus exposes Trophy Aura label');
  assert.ok(colossus.auraBonusText && colossus.auraBonusText.length > 0, 'b_colossus exposes Trophy Aura bonus');

  // Story boss undefeated (Maruhar)
  const maw = byId.get('b_maw')!;
  assert.equal(maw.defeated, false);
  assert.equal(maw.kills, 0);
  assert.equal(maw.trophyUnlocked, false);

  // Domain bosses defeated (Veiled Eclipse & Kāla-Nāsa)
  const eclipse = byId.get('b_eclipse')!;
  assert.equal(eclipse.defeated, true);
  assert.equal(eclipse.trophyId, 'trophy_eclipse');
  assert.equal(eclipse.trophyUnlocked, true);

  const voidBoss = byId.get('b_void')!;
  assert.equal(voidBoss.name, 'Kāla-Nāsa');
  assert.equal(voidBoss.defeated, true);
  assert.equal(voidBoss.trophyId, 'trophy_void');
  assert.equal(voidBoss.trophyUnlocked, true);
  assert.ok(voidBoss.auraLabel && voidBoss.auraLabel.length > 0);
  assert.ok(voidBoss.auraBonusText && voidBoss.auraBonusText.length > 0);

  // Elders defeated via cx:*:kill flag AND via rpg.elders mirror
  const eShade = byId.get('elder_shade')!;
  assert.equal(eShade.defeated, true);
  assert.equal(eShade.seen, true);
  assert.ok(eShade.kills >= 1);

  const eLurker = byId.get('elder_lurker')!;
  assert.equal(eLurker.defeated, true);
  assert.equal(eLurker.seen, true);
  assert.ok(eLurker.kills >= 1);

  const eShard = byId.get('elder_shard')!;
  assert.equal(eShard.defeated, false);
  assert.equal(eShard.kills, 0);

  // Undefeated filter excludes all 8 defeated entries
  const und = bossBestiaryModel(flags, rpg, inv, 'undefeated');
  const undList = und.entries;
  assert.equal(undList.length, 14);
  assert.ok(undList.every((e) => !e.defeated), 'undefeated filter returns strictly undefeated entries');
  for (const deadId of ['b_colossus', 'b_warden', 'b_luminarch', 'b_sovereign', 'b_eclipse', 'b_void', 'elder_shade', 'elder_lurker']) {
    assert.ok(!undList.some((e) => e.id === deadId), `${deadId} excluded from undefeated filter`);
  }

  // Elemental matter & weakness computation against src/data/harm.ts
  assert.equal(colossus.matter, 'growth');
  assert.ok(colossus.weaknesses.includes('fire'), 'b_colossus (growth) is weak to fire');
  assert.ok(colossus.weaknesses.includes('edge'), 'b_colossus (growth) is weak to edge');

  const luminarch = byId.get('b_luminarch')!;
  assert.equal(luminarch.matter, 'crystal');
  assert.ok(luminarch.weaknesses.includes('weight'), 'b_luminarch (crystal) is weak to weight');
  assert.ok(luminarch.weaknesses.includes('loose'), 'b_luminarch (crystal) is weak to loose');

  const sporemother = byId.get('b_sporemother')!;
  assert.equal(sporemother.matter, 'fungus');
  assert.ok(sporemother.weaknesses.includes('fire') && sporemother.weaknesses.includes('edge'));

  const hart = byId.get('b_hart')!;
  assert.equal(hart.matter, 'lees');
  assert.ok(hart.weaknesses.includes('weight') && hart.weaknesses.includes('loose'));

  const sovereign = byId.get('b_sovereign')!;
  assert.equal(sovereign.matter, 'stone');
  assert.ok(sovereign.weaknesses.includes('weight') && sovereign.weaknesses.includes('loose'));

  // Drop-table validation across ALL 22 entries
  const noInvModel = bossBestiaryModel(flags, rpg, null, 'all');
  const noInvById = new Map(noInvModel.all.map((e) => [e.id, e]));

  for (const e of m.all) {
    assert.ok(e.drops.length > 0, `${e.id}: has >= 1 drop entry`);
    for (const d of e.drops) {
      assert.ok(d.itemKey.length > 0, `${e.id}: drop itemKey non-empty`);
      assert.ok(ITEMS.has(d.itemKey), `${e.id}: drop itemKey "${d.itemKey}" exists in ITEMS`);
      assert.ok(d.name.length > 0, `${e.id}/${d.itemKey}: drop name non-empty`);
      assert.ok(d.rarity >= 0, `${e.id}/${d.itemKey}: valid rarity`);
      assert.ok(d.chance > 0 && d.chance <= 1, `${e.id}/${d.itemKey}: chance ${d.chance} in (0, 1]`);
      assert.ok(d.min >= 1 && d.max >= d.min, `${e.id}/${d.itemKey}: valid qty range ${d.min}..${d.max}`);
      assert.equal(d.guaranteed, d.chance >= 1, `${e.id}/${d.itemKey}: guaranteed reflects chance === 1`);
      assert.ok(d.owned >= 0, `${e.id}/${d.itemKey}: non-negative owned count`);
    }
    // Without Inventory, every drop reports owned === 0
    for (const d0 of noInvById.get(e.id)!.drops) {
      assert.equal(d0.owned, 0, `${e.id}/${d0.itemKey}: owned === 0 when inv is null`);
    }
    // Every one of the 13 bosses lists its guaranteed trophy drop
    if (e.category === 'story' || e.category === 'domain') {
      const trDrop = e.drops.find((d) => d.isTrophy);
      assert.ok(trDrop, `${e.id}: has a trophy drop marked isTrophy`);
      assert.equal(trDrop.itemKey, e.trophyId, `${e.id}: trophy drop matches trophyId`);
      assert.equal(trDrop.guaranteed, true, `${e.id}: trophy drop is guaranteed`);
    }
  }

  // Live pack owned counts update cleanly from Inventory
  assert.equal(colossus.drops.find((d) => d.itemKey === 'heartroot')?.owned, 7);
  assert.equal(colossus.drops.find((d) => d.itemKey === 'trophy_colossus')?.owned, 1);
  assert.equal(sovereign.drops.find((d) => d.itemKey === 'cairn_heart')?.owned, 2);
  assert.equal(sovereign.drops.find((d) => d.itemKey === 'eclipse_bar')?.owned, 12);
  assert.equal(voidBoss.drops.find((d) => d.itemKey === 'trophy_void')?.owned, 1);
  assert.equal(eShade.drops.find((d) => d.itemKey === 'shade_essence')?.owned, 5);

  // Full 13-boss defeat check (all 8 story + all 5 domain flags)
  const allBossFlags = new Set<string>([
    'boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6', 'boss:7', 'boss:8',
    'domain:moonsword', 'domain:tempest', 'domain:frost', 'domain:solar', 'domain:void',
  ]);
  const fullBossModel = bossBestiaryModel(allBossFlags, null, null, 'all');
  assert.equal(fullBossModel.counts.storyDefeated, BOSSES.length);
  assert.equal(fullBossModel.counts.domainDefeated, 5);
  assert.equal(fullBossModel.counts.bossesDefeated, 13);
  assert.equal(fullBossModel.counts.undefeated, 9);
  for (const id of [...STORY_IDS, ...DOMAIN_IDS]) {
    const entry = fullBossModel.all.find((e) => e.id === id)!;
    assert.equal(entry.defeated, true, `${id} defeated with full boss flags`);
    assert.equal(entry.trophyUnlocked, true, `${id} trophy unlocked with full boss flags`);
  }
});

// ============================================================================
// 3. Journal Bestiary Spread UI Layout & Zero Overlaps (320x240 & 480x270)
// ============================================================================

test('Journal Bestiary spread renders all 5 filters, mode switches, roster & drop scrolling with zero overlaps at 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal keeps exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium keeps exactly 7 spreads');
  assert.equal(BESTIARY_LIST_VISIBLE, 8);
  assert.equal(BESTIARY_DROPS_VISIBLE, 5);

  const inv = new Inventory();
  inv.add({ k: 'heartroot', n: 8 });
  inv.add({ k: 'warden_sigil', n: 6 });
  inv.add({ k: 'trophy_warden', n: 1 });
  inv.add({ k: 'cairn_heart', n: 1 });
  inv.add({ k: 'trophy_sovereign', n: 1 });
  inv.add({ k: 'eclipse_bar', n: 10 });
  inv.add({ k: 'trophy_void', n: 1 });
  inv.add({ k: 'abyssal_heart', n: 2 });
  inv.add({ k: 'seam_essence', n: 4 });
  inv.add({ k: 'shade_essence', n: 5 });

  const game = makeFakeGame(inv, {
    elders: [['elder_lurker@swampMud:4,8', 3]],
  });

  const violations: string[] = [];

  try {
    // Start in Guide Tasks mode and verify tasks -> bestiary -> recipes -> bestiary -> tasks round-trip
    const vInit = journalView(game, () => {});
    vInit.onSection('guide');
    vInit.onGuideMode?.('tasks');

    const uiNav = makeUi(480, 270);
    const tasksNodes = collectAbsNodes(journalScreen(journalView(game, () => {}), uiNav));
    const openBestiaryFromTasks = tasksNodes.find((n) => n.id === 'jr.guide.bestiary');
    assert.ok(openBestiaryFromTasks, 'Guide tasks mode exposes jr.guide.bestiary button');
    activateNode(openBestiaryFromTasks.node);

    const vBst = journalView(game, () => {});
    assert.equal(vBst.guideMode, 'bestiary', 'clicking jr.guide.bestiary switches guideMode to bestiary');
    assert.ok(vBst.bestiary, 'JournalView populates bestiary sub-view');

    // Switch bestiary -> recipes via bst.mode.recipes
    const bstNodes = collectAbsNodes(journalScreen(vBst, uiNav));
    const toRecipes = bstNodes.find((n) => n.id === 'bst.mode.recipes');
    assert.ok(toRecipes, 'Bestiary spread exposes bst.mode.recipes button');
    activateNode(toRecipes.node);
    assert.equal(journalView(game, () => {}).guideMode, 'recipes', 'bst.mode.recipes switches to recipes');

    // Switch recipes -> bestiary via rcp.mode.bestiary
    const rcpNodes = collectAbsNodes(journalScreen(journalView(game, () => {}), uiNav));
    const toBestiaryFromRcp = rcpNodes.find((n) => n.id === 'rcp.mode.bestiary');
    assert.ok(toBestiaryFromRcp, 'Recipes spread exposes rcp.mode.bestiary button');
    activateNode(toBestiaryFromRcp.node);
    assert.equal(journalView(game, () => {}).guideMode, 'bestiary', 'rcp.mode.bestiary switches to bestiary');

    // Switch bestiary -> tasks via bst.mode.tasks and back into bestiary for layout audit
    const bstNodes2 = collectAbsNodes(journalScreen(journalView(game, () => {}), uiNav));
    const toTasks = bstNodes2.find((n) => n.id === 'bst.mode.tasks');
    assert.ok(toTasks, 'Bestiary spread exposes bst.mode.tasks button');
    activateNode(toTasks.node);
    assert.equal(journalView(game, () => {}).guideMode, 'tasks', 'bst.mode.tasks switches back to tasks');

    const tasksNodes2 = collectAbsNodes(journalScreen(journalView(game, () => {}), uiNav));
    activateNode(tasksNodes2.find((n) => n.id === 'jr.guide.bestiary')!.node);

    for (const [w, h] of [[320, 240], [480, 270]] as const) {
      const ui = makeUi(w, h);

      const auditCurrentState = (stateTag: string): AbsNode[] => {
        const v = journalView(game, () => {});
        assert.equal(v.guideMode, 'bestiary', `${stateTag}: guideMode stays bestiary`);
        assert.ok(v.bestiary, `${stateTag}: bestiary sub-view present`);

        const pages = bestiaryPages(v.bestiary);
        assert.ok(pages.left.length > 0 && pages.right.length > 0, `${stateTag}: both pages non-empty`);
        checkPageNodesBoundsAndOverlaps(pages.left, `${stateTag}/left`, violations);
        checkPageNodesBoundsAndOverlaps(pages.right, `${stateTag}/right`, violations);

        const screen = journalScreen(v, ui);
        const surf = new GridSurface(w, h);
        paintTree(screen, surf);
        assert.ok(countPaintedPixels(surf) > 0, `${stateTag}: journalScreen paints non-zero pixels`);

        return collectAbsNodes(screen);
      };

      // Iterate across ALL 5 filters
      for (const filter of BESTIARY_FILTERS) {
        const currentNodes = auditCurrentState(`${w}x${h}/pre-${filter}`);
        const catBtn = currentNodes.find((n) => n.id === `bst.cat.${filter}`);
        assert.ok(catBtn, `${w}x${h}: filter button bst.cat.${filter} exists`);
        activateNode(catBtn.node);

        const afterCat = auditCurrentState(`${w}x${h}/cat-${filter}`);
        assert.ok(afterCat.some((n) => n.id === 'bst.mode.tasks'), `${w}x${h}/${filter}: bst.mode.tasks exists`);
        assert.ok(afterCat.some((n) => n.id === 'bst.mode.recipes'), `${w}x${h}/${filter}: bst.mode.recipes exists`);
        assert.ok(afterCat.some((n) => n.id === 'bst.row.0'), `${w}x${h}/${filter}: bst.row.0 exists`);
        assert.ok(afterCat.some((n) => n.id === 'bst.drop.0'), `${w}x${h}/${filter}: bst.drop.0 exists`);

        // Select second boss row if present
        const row1 = afterCat.find((n) => n.id === 'bst.row.1');
        if (row1) {
          activateNode(row1.node);
          const afterRow1 = auditCurrentState(`${w}x${h}/cat-${filter}/row1`);
          const drop0 = afterRow1.find((n) => n.id === 'bst.drop.0');
          if (drop0) {
            activateNode(drop0.node);
            auditCurrentState(`${w}x${h}/cat-${filter}/row1-drop0`);
          }
          const drop1 = afterRow1.find((n) => n.id === 'bst.drop.1');
          if (drop1) {
            activateNode(drop1.node);
            auditCurrentState(`${w}x${h}/cat-${filter}/row1-drop1`);
          }
        }

        // On 'story', select Nihān (row 7, 8 drops) to exercise drop-table scrolling (bst.drop.down / bst.drop.up)
        if (filter === 'story') {
          const row7 = afterCat.find((n) => n.id === 'bst.row.7');
          assert.ok(row7, `${w}x${h}/story: bst.row.7 (Nihān) exists`);
          activateNode(row7.node);
          const nihanNodes = auditCurrentState(`${w}x${h}/story/nihan`);
          const dropDown = nihanNodes.find((n) => n.id === 'bst.drop.down');
          assert.ok(dropDown, `${w}x${h}/story/nihan: bst.drop.down exists for 8-drop table`);
          activateNode(dropDown.node);
          const dropScrolled = auditCurrentState(`${w}x${h}/story/nihan-drop-down`);
          const dropUp = dropScrolled.find((n) => n.id === 'bst.drop.up');
          assert.ok(dropUp, `${w}x${h}/story/nihan: bst.drop.up exists after scrolling down`);
          activateNode(dropUp.node);
          auditCurrentState(`${w}x${h}/story/nihan-drop-up`);
        }

        // On 'domain', select Kāla-Nāsa (row 4) and verify right-page drop inspection
        if (filter === 'domain') {
          const row4 = afterCat.find((n) => n.id === 'bst.row.4');
          assert.ok(row4, `${w}x${h}/domain: bst.row.4 (Kāla-Nāsa) exists`);
          activateNode(row4.node);
          const voidNodes = auditCurrentState(`${w}x${h}/domain/kala-nasa`);
          const voidDropDown = voidNodes.find((n) => n.id === 'bst.drop.down');
          if (voidDropDown) {
            activateNode(voidDropDown.node);
            const afterVd = auditCurrentState(`${w}x${h}/domain/kala-nasa-drop-down`);
            const voidDropUp = afterVd.find((n) => n.id === 'bst.drop.up');
            if (voidDropUp) {
              activateNode(voidDropUp.node);
              auditCurrentState(`${w}x${h}/domain/kala-nasa-drop-up`);
            }
          }
        }

        // Scroll boss roster down then back up when scroll arrows appear (all=22, elders=9, undefeated=14)
        const downBtn = afterCat.find((n) => n.id === 'bst.down');
        if (filter === 'all' || filter === 'elders' || filter === 'undefeated') {
          assert.ok(downBtn, `${w}x${h}/${filter}: bst.down exists when entries > ${BESTIARY_LIST_VISIBLE}`);
        }
        if (downBtn) {
          activateNode(downBtn.node);
          const scrolled = auditCurrentState(`${w}x${h}/cat-${filter}/roster-down`);
          const upBtn = scrolled.find((n) => n.id === 'bst.up');
          assert.ok(upBtn, `${w}x${h}/${filter}: bst.up appears after scrolling down`);
          activateNode(upBtn.node);
          auditCurrentState(`${w}x${h}/cat-${filter}/roster-up`);
        }
      }
    }
  } finally {
    // Restore shared journal kept state cleanly so subsequent tests start in tasks mode
    const vClean = journalView(game, () => {});
    vClean.onGuideMode?.('tasks');
    vClean.onSection('guide');
  }

  assert.deepEqual(
    violations,
    [],
    `Boss Bestiary page layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Combat Callout HUD Model & Collision-Free Layout (320x240..480x270)
// ============================================================================

test('combatCalloutModel and hudModel map all 4 callout kinds, clamp combos, and suppress expired or invalid callouts', () => {
  assert.deepEqual([...COMBAT_CALLOUT_KINDS], ['parry', 'dodge', 'stagger', 'resonance']);

  // Suppress null / undefined / expired / NaN / invalid kinds
  assert.equal(combatCalloutModel(null), null);
  assert.equal(combatCalloutModel(undefined), null);
  assert.equal(combatCalloutModel({ kind: 'parry', remaining: 0 }), null);
  assert.equal(combatCalloutModel({ kind: 'parry', remaining: 0.01 }), null);
  assert.equal(combatCalloutModel({ kind: 'dodge', remaining: -0.25 }), null);
  assert.equal(combatCalloutModel({ kind: 'stagger', remaining: Number.NaN }), null);
  assert.equal(combatCalloutModel({ kind: 'bogus_callout', remaining: 1.5 }), null);

  // Map all 4 valid kinds with combo clamping [1..99], remaining clamping (0..1], and pixel-font-safe labels
  for (const kind of COMBAT_CALLOUT_KINDS) {
    const base = combatCalloutModel({ kind, remaining: 0.75 });
    assert.ok(base, `${kind}: active callout returns model`);
    assert.equal(base.kind, kind);
    assert.ok(base.label.length > 0, `${kind}: non-empty label`);
    assert.ok(base.shortLabel.length > 0, `${kind}: non-empty shortLabel`);
    assert.equal(base.remaining, 0.75, `${kind}: preserves remaining fraction in (0.01, 1]`);
    assert.equal(base.combo, 1, `${kind}: default combo clamps to 1`);
    assertPixelFontSafe(base.label, `callout.${kind}.label`, TEXT);
    assertPixelFontSafe(base.shortLabel, `callout.${kind}.shortLabel`, SMALL);

    const remClamp = combatCalloutModel({ kind, remaining: 1.5, combo: 2 })!;
    assert.equal(remClamp.remaining, 1, `${kind}: remaining > 1 clamps to 1`);

    const lowClamp = combatCalloutModel({ kind, remaining: 0.9, combo: -5 })!;
    assert.equal(lowClamp.combo, 1, `${kind}: negative combo clamps to 1`);

    const mid = combatCalloutModel({ kind, remaining: 0.9, combo: 4 })!;
    assert.equal(mid.combo, 4, `${kind}: combo 4 preserved`);

    const highClamp = combatCalloutModel({ kind, remaining: 0.9, combo: 250 })!;
    assert.equal(highClamp.combo, 99, `${kind}: excessive combo clamps to 99`);
  }

  // Verify combatCalloutChip geometry and pixel paint directly
  for (const kind of COMBAT_CALLOUT_KINDS) {
    const m = combatCalloutModel({ kind, remaining: 0.8, combo: 3 })!;
    const chip = combatCalloutChip(160, 120, m, 96);
    assert.equal(chip.id, 'combat-callout');
    assert.equal(chip.h, 13);
    assert.ok(chip.w <= 96, `${kind}: combatCalloutChip respects maxW=96 (got ${chip.w})`);
    const surf = new GridSurface(320, 240);
    paintTree(chip, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${kind}: combatCalloutChip paints non-zero pixels`);
  }

  // Verify hudModel populates combatCallout from input.combatCallout (with stats: { sk: '' } on listen)
  const rpg = new RpgMirror();
  const baseInput = {
    rpg,
    buffs: new Map<string, number>(),
    elders: [],
    x: 0,
    z: 0,
    now: 100,
    listen: {
      now: 100,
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

  assert.equal(hudModel({ ...baseInput, combatCallout: null }).combatCallout, null);
  assert.equal(
    hudModel({ ...baseInput, combatCallout: { kind: 'parry', remaining: 0.005, combo: 2 } }).combatCallout,
    null,
  );

  const activeHud = hudModel({
    ...baseInput,
    combatCallout: { kind: 'resonance', remaining: 0.85, combo: 4 },
  });
  assert.ok(activeHud.combatCallout, 'hudModel populates active combatCallout');
  assert.equal(activeHud.combatCallout.kind, 'resonance');
  assert.equal(activeHud.combatCallout.combo, 4);
  assert.ok(activeHud.combatCallout.label.length > 0);
});

function buildCombatStressHudView(opts: {
  combatCallout: CombatCalloutHud;
  weather: WeatherHud;
  worldEvent: WorldEventHud;
  bars: HudBar[];
  toasts: ToastView[];
}): HudView {
  const states: HudView['states'] = [
    ...FLASK_BUFF_KEYS.map((fk, idx) => ({
      icon: fk,
      good: true,
      seconds: 38 + idx * 18,
      accent: FLASK_META[fk].accent,
      tag: FLASK_META[fk].tag,
    })),
    {
      icon: 'state_burn',
      good: false,
      seconds: 11,
      stacks: 2,
    },
  ];

  return {
    hidden: false,
    compass: {
      heading: 120,
      marks: [],
      night: { n: 4, of: 8 },
      place: 'Living Ground',
    },
    bars: opts.bars,
    worldEvent: opts.worldEvent,
    weather: opts.weather,
    combatCallout: opts.combatCallout,
    look: { icon: 'stone', name: 'Cinder Stalker', life: 0.62, hostile: true },
    prompt: null,
    sight: null,
    crew: [
      { seat: 1, name: 'Wren', level: 28, life: 0.9, place: 'Living Ground', bars: 3 },
      { seat: 2, name: 'Taro', level: 26, life: 0.74, place: 'Living Ground', bars: 3 },
    ],
    states,
    tracker: {
      step: 'Act III: Claim Eclipse Seal',
      have: '2 of 3',
      progress: { frac: 0.65, act: 3 },
    },
    toasts: opts.toasts,
    banner: null,
    feed: [
      { text: '+2 Eclipse Bar', c: 'violet.lt', name: 'Eclipse Bar', short: '+2 Eclipse Bar' },
      { text: '+1 Star Shard', c: 'cyan.lt', name: 'Star Shard', short: '+1 Star Shard' },
    ],
    saved: null,
    chat: null,
    entry: false,
    hit: 'none',
    held: { text: 'Solstice Lance', c: 'ember.hi' },
    defence: '42',
    lees: '1640',
    life: { now: 162, max: 180 },
    hunger: { now: 17, max: 20 },
    arm: { now: 80, max: 90 },
    level: '30',
    practice: 0.75,
    hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: { wing: 0.82, dash: 0.6, res: 0.92, skill: 1, skillCount: 4, concerto: 0.88 },
    marks: [],
  };
}

test('hudParts lays out combat-callout cleanly with ZERO overlaps against Boss+Posture, World Event, Weather, Tracker, Flasks, Crew, Look, Feed, Held, Combat, Hotbar & Toasts across 320x240, 400x240, 427x240, and 480x270', () => {
  const stages = [
    [320, 240],
    [400, 240],
    [427, 240],
    [480, 270],
  ] as const;

  const weatherKinds: readonly Exclude<WeatherKind, 'clear'>[] = ['storm', 'rift_squall'];
  const combos = [1, 4] as const;

  const worldEvent: WorldEventHud = {
    id: 'blood_eclipse',
    name: 'Blood-Eclipse',
    progress: 0.35,
    remainingSec: 78,
    tag: '+16% Crit',
  };

  const bossBar: HudBar = {
    name: 'Kāla-Nāsa',
    f: 0.46,
    marks: [0.5],
    phase: 1,
    phases: 2,
    posture: 0.82,
    staggered: false,
    domain: true,
    rage: 0.72,
  };

  const heldStoneBar: HudBar = {
    name: 'Dawn Stone',
    f: 0.64,
    event: 'arm',
    roads: { n: 2, here: false },
  };

  const sampleToast: ToastView = {
    frame: 'ember',
    title: 'Trophy Claimed',
    line: 'Void Sanctuary Aura',
  };

  const scenarios = [
    { name: 'boss', bars: [bossBar, heldStoneBar], toasts: [sampleToast] },
    { name: 'skirmish-toast', bars: [] as HudBar[], toasts: [sampleToast] },
  ];

  const violations: string[] = [];

  for (const [w, h] of stages) {
    const ui = makeUi(w, h);
    for (const wxKind of weatherKinds) {
      const wxM = weatherHudModel({ kind: wxKind, intensity: 0.9 })!;
      const weather: WeatherHud = {
        kind: wxM.kind,
        label: wxM.label,
        shortLabel: wxM.shortLabel,
        intensity: wxM.intensity,
        severe: wxM.severe,
      };
      for (const kind of COMBAT_CALLOUT_KINDS) {
        for (const combo of combos) {
          const callM = combatCalloutModel({ kind, remaining: 0.82, combo })!;
          const combatCallout: CombatCalloutHud = {
            kind: callM.kind,
            label: callM.label,
            shortLabel: callM.shortLabel,
            remaining: callM.remaining,
            combo: callM.combo,
          };

          for (const sc of scenarios) {
            const tag = `${w}x${h}/${wxKind}/${kind}x${combo}/${sc.name}`;
            const view = buildCombatStressHudView({
              combatCallout,
              weather,
              worldEvent,
              bars: sc.bars,
              toasts: sc.toasts,
            });
            const parts = hudParts(ui, view);

            // Every HUD part stays strictly on-stage with integer bounds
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
                violations.push(
                  `${tag}: node ${p.id ?? '(anon)'} (${p.x},${p.y},${p.w}x${p.h}) out of stage ${w}x${h}`,
                );
              }
            }

            const byId = (id: string): Node | undefined => parts.find((p) => p.id === id);
            const calloutNode = byId('combat-callout');
            const weatherNode = byId('weather');
            const worldEventNode = byId('world-event');
            const crewNode = byId('crew');
            const hotbarNode = byId('hotbar');
            const compassNode = parts.find((p) => !p.id && p.y === 2 && p.w >= 182);
            const statusNodes = parts.filter((p) => !p.id && p.w === 18 && p.h === STATUS_H);

            assert.ok(calloutNode, `${tag}: combat-callout node exists`);
            assert.equal(calloutNode.h, 13, `${tag}: combat-callout height is 13`);
            assert.ok(weatherNode, `${tag}: weather node exists`);
            assert.ok(worldEventNode, `${tag}: world-event node exists`);
            assert.ok(crewNode, `${tag}: crew node exists`);
            assert.ok(hotbarNode, `${tag}: hotbar node exists`);
            assert.ok(compassNode, `${tag}: compass node exists`);
            assert.ok(statusNodes.length >= 4, `${tag}: status frames exist`);
            if (sc.name === 'boss') {
              assert.ok(byId('boss.0'), `${tag}: boss.0 node exists`);
            }

            // combat-callout paints non-zero pixels on its own
            const chipSurf = new GridSurface(w, h);
            paintTree(calloutNode, chipSurf);
            assert.ok(countPaintedPixels(chipSurf) > 0, `${tag}: combat-callout paints non-zero pixels`);

            // combat-callout must have ZERO overlap with EVERY other HUD element on screen
            for (let i = 0; i < parts.length; i++) {
              const peer = parts[i];
              if (peer === calloutNode) continue;
              // Skip full-stage screen washes if any
              if (peer.w === w && peer.h === h) continue;
              if (rectsOverlap(calloutNode, peer)) {
                const peerLabel = peer.id || `anon#${i}(${peer.x},${peer.y},${peer.w}x${peer.h})`;
                violations.push(
                  `${tag}: combat-callout (${calloutNode.x},${calloutNode.y},${calloutNode.w}x${calloutNode.h}) overlaps ${peerLabel} (${peer.x},${peer.y},${peer.w}x${peer.h})`,
                );
              }
            }

            // Full HUD paints cleanly with non-zero pixels
            const fullSurf = new GridSurface(w, h);
            paintTree({ x: 0, y: 0, w, h, kids: parts }, fullSurf);
            assert.ok(countPaintedPixels(fullSurf) > 0, `${tag}: full HUD paints non-zero pixels`);
          }
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Combat Callout HUD layout violations found:\n${violations.join('\n')}`,
  );
});
