// Scenario whole: the game from its first minute to its end, through the real server, as a crew walks it. `--bots 1` is one
// player alone; `--bots 4` a crew of four, each on a different job. Every step it proves prints one line, `STEP <name>`,
// with the host's tick; a step it cannot complete prints `NOT PROVED` with the reason, and the run goes on where the
// steps after it do not need it.
//
// What the script may do that a player does not (each is listed again in the report, with why it leaves the proof whole):
// - `tp` to a place the bot holds in its own copy of the world, or that the Guide or the seed shows (the Guide's `where`,
//   an older animal's or a store's site): the walking, not the finding, is cut short.
// - `time` to bring an hour on (a dusk, a night, a dawn) instead of waiting it out.
// - `give` of a material only once the bot has gathered that same material itself earlier in the run (`proved`): the
//   repetition is cut short, never the first time. No crafted thing, key item, flag, kill, rank or standing is given.
// - `caps 0 0` keeps the world's own creatures from coming at a bot that cannot steer round them; a creature the run
//   needs is brought with `spawnat` to the country it lives in, and the dark night's deep kind comes by itself.
// - `god on` while it fights and digs: a bot cannot dodge, so the run proves every kill can be made, not that it can be
//   survived (taken off where a state of the body must land on it).
// - `--from <step>` (development only, never in a recorded run) skips the steps before it with grants and flags, and says so.
import { SEA } from '../../src/core/constants';
import { tx } from '../../src/core/text';
import { B, BLOCKS, T_LIQUID, T_OPAQUE, T_REPLACE, T_SOLID } from '../../src/data/blocks';
import { FLOAT_TURNED, FLOAT_YIELDS } from '../../src/data/harm';
import { ITEMS, item } from '../../src/data/items';
import { BOSSES, MOB_LIST, PROJECTILES } from '../../src/data/mobs';
import { NPCS } from '../../src/data/npcs';
import { QUESTS } from '../../src/data/quests';
import { RECIPES, SMELTS } from '../../src/data/recipes';
import { NODES, nodeIndex } from '../../src/data/skills';
import { ASKS } from '../../src/data/asks';
import { CHARGE, CHARGE_ORDER, REACH } from '../../src/data/stones';
import type { S2COf } from '../../src/net/protocol';
import { DARK_MOON_DAY } from '../../src/sim/clock';
import { playerIdOf } from '../../src/sim/identity';
import { canTake, free } from '../../src/sim/skills';
import { Climate } from '../../src/world/gen/climate';
import { elderSites } from '../../src/world/gen/elders';
import { locate } from '../../src/world/gen/structures';
import { type StorePlan, storePlan } from '../../src/world/gen/stores';
import { Bot } from '../bot/bot';
import type { Ctx, HostMob } from '../bot/runner';
import { walkInto } from './site';

type Cell = [number, number, number];
const EYE = 1.62;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const flagArg = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const MOB = (k: string): number => MOB_LIST.findIndex((m) => m.key === k);
const npcIndex = (k: string): number => NPCS.findIndex((n) => n.key === k);
const passable = (id: number): boolean => !T_SOLID[id] && !T_LIQUID[id];
const BLOCK_BY = (k: string): (typeof BLOCKS)[number] => BLOCKS[B[k]];
const dist3 = (a: Cell, x: number, y: number, z: number): number => Math.hypot(a[0] + 0.5 - x, a[1] + 0.5 - y, a[2] + 0.5 - z);

/** The order of ranks each job takes: its first row, its second, a fork, then on towards its end mark. */
const PATHS: Record<string, string[]> = {
  melee: ['m1', 'm1', 'm1', 'm2', 'm2', 'm2', 'm3a', 'm4', 'm4', 'm4', 'm5', 'm5', 'm6b'],
  ranged: ['r1', 'r1', 'r1', 'r2', 'r2', 'r2', 'r3a', 'r4', 'r4', 'r5', 'r5', 'r5', 'r6a'],
  magic: ['c1', 'c1', 'c1', 'c2', 'c2', 'c2', 'c3b', 'c4', 'c4', 'c5', 'c5', 'c5', 'c6a'],
  cut: ['k1', 'k1', 'k1', 'k2', 'k2', 'k2', 'k3a', 'k4', 'k4', 'k4', 'k5', 'k5', 'k6b'],
};
/** What lies in a pack and is let fall when it fills: what any digging brings up and the run never needs much of. */
const JUNK = new Set(['dirt', 'gravel', 'snow', 'mud', 'clay', 'grass', 'snowy_grass', 'scoria', 'skysoil', 'ice', 'stick', 'chitin', 'oak_sapling', 'mycel']);
/** The tiers in order, and what each one's pick can dig. */
const TIER_KEYS = ['wood', 'stone', 'iron', 'lumenite', 'cinder', 'umbrite', 'noctrium', 'aether', 'prism', 'eclipse'];
const BAR: Record<string, string> = { iron: 'iron_bar', lumenite: 'lumenite', cinder: 'cinder_bar', umbrite: 'umbrite_bar', noctrium: 'noctrium_bar', aether: 'aether_bar', prism: 'prism_bar', eclipse: 'eclipse_bar' };

/** Where each raw thing the road needs is had: blocks dug (how the bot gets at them), or a creature brought down. */
interface Source { blocks?: string[]; how?: 'top' | 'tree' | 'plant'; mob?: string; dim: 0 | 1 | 2; night?: boolean }
const SOURCES: Record<string, Source> = {
  '#log': { blocks: ['oak_log', 'pine_log', 'pale_log', 'kapok_log', 'rose_log'], how: 'tree', dim: 0 },
  cobble: { blocks: ['stone'], how: 'top', dim: 0 },
  coal: { blocks: ['coal_ore'], how: 'top', dim: 0 },
  fiber: { blocks: ['tall_grass', 'fern'], how: 'plant', dim: 0 },
  flower_red: { blocks: ['flower_red'], how: 'plant', dim: 0 },
  iron_ore: { blocks: ['iron_ore'], how: 'top', dim: 0 },
  gold_ore: { blocks: ['gold_ore'], how: 'top', dim: 0 },
  lumenite: { blocks: ['lumenite_ore'], how: 'top', dim: 0 },
  mana_crystal: { blocks: ['mana_ore'], how: 'top', dim: 0 },
  cindrite_ore: { blocks: ['cindrite_ore'], how: 'top', dim: 0 },
  eclipsium_ore: { blocks: ['eclipsium_ore'], how: 'top', dim: 0 },
  sandstone: { blocks: ['sandstone'], how: 'top', dim: 0 },
  sand: { blocks: ['sand'], how: 'top', dim: 0 },
  flint: { blocks: ['gravel'], how: 'top', dim: 0 },
  deepstone: { blocks: ['deepstone'], how: 'top', dim: 0 },
  nightglass: { blocks: ['nightglass'], how: 'top', dim: 0 },
  umbrite_ore: { blocks: ['umbrite_ore'], how: 'top', dim: 1 },
  noctrium_ore: { blocks: ['noctrium_ore'], how: 'top', dim: 1 },
  gloomstone: { blocks: ['gloomstone'], how: 'top', dim: 1 },
  glowshroom: { blocks: ['glowshroom'], how: 'plant', dim: 1 },
  aetherium_ore: { blocks: ['aetherium_ore'], how: 'top', dim: 2 },
  prismite_ore: { blocks: ['prismite_ore'], how: 'top', dim: 2 },
  riftstone: { blocks: ['riftstone'], how: 'top', dim: 2 },
  hide: { mob: 'woolback', dim: 0 }, raw_meat: { mob: 'woolback', dim: 0 }, feather: { mob: 'gobblet', dim: 0 },
  gel: { mob: 'gelcap', dim: 0 }, ember_dust: { mob: 'cinder_wisp', dim: 0, night: true },
  shade_essence: { mob: 'gloomshade', dim: 0, night: true }, bone: { mob: 'gloomshade', dim: 0, night: true },
  spore_sac: { mob: 'sporeling', dim: 1 }, moth_dust: { mob: 'umbral_moth', dim: 1 }, shard: { mob: 'shardling', dim: 2 },
};

interface StepRow { name: string; ok: boolean; tick: number; at: number; detail: string }

export default async function whole(ctx: Ctx): Promise<void> {
  const n = Math.max(1, Math.min(4, Number(flagArg(ctx.args, '--bots', '1')) || 1));
  const play = new Play(ctx, n, flagArg(ctx.args, '--from', ''));
  try { await play.run(); } finally { play.report(); }
}

class Play {
  readonly crew: Bot[]; readonly a: Bot; readonly solo: boolean; readonly jobs: string[];
  readonly proved = new Set<string>();
  /** What the recipe being made takes: never let fall while it is gathered. */
  readonly protect = new Set<string>();
  readonly rows: StepRow[] = [];
  readonly t0 = performance.now();
  /** Where the crew lives: the workbench and the furnaces stand round it, the house beside it. */
  base: Cell = [0, 0, 0];
  readonly stations = new Map<string, Cell>();
  readonly said: string[][];
  cl!: Climate;
  houses: Cell[] = [];
  bedAt: Cell | null = null;
  gate1: Cell | null = null; gate2: Cell | null = null;
  constructor(readonly ctx: Ctx, n: number, readonly from: string) {
    const names = ['Ada', 'Bea', 'Cleo', 'Dev'].slice(0, n);
    this.crew = names.map((nm) => pace(ctx.bot(new Bot(nm))));
    this.a = this.crew[0];
    this.solo = n === 1;
    this.jobs = this.solo ? ['cut'] : ['melee', 'ranged', 'magic', 'cut'];
    this.said = this.crew.map(() => []);
  }

  // ---- the record ------------------------------------------------------------------------------------------

  async tick(): Promise<number> { try { return (await this.ctx.stats()).steps; } catch { return -1; } }
  async step(name: string, ok: boolean, detail: string): Promise<boolean> {
    const tick = await this.tick(), at = (performance.now() - this.t0) / 1000;
    this.rows.push({ name, ok, tick, at, detail });
    this.ctx.check(ok, `STEP ${name} (tick ${tick}, ${at.toFixed(0)} s): ${ok ? '' : 'NOT PROVED: '}${detail}`);
    return ok;
  }
  log(s: string): void { this.ctx.log(s); }
  report(): void {
    const ok = this.rows.filter((r) => r.ok).length;
    this.log(`whole: ${ok} of ${this.rows.length} steps proved with ${this.crew.length} bot(s) in ${((performance.now() - this.t0) / 1000).toFixed(0)} s`);
    for (const r of this.rows) console.log(`ROW\t${r.ok ? 'proved' : 'NOT'}\t${r.name}\t${r.tick}\t${r.at.toFixed(0)}\t${r.detail.replace(/\s+/g, ' ').slice(0, 300)}`);
  }
  /** A bot that fell is sent home and comes back to play; one that is hungry eats (a long road starves a bot that never does). */
  async upkeep(q: Bot): Promise<void> {
    if (q.invc.dead || q.invc.stats.dead) {
      this.log(`${q.name} fell (${q.counts.deaths} deaths so far): sent home`);
      q.respawn();
      await q.until(() => !q.invc.dead && !q.invc.stats.dead && q.ready, 30000, 'back from death').catch(() => {});
      await q.loaded().catch(() => {});
    }
    if (q.invc.stats.hunger >= 12 || q.invc.window) return;
    if (!q.count('cooked_meat')) {
      if (this.proved.has('cooked_meat')) await this.grant(q, 'cooked_meat', 8);
      else if (q.dim === 0 && this.stations.has('forge1') && this.proved.has('raw_meat')) {
        await this.need(q, 'raw_meat', 2);
        if ((await this.smelt(q, 'forge1', 'raw_meat', 2)) > 0) { this.proved.add('cooked_meat'); await this.step('food', true, `${q.name}, hungry (${q.invc.stats.hunger.toFixed(0)}), roasts meat at the furnace`); }
      } else return;
    }
    for (let i = 0; i < 4 && q.invc.stats.hunger < 17 && q.count('cooked_meat'); i++) {
      if (!(await this.hold(q, 'cooked_meat'))) break;
      const seq = q.invc.nextSeq();
      q.invc.internal(seq, { o: '_slot', i: q.invc.inv.sel, n: 1 });
      q.session.act({ t: 'item', seq, slot: q.invc.inv.sel });
      await q.settle().catch(() => {});
      await q.wait(700);
    }
  }
  /** Runs a part; a part that throws is a step not proved, and returns false. */
  async part(name: string, f: () => Promise<boolean | void>): Promise<boolean> {
    for (const q of this.crew) await this.upkeep(q).catch((e: Error) => this.log(`upkeep: ${e.message}`));
    try {
      const r = await f();
      if (r === false) { if (!this.rows.some((q) => q.name === name)) await this.step(name, false, 'the part returned without proving it'); return false; }
      return true;
    } catch (e) {
      await this.step(name, false, `threw: ${e instanceof Error ? (e.stack ?? e.message).split('\n').slice(0, 4).join(' | ') : String(e)}`);
      return false;
    }
  }

  // ---- the guide --------------------------------------------------------------------------------------------

  /** Waits until the Guide has moved past step `key`: the host's `shared.quest`. */
  async guide(key: string, ms = 15000): Promise<boolean> {
    const i = QUESTS.findIndex((q) => q.key === key), end = performance.now() + ms;
    for (;;) {
      const s = await this.ctx.shared();
      if (s.quest > i) return true;
      if (performance.now() > end) { this.log(`the Guide waits at ${QUESTS[s.quest]?.key} (${s.quest}), not past ${key} (${i})`); return false; }
      await sleep(400);
    }
  }
  async guideStep(key: string, detail = ''): Promise<boolean> {
    const ok = await this.guide(key, this.from ? 1000 : 15000);
    const q = QUESTS.find((x) => x.key === key)!;
    const r = await this.step(`guide:${key}`, ok, `${q.title}${detail ? ' (' + detail + ')' : ''}`);
    // the road goes on when the Guide lags: the step is recorded as not proved, and what the world holds decides the rest
    void r;
    return true;
  }

  // ---- inventory -----------------------------------------------------------------------------------------------

  count(q: Bot, k: string): number {
    if (k[0] === '#') { let t = 0; for (const s of q.invc.inv.slots) if (s && item(s.k).tags?.includes(k.slice(1))) t += s.n; return t; }
    return q.count(k);
  }
  firstOf(q: Bot, k: string): string | null {
    if (k[0] !== '#') return q.count(k) ? k : null;
    for (const s of q.invc.inv.slots) if (s && item(s.k).tags?.includes(k.slice(1))) return s.k;
    return null;
  }
  async hot(q: Bot, k: string, slot = 8): Promise<boolean> {
    if (q.hotbar(k) >= 0) return true;
    const i = q.invc.inv.slots.findIndex((s) => s?.k === k);
    if (i < 0) return false;
    // into an empty hotbar slot if there is one
    const e = q.invc.inv.slots.slice(0, 9).findIndex((s) => !s);
    return q.op({ o: 'hotkey', v: [0, i], i: e >= 0 ? e : slot, e: k });
  }
  async hold(q: Bot, k: string): Promise<boolean> {
    if (!(await this.hot(q, k))) return false;
    if (q.invc.inv.sel !== q.hotbar(k)) await q.op({ o: 'sel', i: q.hotbar(k) });
    return q.invc.inv.slots[q.invc.inv.sel]?.k === k;
  }
  async bare(q: Bot): Promise<void> { let i = q.invc.inv.slots.slice(0, 9).findIndex((s) => !s); if (i < 0) i = 8; await q.op({ o: 'sel', i }); }
  /** Throws slot `i` of the pack away as a player does: taken into the hand and put down on the trash, over whatever lay
   *  there. What is only let fall lies at the bot's feet and comes back within a second or two to a pack with room, its
   *  own or a crewmate's, so making room that way made none. */
  async discard(q: Bot, i: number): Promise<boolean> {
    const inv = q.invc.inv, x = inv.slots[i];
    if (!x || inv.cursor) return false;
    if (!(await q.op({ o: 'click', v: [0, i], r: false, e: x.k }))) return false;
    if (await q.op({ o: 'click', v: [5, 0], r: false, e: inv.trash[0]?.k ?? '' })) return true;
    await q.op({ o: 'click', v: [0, i], r: false, e: '' });
    return false;
  }
  /** Throws away what the pack can spare when it runs short of room: first what digging brings up, then whatever is
   *  neither the road's keys and remains nor the best gear of its kind (a material given once can be given again). */
  async tidy(q: Bot, want = 8, spare = ''): Promise<void> {
    const sl = q.invc.inv.slots, free = (): number => sl.filter((x) => !x).length;
    if (free() >= want) return;
    const was = free(), fell: string[] = [];
    for (let i = 9; i < sl.length && free() < want; i++) { const x = sl[i]; if (x && JUNK.has(x.k)) { fell.push(`${x.n} ${x.k}`); await this.discard(q, i); } }
    const best = new Map<string, [string, number]>();
    for (const x of sl) {
      if (!x) continue;
      const d = item(x.k), kind = d.tool ? 'tool:' + d.tool.kind : d.weapon ? 'weapon:' + d.weapon.style : d.armor ? 'armor:' + d.armor.slot : '';
      const v = d.tool ? d.tool.power * 100 + d.tool.speed : d.weapon ? d.weapon.dmg : d.armor ? (d.stats?.def ?? 0) : 0;
      if (kind && (!best.has(kind) || best.get(kind)![1] < v)) best.set(kind, [x.k, v]);
    }
    let meatKept = false, arrowKept = false;
    const keep = (k: string): boolean => {
      const d = item(k);
      if (k === 'cooked_meat') { if (meatKept) return false; meatKept = true; return true; }
      if (d.tags?.includes('arrow')) { if (arrowKept) return false; arrowKept = true; return true; }
      if (k.endsWith('_ore') || this.protect.has(k) || [...this.protect].some((p) => p[0] === '#' && d.tags?.includes(p.slice(1)))) return true;
      if ([...best.values()].some((b) => b[0] === k)) return true;
      if (d.use?.startsWith('summon') || d.use === 'gate1' || d.use === 'gate2' || d.use === 'recall' || d.tags?.includes('old') || d.tags?.includes('elder')) return true;
      return ['heartroot', 'scorched_core', 'warden_sigil', 'queen_spore', 'storm_plume', 'prism_heart', 'eclipse_ember', 'cairn_heart', 'moon_sliver', 'spent_charge', 'lees_jar', 'mana_crystal'].includes(k);
    };
    for (let i = sl.length - 1; i >= 9 && free() < want; i--) {
      const x = sl[i];
      if (!x || keep(x.k)) continue;
      // what a grant is about to top up is never thrown away to make room for itself: the count it reckoned from would be wrong
      if (x.k === spare) { fell.push(`(kept ${x.n} ${x.k})`); continue; }
      fell.push(`${x.n} ${x.k}`);
      await this.discard(q, i);
    }
    this.log(`${q.name} tidies a pack with ${was} free of ${sl.length} (wants ${want}): threw away ${fell.join(', ') || 'nothing'}; now ${free()} free`);
  }
  /** The pack in one line, for a step that came up short. */
  pack(q: Bot): string {
    const sl = q.invc.inv.slots;
    return `${sl.filter((x) => !x).length} free of ${sl.length}: ${sl.filter((x) => !!x).map((x) => `${x!.n} ${x!.k}`).join(', ')}`;
  }
  /** The best tools of each kind into the hotbar's first slots, so that the hand the host judges a dig by is the best. */
  async kit(q: Bot): Promise<void> {
    const kinds = ['pick', 'axe', 'shovel'];
    for (const kind of kinds) {
      let best: string | null = null, bp = -1;
      for (const s of q.invc.inv.slots) { const t = s ? item(s.k).tool : undefined; if (t && t.kind === kind && t.power * 100 + t.speed > bp) { bp = t.power * 100 + t.speed; best = s!.k; } }
      if (best && q.hotbar(best) < 0) await this.hot(q, best, kinds.indexOf(kind));
    }
  }
  /** Gives `n` of a material whose gathering this run has already proved. Never anything else. */
  async grant(q: Bot, k: string, n: number): Promise<void> {
    if (!this.proved.has(k)) throw new Error(`refusing to give ${k}: its gathering is not yet proved in this run`);
    const have = this.count(q, k);
    if (have >= n) return;
    const key = k === '#log' ? 'oak_log' : k === '#planks' ? 'oak_planks' : k;
    await this.tidy(q, 4, key);
    for (let left = n - this.count(q, k); left > 0; left -= 64) {
      const r = await q.cmd(`give ${key} ${Math.min(64, left)}`);
      if (!r.startsWith('Gave') && !r.toLowerCase().startsWith('gave')) this.log(`${q.name}: give ${key}: ${r}`);
    }
    await q.until(() => this.count(q, k) >= n, 5000, `${k} given`).catch(() => this.log(`${q.name}: given ${key} but holds ${this.count(q, k)} of ${n}; pack ${this.pack(q)}`));
  }
  /** Has `n` of `k`, gathering it the first time and giving the rest. */
  async need(q: Bot, k: string, n: number): Promise<void> {
    if (this.count(q, k) >= n) { if (n > 0 && SOURCES[k]) this.proved.add(k); return; }
    // a made thing (sticks, planks, weave) is made, from what it takes
    if (!SOURCES[k] && !this.proved.has(k) && k !== '#planks') {
      const r = RECIPES.find((x) => x.out === k);
      if (r) { await this.make(q, k, Math.ceil((n - this.count(q, k)) / r.n)); return; }
    }
    if (k === '#planks' && !this.proved.has(k)) throw new Error('no planks made yet');
    if (this.count(q, k) >= n) return;
    if (!this.proved.has(k)) await this.gather(q, k, this.count(q, k) + Math.min(n - this.count(q, k), 2));
    if (this.count(q, k) < n) await this.grant(q, k, n);
  }

  // ---- moving -------------------------------------------------------------------------------------------------

  async tpTo(q: Bot, x: number, y: number, z: number): Promise<void> {
    const r = await q.cmd(`tp ${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`);
    if (r !== tx('cmd:teleported')) throw new Error(`${q.name}: tp ${x} ${y} ${z}: ${r}`);
    await q.until(() => q.ready && Math.abs(q.body.x - x) < 0.6 && Math.abs(q.body.z - z) < 0.6, 10000, 'the teleport').catch(() => {});
    await q.loaded(60000);
  }
  /** The feet of a standing place in the bot's copy near (x, y, z): the nearest by height, then by distance. */
  standNear(q: Bot, x: number, y: number, z: number, r = 6, h = 12): Cell | null {
    const v = q.vox, bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    let best: Cell | null = null, bd = Infinity;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      const cx = bx + dx, cz = bz + dz;
      if (!v.ready(cx, cz)) continue;
      for (let dy = -h; dy <= h; dy++) {
        const cy = by + dy;
        if (cy < 2 || cy > 250) continue;
        if (!T_SOLID[v.getBlock(cx, cy - 1, cz)] || !passable(v.getBlock(cx, cy, cz)) || !passable(v.getBlock(cx, cy + 1, cz))) continue;
        if (T_LIQUID[v.getBlock(cx, cy, cz)] || BLOCKS[v.getBlock(cx, cy - 1, cz)].damage) continue;
        const d = Math.hypot(dx, dz) + Math.abs(dy) * 1.5;
        if (d < bd) { bd = d; best = [cx, cy, cz]; }
      }
    }
    return best;
  }
  /** The top standing place of a column in the bot's copy, or -1. */
  top(q: Bot, x: number, z: number): number {
    const v = q.vox;
    for (let y = 250; y > 2; y--) if (T_SOLID[v.getBlock(x, y - 1, z)] && passable(v.getBlock(x, y, z)) && passable(v.getBlock(x, y + 1, z))) return T_LIQUID[v.getBlock(x, y, z)] ? -1 : y;
    return -1;
  }
  /** To a standing place near (x, y, z): set down above it so the ground comes in, then on its feet there. */
  async go(q: Bot, x: number, y: number, z: number, r = 6): Promise<Cell> {
    const far = Math.hypot(q.body.x - x, q.body.z - z) > 40 || !q.vox.ready(Math.floor(x), Math.floor(z));
    if (far) await this.tpTo(q, x + 0.5, Math.min(250, y + 2), z + 0.5);
    let s: Cell | null = null;
    for (let i = 0; i < 20 && !s; i++) {
      s = this.standNear(q, x, y, z, r);
      // open ground far above or below the guess: the top of the column, on the living ground and the islands
      if (!s && q.dim !== 1) { const t = this.top(q, Math.floor(x), Math.floor(z)); if (t > 0) s = [Math.floor(x), t, Math.floor(z)]; }
      if (!s) await q.wait(300);
    }
    if (!s) throw new Error(`${q.name}: no standing place near ${x} ${y} ${z}`);
    await this.tpTo(q, s[0] + 0.5, s[1] + 0.02, s[2] + 0.5);
    await q.until(() => q.body.onGround, 4000, 'on the ground').catch(() => {});
    return s;
  }
  /** What the bot and the host think of the bot: for a refusal that has no other reason. */
  async diag(q: Bot): Promise<string> {
    const h = (await this.ctx.players().catch(() => [])).find((p) => p.name === q.name);
    return `ready ${q.ready} tp ${q.tpId} dim ${q.dim} rej ${q.counts.rej} corrections ${q.counts.corrections} deaths ${q.counts.deaths}; host ${h?.state} dead ${h?.dead} at ${h?.x.toFixed(1)} ${h?.y.toFixed(1)} ${h?.z.toFixed(1)} sleeping ${h?.sleeping}`;
  }
  /** Brings the clock on to hour `h` of today, or of tomorrow when today is past it: the clock never runs back. */
  async hour(q: Bot, h: number): Promise<void> {
    const c = (await this.ctx.shared()).clock;
    await q.cmd(`time ${(c % 1 < h - 1e-4 ? h : h + 1).toFixed(4)}`);
  }
  async home(q: Bot): Promise<void> { if (q.dim !== 0) throw new Error(`${q.name} is not on the living ground`); await this.go(q, this.base[0], this.base[1], this.base[2], 3); }

  // ---- the world as a bot holds it ---------------------------------------------------------------------------------

  /** Cells holding any of `ids` in the bot's copy, nearest first; with `open`, only those with two open cells over them;
   *  never farther than `maxD`. A common block (stone) is most of a chunk, so the far ones are never kept. */
  scan(q: Bot, ids: Set<number>, max = 400, open = false, maxD = 60): Cell[] {
    const out: [number, Cell][] = [], bx = q.body.x, by = q.body.y, bz = q.body.z;
    let lim = maxD;
    for (const c of q.vox.chunks.values()) {
      if (c.state !== 2 || !c.blocks) continue;
      const b = c.blocks, ox = c.cx * 16, oz = c.cz * 16;
      for (let i = 0; i < b.length; i++) {
        if (!ids.has(b[i])) continue;
        const y = i & 255;
        if (open && (y > 253 || !passable(b[i + 1]) || !passable(b[i + 2]) || T_LIQUID[b[i + 1]])) continue;
        const x = ox + ((i >> 8) & 15), z = oz + (i >> 12), d = Math.hypot(x - bx, (y - by) * 0.7, z - bz);
        if (d > lim) continue;
        out.push([d, [x, y, z]]);
        if (out.length > max * 8) { out.sort((p, r) => p[0] - r[0]); out.length = max; lim = out[out.length - 1][0]; }
      }
    }
    out.sort((p, r) => p[0] - r[0]);
    return out.slice(0, max).map((e) => e[1]);
  }
  /** Waits until the host has handed out what lies within `r` of the bot, walking onto each drop. */
  async pickup(q: Bot, r = 7): Promise<void> {
    const id = playerIdOf(q.token);
    for (let k = 0; k < 4; k++) {
      await q.wait(350);
      const ds = (await this.ctx.drops(q.dim)).filter((d) => (d.owner === null || d.owner === id) && Math.hypot(d.x - q.body.x, d.y - q.body.y, d.z - q.body.z) < r);
      if (!ds.length) return;
      const d = ds[0];
      await this.tpTo(q, d.x, d.y + 0.05, d.z).catch(() => {});
      await q.wait(500);
    }
  }

  // ---- digging ---------------------------------------------------------------------------------------------------

  /** Digs the block at `c` and takes what it gives. */
  async dig(q: Bot, c: Cell): Promise<boolean> {
    const id = q.vox.getBlock(c[0], c[1], c[2]);
    if (!id || T_LIQUID[id]) return false;
    // the best tool of the block's kind in hand (the game's own pick-by-itself skips a hand holding a non-tool)
    const b = BLOCKS[id];
    if (b.tool !== 'none') {
      let best: string | null = null, bv = -1;
      for (const s of q.invc.inv.slots) { const t = s ? item(s.k).tool : undefined; if (t && t.kind === b.tool) { const v2 = (t.power >= b.power ? 1000 : 0) + t.speed; if (v2 > bv) { bv = v2; best = s!.k; } } }
      if (best) await this.hold(q, best); else await this.bare(q);
    } else await this.bare(q);
    const bt = q.blocks.breakTime(id);
    if (bt === Infinity || BLOCKS[id].hard < 0) return false;
    await q.mine(c[0], c[1], c[2]);
    return q.vox.getBlock(c[0], c[1], c[2]) !== id;
  }
  /** Stands on `c` and digs it from above (the drop is at the feet), or digs down to it from the top of its column. */
  async digOnTop(q: Bot, c: Cell): Promise<boolean> {
    const v = q.vox, [x, y, z] = c;
    const open = passable(v.getBlock(x, y + 1, z)) && passable(v.getBlock(x, y + 2, z)) && !T_LIQUID[v.getBlock(x, y + 1, z)];
    if (open) {
      if (T_LIQUID[v.getBlock(x, y - 1, z)]) return false;
      await this.tpTo(q, x + 0.5, y + 1.02, z + 0.5);
      await q.until(() => q.body.onGround, 3000, 'standing').catch(() => {});
      if (!(await this.dig(q, c))) return false;
      await q.wait(400);
      return true;
    }
    // dig down the column: from its top to the cell
    const t = this.top(q, x, z);
    if (t < 0 || t <= y + 1 || t - y > 150) return false;
    for (let h = t - 1; h > y; h--) { const id = v.getBlock(x, h, z); if (T_LIQUID[id] || BLOCKS[id].damage) return false; }
    if (T_LIQUID[v.getBlock(x, y - 1, z)]) return false;
    await this.tpTo(q, x + 0.5, t + 0.02, z + 0.5);
    for (let guard = 0; guard < 120; guard++) {
      await q.until(() => q.body.onGround, 4000, 'landed').catch(() => {});
      const feet = Math.round(q.body.y);
      if (Math.floor(q.body.x) !== x || Math.floor(q.body.z) !== z) await this.tpTo(q, x + 0.5, feet + 0.02, z + 0.5);
      const below: Cell = [x, feet - 1, z];
      if (below[1] < y) return false;
      const id = v.getBlock(...below);
      if (!id) { await q.wait(200); continue; }
      const ok = await this.dig(q, below).catch(() => false);
      if (below[1] === y) { await q.wait(500); return ok; }
      if (!ok) return false;
      if (guard % 12 === 11) await this.tidy(q);
    }
    return false;
  }
  /** Fells a tree from beside it: every trunk cell in reach of a standing place by its foot. */
  async fell(q: Bot, c: Cell): Promise<boolean> {
    const v = q.vox, logs = new Set(SOURCES['#log'].blocks!.map((k) => B[k]));
    let [x, y, z] = c;
    while (logs.has(v.getBlock(x, y - 1, z))) y--;
    const s = this.standNear(q, x, y, z, 2, 2);
    if (!s || (s[0] === x && s[2] === z)) return false;
    await this.tpTo(q, s[0] + 0.5, s[1] + 0.02, s[2] + 0.5);
    let got = 0;
    for (let h = y; h < y + 7 && logs.has(v.getBlock(x, h, z)); h++) {
      if (dist3([x, h, z], q.body.x, q.body.y + EYE, q.body.z) > 4.6) break;
      if (await this.dig(q, [x, h, z]).catch(() => false)) got++;
    }
    if (!got) return false;
    await q.wait(600);
    await this.tpTo(q, x + 0.5, y + 0.05, z + 0.5).catch(() => {});
    await this.pickup(q);
    return true;
  }
  /** Stands in a plant's cell and breaks it. */
  async pluck(q: Bot, c: Cell): Promise<boolean> {
    const v = q.vox, [x, y, z] = c;
    if (!T_SOLID[v.getBlock(x, y - 1, z)] || !passable(v.getBlock(x, y + 1, z))) return false;
    await this.tpTo(q, x + 0.5, y + 0.02, z + 0.5);
    const ok = await this.dig(q, c).catch(() => false);
    await q.wait(300);
    return ok;
  }
  /** Gathers `n` of `k` from its source, looking farther off when the ground round the bot has none. */
  async gather(q: Bot, k: string, n: number): Promise<void> {
    const src = SOURCES[k];
    if (!src) throw new Error(`no source written for ${k}`);
    if (q.dim !== src.dim) throw new Error(`${k} is had in realm ${src.dim}; ${q.name} is in ${q.dim}`);
    const before = this.count(q, k), t0 = performance.now();
    this.protect.add(k);
    try { await this.gatherIn(q, k, n, src, before, t0); } finally { this.protect.delete(k); }
  }
  private async gatherIn(q: Bot, k: string, n: number, src: Source, before: number, t0: number): Promise<void> {
    if (src.blocks && src.how === 'top') {
      const b = BLOCK_BY(src.blocks[0]), best = Math.max(0, ...q.invc.inv.slots.map((x) => { const t = x ? item(x.k).tool : undefined; return t && t.kind === b.tool ? t.power : 0; }));
      if (b.tool === 'pick' && best < b.power) throw new Error(`${q.name} has no pick that can dig ${b.key} (power ${b.power}, best ${best})`);
    }
    if (src.mob) await this.hunt(q, src.mob, k, n, src.night);
    else {
      const ids = new Set(src.blocks!.map((b) => B[b])), tried = new Set<string>();
      const gates = q.dim > 0 ? (await this.ctx.shared()).gates.filter((g) => g.dim === q.dim) : [];
      const nearGate = (c: Cell): boolean => gates.some((g) => Math.abs(c[0] - g.x) <= 3 && Math.abs(c[2] - g.z) <= 3);
      let hops = 0;
      const ox = q.body.x, oz = q.body.z;
      while (this.count(q, k) < n && performance.now() - t0 < 360000) {
        if (q.invc.dead || q.invc.stats.dead) { await this.upkeep(q); if (q.dim !== src.dim) await this.toRealm(q, src.dim); }
        await this.kit(q);
        // what lies open first: a cell whose top is open air needs no digging down; stay clear of arrival gates
        let cs = this.scan(q, ids, 200, src.how !== 'tree', 140).filter((c) => !tried.has(c.join()) && !nearGate(c));
        if (!cs.length && src.how === 'top') cs = this.scan(q, ids, 200, false, 140).filter((c) => !tried.has(c.join()) && !nearGate(c));
        if (!cs.length) {
          if (++hops > 14) break;
          const a = hops * 2.4, rr = 70 + 25 * hops;
          await this.go(q, Math.round(ox + Math.cos(a) * rr), 120, Math.round(oz + Math.sin(a) * rr), 8).catch(async () => { await this.tpTo(q, ox + Math.cos(a) * rr, 200, oz + Math.sin(a) * rr); });
          continue;
        }
        const c = cs[0];
        tried.add(c.join());
        const ok = src.how === 'tree' ? await this.fell(q, c) : src.how === 'plant' ? await this.pluck(q, c) : await this.digOnTop(q, c);
        if (ok) await this.pickup(q, 4);
        if (tried.size <= 6 || tried.size % 20 === 0) this.log(`${q.name} ${k}: try ${tried.size} at ${c.join(' ')} (${BLOCKS[q.vox.getBlock(...c)].key}) ${ok ? 'dug' : 'not dug'}; has ${this.count(q, k)}; at ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}; held ${q.invc.inv.slots[q.invc.inv.sel]?.k}`);
        await this.tidy(q);
      }
    }
    const got = this.count(q, k) - before;
    if (this.count(q, k) < Math.min(n, 1) || got <= 0) throw new Error(`${q.name} could not gather ${k} (${got} in ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
    this.proved.add(k);
    // the item is what the source gives: the ore, the log of whatever tree
    await this.step(`gather:${k}`, true, `${q.name} ${src.mob ? 'brought down ' + src.mob + ' for' : 'dug'} ${got} ${k} in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  }

  // ---- making ----------------------------------------------------------------------------------------------------

  /** The recipe for `out` the bot can make from what it has. */
  recipe(q: Bot, out: string): number {
    const all = RECIPES.map((r, i) => [r, i] as const).filter(([r]) => r.out === out);
    if (!all.length) throw new Error('no recipe for ' + out);
    for (const [r, i] of all) {
      const need = r.in ?? Object.entries(countKey(r.shape!, r.key!));
      if (need.every(([k, c]) => this.count(q, k) >= c)) return i;
    }
    return all[0][1];
  }
  /** What a recipe takes, as [key, count] pairs. */
  needs(out: string): [string, number][] {
    const r = RECIPES.find((x) => x.out === out);
    if (!r) throw new Error('no recipe for ' + out);
    return r.in ?? Object.entries(countKey(r.shape!, r.key!));
  }
  /** Opens the station `st` the crew has, near enough to work at. */
  async openStation(q: Bot, st: string): Promise<void> {
    const at = this.stations.get(st);
    if (!at) throw new Error(`no ${st} placed yet`);
    if (dist3(at, q.body.x, q.body.y + EYE, q.body.z) > 5) await this.go(q, at[0], at[1], at[2] + 2, 3);
    if (q.invc.window?.mode === 'station' && q.invc.window.station === st) return;
    // a station's window shows on the client at once, as the game's right-click does, under the use's own seq
    for (let t = 0; t < 3 && !(q.invc.window?.mode === 'station' && q.invc.window.station === st); t++) {
      if (t) { await this.close(q); await this.go(q, at[0], at[1], at[2] + 2, 3).catch(() => {}); await q.wait(500); }
      const seq = q.invc.nextSeq();
      q.invc.openStation(seq, st);
      q.lookAt(at[0] + 0.5, at[1] + 0.5, at[2] + 0.5);
      q.session.act({ t: 'use', seq, x: at[0], y: at[1], z: at[2], id: q.vox.getBlock(at[0], at[1], at[2]) });
      await q.settle().catch(() => {});
      await q.until(() => q.invc.window?.mode === 'station' && q.invc.window.station === st, 3000, `the ${st}`).catch(() => {});
    }
    if (!(q.invc.window?.mode === 'station' && q.invc.window.station === st)) throw new Error(`${q.name} could not open the ${st} at ${at.join(' ')} from ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}, block ${BLOCKS[q.vox.getBlock(...at)].key} (${this.said[this.crew.indexOf(q)].slice(-2).join(' / ')}; ${await this.diag(q)})`);
  }
  async close(q: Bot): Promise<void> { if (q.invc.window) { await q.op({ o: 'close' }); await q.until(() => !q.invc.window, 2000, 'closed').catch(() => {}); } }
  /** Makes `times` batches of `out` at its station, gathering or giving the materials first when `fetch`. */
  async make(q: Bot, out: string, times = 1, fetch = true): Promise<number> {
    const r0 = RECIPES.find((x) => x.out === out);
    if (!r0) throw new Error('no recipe for ' + out);
    const prev = [...this.protect];
    for (const [k] of this.needs(out)) this.protect.add(k);
    try {
      await this.tidy(q);
      // to the station first: a workbench set down there takes its own planks before the recipe's are counted
      if (r0.station !== 'hand') await this.openStation(q, r0.station);
      if (fetch) {
        for (let pass = 0; pass < 2; pass++) for (const [k, c] of this.needs(out)) await this.need(q, k, c * times);
      }
    } finally { this.protect.clear(); for (const k of prev) this.protect.add(k); }
    // fetching may have made something by hand on the way, which shuts the station's window
    if (r0.station !== 'hand') await this.openStation(q, r0.station);
    if (r0.station === 'hand') await this.close(q); else await this.openStation(q, r0.station);
    const before = this.count(q, out);
    for (let t = 0; t < times; t++) {
      const i = this.recipe(q, out);
      if (!(await q.op({ o: 'book', r: i, max: 1 }))) break;
    }
    await q.settle().catch(() => {});
    const made = this.count(q, out) - before;
    if (made < times * r0.n) this.log(`${q.name} made ${made} of ${times * r0.n} ${out}; pack ${q.invc.inv.slots.map((x) => (x ? x.k + ' ' + x.n : '-')).join(', ')}`);
    if (made <= 0) throw new Error(`${q.name} could not make ${out} (has ${this.needs(out).map(([k, c]) => `${k} ${this.count(q, k)}/${c}`).join(', ')}, window ${JSON.stringify(q.invc.window)})`);
    return made;
  }
  /** Places a block item on the ground near the bot (outside its body), and returns the cell. */
  async put(q: Bot, k: string, near?: Cell): Promise<Cell> {
    await this.close(q);
    if (!(await this.hot(q, k))) throw new Error(`${q.name} has no ${k} to place`);
    const v = q.vox, [cx0, cy0, cz0] = near ?? [Math.floor(q.body.x), Math.round(q.body.y), Math.floor(q.body.z)];
    const shifts: [number, number][] = near ? [[0, 0]] : [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [7, 0], [-7, 0], [0, 7], [0, -7]];
    for (const [ox, oz] of shifts) {
      if (ox || oz) await this.go(q, cx0 + ox, cy0, cz0 + oz, 4).catch(() => {});
      const [cx, cy, cz] = near ?? [Math.floor(q.body.x), Math.round(q.body.y), Math.floor(q.body.z)];
      const cand: Cell[] = [];
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = -1; dy <= 1; dy++) {
        const x = cx + dx, y = cy + dy, z = cz + dz;
        if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1 && !near) continue;
        if (!T_REPLACE[v.getBlock(x, y, z)] || T_LIQUID[v.getBlock(x, y, z)] || !T_SOLID[v.getBlock(x, y - 1, z)] || !T_OPAQUE[v.getBlock(x, y - 1, z)]) continue;
        if (!passable(v.getBlock(x, y + 1, z))) continue;
        if ([...this.stations.values()].some((s) => s[0] === x && s[2] === z)) continue;
        if (dist3([x, y, z], q.body.x, q.body.y + EYE, q.body.z) > 4.2) continue;
        cand.push([x, y, z]);
      }
      cand.sort((p, r) => Math.abs(p[1] - cy) - Math.abs(r[1] - cy) || Math.hypot(p[0] - cx, p[2] - cz) - Math.hypot(r[0] - cx, r[2] - cz));
      for (const c of cand) {
        if (!q.put(c[0], c[1], c[2], k)) continue;
        await q.settle().catch(() => {});
        if (q.vox.getBlock(c[0], c[1], c[2]) === item(k).block) return c;
      }
    }
    throw new Error(`${q.name} found nowhere to place ${k} near ${cx0} ${cy0} ${cz0}`);
  }
  /** Smelts what it carries of `ore` at the forge `st`, with coal, and takes the bars out. */
  async smelt(q: Bot, st: string, ore: string, n: number): Promise<number> {
    const out = SMELTS.find((s) => s.in === ore)!.out, at = this.stations.get(st);
    if (!at) throw new Error(`no ${st}`);
    if (dist3(at, q.body.x, q.body.y + EYE, q.body.z) > 5) await this.go(q, at[0], at[1], at[2] + 2, 3);
    await this.close(q);
    const hadOre = this.protect.has(ore), hadCoal = this.protect.has('coal');
    this.protect.add(ore); this.protect.add('coal');
    try { await this.tidy(q, 4); await this.need(q, 'coal', 2); } finally { if (!hadOre) this.protect.delete(ore); if (!hadCoal) this.protect.delete('coal'); }
    const before = this.count(q, out);
    await q.use(at[0], at[1], at[2]);
    await q.until(() => q.invc.box?.kind === 'forge', 4000, 'the forge window');
    for (const j of [0, 1, 2]) { const s = q.invc.box && q.invc.box.kind === 'forge' ? q.invc.box.data.s[j] : null; if (s) await q.op({ o: 'quick', v: [4, j], e: s.k }); }
    const lay = async (k: string, j: number, half = false): Promise<boolean> => {
      const i = q.invc.inv.slots.findIndex((s) => s?.k === k);
      if (i < 0) return false;
      return (await q.op({ o: 'click', v: [0, i], r: half, e: k })) && (await q.op({ o: 'click', v: [4, j], r: false, e: q.invc.box && q.invc.box.kind === 'forge' ? q.invc.box.data.s[j]?.k ?? '' : '' }));
    };
    if (!(await lay(ore, 0))) throw new Error(`${q.name} could not lay ${ore} in the ${st}`);
    if (!(await lay('coal', 1))) throw new Error(`${q.name} could not lay coal in the ${st}`);
    const time = SMELTS.find((s) => s.in === ore)!.time;
    const box = (): { k: string; n: number } | null => (q.invc.box && q.invc.box.kind === 'forge' ? q.invc.box.data.s[2] : null);
    const left = (): number => (q.invc.box && q.invc.box.kind === 'forge' ? q.invc.box.data.s[0]?.n ?? 0 : 0);
    await q.until(() => (box()?.n ?? 0) >= n || left() === 0, (time * n + 20) * 1000, 'the bars').catch(() => {});
    await q.wait(300);
    if (box()) await q.op({ o: 'quick', v: [4, 2], e: box()!.k });
    // what was left in the forge back into the pack
    for (const j of [0, 1]) { const s = q.invc.box && q.invc.box.kind === 'forge' ? q.invc.box.data.s[j] : null; if (s) await q.op({ o: 'quick', v: [4, j], e: s.k }); }
    await this.close(q);
    return this.count(q, out) - before;
  }
  /** Gathers a little ore, smelts it at `st` for the first bar, and is given the rest of `n` bars. */
  async bars(q: Bot, ore: string, st: string, n: number): Promise<number> {
    const out = SMELTS.find((s) => s.in === ore)!.out;
    if (this.proved.has(out)) { await this.grant(q, out, n); return 0; }
    if (this.count(q, ore) < 1) await this.gather(q, ore, 2);
    const t0 = performance.now(), made = await this.smelt(q, st, ore, Math.min(2, this.count(q, ore)));
    if (made <= 0) throw new Error(`${q.name} smelted no ${out} from ${ore}`);
    this.proved.add(out);
    await this.step(`smelt:${out}`, true, `${q.name} smelted ${made} ${out} from ${ore} at the ${st} in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    await this.grant(q, out, n);
    return made;
  }

  // ---- creatures --------------------------------------------------------------------------------------------------

  /** Brings a creature of `key` to the bot (in its own realm), brings it down, and takes its drop; until `n` of `k`. */
  async hunt(q: Bot, key: string, k: string, n: number, night = false): Promise<void> {
    if (night) await this.hour(q, 0.6);
    await this.bestWeapon(q);
    for (let i = 0; i < 16 && this.count(q, k) < n; i++) {
      // a full pack takes no drop, and the hunt then proves nothing however many it brings down
      await this.tidy(q, 4);
      const s = this.standNear(q, q.body.x + 3, q.body.y, q.body.z, 4, 4) ?? [Math.floor(q.body.x), Math.round(q.body.y), Math.floor(q.body.z)];
      const r = await q.cmd(`spawnat ${key} ${s[0] + 0.5} ${s[1] + (MOB_LIST[MOB(key)].ai === 'flyer' ? 1.5 : 0)} ${s[2] + 0.5}`);
      if (r !== tx('cmd:spawned')) { this.log(`${q.name}: spawnat ${key}: ${r}`); await q.wait(500); continue; }
      const id = await this.nearestMob(q, key, 5000);
      if (id < 0) { this.log(`${q.name}: ${key} brought to ${s.join(' ')} but never seen; at ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}`); continue; }
      const had = this.count(q, k), down = await this.fight([q], id, 40000);
      await this.pickup(q, 8);
      if (this.count(q, k) <= had && (i < 4 || i === 15)) {
        const m = q.mobs.find((x) => x.id === id);
        this.log(`${q.name}: ${key} ${i + 1} ${down ? 'brought down' : `not brought down${m ? ` (at ${m.x.toFixed(1)} ${m.y.toFixed(1)} ${m.z.toFixed(1)})` : ''}`}, no ${k}; at ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}; held ${q.invc.inv.slots[q.invc.inv.sel]?.k}; pack ${this.pack(q)}`);
      }
    }
    if (night) await this.hour(q, 0.15);
  }
  async nearestMob(q: Bot, key: string, ms: number): Promise<number> {
    const def = MOB(key);
    await q.until(() => q.mobs.some((m) => m.def === def), ms, key).catch(() => {});
    const m = q.mobs.filter((x) => x.def === def).sort((p, r) => Math.hypot(p.x - q.body.x, p.z - q.body.z) - Math.hypot(r.x - q.body.x, r.z - q.body.z))[0];
    return m ? m.id : -1;
  }
  /** The best melee weapon (sword first) in hand. */
  async bestWeapon(q: Bot, style = 'melee'): Promise<string | null> {
    let best: string | null = null, bd = -1;
    for (const s of q.invc.inv.slots) { const w = s ? item(s.k).weapon : undefined; if (w && w.style === style && w.dmg > bd) { bd = w.dmg; best = s!.k; } }
    if (!best && style !== 'melee') return this.bestWeapon(q, 'melee');
    if (best) await this.hold(q, best);
    return best;
  }
  /** Each bot of `who` fights the creature `id` until it is gone: up beside it and a blow, or a shot for a bot whose job
   *  shoots. A bot set beside a flier falls away and is set beside it again. */
  async fight(who: Bot[], id: number, ms: number, dim?: number): Promise<boolean> {
    const end = performance.now() + ms, d = dim ?? who[0].dim;
    const loops = who.map(async (q) => {
      const job = this.jobs[this.crew.indexOf(q)] ?? 'melee';
      const style = job === 'ranged' ? 'ranged' : job === 'magic' ? 'magic' : 'melee';
      const hasArrow = (): boolean => q.invc.inv.slots.some((s) => !!s && !!item(s.k).tags?.includes('arrow'));
      const rangedW = style !== 'melee' ? await this.bestWeapon(q, style) : null;
      const meleeW = await this.bestWeapon(q, 'melee');
      const rw = rangedW ? item(rangedW).weapon : undefined;
      let n = 0;
      while (performance.now() < end) {
        if (q.invc.dead || q.invc.stats.dead) { await this.upkeep(q); if (q.dim !== d) return; }
        const m = (await this.ctx.mobs(d)).find((x) => x.id === id);
        if (!m) return;
        const def = MOB_LIST.find((x) => x.key === m.key)!;
        const canShoot = !!rw && rw.style !== 'melee' && (rw.style !== 'ranged' || hasArrow()) && (rw.style !== 'magic' || q.invc.stats.mana >= (rw.mana ?? 1));
        if (canShoot && n++ % 6 !== 5) {
          if (rangedW && q.invc.inv.slots[q.invc.inv.sel]?.k !== rangedW) await this.hold(q, rangedW);
          // a shooter keeps off at 8 strides, on the ground, and shoots
          const away = Math.hypot(q.body.x - m.x, q.body.z - m.z);
          if (away > 14 || away < 4 || Math.abs(q.body.y - m.y) > 10) {
            const s = this.standNear(q, m.x + 8, m.y, m.z, 5, 10);
            if (s) await this.tpTo(q, s[0] + 0.5, s[1] + 0.02, s[2] + 0.5).catch(() => {});
          }
          const sm = q.mobs.find((x) => x.id === id);
          if (sm) {
            const v = rw.projSpeed ?? 34, g = rw.style === 'ranged' ? PROJECTILES.arrow.gravity : 0;
            const dir = aim(q, sm.x, sm.y + def.h * 0.5, sm.z, v, g);
            q.look(Math.atan2(-dir[0], -dir[2]), Math.atan2(dir[1], Math.hypot(dir[0], dir[2])));
            q.fire(dir);
          }
          await q.wait(Math.max(300, 1000 / (rw.rate ?? 1.5)));
          continue;
        }
        if (meleeW && q.invc.inv.slots[q.invc.inv.sel]?.k !== meleeW) await this.hold(q, meleeW);
        // one of the eight withdraws when nobody stands within its leash of its altar (7.9): never past it
        let tx2 = m.x + 1.2, tz2 = m.z;
        if (this.altar && Math.hypot(tx2 - this.altar[0], tz2 - this.altar[2]) > 70) { const k2 = 70 / Math.hypot(tx2 - this.altar[0], tz2 - this.altar[2]); tx2 = this.altar[0] + (tx2 - this.altar[0]) * k2; tz2 = this.altar[2] + (tz2 - this.altar[2]) * k2; }
        const s = this.standNear(q, tx2, m.y, tz2, 2, 4);
        // never set down in the air beside a flier: a fall hurts even a bot the host keeps from every other harm
        if (s && Math.hypot(q.body.x - m.x, q.body.y + EYE - (m.y + def.h / 2), q.body.z - m.z) > 2.8) await this.tpTo(q, s[0] + 0.5, s[1] + 0.02, s[2] + 0.5).catch(() => {});
        if (q.mobs.some((x) => x.id === id)) q.attack(id);
        await q.wait(420);
      }
    });
    await Promise.all(loops);
    return !(await this.ctx.mobs(d)).some((x) => x.id === id);
  }

  // ---- skills ------------------------------------------------------------------------------------------------------

  /** Each bot takes what ranks its points allow along its job's path; returns what was taken. */
  async learn(): Promise<string[]> {
    const out: string[] = [];
    for (const [i, q] of this.crew.entries()) {
      const path = PATHS[this.jobs[i]];
      for (let guard = 0; guard < 20 && free(q.invc.stats) > 0; guard++) {
        const have = new Map<string, number>();
        for (const id of NODES.map((x) => x.id)) have.set(id, q.invc.stats.sk.charCodeAt(nodeIndex(id)) - 48);
        const want = path.find((id, j) => path.slice(0, j + 1).filter((x) => x === id).length > (have.get(id) ?? 0));
        if (!want || canTake(q.invc.stats, nodeIndex(want))) break;
        if (!(await q.op({ o: 'learn', n: nodeIndex(want) }))) break;
        out.push(`${q.name} ${want}`);
      }
    }
    return out;
  }

  // ---- the run ------------------------------------------------------------------------------------------------------

  async run(): Promise<void> {
    const { ctx, crew, a } = this;
    const joins = crew.map((q) => q.connect(ctx.url));
    crew.forEach((q, i) => q.on('fx', (m: S2COf<'fx'>) => { for (const e of m.l) if (e[0] === 't') this.said[i].push(String(e[1])); }));
    await Promise.all(joins);
    await Promise.all(crew.map((q) => q.loaded()));
    this.cl = new Climate(a.seed);
    const sh0 = await ctx.shared(), hp0 = await ctx.players();
    await this.step('wake', sh0.quest === 0 && sh0.flags.every((f) => !f.startsWith('boss:')) && hp0.every((p) => Object.keys(p.items).length === 0 && p.level === 1),
      `${crew.length} in a new world (seed ${a.seed}, version ${a.gen}), the Guide at its first step, empty packs, level 1; at ${a.body.x.toFixed(0)} ${a.body.y.toFixed(0)} ${a.body.z.toFixed(0)}`);
    for (const q of crew) { await q.cmd('caps 0 0'); await q.cmd('god on'); }
    await a.cmd('clearmobs');
    await a.cmd('time 0.05');
    const ch = this.from ? await this.skipTo(this.from) : 1;
    if (ch <= 1 && !(await this.chapter1())) return;
    if (ch <= 2 && !(await this.chapter2())) return;
    if (ch <= 3 && !(await this.chapter3())) return;
    if (ch <= 4 && !(await this.chapter4())) return;
    if (ch <= 5 && !(await this.chapter5())) return;
    if (ch <= 6 && !(await this.chapter6())) return;
    await this.part('guide:end', async () => this.guideStep('boss8', 'the Guide stands at its last page'));
    await this.part('loop', async () => this.loopRound());
  }
  /** Development only: skips to chapter `from` (2..6) with grants and flags. A run that uses it proves nothing before it. */
  async skipTo(from: string): Promise<number> {
    const ch = Number(from), { a } = this;
    this.log(`DEV SKIP to chapter ${ch}: everything before it is given, nothing before it is proved`);
    for (const k of Object.keys(SOURCES)) this.proved.add(k);
    for (const k of ['#planks', 'iron_bar', 'gold_bar', 'lumenite', 'cinder_bar', 'umbrite_bar', 'noctrium_bar', 'aether_bar', 'prism_bar', 'eclipse_bar', 'glass', 'moon_sliver', 'heartroot', 'scorched_core', 'warden_sigil', 'queen_spore', 'storm_plume', 'prism_heart', 'eclipse_ember', 'stone', 'flint', 'mana_crystal']) this.proved.add(k);
    this.base = [Math.floor(a.body.x), Math.round(a.body.y), Math.floor(a.body.z)];
    const bosses = [0, 0, 1, 2, 3, 5, 6][ch] ?? 0;
    for (let n = 1; n <= bosses; n++) await a.cmd(`flag boss:${n}`);
    const tier = ['wood', 'stone', 'stone', 'iron', 'cinder', 'noctrium', 'aether'][ch] ?? 'iron';
    for (const q of this.crew) { await q.cmd(`gear ${TIER_KEYS.indexOf(tier)}`); await this.kit(q); }
    const st: [string, string][] = [['workbench', 'workbench'], ['furnace', 'forge1'], ['anvil', 'anvil']];
    if (ch >= 3) st.push(['tinker_bench', 'tinker']);
    if (ch >= 4) st.push(['emberforge', 'forge2']);
    if (ch >= 5) st.push(['voidkiln', 'forge3']);
    if (ch >= 6) st.push(['prism_crucible', 'forge4']);
    for (const [k, name] of st) { await a.cmd(`give ${k} 1`); await a.until(() => a.count(k) > 0, 3000, k).catch(() => {}); this.stations.set(name, await this.put(a, k)); }
    for (const k of ['heartroot', 'scorched_core', 'warden_sigil', 'queen_spore', 'storm_plume', 'prism_heart'].slice(0, bosses)) await a.cmd(`give ${k} 4`);
    return ch;
  }

  // ---- I. Empty Hands -------------------------------------------------------------------------------------------------

  async chapter1(): Promise<boolean> {
    const { a } = this;
    this.base = [Math.floor(a.body.x), Math.round(a.body.y), Math.floor(a.body.z)];
    if (!(await this.part('guide:wood', async () => { await this.gather(a, '#log', 6); return this.guideStep('wood', `${this.count(a, '#log')} logs`); }))) return false;
    if (!(await this.part('guide:bench', async () => {
      await this.home(a);
      const log = this.firstOf(a, '#log')!, planks = log.replace('_log', '_planks');
      await this.make(a, planks, 3);
      this.proved.add('#planks');
      await this.make(a, 'workbench');
      this.stations.set('workbench', await this.put(a, 'workbench'));
      return this.guideStep('bench', `placed at ${this.stations.get('workbench')!.join(' ')}`);
    }))) return false;
    if (!(await this.part('guide:woodpick', async () => {
      await this.make(a, 'stick', 2);
      await this.make(a, 'wood_pickaxe');
      await this.kit(a);
      return this.guideStep('woodpick');
    }))) return false;
    if (!(await this.part('guide:stonepick', async () => {
      await this.gather(a, 'cobble', 12);
      await this.home(a);
      await this.make(a, 'stone_pickaxe'); await this.make(a, 'stone_sword'); await this.make(a, 'stone_axe');
      await this.kit(a);
      return this.guideStep('stonepick');
    }))) return false;
    if (!(await this.part('guide:torch', async () => {
      await this.gather(a, 'coal', 3);
      await this.home(a);
      await this.make(a, 'torch', 2);
      return this.guideStep('torch');
    }))) return false;
    if (!(await this.part('guide:furnace', async () => {
      await this.need(a, 'cobble', 8);
      await this.make(a, 'furnace');
      this.stations.set('forge1', await this.put(a, 'furnace'));
      return this.guideStep('furnace');
    }))) return false;
    await this.part('bed', async () => {
      await this.need(a, 'fiber', 3);
      await this.home(a);
      for (const q of this.crew) {
        await this.make(a, 'bedroll');
        const c = await this.put(a, 'bedroll');
        if (q !== a) await this.go(q, c[0], c[1], c[2] + 1, 2);
        await q.use(c[0], c[1], c[2]);
        await q.until(() => q.invc.bed?.join() === c.join(), 4000, 'the bed').catch(() => {});
        if (q === a) this.bedAt = c;
      }
      const ps = await this.ctx.players();
      return this.step('bed', ps.every((p) => !!p.bed), `gathered fiber, made a bedroll at the workbench and laid a hand on it: near ends ${ps.map((p) => p.name + ' ' + (p.bed?.join(' ') ?? 'none')).join(', ')}`);
    });
    this.log(`chapter I done; quest at ${(await this.ctx.shared()).quest}`);
    return true;
  }

  // ---- arming ------------------------------------------------------------------------------------------------------

  /** Each bot makes its own pick and the weapon of its job in the tier `t`, from bars the run has smelted. */
  async arm(t: string): Promise<string[]> {
    const out: string[] = [], ti = TIER_KEYS.indexOf(t);
    for (const [i, q] of this.crew.entries()) {
      const job = this.jobs[i];
      const want = [`${t}_pickaxe`, `${t}_sword`];
      if (job === 'ranged') want.push(`${t}_bow`);
      if (job === 'magic' && ti >= 2 && this.stations.has('runeloom')) want.push(`${t}_staff`);
      for (const k of want) {
        if (q.count(k) || !ITEMS.has(k)) continue;
        try { await this.make(q, k); out.push(`${q.name} ${k}`); } catch (e) { this.log(`${q.name} could not make ${k}: ${(e as Error).message}`); }
      }
      if (job === 'ranged') {
        const arrow = ti >= 4 && this.proved.has('cinder_bar') ? 'ember_arrow' : ti >= 2 ? 'barbed_arrow' : 'arrow';
        if (this.count(q, arrow) < 40) try { await this.make(q, arrow, 4); out.push(`${q.name} ${arrow}`); } catch (e) { this.log(`${q.name} arrows: ${(e as Error).message}`); }
      }
      if (job === 'magic') await this.need(q, 'mana_crystal', 0).catch(() => {});
      await this.kit(q);
    }
    await this.close(this.a);
    return out;
  }

  // ---- the eight ---------------------------------------------------------------------------------------------------

  readonly lastPos = new Map<number, Cell>();
  /** The altar of the fight under way, whose leash a bot keeps inside. */
  altar: Cell | null = null;
  /** One of the eight: the crew at its arena, the offering laid on the altar, the fight, the flag and each one's share. */
  async boss(n: number): Promise<boolean> {
    for (let t = 1; ; t++) {
      const r = await this.bossOnce(n, t);
      if (r !== 'again' || t >= 3) return r === true;
      this.log(`boss ${n}: try ${t + 1}`);
    }
  }
  async bossOnce(n: number, tryN: number): Promise<boolean | 'again'> {
    const def = BOSSES[n - 1], dim = n === 4 ? 1 : n === 6 ? 2 : 0, { a, crew, ctx } = this;
    const offering = [...ITEMS.values()].find((i) => i.use === 'summon' + n)!.key;
    for (const q of crew) if (q.dim !== dim) throw new Error(`${q.name} is in realm ${q.dim}, not ${dim}`);
    if (!a.count(offering)) throw new Error(`no ${offering}`);
    const loc = locate('arena' + n, a.body.x, a.body.z, a.seed, dim === 0 ? this.cl : null, a.gen);
    if (!loc) throw new Error('no arena' + n);
    await this.go(a, loc[0], loc[1] + 2, loc[2], 12);
    let alt: Cell | undefined;
    for (let i = 0; i < 10 && !alt; i++) { alt = this.scan(a, new Set([B['altar' + n]]))[0]; if (!alt) await a.wait(400); }
    if (!alt) throw new Error(`no altar${n} near the arena at ${loc.join(' ')}`);
    for (const [i, q] of crew.entries()) await this.go(q, alt[0] + 2 + i, alt[1], alt[2] + 2, 4);
    if (n === 7) { await this.hour(a, 0.6); await a.wait(500); }
    const coins0 = crew.map((q) => q.invc.inv.coins), fl0 = crew.map((q) => q.floaters.length);
    const d0 = (await ctx.shared()).standing.h;
    await this.hold(a, offering);
    await a.use(alt[0], alt[1], alt[2]);
    let m: HostMob | undefined;
    for (let i = 0; i < 25 && !m; i++) { m = (await ctx.mobs(dim)).find((x) => x.key === def.key); if (!m) await a.wait(300); }
    if (!m) throw new Error(`the altar took no offering (${this.said[0].slice(-2).join(' / ')})`);
    const t0 = performance.now(), id = m.id;
    const watch = setInterval(() => { void ctx.mobs(dim).then((l) => { const x = l.find((y) => y.id === id); if (x) this.lastPos.set(id, [x.x, x.y, x.z]); }).catch(() => {}); }, 700);
    let dead = false;
    this.altar = alt;
    try { dead = await this.fight(crew, id, 25 * 60000, dim); } finally { clearInterval(watch); this.altar = null; }
    const secs = (performance.now() - t0) / 1000;
    const hostP = (await ctx.players()).map((p) => `${p.name} ${p.state} ${p.dead ? 'dead' : ''}`).join(', ');
    if (!dead) return this.step(`boss:${n}`, false, `${def.name} still up after ${secs.toFixed(0)} s (${hostP})`);
    await a.until(() => a.flags.has('boss:' + n), 10000, 'the flag').catch(() => {});
    if (!a.flags.has('boss:' + n)) {
      const why = `${def.name} left the fight after ${secs.toFixed(0)} s without dying: withdrawn (${this.said[0].slice(-3).join(' / ')}; ${hostP}; rej ${a.counts.rej}; deaths ${crew.map((q) => q.counts.deaths).join(' ')})`;
      for (const q of crew) await this.upkeep(q);
      // the offering comes back to the one who laid it when the fight is lost this way: the crew goes again
      if (tryN < 3) {
        this.log(why);
        // a fall loses the offering (only a fight broken off by a link that drops gives it back): another is made at home
        if (!a.count(offering)) {
          for (const q of crew) if (q.dim !== 0) await this.cross(null, 0, dim === 1 ? 1 : 2).catch(() => false);
          await this.home(a); await this.make(a, offering);
        }
        for (const q of crew) if (q.dim !== dim) await this.toRealm(q, dim);
        return 'again';
      }
      return this.step(`boss:${n}`, false, why);
    }
    await a.until(() => a.flags.has('boss:' + n), 10000, 'the flag').catch(() => {});
    const at = this.lastPos.get(id);
    if (at) for (const q of crew) { await this.go(q, at[0], at[1], at[2], 4).catch(() => {}); await this.pickup(q, 10); }
    await sleep(1500);
    const loot = def.drops.filter((d) => d[1] >= 1).map((d) => d[0]);
    // what the kill paid is had by play from here on
    for (const k of loot) if (crew.some((q) => q.count(k) > 0)) this.proved.add(k);
    const got = crew.map((q) => `${q.name} ${loot.filter((k) => q.count(k)).join('+') || 'nothing'} +${q.invc.inv.coins - coins0[crew.indexOf(q)]}c, ${q.floaters.length - fl0[crew.indexOf(q)]} numbers`);
    const d1 = (await ctx.shared()).standing.h;
    if (n === 7) await a.cmd('time 1.2');
    return this.step(`boss:${n}`, a.flags.has('boss:' + n), `${def.name} (${def.key}) summoned with ${offering} at altar${n} ${alt.join(' ')} in realm ${dim} and killed in ${secs.toFixed(0)} s; flag boss:${n}; householders ${d0} to ${d1}; ${got.join('; ')}`);
  }

  // ---- gates ---------------------------------------------------------------------------------------------------------

  /** Sets the gate kit `kit` on open ground near the base and returns the foot cell; the frame runs along x. */
  async setGate(q: Bot, kit: string): Promise<Cell> {
    const v = q.vox, [bx, , bz] = this.base;
    const centers: [number, number][] = [[bx, bz]];
    if (this.houses[0]) centers.push([this.houses[0][0], this.houses[0][2]]);
    let foot: Cell | null = null;
    for (const [cx, cz] of centers) {
      for (let r = 6; r < 80 && !foot; r += 2) for (let k = 0; k < 32 && !foot; k++) {
        const x = Math.round(cx + Math.cos(k * Math.PI / 16) * r), z = Math.round(cz + Math.sin(k * Math.PI / 16) * r), y = this.top(q, x, z);
        if (y < 0) continue;
        let ok = true;
        for (let s = -1; s <= 2 && ok; s++) { for (let h = 0; h <= 4 && ok; h++) ok = T_REPLACE[v.getBlock(x + s, y + h, z)] === 1 && !T_LIQUID[v.getBlock(x + s, y + h, z)]; ok &&= T_SOLID[v.getBlock(x + s, y - 1, z)] === 1; }
        // a standing place in front, on the same ground, to walk in from
        ok &&= T_SOLID[v.getBlock(x, y - 1, z - 1)] === 1 && passable(v.getBlock(x, y, z - 1)) && passable(v.getBlock(x, y + 1, z - 1)) && T_SOLID[v.getBlock(x + 1, y - 1, z - 1)] === 1;
        if (ok && ![...this.stations.values()].some((c) => Math.abs(c[0] - x) < 4 && Math.abs(c[2] - z) < 3)) foot = [x, y, z];
      }
    }
    if (!foot) throw new Error('no open ground for a gate near the base');
    await this.tpTo(q, foot[0] + 0.5, foot[1] + 0.02, foot[2] - 2.5);
    await this.hold(q, kit);
    q.lookAt(foot[0] + 0.5, foot[1] - 0.5, foot[2] + 0.5);
    const seq = q.invc.nextSeq();
    q.invc.internal(seq, { o: '_held', n: 1 });
    q.session.act({ t: 'item', seq, slot: q.invc.inv.sel, at: foot, ax: true });
    await q.settle().catch(() => {});
    const sheet = kit === 'hollow_gate_kit' ? B.hollow_portal : B.rift_portal;
    await q.until(() => q.vox.getBlock(foot![0], foot![1] + 1, foot![2]) === sheet, 5000, 'the gate').catch(() => {});
    if (q.vox.getBlock(foot[0], foot[1] + 1, foot[2]) !== sheet) throw new Error(`the gate did not rise at ${foot.join(' ')} (${this.said[this.crew.indexOf(q)].slice(-2).join(' / ')})`);
    return foot;
  }
  /** One bot back to realm `dim` after a fall sent it home: through the crew's gate. */
  async toRealm(q: Bot, dim: number): Promise<void> {
    if (q.dim === dim) return;
    const foot = dim === 1 ? this.gate1 : this.gate2;
    if (!foot) return;
    await this.tpTo(q, foot[0] + 0.5, foot[1] + 0.02, foot[2] - 1.5).catch(() => {});
    walkInto(q, foot[0] + 0.5, foot[2] + 0.5, 8000);
    await q.until(() => q.dim === dim && q.ready, 45000, `${q.name} across`).catch(() => {});
    await q.loaded().catch(() => {});
  }
  /** The crew walks into the gate whose foot is `foot` (on the living ground), or back through the gate it arrived by. */
  async cross(foot: Cell | null, to: 0 | 1 | 2, kind: 1 | 2): Promise<boolean> {
    for (const q of this.crew) await this.close(q);
    await Promise.all(this.crew.map(async (q, i) => {
      if (q.dim === to) return;
      const from = q.dim;
      let sx: number, sz: number, sy: number, along = true;
      if (from === 0 && foot) { sx = foot[0] + (i % 2) + 0.5; sz = foot[2] + 0.5; sy = foot[1] + 1; }
      else {
        // the gate a crossing raised: its sill is the cell in front of its sheet
        const g = (await this.ctx.shared()).gates.filter((x) => x.dim === from && x.kind === kind).sort((p, r) => Math.hypot(p.x - q.body.x, p.z - q.body.z) - Math.hypot(r.x - q.body.x, r.z - q.body.z))[0];
        if (!g) throw new Error(`no gate of kind ${kind} in realm ${from}`);
        along = g.alongX;
        sx = g.x + (along ? (i % 2) : 0) + 0.5; sz = g.z + (along ? 0 : (i % 2)) + 0.5; sy = g.y + 1;
      }
      // in front of the sheet: on the living ground the side the bot set it from, elsewhere the gate's own sill (gateStand);
      // keep strictly out of the portal column (r=0) so tickPortal arms p.portalArmed before walking in
      const [fx, fz] = from === 0 && foot ? [sx, sz - 1] : along ? [sx, sz + 1] : [sx + 1, sz];
      const st = this.standNear(q, fx, from === 0 && foot ? foot[1] : sy, fz, 0, 2);
      await this.tpTo(q, st ? st[0] + 0.5 : fx, (st ? st[1] : sy) + 0.02, st ? st[2] + 0.5 : fz).catch(() => {});
      await q.wait(300);
      walkInto(q, sx, sz, 8000);
      await q.until(() => q.dim === to && q.ready, 45000, `${q.name} across`).catch(() => {});
      if (q.dim !== to) { await this.tpTo(q, sx, sy + 0.02, sz).catch(() => {}); await q.until(() => q.dim === to && q.ready, 45000, `${q.name} across`).catch(() => {}); }
      await q.loaded().catch(() => {});
    }));
    const ok = this.crew.every((q) => q.dim === to);
    if (!ok) await this.step(`cross:${to}`, false, `not every bot crossed: ${this.crew.map((q) => `${q.name} in ${q.dim} at ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}`).join(', ')}`);
    return ok;
  }

  // ---- the house -----------------------------------------------------------------------------------------------------

  /** A row of `n` rooms, each a guest bed, a torch and a door in walls of rubble, built block by block from the porch. */
  async house(q: Bot, n: number): Promise<Cell[]> {
    await this.close(q);
    await this.upkeep(q);
    const v = q.vox, W = 4 * n + 1, bx = Math.floor(q.body.x), bz = Math.floor(q.body.z);
    const logs = new Set(BLOCKS.filter((b) => b.key.endsWith('_log') || b.key.endsWith('_leaves') || b.key === 'gloom_stem').map((b) => b.id));
    let best: { x0: number; z0: number; G: number; cost: number } | null = null;
    // each column's top ground once: the highest solid or liquid cell, and whether a tree stands there
    const tops = new Map<number, [number, boolean]>();
    const colTop = (x: number, z: number): [number, boolean] | null => {
      const k = (x + 4096) * 8192 + z + 4096;
      let t = tops.get(k);
      if (t) return t;
      if (!v.ready(x, z)) return null;
      // the ground under any tree: logs and leaves are dug or built round
      let y = 250; while (y > 2 && ((!T_SOLID[v.getBlock(x, y, z)] && !T_LIQUID[v.getBlock(x, y, z)]) || logs.has(v.getBlock(x, y, z)))) y--;
      const bad = T_LIQUID[v.getBlock(x, y, z)] === 1;
      t = [y, bad]; tops.set(k, t); return t;
    };
    for (let dx = -28; dx <= 12; dx += 2) for (let dz = -20; dz <= 20; dz += 2) {
      const x0 = bx + dx, z0 = bz + dz;
      if ([...this.stations.values()].some((c) => c[0] >= x0 - 2 && c[0] <= x0 + W + 1 && c[2] >= z0 - 3 && c[2] <= z0 + 5)) continue;
      let lo = 999, hi = -1, bad = false;
      for (let x = x0; x <= x0 + W - 1 && !bad; x++) for (let z = z0 - 1; z <= z0 + 3 && !bad; z++) {
        const t = colTop(x, z);
        if (!t || t[1]) { bad = true; break; }
        lo = Math.min(lo, t[0]); hi = Math.max(hi, t[0]);
      }
      if (bad || hi - lo > 7) continue;
      const cost = (hi - lo) * 10 + Math.hypot(dx, dz) / 4;
      if (!best || cost < best.cost) best = { x0, z0, G: hi, cost };
    }
    if (!best) throw new Error(`no ground for a house near ${bx} ${bz}`);
    const { x0, z0, G } = best;
    this.log(`the house: ${n} rooms from ${x0} ${G} ${z0}`);
    const cells: Cell[] = [], doors: Cell[] = [], beds: Cell[] = [], torches: Cell[] = [];
    for (let x = x0; x < x0 + W; x++) for (let z = z0 - 1; z <= z0 + 3; z++) cells.push([x, G, z]);
    for (let x = x0; x < x0 + W; x++) for (const y of [G + 1, G + 2]) {
      cells.push([x, y, z0 + 3]);
      const room = Math.floor((x - x0) / 4), door = x === x0 + room * 4 + 2;
      if (!door) cells.push([x, y, z0]);
    }
    for (let k = 0; k <= n; k++) for (const y of [G + 1, G + 2]) for (const z of [z0 + 1, z0 + 2]) cells.push([x0 + 4 * k, y, z]);
    const roof: Cell[] = [];
    for (let x = x0; x < x0 + W; x++) for (let z = z0; z <= z0 + 3; z++) roof.push([x, G + 3, z]);
    for (let k = 0; k < n; k++) { beds.push([x0 + 4 * k + 1, G + 1, z0 + 2]); torches.push([x0 + 4 * k + 3, G + 1, z0 + 2]); doors.push([x0 + 4 * k + 2, G + 1, z0]); }
    const blocks = cells.length + roof.length;
    await this.need(q, 'cobble', Math.min(blocks + 10, 400));
    await this.hot(q, 'cobble');
    // clear the rooms: what grows or stands there
    const inside: Cell[] = [];
    for (let k = 0; k < n; k++) for (let x = x0 + 4 * k + 1; x <= x0 + 4 * k + 3; x++) for (const y of [G + 1, G + 2]) for (const z of [z0 + 1, z0 + 2]) inside.push([x, y, z]);
    for (const x of doors) inside.push(x, [x[0], x[1] + 1, x[2]]);
    // from the porch in front; on later passes from behind the house and from the roof, for what the porch cannot reach
    const standAt = async (x: number, side = 0): Promise<void> => {
      if (q.invc.dead || q.invc.stats.dead) await this.upkeep(q);
      const c = Math.min(Math.max(x, x0), x0 + W - 1);
      if (side === 0) {
        const st = this.standNear(q, c, G + 1, z0 - 1, 1, 3);
        await this.tpTo(q, (st ? st[0] : c) + 0.5, (st ? st[1] : G + 1) + 0.02, (st ? st[2] : z0 - 1) + 0.5);
      } else if (side === 1) {
        const st = this.standNear(q, c, G + 1, z0 + 5, 2, 4);
        await this.tpTo(q, (st ? st[0] : c) + 0.5, (st ? st[1] : G + 4) + 0.02, (st ? st[2] : z0 + 5) + 0.5);
      } else {
        const st = this.standNear(q, c, G + 4, z0 + 1, 1, 3);
        await this.tpTo(q, (st ? st[0] : c) + 0.5, (st ? st[1] : G + 4) + 0.02, (st ? st[2] : z0 + 1) + 0.5);
      }
      await q.until(() => q.body.onGround, 2000, 'standing').catch(() => {});
    };
    const solidOpaque = (c: Cell): boolean => T_SOLID[v.getBlock(...c)] === 1 && T_OPAQUE[v.getBlock(...c)] === 1;
    const placeAll = async (list: Cell[], k: string): Promise<number> => {
      let left = list.filter((c) => !(k === 'cobble' ? solidOpaque(c) : v.getBlock(...c) === item(k).block));
      for (let pass = 0; pass < 6 && left.length; pass++) {
        for (let sx = x0; sx < x0 + W + 3; sx += 4) {
          const here = left.filter((c) => Math.abs(c[0] - sx) <= 3);
          if (!here.length) continue;
          await standAt(sx, pass < 2 ? 0 : pass < 4 ? 1 : 2);
          for (const c of here) {
            // a wall cell grown over (leaves) is cleared first; a bed or door just set is never taken up again
            if (k === 'cobble' && T_SOLID[v.getBlock(...c)] && !T_OPAQUE[v.getBlock(...c)] && !BLOCKS[v.getBlock(...c)].door && !BLOCKS[v.getBlock(...c)].use) await this.dig(q, c).catch(() => false);
            if (dist3(c, q.body.x, q.body.y + EYE, q.body.z) > 4.8) continue;
            if (k === 'door') { q.lookAt(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5); const hit = { hit: true, x: c[0], y: c[1] - 1, z: c[2], nx: 0, ny: 1, nz: 0, id: v.getBlock(c[0], c[1] - 1, c[2]), dist: 1 }; const held = await this.hold(q, 'door'); const put = q.blocks.placeDoor(hit); await q.settle().catch(() => {}); if (!BLOCKS[v.getBlock(...c)].door) this.log(`door at ${c.join(' ')}: held ${held} (${q.count('door')}), sent ${put}, cell ${BLOCKS[v.getBlock(...c)].key}, over ${BLOCKS[v.getBlock(c[0], c[1] + 1, c[2])].key}, under ${BLOCKS[v.getBlock(c[0], c[1] - 1, c[2])].key}`); continue; }
            const hk = await this.hot(q, k);
            const sent = q.put(c[0], c[1], c[2], k);
            if (k !== 'cobble' && !sent) this.log(`put ${k} at ${c.join(' ')}: hot ${hk} slot ${q.hotbar(k)} sent ${sent}; cell ${BLOCKS[v.getBlock(...c)].key} under ${BLOCKS[v.getBlock(c[0], c[1] - 1, c[2])].key}; me ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}`);
          }
          await q.settle(8000).catch(() => {});
        }
        left = left.filter((c) => !(k === 'cobble' ? solidOpaque(c) : v.getBlock(...c) === item(k).block || (k === 'door' && BLOCKS[v.getBlock(...c)].door)));
      }
      return left.length;
    };
    for (const c of inside) if (T_SOLID[v.getBlock(...c)]) { await standAt(c[0]); await this.dig(q, c).catch(() => false); }
    let miss = await placeAll(cells, 'cobble');
    if (miss) this.log(`${miss} wall cells not placed`);
    // each room furnished in turn: what it takes made when the pack has none
    let missB = 0, missT = 0, missD = 0;
    for (let k = 0; k < n; k++) {
      for (const [list, key] of [[beds, 'guest_bed'], [torches, 'torch'], [doors, 'door']] as const) {
        const c = list[k], done = (): boolean => (key === 'door' ? BLOCKS[v.getBlock(...c)].door : v.getBlock(...c) === item(key).block);
        if (done()) continue;
        const c0 = this.count(q, key);
        if (c0 < 1) await this.make(q, key).then((m) => this.log(`made ${m} ${key}`)).catch((e: Error) => this.log(`${key}: ${e.message}`));
        const c1 = this.count(q, key);
        await this.close(q);
        if (k === 0) this.log(`${key}: ${c0} then ${c1} then ${this.count(q, key)} after closing`);
        const m = await placeAll([c], key);
        if (m) { if (key === 'guest_bed') missB++; else if (key === 'torch') missT++; else missD++; this.log(`room ${k}: ${key} not placed; ${await this.diag(q)}; pack ${q.invc.inv.slots.map((x) => (x ? x.k + ' ' + x.n : '-')).join(', ')}`); }
      }
    }
    if (missB + missT + missD) this.log(`${missB} beds, ${missT} torches, ${missD} doors not placed`);
    await this.need(q, 'cobble', roof.length + 5);
    miss = await placeAll(roof, 'cobble'); if (miss) this.log(`${miss} roof cells not placed`);
    return beds;
  }

  // ---- II. Iron and Root -----------------------------------------------------------------------------------------------

  async chapter2(): Promise<boolean> {
    const { a } = this;
    if (!(await this.part('guide:iron', async () => { await this.bars(a, 'iron_ore', 'forge1', 3); return this.guideStep('iron', `${a.count('iron_bar')} iron bars`); }))) return false;
    if (!(await this.part('guide:anvil', async () => {
      await this.home(a); await this.make(a, 'anvil');
      this.stations.set('anvil', await this.put(a, 'anvil'));
      return this.guideStep('anvil', `placed at ${this.stations.get('anvil')!.join(' ')}`);
    }))) return false;
    if (!(await this.part('guide:ironpick', async () => {
      await this.make(a, 'iron_pickaxe');
      const armed = await this.arm('iron');
      return this.guideStep('ironpick', armed.join(', '));
    }))) return false;
    if (!(await this.part('guide:house', async () => {
      const s0 = (await this.ctx.shared()).standing;
      await this.need(a, 'hide', 3);
      // on ground near the base, or a little way off where the base's ground is broken
      for (const [dx, dz] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40], [60, 60], [-60, -60]]) {
        await this.go(a, this.base[0] + dx, this.base[1], this.base[2] + dz, 8).catch(() => {});
        try { this.houses = await this.house(a, 7); break; } catch (e) { this.log((e as Error).message); }
      }
      if (!this.houses.length) throw new Error('no ground for a house anywhere near');
      await this.go(a, this.houses[0][0], this.houses[0][1], this.houses[0][2] - 3, 3);
      await a.until(() => a.flags.has('npc:wayfinder'), 30000, 'Desik').catch(() => {});
      await a.wait(1500);
      const s1 = (await this.ctx.shared()).standing;
      await this.step('standing', s1.h > s0.h && s1.s < s0.s, `a householder housed moves standing with both peoples: householders ${s0.h} to ${s1.h}, sand ${s0.s} to ${s1.s}; flags ${[...a.flags].filter((f) => f.startsWith('npc:')).join(' ')}`);
      return this.guideStep('house', `rooms with guest beds at ${this.houses.map((c) => c.join(',')).join(' ')}`);
    }))) return false;
    if (!(await this.part('guide:idol', async () => {
      await this.home(a);
      await this.make(a, 'verdant_idol');
      return this.guideStep('idol');
    }))) return false;
    if (!(await this.part('boss:1', async () => this.boss(1)))) return false;
    await this.guideStep('boss1');
    await this.skills('after Vanahar');
    return true;
  }

  async skills(when: string): Promise<void> {
    await this.part(`skills:${when}`, async () => {
      const got = await this.learn();
      const host = await this.ctx.players();
      const full = this.crew.every((q, i) => PATHS[this.jobs[i]].every((id, j) => q.invc.stats.sk.charCodeAt(nodeIndex(id)) - 48 >= PATHS[this.jobs[i]].slice(0, j + 1).filter((x) => x === id).length));
      return this.step(`skills:${when}`, got.length > 0 || full, `taken ${got.join(', ') || (full ? 'nothing: every path is whole' : 'nothing')}; host ranks ${host.map((p) => p.name + ' ' + NODES.map((nd, i) => (p.sk[i] !== '0' ? nd.id + p.sk[i] : '')).filter(Boolean).join(' ')).join('; ')}`);
    });
  }

  // ---- III. The Deep Stone -----------------------------------------------------------------------------------------------

  async chapter3(): Promise<boolean> {
    const { a } = this;
    if (!(await this.part('guide:tinker', async () => {
      await this.home(a); await this.make(a, 'tinker_bench');
      this.stations.set('tinker', await this.put(a, 'tinker_bench'));
      return this.guideStep('tinker');
    }))) return false;
    if (!(await this.part('guide:lumenite', async () => { await this.need(a, 'lumenite', 3); this.proved.add('lumenite'); return this.guideStep('lumenite'); }))) return false;
    if (!(await this.part('guide:lumpick', async () => { await this.make(a, 'lumenite_pickaxe'); await this.arm('lumenite'); return this.guideStep('lumpick'); }))) return false;
    await this.part('runeloom', async () => {
      await this.home(a); await this.make(a, 'runeloom'); this.stations.set('runeloom', await this.put(a, 'runeloom'));
      await this.arm('lumenite');
      return this.step('runeloom', true, `the Line Frame made of a geode's crystal and placed at ${this.stations.get('runeloom')!.join(' ')}`);
    });
    await this.part('harm:matter', async () => this.harmMatter());
    if (!(await this.part('guide:lure', async () => {
      await this.need(a, 'sandstone', 2);
      await this.bars(a, 'gold_ore', 'forge1', 1);
      await this.need(a, 'raw_meat', 1);
      await this.harmBurn();
      await this.need(a, 'ember_dust', 1);
      await this.home(a);
      await this.make(a, 'sunken_lure');
      return this.guideStep('lure');
    }))) return false;
    if (!(await this.part('boss:2', async () => this.boss(2)))) return false;
    await this.guideStep('boss2');
    await this.skills('after Maruhar');
    await this.part('rework', async () => this.rework());
    await this.part('ask', async () => this.asks());
    if (!(await this.part('guide:emberforge', async () => {
      await this.need(a, 'deepstone', 8);
      await this.home(a); await this.make(a, 'emberforge');
      this.stations.set('forge2', await this.put(a, 'emberforge'));
      return this.guideStep('emberforge');
    }))) return false;
    if (!(await this.part('guide:cinder', async () => { await this.bars(a, 'cindrite_ore', 'forge2', 5); const g = await this.guideStep('cinder'); await this.arm('cinder'); return g; }))) return false;
    if (!(await this.part('guide:bell', async () => {
      await this.need(a, 'shade_essence', 2); await this.need(a, 'bone', 2);
      await this.home(a); await this.make(a, 'warden_bell');
      return this.guideStep('bell');
    }))) return false;
    if (!(await this.part('boss:3', async () => this.boss(3)))) return false;
    await this.guideStep('boss3');
    await this.skills('after Kankal');
    return true;
  }

  // ---- IV. Under the World -----------------------------------------------------------------------------------------------

  async chapter4(): Promise<boolean> {
    const { a, crew } = this;
    await this.part('turn:dark', async () => this.darkNight());
    if (!(await this.part('guide:gate1', async () => {
      await this.need(a, 'nightglass', 7);
      await this.home(a); await this.make(a, 'hollow_gate_kit');
      return this.guideStep('gate1');
    }))) return false;
    if (!(await this.part('guide:dim1', async () => {
      this.gate1 = await this.setGate(a, 'hollow_gate_kit');
      const ok = await this.cross(this.gate1, 1, 1);
      if (!ok) throw new Error(`the crew did not all cross: ${crew.map((q) => q.name + ' ' + q.dim).join(', ')}`);
      return this.guideStep('dim1', `the gate at ${this.gate1.join(' ')}; the crew in the hollow at ${a.body.x.toFixed(0)} ${a.body.y.toFixed(0)} ${a.body.z.toFixed(0)}`);
    }))) return false;
    await this.part('turn:unsupplied', async () => {
      const h0 = (await this.ctx.shared()).standing.h;
      await this.hour(a, 0.4995);
      let s = await this.ctx.shared();
      for (let i = 0; i < 40 && !(s.night?.uns && s.clock % 1 >= 0.5); i++) { await a.wait(300); s = await this.ctx.shared(); }
      await a.wait(2500); s = await this.ctx.shared();
      await this.hour(a, 0.05);
      return this.step('turn:unsupplied', !!s.night?.uns && s.standing.h < h0, `night ${JSON.stringify({ day: s.night?.day, uns: s.night?.uns })}, clock ${s.clock.toFixed(3)}; ` + `with the whole crew in the hollow at dusk the night is unsupplied: householders ${h0} to ${s.standing.h}`);
    });
    if (!(await this.part('guide:umbrite', async () => {
      if (!this.proved.has('umbrite_bar')) await this.gather(a, 'umbrite_ore', 2);
      await this.need(a, 'gloomstone', 8); await this.need(a, 'glowshroom', 1); await this.need(a, 'spore_sac', 3);
      await this.need(a, 'moth_dust', 1);
      if (!(await this.cross(null, 0, 1))) throw new Error('could not come back from the hollow');
      await this.bars(a, 'umbrite_ore', 'forge2', 5);
      const g = await this.guideStep('umbrite');
      await this.arm('umbrite');
      return g;
    }))) return false;
    if (!(await this.part('guide:censer', async () => { await this.home(a); await this.make(a, 'spore_censer'); return this.guideStep('censer'); }))) return false;
    if (!(await this.part('boss:4', async () => {
      if (!(await this.cross(this.gate1, 1, 1))) throw new Error('could not cross to the hollow');
      // the Antar pick digs Tala, which the Jalit one could not
      await this.need(a, 'noctrium_ore', 2);
      return this.boss(4);
    }))) return false;
    await this.guideStep('boss4');
    if (!(await this.cross(null, 0, 1))) return false;
    await this.skills('after Guhamat');
    if (!(await this.part('guide:voidkiln', async () => { await this.home(a); await this.make(a, 'voidkiln'); this.stations.set('forge3', await this.put(a, 'voidkiln')); return this.guideStep('voidkiln'); }))) return false;
    if (!(await this.part('guide:noctrium', async () => { await this.bars(a, 'noctrium_ore', 'forge3', 6); const g = await this.guideStep('noctrium'); await this.arm('noctrium'); return g; }))) return false;
    return true;
  }

  // ---- V. Above the World ------------------------------------------------------------------------------------------------

  async chapter5(): Promise<boolean> {
    const { a } = this;
    if (!(await this.part('guide:kite', async () => {
      await this.home(a);
      await this.need(a, 'mana_crystal', 2);
      await this.make(a, 'weave', 2);
      await this.need(a, 'feather', 3);
      await this.make(a, 'storm_kite');
      return this.guideStep('kite');
    }))) return false;
    if (!(await this.part('boss:5', async () => this.boss(5)))) return false;
    await this.guideStep('boss5');
    await this.skills('after Jimut');
    if (!(await this.part('guide:gate2', async () => { await this.home(a); await this.make(a, 'rift_gate_kit'); return this.guideStep('gate2'); }))) return false;
    if (!(await this.part('guide:dim2', async () => {
      this.gate2 = await this.setGate(a, 'rift_gate_kit');
      if (!(await this.cross(this.gate2, 2, 2))) throw new Error('the crew did not all cross to the islands');
      return this.guideStep('dim2', `the gate at ${this.gate2.join(' ')}`);
    }))) return false;
    if (!(await this.part('guide:aether', async () => {
      await this.need(a, 'aetherium_ore', 2); await this.need(a, 'riftstone', 8); await this.need(a, 'shard', 5);
      if (!(await this.cross(null, 0, 2))) throw new Error('could not come back from the islands');
      await this.bars(a, 'aetherium_ore', 'forge3', 5);
      const g = await this.guideStep('aether');
      await this.arm('aether');
      return g;
    }))) return false;
    if (!(await this.part('guide:lens', async () => {
      if (!this.proved.has('glass')) { await this.need(a, 'sand', 2); await this.smelt(a, 'forge1', 'sand', 1); this.proved.add('glass'); }
      await this.need(a, 'glass', 1);
      await this.home(a); await this.make(a, 'prism_lens');
      return this.guideStep('lens');
    }))) return false;
    if (!(await this.part('boss:6', async () => {
      if (!(await this.cross(this.gate2, 2, 2))) throw new Error('could not cross to the islands');
      await this.need(a, 'prismite_ore', 2);
      return this.boss(6);
    }))) return false;
    await this.guideStep('boss6');
    if (!(await this.cross(null, 0, 2))) return false;
    await this.skills('after Ratan');
    return true;
  }

  // ---- VI. The Dark Night --------------------------------------------------------------------------------------------------

  async chapter6(): Promise<boolean> {
    const { a } = this;
    if (!(await this.part('guide:crucible', async () => { await this.home(a); await this.make(a, 'prism_crucible'); this.stations.set('forge4', await this.put(a, 'prism_crucible')); return this.guideStep('crucible'); }))) return false;
    if (!(await this.part('guide:prism', async () => { await this.bars(a, 'prismite_ore', 'forge4', 5); const g = await this.guideStep('prism'); await this.arm('prism'); return g; }))) return false;
    if (!(await this.part('guide:slivers', async () => {
      while (a.count('moon_sliver') < 3 && this.darkTries < 4) await this.darkNight();
      if (a.count('moon_sliver') >= 3) this.proved.add('moon_sliver');
      return this.guideStep('slivers', `${a.count('moon_sliver')} slivers`);
    }))) return false;
    await this.part('runeloom:late', async () => {
      if (this.stations.has('runeloom')) return true;
      await this.home(a); await this.make(a, 'runeloom'); this.stations.set('runeloom', await this.put(a, 'runeloom'));
      return this.step('runeloom', true, `the Line Frame placed at ${this.stations.get('runeloom')!.join(' ')}`);
    });
    if (!(await this.part('guide:mask', async () => {
      await this.need(a, 'shade_essence', 2);
      await this.home(a); await this.make(a, 'eclipse_mask');
      return this.guideStep('mask');
    }))) return false;
    await this.part('elder', async () => this.elder());
    await this.part('map', async () => this.mapTravel());
    if (!(await this.part('boss:7', async () => this.boss(7)))) return false;
    await this.guideStep('boss7');
    await this.skills('after Kuranga');
    if (!(await this.part('guide:eclforge', async () => { await this.need(a, 'nightglass', 8); await this.home(a); await this.make(a, 'eclipse_forge'); this.stations.set('forge5', await this.put(a, 'eclipse_forge')); return this.guideStep('eclforge'); }))) return false;
    if (!(await this.part('guide:eclipse', async () => { await this.bars(a, 'eclipsium_ore', 'forge5', 3); return this.guideStep('eclipse'); }))) return false;
    if (!(await this.part('guide:key', async () => {
      await this.grant(a, 'eclipse_bar', 3 + 2 * this.crew.length);
      await this.home(a);
      await this.need(a, 'lumenite', 9); await this.make(a, 'lumenite_block');
      await this.need(a, 'moon_sliver', 2); await this.need(a, 'shard', 2);
      await this.make(a, 'cairn_key');
      await this.arm('eclipse');
      return this.guideStep('key');
    }))) return false;
    await this.part('store:cut', async () => this.stores());
    await this.part('standing:notch4', async () => this.grindStanding(1420));
    if (!(await this.part('boss:8', async () => this.boss(8)))) return false;
    await this.guideStep('boss8');
    await this.skills('after Nihan');
    return true;
  }

  // ---- the sides of the road --------------------------------------------------------------------------------------------

  /** A blow of an edge turned by a gnawer's stone, and a pick's blow going in (2.2). */
  async harmMatter(): Promise<boolean> {
    const { a } = this;
    const sword = await this.bestWeapon(a, 'melee');
    const p = this.standNear(a, a.body.x + 3, a.body.y, a.body.z, 4, 3)!;
    await a.cmd('freeze on');
    await a.cmd(`spawnat stonegnawer ${p[0] + 0.5} ${p[1]} ${p[2] + 0.5}`);
    let id = await this.nearestMob(a, 'stonegnawer', 5000);
    if (id < 0) throw new Error('no gnawer');
    const strike = async (k: string): Promise<{ text: string; color: string } | null> => {
      await this.hold(a, k);
      let m = (await this.ctx.mobs(a.dim)).find((x) => x.id === id);
      if (!m) {
        await a.cmd(`spawnat stonegnawer ${p[0] + 0.5} ${p[1]} ${p[2] + 0.5}`);
        id = await this.nearestMob(a, 'stonegnawer', 5000);
        m = (await this.ctx.mobs(a.dim)).find((x) => x.id === id);
      }
      if (!m) return null;
      await this.tpTo(a, m.x + 1.3, m.y + 0.02, m.z);
      const f0 = a.floaters.length;
      a.attack(id);
      await a.until(() => a.floaters.slice(f0).some((f) => /^\d+$/.test(f.text)), 4000, 'a number').catch(() => {});
      return a.floaters.slice(f0).find((f) => /^\d+$/.test(f.text)) ?? null;
    };
    // a crit is drawn in its own colour and hides the kind's: such a blow is struck again
    const CRIT = '#ffd34a', clean = async (w: string): Promise<{ text: string; color: string } | null> => {
      let f: { text: string; color: string } | null = null;
      for (let t = 0; t < 5 && (!f || f.color === CRIT); t++) { f = await strike(w); await a.wait(700); }
      return f;
    };
    const s = await clean(sword!);
    const pk = [...a.invc.inv.slots].filter((x) => x && item(x.k).tool?.kind === 'pick').sort((x, y) => item(y!.k).tool!.power - item(x!.k).tool!.power)[0]!.k;
    const k = await clean(pk);
    await a.cmd('freeze off');
    await this.fight([a], id, 20000);
    await this.bestWeapon(a);
    return this.step('harm:matter', !!s && !!k && s.color === FLOAT_TURNED && k.color === FLOAT_YIELDS, `on a Silahadak the ${sword} is turned (${s?.text} in ${s?.color}) and the ${pk} goes in (${k?.text} in ${k?.color})`);
  }
  /** God off: an Angar's ember sets the bot burning; stepping into water puts it out (2.3). */
  async harmBurn(): Promise<void> {
    await this.part('harm:state', async () => {
      const { a } = this;
      // find open water before catching fire so any seed has a pool within reach
      let w = this.scan(a, new Set([B.water]), 140).find((c) => passable(a.vox.getBlock(c[0], c[1] + 1, c[2])));
      for (let hop = 1; !w && hop <= 6; hop++) {
        await this.go(a, this.base[0] + Math.round(Math.cos(hop * 1.1) * hop * 90), 120, this.base[2] + Math.round(Math.sin(hop * 1.1) * hop * 90), 10).catch(() => {});
        w = this.scan(a, new Set([B.water]), 140).find((c) => passable(a.vox.getBlock(c[0], c[1] + 1, c[2])));
      }
      if (!w) return this.step('harm:state', false, 'no water found to put out a burn');
      await this.go(a, w[0] + 6, w[1] + 2, w[2], 8).catch(() => {});
      await a.cmd('god off'); await a.cmd('heal');
      let burning = false;
      for (let t = 0; t < 4 && !burning; t++) {
        await a.cmd(`spawnat cinder_wisp ${a.body.x + 3} ${a.body.y + 4} ${a.body.z + 5}`);
        try { await a.until(() => a.ps.some((s) => s[0] === 'burn'), 20000, 'burning'); burning = true; } catch { /* missed */ }
        const id = await this.nearestMob(a, 'cinder_wisp', 2000);
        if (!burning && id >= 0) { await a.cmd('god on'); await this.fight([a], id, 20000); await this.pickup(a); await a.cmd('god off'); await a.cmd('heal'); }
        if (burning) { if (id >= 0) { await a.cmd('god on'); await this.fight([a], id, 20000); await this.pickup(a); } }
      }
      await a.cmd('god on');
      if (!burning) return this.step('harm:state', false, 'no ember set the bot burning');
      const t0 = performance.now();
      await this.tpTo(a, w[0] + 0.5, w[1] + 0.1, w[2] + 0.5);
      await a.until(() => !a.ps.some((s) => s[0] === 'burn'), 4000, 'out').catch(() => {});
      return this.step('harm:state', !a.ps.some((s) => s[0] === 'burn'), `an Angar's ember set ${a.name} burning (her stats said so) and stepping into water at ${w.join(' ')} put it out in ${(performance.now() - t0).toFixed(0)} ms`);
    });
    await this.home(this.a).catch(() => {});
  }
  /** A Maruhar Bench, and a sword worked on it with a second bar as the quench (3.2). */
  async rework(): Promise<boolean> {
    const { a } = this;
    await this.home(a);
    await this.make(a, 'bench2');
    const at = await this.put(a, 'bench2');
    const piece = a.count('lumenite_sword') ? 'lumenite_sword' : 'iron_sword';
    const bar = piece === 'lumenite_sword' ? 'lumenite' : 'iron_bar';
    await this.need(a, bar, 4); await this.need(a, 'coal', 2);
    await a.use(at[0], at[1], at[2]);
    const u = (): number => (a.invc.box && a.invc.box.kind === 'bench' ? a.invc.box.u : -1);
    await a.until(() => u() === 12, 4000, 'the bench').catch(() => {});
    const lay = async (k: string, j: number, one = false): Promise<boolean> => {
      const i = a.invc.inv.slots.findIndex((s) => s?.k === k);
      if (i < 0) return false;
      return (await a.op({ o: 'click', v: [0, i], r: one, e: k })) && (await a.op({ o: 'click', v: [4, j], r: false, e: '' }));
    };
    const ok1 = await lay(piece, 0) && await lay(bar, 1) && await lay('coal', 2, true);
    await this.need(a, bar, 2);
    const ok2 = await lay(bar, 3, true);
    const worked = ok1 && ok2 && (await a.op({ o: 'work' }));
    await a.until(() => u() === 11, 4000, 'eleven').catch(() => {});
    const sw = a.invc.box && a.invc.box.kind === 'bench' ? a.invc.box.s[0] : null, host = (await this.ctx.ent(0, at[0], at[1], at[2]))?.data;
    for (let i = 0; i < 4; i++) { const it = a.invc.box && a.invc.box.kind === 'bench' ? a.invc.box.s[i] : null; if (it) await a.op({ o: 'quick', v: [4, i], e: it.k }); }
    await this.close(a);
    return this.step('rework', worked && u() <= 11 && host?.u === 11 && !!sw && sw.m === host?.s?.[0]?.m, `a Maruhar Bench built round Maruhar's remains; ${a.name} worked her ${piece} with a second bar: 12 workings to ${host?.u}, the piece came out ${sw?.m ?? 'plain'} as the host drew it (${host?.s?.[0]?.m ?? 'plain'})`);
  }
  /** Notch 2 with the householders, a dawn, and the asks of townsfolk met where they can be (5.2). */
  async asks(): Promise<boolean> {
    const { a, ctx } = this;
    if (!a.flags.has('notch:h.2') && this.houses.length) {
      await this.go(a, this.houses[0][0], this.houses[0][1], this.houses[0][2] - 3, 3).catch(() => {});
      await a.until(() => a.flags.has('notch:h.2'), 20000, 'notch 2').catch(() => {});
    }
    const s = await ctx.shared();
    if (!a.flags.has('notch:h.2')) return this.step('ask', false, `householder standing ${s.standing.h} is short of notch 2 (300); housed ${[...a.flags].filter((f) => f.startsWith('npc:')).join(' ')}`);
    const met = await this.meetAsks(1);
    const s1 = await ctx.shared();
    return this.step('ask', met.length > 0, `at notch 2 (${s.standing.h}) a dawn brought asks (${s1.asks.map((w) => w.a + ':' + ASKS[w.t].id).join(', ')}); met ${met.join(', ') || 'none'}; householders ${s.standing.h} to ${s1.standing.h}`);
  }
  /** Brings a dawn and meets each bring-ask whose things the run has proved. Returns what was met. */
  async meetAsks(dawns: number): Promise<string[]> {
    const { a, ctx } = this, met: string[] = [];
    for (let d = 0; d < dawns; d++) {
      await this.home(a);
      await this.hour(a, 0.996);
      await a.until(() => a.rpg.asks.some((w) => w[2] === 0), 20000, 'asks').catch(() => {});
      const asks = (await ctx.shared()).asks;
      for (const w of asks) {
        const t = ASKS[w.t];
        if (t.kind !== 'bring' || w.st !== 0) continue;
        const things = (t.bring ?? []).map(([k]) => (k || w.item || '')).filter(Boolean);
        if (!things.every((k) => this.proved.has(k))) { this.log(`ask ${t.id} wants ${things.join(', ')}, not proved`); continue; }
        for (const k of things) await this.grant(a, k, w.n);
        const npc = npcIndex(w.a), def = MOB('n_' + w.a);
        const body = a.mobs.find((m) => m.def === def) ?? (await (async () => { await this.go(a, this.houses[0][0], this.houses[0][1], this.houses[0][2] - 3, 3); await a.wait(1500); return a.mobs.find((m) => m.def === def); })());
        if (!body) { this.log(`no body of ${w.a}`); continue; }
        await this.tpTo(a, body.x + 1, body.y + 0.02, body.z);
        await a.wait(500);
        const b2 = a.mobs.find((m) => m.def === def) ?? body;
        a.lookAt(b2.x, b2.y + 1.4, b2.z);
        a.send({ t: 'talk', id: b2.id });
        await a.until(() => a.invc.window?.mode === 'shop', 4000, 'the shop').catch(() => {});
        const ok = await a.op({ o: 'give', a: npc });
        await a.wait(500);
        if (ok) met.push(`${w.a}:${t.id}`);
        await this.close(a);
      }
    }
    return met;
  }
  darkTries = 0;
  /** The dark night after the turn: the deep kind comes up by itself (the world's caps back for the night), and is fought. */
  async darkNight(): Promise<boolean> {
    const { a, crew, ctx } = this;
    this.darkTries++;
    const d = Math.floor((await ctx.shared()).clock), on = ((DARK_MOON_DAY - d) % 8 + 8) % 8 || 8;
    // out on open ground, away from the houses' wards
    let spot: Cell | null = null;
    for (const [dx, dz] of [[70, 0], [-70, 0], [0, 70], [0, -70], [100, 100], [-100, -100], [50, -90]]) {
      try { spot = await this.go(a, this.base[0] + dx, this.base[1], this.base[2] + dz, 12); break; } catch { /* water or no ground there */ }
    }
    if (!spot) throw new Error('no open ground away from the houses');
    for (const q of crew) if (q !== a) await this.go(q, spot[0] + crew.indexOf(q), spot[1], spot[2], 6);
    await a.cmd(`time ${on + 0.55}`);
    await a.cmd('caps 14 0');
    let deep: HostMob[] = [];
    const t0 = performance.now();
    // the whole dark night if need be: the deep kind comes up where the night's spawning puts it
    for (let i = 0; i < 1200 && !deep.length; i++) {
      await a.wait(500);
      deep = (await ctx.mobs(0)).filter((m) => m.key === 'moonspawn' || m.key === 'lunar_howler');
      if (i % 20 === 19) { const c = (await ctx.shared()).clock % 1; if (c > 0.97 || c < 0.5) break; }
    }
    const s = await ctx.shared();
    const ok = deep.length > 0;
    let killed = 0;
    for (const m of deep.slice(0, 6)) if (await this.fight(crew, m.id, 60000, 0)) { killed++; for (const q of crew) await this.pickup(q, 8); }
    for (let i = 0; i < 10 && a.count('moon_sliver') < 3; i++) {
      const more = (await ctx.mobs(0)).filter((m) => m.key === 'moonspawn' || m.key === 'lunar_howler');
      if (!more.length) { await a.wait(2000); continue; }
      if (await this.fight(crew, more[0].id, 60000, 0)) { killed++; for (const q of crew) await this.pickup(q, 8); }
    }
    await a.cmd('caps 0 0'); await a.cmd('clearmobs');
    await a.cmd('time 1.1');
    if (this.darkTries === 1) await this.step('turn:dark', ok, `on the dark night of day ${Math.floor(s.clock)} (event ${s.event.a}) the deep kind came up by itself in ${((performance.now() - t0) / 1000).toFixed(0)} s: ${deep.map((m) => m.key).join(', ')}; ${killed} brought down; moon slivers ${a.count('moon_sliver')}; flags ${(await ctx.shared()).flags.filter((f) => f.startsWith('npc:beast')).join(' ')}`);
    return ok;
  }
  /** Mahatam at a ruin with a nest, at night (8.2): brought down, its remains paid to each striker. */
  async elder(): Promise<boolean> {
    const { a, crew, ctx } = this;
    for (const q of crew) await this.tidy(q, 6);
    let site: [number, number, number, string] | null = null;
    for (let r = 256; r <= 4096 && !site; r *= 2) site = elderSites('elder_shade', 0, a.body.x, a.body.z, r, a.seed, this.cl, a.gen).sort((p, q) => Math.hypot(p[0] - a.body.x, p[2] - a.body.z) - Math.hypot(q[0] - a.body.x, q[2] - a.body.z))[0] ?? null;
    if (!site) return this.step('elder', false, 'no ruin with a nest from the seed');
    for (const [i, q] of crew.entries()) await this.go(q, site[0] + 8 + i, Math.max(site[1], this.cl.heightAt(site[0] + 8, site[2])) + 2, site[2], 8);
    await this.hour(a, 0.6);
    const def = MOB('elder_shade');
    await a.until(() => a.mobs.some((m) => m.def === def), 15000, 'Mahatam').catch(() => {});
    const m = (await ctx.mobs(0)).filter((x) => x.key === 'elder_shade').sort((p, q) => Math.hypot(p.x - site![0], p.z - site![2]) - Math.hypot(q.x - site![0], q.z - site![2]))[0];
    if (!m) { await a.cmd('time 1.1'); return this.step('elder', false, `no Mahatam came up at ${site.join(' ')}`); }
    const t0 = performance.now();
    const dead = await this.fight(crew, m.id, 10 * 60000, 0);
    await sleep(1500);
    await a.cmd('time 1.1');
    const sh = await ctx.shared();
    const paid = crew.map((q) => `${q.name} ${q.count('elder_shade_remains')}`);
    return this.step('elder', dead && crew.every((q) => q.count('elder_shade_remains') > 0) && sh.elders[site[3]] !== undefined, `Mahatam came up at the ruin ${site.slice(0, 3).join(' ')} at night and was brought down in ${((performance.now() - t0) / 1000).toFixed(0)} s; remains: ${paid.join(', ')}; the host has ${site[3]} killed`);
  }
  /** A mark set on the map, seen by the crew; a Recall Stone made; travel to the bed from far off (10.2). */
  async mapTravel(): Promise<boolean> {
    const { a, crew, ctx } = this;
    const other = crew[crew.length - 1];
    a.send({ t: 'mark', d: 0, x: this.base[0] + 10, z: this.base[2] - 20, i: 2 });
    await other.until(() => other.rpg.marks.length > 0, 5000, 'the mark').catch(() => {});
    const mk = other.rpg.marks[0], sh = await ctx.shared();
    await this.step('map:mark', !!mk && sh.marks.length > 0, `${a.name} set a mark at ${this.base[0] + 10} ${this.base[2] - 20}; ${other.name}'s map has it (${JSON.stringify(mk)}), the host holds ${sh.marks.length}`);
    await this.home(a);
    await this.need(a, 'mana_crystal', 2); await this.need(a, 'lumenite', 1); await this.need(a, 'cobble', 2);
    if (!a.count('stone')) await this.smelt(a, 'forge1', 'cobble', 1);
    await this.make(a, 'recall_stone');
    if (!this.bedAt) throw new Error('no bed');
    let farAt = false;
    for (let k = 0; k < 16 && !farAt; k++) {
      const an = (k / 16) * 6.283;
      const fx = Math.round(this.base[0] + Math.cos(an) * 305), fz = Math.round(this.base[2] + Math.sin(an) * 305);
      const hy = this.cl.heightAt(fx, fz);
      if (hy <= SEA + 1) continue;
      farAt = await this.go(a, fx, hy + 2, fz, 14).then(() => true).catch(() => false);
    }
    if (!farAt) throw new Error(`${a.name}: no dry standing place 300 strides from base`);
    const n0 = this.said[0].length;
    const near = (): boolean => Math.hypot(a.body.x - this.bedAt![0] - 0.5, a.body.z - this.bedAt![2] - 0.5) < 3;
    // The stone is refused in a fight (10.2): a blow in the last 10 s, or a hostile after her within 12 strides. What
    // came for her out there is fought off first, as a player would, and the stone is tried again once it is quiet.
    let tries = 0;
    for (; tries < 5 && !near(); tries++) {
      for (let k = 0; k < 8; k++) {
        const h = a.mobs.filter((m) => MOB_LIST[m.def]?.hostile && Math.hypot(m.x - a.body.x, m.z - a.body.z) < 20)
          .sort((p, q) => Math.hypot(p.x - a.body.x, p.z - a.body.z) - Math.hypot(q.x - a.body.x, q.z - a.body.z))[0];
        if (!h) break;
        this.log(`${a.name} fights off ${MOB_LIST[h.def].key} before the stone`);
        await this.fight([a], h.id, 60000);
      }
      await a.wait(tries ? 11000 : 16000);
      a.send({ t: 'travel' });
      await a.until(() => near() && a.ready, 15000, 'home').catch(() => {});
    }
    return this.step('map:travel', near(), `${a.name} made a Recall Stone at the Line Frame, went 300 strides off and travelled back to her bed at ${this.bedAt.join(' ')} at try ${tries} (${this.said[0].slice(n0).join(' / ')})`);
  }
  /** A Sealed Store: its fitted wall loosened with Mahatam's remains (one player alone), the Sealed Jar and each one's share
   *  taken, and a second store's wall dug through by the cutter (1.2 k6b). */
  async stores(): Promise<boolean> {
    const { a, crew, ctx } = this;
    for (const q of crew) await this.tidy(q, 8);
    const ws = (await ctx.shared()).spawn, found: StorePlan[] = [];
    for (let ring = 0; ring <= 8 && found.length < 30; ring++) for (let rz = -ring; rz <= ring; rz++) for (let rx = -ring; rx <= ring; rx++) {
      if (Math.max(Math.abs(rx), Math.abs(rz)) !== ring) continue;
      const plan = storePlan('dungeon', Math.floor(ws[0] / 160) + rx, Math.floor(ws[1] / 160) + rz, a.seed, this.cl, a.gen);
      if (plan && plan.rooms.some((r) => r.fitted)) found.push(plan);
    }
    const jar = found.find((p) => p.chests.some((c) => c[3] === 'sealed_jar')), other = found.find((p) => p !== jar);
    if (!jar) return this.step('store', false, `no Sealed Store with a jar chest among ${found.length}`);
    const door = (plan: StorePlan): { wall: Cell; stand: Cell } => {
      const i = plan.rooms.findIndex((r) => r.fitted), q = plan.rooms[i], p = plan.rooms[i - 1];
      const qx = q.x + 4, qz = q.z + 4, px = p.x + 4, pz = p.z + 4;
      if (px === qx) { const wz = pz < qz ? q.z - 1 : q.z + q.d, s = pz < qz ? -1 : 1; return { wall: [qx, q.y, wz], stand: [qx, q.y, wz + s] }; }
      const wx = px < qx ? q.x - 1 : q.x + q.w, s = px < qx ? -1 : 1;
      return { wall: [wx, q.y, qz], stand: [wx + s, q.y, qz] };
    };
    const at = async (q: Bot, c: Cell, wait: Cell, id: number): Promise<void> => {
      await this.tpTo(q, c[0] + 0.5, c[1] + 0.02, c[2] + 0.5);
      await q.until(() => q.vox.getBlock(...wait) === id, 15000, 'the store').catch(() => {});
      await q.wait(400);
    };
    const d = door(jar), [wx, wy, wz] = d.wall;
    for (const q of crew) await at(q, d.stand, d.wall, B.fitted_stone);
    const fitted = a.vox.getBlock(wx, wy, wz) === B.fitted_stone;
    await this.hold(a, 'elder_shade_remains');
    await a.use(wx, wy, wz);
    await a.until(() => a.vox.getBlock(wx, wy, wz) === B.loose_stone, 5000, 'loose').catch(() => {});
    const loose = a.vox.getBlock(wx, wy, wz) === B.loose_stone;
    if (loose) { await this.dig(a, [wx, wy, wz]); await this.dig(a, [wx, wy + 1, wz]).catch(() => false); }
    await this.step('store:open', fitted && loose && a.vox.getBlock(wx, wy, wz) === 0, `the passage of the Sealed Store at ${jar.origin.join(' ')} stops at fitted stone; ${a.name} alone loosens it with Mahatam's remains and breaks through`);
    const [cx, cy, cz] = jar.chests.find((c) => c[3] === 'sealed_jar')!;
    const filled = (q: Bot): number => q.invc.inv.slots.reduce((t, s) => t + (s ? s.n : 0), 0);
    const before = crew.map(filled), coins = crew.map((q) => q.invc.inv.coins);
    for (const q of [...crew].reverse()) {
      await at(q, [cx + 2, cy, cz], [cx, cy, cz], B.chest);
      await q.use(cx, cy, cz);
      await q.until(() => filled(q) > before[crew.indexOf(q)], 5000, 'a share').catch(() => {});
      await this.close(q);
    }
    const first = crew[crew.length - 1];
    await this.step('old:sealed_jar', first.count('lees_jar') === 1, `${first.name}, first at the jar chest, takes the Sealed Jar, a named old thing (${first.count('lees_jar')}) and its lees (+${first.invc.inv.coins - coins[crew.length - 1]} coins)`);
    const shares = crew.map((q, i) => `${q.name} +${filled(q) - before[i]}`);
    await this.step('store:shares', crew.every((q, i) => filled(q) > before[i]), `each opener gets a share of its own: ${shares.join(', ')}`);
    // the cutter through a second store's fitted wall
    const cutter = crew[this.jobs.indexOf('cut')];
    if (!other) return this.step('store:cut', false, 'no second store');
    const has = cutter.invc.stats.sk.charCodeAt(nodeIndex('k6b')) - 48;
    const o = door(other);
    await at(cutter, o.stand, o.wall, B.fitted_stone);
    await this.kit(cutter);
    const t0 = performance.now();
    let cut = false;
    try { await this.dig(cutter, o.wall); await this.dig(cutter, [o.wall[0], o.wall[1] + 1, o.wall[2]]); cut = cutter.vox.getBlock(...o.wall) === 0; } catch (e) { this.log((e as Error).message); }
    const secs = (performance.now() - t0) / 1000;
    const sh = await ctx.shared();
    return this.step('store:cut', cut && has === 1, `${cutter.name}, a cutter with Through dressed stone (k6b rank ${has}), digs through the second store's fitted wall at ${o.wall.join(' ')} in ${secs.toFixed(1)} s; stores opened on the host: ${Object.values(sh.stores ?? {}).filter((v) => v.o === 1).length}`);
  }
  /** Days of living: asks met, coins spent with the townsfolk, held hearths at dawn, until the householders reach `want`. */
  async grindStanding(want: number): Promise<boolean> {
    const { a, ctx } = this, t0 = performance.now();
    const s0 = (await ctx.shared()).standing.h;
    if (!this.houses.length) return this.step('standing:notch4', false, 'no townsfolk housed to ask anything');
    let days = 0, met = 0, spent = 0;
    while ((await ctx.shared()).standing.h < want && days < 60 && performance.now() - t0 < 50 * 60000) {
      days++;
      for (const q of this.crew) { await this.upkeep(q).catch(() => {}); await this.tidy(q, 8); }
      met += (await this.meetAsks(1).catch((e: Error) => { this.log(e.message); return []; })).length;
      // what coins the crew has, spent at Vahak's
      for (const q of this.crew) {
        if (q.invc.inv.coins < 60) continue;
        const def = MOB('n_provisioner'), body = q.mobs.find((m) => m.def === def);
        if (!body) continue;
        await this.tpTo(q, body.x + 1, body.y + 0.02, body.z).catch(() => {});
        q.lookAt(body.x, body.y + 1.4, body.z); q.send({ t: 'talk', id: body.id });
        await q.until(() => q.invc.window?.mode === 'shop', 3000, 'shop').catch(() => {});
        for (let i = 0; i < 20 && q.invc.inv.coins >= 60; i++) { const c = q.invc.inv.coins; if (!(await q.op({ o: 'buy', k: 'cooked_meat', bulk: true }))) break; spent += c - q.invc.inv.coins; }
        await this.close(q);
        await this.tidy(q, 10);
      }
      // the night, held: dusk, through it, first light
      await this.hour(a, 0.49); await a.wait(1200); await this.hour(a, 0.53); await a.wait(1200);
      if ((await ctx.shared()).event.a) {
        for (let i = 0; i < 30 && (await ctx.shared()).event.a; i++) {
          const ms = (await ctx.mobs(0)).filter((m) => MOB_LIST.find((d) => d.key === m.key)?.hostile)
            .sort((p, r) => Math.hypot(p.x - a.body.x, p.z - a.body.z) - Math.hypot(r.x - a.body.x, r.z - a.body.z));
          if (!ms.length) break;
          await this.fight(this.crew, ms[0].id, 30000, 0);
        }
      }
      await this.hour(a, 0.975); await a.wait(2500);
      this.log(`day ${days}: householders ${(await ctx.shared()).standing.h}`);
    }
    const s1 = (await ctx.shared()).standing.h;
    return this.step('standing:notch4', s1 >= want, `${days} days lived in ${((performance.now() - t0) / 1000).toFixed(0)} s: ${met} asks met, ${spent} coins spent with the townsfolk; householders ${s0} to ${s1} (want ${want} before Nihan's +80)`);
  }
  /** A great stone held one night after the last kill (11.2): a householder asked to sit, a heartroot laid, the night held. */
  async loopRound(): Promise<boolean> {
    const { a, crew, ctx } = this;
    if (!a.flags.has('notch:h.4')) return this.step('loop', false, `householder notch 4 not reached (${(await ctx.shared()).standing.h})`);
    const loc = locate('arena1', this.base[0], this.base[2], a.seed, this.cl, a.gen)!;
    const grow = (await ctx.shared()).stones?.[1]?.g ?? 0, least = Math.min(8, 1 + grow);
    const charge = CHARGE_ORDER.find((k) => CHARGE[k] >= least && a.count(k) > 0);
    if (!charge) return this.step('loop', false, `no remains of charge >= ${least} (stone 1 growth ${grow}) left to lay`);
    await this.hour(a, 0.3);
    await this.go(a, this.houses[0][0], this.houses[0][1], this.houses[0][2] - 3, 3);
    const SM = MOB('n_smith');
    await a.until(() => a.mobs.some((m) => m.def === SM), 15000, 'the smith').catch(() => {});
    const s = a.mobs.find((m) => m.def === SM);
    if (!s) return this.step('loop', false, 'the smith is not housed');
    await this.tpTo(a, s.x + 1, s.y + 0.02, s.z); await a.wait(500);
    a.lookAt(s.x, s.y + 1.4, s.z); a.send({ t: 'talk', id: s.id }); await a.wait(800);
    a.send({ t: 'sit', npc: npcIndex('smith'), n: 1, x: loc[0], z: loc[2] });
    let sh = await ctx.shared();
    for (let i = 0; i < 20 && !sh.night?.sit?.length; i++) { await a.wait(250); sh = await ctx.shared(); }
    const st = sh.night?.sit?.find((q) => q.npc === 'smith');
    await this.close(a);
    if (!st) return this.step('loop', false, `the smith would not sit (${this.said[0].slice(-3).join(' / ')})`);
    for (const q of crew) await this.go(q, st.x + 3, st.y, st.z + 3, 4);
    await this.hour(a, 0.45);
    await a.wait(1500);
    await this.hold(a, charge);
    for (let i = 0; i < 8 && !sh.night?.held?.length; i++) { await a.use(st.x, st.y, st.z).catch(() => {}); await a.wait(800); sh = await ctx.shared(); }
    if (!sh.night?.held?.length) return this.step('loop', false, `the ${charge} was not taken (${this.said[0].slice(-3).join(' / ')})`);
    await this.step('loop:laid', true, `Kammar sits at the first altar ${st.x} ${st.y} ${st.z}; ${a.name} lays ${charge} (charge ${CHARGE[charge]}, stone growth ${grow}): the stone is held`);
    await this.hour(a, 0.53);
    const t0 = performance.now(), paid0 = this.said.map((l) => l.length);
    const PAID = tx('toast:night_paid', { n: 350 });
    // each to a road edge (alone, sweeping all four), bringing down packs outside the reach and any creature near the sitter until first light
    const roadAt = (i: number, r: number): [number, number] => { const h = a.rpg.held[0], ang = (((h?.[6] ?? 0) + 90 * i) * Math.PI) / 180; return [st.x + 0.5 + Math.sin(ang) * r, st.z + 0.5 + Math.cos(ang) * r]; };
    let H = 100, k = 0;
    for (;;) {
      sh = await ctx.shared();
      const t = sh.clock % 1;
      if (t >= 0.98 || t < 0.4 || !sh.night?.held?.length) break;
      H = sh.night.held[0].H;
      if (t >= 0.955) {
        // step inside the stone's reach before first light so every defender is paid
        await Promise.all(crew.map(async (q, i) => {
          if (Math.hypot(q.body.x - st.x, q.body.z - st.z) > REACH[1] - 20) await this.go(q, st.x + 3 + i, st.y, st.z + 3, 4).catch(() => {});
        }));
        await a.wait(1000);
        continue;
      }
      await Promise.all(crew.map(async (q, i) => {
        const ri = this.solo ? k % 4 : i;
        const [x, z] = roadAt(ri, REACH[1] - 12), [ex, ez] = roadAt(ri, REACH[1]);
        if (Math.hypot(q.body.x - x, q.body.z - z) > 20) await this.go(q, Math.round(x), 120, Math.round(z), 10).catch(() => {});
        const near = (await ctx.mobs(0)).filter((m) => MOB_LIST.find((d) => d.key === m.key)?.hostile && (Math.hypot(m.x - ex, m.z - ez) < 55 || Math.hypot(m.x - st.x, m.z - st.z) < 32))
          .sort((p, r) => Math.hypot(p.x - st.x, p.z - st.z) - Math.hypot(r.x - st.x, r.z - st.z));
        for (const m of near.slice(0, 4)) await this.fight([q], m.id, 15000, 0);
      }));
      k++;
      await a.wait(1000);
    }
    await Promise.all(crew.map((q, i) => q.until(() => this.said[i].slice(paid0[i]).includes(PAID), 10000, 'pay').catch(() => {})));
    const paid = crew.filter((_, i) => this.said[i].slice(paid0[i]).includes(PAID)).map((q) => q.name);
    sh = await ctx.shared();
    return this.step('loop', paid.length === crew.length, `the night held to first light in ${((performance.now() - t0) / 1000).toFixed(0)} s (hand ${H.toFixed(1)} before dawn): paid 350 to ${paid.join(', ') || 'nobody'}; Spent Charge on the altar ${sh.spent.length}`);
  }
}

/** The direction from the eye of `q` that puts a shot of speed `v` (gravity `g`) on (x, y, z): the lower arc. */
function aim(q: Bot, x: number, y: number, z: number, v: number, g: number): [number, number, number] {
  const ex = q.body.x, ey = q.body.y + EYE, ez = q.body.z, dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz) || 1e-6, dy = y - ey;
  if (g <= 0) { const l = Math.hypot(dx, dy, dz) || 1; return [dx / l, dy / l, dz / l]; }
  const disc = v ** 4 - g * (g * d * d + 2 * dy * v * v);
  const th = disc < 0 ? Math.PI / 4 : Math.atan((v * v - Math.sqrt(disc)) / (g * d));
  return [Math.cos(th) * dx / d, Math.sin(th), Math.cos(th) * dz / d];
}
/** How many of each key a shaped recipe takes. */
function countKey(shape: string[], key: Record<string, string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of shape) for (const ch of row) if (ch !== ' ') out[key[ch]] = (out[key[ch]] ?? 0) + 1;
  return out;
}
/** Commands a bot sends are kept under the host's 5 a second (RATE.cmd). */
function pace(q: Bot): Bot { const cmd = q.cmd.bind(q); q.cmd = async (t, ms) => { const r = await cmd(t, ms); await q.wait(220); return r; }; return q; }
