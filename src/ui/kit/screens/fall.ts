// The screen at a fall (section 6): the world dimmed a half, then a wash of blood.pit over it that comes up in two
// steps to a half, so the scene stays seen through a dull red-brown (blood.dk at a half read lilac over the noon sky,
// blood.pit at a half over a quarter dim still came out blue above red there, and blood.pit at three quarters read as a
// flat maroon fill); on it, with
// no window, "You fell" in raised letters at the top third, what did it and what was shed under it, and two buttons
// that wake after 0.8 s so that a blow in flight cannot press one. With friends near, their name tags and chat stay
// drawn over the wash.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { count } from '../font/measure';
import type { Node, Ui } from '../node';
import { chat, nameTag } from '../parts/plates';
import { seat } from '../sample/crew';
import type { NamedScreen } from './index';
import { fallFoot, fallScreen } from './menus/fall';
import { chatBottom } from './play/hud';

/** `lie` is where the shed lees lie and `at` where the body fell, as the compass's place line writes them. */
interface Sample { by: string; shed: number; lie?: string; at: string; server: boolean }

const FALLS: Record<string, Sample> = {
  fall: { by: 'to a Tama', shed: 14, lie: 'X -104, Z 2210', at: 'X -104, Z 2210', server: true },
  'fall-alone': { by: 'from a height', shed: 0, at: 'X 312, Z -88', server: false },
};

let fellAt = 0;
let focused = false;

function sample(ui: Ui, id: string): Node {
  const f = FALLS[id];
  const over: Node[] = [];
  if (f.server) {
    const sw = ui.layout.stage;
    over.push(
      nameTag({ cx: sw.x + Math.floor(sw.w * 0.14), y: 112, name: seat(2).name, seat: 2, life: seat(2).life }),
      nameTag({ cx: sw.x + Math.floor(sw.w * 0.84), y: 96, name: seat(3).name, seat: 3, life: seat(3).life }),
      // Chat stands where it stands in play, and lower when that would bring a line within 16 of the last button.
      chat({
        x: sw.x + 4, bottom: Math.max(sw.y + chatBottom(sw.w, sw.h), fallFoot(ui, 3) + 16 + 3 * 10), lines: [
          { text: `${seat(1).name} fell to a Tama` },
          { seat: 2, from: seat(2).name, text: 'coming down' },
          { seat: 3, from: seat(3).name, text: 'lees by the torch' },
        ],
      }),
    );
  }
  if (!focused) { focused = true; setTimeout(() => ui.focusOn('btn:rise'), 0); }
  return fallScreen({
    words: { title: 'You fell', rise: 'Rise again', leave: 'Save and leave', leaveServer: 'Leave' },
    by: f.by, shed: f.shed ? `{lees} ${count(f.shed)} lees dropped` : undefined,
    where: f.shed && f.lie ? `Your lees lie at ${f.lie}` : `At ${f.at}`,
    server: f.server, fellAt, over,
    onRise: () => { fellAt = ui.t; ui.invalidate(); },
    onLeave: () => ui.cue('press'),
  }, ui);
}

export const SCREENS: NamedScreen[] = Object.keys(FALLS).map((name) => ({
  name, title: name === 'fall' ? 'The fall, on a server' : 'The fall, alone', world: true, build: (ui: Ui) => sample(ui, name),
}));
