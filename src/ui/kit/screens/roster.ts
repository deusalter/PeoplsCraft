// The roster (section 6, 5.24): held open with Tab over the HUD, eight players on a plain dark plate centred on the
// stage at y 30. It takes no pointer and no focus; the crew list, the Guide's step and the toasts are not drawn while it
// is held.
import { count } from '../font/measure';
import type { RosterWords } from '../parts/plates';
import type { Node, Ui } from '../node';
import { roster } from '../parts/plates';
import { CREW, strides } from '../sample/crew';
import { SERVER, hud } from './play/hud';
import type { NamedScreen } from './index';

/** The sample's words for the roster. */
export const ROSTER_WORDS: RosterWords = { where: 'Where', level: 'Level', far: 'How far', away: 'away', here: 'here', lost: 'lost', elsewhere: 'other place', of: (n, k) => `${n} of ${k}`, metres: (n) => `${count(n)} m` };

function build(ui: Ui): Node {
  const st = ui.layout.stage;
  return {
    x: 0, y: 0, w: ui.w, h: ui.h,
    kids: [
      ...hud(ui, { crew: false, prompt: false, notices: false }),
      // Every seat has a row, the away last. A friend inside a Sealed Store is in another place, so the roster cannot
      // say how far.
      roster({
        words: ROSTER_WORDS,
        cx: st.x + Math.floor(st.w / 2), y: 30, server: SERVER,
        members: CREW.map((m) => ({
          seat: m.seat, name: m.name, life: m.life, place: m.place, level: m.level, bars: m.bars,
          metres: m.place.startsWith('a Sealed') ? undefined : strides(m), self: m.seat === 1, away: !m.online,
        })),
      }),
    ],
  };
}

export const SCREENS: NamedScreen[] = [{ name: 'roster', title: 'Roster, the crew who are here', world: true, build }];
