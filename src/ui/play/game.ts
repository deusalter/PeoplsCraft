// The narrow face of the game that every play screen reads and sends through (docs/ui/WIRING.md 1.6). `Game` implements
// it; nothing under src/ui/play imports src/game.ts.
import type { Item } from '../../data/items';
import type { NpcDef } from '../../data/npcs';
import type { EntityStore } from '../../client/entities';
import type { InvClient } from '../../client/invclient';
import type { RpgMirror } from '../../client/rpg';
import type { Social } from '../../client/social';
import type { Session } from '../../client/session';
import type { EventWire } from '../../net/protocol';
import type { Player } from '../../player/player';
import type { Icons } from '../../render/icons';
import type { Inventory } from '../../sim/inventory';
import type { PlayerStats } from '../../sim/stats';
import type { Climate } from '../../world/gen/climate';
import type { MapModel } from '../models/map';
import type { QuestView } from '../questView';

export interface PlayGame {
  readonly inv: Inventory;
  readonly stats: PlayerStats;
  readonly invc: InvClient;
  readonly session: Session;
  readonly rpg: RpgMirror;
  readonly quests: QuestView;
  readonly flags: ReadonlySet<string>;
  readonly ents: EntityStore;
  readonly player: Player;
  readonly icons: Icons;
  readonly clock: number;
  /** Whether the host says a small feeder of the player's own is out: a fire refuses its walk then. */
  readonly feeder: boolean;
  readonly dim: number;
  /** Where the world was first come into, x and z: where Travel takes one with no bed. */
  readonly worldSpawn: readonly [number, number];
  readonly event: EventWire;
  readonly seed: number;
  readonly gen: number;
  readonly climate: Climate;
  readonly sold: readonly { id: number; it: Item; price: number }[];
  readonly ready: boolean;
  readonly input: { locked: boolean; uiMode: boolean; unlock(): void; lock(): Promise<boolean> };
  readonly menu: { readonly open: boolean; readonly dead: boolean; pause(): void; escape(): void };
  readonly world: { getBlock(x: number, y: number, z: number): number };
  readonly audio: { play(name: string, vol?: number, rate?: number): void };
  /** Who else is here, what was said, where they pointed. */
  readonly social: Social;
  mapInput(tab: 0 | 1 | 2 | string, scale: 8 | 4 | 2): MapModel;
  toast(text: string, css?: string): void;
  /** A / command, as chat sends it. */
  cmd(line: string): Promise<string>;
  /** The townsperson or fire a shop window opens for. */
  npc(key: string): NpcDef | undefined;
}
