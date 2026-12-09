// Pause (section 6, Pause): a clay slab over the dimmed world, "Paused" as its title, the world and whether it is saved
// under it in ink, and the doors as clay buttons on it. Bare grey lines over the world could not be read on grass, and
// a column of stone buttons under a centred title was the tradition's own game menu, nothing of this world.
import type { Node, Screen } from '../../node';
import { cut } from '../../font/wrap';
import { button } from '../../parts/button';
import { slab } from '../../parts/slab';
import type { Colour } from '../../palette';
import { COLUMN_W, line, washedMenu } from '../../parts/menu';
import { firstFocus } from '../books-common';

export interface PauseWords {
  title: string; back: string; settings: string; controls: string; crew: string;
  leave: string; leaveServer: string; retry: string; leaveUnsaved: string;
}

export interface PauseView {
  words: PauseWords;
  world: string;
  /** On a server the world goes on: a line says so, the crew has a door, and the last door is "Leave". */
  server: boolean;
  /** "Saved 0:42 ago", "Saving", or why not, which is said in blood. */
  saved?: { text: string; ok: boolean };
  /** On a server: the place with its address, and who is on and that the world goes on, so that the crew is known
   *  without closing the menu to hold Tab. */
  crew?: { place: string; here: string };
  /** Alone: that only oneself is here and the world stands still while paused, the alone game's line of who is on. */
  alone?: string;
  onBack(): void;
  onSettings(): void;
  onControls(): void;
  /** On a server: the roster, held open until it is closed. */
  onCrew?(): void;
  onLeave(): void;
  /** Offered only when the last save failed: the door above "Leave without saving". Left out where saving cannot be
   *  done at all, as in a private window. */
  onRetry?(): void;
  /** The key of the menu's opening, so that each opening gives "Back to the game" the focus again. */
  opening?: number;
}

/** The slab: the menus' column of 200 and 8 round it, centred in the menus' block of 427 by 240. */
const W = COLUMN_W + 16, X = Math.floor((427 - W) / 2);

export const pauseScreen: Screen<PauseView> = (v, ui) => {
  firstFocus(ui, `pause:${v.opening ?? 0}`, 'btn:resume');
  const w = v.words;
  // The lines under the title: the world (or on a server the place and its address) in ink, then when it was saved, or
  // who is on, in faded ink; why the save failed in blood.dk, the world stepping down to faded ink under it. Bare on the
  // dimmed world in grey, the saved line could not be read over grass.
  const said: { t: string; c: Colour; id?: string }[] = [];
  const say = (text: string, c: Colour, id?: string) => { said.push({ t: cut(text, COLUMN_W), c, id }); };
  if (v.server && v.crew) {
    say(v.crew.place, 'ink');
    say(v.crew.here, 'ink.faded', 'pause.saved');
  } else {
    const failed = v.saved !== undefined && !v.saved.ok;
    say(v.world, failed ? 'ink.faded' : 'ink');
    if (v.saved) say(v.saved.text, v.saved.ok ? 'ink.faded' : 'blood.dk', 'pause.saved');
    if (v.alone) say(v.alone, 'ink.faded', 'pause.alone');
  }
  // A failed save must not be promised again by the last door: it is offered once more above a door that says so.
  const failed = !v.server && v.saved !== undefined && !v.saved.ok;
  const doors: { id: string; label: string; onPress?: () => void; warn?: boolean }[] = [
    { id: 'btn:resume', label: w.back, onPress: v.onBack },
    { id: 'btn:settings', label: w.settings, onPress: v.onSettings },
    { id: 'btn:controls', label: w.controls, onPress: v.onControls },
  ];
  if (v.server && v.onCrew) doors.push({ id: 'btn:crew', label: w.crew, onPress: v.onCrew });
  if (failed && v.onRetry) doors.push({ id: 'btn:retry', label: w.retry, onPress: v.onRetry }, { id: 'btn:leave', label: w.leaveUnsaved, warn: true, onPress: v.onLeave });
  else if (failed) doors.push({ id: 'btn:leave', label: w.leaveUnsaved, warn: true, onPress: v.onLeave });
  else doors.push({ id: 'btn:leave', label: v.server ? w.leaveServer : w.leave, onPress: v.onLeave });
  // The title in ink at the slab's top left as every window's, the lines 10 apart under it, the buttons 8 under the
  // last line, 16 tall and 4 apart, clay on the clay slab: one material, as a window's own buttons are.
  const top = 21 + said.length * 10 + 6;
  const H = top + doors.length * 20 - 4 + 8;
  const kids: Node[] = said.map((l, i) => ({ ...line({ x: 8, y: 21 + i * 10, w: COLUMN_W, text: l.t, c: l.c, shadow: false }), id: l.id }));
  doors.forEach((d, i) => kids.push(button({ id: d.id, x: 8, y: top + i * 20, w: COLUMN_W, h: 16, ramp: 'clay', label: d.label, warn: d.warn, onPress: d.onPress })));
  const box = slab({ id: 'pause.slab', x: X, y: Math.floor((240 - H) / 2), w: W, h: H, ramp: 'clay', title: w.title, kids });
  return washedMenu(ui, 'pause', { c: 'root.0', quarters: 2 }, [box], {
    on: { key: (e) => { if (e.key === 'Escape') { v.onBack(); return true; } } },
  });
};
