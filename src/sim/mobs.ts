// Creatures: pooled entities and their archetype AI.
import { B, T_LIQUID } from '../data/blocks';
import { DIMS } from '../data/dims';
import { FLOAT_TURNED, FLOAT_YIELDS, type HarmKind, creatureHarm, harmMult } from '../data/harm';
import type { ToolKind } from '../data/blocks';
import { MOB_LIST, MobDef, mob as mobDef } from '../data/mobs';
import { MS_DOWN, MS_GRIP, MS_LOOSE, MS_PIN } from '../data/states';
import { ID_MAX } from '../net/protocol';
import { type BossState, type ElderState, bossTick, endFight, mayHurt, newBossState } from './boss';
import type { Camp } from './fires';
import { dayAmount } from './clock';
import { BURST } from './fx';
import { onMobKilled } from './loot';
import { Body, boxFree, moveBody, newRayHit, raycast } from './physics';
import { active, hurtPlayer, type SimPlayer } from './player';
import type { Realm } from './realm';
import { standSpot } from './rules';
import { trySpawn } from './spawn';
import { walkStep } from './standing';
import { drawFirst } from './states';
import { minionBait, minionFormed, minionIdle, minionMult, minionRange, minionStruck, minionTouched } from './skills';
import { turnedGoal } from './turned';
import { marchTarget } from './turn';
import { sitterTarget, sitterTouched } from './stones';
import { forgetCreature } from './percreature';

export class Mob implements Body {
  active = false; def!: MobDef; id = 0;
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  hw = 0.3; h = 1; onGround = false; hitH = false; hitUp = false;
  yaw = 0; hp = 1; maxHp = 1; hurt = 0; anim = 0; atk = 0; atkCd = 0; moving = 0;
  state = 0; timer = 0; tx = 0; tz = 0; age = 0; kbx = 0; kbz = 0; flee = 0; stuck = 0;
  target: Mob | null = null; noclip = false; scale = 1; dmgMul = 1; event = false; talk = 0;
  boss: BossState | null = null; home: [number, number, number] | null = null; minionDmg = 0; hop = 0; open = 0;
  /** The yaw the body is drawn at, turning toward `yaw` at a finite rate. The hit test places a boss's head with it. */
  ry = 0;
  /** Landing squash of a hopper, 1 at touchdown, decaying. */
  sq = 0;
  /** Counts the jumps a view must not blend across: a boss teleport, a townsperson put back home, a minion put back on its owner. */
  tpn = 0;
  /** Record id of a minion's owner. */
  owner: string | null = null;
  /** The player this creature is after (7.1), null when it is after nobody. A boss's is its target (7.9). */
  tp: SimPlayer | null = null;
  /** Seconds the target stays fixed on the player who last hurt it. */
  tpT = 0;
  /** A shade's last sun-burn test, made every 15 ticks (7.8). */
  burn = false;
  /** Damage taken, by the record id of the player who dealt it. */
  hitBy = new Map<string, number>();
  /** The tick of the last blow of each player who struck it, by record id (10.2: struck it in the last 20 s). */
  hitAt = new Map<string, number>();
  /** Record id of the player whose spawn attempt made it. */
  by: string | null = null;
  /** The fire whose people it is one of (fires.ts): it goes for nobody but the players they are driving out. `post`: 1
   *  or 2 for the two who stand at the edge of the fire at night, else 0. */
  camp: Camp | null = null; post = 0;
  /** It hangs at `home` while it is after nobody (an Angār over a fire). */
  hang = false;
  /** The cell of the nest that put it out, or null (plan D.3). Host only: not sent, not saved. */
  nest: [number, number, number] | null = null;
  /** The id of the great feeder that brought it up in its fight, or 0. */
  of = 0;
  /** It has moved since it came up. */
  moved = false;
  /** States of the body (docs/rpg/DESIGN.md 2.3): a mask of `MSTATES` bits, and each bit's seconds left. */
  st = 0; stT = new Float32Array(6);
  /** Burning: life lost each second, the seconds counted toward the next, and the record id of the player who set it. */
  burnRate = 0; burnAcc = 0; burnBy: string | null = null;
  /** The part of a life burning has taken but not yet struck, so a rate such as 6.75 a second is kept over the seconds. */
  burnRest = 0;
  /** The kind of the last blow it took (a kill whose last blow was fire is burned, 2.3). */
  lastKind: HarmKind = 'edge';
  /** An older animal: its site key and the state its attacks run on (8.4). Part 7 sets them. */
  elder: string | null = null; es: ElderState | null = null;
  /** A small feeder this creature goes for instead of its player (`t5`, docs/rpg/DESIGN.md 1.6), or null. Part 3 sets it. */
  tm: Mob | null = null;
  /** A small feeder fed well (`t3b`): 1, else 0. Part 3 sets it. */
  fed = 0;
  /** The sitter's body at a held great stone this creature goes for instead of its player (11.2), or null. Part 10 sets it. */
  ts: Mob | null = null;
  /** A fish: the id the first of its group came up under, shared by the whole shoal, or 0 (plan D.3). Host only. */
  shoal = 0;
  /** Summoner command whip mark: owner record id, seconds remaining, and bonus minion damage share. */
  markBy: string | null = null; markT = 0; markBonus = 0;
  /** Prism-Blink crystal decoy remaining seconds (0 = normal creature). */
  decoyT = 0;
}

export const POOL = 320;
/** Re-choosing a target every this many ticks; switching only to a player nearer than this share of the current distance;
 *  the current target kept out to this multiple of the aggro distance; the seconds a blow fixes the target (7.1). */
export const RETARGET = 15, SWITCH = 0.75, KEEP = 1.5, HURT_LOCK = 4;
/** Touch damage is tested against every target this close (7.1). */
const TOUCH_R = 4;
/** Distance to the nearest player of the realm, whatever its state: despawning is measured by it. */
function nearestAny(realm: Realm, x: number, y: number, z: number): number {
  let bd = Infinity;
  for (const p of realm.players) { const b = p.body, d = Math.hypot(b.x - x, b.y - y, b.z - z); if (d < bd) bd = d; }
  return bd;
}
const ray = newRayHit();
const DEF_INDEX = new Map<MobDef, number>(MOB_LIST.map((d, i) => [d, i]));
/** Index of a creature kind in MOB_LIST, the form it takes in events. */
export const defIndex = (d: MobDef): number => DEF_INDEX.get(d) ?? 0;

export class MobSim {
  readonly list: Mob[] = [];
  /** Every slot from here up is free. Raised by `spawn`, lowered only at the end of `tick`. */
  hi = 0;
  private spawnT = 0;
  hostileCap = 14; passiveCap = 9;
  /** Extra hostile spawn pressure from events (0 = none). */
  pressure = 0;
  safeZones: [number, number, number][] = [];
  /** Creatures stand still and nothing spawns (a test scene). */
  frozen = false;
  /** The creatures whose state mask is not 0 (src/sim/states.ts keeps it). */
  readonly stateList: Mob[] = [];
  private found: Mob[] = [];
  private tg: SimPlayer[] = [];

  constructor(private realm: Realm) { for (let i = 0; i < POOL; i++) this.list.push(new Mob()); }

  spawn(key: string, x: number, y: number, z: number): Mob | null {
    const l = this.list, rnd = this.realm.sim.rnd;
    let i = 0;
    while (i < this.hi && l[i].active) i++;
    if (i >= l.length) return null;
    const m = l[i], d = mobDef(key);
    if (i >= this.hi) this.hi = i + 1;
    if (m.def) forgetCreature(this.realm.sim, m);
    Object.assign(m, new Mob());
    m.active = true; m.def = d; m.id = this.newId();
    m.x = x; m.y = y; m.z = z; m.hw = d.hw; m.h = d.h; m.hp = m.maxHp = d.hp;
    m.yaw = rnd() * 6.283; m.tx = x; m.tz = z; m.timer = rnd() * 2;
    m.noclip = d.ai === 'minion' || (!!d.boss && d.boss.move !== 'walk');
    if (d.boss) { m.boss = newBossState(m, rnd); m.dmgMul = 1.4; }
    m.ry = m.yaw;
    return m;
  }
  /** The first fish of `m`'s shoal still alive, in the order of the pool, which every member finds alike. */
  private shoalLead(m: Mob): Mob {
    for (let i = 0, l = this.list; i < this.hi; i++) { const q = l[i]; if (q.active && q.shoal === m.shoal && q.def === m.def) return q; }
    return m;
  }
  /** The id a creature travels under: 1..65535 from one counter for all realms, passing over any still alive here. */
  private newId(): number {
    const sim = this.realm.sim;
    for (;;) {
      const id = sim.mobId;
      sim.mobId = id >= ID_MAX ? 1 : id + 1;
      if (!this.byId(id)) return id;
    }
  }
  /** Take a creature out of the world without a death: how 0 despawned, 2 a boss withdrew. */
  remove(m: Mob, how = 0): void { if (!m.active) return; if (m.boss) endFight(this.realm, m, 'removed'); m.active = false; this.realm.sim.sink.emit({ dim: this.realm.dim }, ['md', m.id, how]); }
  /** Every creature gone at once (the realm is suspended, or a command). A boss among them ends its fight by the refund rule. */
  clear(keepMinions = false): void {
    for (const m of this.list) if (m.active && !(keepMinions && m.def.ai === 'minion')) { if (m.boss) endFight(this.realm, m, 'removed'); m.active = false; }
  }
  /** Active, alive, shown, of this realm: the players a creature may be after. */
  isTarget(p: SimPlayer): boolean { return p.dim === this.realm.dim && !p.parked && active(p) && !p.stats.dead && !p.modes.hidden; }
  /** 7.1: keep the current target unless a candidate is closer than SWITCH of its distance or it stopped being one; the
   *  player who last hurt the creature stays its target for HURT_LOCK seconds. */
  private aim(m: Mob): void {
    // docs/rpg/DESIGN.md 8.2: an older animal chooses by its own rule (the elder job keeps its pace)
    if (m.elder) { m.tp = this.realm.sim.elders.target(this.realm, m); return; }
    if (m.tm && !m.tm.active) m.tm = null;
    if (m.ts && !m.ts.active) m.ts = null;
    // 1.6 t5: a feeder near a small feeder may go for it instead
    if ((m.age <= 0 || (this.realm.sim.tick + m.id) % RETARGET === 0) && m.def.hostile && !m.camp) { m.tm = minionBait(this.realm, m); m.ts = sitterTarget(this.realm, m); }
    if (m.tp && (!this.isTarget(m.tp) || (m.camp && !m.camp.foe(m.tp)))) { m.tp = null; m.tpT = 0; }
    if (m.tp && m.tpT > 0) return;
    if (m.age > 0 && (this.realm.sim.tick + m.id) % RETARGET !== 0) return;
    // docs/rpg/DESIGN.md 2.3: a feeder near a drawing player or a carrier of raw remains chooses that player first
    const first = m.camp ? null : drawFirst(this.realm, m);
    if (first) { m.tp = first; return; }
    const d = m.def, aggro = d.aggro ?? (d.ai === 'ranged' || d.ai === 'flyer' ? 18 : 16);
    let best: SimPlayer | null = null, bd = aggro;
    for (const q of this.tg) {
      if (!this.isTarget(q) || (m.camp && !m.camp.foe(q))) continue;
      const dd = Math.hypot(q.body.x - m.x, q.body.y - m.y, q.body.z - m.z);
      if (dd < bd) { bd = dd; best = q; }
    }
    const cur = m.tp;
    if (cur) {
      const cd = Math.hypot(cur.body.x - m.x, cur.body.y - m.y, cur.body.z - m.z);
      if (cd <= aggro * KEEP && !(best && best !== cur && bd < SWITCH * cd)) return;
    }
    m.tp = best;
  }
  count(pred: (m: Mob) => boolean): number { let n = 0; for (let i = 0, l = this.list; i < this.hi; i++) if (l[i].active && pred(l[i])) n++; return n; }
  bosses(): Mob[] { const l = this.found; l.length = 0; for (let i = 0; i < this.hi; i++) { const m = this.list[i]; if (m.active && m.boss) l.push(m); } return l; }
  /** The first live boss, or null. */
  boss(): Mob | null { for (let i = 0; i < this.hi; i++) { const m = this.list[i]; if (m.active && m.boss) return m; } return null; }
  byId(id: number): Mob | null { for (let i = 0; i < this.hi; i++) { const m = this.list[i]; if (m.active && m.id === id) return m; } return null; }

  /** Nearest hostile within `r` of a point. */
  nearestHostile(x: number, y: number, z: number, r: number): Mob | null {
    let best: Mob | null = null, bd = r * r;
    for (let i = 0; i < this.hi; i++) {
      const m = this.list[i];
      if (!m.active || !m.def.hostile) continue;
      const d = (m.x - x) ** 2 + (m.y + m.h / 2 - y) ** 2 + (m.z - z) ** 2;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  // ---- damage ----
  /** `by`: the player the damage counts for (own blows, projectiles, minions, thorns), or null. `kind`: the kind of harm
   *  (2.2.2), and `tool` the kind of tool the blow was struck with, for the tool rule. */
  hurt(m: Mob, raw: number, kx: number, kz: number, knock: number, crit: boolean, by: SimPlayer | null, via: Mob | null = null, kind: HarmKind = 'edge', tool: ToolKind | null = null): void {
    const realm = this.realm;
    if (!m.active || m.def.ai === 'minion') return;
    if (m.def.ai === 'npc') { m.hurt = 0.2; return; }
    if (!mayHurt(realm, m, by)) return;
    // the player's own blow or shot, not a small feeder's (10.2: the player struck a creature)
    if (by && !via) by.fightT = realm.sim.tick;
    const mult = harmMult(kind, creatureHarm(m.def.key).matter, tool);
    const plate = m.def.def * (m.st & MS_LOOSE ? 0 : 1) * (kind === 'loose' ? 0.5 : 1);
    const dmg = Math.max(1, Math.round(raw * mult - plate * 0.5));
    m.lastKind = kind;
    this.wound(m, dmg, by);
    this.knock(m, kx, kz, knock);
    realm.floater(m.x, m.y + m.h + 0.2, m.z, String(dmg), crit ? '#ffd34a' : mult <= 0.75 ? FLOAT_TURNED : mult >= 1.5 ? FLOAT_YIELDS : '#ffffff', crit || mult >= 1.5);
    realm.sound(crit ? 'crit' : 'hit', 0.8, 1, m.x, m.y, m.z);
    realm.sound('mobhurt', 0.5, m.def.voice ?? 1, m.x, m.y, m.z);
    realm.burst(BURST.mobHit, m.x, m.y + m.h * 0.6, m.z, defIndex(m.def));
    if (m.hp <= 0) this.kill(m, by, via);
  }
  /** Life taken and who took it: the striker's share of the kill and the target it fixes. */
  private wound(m: Mob, dmg: number, by: SimPlayer | null): void {
    const realm = this.realm;
    m.hp -= dmg; m.hurt = 0.22; m.flee = 5;
    if (by && m.camp) { m.camp.provoke(by); realm.sim.hub.emit('fireStruck', by, m.camp); }
    if (by) {
      m.hitBy.set(by.id, (m.hitBy.get(by.id) ?? 0) + dmg); m.hitAt.set(by.id, realm.sim.tick);
      if (m.boss) { m.boss.parts.add(by.id); m.boss.hitAt.set(by.id, realm.sim.tick); }
      else if (this.isTarget(by)) {
        m.tp = by; m.tpT = HURT_LOCK;
        // plan D.3, added: a Kavak struck brings every Kavak within 16 strides on the striker
        if (m.def.key === 'sporeling') for (let i = 0; i < this.hi; i++) { const q = this.list[i]; if (q.active && q !== m && q.def.key === 'sporeling' && Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z) <= 16) { q.tp = by; q.tpT = HURT_LOCK; } }
      }
    }
  }
  /** A knock of `knock` strides along (kx, kz), less what the creature resists. */
  knock(m: Mob, kx: number, kz: number, knock: number): void {
    const kr = 1 - (m.def.knockRes ?? 0), kl = Math.hypot(kx, kz) || 1;
    m.kbx += (kx / kl) * knock * kr; m.kbz += (kz / kl) * knock * kr;
    if (kr > 0.3 && m.onGround) m.vy = 4.5;
  }
  /** A second of burning (2.3): fire harm, plate not counting, with no knock. */
  burnTick(m: Mob, n: number, by: SimPlayer | null): void {
    if (!m.active || n <= 0) return;
    const realm = this.realm, dmg = Math.max(1, Math.round(n));
    m.lastKind = 'fire';
    this.wound(m, dmg, by);
    realm.floater(m.x, m.y + m.h + 0.2, m.z, String(dmg), FLOAT_YIELDS, false);
    if (m.hp <= 0) this.kill(m, by, null);
  }
  /** `via`: the small feeder of a totem whose blow it was. */
  private kill(m: Mob, by: SimPlayer | null, via: Mob | null): void {
    const realm = this.realm;
    m.active = false;
    realm.sim.codex.killed(realm, m, by, via);
    if (m.camp) m.camp.killed();
    realm.sound('mobdie', 0.7, m.def.voice ?? 1, m.x, m.y, m.z);
    realm.sim.sink.emit({ dim: realm.dim }, ['md', m.id, 1]);
    // rewards are paid now, so leaving mid-animation cannot lose the kill
    onMobKilled(realm, m);
  }

  // ---- simulation ----
  tick(dt: number): void {
    const realm = this.realm, sim = realm.sim, w = realm, rnd = sim.rnd, time = sim.time;
    if (this.frozen) return;
    const tg = this.tg; tg.length = 0; for (const q of realm.targets()) tg.push(q);
    // `hi` is read again on every pass: a creature called up during the loop still gets this tick
    for (let i = 0, l = this.list; i < this.hi; i++) {
      const m = l[i];
      if (!m.active) continue;
      const d = m.def;
      // a minion deals with its owner, everything else with the player it is after
      let owner: SimPlayer | null = null;
      if (d.ai === 'minion') {
        owner = m.owner ? sim.players.get(m.owner) ?? null : null;
        if (!owner || owner.parked || owner.dim !== realm.dim || owner.stats.dead) { this.remove(m); continue; }
      } else if (d.ai !== 'boss') this.aim(m);
      const pl = owner ?? (d.ai === 'boss' || d.ai === 'fish' || d.ai === 'npc' ? null : m.tp), p = pl ? pl.body : null, px = m.x, pz = m.z;
      // a spawner may turn a creature before its first tick
      if (m.age === 0) m.ry = m.yaw;
      m.age += dt;
      if (m.hurt > 0) m.hurt -= dt;
      if (m.atk > 0) m.atk -= dt;
      if (m.atkCd > 0) m.atkCd -= dt;
      if (m.flee > 0) m.flee -= dt;
      if (m.talk > 0) m.talk -= dt;
      if (m.tpT > 0) m.tpT -= dt;
      if (m.markT > 0) { m.markT -= dt; if (m.markT <= 0) { m.markBy = null; m.markBonus = 0; } }
      if (m.decoyT > 0) {
        m.decoyT -= dt;
        if (m.decoyT <= 0) { realm.burst(BURST.puff, m.x, m.y + 0.5, m.z, 12, 0xf6a0f0); this.remove(m); continue; }
        m.vx = m.vy = m.vz = 0; m.moving = 0; m.anim += dt * 6;
        continue;
      }
      // a feeder drawn off by a small feeder (1.6 t5) or by a held stone's sitter (11.2) closes on it as on a player
      const g = m.tm ?? m.ts ?? p;
      const dx = g ? g.x - m.x : 0, dz = g ? g.z - m.z : 0, dy = g ? g.y - m.y : 0, dist = g ? Math.hypot(dx, dz) : Infinity, d3 = Math.hypot(dist, dy);
      // despawn rules, by the nearest player of the realm, so creatures around a player who is away stay
      const dn = nearestAny(realm, m.x, m.y, m.z);
      // an older animal is removed by the elder job alone (docs/rpg/DESIGN.md 8.2 Despawn)
      if (!m.boss && !m.camp && !m.elder && d.ai !== 'npc' && d.ai !== 'minion') {
        if (dn > 110 || (dn > 56 && m.age > 40 && rnd() < dt * 0.1)) { this.remove(m); continue; }
      }
      if (!w.ready(Math.floor(m.x), Math.floor(m.z))) continue;
      { let a = m.yaw - m.ry; a -= Math.round(a / 6.2832) * 6.2832; m.ry += a * Math.min(1, dt * (m.boss ? 6 : 12)); }
      if (d.ai === 'boss') { bossTick(realm, m, dt); continue; }
      let wx = 0, wz = 0, speed = d.speed, wantJump = false, fly = false, vyWant = 0;

      // a fire's walker, an older animal's own job (8.2), a feeder turned at a ward's edge (2.4), a march fighter with no
      // player near going for what draws (7.2): each says where the body goes, or leaves it to its kind
      const walk = m.camp?.walk ? walkStep(realm, m, dt) : m.elder ? sim.elders.step(realm, m, dt) : null;
      const goal = walk || !d.hostile ? null : turnedGoal(realm, m);
      const march = walk || goal || !m.event || !(d.key === 'ashen_raider' || d.key === 'siege_brute') || (p && d3 <= 24) ? null : marchTarget(realm, m);
      if (walk) { wx = walk[0]; wz = walk[1]; }
      else if (goal) { wx = goal[0] - m.x; wz = goal[1] - m.z; }
      else if (march) { wx = march.x + 0.5 - m.x; wz = march.z + 0.5 - m.z; if (Math.hypot(wx, wz) < 1.2) { wx = 0; wz = 0; } }
      else if (m.camp && !pl) {
        // at home: by the fire or out on the sand, or at night at the post the fire gives it
        m.timer -= dt;
        if (m.timer <= 0) { const s = sim.fires.spot(m, rnd); m.tx = s.x; m.tz = s.z; m.state = s.yaw ?? 99; m.timer = 5 + rnd() * 8; }
        wx = m.tx - m.x; wz = m.tz - m.z; speed *= 0.5;
        if (Math.hypot(wx, wz) < 0.6) { wx = 0; wz = 0; if (m.state !== 99) m.yaw = m.state; }
      } else switch (d.ai) {
        case 'passive': {
          m.timer -= dt;
          if (m.flee > 0 && p) { wx = -dx; wz = -dz; speed *= 1.7; }
          else {
            if (m.timer <= 0) { m.timer = 3 + rnd() * 6; const a = rnd() * 6.283, r = rnd() < 0.35 ? 0 : 2 + rnd() * 6; m.tx = m.x + Math.cos(a) * r; m.tz = m.z + Math.sin(a) * r; }
            wx = m.tx - m.x; wz = m.tz - m.z; speed *= 0.5;
            if (Math.hypot(wx, wz) < 0.5) { wx = 0; wz = 0; }
          }
          break;
        }
        case 'npc': {
          m.timer -= dt;
          const night = sim.isNight() || this.pressure > 0;
          const hx = m.home ? m.home[0] + 0.5 : m.x, hz = m.home ? m.home[2] + 0.5 : m.z;
          if (m.talk > 0) { const t = this.talker(m); if (t) m.yaw = Math.atan2(t.body.x - m.x, t.body.z - m.z); break; }
          // a householder on the road sits where it was set (src/sim/walker.ts)
          if (d.key === 'n_walker') { m.timer = 0; break; }
          if (m.timer <= 0) { m.timer = 4 + rnd() * 7; const a = rnd() * 6.283, r = night ? rnd() * 1.5 : 1 + rnd() * 7; m.tx = hx + Math.cos(a) * r; m.tz = hz + Math.sin(a) * r; }
          wx = m.tx - m.x; wz = m.tz - m.z; speed *= 0.7;
          if (Math.hypot(wx, wz) < 0.6) { wx = 0; wz = 0; }
          if (m.home && Math.hypot(m.x - hx, m.z - hz) > 40) { const q = standSpot(w, m.home[0], m.home[1], m.home[2]); m.x = q[0]; m.y = q[1]; m.z = q[2]; m.tpn++; }
          break;
        }
        case 'melee': case 'hopper': {
          // plan D.3, added: a Kantak by day, and a Sakal or a Kinva with no target, stand rooted until a body comes near
          if ((d.key === 'thornling' && !sim.isNight() && !(p && d3 <= 14)) || ((d.key === 'shardling' || d.key === 'gelcap') && !p)) { m.timer = 0; break; }
          const chase = !!g;
          if (chase) { wx = dx; wz = dz; } else { m.timer -= dt; if (m.timer <= 0) { m.timer = 3 + rnd() * 5; const a = rnd() * 6.283; m.tx = m.x + Math.cos(a) * 5; m.tz = m.z + Math.sin(a) * 5; } wx = m.tx - m.x; wz = m.tz - m.z; speed *= 0.45; if (Math.hypot(wx, wz) < 0.5) wx = wz = 0; }
          if (d.ai === 'hopper') {
            m.hop -= dt;
            if (m.onGround) { if (m.hop <= 0 && (wx || wz)) { m.hop = 0.7 + rnd() * 0.6; m.vy = chase ? 8 : 6; m.onGround = false; } else speed = 0; }
          }
          break;
        }
        case 'ranged': {
          if (pl && p) {
            const want = d.range ?? 10;
            if (dist > want * 0.85) { wx = dx; wz = dz; } else if (dist < want * 0.4) { wx = -dx; wz = -dz; }
            m.yaw = Math.atan2(dx, dz);
            if (m.atkCd <= 0 && !(m.st & (MS_DOWN | MS_GRIP)) && dist < want * 1.3 && this.canSee(m, pl)) {
              m.atkCd = d.rate ?? 2; m.atk = 0.3;
              const ox = m.x, oy = m.y + m.h * 0.8, oz = m.z, tl = Math.hypot(dx, dy + p.h * 0.6 - m.h * 0.8, dz) || 1;
              const pr = realm.proj.fire(d.proj!, ox, oy, oz, dx / tl, (dy + p.h * 0.6 - m.h * 0.8) / tl + 0.03, dz / tl, d.dmg * m.dmgMul, null);
              if (pr) pr.of = d.key;
              realm.sound('shoot', 0.6, d.voice ?? 1, m.x, m.y, m.z);
            }
          }
          break;
        }
        case 'flyer': {
          fly = true;
          if (pl && p) {
            const ranged = !!d.proj, hover = ranged ? 4 : 0.6 + Math.sin(m.age * 1.3 + m.id) * 1.2;
            const want = ranged ? (d.range ?? 9) * 0.75 : 0;
            if (dist > want + 1) { wx = dx; wz = dz; } else if (dist < want - 2) { wx = -dx; wz = -dz; } else { wx = -dz; wz = dx; speed *= 0.5; }
            vyWant = Math.max(-1, Math.min(1, (p.y + hover + (ranged ? 0 : 0.6) - m.y) * 0.9)) * speed;
            if (ranged && m.atkCd <= 0 && !(m.st & (MS_DOWN | MS_GRIP)) && dist < (d.range ?? 9) * 1.4 && this.canSee(m, pl)) {
              m.atkCd = d.rate ?? 2;
              const tl = Math.hypot(dx, dy + p.h * 0.5 - m.h * 0.5, dz) || 1;
              const pr = realm.proj.fire(d.proj!, m.x, m.y + m.h * 0.5, m.z, dx / tl, (dy + p.h * 0.5 - m.h * 0.5) / tl, dz / tl, d.dmg * m.dmgMul, null);
              if (pr) pr.of = d.key;
              realm.sound('shoot', 0.5, (d.voice ?? 1) * 1.2, m.x, m.y, m.z);
            }
          } else if (m.hang && m.home) {
            const hx = m.home[0] + 0.5 - m.x, hy = m.home[1] - m.y, hz = m.home[2] + 0.5 - m.z;
            if (Math.hypot(hx, hz) > 0.4) { wx = hx; wz = hz; speed *= Math.min(1, Math.hypot(hx, hz) / 3); }
            vyWant = Math.max(-1, Math.min(1, hy)) * speed;
          } else { m.timer -= dt; if (m.timer <= 0) { m.timer = 2 + rnd() * 4; const a = rnd() * 6.283; m.tx = Math.cos(a); m.tz = Math.sin(a); m.state = rnd() < 0.5 ? 1 : -1; } wx = m.tx; wz = m.tz; speed *= 0.4; vyWant = m.state * 0.5; }
          if (m.hitH) vyWant = speed;
          break;
        }
        case 'fish': {
          fly = true;
          const lead = m.shoal ? this.shoalLead(m) : m;
          if (lead === m) {
            m.timer -= dt;
            if (m.timer <= 0) { m.timer = 1 + rnd() * 3; const a = rnd() * 6.283; m.tx = Math.cos(a); m.tz = Math.sin(a); m.state = rnd() * 2 - 1; }
            wx = m.tx; wz = m.tz; vyWant = m.state * 0.6;
          } else {
            // the rest of the shoal swims the lead's way and closes on it when it falls behind
            m.tx = lead.tx; m.tz = lead.tz; m.state = lead.state;
            const gx = lead.x - m.x, gz = lead.z - m.z, gd = Math.hypot(gx, gz), pull = gd > 1.2 ? Math.min(2, (gd - 1.2) * 0.8) / gd : 0;
            wx = m.tx + gx * pull; wz = m.tz + gz * pull; vyWant = Math.max(-1, Math.min(1, m.state * 0.3 + (lead.y - m.y) * 0.8));
            if (gd > 2.5) speed *= 1.4;
          }
          const inW = T_LIQUID[w.getBlock(Math.floor(m.x), Math.floor(m.y + 0.2), Math.floor(m.z))] === 1;
          if (!inW) { fly = false; speed = 0.3; } else if (T_LIQUID[w.getBlock(Math.floor(m.x), Math.floor(m.y + 1.1), Math.floor(m.z))] !== 1) vyWant = -0.8;
          if (m.hitH) m.timer = 0;
          break;
        }
        case 'minion': {
          fly = true;
          // an owner who is away leaves its minions waiting where they are
          if (!pl!.online || pl!.stalled) { m.vx = m.vy = m.vz = 0; m.moving = 0; continue; }
          const p = pl!.body;
          const reach = minionRange(pl!);
          let marked: Mob | null = null;
          for (let j = 0; j < this.hi; j++) {
            const c = l[j];
            if (c.active && c.def.hostile && c.markBy === pl!.id && c.markT > 0 && Math.hypot(c.x - p.x, c.z - p.z) <= reach + 10) { marked = c; break; }
          }
          if (marked) m.target = marked;
          else if (!m.target || !m.target.active || Math.hypot(m.target.x - p.x, m.target.z - p.z) > reach + 6) m.target = this.nearestHostile(p.x, p.y + 1, p.z, reach);
          const t = m.target;
          if (!t && minionIdle(realm, pl!, m, dt)) { m.moving = Math.hypot(m.vx, m.vz); m.anim += dt * 8; continue; }
          let gx: number, gy: number, gz: number;
          if (t) { gx = t.x; gy = t.y + t.h * 0.5; gz = t.z; }
          else { const a = m.id * 2.4 + time * 0.7; gx = p.x + Math.cos(a) * 1.6; gy = p.y + 2.1 + Math.sin(time * 2 + m.id) * 0.2; gz = p.z + Math.sin(a) * 1.6; }
          const ex = gx - m.x, ey = gy - m.y, ez = gz - m.z, el = Math.hypot(ex, ey, ez);
          if (el > 40) { m.x = p.x; m.y = p.y + 2; m.z = p.z; m.tpn++; }
          const sp = Math.min(d.speed, el * 5), k = Math.min(1, dt * 8);
          m.vx += ((ex / (el || 1)) * sp - m.vx) * k; m.vy += ((ey / (el || 1)) * sp - m.vy) * k; m.vz += ((ez / (el || 1)) * sp - m.vz) * k;
          m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
          if (el > 0.2) m.yaw = Math.atan2(ex, ez);
          if (t && el < t.hw + 0.9 && m.atkCd <= 0) {
            m.atkCd = 0.55; m.atk = 0.2;
            const crit = rnd() < pl!.stats.d.crit;
            const markMul = t.markBy === pl!.id && t.markT > 0 ? 1 + t.markBonus : 1;
            this.hurt(t, m.minionDmg * pl!.stats.dmgMult('summon') * (crit ? 2 : 1) * minionMult(pl!, m) * markMul, ex, ez, 3, crit, pl, m);
            minionStruck(realm, pl!, m, t);
          }
          m.moving = Math.hypot(m.vx, m.vz); m.anim += dt * 8;
          continue;
        }
      }

      {
        // 2.3: downed, a flier falls and cannot fly; pinned or gripped, it cannot move
        const down = (m.st & MS_DOWN) !== 0;
        if (down) fly = false;
        if (m.st & (MS_PIN | MS_GRIP)) { wx = 0; wz = 0; }
        const wl = Math.hypot(wx, wz);
        if (wl > 0.01) { wx /= wl; wz /= wl; m.yaw = Math.atan2(wx, wz); }
        const tvx = wx * speed, tvz = wz * speed;
        const inW = !fly && T_LIQUID[w.getBlock(Math.floor(m.x), Math.floor(m.y + m.h * 0.4), Math.floor(m.z))] === 1;
        const k = Math.min(1, (m.onGround || fly || inW ? 9 : 2) * dt);
        m.vx += (tvx - m.vx) * k; m.vz += (tvz - m.vz) * k;
        if (fly) m.vy += (vyWant - m.vy) * Math.min(1, dt * 5);
        else if (inW) { m.vy = Math.min(m.vy + 20 * dt, 2.2); }
        else {
          m.vy = Math.max(m.vy - (down ? 20 : 30) * dt, -50);
          if (m.hitH && m.onGround && wl > 0.01) wantJump = true;
          if (wantJump && m.onGround) m.vy = 8.4;
          // ground creatures avoid stepping off ledges when they are just wandering
          if (m.onGround && wl > 0.01 && (d.ai === 'passive' || d.ai === 'npc') && boxFree(w, m.x + wx * 0.7 - 0.1, m.y - 2.2, m.z + wz * 0.7 - 0.1, m.x + wx * 0.7 + 0.1, m.y - 0.05, m.z + wz * 0.7 + 0.1)) { m.vx = 0; m.vz = 0; m.timer = 0; }
        }
        const vy0 = m.vy;
        moveBody(w, m, (m.vx + m.kbx) * dt, m.vy * dt, (m.vz + m.kbz) * dt);
        // plan D.3, added: a Nihirakka of a nest goes no farther than 10 strides from the nest's cell
        const nest = m.nest;
        if (nest && d.key === 'rustbound') { const nd = Math.hypot(m.x - nest[0] - 0.5, m.z - nest[2] - 0.5); if (nd > 10 && nd > Math.hypot(px - nest[0] - 0.5, pz - nest[2] - 0.5)) { m.x = px; m.z = pz; m.vx = 0; m.vz = 0; m.kbx = 0; m.kbz = 0; } }
        // plan D.3, added: where a Kinva first moves off its patch, the tall grass of the patch is gone
        if (d.key === 'gelcap' && !m.moved && (m.x !== px || m.z !== pz)) {
          m.moved = true;
          const gx = Math.floor(px), gy = Math.floor(m.y + 0.1), gz = Math.floor(pz);
          if (w.getBlock(gx, gy, gz) === B.tall_grass) w.setBlock(gx, gy, gz, 0);
        }
        if (m.sq > 0) m.sq = Math.max(0, m.sq - dt * 6);
        if (vy0 < -4 && m.onGround) m.sq = 1;
        const kd = Math.max(0, 1 - 6 * dt); m.kbx *= kd; m.kbz *= kd;
        m.moving = Math.hypot(m.x - px, m.z - pz) / dt;
        m.anim += m.moving * dt * 2.4 + (fly ? dt * 4 : 0);
        // touch damage, on every target in reach of the body
        if (d.hostile && d.dmg > 0 && !d.proj && m.atkCd <= 0 && !(m.st & MS_GRIP)) {
          let hit = false;
          for (const q of this.tg) {
            const b = q.body;
            if (Math.abs(b.x - m.x) > TOUCH_R || Math.abs(b.z - m.z) > TOUCH_R || !this.isTarget(q) || (m.camp && !m.camp.foe(q))) continue;
            if (Math.abs(b.x - m.x) < m.hw + b.hw + 0.25 && Math.abs(b.z - m.z) < m.hw + b.hw + 0.25 && b.y < m.y + m.h + 0.2 && b.y + b.h > m.y - 0.2) { hit = true; hurtPlayer(sim, q, d.dmg * m.dmgMul, m.x, m.z, d.name, m, 6, creatureHarm(d.key).harm); }
            // thorns can kill it mid-loop
            if (!m.active) break;
          }
          if (!m.active) continue;
          const t = m.tm;
          if (t && t.active && Math.abs(t.x - m.x) < m.hw + t.hw + 0.25 && Math.abs(t.z - m.z) < m.hw + t.hw + 0.25 && t.y < m.y + m.h + 0.2 && t.y + t.h > m.y - 0.2) { hit = true; minionTouched(realm, m, t); }
          const s = m.ts;
          if (s && s.active && Math.abs(s.x - m.x) < m.hw + s.hw + 0.25 && Math.abs(s.z - m.z) < m.hw + s.hw + 0.25 && s.y < m.y + m.h + 0.2 && s.y + s.h > m.y - 0.2) { hit = true; sitterTouched(realm, m, s); }
          if (hit) { m.atkCd = d.rate ?? 1; m.atk = 0.3; }
        }
        // shades and the deep kind come apart in direct sun; the light is looked at every RETARGET ticks, staggered by id
        if (d.key === 'gloomshade' || d.key === 'moonspawn' || d.key === 'lunar_howler') {
          if ((sim.tick + m.id) % RETARGET === 0) m.burn = !m.event && DIMS[realm.dim].hasSky && dayAmount(sim.shared.clock, realm.dim) > 0.75 && realm.light.sky(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z)) >= 14;
          if (m.burn) {
            m.hp -= dt * m.maxHp * 0.25; m.hurt = 0.1;
            if (m.hp <= 0) { m.active = false; sim.sink.emit({ dim: realm.dim }, ['md', m.id, 1]); sim.codex.undone(realm, m); continue; }
          }
        }
        if (m.y < -10) this.remove(m);
        if (d.hostile && dn < 20 && rnd() < dt * 0.06) realm.sound('growl', 0.5, d.voice ?? 1, m.x, m.y, m.z);
      }
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = 0.35; for (const pl of realm.players) trySpawn(realm, pl); }
    while (this.hi > 0 && !this.list[this.hi - 1].active) this.hi--;
  }
  /** The player trading with a townsperson. */
  private talker(m: Mob): SimPlayer | null {
    for (const q of this.realm.players) if (q.window && q.window.mode === 'shop' && q.window.mob === m.id) return q;
    return null;
  }
  canSee(m: Mob, pl: SimPlayer): boolean {
    const p = pl.body, ox = m.x, oy = m.y + m.h * 0.8, oz = m.z, dx = p.x - ox, dy = p.y + p.eye - oy, dz = p.z - oz, l = Math.hypot(dx, dy, dz) || 1;
    raycast(this.realm, ox, oy, oz, dx / l, dy / l, dz / l, l, ray, false, true);
    return !ray.hit;
  }
}
