// The title (section 6, Title): the mark and four doors. On the ground tile in the mock; in the game over the picture of
// the ground cut through at night, the mark in its sky and the doors in the cut-away earth under its turf.
import type { Node, Screen, Ui } from '../../node';
import { button } from '../../parts/button';
import { titleMark } from '../../parts/keycap';
import { groundMenu, line, menuOrigin } from '../../parts/menu';
import { firstFocus } from '../books-common';
import { centreX } from '../../font/measure';
import { wrap } from '../../font/wrap';

export interface TitleWords { worlds: string; join: string; settings: string; controls: string; /** Join's pair, beside it on its row. */ host?: string }

/** A picture the title stands over, filling the screen, and where it wants the mark and the doors. */
export interface TitleBehind {
  /** Paints the whole screen, in units from its top left. */
  paint(s: Parameters<NonNullable<Node['paint']>>[0], ui: Ui, t: number): void;
  /** The mark's top and the first door's top, in the units of the menus' block of 240. */
  markY: number;
  doorsY: number;
}

export interface TitleView {
  words: TitleWords;
  build: string;
  /** Why nothing will be saved, only when it is true. */
  unsaved?: string;
  behind?: TitleBehind;
  onWorlds(): void;
  onJoin(): void;
  /** Host a world, the door beside Join's; with none, Join has the row alone. */
  onHost?(): void;
  onSettings(): void;
  onControls(): void;
}

/** The table's places: the mark at 30 and the doors from 96, 24 apart. */
const MARK_Y = 30, DOORS_Y = 96;

export const titleScreen: Screen<TitleView> = (v, ui) => {
  firstFocus(ui, 'title', 'btn:worlds');
  const markY = v.behind?.markY ?? MARK_Y, doorsY = v.behind?.doorsY ?? DOORS_Y;
  const doors: [string, string, () => void][] = [
    ['btn:worlds', v.words.worlds, v.onWorlds], ['btn:join', v.words.join, v.onJoin],
    ['btn:settings', v.words.settings, v.onSettings], ['btn:controls', v.words.controls, v.onControls],
  ];
  // Join and Host share a row, two doors of 98 a unit either side of the column's middle: a pair, as the two screens are
  const host = v.onHost && v.words.host ? { label: v.words.host, on: v.onHost } : null;
  const kids: Node[] = [titleMark({ cx: 213, y: markY }), ...doors.flatMap(([id, label, on], i) => (host && id === 'btn:join'
    ? [button({ id, x: 113, y: doorsY + i * 24, w: 98, label, onPress: on }), button({ id: 'btn:host', x: 215, y: doorsY + i * 24, w: 98, label: host.label, onPress: host.on })]
    : [button({ id, x: 113, y: doorsY + i * 24, w: 200, label, onPress: on })]))];
  // Over the bare tile the warning stands between the mark and the doors (A2); over the picture that place is the
  // house's roof, so it stands under the last door, on the stone.
  if (v.unsaved) {
    if (!v.behind) kids.push({ ...line({ x: 113, y: 78, w: 200, text: v.unsaved, c: 'blood.lt', shadow: true, centre: true }), id: 'title.warn' });
    else {
      // Under the doors there is room for the whole sentence (why nothing will be saved runs to a sentence or two): it
      // is wrapped as wide as the screen allows up to 300, centred on the column, and kept on the screen.
      const { dx, dy } = menuOrigin(ui), w = Math.min(300, ui.w - 8);
      const rows = wrap(v.unsaved, w).slice(0, 3).map((l) => l.text);
      const y = Math.min(doorsY + 4 * 24 + 2, ui.h - dy - rows.length * 10 - 2);
      const x = Math.floor((ui.w - w) / 2) - dx;
      kids.push({
        id: 'title.warn', x, y, w: w + 1, h: rows.length * 10 + 1, read: { text: v.unsaved },
        paint: (s) => rows.forEach((r, i) => s.text(r, centreX(r, 0, w), i * 10, 'blood.lt', true)),
      });
    }
  }
  const keys = {
    key: (e: { key: string }) => {
      if (e.key === 'w' || e.key === 'W') { v.onWorlds(); return true; }
      if (e.key === 'j' || e.key === 'J') { v.onJoin(); return true; }
      if ((e.key === 'h' || e.key === 'H') && v.onHost) { v.onHost(); return true; }
    },
  };
  let root: Node;
  if (v.behind) {
    const b = v.behind, { dx, dy } = menuOrigin(ui);
    root = {
      id: 'title', x: 0, y: 0, w: ui.w, h: ui.h, anim: true,
      paint: (s, live) => b.paint(s, ui, live.t),
      kids: kids.map((k) => ({ ...k, x: k.x + dx, y: k.y + dy })),
      on: keys,
    };
  } else root = groundMenu(ui, 'title', kids, { on: keys });
  // The build stands at the screen's own bottom left, not in the menu's block.
  root.kids!.push(line({ x: 4, y: ui.h - 10, w: 80, text: v.build, c: 'root.4', shadow: true, small: true }));
  return root;
};
