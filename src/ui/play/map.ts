// uilint: pending crew
// The world map (lane C, docs/ui/WIRING.md 2.1, 3.9). A stub: the export name and signature are final; the body still
// opens the old web map.
import { closeMap, openMap } from '../mapView';
import type { PlayGame } from './game';
import type { PlayWindow } from './host';

export function mapWindow(g: PlayGame, close: () => void): PlayWindow {
  let open = false;
  return {
    name: 'map', web: true,
    build: () => ({ x: 0, y: 0, w: 0, h: 0 }), rev: () => 0,
    opened: () => {
      open = true;
      openMap(document.getElementById('ui')!, {
        model: (tab, scale) => g.mapInput(tab, scale),
        mark: (d, x, z, i) => g.session.send({ t: 'mark', d, x, z, i }), unmark: (id) => g.session.send({ t: 'unmark', id }),
        travel: () => g.session.send({ t: 'travel' }),
        closed: () => { if (open) { open = false; close(); } },
      });
    },
    key: (e) => { if (e.code === 'KeyM') { close(); return true; } return e.code !== 'Escape'; },
    closed: () => { if (open) { open = false; closeMap(); } },
  };
}
