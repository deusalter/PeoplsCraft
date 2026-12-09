// The world list (section 6, World list): the worlds saved in this browser in a well on the ground tile, four doors.
import { OWN_ARROW } from '../../art/chart';
import { worldPreview } from '../../art/preview';
import type { Surface } from '../../surface';
import { measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node, Screen, Ui } from '../../node';
import { button } from '../../parts/button';
import { slab } from '../../parts/slab';
import { groundMenu, line, menuOrigin } from '../../parts/menu';
import { type RowSpec, well } from '../../parts/well';
import { firstFocus } from '../books-common';

/** A world as its row shows it. */
export interface WorldRow {
  /** Stable across rebuilds: the row's id is `row:worlds.<key>`. */
  key: string;
  name: string;
  /** What its picture is raised from while the game has not drawn `ground`. */
  seed: number;
  /** The ground round where the world's first player came up, 30 by 30 as the map draws it, when the game has it. */
  ground?: { paint(s: Surface, x: number, y: number): void };
  /** "level 14, 12 November, seed 4471", the level first. */
  line: string;
  openElsewhere?: boolean;
}

export interface WorldsWords {
  title: string; play: string; newWorld: string; delete: string; openElsewhere: string; back: string;
  none: string; noneHow: string;
  /** The question's title for a world's name already cut to fit. */
  ask(name: string): string;
  undone: string; sure: string; cancel: string;
}

export interface WorldsView {
  words: WorldsWords;
  /** Newest first. */
  worlds: WorldRow[];
  chosen: number;
  /** "Delete" was pressed on the chosen world: the question stands over the list until it is answered. */
  asking: boolean;
  onChoose(i: number): void;
  onPlay(i: number): void;
  onNew(): void;
  /** Asks first; pressed in the question, deletes. */
  onDelete(i: number): void;
  /** "Cancel" in the question, or Esc. */
  onKeep(): void;
  onBack(): void;
}

const ROW_H = 36;
/** The well, as wide as the four buttons under it and standing in their column. */
const WELL_W = 280;

/**
 * The well stands in the column of the buttons, 280 wide and centred, from 32 under the top to 52 over the bottom, with
 * the ground tile showing above it (the title), below it (the buttons) and to either side. Across the screen's width
 * its rows held their picture and words in a column 93 units in from the well's left, a dead band down every row. With
 * no world it keeps its size, as an empty list keeps its well.
 */
function frame(ui: Ui) {
  const x = Math.floor((ui.w - WELL_W) / 2), y = 32;
  return { x, y, w: WELL_W, h: ui.h - BELOW - y };
}
/** The well's foot over the screen's: two rows of buttons 20 tall, 4 apart and 4 under it, and 8 of ground under them. */
const BELOW = 56;

/** The picture's place in a row and the column of its words, from the row's left. */
const PIC_X = 2, TEXT_X = 38;

function row(w: WorldRow): RowSpec {
  return {
    id: `row:worlds.${w.key}`, name: w.name,
    body: (s, rw) => {
      const tw = rw - TEXT_X - 4;
      if (w.ground) {
        // the ground the world was made round, as the chart and New world draw it, and where one came up at its middle
        s.fill(PIC_X, 2, 32, 32, 'root.0');
        w.ground.paint(s, PIC_X + 1, 3);
        s.draw(OWN_ARROW[0], PIC_X + 13, 15, { tint: 'salt' });
      } else s.map(worldPreview(w.seed), PIC_X, 2);
      s.text(cut(w.name, tw), TEXT_X, 7, 'salt', true);
      // The level first, since it is what tells one world from another and must not be the part a cut takes.
      s.text(cut(w.line, tw), TEXT_X, 19, 'root.4', true);
    },
  };
}

/**
 * The list with no world: its first row is a row still to be filled, the picture's place an empty frame with the
 * faint silhouette of a hill in it, as an empty slot shows what belongs there, the name's place "No world yet" and the
 * detail's place what to do. Two grey lines in the top corner of a bare strip read as broken; centred in the dark they
 * were a web page's empty state.
 */
function emptyRow(fw: number, wd: WorldsWords): Node {
  return {
    id: 'row:worlds.none', x: 1, y: 1, w: fw, h: ROW_H, read: { text: wd.none },
    paint: (s) => {
      s.fill(PIC_X, 2, 32, 32, 'root.0');
      s.fill(PIC_X + 1, 3, 30, 30, 'root.1');
      s.fill(PIC_X + 1, 3, 30, 1, 'root.2');
      s.fill(PIC_X + 1, 4, 1, 29, 'root.2');
      // The hill: a stepped skyline of blocks 4 wide, as the pictures are built, in root.2 on the frame's floor.
      const tops = [21, 21, 17, 17, 13, 17, 21, 25];
      tops.forEach((t, c) => { const x = PIC_X + 2 + c * 4, w = Math.min(4, PIC_X + 31 - x); if (w > 0) s.fill(x, t, w, 33 - t, 'root.2'); });
      s.text(cut(wd.none, fw - TEXT_X - 4), TEXT_X, 7, 'salt', true);
      s.text(cut(wd.noneHow, fw - TEXT_X - 4), TEXT_X, 19, 'root.4', true);
    },
  };
}

const ASK_W = 200, ASK_H = 58;

/**
 * The question Delete asks, a stone slab over the dimmed list, centred: the world's name in the question, that it
 * cannot be undone, then "Delete" with its label in blood.dk and "Cancel", which has the keys. A Delete that turned
 * into "Delete for good" in place, under Play and in the same stone, was one slip from losing a world. The whole screen
 * under the wash takes the pointer, so nothing behind the slab can be pressed while it asks.
 */
function ask(ui: Ui, wd: WorldsWords, w: WorldRow, onDelete: () => void, onKeep: () => void, dx: number, dy: number): Node {
  const x = Math.floor((ui.w - ASK_W) / 2), y = Math.floor((ui.h - ASK_H) / 2);
  const room = ASK_W - 16 - measure(wd.ask('')) - 1;
  const bw = (ASK_W - 16 - 4) / 2;
  const undone = cut(wd.undone, ASK_W - 16);
  return {
    id: 'worlds.ask', x: -dx, y: -dy, w: ui.w, h: ui.h, takes: true,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [slab({
      x, y, w: ASK_W, h: ASK_H, ramp: 'stone', title: wd.ask(cut(w.name, room)),
      kids: [
        { x: 8, y: 18, w: measure(undone), h: 10, read: { text: undone }, paint: (s) => { s.text(undone, 0, 0, 'ink'); } },
        button({ id: 'btn:delete-world', x: 8, y: 34, w: bw, h: 16, ramp: 'stone', label: wd.sure, warn: true, onPress: onDelete }),
        button({ id: 'btn:cancel', x: 8 + bw + 4, y: 34, w: bw, h: 16, ramp: 'stone', label: wd.cancel, onPress: onKeep }),
      ],
    })],
  };
}

export const worldsScreen: Screen<WorldsView> = (v, ui) => {
  const any = v.worlds.length > 0;
  firstFocus(ui, 'worlds', any ? 'btn:play' : 'btn:new-world');
  const w = v.worlds[v.chosen];
  const wd = v.words;
  const del = w?.openElsewhere ? wd.openElsewhere : wd.delete;
  if (v.asking && w && ui.focused() !== 'btn:delete-world' && ui.focused() !== 'btn:cancel') ui.focusOn('btn:cancel', false);
  const f = frame(ui);
  const { dx, dy } = menuOrigin(ui);
  // The table's parts stand in the menu's block; the well and the buttons stand by the screen's edges, so they are
  // placed in screen units and handed to the block less its origin.
  const by = ui.h - BELOW + 4 - dy, bx = f.x - dx;
  const list = well({
    id: 'worlds.list', x: f.x - dx, y: f.y - dy, w: f.w, h: f.h, host: 'ground', ui, rowH: ROW_H,
    rows: v.worlds.map((r) => row(r)), chosen: any ? v.chosen : undefined,
    onChoose: v.onChoose, onUse: v.onPlay,
  });
  if (!any) list.kids?.[0].kids?.push({ ...emptyRow(f.w - 2, wd), x: 0, y: 0 });
  return groundMenu(ui, 'worlds', [
    // At the well's left edge, its cell ending 6 over the well's top.
    line({ x: f.x - dx, y: f.y - 6 - 9 - dy, w: 100, text: wd.title, c: 'salt', shadow: true }),
    list,
    button({ id: 'btn:play', x: bx, y: by, w: 136, label: wd.play, disabled: !w, onPress: () => v.onPlay(v.chosen) }),
    button({ id: 'btn:new-world', x: bx + 144, y: by, w: 136, label: wd.newWorld, onPress: v.onNew }),
    button({ id: 'btn:delete', x: bx, y: by + 24, w: 136, label: del, disabled: !w || !!w.openElsewhere, onPress: () => v.onDelete(v.chosen) }),
    button({ id: 'btn:back', x: bx + 144, y: by + 24, w: 136, label: wd.back, onPress: v.onBack }),
    ...(v.asking && w ? [ask(ui, wd, w, () => v.onDelete(v.chosen), v.onKeep, dx, dy)] : []),
  ], {
    on: {
      key: (e) => {
        if (v.asking && w) { if (e.key === 'Escape') { v.onKeep(); return true; } return; }
        if (e.key === 'Escape') { v.onBack(); return true; }
        if (e.key === 'n' || e.key === 'N') { v.onNew(); return true; }
        if (e.key === 'Delete' && w && !w.openElsewhere) { v.onDelete(v.chosen); return true; }
        if (e.key === 'Enter' && w) { v.onPlay(v.chosen); return true; }
      },
    },
  });
};
