// Older animals: the elder job and its target rule (docs/rpg/DESIGN.md 8).
import { DIMS } from '../data/dims';
import { MOB_LIST, type MobDef } from '../data/mobs';
import { MS_DOWN, MS_GRIP } from '../data/states';
import { type ElderSite, elderSites } from '../world/gen/elders';
import { type AttackRunner, type ElderState, floorNear, runAttack } from './boss';
import { dayAmount } from './clock';
import { HURT_LOCK, type Mob } from './mobs';
import { active, type SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';
import { drawTarget } from './skills';

/** Sites looked for round each player; a body is removed when no player has been within `GONE_R` for `GONE_S` seconds. */
export const SITE_R = 96, GONE_R = 128, GONE_S = 30;
/** 8.2 More players: the reach of `n`, how long a blow counts for it (ticks), how long a lower count waits (ticks). */
export const SCALE_R = 48, HIT_TICKS = 1200, FALL_TICKS = 600;
/** 8.2 Target: the choice is made every 4 s; the striker rule's reach; Mahatam's reach for coins. */
export const CHOOSE_TICKS = 240, STRIKER_R = 24, COINS_R = 22;
/** Days a second-sort site stays empty (8.2 Return). */
export const RETURN_DAYS = 8;
const ELDERS: MobDef[] = MOB_LIST.filter((d) => d.elder);
/** The square the site lists are kept for, and how many lists are kept before they are all dropped. */
const CELL = 32, SITES_KEPT = 1024;
/** The most lists waiting to be asked for: eight players' squares round them, a little over. */
const AHEAD_MAX = 8 * 9 * 9;

/** What the job keeps of one body beyond its `ElderState`. */
interface Body {
  site: string; x: number; y: number; z: number;
  /** The tick a player was last within GONE_R. */
  nearAt: number;
  /** Life and harm multipliers of the hardening, before `n`. */
  hp0: number; dm0: number;
  lowAt: number; chooseAt: number;
  /** Harm each striker did in each of the last four seconds, and the `hitBy` totals the last second ended on. */
  hist: Record<string, number>[]; last: Map<string, number>;
  /** Fractions of life at which its adds have come. */
  added: number[];
  /** Mahakaddam: lying sunk; the tick since which no player has been within 8. Mahajat and Spire Sakal: still unwoken. */
  sunk: boolean; farAt: number; woke: boolean;
  /** Ticks to the next grinding sound (Store Silahādak). */
  grind: number;
  /** The pack that roosts with it, each body with the place it hangs at while the older animal holds. */
  pack: [Mob, number, number, number][];
}

export function newElderState(): ElderState {
  return { phase: 0, kind: '', atk: null, t: 0, step: 0, cd: 2, wind: 0, strike: 0, pose: 0, aim: 0, ax: 0, ay: 0, az: 1, n: 1, harm4: {} };
}
const flat = (x: number, z: number, a: number, c: number): number => Math.hypot(x - a, z - c);
const today = (sim: Sim): number => Math.floor(sim.shared.clock);

export class ElderSim {
  /** The live bodies by site key. */
  readonly bodies = new Map<string, Mob>();
  private readonly of = new WeakMap<Mob, Body>();
  private readonly sites = new Map<string, ElderSite[]>();
  /** Lists still to be asked for, and the square each player was last queued for. */
  private readonly ahead: [MobDef, number, number, number][] = [];
  private readonly at = new WeakMap<SimPlayer, string>();
  constructor(readonly sim: Sim) {}

  private get killed(): Record<string, number> { return (this.sim.shared.elders ??= {}); }
  /** Whether a site has no animal for now: a first-sort site once killed, a second-sort one for 8 days. */
  isGone(site: string, sort: 1 | 2): boolean {
    const d = this.killed[site];
    return d !== undefined && (sort === 1 || today(this.sim) - d < RETURN_DAYS);
  }
  body(m: Mob): Body | undefined { return this.of.get(m); }

  /** Once a second (offset 20). */
  tick(): void {
    const sim = this.sim, tick = sim.tick;
    this.expire();
    for (const [site, m] of this.bodies) {
      const b = this.of.get(m);
      if (!m.active || m.elder !== site || !b) { this.bodies.delete(site); continue; }
      const realm = this.realmOf(m);
      if (!realm) { this.bodies.delete(site); continue; }
      let near = false;
      for (const q of realm.players) if (Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z) <= GONE_R) { near = true; break; }
      if (near) b.nearAt = tick;
      const e = m.def.elder!;
      // one caught under the open sky at first light stays for the sun to take (step); one under cover goes back down
      if ((tick - b.nearAt) / 60 >= GONE_S || (e.hours === 'night' && !sim.isNight() && !this.underSky(realm, m))) { realm.mobs.remove(m); this.bodies.delete(site); continue; }
      this.second(realm, m, b);
    }
    for (const realm of sim.realms) {
      if (!realm.players.length) continue;
      for (const p of realm.players) {
        if (!active(p) || p.dim !== realm.dim) continue;
        for (const d of ELDERS) this.look(realm, d, p.body.x, p.body.z);
      }
    }
  }
  /** A second-sort site whose 8 days have passed is back. */
  private expire(): void {
    const k = this.killed, sim = this.sim, del: string[] = [];
    for (const site in k) {
      const d = ELDERS.find((q) => site.startsWith(q.key + '@'));
      if (d && d.elder!.sort === 2 && today(sim) - k[site] >= RETURN_DAYS) { delete k[site]; del.push(site); }
    }
    if (del.length) { sim.rpgRev++; sim.sink.broadcast({ t: 'elders', l: [], del }); sim.deps.requestSave(); }
  }
  private underSky(realm: Realm, m: Mob): boolean {
    return !!DIMS[realm.dim].hasSky && realm.light.sky(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z)) >= 14;
  }
  private realmOf(m: Mob): Realm | null {
    for (const r of this.sim.realms) if (r.mobs.list.includes(m)) return r;
    return null;
  }
  /** Bodies for the sites of kind `d` within SITE_R of (x, z) that are ready, open, in their hours and not killed. */
  private look(realm: Realm, d: MobDef, x: number, z: number): void {
    if (!this.wanted(d)) return;
    for (const [sx, sy, sz, site] of this.sitesNear(d, realm.dim, x, z)) {
      if ((sx - x) ** 2 + (sz - z) ** 2 > SITE_R * SITE_R) continue;
      if (this.bodies.has(site) || this.isGone(site, d.elder!.sort)) continue;
      if (!realm.ready(sx, sz)) continue;
      this.spawnAt(realm, d, sx, sy, sz, site);
    }
  }
  /** The sites of kind `d` within SITE_R of anywhere in the CELL-block square holding (x, z). Sites are the seed's
   *  alone, so the answer is kept: players near each other, or one standing still, ask the generator once. */
  private sitesNear(d: MobDef, dim: number, x: number, z: number): ElderSite[] { return this.list(d, dim, Math.floor(x / CELL), Math.floor(z / CELL)); }
  private list(d: MobDef, dim: number, cx: number, cz: number): ElderSite[] {
    const k = `${d.key}|${dim}|${cx}|${cz}`;
    let l = this.sites.get(k);
    if (!l) {
      if (this.sites.size >= SITES_KEPT) this.sites.clear();
      const sim = this.sim;
      l = elderSites(d.key, dim, (cx + 0.5) * CELL, (cz + 0.5) * CELL, SITE_R + CELL * 0.71, sim.seed, sim.climate, sim.gen);
      this.sites.set(k, l);
    }
    return l;
  }
  /** Whether the job looks for kind `d` now: its flag set and within its hours. */
  private wanted(d: MobDef): boolean {
    const e = d.elder!;
    return !(e.need && !this.sim.flags.has(e.need)) && !(e.hours === 'night' && !this.sim.isNight());
  }
  /** Every step: a player come into another square queues the lists of the squares round it, and one list a step is asked
   *  of the generator, so that the job finds them kept and does not ask for nine kinds at once on its own tick. */
  prefetch(): void {
    const sim = this.sim;
    for (const realm of sim.realms) {
      for (const p of realm.players) {
        if (!active(p) || p.dim !== realm.dim) continue;
        const cx = Math.floor(p.body.x / CELL), cz = Math.floor(p.body.z / CELL), at = `${realm.dim}|${cx}|${cz}`;
        if (this.at.get(p) === at) continue;
        this.at.set(p, at);
        for (const d of ELDERS) {
          if (!this.wanted(d)) continue;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.ahead.push([d, realm.dim, cx + dx, cz + dz]);
        }
      }
    }
    if (this.ahead.length > AHEAD_MAX) this.ahead.splice(0, this.ahead.length - AHEAD_MAX);
    if (sim.tick % 60 === 20) return;
    while (this.ahead.length) {
      const [d, dim, cx, cz] = this.ahead.shift()!;
      if (this.sites.has(`${d.key}|${dim}|${cx}|${cz}`)) continue;
      this.list(d, dim, cx, cz);
      break;
    }
  }
  spawnAt(realm: Realm, d: MobDef, sx: number, sy: number, sz: number, site: string): Mob | null {
    const sim = this.sim, m = realm.mobs.spawn(d.key, sx + 0.5, sy + 0.05, sz + 0.5);
    if (!m) return null;
    const diff = sim.difficulty(), hp0 = d.hp * (1 + 0.15 * diff), dm0 = 1 + 0.12 * diff;
    m.elder = site; m.es = newElderState();
    m.hp = m.maxHp = Math.round(hp0); m.dmgMul = dm0;
    m.noclip = false;
    const e = d.elder!;
    this.of.set(m, { site, x: sx + 0.5, y: sy + 0.05, z: sz + 0.5, nearAt: sim.tick, hp0, dm0, lowAt: -1, chooseAt: -1e9, hist: [{}, {}, {}, {}], last: new Map(), added: [],
      sunk: e.attacks.some((a) => a.t === 'rise'), farAt: sim.tick, woke: d.key !== 'elder_bat' && d.key !== 'elder_shard', grind: 0, pack: [] });
    this.bodies.set(site, m);
    if (e.adds?.roost) for (const q of this.adds(realm, m, e.adds.mob, e.adds.roost)) this.of.get(m)!.pack.push([q, q.x, q.y, q.z]);
    return m;
  }
  /** 8.2 More players, the harm of the last 4 s, the adds that stand with it. */
  private second(realm: Realm, m: Mob, b: Body): void {
    const sim = this.sim, tick = sim.tick, es = m.es!;
    const now: Record<string, number> = {};
    for (const [id, v] of m.hitBy) { const dv = v - (b.last.get(id) ?? 0); if (dv > 0) now[id] = dv; b.last.set(id, v); }
    b.hist.shift(); b.hist.push(now);
    const h4: Record<string, number> = {};
    for (const h of b.hist) for (const id in h) h4[id] = (h4[id] ?? 0) + h[id];
    es.harm4 = h4;
    let n = 0;
    for (const q of realm.players) {
      if (!active(q) || q.stats.dead) continue;
      const t = m.hitAt.get(q.id);
      if (flat(q.body.x, q.body.z, m.x, m.z) <= SCALE_R || (t !== undefined && tick - t <= HIT_TICKS)) n++;
    }
    n = Math.max(1, n);
    if (n > es.n) { this.setN(m, b, n); b.lowAt = -1; }
    else if (n < es.n) { if (b.lowAt < 0) b.lowAt = tick; else if (tick - b.lowAt >= FALL_TICKS) { this.setN(m, b, n); b.lowAt = -1; } }
    else b.lowAt = -1;
    const add = m.def.elder!.adds;
    if (add?.stay && (add.mob !== 'frost_stalker' || sim.isNight()) && b.woke && !b.sunk) {
      let have = 0;
      for (const q of realm.mobs.list) if (q.active && q.of === m.id && q.def.key === add.mob) have++;
      if (have < add.n) this.adds(realm, m, add.mob, add.n - have);
    }
  }
  setN(m: Mob, b: Body, n: number): void {
    const frac = m.hp / m.maxHp;
    m.es!.n = n;
    m.maxHp = Math.round(b.hp0 * (1 + 0.6 * (n - 1)));
    m.hp = frac * m.maxHp;
    m.dmgMul = b.dm0 * (1 + 0.1 * (n - 1));
  }
  adds(realm: Realm, m: Mob, key: string, n: number): Mob[] {
    const rnd = this.sim.rnd, out: Mob[] = [];
    if (realm.mobs.count((q) => q.def.key === key && q.of === m.id) >= 7) return out;
    for (let i = 0; i < n; i++) {
      const an = rnd() * 6.283, sx = m.x + Math.cos(an) * (m.hw + 2), sz = m.z + Math.sin(an) * (m.hw + 2);
      const s = realm.mobs.spawn(key, sx, m.y + 0.5, sz);
      if (s) { s.of = m.id; s.dmgMul = m.dmgMul / (1 + 0.1 * (m.es!.n - 1)); s.tp = m.tp; out.push(s); }
    }
    return out;
  }
  /** An older animal died with a kill: its site goes into `shared.elders` with the day (8.2 Return). */
  killedAt(m: Mob): void {
    const site = m.elder, sim = this.sim;
    if (!site) return;
    this.bodies.delete(site);
    const day = today(sim);
    this.killed[site] = day;
    sim.rpgRev++;
    sim.sink.broadcast({ t: 'elders', l: [[site, day]] });
    sim.hub.emit('elderKilled', site, m.def.key);
    sim.deps.requestSave();
  }

  /** One step of an older animal's body, before its kind's way of moving: its attacks (`runAttack`), its hours and habit.
   *  Where it goes this step as a direction, or null to leave the step to its kind's `ai`. */
  step(realm: Realm, m: Mob, dt: number): [number, number] | null {
    const sim = this.sim, b = this.of.get(m), es = m.es, e = m.def.elder;
    if (!b || !es || !e) return null;
    const pl = m.tp, fly = m.def.ai === 'flyer';
    // the sun takes a quarter of a shade's life a second in full daylight (8.2)
    if (e.hours === 'night' && (sim.tick + m.id) % 15 === 0) m.burn = dayAmount(sim.shared.clock, realm.dim) > 0.75 && this.underSky(realm, m);
    if (e.hours === 'night' && m.burn) {
      m.hp -= dt * m.maxHp * 0.25; m.hurt = 0.1;
      if (m.hp <= 0) { realm.mobs.remove(m); this.bodies.delete(b.site); return [0, 0]; }
    }
    const hold = (): [number, number] => {
      m.x = b.x; m.y = b.y; m.z = b.z; m.vx = m.vy = m.vz = 0;
      for (const [q, x, y, z] of b.pack) if (q.active) { q.x = x; q.y = y; q.z = z; q.vx = q.vy = q.vz = 0; q.tp = null; }
      return [0, 0];
    };
    // a blow from beyond its reach rises or wakes it all the same, on the striker or the player nearest the blow
    const struck = m.hurt > 0 ? this.striker(realm, m) : null;
    // Mahakaddam: lies sunk until a body comes within 4, sinks again after 6 s with none within 8 and no blow
    if (b.sunk) {
      const q = this.nearest(realm, m, 4) ?? struck;
      if (!q) return hold();
      b.sunk = false; b.farAt = sim.tick; m.tp = q;
      const rise = e.attacks.find((a) => a.t === 'rise')!;
      es.atk = rise; es.t = 0; es.step = 0; es.kind = 'rise';
      realm.sound('slam', 0.8, 0.5, m.x, m.y, m.z);
    } else if (e.attacks.some((a) => a.t === 'rise') && !es.atk) {
      if (this.nearest(realm, m, 8) || m.hurt > 0) b.farAt = sim.tick;
      else if (sim.tick - b.farAt >= 360) { b.sunk = true; b.x = m.x; b.y = m.y; b.z = m.z; return hold(); }
    }
    // Mahajat hangs under its roost until a player passes within 16 below; Spire Sakal stands as a spire until one comes within 8
    if (!b.woke) {
      const r = m.def.key === 'elder_bat' ? 16 : 8, n = this.nearest(realm, m, r);
      const q = n && !(m.def.key === 'elder_bat' && n.body.y > m.y) ? n : struck ?? this.packStruck(realm, b);
      if (!q) return hold();
      b.woke = true; m.tp = q;
      for (const [a] of b.pack) if (a.active) { a.tp = q; a.tpT = HURT_LOCK; }
      b.pack.length = 0;
    }
    // Store Silahādak: its grinding carries through rock (7.3)
    if (m.def.key === 'elder_gnawer' && --b.grind <= 0) { b.grind = 180; realm.sound('growl', 0.9, 0.4, m.x, m.y, m.z); }
    // adds at fractions of life
    const frac = m.hp / m.maxHp, add = e.adds;
    if (add?.at) for (const at of add.at) if (frac <= at && !b.added.includes(at)) { b.added.push(at); this.adds(realm, m, add.mob, add.n); realm.sound('summon', 1, 0.8, m.x, m.y, m.z); }
    // 2.3: gripped or downed it breaks off its attack and starts none; the step of its kind holds it still or lets it fall
    if (m.st & (MS_GRIP | MS_DOWN)) {
      if (es.atk) {
        if (m.noclip) { m.noclip = false; m.y = floorNear(realm, m.x, m.z, m.y); m.tpn++; }
        es.atk = null; es.wind = 0; es.cd = e.cd[0] + sim.rnd() * (e.cd[1] - e.cd[0]);
      }
      es.pose -= es.pose * Math.min(1, dt * 6);
      return [0, 0];
    }
    if (!pl) {
      es.atk = null;
      // Rim Vihanga circles 20 strides out from its spot when it is after nobody
      if (e.air) { const a = sim.time * 0.25 + m.id; m.x = b.x + Math.cos(a) * 20; m.z = b.z + Math.sin(a) * 20; m.y = b.y; m.vx = m.vy = m.vz = 0; m.yaw = a + Math.PI; return [0, 0]; }
      return e.hours === 'rootedDay' && !sim.isNight() ? [0, 0] : null;
    }
    const dist = flat(pl.body.x, pl.body.z, m.x, m.z);
    if (!es.atk) {
      // its cooldown halves while its target is under half life (Mahavak)
      const k = m.def.key === 'elder_stalker' && pl.stats.hp < pl.stats.maxHp * 0.5 ? 2 : 1;
      es.cd -= dt * k;
      if (es.cd <= 0 && dist < 20) {
        const l = e.attacks.filter((a) => a.t !== 'rise');
        if (l.length) { es.atk = l[Math.floor(sim.rnd() * l.length)]; es.t = 0; es.step = 0; es.kind = es.atk.t; }
      }
    }
    es.pose += ((es.atk ? 1 : 0) - es.pose) * Math.min(1, dt * 6);
    es.strike = Math.max(0, es.strike - dt * 2.5);
    if (es.atk) {
      const runner: AttackRunner = { target: pl, dmgMul: m.dmgMul, end: () => { es.atk = null; es.wind = 0; es.cd = e.cd[0] + sim.rnd() * (e.cd[1] - e.cd[0]); } };
      runAttack(realm, m, es.atk, runner);
      if (!fly) return [0, 0];
      return null;
    }
    return e.hours === 'rootedDay' && !sim.isNight() ? [0, 0] : null;
  }
  /** The player whose blow is the latest of the last second, else the nearest player within STRIKER_R (a blow of a fire's
   *  walker or of fire counts for nobody). */
  private striker(realm: Realm, m: Mob): SimPlayer | null {
    let best: SimPlayer | null = null, bt = this.sim.tick - 60;
    for (const q of realm.targets()) { const t = m.hitAt.get(q.id); if (t !== undefined && t >= bt) { bt = t; best = q; } }
    return best ?? this.nearest(realm, m, STRIKER_R);
  }
  /** A blow on one of its roosting pack wakes it as a blow on itself does. */
  private packStruck(realm: Realm, b: Body): SimPlayer | null {
    for (const [q] of b.pack) if (q.active && q.hurt > 0) return this.striker(realm, q);
    return null;
  }
  private nearest(realm: Realm, m: Mob, r: number): SimPlayer | null {
    let best: SimPlayer | null = null, bd = r;
    for (const q of realm.targets()) { const d = Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z); if (d <= bd) { bd = d; best = q; } }
    return best;
  }

  /** Whom it goes for (8.2 Target), asked on every step of `MobSim.aim`; it keeps its own 4 s pace. */
  target(realm: Realm, m: Mob): SimPlayer | null {
    const b = this.of.get(m), sim = this.sim, cur = m.tp;
    const ok = (q: SimPlayer | null): boolean => !!q && realm.mobs.isTarget(q) && Math.hypot(q.body.x - m.x, q.body.z - m.z) <= Math.max(STRIKER_R, m.def.aggro ?? 24) * 1.5;
    if (!b) return ok(cur) ? cur : null;
    if (sim.tick - b.chooseAt < CHOOSE_TICKS && ok(cur)) return cur;
    b.chooseAt = sim.tick;
    return this.choose(realm, m);
  }
  /** The choice itself: Carry the draw first (0.8), then the striker or coins rule, then the nearest within `aggro`. */
  choose(realm: Realm, m: Mob): SimPlayer | null {
    const e = m.def.elder!, es = m.es!, l: SimPlayer[] = [];
    for (const q of realm.targets()) l.push(q);
    if (!l.length) return null;
    const drawn = drawTarget(realm, m, l.filter((q) => flat(q.body.x, q.body.z, m.x, m.z) <= 12));
    if (drawn) return drawn;
    let best: SimPlayer | null = null, bv = 0;
    if (e.target === 'coins') {
      for (const q of l) if (flat(q.body.x, q.body.z, m.x, m.z) <= COINS_R && q.inv.coins > bv) { bv = q.inv.coins; best = q; }
    } else {
      for (const q of l) { const v = es.harm4[q.id] ?? 0; if (v > bv && flat(q.body.x, q.body.z, m.x, m.z) <= STRIKER_R) { bv = v; best = q; } }
    }
    if (best) return best;
    let bd = m.def.aggro ?? 24;
    for (const q of l) { const d = Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z); if (d <= bd) { bd = d; best = q; } }
    return best;
  }
}
