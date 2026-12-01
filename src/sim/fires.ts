// The people of a fire ring (plan A.3 `fire_ring`, *Who is there*). While the chunk of a fire is ready the host keeps
// four to six of them there, at home: they attack nobody until a player strikes one of them or sets inside their light
// one of the things that draw, and then they drive that player out past 30 strides and go back. At night one Angār
// comes up out on the sand and hangs over the fire. Where a fire stands comes from the seed and the climate; nothing of
// this is saved, as a townsperson's body is not: the ones killed are back after the next dawn.
import { B } from '../data/blocks';
import { hash01 } from '../core/noise';
import { regionsNear, structAt, structRow } from '../world/gen/structures';
import type { Mob } from './mobs';
import { active, type SimPlayer } from './player';
import type { Sim } from './sim';
import { SAND_KIND } from './spawn';
import { fireGuest, walkTick } from './standing';

/** What a creature of a fire asks of its place. */
export interface Camp {
  x: number; y: number; z: number;
  /** The fire's region, `rx,rz` (docs/rpg/DESIGN.md 6.5 `fireKey`). */
  readonly key: string;
  /** The player is one they are driving out. */
  foe(p: SimPlayer): boolean;
  /** A player struck one of them, or set a thing that draws inside their light. */
  provoke(p: SimPlayer): void;
  /** One of them was killed: it is gone until the next dawn. */
  killed(): void;
  /** Two of them walking with a player by day (docs/rpg/DESIGN.md 6.4): the player's record id and the bodies' ids. */
  walk: { with: string; ids: number[] } | null;
}

/** Strides within which a player is met, driven out to, and set a thing that draws at; how near a player must come for
 *  the place to be kept; the round they walk by day, and the round they keep at night once the burrower is dead. */
const MEET = 10, OUT = 30, LIGHT = 16, KEEP = 96, WALK = 30, NEAR = 8, NIGHT_IN = 6;
/** The blocks whose setting inside the light turns them (5.3). */
const DRAWS = new Set(['chest', 'crate', 'emberforge', 'voidkiln', 'prism_crucible', 'eclipse_forge', 'tinker_bench', 'runeloom', 'hollow_frame', 'rift_frame', 'bedroll', 'guest_bed', 'guest_bed_held'].map((k) => B[k]));

/** How many people a fire at (x, z) keeps, four to six. Its salt lies more than 3 from every row's, so the count takes no
 *  draw a placement uses. */
export const fireWant = (x: number, z: number, seed: number): number => 4 + Math.floor(hash01(x, 245, z, seed) * 3);

class Fire implements Camp {
  readonly want: number;
  /** Killed since the last dawn. */
  lost = 0;
  /** Players driven out until the next dawn, by record id; the ones being driven now. */
  readonly driven = new Set<string>(); readonly foes = new Set<string>();
  readonly met = new Set<string>();
  /** The night whose Angār has come up. */
  wispNight = -1;
  seen = 0;
  walk: Camp['walk'] = null;
  constructor(readonly fires: Fires, readonly key: string, readonly x: number, readonly y: number, readonly z: number, seed: number) {
    this.want = fireWant(x, z, seed);
  }
  // a player let in for the night inside the light is not struck by its people (docs/rpg/DESIGN.md 6.2, sand notch 2)
  foe(p: SimPlayer): boolean { return this.foes.has(p.id) && !fireGuest(this, p); }
  provoke(p: SimPlayer): void {
    if (p.dim !== 0) return;
    const fresh = !this.foes.has(p.id);
    this.foes.add(p.id); this.driven.add(p.id);
    if (fresh) this.fires.say(this, p, 'struck');
  }
  killed(): void { this.lost++; }
  dist(p: SimPlayer): number { return Math.hypot(p.body.x - this.x - 0.5, p.body.z - this.z - 0.5); }
}

export class Fires {
  private readonly camps = new Map<string, Fire>();
  private wasNight = false;
  constructor(private readonly sim: Sim) {}

  /** Once a second: the fires near the players of the living ground, their people and what each player has done. */
  tick(): void {
    const sim = this.sim, realm = sim.realms[0], t = structRow('fire_ring');
    if (!t) return;
    const night = sim.isNight(), now = sim.tick;
    if (this.wasNight && !night) for (const c of this.camps.values()) { c.lost = 0; c.driven.clear(); }
    this.wasNight = night;
    for (const p of realm.players) {
      if (!active(p)) continue;
      regionsNear(t, p.body.x, p.body.z, KEEP, (rx, rz) => {
        const o = structAt(t, rx, rz, sim.seed, sim.climate, sim.gen);
        if (!o || Math.hypot(o[0] - p.body.x, o[2] - p.body.z) > KEEP) return false;
        const k = rx + ',' + rz;
        let c = this.camps.get(k);
        if (!c) { c = new Fire(this, k, o[0], o[1] + 1, o[2], sim.seed); this.camps.set(k, c); }
        c.seen = now;
        return false;
      });
    }
    for (const c of this.camps.values()) {
      const ready = realm.ready(c.x, c.z) && c.seen === now;
      const body = realm.mobs.list.filter((m) => m.active && m.camp === c);
      if (!ready) { for (const m of body) realm.mobs.remove(m); if (c.seen !== now) this.camps.delete(c.key); continue; }
      for (let n = body.length; n < c.want - c.lost; n++) {
        const hexer = !body.some((m) => m.def.key === 'ashen_hexer');
        const a = sim.rnd() * Math.PI * 2, r = 2 + sim.rnd() * 2.5, m = realm.mobs.spawn(hexer ? 'ashen_hexer' : 'ashen_raider', c.x + 0.5 + Math.cos(a) * r, c.y + 0.05, c.z + 0.5 + Math.sin(a) * r);
        if (!m) break;
        m.camp = c; m.home = [c.x, c.y, c.z]; m.post = body.length < 2 ? body.length + 1 : 0;
        body.push(m);
      }
      for (const p of realm.players) {
        if (!active(p)) { c.foes.delete(p.id); continue; }
        const d = c.dist(p);
        if (c.foes.has(p.id) && d >= OUT) c.foes.delete(p.id);
        else if (!c.foes.has(p.id) && c.driven.has(p.id) && d < LIGHT) c.foes.add(p.id);
        if (d < MEET && !c.met.has(p.id)) { c.met.add(p.id); this.say(c, p, night ? 'night' : sim.flags.has('boss:2') ? 'after' : 'before'); }
      }
      for (const id of c.foes) { const q = sim.players.get(id); if (!q || q.dim !== 0) c.foes.delete(id); }
      if (night && c.wispNight !== Math.floor(sim.shared.clock)) this.wisp(c);
      if (c.walk) walkTick(sim, c, 1);
    }
  }
  /** One Angār comes up 18 to 24 strides out, in the dark, and goes to hang three over the fire. */
  private wisp(c: Fire): void {
    const realm = this.sim.realms[0], rnd = this.sim.rnd, a = rnd() * Math.PI * 2, r = 18 + rnd() * 6;
    const x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r);
    if (!realm.ready(x, z)) return;
    const m = realm.mobs.spawn(SAND_KIND, x + 0.5, realm.topY(x, z) + 1.5, z + 0.5);
    if (!m) return;
    m.home = [c.x, c.y + 3, c.z]; m.hang = true;
    c.wispNight = Math.floor(this.sim.shared.clock);
  }
  /** The nearest of the place's people to a player says a line of `fire.say:<kind>` over its head. */
  say(c: Camp, p: SimPlayer, kind: string): void {
    const realm = this.sim.realms[0];
    let best: Mob | null = null, bd = Infinity;
    for (const m of realm.mobs.list) {
      if (!m.active || m.camp !== c) continue;
      const d = Math.hypot(m.x - p.body.x, m.z - p.body.z);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) this.sim.sink.emit({ dim: 0, x: best.x, y: best.y, z: best.z, r: 40 }, ['sy', best.id, 'fire.say:' + kind, Math.floor(this.sim.rnd() * 8)]);
  }
  /** The fire whose light (16 strides of it) holds the cell, if any. */
  private at(x: number, z: number): Fire | null {
    for (const c of this.camps.values()) if (Math.hypot(x + 0.5 - c.x - 0.5, z + 0.5 - c.z - 0.5) < LIGHT) return c;
    return null;
  }
  /** A player set a block: one of the things that draw, inside a fire's light, turns its people on that player. */
  placed(p: SimPlayer, x: number, z: number, id: number): void { if (p.dim === 0 && DRAWS.has(id)) this.at(x, z)?.provoke(p); }
  /** A player dropped a stack: wood or coal inside the ring is answered, and nothing else follows. */
  dropped(p: SimPlayer, key: string): void {
    if (p.dim !== 0 || !(key.endsWith('_log') || key === 'coal')) return;
    const c = this.at(Math.floor(p.body.x), Math.floor(p.body.z));
    if (c && c.dist(p) < 14) this.say(c, p, 'fuel');
  }
  /** Where one of a fire's people goes when it is driving nobody out, and the way it faces when it gets there. */
  spot(m: Mob, rnd: () => number): { x: number; z: number; yaw: number | null } {
    const c = m.camp!, sim = this.sim, night = sim.isNight() && sim.flags.has('boss:2');
    if (night && m.post) {
      // two stand at the edge of the fire, facing out
      const a = m.post === 1 ? 0 : Math.PI;
      return { x: c.x + 0.5 + Math.cos(a) * 1.6, z: c.z + 0.5 + Math.sin(a) * 1.6, yaw: Math.atan2(Math.cos(a), Math.sin(a)) };
    }
    const r = night ? 2 + rnd() * (NIGHT_IN - 2) : rnd() < 0.6 ? 2 + rnd() * (NEAR - 2) : NEAR + rnd() * (WALK - NEAR), a = rnd() * Math.PI * 2;
    return { x: c.x + 0.5 + Math.cos(a) * r, z: c.z + 0.5 + Math.sin(a) * r, yaw: null };
  }
}
