// Side effects leave the simulation as events: one tuple per sound, burst, banner or mark. The sim
// never touches audio, particles or the HUD, and never loops over particles; whoever implements
// Sink decides who hears what.
import type { S2C } from '../net/protocol';

export type Fx =
  /** audio.play(name, vol, pitch, at) */
  | ['s', string, number, number, number?, number?, number?]
  /** Particle burst: kind (BURST), position, and two numbers the kind gives meaning to. */
  | ['p', number, number, number, number, number, number]
  /** Floating text: position, text, colour, big. */
  | ['f', number, number, number, string, string, boolean]
  /** Toast: text, colour ('' for the default). */
  | ['t', string, string]
  /** Banner: title, sub, colour. */
  | ['n', string, string, string]
  /** Camera shake, already scaled for the recipient. */
  | ['k', number]
  /** Crosshair hit mark, to the attacker. */
  | ['h', boolean]
  /** Pickup line, to the picker: item key, count, total now held. */
  | ['u', string, number, number]
  /** A projectile as it is now: id, kind (index into PROJ_KEYS), position, velocity, seconds of life left, flags
   *  (bit 0: fired by a player), and the `seq` of the `fire` that caused it (for the shooter alone, else 0). */
  | ['ps', number, number, number, number, number, number, number, number, number, number, number, number?]
  /** Projectile ended: id, where, how (0 expired or withdrawn, 1 terrain, 2 hit). */
  | ['pe', number, number, number, number, number]
  /** A drop as it is now: id, item key, count, modifier ('' for none), position, velocity, seconds until it can be picked up. */
  | ['da', number, string, number, string, number, number, number, number, number, number, number]
  /** Drop count changed: id, count. */
  | ['dn', number, number]
  /** Drop gone: id, and the slot of the player who picked it up (0: expired, replaced or out of interest). */
  | ['dd', number, number]
  /** Creature removed: id, how (0 despawned, 1 killed, 2 boss withdrew). */
  | ['md', number, number]
  /** Rain marks of boss `id`: x, z and seconds until the strike, repeated. */
  | ['mk', number, ...number[]]
  /** Another player started or stopped digging a block: slot, on, cell. */
  | ['dg', number, boolean, number, number, number]
  /** Ping: slot, position. */
  | ['pg', number, number, number, number]
  /** A creature says a line over its head: its id, the key of the lines (people.json) and a number that picks one. */
  | ['sy', number, string, number]
  /** A creature's states changed (docs/rpg/DESIGN.md 2.7): its id and the mask of MSTATES bits. */
  | ['ms', number, number]
  /** A block loosened (`c6a`): its cell and seconds until it sets again. */
  | ['lb', number, number, number, number]
  /** A creature marked by a Spotter's hit (`r6b`): its id and seconds. */
  | ['sp', number, number]
  /** Domain-Shift cutscene trigger or dissolve: on (1 start, 0 end), origin x/y/z, facing yaw, optional max active seconds. */
  | ['dm', number, number, number, number, number, number?]
  /** Relic Pedestal showcase update: cell x/y/z and mounted item key ('' to clear). */
  | ['pd', number, number, number, string]
  /** Cleft-Moon Duelist 3D sword-boss sync: mobId (0 hides), phase, atkState, x, y, z, yaw, hp, maxHp. */
  | ['msw', number, number, number, number, number, number, number, number, number]
  /** Weapon Resonance Ultimate VFX broadcast: kind (0..3), x, y, z, dirX, dirZ, colorHex, casterSlot. */
  | ['ult', number, number, number, number, number, number, number, number?]
  /** Local player Resonance Ultimate charge sync (0..100). */
  | ['res', number]
  /** Starfall Meteor Shower event: kind (0 end, 1 start, 2 star streak, 3 meteorite crash), x, y, z, big (0|1). */
  | ['sf', number, number, number, number, number]
  /** Sky-Cable Zipline Post placed (1) or broken (0): on, x, y, z. */
  | ['zl', number, number, number, number]
  /** Trigger local Sky-Cable Zipline ride from A(ax,ay,az) to B(bx,by,bz). */
  | ['zr', number, number, number, number, number, number]
  /** Signature Heavy Weapon Attack 3D HDR VFX: kind, x, y, z, dx, dy, dz, colorHex, scale. */
  | ['hart', string, number, number, number, number, number, number, number, number]
  /** Discoverable Active Skill 3D HDR VFX: skillKey, x, y, z, dx, dy, dz, colorHex. */
  | ['art', string, number, number, number, number, number, number, number]
  /** Local player Active Skill HUD sync: equippedSkillKey, learnedCount, cdSeconds. */
  | ['sks', string, number, number]
  /** Tempest Sovereign 3D boss sync: mobId (0 hides), phase, atkState, x, y, z, yaw, hp, maxHp. */
  | ['tmp', number, number, number, number, number, number, number, number, number]
  /** Sūrya-Kund Solar Crucible 3D boss sync: mobId (0 hides), phase, atkState, x, y, z, yaw, hp, maxHp. */
  | ['sol', number, number, number, number, number, number, number, number, number]
  /** Nāga-Śīta Frost-Reign Sovereign 3D boss sync: mobId (0 hides), phase, atkState, x, y, z, yaw, hp, maxHp. */
  | ['frs', number, number, number, number, number, number, number, number, number]
  /** Kāla-Nāśa Void-Rift Sovereign 3D boss sync: mobId (0 hides), phase, atkState, x, y, z, yaw, hp, maxHp. */
  | ['vdb', number, number, number, number, number, number, number, number, number]
  /** Cross-Weapon Elemental Reaction 3D shader VFX: reactionKind, x, y, z, colorHex. */
  | ['rxn', string, number, number, number, number]
  /** WuWa Quick-Swap Intro Strike 3D shader VFX: style, x, y, z, dx, dy, dz, colorHex. */
  | ['intro', string, number, number, number, number, number, number, number]
  /** Local player Concerto Swap Gauge sync (0..100). */
  | ['cnc', number]
  /** Local player 4-Act Awakening Guide sync: act (1..4), completedCount, totalCount, nextMilestoneKey ('' if all done). */
  | ['awk', number, number, number, string]
  /** Refractor Prism-Beam Focus laser segment: ax, ay, az, bx, by, bz, colorHex, bounces. */
  | ['pbm', number, number, number, number, number, number, number, number]
  /** Deployable Sentry Totem spawn/update/remove: id, x, y, z, colorHex (0 removes). */
  | ['snt', number, number, number, number, number]
  /** Wing Altitude-Scaled Meteor Dive-Slam shockwave: x, y, z, radius, dropHeight, colorHex. */
  | ['dm_dive', number, number, number, number, number, number]
  /** Crucible Trial / Boss Rush 3D gate & arena ring sync: state (0 end, 1 active, 2 wave burst, 3 clear burst), tierIdx (0..4), wave, totalWaves, x, y, z, radius, modMask, colorHex. */
  | ['trl', number, number, number, number, number, number, number, number, number, number]
  /** Dynamic World Event 3D sky & atmosphere sync: eventId ('' ends), progress (0..1), anchor x, y, z, colorHex. */
  | ['wev', string, number, number, number, number, number];

/** Who an event is for. The host resolves it against its connections.
 *  `ps`, `pe`, `da`, `dn` and `dd` are not culled by the scope's reach: of the connections a scope names, the host tells
 *  those whose interest set holds, or now takes in, the projectile or drop. */
export type Scope =
  /** One player slot. */
  | { p: number }
  /** Players of a realm within `r` of a point, optionally except one slot. */
  | { dim: number; x: number; y: number; z: number; r: number; not?: number }
  /** Everyone in a realm, optionally except one slot. */
  | { dim: number; not?: number }
  | { all: true };

export interface Sink {
  /** Side effects, to whoever the scope covers: batched per connection and flushed every tick as one `fx` message. */
  emit(to: Scope, ev: Fx): void;
  /** Reliable state for one player slot (`st`, `stats`, `tp`, `hurt`, `dead`, `open`, `rej`, `cmdr`). */
  send(slot: number, m: S2C): void;
  /** Reliable state for everyone (`flags`, `quest`, `time`, `event`, `pl`, `chat`). */
  broadcast(m: S2C): void;
}

/** Burst kinds of the `p` event. The client owns the loops; `a` and `c` are the two free numbers. */
export const BURST = {
  /** a: block id */
  block: 1,
  /** a: index into MOB_LIST */
  mobHit: 2,
  /** a: count, c: colour */
  puff: 3,
  /** a: index into MOB_LIST */
  bossSummon: 4,
  /** a: index into MOB_LIST */
  bossDeath: 5,
  /** a: index into MOB_LIST */
  bossPhase: 6,
  /** a: radius */
  slamRing: 7,
  eruption: 8,
  /** a: body height */
  teleport: 9,
  /** a: half-width */
  footfall: 10,
  forgeSmoke: 11,
  /** A creature called up by a boss: a: colour */
  summoned: 12,
} as const;

/** Ranges the positional scopes use (blocks). A forge's smoke is told to players within the last. */
export const SOUND_R = 40, BURST_R = 64, FLOAT_R = 32, SMOKE_R = 16;
