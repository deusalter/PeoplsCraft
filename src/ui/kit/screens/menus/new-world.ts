// New world (section 6, New world): a name and a seed in two fields on the ground tile, then Create or Back.
import type { Screen } from '../../node';
import { button } from '../../parts/button';
import { field } from '../../parts/controls';
import { FORM, formButtonsY, formFieldY, formLabel, formTitle, groundMenu } from '../../parts/menu';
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
}

export const newWorldScreen: Screen<NewWorldView> = (v, ui) => {
  firstFieldFocus(ui, `new-world:${v.opening ?? 0}`, 'field:world-name', true);
  const w = v.words;
  const enter = (e: { key: string }) => { if (e.key === 'Enter') { v.onCreate(); return true; } };
  const name = field({ id: 'field:world-name', x: 113, y: formFieldY(0), w: 200, h: FORM.fieldH, value: v.name, limit: 28, host: 'ground', onText: v.onName, ui });
  const seed = field({ id: 'field:seed', x: 113, y: formFieldY(1), w: 200, h: FORM.fieldH, value: v.seed, limit: 32, placeholder: w.seedEmpty, host: 'ground', onText: v.onSeed, ui });
  const by = formButtonsY(2);
  name.on = { ...name.on, key: enter };
  seed.on = { ...seed.on, key: enter };
  return groundMenu(ui, 'new-world', [
    formTitle(w.title),
    formLabel(0, w.name),
    name,
    formLabel(1, w.seed),
    seed,
    button({ id: 'btn:create', x: 113, y: by, w: 200, label: w.create, disabled: !v.name.trim(), onPress: v.onCreate }),
    button({ id: 'btn:back', x: 113, y: by + 24, w: 200, label: w.back, onPress: v.onBack }),
  ], { on: { key: (e) => { if (e.key === 'Escape') { v.onBack(); return true; } } } });
};
