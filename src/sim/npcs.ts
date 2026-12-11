// Townsfolk housing. A Guest Bed in a closed, lit room with a door is a vacant home; each
// morning anyone whose condition is met and who has no home moves into one. Homes are Overworld
// places and live in shared.homes.
import { BLOCKS, B, T_OPAQUE, T_SHAPE } from '../data/blocks';
import { tx } from '../core/text';
import { NPCS, NpcDef } from '../data/npcs';
import type { Mob } from './mobs';
import { active } from './player';
import { standSpot } from './rules';
import type { Sim } from './sim';
import { mourned, sitting } from './stones';
import { tickTownProgression } from './townProgression';

/** A townsperson speaks unasked (`folk.idle`) to a player who has stood within IDLE_R strides of them for IDLE_WAIT
 *  looks of a second without trading, and then not again for IDLE_GAP seconds. */
const IDLE_R = 4, IDLE_WAIT = 5, IDLE_GAP = 30;

export const npcOf = (mobKey: string): NpcDef | undefined => NPCS.find((n) => n.mob === mobKey);

export class NpcSim {
  private t = 2; private bodyT = 1;
  /** Kept in memory only: what is said unasked needs nothing to outlast a session. */
  private near = new Map<string, number>(); private quiet = new Map<string, number>();
  constructor(private sim: Sim) { this.sync(); }
  get homes(): Sim['shared']['homes'] { return this.sim.shared.homes; }

  count(): number { return this.homes.filter((h) => h.npc).length; }
  addBed(x: number, y: number, z: number): void { if (!this.homes.some((h) => h.x === x && h.y === y && h.z === z)) this.homes.push({ x, y, z, npc: null }); this.t = 1; this.sync(); }
  removeBed(x: number, y: number, z: number): void {
    const sim = this.sim, mobs = sim.realms[0].mobs, i = this.homes.findIndex((h) => h.x === x && h.y === y && h.z === z);
    if (i < 0) return;
    const h = this.homes[i];
    if (h.npc) { sim.hub.emit('bedLost', h.npc); this.held(h, false); const d = NPCS.find((n) => n.key === h.npc)!; sim.sink.emit({ all: true }, ['t', tx('toast:folk_leaves', { name: d.name }), '#ff9a8a']); sim.sink.emit({ all: true }, ['t', tx('folk.leave:' + d.key), '#d8c8a0']); for (const m of mobs.list) if (m.active && m.def.key === d.mob) mobs.remove(m); sim.delFlag('npc:' + h.npc); }
    this.homes.splice(i, 1); this.sync();
    tickTownProgression(this.sim);
  }
  /** A bed whose townsperson lives there carries the pot and the slab (plan C row 17); the block swaps back when they go. */
  private held(h: { x: number; y: number; z: number }, on: boolean): void {
    const w = this.sim.realms[0], id = w.getBlock(h.x, h.y, h.z);
    if (on && id === B.guest_bed) w.setBlock(h.x, h.y, h.z, B.guest_bed_held, true);
    else if (!on && id === B.guest_bed_held) w.setBlock(h.x, h.y, h.z, B.guest_bed, true);
  }
  private sync(): void { this.sim.realms[0].mobs.safeZones = this.homes.filter((h) => h.npc).map((h) => [h.x, h.y, h.z]); }

  /** Why a bed's room is not valid housing, or null if it is. Flood-fills the air around the bed. */
  check(x: number, y: number, z: number): string | null {
    const w = this.sim.realms[0], seen = new Set<number>(), stack: number[] = [x, y, z];
    let door = false, light = false, n = 0;
    const key = (a: number, b: number, c: number): number => ((a - x + 64) * 128 + (c - z + 64)) * 64 + (b - y + 32);
    while (stack.length) {
      const cz = stack.pop()!, cy = stack.pop()!, cx = stack.pop()!;
      if (Math.abs(cx - x) > 16 || Math.abs(cz - z) > 16 || Math.abs(cy - y) > 10) return tx('bed:not_enclosed_big');
      const k = key(cx, cy, cz);
      if (seen.has(k)) continue;
      seen.add(k);
      if (++n > 900) return tx('bed:not_enclosed');
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = cx + dx, ny = cy + dy, nz = cz + dz, id = w.getBlock(nx, ny, nz), b = BLOCKS[id];
        if (b.light) light = true;
        if (b.door) { door = true; continue; }
        if (T_OPAQUE[id] || id === B.glass || b.key.endsWith('_leaves')) continue;
        if (T_SHAPE[id] === 1 && b.solid) continue;
        stack.push(nx, ny, nz);
      }
    }
    if (n < 10) return tx('bed:too_small');
    if (!door) return tx('bed:no_door');
    if (!light) return tx('bed:no_light');
    return null;
  }

  /** A newcomer's condition is met when the flag is set and, for a price, some online player can show the coins. */
  private met(n: NpcDef): boolean {
    const sim = this.sim;
    if (n.need.flag && !sim.flags.has(n.need.flag)) return false;
    if (n.need.coins && !sim.flags.has('npc:' + n.key)) { let rich = false; for (const p of sim.players.values()) if (p.online && p.inv.coins >= n.need.coins) rich = true; if (!rich) return false; }
    return true;
  }
  tick(dt: number): void {
    this.t -= dt; this.bodyT -= dt;
    const sim = this.sim, realm = sim.realms[0];
    if (this.t <= 0) {
      this.t = 5;
      if (realm.players.length) { this.moveIn(); this.bodyT = 0; }
    }
    if (this.bodyT > 0) return;
    this.bodyT = 1;
    if (realm.players.length) this.bodies();
  }
  /** One newcomer whose condition is met takes a vacant home, if a valid one stands in a ready sim chunk. */
  private moveIn(): void {
    const sim = this.sim, realm = sim.realms[0];
    for (const n of NPCS) {
      // docs/rpg/DESIGN.md 11.2: none of a trade lost at a stone moves in for 8 days
      if (this.homes.some((h) => h.npc === n.key) || !this.met(n) || mourned(sim, n.key)) continue;
      const home = this.homes.find((h) => !h.npc && realm.ready(h.x, h.z) && this.check(h.x, h.y, h.z) === null);
      if (!home) continue;
      home.npc = n.key; sim.addFlag('npc:' + n.key); this.held(home, true);
      if (n.key !== 'deserter') sim.hub.emit('housed', n.key);
      sim.sink.emit({ all: true }, ['n', tx('banner:moved_in', { name: n.name }), '', '#b8f070']); sim.sink.emit({ all: true }, ['s', 'quest', 1, 1]);
      this.sync();
      tickTownProgression(this.sim);
      return;
    }
  }
  /** A resident's body exists exactly while its home's chunk is a ready sim chunk (7.7): one that is not simulated would
   *  stand frozen there. */
  private bodies(): void {
    const realm = this.sim.realms[0], mobs = realm.mobs;
    for (const h of this.homes) {
      // a townsperson sitting at a great stone tonight is the stones' to move (docs/rpg/DESIGN.md 11.2)
      if (!h.npc || sitting(this.sim, h.npc)) continue;
      const d = NPCS.find((n) => n.key === h.npc)!, m = mobs.list.find((q) => q.active && q.def.key === d.mob);
      if (!realm.ready(h.x, h.z)) { if (m) mobs.remove(m); continue; }
      // a bed held in a world saved before it had a held state takes it now
      this.held(h, true);
      if (m) { this.idle(d, m); continue; }
      const q = standSpot(realm, h.x, h.y, h.z), s = mobs.spawn(d.mob, q[0], q[1], q[2]);
      if (s) s.home = [h.x, h.y, h.z];
    }
  }
  /** Once a second for a townsperson whose body stands: a line unasked to a player who stays near and does not trade. */
  private idle(d: NpcDef, m: Mob): void {
    const sim = this.sim, quiet = (this.quiet.get(d.key) ?? 0) - 1;
    let by = false, trading = false;
    for (const p of sim.realms[0].players) {
      if (p.window?.mode === 'shop' && p.window.npc === d.key) trading = true;
      else if (active(p) && Math.hypot(p.body.x - m.x, p.body.y - m.y, p.body.z - m.z) <= IDLE_R) by = true;
    }
    const near = by && !trading ? (this.near.get(d.key) ?? 0) + 1 : 0;
    this.quiet.set(d.key, quiet); this.near.set(d.key, near);
    if (near < IDLE_WAIT || quiet > 0) return;
    this.quiet.set(d.key, IDLE_GAP); this.near.set(d.key, 0);
    sim.sink.emit({ dim: 0, x: m.x, y: m.y, z: m.z, r: 32 }, ['sy', m.id, 'folk.idle:' + d.key, Math.floor(sim.rnd() * 8)]);
  }
  /** One-line status for a bed, shown when a player right-clicks it. */
  status(x: number, y: number, z: number, dim: number): string {
    const h = this.homes.find((q) => q.x === x && q.y === y && q.z === z);
    if (dim !== 0) return tx('toast:folk_ground');
    if (h?.npc) return tx('bed:lives_here', { name: NPCS.find((n) => n.key === h.npc)!.name });
    const bad = this.check(x, y, z);
    if (bad) return bad;
    const next = NPCS.find((n) => !this.homes.some((q) => q.npc === n.key) && !this.met(n));
    return tx('bed:ready') + ' ' + (NPCS.some((n) => !this.homes.some((q) => q.npc === n.key) && this.met(n)) ? tx('bed:soon') : next ? `${next.name}: ${tx('folk.why:' + next.key)}` : tx('bed:all_housed'));
  }
}
