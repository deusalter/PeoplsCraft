// The event hub of step 5 (docs/rpg/DESIGN.md 13): the shared files say what happened by name, and standing, asks and the
// codex listen. Nothing is sent or saved through it.
export type HubEvent =
  /** A player paid for a kill: (player, or the record id of one not in memory who is owed it, creature def). */
  | 'paid'
  /** An older animal killed, after every share of it was paid (`ElderSim.killedAt`): (site key, creature key). */
  | 'elderKilled'
  /** A guest bed broken from under its townsperson (`NpcSim.removeBed`): (npc key). */
  | 'bedLost'
  /** A burned kill (2.3): (creature, player who struck last or null). */
  | 'burnedKill'
  /** Coins spent at a townsperson's shop: (player, coins). */
  | 'buy'
  /** The first kill of one of the eight: (n). */
  | 'firstKill'
  /** A householder moved in (not the Deserter): (npc key). */
  | 'housed'
  /** A world event ended (`EventSim.end`): (kind, won). */
  | 'eventEnd'
  /** A block broken: (player, or null for a fire's walker, block id, x, y, z, and from a player's break the keys that dropped). */
  | 'broke'
  /** A gate shut, its frame broken (`collapseGate`): (player who broke it, 1 a Hollow Gate or 2 an Island Gate). */
  | 'gateShut'
  /** Bait laid at an altar: (player, n). */
  | 'bait'
  /** Items dropped near a point: (player, item). */
  | 'dropped'
  /** Fuel a fire took in from a player's throw (`fuelDropped`, 6.2): (player, count). */
  | 'fueled'
  /** `use` with an empty hand on a block that takes it (an altar, a `brood_nest`): (player, use, x, y, z). */
  | 'bareUse'
  /** A store chest opened by anyone for the first time (docs/rpg/DESIGN.md 9.5, the asks' `stores.opened`): (player, x, y, z). */
  | 'storeOpened'
  /** A blow on one of a fire's people (6.3 `fireStruck`): (player, camp). */
  | 'fireStruck'
  /** A night decided unsupplied at dusk (7.2), sent by `src/sim/turn.ts`: (housed householders). */
  | 'unsupplied'
  /** A householder on the road held a night with a player within 64 strides of its hearth at first light (6.2): (walker). */
  | 'walkerSeen'
  /** An ask met inside an op's step (docs/rpg/DESIGN.md 5.5): (player, asker index). */
  | 'askPaid'
  /** Section 11's four moves of standing: (count). */
  | 'stoneHeld' | 'stoneDark' | 'spentLeft' | 'sitterLost';
type Fn = (...args: any[]) => void;

export class Hub {
  private readonly l = new Map<HubEvent, Fn[]>();
  on(name: HubEvent, fn: Fn): void { let a = this.l.get(name); if (!a) this.l.set(name, (a = [])); a.push(fn); }
  emit(name: HubEvent, ...args: unknown[]): void { const a = this.l.get(name); if (a) for (const fn of a) fn(...args); }
}
