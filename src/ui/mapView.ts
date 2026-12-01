// The map (docs/rpg/DESIGN.md 10.9), opened with M. Part 9 draws it; until then M opens nothing.
import type { MapModel } from './models/map';

/** Open the map over the game; false while there is no map to open. */
export function openMap(_root: HTMLElement, _m: () => MapModel): boolean { return false; }
