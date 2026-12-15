// The simulation: three realms, the players in memory and the state every realm shares.
import { DAY_LENGTH, SEA } from '../core/constants';
import { tx } from '../core/text';
import { Climate } from '../world/gen/climate';
import type { Item } from '../data/items';
import { type C2S, FORGE_EVERY, type PlayerInfo, type ProgressWire, RTT_MAX_MS, type S2COf, SLOT_MAX, STATS_PER_SEC, TIME_EVERY, WHERE_EVERY } from '../net/protocol';
import { chatLine, endDig, endWindow, onAtk, onDig, onEdit, onFire, onItem, onOp, onTalk, onUse, resolve, revalidate, stOf, tickCredits } from './actions';
import { PlayerBody } from './body';
import { cheat } from './cheats';
import { CodexSim } from './codex';
import { WalkerSim } from './walker';
import type { ChunkSource } from './chunksource';
import { STEP, isNight } from './clock';
import { EventSim } from './events';
import type { Sink } from './fx';
import { checkStall, handleMove, tickEmbedded, tickUpdraft } from './movement';
import { Fires } from './fires';
import { NpcSim } from './npcs';
import { LINGER, active, mailDrops, newPlayer, respawn, type SimPlayer, tickPlayer, tickSleep, toRecord } from './player';
import { QuestSim } from './quests';
import { Realm, type RealmStore } from './realm';
import { type Batch, type PlayerRecord, type WorldRecord, formatOf, genOf } from './storage';
import { tickSites } from './sites';
import { arrive, suspendRealm, tickPortal } from './travel';
import { PH, type PhaseTimes } from './phases';
import { type EditMaps, SimChunks, pumpChunks } from './voxels';
import { Hub } from './hub';
import { type RpgShared, exportRpg, gatesWire } from './rpgstate';
import { psOf, sweep as statesSweep } from './states';
import { ElderSim } from './elders';
import { KnownSet, knownTick, markMsg, marksSeats, travelMsg, unmarkMsg } from './known';
import { initStanding, standingTick, walkMsg } from './standing';
import { askTalk, asksTick, initAsks } from './asks';
import { sitMsg, stonesTick } from './stones';
import { storesTick } from './stores';
import { type SeamBreach, arenaTick, breachTick, haloTick, mineTick } from './arena';
import { type TrialState, tickTrial } from './trials';
import { type MoonswordState, tickMoonsword } from './moonsword';
import { type TempestBossState, tickTempestBoss } from './tempestBoss';
import { type SolarBossState, tickSolarBoss } from './solarBoss';
import { type FrostBossState, tickFrostBoss } from './frostBoss';
import { type VoidBossState, tickVoidBoss } from './voidBoss';
import { type PendingUlt, castUltimate, tickUltimates } from './ultimates';
import { type StarfallState, maybeAutoStarfall, tickStarfall } from './starfall';
import { type WorldEventState, maybeAutoWorldEvent, stopWorldEvent, tickWorldEvent } from './worldEvents';
import { echoTick, playerEcho } from './echoes';
import { bestMountIn } from '../data/mounts';
import { AWAKENING_MILESTONES } from '../data/awakening';
import { type ZiplinePost } from './zipline';
import { BURST } from './fx';
import { tickHeavyArts, triggerHeavyArt } from './heavyArts';
import { castActiveSkill, cycleActiveSkill, equipActiveSkill, getSkillState, importActiveSkills, tickActiveSkills } from './activeSkills';
import { activeSetProc, evalCrucibleNova, evalSkydancerAir } from './setBonuses';
import { gainConcerto, tickSynergy } from './synergy';
import { awakeningBonusesOf, getAwakeningState, importAwakening, nextMilestoneFor, tickAwakening } from './awakening';
import { tickWarband } from './worldEvolution';
import { tickSentryTotems } from './weaponTech';
import { bountyMsg, tickTownProgression } from './townProgression';
import { temperItem } from './mastery';

/** Player Awakening milestones & learned Active Skills wire snapshot for welcome / sync. */
export function progressWireFor(p: SimPlayer): ProgressWire {
  const awk = getAwakeningState(p), sk = getSkillState(p);
  return { act: awk.act, done: [...awk.completed], reactions: awk.reactions, intros: awk.intros, skills: [...sk.learned], equipped: sk.equipped };
}

export interface SimDeps {
  sink: Sink;
  chunks: ChunkSource;
  edits: EditMaps;
  log(level: 'info' | 'warn' | 'error', msg: string): void;
  /** The sim asks for a full save soon. It never saves by itself. */
  requestSave(): void;
  /** A block store of the caller's own for a realm, read and written in place of that realm's sim chunks. */
  store?(dim: 0 | 1 | 2): RealmStore;
}
export interface SimOptions { cheats: boolean; maxPlayers: number; solo: boolean; manual: boolean }
export interface SharedState extends RpgShared {
  /** Days, starting at 0.06. */
  clock: number;
  /** Total sim ticks of this world. */
  tick: number;
  /** mulberry32 state. */
  rnd: number;
  flags: string[];
  /** Index into QUESTS. */
  quest: number;
  events: { a: 'raid' | 'moon' | 'ashen' | null; k: number; g: number; l: number; n?: number };
  homes: { x: number; y: number; z: number; npc: string | null }[];
  worldSpawn: [number, number];
  /** Gates raised by an arrival: the kind, the realm, and the cell and direction buildGate was given (gates.ts gateHas). */
  gates: { kind: 1 | 2; dim: number; x: number; y: number; z: number; alongX: boolean }[];
  summons: { n: number; item: string; by: string; dim: number; altar: [number, number, number] }[];
  owed: Record<string, { xp: number; coins: number; items: Item[]; sb?: number }>;
  /** Kills by the crew, by creature key (plan D.2): feeders, the five animals and the eight, never a person. Saved, never
   *  sent; only the step a count opens is. Absent in a world saved before step 4. */
  kills?: Record<string, number>;
  /** The kinds of sand-country fighter seen on the running march, and whether a moon ran since the last dawn (plan D.3).
   *  Saved, so that an attack a restart ends at its first step still opens what it would have; never sent. */
  march?: string[];
  moonRan?: boolean;
  /** Placed Waystone Pylons (`town_pylon`) for same-realm fast-travel circuits. */
  pylons?: [dim: number, x: number, y: number, z: number][];
  /** Mounted 3D Relic Pedestals (`relic_pedestal`) holding showcase items. */
  pedestals?: [dim: number, x: number, y: number, z: number, item: string][];
  /** Placed Sky-Cable Zipline Posts (`zipline_post`) across realms. */
  ziplines?: ZiplinePost[];
}

/** Milliseconds of generation one step may spend under a real clock when the chunk source generates in this thread. */
const GEN_BUDGET_MS = 2;
const STATS_EVERY = 60 / STATS_PER_SEC;
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Apex trinkets rendered as orbiting 3D crystals around the player in priority order. */
const ORBIT_TRINKETS = ['sovereign_light', 'prism_core', 'house_ward_charm', 'ash_pyre_charm'] as const;
/** Cloak/veil/ward accessories rendered as articulated flowing 3D capes on PlayerView. */
const CAPES = ['prism_blink', 'eclipse_veil', 'house_ward_charm', 'shadow_cloak'] as const;

/** One player as the roster shows it. */
export function playerInfo(p: SimPlayer): PlayerInfo {
  const a = p.inv.armor;
  const w = p.stats.wing?.key;
  let tr: string | undefined, cp: string | undefined;
  for (const k of ORBIT_TRINKETS) if (p.inv.acc.some((s) => s?.k === k)) { tr = k; break; }
  for (const k of CAPES) if (p.inv.acc.some((s) => s?.k === k)) { cp = k; break; }
  const ec = playerEcho(p)?.key;
  return { slot: p.slot, name: p.name, dim: p.dim, held: p.inv.held()?.k ?? '', armor: [a[0]?.k ?? '', a[1]?.k ?? '', a[2]?.k ?? ''], level: p.stats.level, sk: p.stats.sk, bed: p.bed, ...(w ? { wings: w } : {}), ...(tr ? { trinket: tr } : {}), ...(cp ? { cape: cp } : {}), ...(p.mountKey ? { mount: p.mountKey } : {}), ...(ec ? { echo: ec } : {}) };
}
/** What `stats` tells a player of itself. */
function statsOf(sim: Sim, p: SimPlayer): S2COf<'stats'> {
  const st = p.stats;
  return { t: 'stats', level: st.level, xp: st.xp, buffs: [...st.buffs], salveCd: Math.max(0, st.salveCd), recallT: Math.max(0, p.recallT), modes: { ...p.modes }, bed: p.bed, deathAt: p.deathAt, sleeping: p.sleeping, ps: psOf(sim, p) };
}
/** The same with every countdown in whole seconds: a `stats` is due when this changes, not on every tick a timer runs. */
function statsKey(m: S2COf<'stats'>): string {
  let s = `${m.level}|${m.xp}|${Math.ceil(m.salveCd)}|${Math.ceil(m.recallT)}|${m.modes.creative ? 1 : 0}${m.modes.hidden ? 1 : 0}${m.modes.god ? 1 : 0}${m.modes.fly ? 1 : 0}|${m.bed}|${m.deathAt}|${m.sleeping}`;
  for (const [k, t] of m.buffs) s += `|${k}${Math.ceil(t)}`;
  // a state's end is a sim tick, so the key changes only when a state starts, stops, changes stacks or is renewed (2.7)
  for (const [k, v, e] of m.ps) s += `|${k}:${v}:${e}`;
  return s;
}

/** What a player was last told, and what its inventory looked like then. */
interface Told { rev: number; pts: number; attr: number; stats: string; statsAt: number; info: string; awk: string }

export class Sim {
  readonly seed: number;
  /** The world's generator version: what every chunk of it is generated by. */
  readonly gen: number;
  /** The living ground's climate, for whatever the host works out from the seed (where a site stands). */
  readonly climate: Climate;
  readonly realms: [Realm, Realm, Realm];
  /** Active Cleft-Moon Obelisk 3-wave Hardmode gauntlet, if running. */
  breach: SeamBreach | null = null;
  /** Active Crucible Trial / Boss Rush gauntlet, if running. */
  trial: TrialState | null = null;
  /** Active Cleft-Moon Duelist sword-boss encounter, if running. */
  moonsword: MoonswordState | null = null;
  /** Active Tempest-Spear Sovereign boss encounter, if running. */
  tempest: TempestBossState | null = null;
  /** Active Sūrya-Kund Solar Crucible boss encounter, if running. */
  solar: SolarBossState | null = null;
  /** Active Nāga-Śīta Frost-Reign Sovereign boss encounter, if running. */
  frostBoss: FrostBossState | null = null;
  /** Active Kāla-Nāśa Void-Rift Sovereign boss encounter, if running. */
  voidBoss: VoidBossState | null = null;
  /** Active delayed Weapon Resonance Ultimate pulses. */
  ults: PendingUlt[] = [];
  /** Active nighttime Starfall Meteor Shower event, if running. */
  starfall: StarfallState | null = null;
  /** Active Terraria-inspired Dynamic World Event (`blood_eclipse` | `solar_flare` | `astral_convergence`), if running. */
  worldEvent: WorldEventState | null = null;
  /** Every player in memory by record id. Never two SimPlayers for one id. */
  readonly players = new Map<string, SimPlayer>();
  readonly shared: SharedState;
  readonly flags: Set<string>;
  readonly refused = { atk: 0, fire: 0, edit: 0 };
  readonly sink: Sink;
  readonly events: EventSim; readonly npcs: NpcSim; readonly quests: QuestSim; readonly fires: Fires; readonly codex: CodexSim; readonly walkers: WalkerSim;
  /** Step 5's event hub (docs/rpg/DESIGN.md 13): standing, asks and the codex listen on it. */
  readonly hub = new Hub();
  /** Raised by every change to step 5 state that a save holds, shared or a player's, so a solo tab saves it (0.5). */
  rpgRev = 0;
  /** The crew's known cells (10.3). */
  readonly known = new KnownSet();
  readonly elders: ElderSim;
  /** The gates as last told to everyone (10.5). */
  private gatesSent = '';
  /** The host's phase timers, set only while someone reads them. */
  timing: PhaseTimes | null = null;
  /** The next creature id; one counter for all realms. */
  mobId = 1;
  /** Ask the realms for their chunks at the next step instead of at the next whole second: a body was put somewhere. */
  chunkDue = true;
  private live: Realm[] = [];
  private stores: SimChunks[];
  private chunkT = 0;
  private flagAdd: string[] = []; private flagDel: string[] = [];
  private questSent: number; private eventSent = ''; private clockSeen: number;
  private told = new WeakMap<SimPlayer, Told>();
  /** The records of parked players as each batch took them: a parked player leaves memory when its commit resolves unchanged. */
  private taken = new WeakMap<Batch, Map<string, string>>();

  constructor(readonly world: WorldRecord, readonly opt: SimOptions, readonly deps: SimDeps) {
    this.seed = world.seed; this.gen = genOf(world); this.climate = new Climate(world.seed); this.shared = world.state; this.flags = new Set(world.state.flags); this.sink = deps.sink;
    const realm = (d: 0 | 1 | 2): Realm => new Realm(this, d, new SimChunks(d, deps.chunks, deps.edits), deps.store?.(d));
    this.realms = [realm(0), realm(1), realm(2)];
    this.stores = this.realms.map((r) => r.chunks);
    this.events = new EventSim(this); this.npcs = new NpcSim(this); this.quests = new QuestSim(this); this.fires = new Fires(this); this.codex = new CodexSim(this); this.walkers = new WalkerSim(this);
    this.questSent = this.shared.quest; this.eventSent = this.eventKey(); this.clockSeen = this.shared.clock;
    this.elders = new ElderSim(this);
    this.known.fromWire(this.shared.known);
    this.gatesSent = JSON.stringify(gatesWire(this));
    initStanding(this); initAsks(this);
  }

  get tick(): number { return this.shared.tick; }
  set tick(n: number) { this.shared.tick = n; }
  get time(): number { return this.shared.tick * STEP; }

  /** The one random stream of the simulation (mulberry32); its state is saved with the world. */
  readonly rnd = (): number => {
    let t = (this.shared.rnd = (this.shared.rnd + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  isNight(): boolean { return isNight(this.shared.clock); }
  /** Bosses fallen, 0..8. */
  difficulty(): number { let n = 0; for (let i = 1; i <= 8; i++) if (this.flags.has('boss:' + i)) n++; return n; }
  addFlag(f: string): void { if (this.flags.has(f)) return; this.flags.add(f); this.flagAdd.push(f); }
  delFlag(f: string): void { if (this.flags.delete(f)) this.flagDel.push(f); }

  /** The lowest slot no player in memory holds; 0 when all are taken. */
  private freeSlot(): number {
    for (let s = 1; s <= SLOT_MAX; s++) { let used = false; for (const q of this.players.values()) if (!q.parked && q.slot === s) { used = true; break; } if (!used) return s; }
    return 0;
  }
  /** Players that hold a slot: online and lingering. */
  seated(): number { let n = 0; for (const p of this.players.values()) if (!p.parked) n++; return n; }

  /** For an id that is not in `players`. `rec` null = first visit. The player starts in the loading state. */
  join(id: string, name: string, rec: PlayerRecord | null, local: boolean): SimPlayer {
    const body = new PlayerBody(), p = newPlayer(id, this.freeSlot(), name, local, body), ws = this.shared.worldSpawn;
    p.rngSeed = Math.floor(this.rnd() * 4294967296);
    if (rec) {
      p.fresh = false; p.dim = (rec.dim as 0 | 1 | 2) ?? 0;
      p.inv.load(rec.inv); p.stats.load(rec.stats);
      // PlayerStats.load always clears `dead`: a record saved on the death screen comes back dead
      p.stats.dead = p.deadOnJoin = p.stats.hp <= 0;
      body.teleport(rec.pos.x, rec.pos.y, rec.pos.z); body.yaw = rec.pos.yaw; body.pitch = rec.pos.pitch;
      p.bed = rec.bed; p.deathAt = rec.deathAt; p.portalReturn = rec.portalReturn; p.safe = [rec.safe[0], rec.safe[1], rec.safe[2]];
      // a record taken mid-arrival (death screen quit, a crossing cut short) finishes landing after the reload
      p.arriving = rec.arriving as -1 | 0 | 1 | 2; p.pendingBed = rec.pendingBed; p.retCheck = rec.retCheck === true; p.recallT = rec.recallT;
      p.modes = { ...rec.modes }; p.mail = rec.mail;
      if (rec.activeSkills) importActiveSkills(p, rec.activeSkills);
      if (rec.awakening) importAwakening(p, rec.awakening);
    } else {
      body.teleport(ws[0] + 0.5, SEA + 60, ws[1] + 0.5);
      p.arriving = 0;
    }
    const owed = this.shared.owed[id];
    if (owed) {
      if (p.stats.addXp(owed.xp)) p.stats.hp = p.stats.maxHp;
      p.inv.coins += owed.coins; p.inv.touch();
      for (const it of owed.items) p.mail.push(it);
      if (owed.sb) p.stats.sb |= owed.sb & 255;
      delete this.shared.owed[id];
    }
    p.stats.awakening = awakeningBonusesOf(p);
    p.stats.recompute(p.inv);
    p.lastMoveTick = this.tick;
    this.world.names[id] = { name, seen: this.world.names[id]?.seen ?? 0 };
    this.players.set(id, p); this.realms[p.dim].players.push(p);
    this.chunkDue = true;
    this.codex.joined();
    return p;
  }
  /** For a player that is in `players`, lingering, parked or about to be taken over by a new connection: the same
   *  SimPlayer goes through loading again, and its client starts from an empty world. */
  resume(p: SimPlayer): void {
    if (p.parked) { p.parked = false; p.slot = this.freeSlot(); this.realms[p.dim].players.push(p); }
    p.online = true; p.lingerT = 0; p.stalled = false; p.lastMoveTick = this.tick;
    p.loading = true; p.clientReady = false; p.tp = (p.tp + 1) & 255;
    p.deadOnJoin = p.stats.dead;
    this.chunkDue = true;
  }
  /** The connection is gone. 'drop' starts the grace in which the player may come back to where it stood; 'bye' parks it at once. */
  leave(p: SimPlayer, how: 'bye' | 'drop'): void {
    if (p.parked) return;
    if (p.online) {
      p.online = false; p.stalled = false; p.sleeping = false; endDig(this, p);
      if (p.window) endWindow(this, p);
      p.lingerT = Math.max(0, LINGER - (this.tick - p.lastMoveTick) * STEP);
    }
    if (how === 'bye') this.park(p);
  }
  /** The host is stopping: no realm will be suspended and nobody parked, so every owned drop is held for its owner now and
   *  the last save carries it. */
  holdOwned(): void { for (const r of this.realms) mailDrops(this, r, null); }
  /** Out of its realm and off its slot. The player stays in memory until a commit has made its record durable. */
  private park(p: SimPlayer): void {
    const realm = this.realms[p.dim], i = realm.players.indexOf(p);
    for (const m of realm.mobs.list) if (m.active && m.def.ai === 'minion' && m.owner === p.id) realm.mobs.remove(m);
    if (i >= 0) {
      // a world event does not outlive the last player in the Overworld
      if (realm.dim === 0 && realm.players.length === 1 && this.events.active) this.events.end(false);
      if (realm.dim === 0 && realm.players.length === 1 && this.worldEvent) this.worldEvent = stopWorldEvent(this, this.worldEvent, false, true);
      mailDrops(this, realm, p.id);
      realm.players.splice(i, 1);
      if (!realm.players.length) suspendRealm(this, realm);
    }
    this.sink.broadcast({ t: 'pl', del: [p.slot] });
    p.parked = true; p.online = false; p.lingerT = 0; p.slot = 0; p.unsaved = true;
    this.deps.requestSave();
  }

  /** One message of the client bound to `p`, already checked for shape and order. */
  handle(p: SimPlayer, m: C2S): void {
    switch (m.t) {
      case 'ready': if (m.tp === p.tp) p.clientReady = true; break;
      case 'dig': onDig(this, p, m); break;
      case 'edit': onEdit(this, p, m); break;
      case 'use': onUse(this, p, m); break;
      case 'talk': if (onTalk(this, p, m) && p.window?.npc) askTalk(this, p.id, p.window.npc); break;
      case 'walk': walkMsg(this, p, m); break;
      case 'sit': sitMsg(this, p, m); break;
      case 'mark': markMsg(this, p, m); break;
      case 'unmark': unmarkMsg(this, p, m); break;
      case 'travel': travelMsg(this, p, m); break;
      case 'bounty': bountyMsg(this, p, m); break;
      case 'ult': {
        const u = castUltimate(this, p, m.d[0], m.d[1], m.d[2]);
        if (u) this.ults.push(u);
        break;
      }
      case 'mount': {
        if (!m.on || p.stats.dead) { p.mountKey = null; break; }
        const keys: string[] = [];
        for (const s of p.inv.acc) if (s) keys.push(s.k);
        for (const s of p.inv.slots) if (s) keys.push(s.k);
        const best = bestMountIn(keys);
        if (best) {
          p.mountKey = best.key;
          const b = p.body;
          this.realms[p.dim].burst(BURST.puff, b.x, b.y + 0.5, b.z, 14, best.color);
          this.realms[p.dim].sound('mount_summon', 0.85, 1, b.x, b.y + 0.5, b.z);
        } else p.mountKey = null;
        break;
      }
      case 'heavy': {
        const res = triggerHeavyArt(this, p, m.d[0], m.d[1], m.d[2]);
        if (res.ok) {
          gainConcerto(this, p, 22);
          const sp = activeSetProc(p.stats.sets);
          if (sp?.kind === 'crucible_nova' && this.tick >= p.setProcCdTick) {
            const ev = evalCrucibleNova(p.stats.maxHp, p.stats.d.def), b = p.body, realm = this.realms[p.dim], mobs = realm.mobs;
            p.setProcCdTick = this.tick + Math.round(ev.cd * 60);
            for (let i = 0; i < mobs.hi; i++) {
              const q = mobs.list[i];
              if (!q.active || !q.def.hostile) continue;
              const dx = q.x - b.x, dz = q.z - b.z;
              if (Math.hypot(dx, q.y - b.y, dz) <= ev.radius) mobs.hurt(q, ev.dmg, dx || 0.1, dz, ev.knock, false, p, null, 'fire');
            }
            p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + ev.heal);
            p.statsDirty = true;
            realm.burst(BURST.slamRing, b.x, b.y + 0.4, b.z, ev.radius, ev.color);
          } else if (sp?.kind === 'skydancer_air' && !p.grounded) {
            const ev = evalSkydancerAir(true, p.gliding);
            p.wingFuel = Math.min((p.stats.wing?.time ?? 0) + 1.5, p.wingFuel + ev.wingRefillOnKill * 0.5);
          }
        }
        break;
      }
      case 'art': {
        const ares = castActiveSkill(this, p, m.d[0], m.d[1], m.d[2]);
        if (ares.ok) gainConcerto(this, p, 24);
        const sk = getSkillState(p);
        this.sink.emit({ p: p.slot }, ['sks', sk.equipped, sk.learned.length, sk.cd]);
        break;
      }
      case 'artCycle': {
        if (m.key) equipActiveSkill(p, m.key);
        else cycleActiveSkill(p, m.dir);
        const sk = getSkillState(p);
        this.sink.emit({ p: p.slot }, ['sks', sk.equipped, sk.learned.length, sk.cd]);
        this.sink.send(p.slot, { t: 'progress', ...progressWireFor(p) });
        if (sk.equipped) this.sink.emit({ p: p.slot }, ['s', 'click', 0.65, 1.15]);
        break;
      }
      case 'temper': {
        if (p.stats.dead) break;
        // tempering is the bench's work: only with a bench open, and still standing within reach (5.2)
        if (p.window?.mode !== 'bench' || p.window.covered || !resolve(this, p)) break;
        const tres = temperItem(p.inv, m.slot);
        if (tres.ok && tres.tier) {
          p.stats.recompute(p.inv);
          p.invDirty = true; p.statsDirty = true; p.unsaved = true;
          const b = p.body;
          this.realms[p.dim].burst(BURST.puff, b.x, b.y + 1.0, b.z, 18, tres.tier.color);
          this.realms[p.dim].sound('craft', 0.9, 1.15, b.x, b.y + 1.0, b.z);
        }
        break;
      }
      case 'item': onItem(this, p, m); break;
      case 'atk': onAtk(this, p, m); break;
      case 'fire': onFire(this, p, m); break;
      case 'op': onOp(this, p, m); break;
      case 'respawn': respawn(this, p); break;
      case 'chat': { const text = chatLine(m.text); if (text) this.sink.broadcast({ t: 'chat', slot: p.slot, name: p.name, text }); break; }
      case 'cmd': {
        const text = p.local || this.opt.cheats ? cheat(this, p, m.text.replace(/^\//, '')) : tx('cmd:off');
        p.statsDirty = true;
        this.sink.send(p.slot, { t: 'cmdr', id: m.id, text });
        break;
      }
      case 'ping': this.sink.emit({ dim: p.dim }, ['pg', p.slot, m.x, m.y, m.z]); break;
      case 'rtt':
        // a stepped host answers within the step that heard it: the wall-clock round trip says nothing of how far the client
        // is behind, and would put the page's timing into the lead of a shot and the reach of a blow (10.1)
        if (!this.opt.manual) p.rtt = Math.min(m.last, RTT_MAX_MS) / 1000;
        this.sink.send(p.slot, { t: 'rtt', c: m.c, tick: this.tick }); break;
    }
  }
  handleMove(p: SimPlayer, v: DataView): void { handleMove(this, p, v); }

  /** True when the world should advance: always on a server; in solo only while a local player is in play. */
  running(): boolean {
    if (!this.opt.solo) return true;
    for (const p of this.players.values()) if (p.local && active(p)) return true;
    return false;
  }
  /** Chunks: finished generation to the realms, and `max` of them integrated (two while the world stands still behind a
   *  loading screen, one in a step that also runs the world); once a second, or when a body was put somewhere, every realm
   *  with players says which chunks it wants. */
  private chunkStep(max: number): void {
    const manual = this.opt.manual;
    pumpChunks(this.deps.chunks, this.stores, manual ? 2 : Infinity, manual ? Infinity : GEN_BUDGET_MS, max);
    this.chunkT++;
    if (this.chunkT < 60 && !this.chunkDue) return;
    const dt = this.chunkT / 60;
    this.chunkT = 0; this.chunkDue = false;
    for (const r of this.realms) if (r.players.length) r.chunks.update(r.players, dt);
  }
  /** Chunk loading and arrivals only: loading players whose client is ready are landed and put in play. Nothing else moves. */
  prepare(): void { this.load(2); }
  private load(chunks: number): void {
    this.chunkStep(chunks);
    for (const p of this.players.values()) arrive(this, p);
  }
  /** Exactly one STEP. */
  step(): void {
    const dt = STEP, s = this.shared, live = this.live, tm = this.timing;
    let t = tm ? tm.now() : 0;
    s.tick++;
    this.load(1);
    if (tm) t = tm.lap(PH.chunks, t);
    const second = s.tick % 60 === 0;
    for (const p of this.players.values()) {
      if (p.parked) continue;
      if (!p.online) { if ((p.lingerT -= dt) <= 0) this.park(p); continue; }
      checkStall(this, p);
      if (!active(p)) continue;
      tickCredits(p, dt);
      tickPlayer(this, p, dt);
      tickUpdraft(this, p, dt);
      tickEmbedded(this, p);
      if (second && p.window) revalidate(this, p);
    }
    if (tm) t = tm.lap(PH.players, t);
    live.length = 0;
    for (const r of this.realms) if (r.players.length) live.push(r);
    for (const r of live) r.tick(dt);
    if (tm) t = tm.now();
    // a crossing moves its player to another realm: every realm above has had its tick by now
    for (const p of this.players.values()) if (active(p)) tickPortal(this, p, dt);
    for (const r of live) r.fluids.tick(dt);
    this.events.tick(dt); this.npcs.tick(dt); this.quests.tick(dt);
    s.clock += dt / DAY_LENGTH;
    if (this.tick % 60 === 0) tickSleep(this);
    if (this.tick % 60 === 30) tickSites(this);
    if (this.tick % 60 === 45) this.fires.tick();
    if (this.tick % 60 === 15) this.codex.tick();
    if (this.tick % 60 === 50) this.walkers.tick();
    // step 5's once-a-second jobs, each on its own tick (docs/rpg/DESIGN.md 0.5)
    if (this.tick % 60 === 5) statesSweep(this);
    if (this.tick % 60 === 10) arenaTick(this);
    if (this.trial) this.trial = tickTrial(this, this.trial, dt);
    if (this.moonsword) this.moonsword = tickMoonsword(this, this.moonsword, dt);
    if (this.tempest) this.tempest = tickTempestBoss(this, this.tempest, dt);
    if (this.solar) this.solar = tickSolarBoss(this, this.solar, dt);
    if (this.frostBoss) this.frostBoss = tickFrostBoss(this, this.frostBoss, dt);
    if (this.voidBoss) this.voidBoss = tickVoidBoss(this, this.voidBoss, dt);
    if (this.tick % 30 === 12) {
      for (const p of this.players.values()) {
        if (!active(p)) continue;
        const newly = tickAwakening(this, p);
        if (newly.length > 0) {
          p.stats.awakening = awakeningBonusesOf(p);
          p.stats.recompute(p.inv);
        }
      }
    }
    if (this.ults.length) tickUltimates(this, this.ults, dt);
    tickHeavyArts(this, dt);
    tickActiveSkills(this, dt);
    tickSynergy(this, dt);
    tickWarband(this, dt);
    tickSentryTotems(this, dt);
    if (this.starfall) this.starfall = tickStarfall(this, this.starfall, dt);
    else if (this.tick % 60 === 48) this.starfall = maybeAutoStarfall(this, this.starfall);
    if (this.worldEvent) this.worldEvent = tickWorldEvent(this, this.worldEvent, dt);
    else if (this.tick % 60 === 52) this.worldEvent = maybeAutoWorldEvent(this, this.worldEvent);
    if (this.tick % 6 === 3) { mineTick(this); haloTick(this, dt * 6); breachTick(this, dt * 6); echoTick(this, dt * 6); }
    this.elders.prefetch();
    if (this.tick % 60 === 20) this.elders.tick();
    if (this.tick % 60 === 25) { standingTick(this); asksTick(this); }
    if (this.tick % 60 === 28) tickTownProgression(this);
    if (this.tick % 60 === 35) knownTick(this);
    if (this.tick % 60 === 40) stonesTick(this);
    if (this.tick % 60 === 55) storesTick(this);
    this.codex.step();
    if (tm) t = tm.lap(PH.world, t);
    this.replicate(dt);
    if (tm) tm.lap(PH.fxstate, t);
  }
  online(): number { let n = 0; for (const p of this.players.values()) if (p.online) n++; return n; }

  private eventKey(): string { const e = this.shared.events; return `${e.a}|${e.k}|${e.g}`; }
  /** What changed this step and a client mirrors: each player's inventory, open container and stats, then the shared state. */
  private replicate(dt: number): void {
    const s = this.shared, sink = this.sink, tick = s.tick;
    let online = 0;
    for (const p of this.players.values()) {
      if (!p.online) continue;
      online++;
      let t = this.told.get(p);
      if (!t) this.told.set(p, (t = { rev: -1, pts: -1, attr: -1, stats: '', statsAt: -1e9, info: '', awk: '' }));
      const st = p.stats, a = st.attr, attr = a.str + a.agi * 101 + a.vit * 10201 + a.arc * 1030301;
      // a pickup, a kill's coins, a level gained: the inventory changed without a message of the player's
      if (p.inv.rev !== t.rev || st.points !== t.pts || attr !== t.attr) { t.rev = p.inv.rev; t.pts = st.points; t.attr = attr; p.invDirty = true; }
      if (tick % FORGE_EVERY === 0 && p.window && p.window.mode === 'forge' && !p.window.covered) p.invDirty = true;
      if (p.invDirty) { const m = stOf(this, p); if (m) sink.send(p.slot, m); }
      if (p.statsDirty || (tick + p.slot) % STATS_EVERY === 0) {
        const m = statsOf(this, p), k = statsKey(m);
        if (k !== t.stats && (p.statsDirty || tick - t.statsAt >= STATS_EVERY)) { t.stats = k; t.statsAt = tick; sink.send(p.slot, m); }
        p.statsDirty = false;
      }
      if (tick % 30 === 12 || t.awk === '') {
        const awkSt = getAwakeningState(p), skSt = getSkillState(p);
        const nxt = nextMilestoneFor(this, p)?.key ?? '';
        const ak = `${awkSt.act}|${awkSt.completed.length}|${awkSt.reactions}|${awkSt.intros}|${skSt.learned.length}|${skSt.equipped}|${nxt}`;
        if (ak !== t.awk) {
          t.awk = ak;
          sink.emit({ p: p.slot }, ['awk', awkSt.act, awkSt.completed.length, AWAKENING_MILESTONES.length, nxt]);
          sink.send(p.slot, { t: 'progress', ...progressWireFor(p) });
        }
      }
    }
    if (online > 1) {
      for (const p of this.players.values()) {
        if (!p.online || (tick + p.slot) % STATS_EVERY !== 0) continue;
        const t = this.told.get(p)!, info = playerInfo(p), k = JSON.stringify(info);
        if (k !== t.info) { t.info = k; sink.broadcast({ t: 'pl', upd: [info] }); }
      }
    }
    // a seated player who is not online is left out, which is how the others learn that its link is gone
    if (tick % WHERE_EVERY === 0 && online > 0 && this.seated() > 1) {
      const l: number[] = [];
      for (const p of this.players.values()) if (p.online) l.push(p.slot, p.dim, Math.round(p.body.x), Math.round(p.body.z));
      sink.broadcast({ t: 'where', l });
    }
    marksSeats(this);
    if (tick % 60 === 0) { const g = JSON.stringify(gatesWire(this)); if (g !== this.gatesSent) { this.gatesSent = g; sink.broadcast({ t: 'gates', l: gatesWire(this) }); } }
    if (this.flagAdd.length || this.flagDel.length) { sink.broadcast({ t: 'flags', add: this.flagAdd, del: this.flagDel }); this.flagAdd = []; this.flagDel = []; }
    if (s.quest !== this.questSent) { this.questSent = s.quest; sink.broadcast({ t: 'quest', index: s.quest }); }
    const ek = this.eventKey();
    if (ek !== this.eventSent) { this.eventSent = ek; sink.broadcast({ t: 'event', a: s.events.a, k: s.events.k, g: s.events.g }); }
    // the clock moved by more than its own step: sleep, or a command
    if (tick % TIME_EVERY === 0 || Math.abs(s.clock - this.clockSeen - dt / DAY_LENGTH) > 1e-9) sink.broadcast({ t: 'time', clock: s.clock, tick });
    this.clockSeen = s.clock;
  }
  /** The first `stats` of a connection: whatever was told before does not count. */
  statsNow(p: SimPlayer): S2COf<'stats'> {
    const m = statsOf(this, p), t = this.told.get(p);
    if (t) { t.stats = statsKey(m); t.statsAt = this.tick; t.info = ''; t.awk = ''; }
    else this.told.set(p, { rev: -1, pts: -1, attr: -1, stats: statsKey(m), statsAt: this.tick, info: '', awk: '' });
    return m;
  }

  /** The shared state as a save holds it, detached from the live objects. */
  exportShared(): SharedState {
    const s = this.shared;
    return { ...s, flags: [...this.flags], events: { ...s.events }, homes: s.homes.map((h) => ({ ...h })), worldSpawn: [s.worldSpawn[0], s.worldSpawn[1]],
      gates: s.gates.map((g) => ({ ...g })), summons: s.summons.map((q) => ({ ...q })), owed: plain(s.owed), ...(s.kills ? { kills: { ...s.kills } } : {}), ...(s.march ? { march: [...s.march] } : {}), ...(s.pylons ? { pylons: s.pylons.map((q) => [...q] as [number, number, number, number]) } : {}), ...(s.pedestals ? { pedestals: s.pedestals.map((q) => [...q] as [number, number, number, number, string]) } : {}), ...(s.ziplines ? { ziplines: s.ziplines.map((q) => [...q] as ZiplinePost) } : {}), ...exportRpg(s) };
  }
  /** Every record that may have changed, as copies taken at this instant: the world, every player in memory, and the edit
   *  maps touched since the last call (`all`: every edit map in memory). `now` is the wall time the records are stamped with. */
  takeDirty(all = false, now = 0): Batch {
    const w = this.world, parked = new Map<string, string>();
    if (now) w.played = now;
    const players: PlayerRecord[] = [];
    for (const p of this.players.values()) {
      if (!p.parked && now) w.names[p.id] = { name: p.name, seen: now };
      const rec = plain(toRecord(p, w.names[p.id]?.seen ?? now));
      if (p.parked) parked.set(p.id, JSON.stringify(rec));
      players.push(rec);
    }
    const batch: Batch = { world: plain({ ...w, format: formatOf(this.gen), state: this.exportShared() }), players, chunks: this.deps.edits.take(all) };
    this.taken.set(batch, parked);
    return batch;
  }
  /** The commit of `batch` ended. ok: what it held is durable unless it changed again since, and a parked player whose
   *  record is as the batch took it leaves memory. Not ok: every record of the batch is taken again by the next save. */
  committed(batch: Batch, ok: boolean): void {
    this.deps.edits.committed(batch.chunks, ok);
    if (!ok) return;
    const parked = this.taken.get(batch);
    if (parked) for (const [id, json] of parked) {
      const p = this.players.get(id);
      if (p && p.parked && JSON.stringify(plain(toRecord(p, this.world.names[id]?.seen ?? 0))) === json) { p.unsaved = false; this.players.delete(id); }
    }
  }
}
