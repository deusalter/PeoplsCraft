// New world (section 6, New world): a name and a seed in two fields on the ground tile, then Create or Back.
import type { Node, Screen } from '../../node';
import { OWN_ARROW } from '../../art/chart';
import { button } from '../../parts/button';
import type { KeptPicture } from '../../parts/chart';
import { field } from '../../parts/controls';
import { FORM, formButtonsY, formFieldY, formLabel, formTitle, groundMenu, line } from '../../parts/menu';
import { frameWell } from '../../parts/well';
import { firstFieldFocus } from '../books-common';

export interface NewWorldWords { title: string; name: string; seed: string; seedEmpty: string; create: string; back: string }

export interface NewWorldView {
  words: NewWorldWords;
  name: string;
  seed: string;
  onName(v: string): void;
  onSeed(v: string): void;
  onCreate(): void;
  onBack(): void;
  /** The key of the screen's opening, so that each opening puts the focus in the name again. */
  opening?: number;
  /**
   * The seed's first ground, drawn as the map's chart draws it, with what it is called: the screen's empty column shows
   * the world about to be made. `step` works the picture a strip at a time while it is not done.
   */
  preview?: { picture: KeptPicture; step(): void; label: string; place: string } | null;
}

/** The preview's well beside the form: the picture 126 square inside it, the column of fields moved left to make room. */
export const PREVIEW = { x: 256, w: 128, fieldsX: 40 } as const;

export const newWorldScreen: Screen<NewWorldView> = (v, ui) => {
  firstFieldFocus(ui, `new-world:${v.opening ?? 0}`, 'field:world-name', true);
  const w = v.words;
  const enter = (e: { key: string }) => { if (e.key === 'Enter') { v.onCreate(); return true; } };
  const name = field({ id: 'field:world-name', x: 113, y: formFieldY(0), w: 200, h: FORM.fieldH, value: v.name, limit: 28, host: 'ground', onText: v.onName, ui });
  const seed = field({ id: 'field:seed', x: 113, y: formFieldY(1), w: 200, h: FORM.fieldH, value: v.seed, limit: 32, placeholder: w.seedEmpty, host: 'ground', onText: v.onSeed, ui });
  const by = formButtonsY(2);
  name.on = { ...name.on, key: enter };
  seed.on = { ...seed.on, key: enter };
  const form: Node[] = [
    formLabel(0, w.name),
    name,
    formLabel(1, w.seed),
    seed,
    button({ id: 'btn:create', x: 113, y: by, w: 200, label: w.create, disabled: !v.name.trim(), onPress: v.onCreate }),
    button({ id: 'btn:back', x: 113, y: by + 24, w: 200, label: w.back, onPress: v.onBack }),
  ];
  const kids: Node[] = [formTitle(w.title)];
  // on a narrow screen (under 400 wide) the form keeps its column alone: the two columns are 344 wide
  const pv = ui.w >= 400 ? v.preview : null;
  if (pv) {
    // The form moves left and the seed's first ground stands in the column it left bare, a well as tall as the form,
    // with the label over it as over a field and the country under it: on the bare brick nothing of the screen
    // belonged to this world, and 60 of every 100 units were empty.
    const dx = PREVIEW.fieldsX - 113, top = formFieldY(0), wh = by + 24 + 20 - top, pic = pv.picture;
    kids.push(...form.map((n) => ({ ...n, x: n.x + dx })));
    kids.push(line({ x: PREVIEW.x, y: FORM.top, w: PREVIEW.w, text: pv.label, c: 'stone.lt', shadow: true }));
    kids.push(frameWell({
      x: PREVIEW.x, y: top, w: PREVIEW.w, h: wh, host: 'ground',
      kids: [{
        id: 'new-world.ground', x: 0, y: 0, w: PREVIEW.w - 2, h: wh - 2, anim: !pic.done, read: { label: pv.place },
        paint: (s) => {
          if (!pic.done) pv.step();
          pic.paint(s, 0, Math.floor((wh - 2 - pic.h) / 2));
          // where one comes up, at the middle, as the map draws one's own arrow
          s.draw(OWN_ARROW[0], Math.floor(pic.w / 2) - 3, Math.floor((wh - 2) / 2) - 3, { tint: 'salt' });
        },
      }],
    }));
    kids.push(line({ x: PREVIEW.x, y: top + wh + 2, w: PREVIEW.w, text: pv.place, c: 'stone.lt', shadow: true }));
  } else kids.push(...form);
  return groundMenu(ui, 'new-world', kids, { on: { key: (e) => { if (e.key === 'Escape') { v.onBack(); return true; } } } });
};
