// Text states what play shows (text/README.md, plan H): no line may give a creature, a march or a place a habit the
// game does not have. Each test pairs the lines about one habit with what the sim does.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { textIds, txLines } from '../../src/core/text';
import { item } from '../../src/data/items';
import { BIOMES } from '../../src/data/biomes';
import { type Attack, BOSSES, MOB_LIST, MOBS } from '../../src/data/mobs';
import { NPCS, folkOccasion } from '../../src/data/npcs';
import { RECIPES } from '../../src/data/recipes';
import { bossTick } from '../../src/sim/boss';
import type { Mob } from '../../src/sim/mobs';
import { accepts, rollLoot } from '../../src/sim/rules';
import { mulberry32 } from '../../src/core/noise';
import { hurtPlayer, onDeath } from '../../src/sim/player';
import { attack } from '../../src/sim/actions';
import { B } from '../../src/data/blocks';
import { LOOT } from '../../src/data/loot';
import { SEA } from '../../src/core/constants';
import { STEP } from '../../src/sim/clock';
import { trySpawn } from '../../src/sim/spawn';
import { PlayerStats } from '../../src/sim/stats';
import { crew, kill, open, put, tick } from './codexlib';

const lines = (id: string): string[] => txLines(id);

// A raid wave or a march wave comes up round a player in play, wherever that player is, and every creature of it aims
// only at players (src/sim/events.ts, aim() in src/sim/mobs.ts): none goes to a house, a store or a bed, or breaks one.
const ATTACK_LINES = [
  'banner.sub:raid.start', 'banner.sub:ashen.start', 'eight.loss:b_colossus', 'beast.once:thornling', 'beast.once:ashen_raider',
  'beast.sight:ashen_raider', 'beast.sight:siege_brute', 'beast.once:ashen_hexer', 'beast.once:siege_brute', 'codex.seen:ground:hosts',
  'codex.sand:matter:lees', 'codex.seen:people:sand', 'folk.attack:provisioner', 'folk.attack:smith', 'folk.attack:tinker',
  'folk.dark:provisioner', 'walker.say:raid', 'march.say:march',
];
const PLACES = /\b(stores?|stored|chests?|houses?|beds?|anvil|forges?|doors?|walls)\b/i;

test('no line about a raid or a march has it come for a house, a store, a chest, a bed or a forge', () => {
  for (const id of ATTACK_LINES) for (const l of lines(id)) assert.doesNotMatch(l, PLACES, `${id}: ${l}`);
});

test('a raid comes up round the players, far from any house', () => {
  const r = crew({ flags: ['started', 'boss:1', 'npc:provisioner'] }), top = r.store.top;
  r.sim.shared.homes.push({ x: 0, y: top, z: 0, npc: 'provisioner' });
  r.a.body.teleport(300.5, top, 300.5); r.b.body.teleport(304.5, top, 300.5);
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('raid');
  for (let i = 0; i < 40; i++) r.sim.events.tick(0.25);
  const wave = r.realm.mobs.list.filter((m) => m.active && m.event);
  assert.ok(wave.length >= 2, 'a wave came up');
  for (const m of wave) {
    assert.ok(Math.hypot(m.x - 302.5, m.z - 300.5) < 32, 'round the players');
    assert.ok(Math.hypot(m.x, m.z) > 250, 'nowhere near the house');
  }
});

// Nothing in the game is drawn by a chest or a forge: spawning and aim() never look at one. The one draw the game has is
// the fire people's (src/sim/fires.ts DRAWS), who turn on whoever sets a chest, empty or full, inside their light. So a
// note, which states only what was seen, gives drawing as what someone says or as a guess.
const ENTRIES: Record<string, { voice: string }> = JSON.parse(readFileSync('docs/world/play/text/_surfaces.json', 'utf8')).entries;
const BOW = new Set(['gear.desc:iron_ranged_1', 'item.desc:marksman_lens']);

test('a note gives a draw only as what someone says or as a guess', () => {
  for (const [id, e] of Object.entries(ENTRIES)) {
    if (e.voice !== 'note' || BOW.has(id)) continue;
    for (const l of lines(id)) if (/\bdraws?\b/i.test(l)) assert.match(l, /\b(say|says|said|seems|would)\b/, `${id}: ${l}`);
  }
});

test('the householders do not say they sit up beside a forge of remains', () => {
  for (const l of lines('folk.housed:smith')) assert.doesNotMatch(l, /sitting up/, l);
});

// Kāru's shop sells as many of a piece as the purse holds (the op `buy` in src/sim/invops.ts keeps no count per player),
// and a second piece of a kind already worn will not go on at all (accepts() and refusal() in src/sim/rules.ts).
test('the tinker does not say a peopl is sold one of a kind, or that a second does nothing when worn', () => {
  assert.equal(accepts('acc', 1, { k: 'magnet_shell', n: 1 }, [{ k: 'magnet_shell', n: 1 }, null, null, null, null], 99), false, 'a second will not go on');
  for (const l of lines('folk.housed:tinker')) {
    assert.doesNotMatch(l, /sell one piece/, l);
    assert.doesNotMatch(l, /nothing when worn/, l);
  }
});

// The pale stuff under the islands is the block `cloud`. A description is true of a made piece and of a found one (plan
// G), so a line gives a piece that is made the stuff only where it is made from cloud, at some depth of its recipes. The
// pieces of Jimut are its body, not made, and are left out.
test('no line puts the pale stuff in a made piece that is not made from cloud', () => {
  const madeOf = (k: string, seen = new Set<string>()): Set<string> => {
    for (const r of RECIPES) {
      if (r.out !== k) continue;
      const ins = r.in ? r.in.map(([w]) => w) : Object.values(r.key ?? {});
      for (const w of ins) if (!seen.has(w)) { seen.add(w); madeOf(w, seen); }
    }
    return seen;
  };
  const made = [...new Set(RECIPES.map((r) => r.out))].filter((k) => !madeOf(k).has('cloud'));
  for (const id of Object.keys(ENTRIES)) for (const l of lines(id)) {
    if (!/pale stuff/i.test(l)) continue;
    for (const k of made) {
      assert.notEqual(id, 'item.desc:' + k, `${id}: ${l}`);
      assert.ok(!l.includes(item(k).name), `${id}: ${l}`);
    }
  }
});

const bossSpec = (key: string) => BOSSES.find((b) => b.key === key)!.boss!;
/** `key` at (x, z) on the flat top with its altar at the origin, in a fight with Ada, about to do `atk`. */
function fight(r: ReturnType<typeof crew>, key: string, x: number, z: number, atk: Attack): Mob {
  const top = r.store.top, m = put(r, key, x, top, z), b = m.boss!;
  b.altar = [0, top - 1, 0]; b.init = true; b.parts.add(r.a.id); b.phase = 0; b.atk = atk; b.t = 0.71; b.step = 0;
  return m;
}

// Guhamāt's summon brings Kavak up in a ring round its own body (the attack `summon` in src/sim/boss.ts). Its rain
// marks fall round a player and only strike: nothing forms on them.
test('the hunt of Guhamāt does not have Kavak form on the marks of its cap', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(10.5, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
  const sum = bossSpec('b_sporemother').phases[0].attacks.find((a) => a.t === 'summon')!;
  const m = fight(r, 'b_sporemother', 0.5, 0.5, sum);
  bossTick(r.realm, m, 0.02);
  const up = r.realm.mobs.list.filter((q) => q.active && q.def.key === 'sporeling');
  assert.ok(up.length > 0, 'Kavak came up');
  for (const q of up) assert.ok(Math.abs(Math.hypot(q.x - m.x, q.z - m.z) - (m.hw + 2.5)) < 0.01, 'round its body');
  for (const l of lines('task.how:boss4')) assert.doesNotMatch(l, /form on|on (the )?marks/i, l);
});

// Nihān's last phase brings Chandasāvak up only at night: by day the summon passes (plan C row 12).
test('the lines on Nihān give the Chandasāvak of its last phase only after dark', () => {
  const enter = bossSpec('b_sovereign').phases[2].enter!;
  for (const [clock, want] of [[0.25, false], [0.75, true]] as const) {
    const r = crew({ clock }), top = r.store.top;
    r.a.body.teleport(8.5, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
    const m = fight(r, 'b_sovereign', 0.5, 0.5, enter);
    bossTick(r.realm, m, 0.02);
    assert.equal(r.realm.mobs.count((q) => q.def.key === 'moonspawn') > 0, want, `at ${clock}`);
  }
  for (const id of ['task.how:boss8', 'eight.habit:b_sovereign']) for (const l of lines(id)) if (/Chandasāvak/.test(l)) assert.match(l, /\b(dark|night)\b/, `${id}: ${l}`);
});

// Desik's moon lines come only where no occasion of the flags stands (npcLine in src/ui/web/containers.ts), and at night one
// always does, so the line for the dark-moon night is said by day, before the event `moon` brings the Chandasāvak at dusk.
test('Desik does not say the Chandasāvak are already down on the day of the dark moon', () => {
  const flags = new Set(['boss:3', 'told:wayfinder.meet', ...[1, 2, 3].map((n) => 'told:wayfinder.' + n)]);
  assert.notEqual(folkOccasion('wayfinder', flags, null, true), null, 'at night an occasion stands');
  assert.equal(folkOccasion('wayfinder', flags, null, false), null, 'by day none does');
  for (const l of lines('folk.extra:wayfinder.moon_tonight')) assert.doesNotMatch(l, /\b(have|has) come\b|\bare (up|down|out)\b/, l);
});

// The `kill` of a look on a totem opens on the first feeder of any kind it kills, anywhere, and its `once` on any fall
// with one of that look out (killed() and fell() in src/sim/codex.ts): neither looks at the victim, the place or the hour.
const NINE = [...MOBS.values()].filter((d) => d.ai === 'minion').map((d) => d.key);
const PLACE = /\b(night|dark|day|noon|hollow|islands?|spires?|sand|Stores?|Vaults?|Cairn|deep|under the)\b/;
test('the kill and the fall of a look on a totem name no victim, place or hour', () => {
  const r = crew({ clock: 0.25 }), top = r.store.top;
  const via = put(r, 'm_shade', 2.5, top, 0.5); via.owner = r.a.id;
  kill(r, put(r, 'gloomshade', 4.5, top, 0.5), r.a, r.realm, via);
  assert.ok(open(r, 'm_shade', 'kill'), 'a kill by day on plain ground');
  onDeath(r.sim, r.a, 'test');
  assert.ok(open(r, 'm_shade', 'once'), 'a fall by day on plain ground');
  const names = [...MOBS.values()].map((d) => d.name).concat(BIOMES.map((b) => b.name));
  for (const k of NINE) for (const id of ['beast.kill:' + k, 'beast.once:' + k]) for (const l of lines(id)) {
    assert.doesNotMatch(l, PLACE, `${id}: ${l}`);
    for (const n of names) if (n !== MOBS.get(k)!.name) assert.ok(!new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`, 'u').test(l), `${id} names ${n}: ${l}`);
  }
});

// The `once` of the boar opens on snow in tundra or peaks, the stalker's at any step that is not night, the bat's under
// open night sky in crags or peaks, and the coal's beside molten rock by day (look() and killed() in src/sim/codex.ts).
// No line names a country the trigger does not hold to, or an hour finer than day and night.
test('the sightings of the boar, the stalker, the bat and the coal name no country or hour the trigger does not test', () => {
  const r = crew({ clock: 0.99, bio: 'taiga' }), top = r.store.top;
  put(r, 'frost_stalker', 0.5, top, 12.5); tick(r);
  assert.ok(open(r, 'frost_stalker', 'once'), 'at dawn in the pines');
  for (const [clock, want] of [[0.3, true], [0.7, false]] as const) {
    const c = crew({ clock });
    c.store.setBlock(0, c.store.top, 18, B.lava);
    put(c, 'cinder_wisp', 0.5, c.store.top + 2, 12.5); tick(c);
    assert.equal(open(c, 'cinder_wisp', 'once'), want, `beside molten rock at ${clock}`);
  }
  for (const k of ['burrowhog', 'frost_stalker', 'crag_bat', 'cinder_wisp']) for (const l of lines('beast.once:' + k)) {
    assert.doesNotMatch(l, /\b(noon|midday|middle of the day|deep)\b/, l);
    for (const b of BIOMES) assert.ok(!new RegExp(`(?<!\\p{L})${b.name}(?!\\p{L})`, 'u').test(l), `names ${b.name}: ${l}`);
  }
  assert.match(lines('beast.once:cinder_wisp')[0], /\bby day\b/);
});

// The `read` of a Vault and of an island store opens when its chest is first opened, whatever the roll gave, and the
// Sealed Store's when a made bait or a recall stone comes out of its chest (chestOpened() and taken() in
// src/sim/codex.ts). Of what the roll can give, only the coins come every time.
test('the reads of the Vault, the island store and the Sealed Store name only what every chest that opens them holds', () => {
  const r = crew();
  for (const site of ['cache1', 'cache2', 'dungeon']) r.sim.flags.add(`cx:site:${site}.seen`);
  r.sim.codex.chestOpened('cache1'); r.sim.codex.chestOpened('cache2');
  r.sim.codex.taken(r.a, 'warden_bell', 'dungeon');
  for (const site of ['cache1', 'cache2', 'dungeon']) assert.ok(open(r, 'site:' + site, 'read'), site);
  for (const [site, table] of [['cache1', 'hollow'], ['cache2', 'rift']] as const) for (const l of lines('codex.read:site:' + site)) {
    for (const [k] of LOOT[table].entries) assert.ok(!l.includes(item(k).name), `${site} names ${item(k).name}: ${l}`);
    assert.doesNotMatch(l, /\bbait\b/, l);
  }
  const l = lines('codex.read:site:dungeon')[0];
  for (const [k] of LOOT.dungeon.entries) if (k !== 'recall_stone') assert.ok(!l.includes(item(k).name), l);
  assert.doesNotMatch(l, /\b(gear|lees)\b/, l);
  if (/recall stone/i.test(l)) assert.match(l, /\bbait\b.*\bor\b.*recall stone|recall stone.*\bor\b.*\bbait\b/i, l);
});

// The `read` of a village opens when a player walks into a house with a bed in it or breaks that bed, the read of a
// tree floor when its lamp or its bed is broken, and of a column when its bed is broken (evidence() calls in
// src/sim/codex.ts). None of these is a rest on the bed: only `old:old_bed`'s read opens on that.
test('the reads of the village, the tree floor and the column do not say the bed there works for us', () => {
  for (const site of ['village', 'tree_floor', 'column']) for (const l of lines('codex.read:site:' + site)) {
    assert.doesNotMatch(l, /\bworks?\b|\blying on\b|\brest(s|ed)?\b|\bslept on\b/i, `${site}: ${l}`);
  }
});

// Fish come up in groups of two to five (their spawn rule in src/data/mobs.ts), and the bestiary says the shoal keeps
// together and turns as one (plan D.3 marks that habit as in play).
test('a shoal of fish keeps together and turns as one', () => {
  const r = crew(), g = r.store;
  g.getBlock = (x, y, z) => (y === 0 ? B.bedrock : y < SEA - 12 ? B.stone : y < SEA ? B.water : 0);
  g.topY = () => SEA - 1;
  r.a.body.teleport(0.5, SEA - 2, 0.5); r.b.body.teleport(3.5, SEA - 2, 0.5);
  const fish = (): Mob[] => r.realm.mobs.list.filter((m) => m.active && m.def.key === 'glimmerfin');
  for (let i = 0; i < 400 && fish().length < 2; i++) trySpawn(r.realm, r.a);
  const shoal = fish();
  assert.ok(shoal.length >= 2, 'a shoal came up');
  r.realm.mobs.passiveCap = 0;
  let agree = 0, looks = 0;
  for (let s = 0; s < 30; s++) {
    for (let i = 0; i < 60; i++) { r.realm.mobs.tick(STEP); r.a.body.teleport(0.5, SEA - 2, 0.5); r.b.body.teleport(3.5, SEA - 2, 0.5); }
    const live = shoal.filter((m) => m.active);
    assert.equal(live.length, shoal.length, 'none of the shoal went');
    const cx = live.reduce((a, m) => a + m.x, 0) / live.length, cz = live.reduce((a, m) => a + m.z, 0) / live.length;
    if (s >= 5) for (const m of live) assert.ok(Math.hypot(m.x - cx, m.z - cz) < 4, `kept together at ${s} s: ${Math.hypot(m.x - cx, m.z - cz).toFixed(1)}`);
    const hx = live.reduce((a, m) => a + m.vx, 0), hz = live.reduce((a, m) => a + m.vz, 0), hl = Math.hypot(hx, hz);
    for (const m of live) { const v = Math.hypot(m.vx, m.vz); if (v > 0.2 && hl > 0.2) { looks++; if ((m.vx * hx + m.vz * hz) / (v * hl) > 0.7) agree++; } }
  }
  assert.ok(looks > 0 && agree / looks > 0.8, `turned as one in ${agree} of ${looks} looks`);
});

// Sheep and boar come up only by day (their spawn rules), but a passive animal is removed only by its distance from the
// players (src/sim/mobs.ts), so one that is out at dusk stays out through the night.
test('the lines on the sheep and the boar do not have them leave the open at dusk', () => {
  for (const k of ['woolback', 'burrowhog']) assert.ok(MOBS.get(k)!.spawn!.every((s) => s.time === 'day'), k);
  const r = crew({ clock: 0.75 }), top = r.store.top, s = put(r, 'woolback', 4.5, top, 6.5);
  for (let i = 0; i < 60 * 20; i++) r.realm.mobs.tick(STEP);
  assert.ok(s.active && Math.hypot(s.x - 4.5, s.z - 6.5) < 20, 'still out at night');
  for (const id of ['beast.sight:woolback', 'beast.habit:woolback', 'beast.habit:burrowhog']) for (const l of lines(id)) {
    assert.doesNotMatch(l, /\b(off the open|left the open|left in the open|gone|leaves?)\b/i, `${id}: ${l}`);
  }
});

// The bestiary has a Kinva sit on one patch until something disturbs it, and plan C.2 row 14 has it sit.
test('a Kinva with nobody near sits on its patch, and hops once one comes near', () => {
  for (const clock of [0.25, 0.75]) {
    const r = crew({ clock }), top = r.store.top, k = put(r, 'gelcap', 0.5, top, 30.5);
    for (let i = 0; i < 60 * 20; i++) { r.sim.tick++; r.realm.mobs.tick(STEP); }
    assert.ok(Math.hypot(k.x - 0.5, k.z - 30.5) < 0.05, `sat at ${clock}`);
    r.a.body.teleport(0.5, top, 22.5);
    for (let i = 0; i < 60 * 5; i++) { r.sim.tick++; r.realm.mobs.tick(STEP); }
    assert.ok(Math.hypot(k.x - 0.5, k.z - 30.5) > 0.5, `hopped at ${clock}`);
  }
});

// Paroha walk at 2.8 (src/data/mobs.ts), faster than every walker of the open ground but Vaka and the night's raiders.
test('the lines on Paroha do not call them slow', () => {
  const sp = (k: string): number => MOBS.get(k)!.speed;
  for (const k of ['gloomshade', 'thornling', 'gelcap', 'bog_lurker', 'stonegnawer', 'woolback']) assert.ok(sp('sproutling') > sp(k), k);
  for (const id of ['beast.sight:sproutling', 'beast.habit:sproutling']) for (const l of lines(id)) assert.doesNotMatch(l, /\bslow/i, `${id}: ${l}`);
});

// A fighter's entry says what a fallen fighter carried (text/README.md). A Dāhaga drops Mūda and at times a Crystal
// (src/data/mobs.ts), and the kill step opens on the first one killed, whatever it dropped (killed() in src/sim/codex.ts).
test('the kill line on the Dāhaga names only what a fallen one can carry', () => {
  const drops = MOBS.get('ashen_hexer')!.drops;
  assert.deepEqual(drops.map(([k]) => k).sort(), ['ash_token', 'mana_crystal']);
  const l = lines('beast.kill:ashen_hexer')[0];
  assert.ok(drops.every(([, p]) => p < 1), 'nothing comes off every one');
  assert.doesNotMatch(l, new RegExp(item('ember_dust').name), l);
  assert.doesNotMatch(l, /\b(He|They) carried\b/, l);
  if (/long iron/.test(l)) assert.match(l, /\b(no|not|none)\b[^.]*long iron|long iron[^.]*\b(not|never)\b/i, l);
});

// A kill line names what came off the body (plan D), so it names nothing the drop table lacks (src/data/mobs.ts).
test('the kill lines on the sheep, the fish, the Kaddam and Nihān name no find their drops lack', () => {
  const drops = (k: string): string[] => (MOBS.get(k) ?? BOSSES.find((b) => b.key === k)!).drops.map(([d]) => d);
  const lack: [string, string, RegExp][] = [
    ['woolback', 'beast.kill:woolback', /\bfat\b/i],
    ['glimmerfin', 'beast.kill:glimmerfin', /\bbones?\b/i],
    ['bog_lurker', 'beast.kill:bog_lurker', /\bpeat\b/i],
    ['b_sovereign', 'eight.kill:b_sovereign', /dressed stone|\blamps?\b|lantern/i],
  ];
  assert.ok(!drops('glimmerfin').includes('bone'));
  for (const k of ['stone_bricks', 'lantern']) assert.ok(!drops('b_sovereign').includes(k), k);
  for (const [k, id, re] of lack) for (const l of lines(id)) assert.doesNotMatch(l, re, `${k}: ${l}`);
  const sov = BOSSES.find((b) => b.key === 'b_sovereign')!.drops.filter(([d]) => d.startsWith('cairn_') && d !== 'cairn_heart');
  assert.ok(sov.every(([, p]) => p < 1), 'no Cairn arm comes every time');
  assert.doesNotMatch(lines('eight.kill:b_sovereign')[0], /\bArms lay\b/);
});

// The once of the Silahādak opens on a kill within 12 of a nest in a Sealed Store (killed() in src/sim/codex.ts). From
// worlds of version 2 on every cell of a store's shell is dressed stone (site-dungeon.test.ts), so its walls have no gaps.
test('the once of the Silahādak does not put gaps in the walls of a Sealed Store', () => {
  for (const l of lines('beast.once:stonegnawer')) assert.doesNotMatch(l, /\bgaps?\b|\bmissing\b|been at the stone|eaten/i, l);
});

// The house ward is one rule (trySpawn in src/sim/spawn.ts): outside an event, nothing hostile comes up within 28 strides
// of an occupied home or a seated householder. It asks nothing of the kind, so a flier that never sets down is kept off
// as a walker is, and it moves nothing already up. Jatu never roost in the sim (the flyer ai in src/sim/mobs.ts).
test('a held house keeps Jatu off as it keeps off any kind, and no line ties the ward to roosting or landing', () => {
  const near = (held: boolean): number => {
    const r = crew({ flags: ['started', 'boss:5'], clock: 0.75 }), top = r.store.top;
    r.realm.mobs.safeZones = held ? [[0, top, 0]] : [];
    let n = 0;
    for (let i = 0; i < 3000; i++) {
      trySpawn(r.realm, r.a);
      for (const q of r.realm.mobs.list) if (q.active && q.def.hostile) { if (q.def.key === 'crag_bat' && Math.hypot(q.x - 0.5, q.z - 0.5) < 28) n++; r.realm.mobs.remove(q); }
    }
    return n;
  };
  assert.ok(near(false) > 0, 'Jatu come up near an unheld spot');
  assert.equal(near(true), 0, 'none near a held one');
  for (const id of Object.keys(ENTRIES)) for (const l of lines(id)) for (const s of l.split(/(?<=\.)\s/)) {
    if (!/hearth|\bward/i.test(s)) continue;
    assert.doesNotMatch(s, /roost|\blands?\b|to ground|anything that walks/i, `${id}: ${s}`);
  }
  for (const l of lines('beast.sight:crag_bat')) assert.doesNotMatch(l, /\bhang|roost/i, l);
});

// The evidence for the read of the house ward is a raid started with a townsperson housed (src/sim/codex.ts). A raid's
// waves come up round a player and the ward is not asked (src/sim/events.ts); two homes are as one, and nothing in a
// wave is weighed against a hearth or leads the rest.
test('the read of the house ward says only that a raid comes up beside a held room', () => {
  const r = crew({ flags: ['started', 'boss:1', 'npc:provisioner', 'npc:smith'] }), top = r.store.top;
  r.sim.shared.homes.push({ x: 0, y: top, z: 0, npc: 'provisioner' }, { x: 4, y: top, z: 0, npc: 'smith' });
  r.realm.mobs.safeZones = [[0, top, 0], [4, top, 0]];
  r.realm.mobs.hostileCap = 0;
  r.sim.events.start('raid');
  for (let i = 0; i < 40; i++) r.sim.events.tick(0.25);
  const wave = r.realm.mobs.list.filter((m) => m.active && m.event);
  assert.ok(wave.length >= 2, 'a wave came up');
  assert.ok(wave.some((m) => Math.hypot(m.x, m.z) < 28), 'inside the ward of two held homes');
  for (const l of lines('codex.read:ground:ward')) assert.doesNotMatch(l, /weaker|stronger|\bdraws?\b|\bled\b|\bleads?\b|two held/i, l);
});

// Glassed Stone is set only by the generator, on the pad and the masts of an arena5 (src/world/gen/structures.ts). Jīmūt's
// lightning strikes and changes no block, so no line has its throws glass stone or the glass lie where they struck.
test('no line has the throws of Jīmūt turn stone to glass', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(6.5, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
  const glassed = (): number => {
    let n = 0;
    for (let x = -16; x <= 16; x++) for (let z = -16; z <= 16; z++) for (let y = top - 3; y <= top + 16; y++) if (r.realm.getBlock(x, y, z) === B.storm_block) n++;
    return n;
  };
  const rain = bossSpec('b_regent').phases[1].attacks.find((a) => a.t === 'rain')!;
  fight(r, 'b_regent', 0.5, 0.5, rain);
  let shots = 0;
  for (let i = 0; i < 240; i++) { r.realm.tick(STEP); shots = Math.max(shots, r.realm.proj.alive); }
  assert.ok(shots > 0, 'its lightning fell');
  assert.equal(glassed(), 0, 'no glass where it struck');
  for (const f of ['actions', 'blocks', 'boss', 'mobs', 'projectiles', 'realm', 'sim'].map((n) => `src/sim/${n}.ts`)) assert.doesNotMatch(readFileSync(f, 'utf8'), /storm_block/, f);
  for (const id of ['block.desc:storm_block', 'codex.read:site:arena5', 'codex.seen:site:arena5', 'site.sight:arena5', 'block.desc:altar5']) for (const l of lines(id)) {
    assert.doesNotMatch(l, /throws?|struck|strikes|loosen|sets again/i, `${id}: ${l}`);
  }
});

// A Jalit Arrow is an arrow that hits for more (src/data/items.ts) and nothing else: no burning follows its hit.
test('no line has a Jalit arrow burn what it hits', () => {
  const a = item('ember_arrow') as unknown as Record<string, unknown>;
  assert.equal(a.ammoDmg, 9);
  for (const k of ['buff', 'burn', 'fire', 'dot', 'effect']) assert.equal(a[k], undefined, k);
  for (const l of [...lines('gear.desc:ember_arrow'), ...lines('folk.stage:smith.2')]) assert.doesNotMatch(l, /\bburns?\b|\bburning\b/i, l);
});

// Thorns answer a blow only from what is worn with `thorns` (hurtPlayer in src/sim/player.ts). The Thorned Guard has it;
// the Arm Ring is made with thorn and has only its melee share.
test('the lines on thorn have it cut only from the guard that answers a blow', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(0.5, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
  const m = put(r, 'gloomshade', 1.5, top, 0.5);
  const struck = (acc: string): number => {
    r.a.inv.acc[0] = { k: acc, n: 1 }; r.a.stats.recompute(r.a.inv); r.a.stats.hp = r.a.stats.maxHp; r.a.stats.hurtT = 0;
    const hp = m.hp;
    hurtPlayer(r.sim, r.a, 4, m.x, m.z, 'Tama', m);
    return hp - m.hp;
  };
  assert.equal(struck('warriors_band'), 0, 'an Arm Ring cuts nothing');
  assert.ok(struck('briar_bracer') > 0, 'a Thorned Guard cuts');
  for (const id of ['item.desc:thorn', 'item.desc:warriors_band']) for (const l of lines(id)) assert.doesNotMatch(l, /\bband\b.*\bcuts?\b|\bcuts?\b.*\bband\b/i, `${id}: ${l}`);
});

// A blow takes max(1, raw - def/2) from any creature (hurt in src/sim/mobs.ts); no weapon is barred from a great feeder.
test('a wooden sword kills a great feeder, and no line says it cannot', () => {
  const r = crew(), top = r.store.top;
  r.b.body.teleport(-30.5, top, 30.5);
  const m = fight(r, 'b_colossus', 0.5, 0.5, bossSpec('b_colossus').phases[0].attacks[0]);
  r.a.body.teleport(2.5, top, 0.5);
  r.a.inv.slots[r.a.inv.sel] = { k: 'wood_sword', n: 1 }; r.a.stats.recompute(r.a.inv);
  let blows = 0;
  while (m.active && blows < 2000) { attack(r.sim, r.a, m.id, -1, 0); blows++; }
  assert.equal(m.active, false, `Vanahar fell to wood after ${blows} blows`);
  for (const l of lines('gear.desc:wood_sword')) assert.doesNotMatch(l, /cannot be killed|wood cannot|no great feeder/i, l);
});

// Hīrak drops whole from its ore and goes straight into the anvil's recipes; nothing splits it. Gear has no wear and never
// breaks (src/data/items.ts carries no durability), so no line has a Hīrak piece split under a blow.
const HIRAK_LINES = [
  'item.desc:lumenite', 'block.desc:anvil', 'codex.seen:material:lumenite', 'gear.desc:lumenite_axe', 'gear.desc:lumenite_shovel',
  'gear.desc:lumenite_sword', 'gear.desc:lumenite_ranged_1', 'gear.desc:lumenite_summon_1', 'gear.desc:cinder_sword', 'gear.desc:prism_sword',
];
test('no line has Hīrak split or cleaved, at the anvil or under a blow', () => {
  assert.ok(RECIPES.every((rc) => !(rc.in ?? []).some(([k]) => k === 'lumenite') || rc.out !== 'lumenite'), 'no recipe turns Hīrak into Hīrak');
  for (const k of ['lumenite_axe', 'lumenite_shovel', 'lumenite_sword']) {
    const rc = RECIPES.find((x) => x.out === k)!;
    assert.equal(rc.station, 'anvil', k);
    assert.ok(Object.values(rc.key ?? {}).includes('lumenite'), `${k} takes the gem as it comes`);
  }
  assert.doesNotMatch(readFileSync('src/data/items.ts', 'utf8'), /durab|breaks?\b/i);
  for (const id of HIRAK_LINES) for (const l of lines(id)) assert.doesNotMatch(l, /split|cleav|joints/i, `${id}: ${l}`);
});

// A shard in the pack is an inert stack: only the codex names it among the raw remains, and no step of play reads it.
test('a stack of shards carried does nothing, and no line says it cuts what holds it', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(0.5, top, 0.5); r.b.body.teleport(6.5, top, 0.5);
  r.a.inv.slots[0] = { k: 'shard', n: 40 }; r.a.inv.sel = 0;
  for (const p of [r.a, r.b]) p.stats.recompute(p.inv);
  for (let i = 0; i < 600; i++) r.realm.tick(STEP);
  assert.equal(r.a.inv.count('shard'), 40, 'the stack is whole');
  assert.equal(r.a.stats.hp, r.b.stats.hp, 'the bearer is as whole as one without');
  for (const f of ['actions', 'player', 'stats', 'inventory', 'realm', 'sim'].map((n) => `src/sim/${n}.ts`)) assert.doesNotMatch(readFileSync(f, 'utf8'), /'shard'/, f);
  for (const l of lines('item.desc:shard')) assert.doesNotMatch(l, /\bcuts?\b|loosens?/i, l);
});

// Every crate the generator sets is rolled from its table when it is opened (breakBlock in src/sim/actions.ts), and every
// table has at least one roll, so none is ever found empty. Nothing in the sim puts a stack into a crate or takes one out.
test('every crate opens stocked, and no line has householders stocking or emptying one', () => {
  for (const table of ['village', 'crate']) for (let s = 1; s <= 300; s++) assert.ok(rollLoot(table, mulberry32(s)).items.length > 0, `${table} ${s}`);
  for (const f of ['npcs', 'walker'].map((n) => `src/sim/${n}.ts`)) assert.doesNotMatch(readFileSync(f, 'utf8'), /crate/, f);
  for (const id of ['folk.housed:wayfinder', 'block.desc:crate']) for (const l of lines(id)) {
    assert.doesNotMatch(l, /crates?\b.*\bempty|empty\b.*\bcrates?/i, `${id}: ${l}`);
    assert.doesNotMatch(l, /\b(stock|fill|put (food|it|them))\b.*\bcrates?|\bcrates?\b.*\b(stock|fill)\b|householders?\b.*\bstock/i, `${id}: ${l}`);
  }
});

// While `boss:2` is not set the sand is held (sandHeld in src/sim/spawn.ts), but the hold lets Angār come up over it at
// night, and they hang over every fire of the sand people (src/sim/fires.ts). So no line says nothing came up there.
test('Angār come up on the held sand, and no line says nothing at all came up there while the burrower lived', () => {
  const r = crew({ bio: 'desert', clock: 0.75, flags: ['started', 'boss:1'] }), up = new Set<string>();
  for (let i = 0; i < 3000; i++) {
    trySpawn(r.realm, r.a);
    for (const q of r.realm.mobs.list) if (q.active && q.def.hostile) { up.add(q.def.key); r.realm.mobs.remove(q); }
  }
  assert.deepEqual([...up], ['cinder_wisp'], 'Angār, and only Angār');
  for (const id of ['folk.housed:deserter', 'codex.sand:ground:hosts']) for (const l of lines(id)) for (const s of l.split(/(?<=\.)\s/)) {
    if (!/\b(came|come|comes) up\b/i.test(s) || !/\bnothing\b|\bno\b/i.test(s)) continue;
    assert.match(s, /Angār/, `${id}: ${s}`);
  }
});

// The Tama Kankāl brings up aim only at players, as every creature does (aim() in src/sim/mobs.ts): none harms another
// creature. Vanahar's once opens at the wind-up of a charge with a post near the line (bossTick in src/sim/boss.ts),
// before it has moved a stride, so nothing is known then of the trunk and the charge.
test('the Tama of Kankāl never touch it, Vanahar\'s once opens before its charge, and neither once says otherwise', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(6.5, top, 20.5); r.b.body.teleport(-30.5, top, 30.5);
  const w = put(r, 'b_warden', 0.5, top, 20.5); w.boss!.altar = [0, top - 1, 20];
  for (let i = 0; i < 4; i++) put(r, 'gloomshade', 2.5 + i, top, 22.5).of = w.id;
  const mobs = r.realm.mobs, hurt = mobs.hurt.bind(mobs);
  let hits = 0;
  mobs.hurt = ((t: Mob, ...rest: unknown[]) => { if (t === w) hits++; return (hurt as (...a: unknown[]) => unknown)(t, ...rest); }) as typeof mobs.hurt;
  for (let i = 0; i < 600 && w.active; i++) r.realm.tick(STEP);
  assert.ok(r.realm.mobs.count((t) => t.of === w.id) > 0 && w.active, 'the fight went on with its Tama up');
  assert.equal(hits, 0, 'no Tama struck Kankāl');
  mobs.hurt = hurt;
  kill(r, w, r.a);
  assert.ok(open(r, 'b_warden', 'once'));
  for (const l of lines('eight.once:b_warden')) assert.doesNotMatch(l, /\beat\b|\bstood between\b/i, l);

  const q = crew();
  q.a.body.teleport(17.5, top, 0.5); q.b.body.teleport(-30.5, top, 30.5);
  const m = fight(q, 'b_colossus', 5.5, 0.5, bossSpec('b_colossus').phases[0].attacks.find((a) => a.t === 'charge')!);
  m.boss!.t = 0;
  bossTick(q.realm, m, 0.02);
  assert.ok(open(q, 'b_colossus', 'once'));
  assert.equal(m.boss!.step, 1, 'still winding up');
  assert.ok(Math.abs(m.x - 5.5) < 0.5, 'it has not run');
  for (const l of lines('eight.once:b_colossus')) assert.doesNotMatch(l, /\bran into\b|\b(hit|struck)\b|\b(oak|trunk) (stood|held)\b/i, l);
});

// The top of every great stone is drawn with a ring of points round one cut mark (altarTop in src/render/textures.ts).
// The hollow worn for a hand and the lines running from it are step 7's texture pass (plan G), so no line asks for them.
test('the top of a great stone shows a ring and a mark, and Rehakār asks after no hollow for the hand there', () => {
  const tex = readFileSync('src/render/textures.ts', 'utf8');
  assert.match(tex, /PAINTERS\['altar' \+ \(i \+ 1\) \+ '_top'\] = altarTop\(i, c\)/);
  assert.match(tex, /const altarTop = [^\n]*\n[^\n]*Math\.cos\(a\) \* 6[^\n]*\n[^\n]*rune\(t, c, k/);
  const ids = ['folk.housed:runescribe', ...Object.keys(ENTRIES).filter((k) => k.startsWith('folk.stage:runescribe.'))];
  for (const id of ids) for (const l of lines(id)) for (const s of l.split(/(?<=[.?])\s/)) {
    if (!/great stone|'s stone|\bCairn\b/.test(s)) continue;
    assert.doesNotMatch(s, /\bhand\b|\bhollow\b|lines? leave/i, `${id}: ${s}`);
  }
});

// A fall costs a share of the lees carried (onDeath) and rises at 60 of a hundred (respawn in src/sim/stats.ts); hunger
// is only ever raised there, to 10 at the least, so nobody rises hungrier than they fell.
test('a fall never leaves the body hungrier, and no line says it does', () => {
  for (const h of [0, 4, 10, 15, 20]) {
    const st = new PlayerStats();
    st.hunger = h; st.dead = true; st.respawn();
    assert.ok(st.hunger >= h, `hunger ${h} rose at ${st.hunger}`);
    assert.ok(st.hp < st.maxHp);
  }
  for (const id of ['codex.seen:ground:way']) for (const l of lines(id)) assert.doesNotMatch(l, /hung|starv|belly|famish|empty/i, `${id}: ${l}`);
});

// The shore is open ground: a kind whose surface rule names no country, or names the shore, comes up on it (trySpawn), and
// a water rule names no country at all.
test('the line on the shore names every kind that comes up on it or in the water beside it, and says none is absent', () => {
  const on = (where: string, time: string): string[] => [...MOBS.values()].filter((d) => d.spawn?.some((s) => s.dim === 0 && s.where === where
    && (s.time === time || s.time === 'any') && !s.flag && !s.event && (!s.biomes || s.biomes.includes('beach')))).map((d) => d.name);
  const night = on('surface', 'night'), water = on('water', 'day');
  assert.ok(night.length && water.length);
  // what the line does say is absent: no animal comes up on the shore at any hour
  assert.deepEqual([...on('surface', 'day'), ...night].filter((n) => !MOB_LIST.find((d) => d.name === n)!.hostile), []);
  for (const l of lines('codex.seen:country:beach')) {
    for (const n of [...night, ...water]) assert.match(l, new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`, 'u'), `${n}: ${l}`);
    assert.doesNotMatch(l, /no (creature|feeder)|nothing (is|lives|comes)/i, l);
  }
});

// What forms on a totem differs only in its look, its speed and the blow of its totem head: the rest is the one 'minion'
// case of src/sim/mobs.ts for all nine (no harm taken, through rock, back to the bearer past 40, a touch every 0.55 s,
// a feeder within 18 and let go past 24, a ring over the head) and the one count of the hand in attack().
const SHARED: [string, RegExp][] = [
  ['no harm', /\bhurt\b|pass through|blows from feeders/i], ['back at once', /beside (its|the) bearer again|strides? behind/i],
  ['through rock', /\brock\b|\bwalls?\b/i], ['touch', /\bthrow\b|touch/i], ['hunt', /eighteen|within .* strides/i], ['let go', /twenty-four|lets it go/i],
  ['ring', /circles|above the bearer/i], ['hand', /at a time|one hand/i],
];
const ALL = /every kind that forms on a totem|all the kinds that form on a totem|as they all do|whatever its kind|any other kind that forms on a totem|one of the kinds that form on a totem/i;
test('no habit of a kind that forms on a totem gives it as its own what all nine do, and its speed is told true', () => {
  const src = readFileSync('src/sim/mobs.ts', 'utf8');
  assert.match(src, /if \(!m\.active \|\| m\.def\.ai === 'minion'\) return;/);
  assert.match(src, /m\.noclip = d\.ai === 'minion'/);
  assert.match(src, /if \(el > 40\) \{ m\.x = p\.x;/);
  assert.match(src, /m\.atkCd = 0\.55;/);
  const speed = new Map(NINE.map((k) => [MOBS.get(k)!.name, MOBS.get(k)!.speed]));
  const sp = [...speed.values()];
  for (const k of NINE) for (const l of lines('beast.habit:' + k)) {
    for (const [what, re] of SHARED) if (re.test(l)) assert.match(l, ALL, `${k} tells ${what} as its own: ${l}`);
    const own = MOBS.get(k)!.speed, by = (n: string): number => { assert.ok(speed.has(n), `${k}: ${n}`); return speed.get(n)!; };
    if (/slowest/.test(l)) assert.equal(own, Math.min(...sp), l);
    if (/faster than any other/.test(l)) assert.equal(own, Math.max(...sp), l);
    for (const m of l.matchAll(/(?<!as )faster than (?:an? )?(\p{Lu}[\p{L}]*)/gu)) assert.ok(own > by(m[1]), l);
    for (const m of l.matchAll(/as fast as (?:an? )?(\p{Lu}[\p{L}]*)/gu)) assert.equal(own, by(m[1]), l);
    for (const m of l.matchAll(/Only (\p{Lu}[\p{L}]*) is faster/gu)) assert.deepEqual(sp.filter((s) => s > own), [by(m[1])], l);
  }
});

// Kāru stocks the Long Glove on boss:2 alone and is housed on craft:tinker_bench alone, while Kammār comes only on
// craft:anvil (src/data/npcs.ts): a crew can have the glove on Kāru's table and no smith, so no line of his ties the
// glove to the smith.
test('no line of Kāru ties the Long Glove to the smith', () => {
  const tinker = NPCS.find((n) => n.key === 'tinker')!, smith = NPCS.find((n) => n.key === 'smith')!;
  assert.deepEqual(tinker.goods.find((g) => g[0] === 'reach_gauntlet')!.slice(3), ['boss:2']);
  assert.deepEqual([tinker.need.flag, smith.need.flag], ['craft:tinker_bench', 'craft:anvil']);
  const said = textIds().filter((k) => (k.startsWith('folk.') && k.endsWith(':tinker')) || k.startsWith('folk.stage:tinker.')).flatMap((k) => lines(k));
  assert.ok(said.length > 20);
  for (const l of said) assert.doesNotMatch(l, /Kammār|smith/, l);
});

// Lines a reader found built for effect (plan H: no saying, no set-up knocked down, no closer that states a moral, no
// ending on an image), and lines that gave a power or a habit play does not show: Kāru reads no store off a piece, and
// a feeder goes into water after a player like anywhere else (src/sim/mobs.ts has no rule of water for it).
test('the lines found built for effect or for a power play does not show say plain things', () => {
  const found: [string, RegExp][] = [
    ['folk.leave:runescribe', /is no \w+ for|no seat/i], ['folk.night:deserter', /walls I was sent|nobody taught/i],
    ['codex.read:people:householders', /hunting falls to us|holding to them/i],
    ['folk.housed:tinker', /which store it came from|skill that nobody has|nobody has now/i],
    ['beast.once:glimmerfin', /edge of the water|stopped there|round our legs/i],
  ];
  for (const [id, re] of found) for (const l of lines(id)) assert.doesNotMatch(l, re, `${id}: ${l}`);
  assert.doesNotMatch(readFileSync('src/sim/mobs.ts', 'utf8'), /hostile[^\n]*T_LIQUID|T_LIQUID[^\n]*hostile/);
  // what Kāru says a piece of his does, it does
  const goods = new Set(NPCS.find((n) => n.key === 'tinker')!.goods.map((g) => g[0]));
  const does: [string, string, RegExp][] = [['magnet_shell', 'pickup', /further/], ['lucky_coin', 'luck', /takes more/], ['strider_boots', 'speed', /faster/], ['spring_anklet', 'jump', /higher/]];
  for (const l of lines('folk.housed:tinker')) for (const [k, stat, re] of does) {
    if (!l.includes(item(k).name)) continue;
    assert.ok(goods.has(k), `${k}: ${l}`);
    assert.match(l, re, l);
    assert.ok(((item(k).stats as Record<string, number>)[stat] ?? 0) > 0, `${k} has ${stat}: ${l}`);
  }
});

// Plan H.3: a piece's tooltip says what it is made of, where that was and what it does. A reader found tooltips that
// carry another fact of the ground in its place: a bed, a ward, a march, the hours of a place or a great feeder, what
// a feeder eats, what the sand country says of a furnace. Only the Barbed Arrow may name the Nihirakka it is found in.
test('no tooltip of a piece carries a fact of the ground that is not about the piece', () => {
  const off = /\bbeds?\b|\bwards?\b|held place|householder|\bpacks?\b|\bmarch(es)?\b|\bhour\b|dawn|\bnight\b|daylight|Nihirakka|Chandasāvak|Cairn Key|\bdraws\b|geodes|\bTama\b|Sagāl|\bSakal\b|Asikavak|cavern roof|burrower|Island crystal is pale|calls the gem|to spare|more than they use/i;
  const ids = textIds().filter((k) => k.startsWith('gear.desc:') && k !== 'gear.desc:barbed_arrow');
  assert.ok(ids.length > 170);
  for (const id of ids) for (const l of lines(id)) assert.doesNotMatch(l, off, `${id}: ${l}`);
  // a Jalit bow's arrows: Kammār sells them on boss:2 alone
  assert.deepEqual(NPCS.find((n) => n.key === 'smith')!.goods.find((g) => g[0] === 'ember_arrow')!.slice(3), ['boss:2']);
});
