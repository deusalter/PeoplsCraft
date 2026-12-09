// The world list (section 6, World list): the worlds saved in this browser in a well on the ground tile, four doors.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import type { Ui } from '../node';
import { WORLDS } from '../sample/menus';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { type WorldRow, type WorldsView, type WorldsWords, worldsScreen } from './menus/worlds';

// The sample keeps its list and choice for as long as the page is open: deleting takes a world out of it.
const state = {
  worlds: WORLDS.map((w, i): WorldRow => ({ key: String(i), name: w.name, seed: w.seed, line: `Level ${w.level}, ${w.played}, seed ${w.seed}`, openElsewhere: w.openElsewhere })),
  chosen: 0, asking: false,
};

export const SAMPLE_WORDS: WorldsWords = {
  title: 'Worlds', play: 'Play', newWorld: 'New world', delete: 'Delete', openElsewhere: 'Open in another tab', back: 'Back',
  none: 'No world yet', noneHow: 'Press New world to start one.', ask: (n) => `Delete ${n}?`, undone: 'It cannot be undone.', sure: 'Delete', cancel: 'Cancel',
};

const view = (ui: Ui, worlds: WorldRow[]): WorldsView => ({
  words: SAMPLE_WORDS, worlds, chosen: Math.min(state.chosen, Math.max(0, worlds.length - 1)), asking: state.asking,
  onChoose: (i) => { state.chosen = i; state.asking = false; ui.invalidate(); },
  onPlay: () => go('loading'),
  onNew: () => go('new-world'),
  onKeep: () => { state.asking = false; ui.focusOn('btn:delete', false); ui.invalidate(); },
  onDelete: (i) => {
    if (!state.asking) { state.asking = true; ui.invalidate(); return; }
    worlds.splice(i, 1);
    state.asking = false;
    state.chosen = Math.min(i, Math.max(0, worlds.length - 1));
    ui.invalidate();
  },
  onBack: () => go('title'),
});

export const SCREENS: NamedScreen[] = [
  { name: 'worlds', title: 'World list', world: false, build: (ui) => worldsScreen(view(ui, state.worlds), ui) },
  { name: 'worlds-empty', title: 'World list, no world yet', world: false, build: (ui) => worldsScreen(view(ui, []), ui) },
];
