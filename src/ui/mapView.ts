// The map (docs/rpg/DESIGN.md 10.9), opened with M. Part 9 draws it; until then M opens nothing.
import type { MapModel } from './models/map';

/** What the map asks of the game: its model for a tab and scale, and the three messages it sends (10.5). */
export interface MapHost {
  model(tab: 0 | 1 | 2 | string, scale: 8 | 4 | 2): MapModel;
  mark(d: number, x: number, z: number, i: number): void;
  unmark(id: number): void;
  travel(): void;
}
/** Open the map over the game; false while there is no map to open. */
export function openMap(_root: HTMLElement, _host: MapHost): boolean { return false; }
