// The event hub of step 5 (docs/rpg/DESIGN.md 13): the shared files say what happened by name, and standing, asks and the
// codex listen. Nothing is sent or saved through it.
export type HubEvent =
  /** A player paid for a kill: (player, creature def). */
  | 'paid'
  /** A burned kill (2.3): (creature, player who struck last or null). */
  | 'burnedKill'
  /** Coins spent at a townsperson's shop: (player, coins). */
  | 'buy'
  /** The first kill of one of the eight: (n). */
  | 'firstKill'
  /** A householder moved in (not the Deserter): (npc key). */
  | 'housed'
  /** A world event ended: (kind, won). */
  | 'eventEnd'
  /** A block broken by a player: (player, block id, x, y, z). */
  | 'broke'
  /** A gate shut: (). */
  | 'gateShut'
  /** Bait laid at an altar: (player, n). */
  | 'bait'
  /** Items dropped near a point: (player, item). */
  | 'dropped'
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
