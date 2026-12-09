// The screen at a fall (section 6): the world dimmed three quarters, then a wash of blood.pit over it that comes up in two
// steps to a half, so the scene stays seen through a dull red-brown (blood.dk at a half read lilac over the noon sky,
// blood.pit at a half over a quarter dim still came out blue above red there, and blood.pit at three quarters read as a
// flat maroon fill; over water and dim ground a half dim left (57, 51, 67), blue above red); on it, with
// no window, "You fell" in raised letters at the top third, what did it and what was shed under it, and two buttons
// that wake after 0.8 s so that a blow in flight cannot press one. With friends near, their name tags and chat stay
// drawn over the wash.
import { raised } from '../../art/raised';
import { centreX, count } from '../../font/measure';
import { balanced } from '../../font/wrap';
import type { Node, Screen, Ui } from '../../node';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { since } from '../play/common';

export interface FallWords { title: string; rise: string; leave: string; leaveServer: string }

export interface FallView {
  words: FallWords;
  /** What did it: "to a Tama", or the game's sentence for it, wrapped to two lines at most. */
  by: string;
  /** What was shed, in words with the jar mark; left out when nothing was. */
  shed?: string;
  /** Where the shed lees lie, or with nothing shed where the body fell. */
  where: string;
  server: boolean;
  /** The interface's clock when the body fell, for the wash's two steps and the buttons' wait. */
  fellAt: number;
  /** Drawn over the wash: the name tags of friends near and the chat, where they stand in play. */
  over?: Node[];
  /** Where the chat's last line stands, so that the buttons never come within 16 of it. */
  chatBottom?: number;
  onRise(): void;
  onLeave(): void;
}

export const fallScreen: Screen<FallView> = (v, ui) => {
  const t = since(ui.t, v.fellAt, 5);
  const awake = t >= 0.8;
  const quarters = t < 0.1 ? 1 : 2;
  const col = Math.floor((ui.w - 200) / 2), top = Math.floor((ui.h - 240) / 2);
  const title = raised(v.words.title);
  const line = (id: string, y: number, text: string, c: Colour = 'salt'): Node => ({
    id, x: col, y: top + y, w: 201, h: 11, read: { text }, paint: (s) => { s.text(text, centreX(text, 0, 200), 0, c, true); },
  });
  const kids: Node[] = [
    { x: col + Math.floor((200 - title.w) / 2), y: top + 56, w: title.w + 2, h: title.h + 2, read: { text: v.words.title }, paint: (s) => { s.draw(title, 1, 1, { flat: 'root.0' }); s.map(title, 0, 0); } },
  ];
  // A cause the game says as a sentence may need a second line; the lines under it step down with it.
  // Wrapped to the buttons' width, its lines as even as they can be: centred, a full line over "could take." read as
  // a stray end.
  const by = balanced(v.by, 200).slice(0, 2).map((l) => l.text);
  let y = 86 - 12;
  by.forEach((l, i) => kids.push(line(i ? `fall.by.${i}` : 'fall.by', (y += i ? 10 : 12), l)));
  // The line names what was dropped in words; the mark alone, and a country's name for where, said neither what was
  // shed nor where to find it.
  if (v.shed) kids.push(line('fall.shed', (y += 12), v.shed));
  // Salt like every line here: in arm.lt it read as a light-blue link on a screen with nothing to follow. With nothing
  // shed there is no place to go back to, but where it happened is still worth knowing.
  if (v.where) kids.push(line('fall.at', (y += 12), v.where));
  // The buttons stand 6 under the last line, so the column holds together however many lines there are.
  const by0 = y + 10 + 6;
  // Clay buttons with ink letters, as the pause's doors: the menus' dressed stone, 200 by 20 with white letters, was
  // the one part here that looked copied rather than made from this ground.
  kids.push(
    button({ id: 'btn:rise', x: col, y: top + by0, w: 200, h: 16, ramp: 'clay', label: v.words.rise, disabled: !awake, onPress: v.onRise }),
    button({ id: 'btn:leave', x: col, y: top + by0 + 20, w: 200, h: 16, ramp: 'clay', label: v.server ? v.words.leaveServer : v.words.leave, disabled: !awake, onPress: v.onLeave }),
  );
  if (!awake) setTimeout(() => ui.invalidate(), Math.max(10, (0.8 - t) * 1000 + 10));
  if (t < 0.3) setTimeout(() => ui.invalidate(), 110);
  return {
    id: 'fall', x: 0, y: 0, w: ui.w, h: ui.h,
    // root.0 at three quarters first, so that over sea and sky the red of the pit still stands above the blue
    paint: (s) => { s.wash(0, 0, ui.w, ui.h, 'root.0', 3); s.wash(0, 0, ui.w, ui.h, 'blood.pit', quarters); },
    on: { key: (e) => { if (e.key === 'Enter' && awake) { v.onRise(); return true; } return e.key === 'Escape'; } },
    takes: true,
    kids: [...(v.over ?? []), ...kids],
  };
};

/** Where the fall's last button ends, from the screen's top: the chat may not come within 16 of it. */
export function fallFoot(ui: Ui, lines: number): number { return Math.floor((ui.h - 240) / 2) + 86 + (lines - 1) * 12 + 10 + 6 + 20 + 16; }
