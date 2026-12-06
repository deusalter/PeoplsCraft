// New world (section 6, New world): a name and a seed in two fields on the ground tile, then Create or Back.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { go } from './books-common';
import type { NamedScreen } from './index';
import { newWorldScreen } from './menus/new-world';

const state = { name: 'New world', seed: '' };

export const SCREENS: NamedScreen[] = [{
  name: 'new-world', title: 'New world', world: false,
  build: (ui) => newWorldScreen({
    ...state, words: { title: 'New world', name: 'Name', seed: 'Seed', seedEmpty: 'Left empty, one is drawn', create: 'Create', back: 'Back' },
    onName: (t) => { const was = !!state.name.trim(); state.name = t; if (was !== !!t.trim()) ui.invalidate(); },
    onSeed: (t) => { state.seed = t; },
    onCreate: () => { if (state.name.trim()) go('loading'); },
    onBack: () => go('worlds'),
  }, ui),
}];
