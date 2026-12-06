// What the tests of the turn and the held stones (docs/rpg/DESIGN.md 7.10, 11.10) share: a host on a flat ground that
// knows which cells were built, players stood on it, and a clock to move.
import { GEN } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { NPCS } from '../../src/data/npcs';
import type { S2C } from '../../src/net/protocol';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import { Sim } from '../../src/sim/sim';
import { standingCheat } from '../../src/sim/standing';
import { altarNear, altarUse, sitMsg } from '../../src/sim/stones';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { EditMaps } from '../../src/sim/voxels';
import { Flat, GROUND } from './storelib';

export { GROUND };
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
/** The flat ground of the stores' tests, which also gives the cells built on it, as a chunk's edit map does. */
export class Ground extends Flat {
  biome = 0;
  biomeAt(): number { return this.biome; }
  edited(cx: number, cz: number): [number, number, number, number][] {
    const l: [number, number, number, number][] = [];
    for (const [k, id] of this.cells) { if (!id) continue; const [x, y, z] = k.split(',').map(Number); if (x >> 4 === cx && z >> 4 === cz) l.push([x, y, z, id]); }
    return l;
  }
}
export interface StoneRig { sim: Sim; ground: Ground; ev: [Scope, Fx][]; sent: [number, S2C][]; join(id: string, x: number, z?: number): SimPlayer; said(p: SimPlayer): string[]; run(ticks: number): void; to(t: number): void; second(): void }
export function stoneRig(o: { seed?: number; clock?: number; flags?: string[]; gen?: number; homes?: { x: number; y: number; z: number; npc: string | null }[]; state?: WorldRecord['state'] } = {}): StoneRig {
  const ev: [Scope, Fx][] = [], sent: [number, S2C][] = [], ground = new Ground();
  const seed = o.seed ?? 7;
  const world: WorldRecord = {
    format: 3, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, owner: 'local', palettes: [], names: {}, gen: o.gen ?? GEN,
    state: o.state ?? { clock: o.clock ?? 0.2, tick: 0, rnd: 12345, flags: o.flags ?? [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: o.homes ?? [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sink: Sink = { emit: (to, e) => { ev.push([to, e]); }, send: (slot, m) => { sent.push([slot, m]); }, broadcast: (m) => { sent.push([0, m]); } };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => ground, log: () => {}, requestSave: () => {} });
  for (const r of sim.realms) { r.mobs.hostileCap = 0; r.mobs.passiveCap = 0; }
  for (const h of o.homes ?? o.state?.homes ?? []) if (h.npc) ground.setBlock(h.x, h.y, h.z, B.guest_bed_held);
  const run = (n: number): void => { for (let i = 0; i < n; i++) { for (const p of sim.players.values()) { p.lastMoveTick = sim.tick; p.stalled = false; } sim.step(); } };
  return {
    sim, ground, ev, sent, run,
    join(id, x, z = 0.5) {
      const p = sim.players.get(id) ?? sim.join(id, id, null, false);
      p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, GROUND, z); p.stats.recompute(p.inv);
      return p;
    },
    said: (p) => ev.filter(([to, e]) => (to as { p?: number }).p === p.slot && e[0] === 't').map(([, e]) => e[1] as string),
    to(t) { sim.shared.clock = Math.floor(sim.shared.clock) + t; },
    /** Run to the next tick of the stones job (offset 40), and that tick. */
    second() { do run(1); while (sim.tick % 60 !== 40); },
  };
}

/** The nearest altar of kind `n` to the origin. */
export const altarOf = (r: StoneRig, n: number): [number, number, number] => altarNear(r.sim, n, 0, 0)!;
/** Player `p` asks townsperson `npc` (housed) at its shop, by day, to sit at the nearest altar of kind `n`. */
export function ask(r: StoneRig, p: SimPlayer, npc: string, n: number, o: Partial<{ x: number; z: number; npcIndex: number }> = {}): boolean {
  const [x, , z] = altarOf(r, n);
  p.window = { mode: 'shop', npc, mob: 0, sold: [] } as SimPlayer['window'];
  return sitMsg(r.sim, p, { t: 'sit', npc: o.npcIndex ?? NPCS.findIndex((q) => q.key === npc), n, x: o.x ?? x, z: o.z ?? z });
}
/** A world with townsfolk housed near the altars of kinds `ns`, notch 4 and the kills; Ada stands by the first altar. */
export function sitRig(ns: number[], o: { clock?: number; flags?: string[]; npcs?: string[] } = {}): { r: StoneRig; a: SimPlayer } {
  const probe = stoneRig(), [x, , z] = altarOf(probe, ns[0]);
  const npcs = o.npcs ?? ['smith'];
  const homes = npcs.map((k, i) => ({ x: x + 40 + 4 * i, y: GROUND, z: z + 30, npc: k }));
  const r = stoneRig({ clock: o.clock ?? 0.3, flags: ['notch:h.4', ...ns.map((n) => 'boss:' + n), ...(o.flags ?? [])], homes });
  for (const k of npcs) r.sim.addFlag('npc:' + k);
  standingCheat(r.sim, ['standing', 'h', '1500']);
  const a = r.join('a', x + 6.5, z + 0.5);
  return { r, a };
}
/** Ask the smith by day, seat him at 0.40 and lay `item` on the altar of kind `n` at 0.45: what `altarUse` answered. */
export function charge(r: StoneRig, a: SimPlayer, n: number, item: string, npc = 'smith'): boolean {
  if (!r.sim.shared.night?.sit?.some((s) => s.npc === npc)) { r.to(0.3); ask(r, a, npc, n); }
  if (r.sim.shared.clock % 1 < 0.4) { r.to(0.4); r.second(); }
  r.to(0.45);
  const [x, y, z] = altarOf(r, n);
  a.inv.slots[0] = { k: item, n: 1 }; a.inv.sel = 0; a.inv.touch();
  return altarUse(r.sim, a, n, x, y, z);
}
