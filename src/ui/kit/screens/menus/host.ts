// Host a world: Join's pair, in the same form on the ground tile. A world for a crew is kept by the server program on
// one machine; the browser cannot take others' connections, so the screen says what to run there and where the crew
// joins, each on a sunk strip as a field stands, with Join a world under them.
import type { Node, Screen } from '../../node';
import { button } from '../../parts/button';
import { sunk } from '../../parts/common';
import { FORM, formButtonsY, formFieldY, formLabel, formTitle, groundMenu } from '../../parts/menu';
import { box } from '../../font/wrap';
import { firstFocus } from '../books-common';

export interface HostWords { title: string; run: string; command: string; at: string; address: string; note: string; join: string; back: string }

export interface HostView {
  words: HostWords;
  onJoin(): void;
  onBack(): void;
}

/** A value on a sunk strip of the field's size, in salt: what is to be typed elsewhere, not here. */
function strip(id: string, i: number, text: string): Node {
  return {
    id, x: 113, y: formFieldY(i), w: 200, h: FORM.fieldH, read: { text },
    paint: (s) => { sunk(s, 0, 0, 200, FORM.fieldH, 'ground', 'root.0'); s.text(text, 5, 5, 'salt', true); },
  };
}

export const hostScreen: Screen<HostView> = (v, ui) => {
  firstFocus(ui, 'host', 'btn:host-join');
  const w = v.words, by = formButtonsY(2);
  // the note in the 11 under the second strip and the rows after it, wrapped to the column
  const note = box(w.note, 198, 2);
  const kids: Node[] = [
    formTitle(w.title),
    formLabel(0, w.run), strip('host.command', 0, w.command),
    formLabel(1, w.at), strip('host.address', 1, w.address),
    {
      id: 'host.note', x: 114, y: formFieldY(1) + FORM.fieldH + 1, w: 199, h: note.h + 1, read: { text: w.note },
      paint: (s) => { for (const l of note.lines) s.text(l.text, 0, l.y, 'stone.lt', true); },
    },
    button({ id: 'btn:host-join', x: 113, y: by + (note.lines.length > 1 ? 10 : 0), w: 200, label: w.join, onPress: v.onJoin }),
    button({ id: 'btn:back', x: 113, y: by + 24 + (note.lines.length > 1 ? 10 : 0), w: 200, label: w.back, onPress: v.onBack }),
  ];
  return groundMenu(ui, 'host', kids, { on: { key: (e) => { if (e.key === 'Escape') { v.onBack(); return true; } } } });
};
