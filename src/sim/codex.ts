// What the crew knows (plan D): the host opens each step of the bestiary and the codex once, for the whole crew, as the
// shared flag `cx:<subject>.<step>`. Flags are saved with the world, sent in `welcome` and to everyone when added, so a
// late joiner and a restart have every step already open. The counts of kills (`shared.kills`), and what the running moon
// or march has shown (`shared.moonRan`, `shared.march`), are saved and never sent.
// What a step waits on is either a flag (read once a second) or an event the rest of the sim reports here.
import { BIOMES } from '../data/biomes';
import { B, BLOCKS, T_LIQUID } from '../data/blocks';
import { SUBJECT, SUBJECTS, type Step, cxFlag } from '../data/codex';
import { ITEMS, TIERS, item, matches } from '../data/items';
import { hashInt, mulberry32 } from '../core/noise';
import { BOSSES } from '../data/mobs';
import { NPCS } from '../data/npcs';
import { tx } from '../core/text';
import { STRUCTS, dungeonRooms, houseAt, locate, panClean, regionsNear, sightNear, structAt, summitColumn, treeFloorRise, villageHouses } from '../world/gen/structures';
import type { Mob } from './mobs';
import { perCreature } from './percreature';
import { newRayHit, raycast } from './physics';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

/** The subjects whose `sand` step is opened by a sand notch: their stores at notch 3, their telling of the stones at 5. */
const SAND_NOTCH: Record<string, string> = { 'site:sand_store': 'notch:s.3', 'people:sand': 'notch:s.5' };

/** Feeders that come in packs or attack: their habit opens at 12 kills. The two that come only beside the eight: 3. */
const PACK = new Set(['gloomshade', 'thornling', 'gelcap', 'cave_skitter', 'stonegnawer', 'sporeling', 'moonspawn']);
const BESIDE_EIGHT = new Set(['sproutling', 'dune_mite']);
/** The five ordinary animals: no feeders and no people. */
export const ANIMALS = new Set(['woolback', 'gobblet', 'burrowhog', 'dune_skipper', 'glimmerfin']);
/** The three sand-country fighters are people (rule 12): nobody counts their dead. */
export const PEOPLE = new Set(['ashen_raider', 'ashen_hexer', 'siege_brute']);
/** The feeders' own bodies among their drops (D.4 `matter:remains`). */
const RAW_REMAINS = ['shade_essence', 'spore_sac', 'moth_dust', 'shard', 'rift_scale', 'moon_sliver', 'thorn', 'gel', 'chitin', 'frost_fang', 'rust_core'];
/** A drop of a kind opens its `once` when a player picks it up: the item, and the kind it came off. */
const DROP_ONCE: [kind: string, items: string[]][] = [
  ['rustbound', ['barbed_arrow', 'iron_bar']], ['sporeling', ['glowshroom']], ['glowmaw', ['noctrium_ore']], ['shardling', ['prismite_ore']],
  ['aether_wisp', ['rift_scale']], ['ashen_hexer', ['mana_crystal']],
];
/** The loot tables of the old chests, by the site that sets each (D.4 *old chest*). */
const CHEST_SITE: Record<string, string> = { ruin: 'ruin', dungeon: 'dungeon', hollow: 'cache1', rift: 'cache2', shaft: 'shaft' };
/** Countries whose `read` waits on a site of A being seen. */
const COUNTRY_SITE: Record<string, string> = { ocean: 'crossing', beach: 'pan', plains: 'fold', bloomvale: 'lone_tree', tundra: 'prints', desert: 'fire_ring', savanna: 'burned_hearths',
  jungle: 'tree_floor', crags: 'quarry', peaks: 'column', hollows: 'lamp_row', rift_shards: 'stump' };
/** Who gives a subject's `born` (D.4): a townsperson's key, `any` for any householder, or the householder housed first. */
const BORN: Record<string, string> = {
  'place:0': 'wayfinder', 'place:1': 'any', 'site:village': 'wayfinder', 'site:ruin': 'wayfinder', 'site:dungeon': 'smith', 'site:arena1': 'wayfinder', 'site:arena2': 'wayfinder',
  'site:arena8': 'wayfinder', 'site:arena7': 'wayfinder', 'site:burned_hearths': 'wayfinder', 'site:fire_ring': 'provisioner', 'site:hearth': 'runescribe',
  'material:lumenite': 'runescribe', 'material:cinder': 'smith', 'material:umbrite': 'smith', 'matter:lees': 'provisioner', 'matter:crystal': 'runescribe',
  'matter:remains': 'beastcaller', 'matter:great_remains': 'apothecary', 'people:sand': 'wayfinder', 'old:made_bait': 'wayfinder', 'old:old_bed': 'any',
  'old:recall_stone': 'runescribe', 'ground:way': 'any', 'ground:moon': 'wayfinder', 'ground:ward': 'first', 'ground:hosts': 'wayfinder', 'ground:mouth': 'any',
};
/** Seconds a player stands in a country before its `seen` opens. */
const COUNTRY_T = 10;
const SIGHT_R = 16;
const BAITS = new Set([...ITEMS.values()].filter((d) => d.use?.startsWith('summon')).map((d) => d.key));
const ray = newRayHit();
/** The block light each gloomshade last stood in. */
const lit = perCreature(new WeakMap<Mob, number>());
/** The stacks an old chest's roll made, while they lie in the chest's slots, by the site of the chest (D.4). Host only. */
export const OLD = new WeakMap<object, string>();

/** No opaque block lies between a player's eye and the middle of the body at (x, y, z). */
export function inSight(realm: Realm, p: SimPlayer, x: number, y: number, z: number): boolean {
  const b = p.body, ox = b.x, oy = b.y + b.eye, oz = b.z, dx = x - ox, dy = y - oy, dz = z - oz, l = Math.hypot(dx, dy, dz) || 1;
  raycast(realm, ox, oy, oz, dx / l, dy / l, dz / l, l, ray, false, true);
  return !ray.hit;
}
/** The chest of the dungeon at `o`: the middle of its last room, at the floor. */
function dungeonChest(o: [number, number, number], rx: number, rz: number, salt: number, seed: number, x: number, y: number, z: number): boolean {
  const rooms = dungeonRooms(o[0], o[2], mulberry32(hashInt(rx, salt, rz, seed))), m = rooms[rooms.length - 1];
  return m[0] === x && o[1] === y && m[1] === z;
}
const near = (p: SimPlayer, x: number, y: number, z: number, r: number): boolean => Math.hypot(p.body.x - x, p.body.y - y, p.body.z - z) <= r;

/** The named old things of step 5 (docs/rpg/DESIGN.md 0.9, 4.2). */
const OLD_FINDS: readonly string[] = ['hunter_harness', 'long_pike', 'stone_staff', 'flier_net', 'lees_jar'];
export class CodexSim {
  /** Subjects whose `read` evidence has been met while their `seen` was still closed. Kept in memory only. */
  private met = new Set<string>();
  /** Per player: the country stood in and for how long. */
  private stand = new WeakMap<SimPlayer, { b: number; dim: number; t: number }>();
  /** The countries opened at this look, so that every player who stood their tenth second in one at it gets its line. */
  private entered = new Set<string>();
  /** The day of the clock at the last tick. */
  private day: number;
  /** The block light at the feet of each gloomshade at the last step. */
  /** A second player has come into the world since the last tick. */
  private two = false;

  constructor(private sim: Sim) { this.day = Math.floor(sim.shared.clock); }

  private get kills(): Record<string, number> { return (this.sim.shared.kills ??= {}); }
  /** A moon ran since the last dawn (`shared.moonRan`, saved and never sent, absent when false). */
  private get moonRan(): boolean { return !!this.sim.shared.moonRan; }
  private set moonRan(on: boolean) { if (on) this.sim.shared.moonRan = true; else delete this.sim.shared.moonRan; }
  /** The kinds of sand-country fighter seen on the march now running (`shared.march`, saved and never sent). */
  private marchSeen(k: string): boolean { return !!this.sim.shared.march?.includes(k); }
  has(subject: string, step: Step): boolean { return this.sim.flags.has(cxFlag(subject, step)); }
  /** Open a step for the crew, once. Everyone online is told the subject's name. */
  open(subject: string, step: Step): boolean {
    const sim = this.sim, f = cxFlag(subject, step), s = SUBJECT.get(subject);
    if (sim.flags.has(f) || !s || !s.steps.includes(step)) return false;
    sim.addFlag(f);
    sim.sink.emit({ all: true }, ['t', tx('toast:codex_new', { subject: s.name }), '#d8c8a0']);
    return true;
  }
  /** The evidence of a subject's `read` is met: it opens now, or once its `seen` does. */
  evidence(subject: string): void {
    const s = SUBJECT.get(subject);
    if (!s || this.has(subject, 'read')) return;
    if (!s.steps.includes('seen') || this.has(subject, 'seen')) this.open(subject, 'read');
    else this.met.add(subject);
  }
  private housed(who: string): boolean {
    const f = this.sim.flags;
    if (who === 'any') return NPCS.some((n) => n.key !== 'deserter' && f.has('npc:' + n.key));
    if (who === 'first') { const h = this.sim.shared.homes.find((q) => q.npc && q.npc !== 'deserter'); return !!h; }
    return f.has('npc:' + who);
  }

  // ---- once a second ----
  tick(): void {
    const sim = this.sim, f = sim.flags, s = sim.shared;
    if (sim.players.size) this.open('place:0', 'seen');
    if (this.two) { this.two = false; this.evidence('people:peopls'); this.open('ground:mouth', 'seen'); }
    if (f.has('dim:1')) this.open('place:1', 'seen');
    if (f.has('dim:2')) this.open('place:2', 'seen');
    if (f.has('craft:arrow')) this.open('gobblet', 'once');
    if (f.has('had:idol')) this.open('gelcap', 'once');
    if (f.has('had:kite')) this.open('umbral_moth', 'once');
    if (f.has('npc:wayfinder')) { this.open('people:householders', 'seen'); this.open('ground:ward', 'seen'); }
    if (NPCS.filter((n) => n.key !== 'deserter' && f.has('npc:' + n.key)).length >= 2) this.evidence('people:householders');
    if (f.has('boss:1')) { this.open('matter:great_remains', 'seen'); this.open('ground:hosts', 'seen'); }
    if (f.has('boss:2')) this.evidence('matter:gold');
    if ([1, 2, 3, 4, 5, 6, 7, 8].filter((n) => f.has('boss:' + n)).length >= 2) this.evidence('ground:hosts');
    if (this.has('site:fire_ring', 'seen')) this.open('people:sand', 'seen');
    if (f.has('dim:2')) this.evidence('country:bloomvale');
    for (const c in COUNTRY_SITE) if (this.has('site:' + COUNTRY_SITE[c], 'seen')) this.evidence('country:' + c);
    if (sim.isNight()) this.open('ground:moon', 'seen');
    // the eight
    for (const m of BOSSES) {
      const n = m.boss!.n, k = m.key;
      if (!f.has('boss:' + n)) continue;
      this.open(k, 'kill');
      // the stone's first kill is the evidence of its floor's read
      this.evidence('site:arena' + n);
      if (f.has('npc:wayfinder')) this.open(k, 'said');
      // householder notch 3: what householders saw that killing let loose (docs/rpg/DESIGN.md 0.9, 6.2)
      if (f.has('notch:h.3')) this.open(k, 'born');
      if ((this.kills[k] ?? 0) >= 3) this.open(k, 'habit');
      // a world saved before the day of a kill was kept holds the kill with no day: its eight nights count from now
      if (n >= 4 && ![...f].some((x) => x.startsWith('bossday:' + n + ':'))) sim.addFlag('bossday:' + n + ':' + Math.floor(s.clock));
      if (n >= 4 && !this.has(k, 'loss')) for (const x of f) if (x.startsWith('bossday:' + n + ':') && s.clock >= +x.split(':')[2] + 8) this.open(k, 'loss');
    }
    if (s.events.a === 'moon') this.moonRan = true;
    const day = Math.floor(s.clock);
    if (day > this.day) { if (this.moonRan && f.has('boss:3')) this.open('b_warden', 'loss'); this.moonRan = s.events.a === 'moon'; }
    this.day = day;
    // read, born and sand
    if (this.has('people:peopls', 'read')) { if (this.housed('any')) this.open('people:peopls', 'born'); if (f.has('npc:deserter')) this.open('people:peopls', 'sand'); }
    for (const sub of SUBJECTS) {
      if (sub.list !== 'codex' || !this.has(sub.key, 'seen')) continue;
      if (sub.steps.includes('born') && !this.has(sub.key, 'born') && this.housed(BORN[sub.key] ?? 'any')) this.open(sub.key, 'born');
      if (sub.steps.includes('sand') && !SAND_NOTCH[sub.key] && f.has('npc:deserter')) this.open(sub.key, 'sand');
    }
    // the two sand steps the fire people tell at a notch, not the Deserter (docs/rpg/DESIGN.md 0.9, 6.2)
    for (const k in SAND_NOTCH) if (f.has(SAND_NOTCH[k])) this.open(k, 'sand');
    this.entered.clear();
    for (const p of sim.players.values()) if (p.online && active(p)) this.player(p);
    for (const k of this.met) if (this.has(k, 'seen')) { this.open(k, 'read'); this.met.delete(k); }
  }
  private player(p: SimPlayer): void {
    const sim = this.sim, realm = sim.realms[p.dim], b = p.body;
    // the country stood in
    const bio = realm.biomeAt(Math.floor(b.x), Math.floor(b.z)), st = this.stand.get(p);
    if (!st || st.b !== bio || st.dim !== p.dim) this.stand.set(p, { b: bio, dim: p.dim, t: 1 });
    else if (++st.t >= COUNTRY_T && BIOMES[bio]) {
      const key = BIOMES[bio].key;
      if (this.open('country:' + key, 'seen')) this.entered.add(key);
      if (this.entered.has(key)) sim.sink.emit({ p: p.slot }, ['n', BIOMES[bio].name, tx('country.enter:' + key), '#d8c8a0']);
    }
    this.pack(p);
    this.look(p, realm);
    if (p.dim !== 0) return;
    const cl = sim.climate, fx = Math.floor(b.x), fy = Math.floor(b.y), fz = Math.floor(b.z);
    if (!this.has('site:village', 'read') && this.has('site:village', 'seen')) { const h = houseAt(b.x, b.y, b.z, sim.seed, cl, sim.gen); if (h && h.h.bed) this.evidence('site:village'); }
    if (!this.has('matter:salt', 'seen')) { const t = STRUCTS.find((q) => q.key === 'pan'); const h = t && sightNear(t, b.x, b.y, b.z, sim.seed, cl, sim.gen); if (h && panClean(h.o[0], h.o[2], sim.seed, cl, sim.gen)) this.open('matter:salt', 'seen'); }
    if (['forest', 'palewood', 'taiga'].some((c) => !this.has('country:' + c, 'read'))) {
      const t = STRUCTS.find((q) => q.key === 'village'), h = t && t.sight && sightNear(t, b.x, b.y, b.z, sim.seed, cl, sim.gen);
      if (h) { const k = BIOMES[cl.biomeAt(h.o[0], h.o[2])]?.key; if (k === 'forest' || k === 'palewood' || k === 'taiga') this.evidence('country:' + k); }
    }
    if (sim.flags.has('boss:8') && realm.getBlock(fx, fy - 1, fz) === B.cairn_base) this.open('b_sovereign', 'once');
    if (!this.has('ground:floor', 'read') && realm.getBlock(fx, fy - 1, fz) === B.bedrock) {
      const t = STRUCTS.find((q) => q.key === 'shaft'), o = t && locate('shaft', b.x, b.z, sim.seed, cl, sim.gen);
      if (o && fx - o[0] >= 0 && fx - o[0] <= 1 && fz - o[2] >= 0 && fz - o[2] <= 1) this.evidence('ground:floor');
    }
  }
  /** What a player carries: pack, hot bar and worn slots. */
  private pack(p: SimPlayer): void {
    const inv = p.inv, keys = new Set<string>();
    for (const l of [inv.slots, inv.armor, inv.acc]) for (const s of l) if (s) keys.add(s.k);
    if (!keys.size) return;
    TIERS.forEach((t, ti) => { if (!this.has('material:' + t.key, 'seen')) for (const k of keys) if (matches(t.mat, k) || item(k).tier === ti) { this.open('material:' + t.key, 'seen'); break; } });
    if (keys.has('gold_bar')) this.open('matter:gold', 'seen');
    if (keys.has('mana_crystal')) this.open('matter:crystal', 'seen');
    if (RAW_REMAINS.some((k) => keys.has(k))) this.open('matter:remains', 'seen');
    for (const k of ['cutter_saw', 'ward_core', 'pot_crystal', 'recall_stone']) if (keys.has(k)) this.open('old:' + k, 'seen');
    if (keys.has('ash_token')) { this.open('old:token', 'seen'); this.evidence('people:sand'); }
    if (keys.has('bog_pearl')) this.evidence('country:swamp');
    if (keys.has('skyfruit')) this.evidence('country:rift');
    if (keys.has('ward_core')) { this.evidence('site:hearth'); this.evidence('ground:floor'); }
    if (keys.has('pot_crystal')) this.crystalRead();
  }
  private crystalRead(): void { if (this.has('old:pot_crystal', 'seen') && this.sim.flags.has('cx:matter:crystal.broken')) this.evidence('matter:crystal'); }
  /** A kind first in a player's sight: within 16 strides of the eye and no opaque block between. */
  private firstSight(p: SimPlayer, realm: Realm): void {
    const mobs = realm.mobs, b = p.body;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || m.def.ai === 'npc' || m.def.ai === 'boss' || m.def.ai === 'minion') continue;
      const march = this.marchUnseen(m);
      if (!march && this.has(m.def.key, 'sight')) continue;
      const cy = m.y + m.h * 0.5;
      if (Math.hypot(m.x - b.x, cy - b.y - b.eye, m.z - b.z) <= SIGHT_R && inSight(realm, p, m.x, cy, m.z)) { this.open(m.def.key, 'sight'); if (march) (this.sim.shared.march ??= []).push(m.def.key); }
    }
  }
  /** A fighter of the running march whose kind nobody has seen on it yet. */
  private marchUnseen(m: Mob): boolean { return this.sim.shared.events.a === 'ashen' && m.event && PEOPLE.has(m.def.key) && !this.marchSeen(m.def.key); }
  /** The creatures in a player's sight: within 16 strides of the eye and no opaque block between. */
  private look(p: SimPlayer, realm: Realm): void {
    const mobs = realm.mobs, b = p.body, sim = this.sim, night = sim.isNight();
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || m.def.ai === 'npc' || m.def.ai === 'boss' || m.def.ai === 'minion') continue;
      const k = m.def.key, cy = m.y + m.h * 0.5, d = Math.hypot(m.x - b.x, cy - b.y - b.eye, m.z - b.z);
      if (d > 24) continue;
      const march = this.marchUnseen(m);
      const want = !this.has(k, 'sight') || march || (!this.has(k, 'once') && (k === 'woolback' || k === 'burrowhog' || k === 'dune_skipper' || k === 'frost_stalker' || k === 'rift_ray'));
      if (!want || !inSight(realm, p, m.x, cy, m.z)) continue;
      if (d <= SIGHT_R) { this.open(k, 'sight'); if (march) (sim.shared.march ??= []).push(k); }
      const fx = Math.floor(m.x), fy = Math.floor(m.y), fz = Math.floor(m.z), bio = BIOMES[realm.biomeAt(fx, fz)]?.key;
      if (k === 'frost_stalker' && !night) this.open(k, 'once');
      if (d > SIGHT_R || realm.dim !== 0 && k !== 'rift_ray') continue;
      if (k === 'woolback' && this.nearWell(m.x, m.z, 20)) this.open(k, 'once');
      if (k === 'burrowhog' && (bio === 'tundra' || bio === 'peaks')) { const u = realm.getBlock(fx, fy - 1, fz); if (u === B.snow || u === B.snowy_grass || realm.getBlock(fx, fy, fz) === B.snow) this.open(k, 'once'); }
      if (k === 'dune_skipper' && bio === 'desert' && !sim.flags.has('boss:2')) this.open(k, 'once');
      if (k === 'rift_ray' && m.y <= b.y - 6) this.open(k, 'once');
    }
    // the fish: a player in water with a feeder after it close by
    if (!this.has('glimmerfin', 'once') && b.inWater) for (let i = 0; i < mobs.hi; i++) { const m = mobs.list[i]; if (m.active && m.def.hostile && m.tp === p && near(p, m.x, m.y, m.z, 10)) { this.open('glimmerfin', 'once'); break; } }
    // by day, so that the line can say the coal of the sand at night is out at any hour beside molten rock
    if (!night && !this.has('cinder_wisp', 'once')) for (let i = 0; i < mobs.hi; i++) { const m = mobs.list[i]; if (m.active && m.def.key === 'cinder_wisp' && near(p, m.x, m.y, m.z, 20) && this.lavaNear(realm, m.x, m.y, m.z, 8)) { this.open('cinder_wisp', 'once'); break; } }
  }
  private lavaNear(realm: Realm, x: number, y: number, z: number, r: number): boolean {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy + dz * dz <= r * r && T_LIQUID[realm.getBlock(fx + dx, fy + dy, fz + dz)] === 2) return true;
    return false;
  }
  /** A village well within `r` strides: the well stands at the village's origin. */
  private nearWell(x: number, z: number, r: number): boolean {
    const sim = this.sim, o = locate('village', x, z, sim.seed, sim.climate, sim.gen);
    return !!o && Math.hypot(o[0] + 0.5 - x, o[2] + 0.5 - z) <= r;
  }
  /** The inventory revision of each player at the last look at its pack. */
  private rev = new WeakMap<SimPlayer, number>();
  /** Once a step: a first sight, a pack that changed, and a gloomshade that walks from the dark into light (`ground:light`
   *  read). A sight or a find is looked for at every step, so that what opens does not hang on where in the second it fell. */
  step(): void {
    for (const p of this.sim.players.values()) {
      if (!p.online || !active(p)) continue;
      if (this.rev.get(p) !== p.inv.rev) { this.rev.set(p, p.inv.rev); this.pack(p); }
      this.firstSight(p, this.sim.realms[p.dim]);
    }
    if (this.has('ground:light', 'read') || !this.has('ground:light', 'seen')) return;
    for (const realm of this.sim.realms) {
      if (!realm.players.length) continue;
      const mobs = realm.mobs;
      for (let i = 0; i < mobs.hi; i++) {
        const m = mobs.list[i];
        if (!m.active || m.def.key !== 'gloomshade') continue;
        const l = realm.light.block(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z)), was = lit.get(m);
        lit.set(m, l);
        if (was !== 0 || l < 1) continue;
        for (const p of realm.players) if (active(p) && near(p, m.x, m.y, m.z, SIGHT_R) && inSight(realm, p, m.x, m.y + m.h * 0.5, m.z)) { this.evidence('ground:light'); return; }
      }
    }
  }

  // ---- what the rest of the sim reports ----
  /** A creature died. `by`: the player whose harm killed it; `via`: the small feeder of a totem that struck the blow. */
  killed(realm: Realm, m: Mob, by: SimPlayer | null, via: Mob | null): void {
    const sim = this.sim, k = m.def.key, ev = sim.shared.events, kills = this.kills;
    if (!by) return;
    if (m.def.ai === 'npc') return;
    if (via) this.open(via.def.key, 'kill');
    if (m.boss) {
      kills[k] = (kills[k] ?? 0) + 1;
      if (k === 'b_warden' && this.broughtUp(realm, m, 'gloomshade')) this.open(k, 'once');
      return;
    }
    this.open(k, 'kill');
    if (!PEOPLE.has(k)) {
      kills[k] = (kills[k] ?? 0) + 1;
      const need = ANIMALS.has(k) ? 6 : PACK.has(k) ? 12 : BESIDE_EIGHT.has(k) ? 3 : 6;
      if (kills[k] >= need) this.open(k, 'habit');
      if (via && m.def.hostile) { const v = via.def.key; kills[v] = (kills[v] ?? 0) + 1; if (kills[v] >= 10) this.open(v, 'habit'); }
    }
    if (ANIMALS.has(k)) this.evidence('matter:lees');
    const fx = Math.floor(m.x), fy = Math.floor(m.y), fz = Math.floor(m.z);
    if ((k === 'thornling' || k === 'ashen_raider') && ev.a === 'raid') this.open(k, 'once');
    if (k === 'stonegnawer' && this.nestNear(realm, m.x, m.y, m.z, 12, ['stonegnawer', 'rustbound'])) this.open(k, 'once');
    if (k === 'mycelid_knight' && this.nestNear(realm, m.x, m.y, m.z, 12, ['mycelid_knight'])) this.open(k, 'once');
    if (k === 'cave_skitter' && realm.dim === 0 && realm.getBlock(fx, fy - 1, fz) === B.mycel) this.open(k, 'once');
    if (k === 'crag_bat' && realm.dim === 0 && sim.isNight() && realm.light.sky(fx, fy, fz) >= 15) { const bio = BIOMES[realm.biomeAt(fx, fz)]?.key; if (bio === 'crags' || bio === 'peaks') this.open(k, 'once'); }
  }
  /** The first coin a kill paid. */
  paid(): void { this.open('matter:lees', 'seen'); }
  private nestNear(realm: Realm, x: number, y: number, z: number, r: number, kinds: string[]): boolean {
    const x0 = Math.floor(x - r) >> 4, x1 = Math.floor(x + r) >> 4, z0 = Math.floor(z - r) >> 4, z1 = Math.floor(z + r) >> 4;
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const l = realm.store.chunkEnts(cx, cz);
      if (l) for (const e of l) if (e.kind === 'nest' && kinds.includes(e.data.mob) && Math.hypot(e.x + 0.5 - x, e.y + 0.5 - y, e.z + 0.5 - z) <= r) return true;
    }
    return false;
  }
  /** A creature of `key` that the great feeder `m` brought up in this fight is still active. */
  broughtUp(realm: Realm, m: Mob, key: string): boolean { return realm.mobs.count((q) => q.of === m.id && q.def.key === key) > 0; }
  /** The sun undid a creature. */
  undone(realm: Realm, m: Mob): void {
    const k = m.def.key, by = realm.players.some((p) => active(p) && near(p, m.x, m.y, m.z, 32));
    if ((k === 'gloomshade' && m.nest && by) || (k === 'moonspawn' && by) || k === 'lunar_howler') this.open(k, 'once');
  }
  /** A player picked up a drop: `src` is the kind it came off, `old` the site of the old chest whose roll made it. */
  pickup(p: SimPlayer, k: string, src: string | null, old: string | null): void {
    if (k === 'bog_pearl') this.open('bog_lurker', 'once');
    // docs/rpg/DESIGN.md 4.2: each named old thing opens its subject on its first pickup, off the ground here and out of a
    // chest in `taken` (the subject stands once part 4's item does)
    if (OLD_FINDS.includes(k)) this.open('old:' + k, 'seen');
    if (src) for (const [kind, items] of DROP_ONCE) if (src === kind && items.includes(k)) this.open(kind, 'once');
    if (old) this.taken(p, k, old);
  }
  /** A stack an old chest's roll made went into a player's pack. */
  taken(_p: SimPlayer, k: string, site: string): void {
    if (OLD_FINDS.includes(k)) this.open('old:' + k, 'seen');
    if (BAITS.has(k)) {
      // the kind of the first is kept as a flag no step is named for, so that a second kind is known across a restart
      if (this.open('old:made_bait', 'seen')) this.sim.addFlag('cx:old:made_bait.first:' + k);
      else if (!this.sim.flags.has('cx:old:made_bait.first:' + k)) this.evidence('old:made_bait');
    }
    if (site === 'dungeon' && (BAITS.has(k) || k === 'recall_stone')) this.evidence('site:dungeon');
  }
  /** A player opened an old chest of `site`. */
  chestOpened(site: string): void { if (site === 'ruin' || site === 'cache1' || site === 'cache2' || site === 'shaft') this.evidence('site:' + site); }
  /** The site of the old chest at a cell: the loot table its build gave it, while it is unrolled, or where the builds put one. */
  oldChest(realm: Realm, x: number, y: number, z: number, loot: string | null): string | null {
    if (loot) return CHEST_SITE[loot] ?? null;
    const sim = this.sim, cl = realm.dim === 0 ? sim.climate : null;
    for (const key of ['ruin', 'dungeon', 'cache1', 'cache2', 'shaft']) {
      const t = STRUCTS.find((q) => q.key === key);
      if (!t || t.dim !== realm.dim) continue;
      let hit = false;
      regionsNear(t, x, z, 32, (rx, rz) => {
        const o = structAt(t, rx, rz, sim.seed, cl, sim.gen);
        if (!o) return false;
        const at = key === 'ruin' ? [o[0] - 2, o[1] + 1, o[2] - 2] : key === 'cache1' ? o : key === 'cache2' ? [o[0], o[1] + 1, o[2]] : null;
        hit = at ? at[0] === x && at[1] === y && at[2] === z : key === 'shaft' ? o[0] === x && o[2] === z : false;
        if (key === 'dungeon') hit = dungeonChest(o, rx, rz, t.salt, sim.seed, x, y, z);
        return hit;
      });
      if (hit) return key;
    }
    return null;
  }
  /** A player broke the block `id` at a cell. `dropped`: the items its harvest gave. */
  broke(p: SimPlayer, x: number, y: number, z: number, id: number, dropped: string[]): void {
    const sim = this.sim, realm = sim.realms[p.dim], key = BLOCKS[id].key, held = p.inv.held(), tool = held ? item(held.k).tool : undefined;
    if (p.dim === 0) {
      if (id === B.wardstone && this.hearthCell(x, y, z)) this.open('site:hearth', 'seen');
      if (id === B.salt_crust) this.evidence('site:pan');
      if (id === B.star_leaves) this.evidence('site:lone_tree');
      if (id === B.rough_block) this.evidence('site:quarry');
      if (id === B.ash_glass && dropped.includes('ash_token')) this.evidence('site:fire_ring');
      if (id === B.lantern || id === B.bedroll) { const t = this.treeFloorCell(x, y, z); if (t && (id === B.bedroll ? t === 2 : t === 1)) this.evidence('site:tree_floor'); }
      if (id === B.bedroll) {
        const col = this.columnBed(x, y, z), vil = this.villageBed(x, y, z), tree = this.treeFloorCell(x, y, z) === 2;
        if (col) this.evidence('site:column');
        if (vil) this.evidence('site:village');
        if (col || vil || tree) this.open('old:old_bed', 'seen');
      }
    }
    if (id === B.crystal_violet) this.evidence('country:hollows_crystal');
    if (id === B.brood_nest) this.evidence('matter:salt');
    if (id === B.crystal_cyan || id === B.crystal_violet || id === B.crystal_amber) { sim.addFlag('cx:matter:crystal.broken'); this.crystalRead(); }
    if (key.endsWith('_log') && !BLOCKS[realm.getBlock(x, y - 1, z)].key.endsWith('_log') && BLOCKS[realm.getBlock(x, y + 1, z)].key.endsWith('_log')) {
      this.evidence('ground:set');
      if (held && held.k === 'cutter_saw') this.evidence('old:cutter_saw');
    }
    if (tool && tool.kind === 'pick') {
      const power = BLOCKS[id].power ?? 0, ti = item(held!.k).tier;
      if (ti !== undefined && power > 0 && power === tool.power) this.evidence('material:' + TIERS[ti].key);
      if (ti !== undefined && TIERS[ti].key === 'eclipse' && id === B.eclipsium_ore) this.evidence('material:eclipse');
    }
  }
  /** A player's pick struck a cell of `bedrock`, which does not break. */
  struck(p: SimPlayer, x: number, z: number): void {
    const sim = this.sim, ws = sim.shared.worldSpawn;
    this.open('ground:floor', 'seen');
    if (p.dim === 1) this.evidence('place:1');
    if (p.dim === 0 && Math.hypot(x + 0.5 - ws[0], z + 0.5 - ws[1]) <= 16) this.evidence('ground:mouth');
  }
  /** A player set the block `id` at a cell. */
  placed(p: SimPlayer, x: number, y: number, z: number, id: number): void {
    const realm = this.sim.realms[p.dim];
    if (realm.getBlock(x, y - 1, z) === 0) { this.open('ground:set', 'seen'); if (p.dim === 0) this.evidence('place:0'); }
    if (id === B.torch) this.open('ground:light', 'seen');
    if (id === B.ward_core) {
      for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (realm.getBlock(x + dx, y + dy, z + dz) === B.bedrock) { this.evidence('old:ward_core'); return; }
    }
  }
  /** A player's pot crystal went into crystal at the hand. */
  jarBroken(): void { this.evidence('old:pot_crystal'); }
  /** A player went down. */
  fell(sim: Sim, p: SimPlayer): void {
    this.open('ground:way', 'seen');
    this.evidence('people:peopls');
    if (!p.bed) this.open('ground:mouth', 'seen');
    const mobs = sim.realms[p.dim].mobs;
    for (const m of mobs.list) if (m.active && m.def.ai === 'minion' && m.owner === p.id) this.open(m.def.key, 'once');
  }
  /** A player was put back on the last footing after a fall into the open air of the islands. */
  footing(): void { this.evidence('place:2'); }
  recalled(): void { this.evidence('old:recall_stone'); this.evidence('ground:way'); }
  /** A small feeder formed on a player's totem. */
  formed(m: Mob): void { this.open(m.def.key, 'sight'); this.evidence('matter:remains'); }
  /** A forge of remains took fire for the first time. */
  forgeLit(level: number): void { if (level >= 2) this.evidence('matter:great_remains'); }
  /** A player lies down to rest on the block `id`. */
  rested(id: number): void { if (id === B.bedroll) this.evidence('old:old_bed'); }
  /** An `ash_token` was spent with the Deserter. */
  tokenSpent(): void { this.evidence('old:token'); }
  /** A player came into the world: what a second one opens waits for the next tick, so that a join itself tells nobody. */
  joined(): void { if (Object.keys(this.sim.world.names).length >= 2) this.two = true; }
  /** An attack began on the living ground. */
  started(kind: 'raid' | 'moon' | 'ashen'): void {
    const f = this.sim.flags;
    if (kind === 'raid') { if (f.has('boss:1')) this.open('b_colossus', 'loss'); if (NPCS.some((n) => f.has('npc:' + n.key))) this.evidence('ground:ward'); }
    if (kind === 'ashen') { this.open('people:sand', 'seen'); if (f.has('boss:2')) this.open('b_maw', 'loss'); delete this.sim.shared.march; }
    if (kind === 'moon') this.moonRan = true;
  }
  /** An attack ended, beaten off or not. */
  ended(kind: 'raid' | 'moon' | 'ashen'): void {
    // a moon that ends ran since the last dawn, though it ended at the first step after a restart, before any tick saw it
    if (kind === 'moon') { this.evidence('ground:moon'); this.moonRan = true; }
    if (kind === 'ashen') { for (const k of this.sim.shared.march ?? []) this.open(k, 'habit'); delete this.sim.shared.march; }
  }
  /** A fighter of a march came up, after `k` of the march's `g` had. */
  marchUp(key: string, k: number, g: number): void { if (key === 'siege_brute' && k > g * 0.5) this.open('siege_brute', 'once'); }
  /** A great feeder came up at its stone. */
  bossUp(m: Mob): void { this.open(m.def.key, 'sight'); }
  /** A great feeder withdrew from its fight. */
  bossGone(realm: Realm, m: Mob): void {
    const k = m.def.key;
    if (k === 'b_colossus' && realm.mobs.count((q) => q.def.key === 'sproutling') > 0) this.open('sproutling', 'once');
    if (k === 'b_maw' && realm.mobs.count((q) => q.def.key === 'dune_mite') > 0) this.open('dune_mite', 'once');
  }
  /** The one thing seen once of a great feeder (D.3 `eight.once`), decided where it happens. */
  eightOnce(key: string): void { this.open(key, 'once'); }

  // ---- where the builds put things ----
  private hearthCell(x: number, y: number, z: number): boolean {
    const sim = this.sim, t = STRUCTS.find((q) => q.key === 'village')!;
    let hit = false;
    regionsNear(t, x, z, 40, (rx, rz) => { const v = villageHouses(rx, rz, sim.seed, sim.climate, sim.gen); hit = !!v && v.hearths && v.houses.some((h) => h.hearth[0] === x && h.hearth[1] === y && h.hearth[2] === z); return hit; });
    return hit;
  }
  private villageBed(x: number, y: number, z: number): boolean {
    const sim = this.sim, t = STRUCTS.find((q) => q.key === 'village')!;
    let hit = false;
    regionsNear(t, x, z, 40, (rx, rz) => {
      const v = villageHouses(rx, rz, sim.seed, sim.climate, sim.gen);
      hit = !!v && v.houses.some((h) => {
        if (!h.bed || y !== h.hy + 1) return false;
        const sx = h.face === 0 ? 1 : h.face === 1 ? -1 : 0, sz = h.face === 2 ? 1 : h.face === 3 ? -1 : 0;
        return (x === (h.face < 2 ? h.hx : h.hx + 1) && z === (h.face < 2 ? h.hz + 1 : h.hz)) || (x === h.hx - sx && z === h.hz - sz);
      });
      return hit;
    });
    return hit;
  }
  /** 1 for the lantern cell of a tree floor, 2 for its bedroll cell, 0 elsewhere. */
  private treeFloorCell(x: number, y: number, z: number): number {
    const sim = this.sim, o = locate('tree_floor', x, z, sim.seed, sim.climate, sim.gen);
    if (!o) return 0;
    const F = sim.climate.heightAt(o[0], o[2]) + treeFloorRise(o[0], o[2], sim.seed);
    if (y !== F + 1) return 0;
    return x === o[0] - 2 && z === o[2] - 2 ? 1 : x === o[0] + 1 && z === o[2] + 1 ? 2 : 0;
  }
  private columnBed(x: number, y: number, z: number): boolean {
    const sim = this.sim, o = locate('column', x, z, sim.seed, sim.climate, sim.gen);
    if (!o) return false;
    const c = summitColumn(o[0], o[2], sim.climate, sim.seed);
    return x === c.x + 1 && z === c.z && y === sim.climate.heightAt(c.x + 1, c.z) + 1;
  }
}
