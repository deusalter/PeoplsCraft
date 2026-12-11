// Pooled projectiles: arrows, spell bolts and everything bosses throw.
// A client is not sent their flight. It is told when one starts (`ps`) and when one ends (`pe`), and
// flies it by itself in between with the same gravity.
import type { Style } from '../data/items';
import type { WeaponArchetype } from '../data/archetypes';
import { type HarmKind, projHarm } from '../data/harm';
import type { ElementKind } from '../data/synergy';
import { MS_BURN, MS_LOOSE } from '../data/states';
import { BURN_S, MOB_LOOSE_S, apply as applyState, sporeHit } from './states';
import { applyElementalMark } from './synergy';
import { projBlock, projHit } from './skills';
import { oldLoose, oldProjEnd } from './old';
import { PROJECTILES, ProjDef } from '../data/mobs';
import { ID_MAX } from '../net/protocol';
import { SHOT } from './rules';
import { STEP } from './clock';
import { BURST, type Fx } from './fx';
import { rayHitMobs } from './mobhit';
import type { Mob } from './mobs';
import { newRayHit, rayBox, raycast } from './physics';
import { hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';

/** Projectile kinds in table order: the number a kind travels as. */
export const PROJ_KEYS: readonly string[] = Object.keys(PROJECTILES);
const KIND = new Map<ProjDef, number>(PROJ_KEYS.map((k, i) => [PROJECTILES[k], i]));

/** Infer fallback elemental affinity from projectile kind when not explicitly provided by weapon. */
function elementOfProj(kind: string): ElementKind | null {
  switch (kind) {
    case 'ember':
    case 'sandball':
    case 'cairnstar':
      return 'ember';
    case 'lightning':
    case 'aetherbolt':
      return 'storm';
    case 'moonblade':
    case 'voidbolt':
    case 'bolt7':
      return 'rift';
    case 'prismray':
    case 'sporebomb':
      return 'frost';
    default:
      return null;
  }
}

export class Proj {
  active = false; id = 0; def!: ProjDef; x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; life = 0; dmg = 0; player = false; style: Style = 'ranged';
  /** Record id of the shooter, null for a creature's shot. */
  by: string | null = null;
  /** The `seq` of the `fire` message that caused it, 0 when none did. */
  cseq = 0;
  /** Id of the boss that fired it, 0 for any other shot: a player it hits joins that boss's fight (7.9). */
  src = 0;
  knock = 3; crit = false; hit = new Set<number>();
  /** The kind of harm it deals (docs/rpg/DESIGN.md 2.2): its table's, or what the shooter set. */
  harm: HarmKind = 'edge';
  /** It sets what it hits burning 3 s: the arrow's `ammoDmg` (a Jalit Arrow, Pitch), 0 for none. */
  burn = 0;
  /** The key of its kind. */
  key = 'arrow';
  /** The share of its kind's gravity it falls by (`r1`). */
  grav = 1;
  /** Key of the creature whose shot it is, '' for a player's: a harming hit leaves spore at that creature's chance (2.3). */
  of = '';
  /** The multiplier of the loosening it leaves, taken from what threw it (`loose2`, docs/rpg/DESIGN.md 4.2). */
  loose = 1;
  /** Weapon archetype modifiers: wall ricochets, returning boomerang, gravity vortex, chain lightning, homing, split, yank, bounce-boom. */
  bounces = 0; bounceMul = 0; retT = 0; returning = false;
  vortex: WeaponArchetype['vortex'] | null = null;
  chain: WeaponArchetype['chain'] | null = null;
  bounceBoom: WeaponArchetype['bounceBoom'] | null = null;
  homing = 0; homeSync = 0;
  split: WeaponArchetype['split'] | null = null;
  yank: WeaponArchetype['yank'] | null = null;
  looseSec = 0;
  pierce = false;
  /** Elemental affinity carried by this projectile for cross-weapon Elemental Reactions. */
  el: ElementKind | null = null;
}
const hit = newRayHit();

/** The `ps` event of a projectile as it is now. `own`: for its shooter, who is told which of their shots it is. A shot
 *  that falls by less than its kind's gravity (`r1`) carries the share last. */
export function psOf(p: Proj, own: boolean): Fx {
  const ev: Fx = ['ps', p.id, KIND.get(p.def) ?? 0, p.x, p.y, p.z, p.vx, p.vy, p.vz, Math.max(0, p.life), p.player ? 1 : 0, own ? p.cseq : 0];
  if (p.grav !== 1) ev.push(p.grav);
  return ev;
}

export class ProjSim {
  readonly list: Proj[] = [];
  /** Every slot from here up is free. Raised by `fire`, lowered only at the end of `tick`. */
  hi = 0;
  private nextId = 1; private wrapped = false;
  private cur: Proj | null = null;
  private canHit = (m: Mob): boolean => m.def.ai !== 'npc' && m.def.ai !== 'minion' && !this.cur!.hit.has(m.id);
  constructor(private realm: Realm, cap = 600) { for (let i = 0; i < cap; i++) this.list.push(new Proj()); }
  /** Withdraw every projectile. */
  clear(): void { for (const p of this.list) if (p.active) this.end(p, 0); }
  /** No slot left for another shot: what `fire` would answer with null. */
  get full(): boolean { if (this.hi < this.list.length) return false; for (let i = 0; i < this.hi; i++) if (!this.list[i].active) return false; return true; }
  get alive(): number { let n = 0; for (const p of this.list) if (p.active) n++; return n; }
  byId(id: number): Proj | null { for (let i = 0; i < this.hi; i++) { const p = this.list[i]; if (p.active && p.id === id) return p; } return null; }

  /** A flight over: a player's shot is told to the old things first (the Wire Net, docs/rpg/DESIGN.md 4.2). */
  private ended(p: Proj, how: number): void {
    if (p.player) {
      if (p.vortex && how >= 1) this.detonateVortex(p);
      oldProjEnd(this.realm, p, how);
    }
    this.end(p, how);
  }
  private end(p: Proj, how: number): void { p.active = false; this.realm.sim.sink.emit({ dim: this.realm.dim }, ['pe', p.id, p.x, p.y, p.z, how]); }
  /** Re-sync a mid-flight trajectory change (wall ricochet or boomerang return) so clients fly the new leg accurately. */
  private reEmit(p: Proj): void {
    const sink = this.realm.sim.sink;
    sink.emit({ dim: this.realm.dim }, ['pe', p.id, p.x, p.y, p.z, 0]);
    sink.emit({ dim: this.realm.dim }, psOf(p, false));
  }
  /** Explosive shockwave on bounce (`ember_flail`). */
  private detonateBounce(p: Proj, by: SimPlayer | null): void {
    const bb = p.bounceBoom!;
    const realm = this.realm, mobs = realm.mobs;
    for (let i = 0; i < mobs.hi; i++) {
      const m = mobs.list[i];
      if (!m.active || !m.def.hostile) continue;
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, m.y - p.y, dz);
      if (d > bb.r) continue;
      mobs.hurt(m, p.dmg * bb.dmgMul, dx || 0.1, dz, 5, p.crit, by, null, 'fire');
      if (m.active && bb.burn) applyState(realm, m, MS_BURN, BURN_S, { by, flat: bb.burn });
    }
    realm.burst(BURST.puff, p.x, p.y + 0.2, p.z, 18, bb.color);
    realm.sound('slam', 0.7, 1.35, p.x, p.y, p.z);
  }
  /** Radial shrapnel cluster burst on enemy hit (`splitter_glaive`). */
  private spawnSplit(p: Proj, hitMob: Mob, by: SimPlayer | null): void {
    const sp = p.split!;
    const realm = this.realm;
    for (let i = 0; i < sp.count; i++) {
      const ang = (i / sp.count) * Math.PI * 2 + 0.4;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      const child = this.fire(sp.proj, hitMob.x + dx * 0.6, hitMob.y + hitMob.h * 0.55, hitMob.z + dz * 0.6, dx, 0.08, dz, p.dmg * sp.dmgMul, by, 0, sp.speed, p.style, 2, p.crit, 0, 0, 0.15, 0.45);
      if (child) child.hit.add(hitMob.id);
    }
    realm.burst(BURST.puff, hitMob.x, hitMob.y + hitMob.h * 0.55, hitMob.z, 10, 0xc07bff);
  }
  private detonateVortex(p: Proj): void {
    const v = p.vortex!;
    const realm = this.realm, sim = realm.sim, by = p.by ? sim.players.get(p.by) ?? null : null;
    const list = realm.mobs.list;
    for (let i = 0; i < realm.mobs.hi; i++) {
      const m = list[i];
      if (!m.active || !m.def.hostile) continue;
      const dx = p.x - m.x, dy = p.y - (m.y + m.h * 0.5), dz = p.z - m.z, d = Math.hypot(dx, dy, dz);
      if (d > v.r) continue;
      const inv = d > 0.1 ? 1 / d : 0;
      m.vx += dx * inv * v.pull; m.vz += dz * inv * v.pull;
      if (m.onGround) { m.vy = Math.max(m.vy, 2.2); m.onGround = false; }
      if (!p.hit.has(m.id)) {
        realm.mobs.hurt(m, p.dmg * v.dmgMul, dx * inv, dz * inv, 1, p.crit, by, null, p.harm);
        if (m.active && v.loose) applyState(realm, m, MS_LOOSE, v.loose, { by, loose: p.loose });
      }
    }
    realm.burst(BURST.puff, p.x, p.y, p.z, 22, v.color);
    realm.sound('magic', 0.85, 0.72, p.x, p.y, p.z);
  }
  /** Chain lightning hops to nearby unhit hostiles (`tempest_arc_focus`). */
  private runChain(p: Proj, first: Mob, by: SimPlayer | null): void {
    const ch = p.chain!;
    const realm = this.realm, list = realm.mobs.list;
    const hit = new Set<number>([first.id]);
    let cur = first;
    for (let hop = 0; hop < ch.jumps; hop++) {
      let best: Mob | null = null, bd = ch.r;
      for (let i = 0; i < realm.mobs.hi; i++) {
        const m = list[i];
        if (!m.active || !m.def.hostile || hit.has(m.id)) continue;
        const d = Math.hypot(m.x - cur.x, m.y - cur.y, m.z - cur.z);
        if (d < bd) { bd = d; best = m; }
      }
      if (!best) break;
      hit.add(best.id);
      const dx = best.x - cur.x, dz = best.z - cur.z;
      realm.mobs.hurt(best, p.dmg * ch.dmgMul, dx, dz, 2, p.crit, by, null, p.harm);
      realm.burst(BURST.puff, best.x, best.y + best.h * 0.5, best.z, 10, 0x9ab6ff);
      cur = best;
    }
    if (hit.size > 1) realm.sound('magic', 0.7, 1.45, cur.x, cur.y, cur.z);
  }

  /** `by`: the player who shot it, or null for a creature's shot (which only players can be hit by). `cseq`: the `seq`
   *  of the player's `fire` message. `lead`: seconds the shot is flown at once, with full hit testing, before anyone is
   *  told of it: the time the shooter's message spent on its way. `grav` and `lifeMul`: the share of its kind's gravity and
   *  life it flies with (`r1`, `c3a`), set before the lead flight and the `ps`. Null when the pool is full. */
  fire(kind: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, dmg: number, by: SimPlayer | null, cseq = 0, speed?: number, style: Style = 'ranged', knock = 3, crit = false, lead = 0, burn = 0, grav = 1, lifeMul = 1, arch?: { bounces?: number; bounceMul?: number; bounceBoom?: WeaponArchetype['bounceBoom']; retT?: number; homing?: number; split?: WeaponArchetype['split']; yank?: WeaponArchetype['yank']; vortex?: WeaponArchetype['vortex']; chain?: WeaponArchetype['chain']; looseSec?: number; pierce?: boolean; el?: ElementKind | null }): Proj | null {
    const list = this.list, realm = this.realm, sink = realm.sim.sink;
    let i = 0;
    while (i < this.hi && list[i].active) i++;
    if (i >= list.length) return null;
    const p = list[i];
    if (i >= this.hi) this.hi = i + 1;
    const d = PROJECTILES[kind] ?? PROJECTILES.arrow, sp = speed ?? d.speed, l = Math.hypot(dx, dy, dz) || 1;
    let id = this.nextId;
    // only a counter that has been round once can meet an id still in flight
    if (this.wrapped) while (this.byId(id)) id = id >= ID_MAX ? 1 : id + 1;
    if (id >= ID_MAX) { this.nextId = 1; this.wrapped = true; } else this.nextId = id + 1;
    p.active = true; p.id = id; p.def = d; p.x = x; p.y = y; p.z = z; p.vx = (dx / l) * sp; p.vy = (dy / l) * sp; p.vz = (dz / l) * sp;
    p.life = d.life * lifeMul; p.dmg = dmg; p.player = !!by; p.by = by ? by.id : null; p.cseq = cseq; p.style = style; p.knock = knock; p.crit = crit; p.hit.clear(); p.src = 0; p.of = '';
    p.key = PROJECTILES[kind] ? kind : 'arrow'; p.harm = projHarm(p.key); p.burn = burn; p.grav = grav; p.loose = by ? oldLoose(by) : 1;
    p.bounces = arch?.bounces ?? 0; p.bounceMul = arch?.bounceMul ?? 0; p.bounceBoom = arch?.bounceBoom ?? null;
    p.retT = arch?.retT ?? 0; p.returning = false;
    p.homing = arch?.homing ?? 0; p.homeSync = 0;
    p.split = arch?.split ?? null; p.yank = arch?.yank ?? null;
    p.vortex = arch?.vortex ?? null; p.chain = arch?.chain ?? null; p.looseSec = arch?.looseSec ?? 0; p.pierce = !!arch?.pierce;
    p.el = arch && arch.el !== undefined ? arch.el : elementOfProj(p.key);
    let how = -1;
    for (let t = lead; t > 1e-6 && how < 0; t -= STEP) how = this.step(p, Math.min(STEP, t));
    // the shooter is told which of their shots this is; everyone else learns of it by interest
    if (by) { sink.emit({ p: by.slot }, psOf(p, true)); sink.emit({ dim: realm.dim, not: by.slot }, psOf(p, false)); }
    else sink.emit({ dim: realm.dim }, psOf(p, false));
    if (how >= 0) this.ended(p, how);
    return p;
  }

  /** Fly one projectile for `dt`. -1 while it goes on, else how it ended (0 expired, 1 terrain, 2 hit), stopped where it did. */
  private step(p: Proj, dt: number): number {
    const realm = this.realm, sim = realm.sim;
    p.life -= dt;
    if (p.life <= 0) return 0;
    // Returning boomerang arc (`sand_chakram`): flips velocity straight back toward shooter after `retT`
    if (p.retT > 0) {
      p.retT -= dt;
      if (p.retT <= 0) {
        p.returning = true; p.hit.clear();
        const by = p.by ? sim.players.get(p.by) ?? null : null;
        if (by) {
          const sp = Math.max(20, Math.hypot(p.vx, p.vy, p.vz));
          const tx = by.body.x - p.x, ty = by.body.y + 1.1 - p.y, tz = by.body.z - p.z;
          const tl = Math.hypot(tx, ty, tz) || 1;
          p.vx = (tx / tl) * sp; p.vy = (ty / tl) * sp; p.vz = (tz / tl) * sp;
          p.grav = 0; p.life = Math.max(p.life, tl / sp + 0.25);
          this.reEmit(p);
        }
      }
    } else if (p.returning && p.by) {
      const by = sim.players.get(p.by);
      if (by && Math.hypot(by.body.x - p.x, by.body.y + 1.1 - p.y, by.body.z - p.z) < 1.2) return 0;
    }
    // True 3D homing steering (`seeker_harp`): smoothly turns velocity vector toward nearest hostile
    if (p.homing > 0 && p.player) {
      const target = realm.mobs.nearestHostile(p.x, p.y, p.z, 22);
      if (target && !p.hit.has(target.id)) {
        const sp = Math.hypot(p.vx, p.vy, p.vz) || 24;
        const tx = target.x - p.x, ty = target.y + target.h * 0.5 - p.y, tz = target.z - p.z;
        const tl = Math.hypot(tx, ty, tz) || 1;
        const steer = Math.min(1, p.homing * dt);
        const nx = p.vx / sp + ((tx / tl) - p.vx / sp) * steer;
        const ny = p.vy / sp + ((ty / tl) - p.vy / sp) * steer;
        const nz = p.vz / sp + ((tz / tl) - p.vz / sp) * steer;
        const nl = Math.hypot(nx, ny, nz) || 1;
        p.vx = (nx / nl) * sp; p.vy = (ny / nl) * sp; p.vz = (nz / nl) * sp;
        if (++p.homeSync >= 6) { p.homeSync = 0; this.reEmit(p); }
      }
    }
    p.vy -= p.def.gravity * p.grav * dt;
    const sx = p.vx * dt, sy = p.vy * dt, sz = p.vz * dt, len = Math.hypot(sx, sy, sz) || 1e-6, dx = sx / len, dy = sy / len, dz = sz / len;
    // terrain
    raycast(realm, p.x, p.y, p.z, dx, dy, dz, len, hit, false, true);
    let stop = hit.hit ? hit.dist : len, dead = hit.hit, how = 1;
    const block = hit.hit && p.player ? [hit.x, hit.y, hit.z] as const : null;
    if (p.player) {
      this.cur = p;
      const r = rayHitMobs(realm.mobs.list, p.x, p.y, p.z, dx, dy, dz, stop, p.def.size * 0.5 + 0.1, this.canHit);
      // the Wire Net stops at the body it strikes and harms nobody: what it does is in `oldProjEnd` (4.2)
      if (r && p.def === PROJECTILES.net) { stop = r.t; dead = true; how = 2; }
      else if (r) {
        const by = p.by ? sim.players.get(p.by) ?? null : null;
        realm.mobs.hurt(r.m, p.dmg, p.vx, p.vz, p.knock, p.crit, by, null, p.harm);
        if (r.m.active) {
          if (p.harm === 'loose' || p.looseSec > 0 || p.yank?.loose) applyState(realm, r.m, MS_LOOSE, p.yank?.loose || p.looseSec || MOB_LOOSE_S, { by, loose: p.loose });
          if (p.burn > 0) applyState(realm, r.m, MS_BURN, BURN_S, { by, flat: 0.5 * p.burn });
          // Abyssal Harpoon yank: pulls non-boss enemies straight toward the shooter into melee range
          if (p.yank && by && !r.m.boss) {
            const yx = by.body.x - r.m.x, yz = by.body.z - r.m.z, yd = Math.hypot(yx, yz) || 1;
            r.m.vx = (yx / yd) * p.yank.speed; r.m.vz = (yz / yd) * p.yank.speed;
            r.m.vy = Math.max(r.m.vy, 4.5); r.m.onGround = false;
            realm.burst(BURST.puff, r.m.x, r.m.y + r.m.h * 0.5, r.m.z, 10, 0x4fe6e0);
          }
          projHit(realm, p, r.m, by);
          if (by && p.el && r.m.active && r.m.def.hostile) applyElementalMark(sim, by, r.m, p.el, p.dmg);
        }
        // Blood-Thorn Ring & Sanctuary Trophy Aura passive lifesteal on projectile hits
        const leech = by ? by.stats.leechRate(0.06) : 0;
        if (by && leech > 0 && !by.stats.dead) {
          by.stats.heal(Math.max(1, Math.min(by.stats.lifesteal && by.stats.trophyAura.lifeLeech > 0 ? 8 : 6, Math.round(p.dmg * leech))));
          by.statsDirty = true;
        }
        if (p.split) this.spawnSplit(p, r.m, by);
        if (p.chain) this.runChain(p, r.m, by);
        if (by) sim.sink.emit({ p: by.slot }, ['h', p.crit]);
        if ((p.def.pierce || p.pierce || p.returning || p.retT > 0) && p.hit.size < 4) p.hit.add(r.m.id); else { stop = r.t; dead = true; how = 2; }
      }
    } else {
      // every target of the realm; a player who is away, loading or dead is not in the way of a shot
      let who: SimPlayer | null = null;
      for (const q of realm.targets()) {
        const pl = q.body, t = rayBox(p.x, p.y, p.z, dx, dy, dz, pl.x - pl.hw - 0.12, pl.y - 0.05, pl.z - pl.hw - 0.12, pl.x + pl.hw + 0.12, pl.y + pl.h + 0.05, pl.z + pl.hw + 0.12, stop);
        if (t >= 0) { who = q; stop = t; }
      }
      if (who) {
        const took = hurtPlayer(sim, who, p.dmg, p.x - dx, p.z - dz, SHOT, null, 4, p.harm); dead = true; how = 2;
        if (p.of && took > 0) sporeHit(sim, who, p.of);
        if (p.src && took > 0) { const b = realm.mobs.byId(p.src); if (b && b.boss) b.boss.parts.add(who.id); }
      }
    }
    p.x += dx * stop; p.y += dy * stop; p.z += dz * stop;
    // Solid-surface wall/floor/ceiling ricochet (`prism_crossbow`, `prism_star_focus`): reflect velocity + boost damage
    if (dead && how === 1 && p.bounces > 0 && hit.hit) {
      p.bounces--;
      p.dmg *= 1 + p.bounceMul;
      p.hit.clear();
      const dot = p.vx * hit.nx + p.vy * hit.ny + p.vz * hit.nz;
      p.vx -= 2 * dot * hit.nx; p.vy -= 2 * dot * hit.ny; p.vz -= 2 * dot * hit.nz;
      p.x += hit.nx * 0.08; p.y += hit.ny * 0.08; p.z += hit.nz * 0.08;
      realm.burst(BURST.puff, p.x, p.y, p.z, 6, p.def.color);
      realm.sound('ricochet', 0.75, 1.0 + (3 - p.bounces) * 0.12, p.x, p.y, p.z);
      if (p.bounceBoom) this.detonateBounce(p, p.by ? sim.players.get(p.by) ?? null : null);
      this.reEmit(p);
      return -1;
    }
    // docs/rpg/DESIGN.md 1.2 c6a: a throw that struck a block
    if (block && how === 1 && dead) projBlock(realm, p, block[0], block[1], block[2]);
    return dead ? how : -1;
  }

  tick(dt: number): void {
    const list = this.list;
    for (let i = 0; i < this.hi; i++) {
      const p = list[i];
      if (!p.active) continue;
      const how = this.step(p, dt);
      if (how >= 0) this.ended(p, how);
    }
    while (this.hi > 0 && !list[this.hi - 1].active) this.hi--;
  }
}
