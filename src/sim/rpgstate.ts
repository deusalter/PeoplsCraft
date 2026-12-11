// Step 5's shared state as the host holds, saves and tells it (docs/rpg/DESIGN.md 0.3, 0.5): the optional fields of
// `SharedState`, their copies for a save, and what `welcome` carries. Every field is absent in a world saved before
// step 5 and read with its default.
import type { Item } from '../data/items';
import type { GateWire, LandmarkWire, MarkWire, PylonWire, RpgWelcome, SeamVeinWire, StoneWire, StoreWire } from '../net/protocol';
import { asksWire } from './asks';
import { heldWire } from './stones';
import type { Sim } from './sim';

/** One open ask (5.4). */
/** `st`: 0 open, 1 met, 2 lapsed, 3 met with nobody paid yet (src/data/asks.ts). */
export interface Ask { a: string; t: number; n: number; c: number; st: number; dim: number; x: number; y: number; z: number; item?: string; day: number; by?: string[]; got?: number }
/** A sitter seated tonight, and a stone held tonight (11.4). `pack`: the last pack index added to the counts; `out`: the draw
 *  bodies standing, by road. */
export interface Sit { npc: string; n: number; x: number; y: number; z: number }
export interface Held { n: number; x: number; y: number; z: number; k: number; H: number; npc: string; roads: number[]; pending: number[]; start: number; kills: Record<string, number>; pack?: number; out?: number[] }
/** One repeatable Bounty Board slot persisted in SharedState. `state`: 0 offered, 1 accepted, 2 ready, 3 claimed. */
export interface BountyEntry { id: string; state: number; prog: number; day: number }
export interface RpgShared {
  standing?: { h: number; s: number; hc: number };
  fireFuel?: { day: number; n: number; s: number; dealt: boolean };
  fireStruck?: Record<string, number>;
  fireWalk?: Record<string, Record<string, number>>;
  altar2At?: number;
  asks?: Ask[];
  askN?: Record<string, number>;
  night?: { day: number; uns: boolean; overrun: number[]; sit?: Sit[]; held?: Held[]; dusk?: boolean };
  spent?: { n: number; x: number; y: number; z: number; day: number }[];
  stones?: Record<number, { g: number; held: number; killed: number }>;
  elders?: Record<string, number>;
  stores?: Record<string, { r: number; o: 0 | 1; f?: number }>;
  known?: [Record<string, string>, Record<string, string>, Record<string, string>];
  marks?: { id: number; by: string; d: number; x: number; z: number; i: number }[];
  /** Repeatable Town Bounty Board entries & last refresh day. */
  bounties?: BountyEntry[];
  bountyDay?: number;
  /** Discovered biome landmarks across realms. */
  landmarks?: LandmarkWire[];
  /** Recorded Era-II Turning Seam Vein world coordinates in Overworld. */
  seamVeins?: SeamVeinWire[];
  /** Highest computed Living Town Rank (1..5) and daily free waystone charges remaining per player. */
  townRank?: number;
  townFreeCharges?: Record<string, number>;
  townChargeDay?: number;
}
/** The step 5 keys of `SharedState`, in the order a save writes them. */
export const RPG_KEYS = ['standing', 'fireFuel', 'fireStruck', 'fireWalk', 'altar2At', 'asks', 'askN', 'night', 'spent', 'stones', 'elders', 'stores', 'known', 'marks', 'bounties', 'bountyDay', 'landmarks', 'seamVeins', 'townRank', 'townFreeCharges', 'townChargeDay'] as const;

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
/** Detached copies of the step 5 fields that are present, for `exportShared`. */
export function exportRpg(s: RpgShared): RpgShared {
  const o: Record<string, unknown> = {};
  for (const k of RPG_KEYS) if (s[k] !== undefined) o[k] = plain(s[k]);
  return o as RpgShared;
}
/** The step 5 state as the harness answer `/shared` gives it, every field with its default. */
export function sharedView(s: RpgShared): Required<Pick<RpgShared, 'standing' | 'asks' | 'askN' | 'stones' | 'elders' | 'stores' | 'marks' | 'spent'>> & RpgShared {
  return {
    standing: s.standing ?? { h: 0, s: 0, hc: 0 }, fireFuel: s.fireFuel, fireStruck: s.fireStruck ?? {}, fireWalk: s.fireWalk ?? {}, altar2At: s.altar2At,
    asks: s.asks ?? [], askN: s.askN ?? {}, night: s.night, spent: s.spent ?? [], stones: s.stones ?? {}, elders: s.elders ?? {}, stores: s.stores ?? {},
    known: s.known ?? [{}, {}, {}], marks: s.marks ?? [],
  };
}
/** The crew's marks as they travel: the setter by slot, 0 when not online (10.5). */
export function marksWire(sim: Sim): MarkWire[] {
  return (sim.shared.marks ?? []).map((m) => [m.id, m.d, m.x, m.z, m.i, sim.players.get(m.by)?.online ? sim.players.get(m.by)!.slot : 0]);
}
export const gatesWire = (sim: Sim): GateWire[] => sim.shared.gates.map((g) => [g.kind, g.dim, g.x, g.y, g.z]);
export const storesWire = (sim: Sim): StoreWire[] => Object.entries(sim.shared.stores ?? {}).map(([k, v]) => [k, v.r, v.o]);
export const stonesWire = (sim: Sim): StoneWire[] => Object.entries(sim.shared.stones ?? {}).map(([n, v]) => [+n, v.g]);
export const pylonsWire = (sim: Sim): PylonWire[] => (sim.shared.pylons ?? []).map(([d, x, y, z]) => [d, x, y, z]);
export const landmarksWire = (sim: Sim): LandmarkWire[] => (sim.shared.landmarks ?? []).map(([k, d, x, z]) => [k, d, x, z]);
export const seamVeinsWire = (sim: Sim): SeamVeinWire[] => (sim.shared.seamVeins ?? []).map(([x, z]) => [x, z]);
/** What `welcome` carries of step 5 (0.7). */
export function rpgWelcome(sim: Sim): RpgWelcome {
  const s = sim.shared, st = s.standing ?? { h: 0, s: 0 };
  return {
    standing: { h: st.h, s: st.s }, asks: asksWire(sim), known: s.known ?? [{}, {}, {}], marks: marksWire(sim), gates: gatesWire(sim),
    stores: storesWire(sim), elders: Object.entries(s.elders ?? {}), held: heldWire(sim), stones: stonesWire(sim),
    pylons: pylonsWire(sim), landmarks: landmarksWire(sim), seamVeins: seamVeinsWire(sim),
  };
}
/** Owed pay of a player who earned it away (contract 1.1 rule 3): the shape `shared.owed` holds. */
export type Owed = { xp: number; coins: number; items: Item[]; sb?: number };
