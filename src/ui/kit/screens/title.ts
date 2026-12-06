// The title (section 6, Title): the mark and four doors. On the ground tile in the mock; in the game over the picture of
// the ground cut through at night, the mark in its sky and the doors in the cut-away earth under its turf.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import type { Ui } from '../node';
import { BUILD, UNSAVED } from '../sample/menus';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { type TitleView, type TitleWords, titleScreen } from './menus/title';

const WORDS: TitleWords = { worlds: 'Worlds', join: 'Join a server', settings: 'Settings', controls: 'Controls' };

const view = (unsaved?: string): TitleView => ({
  words: WORDS, build: BUILD, unsaved,
  onWorlds: () => go('worlds'), onJoin: () => go('join'), onSettings: () => go('settings'), onControls: () => go('controls'),
});

export const SCREENS: NamedScreen[] = [
  { name: 'title', title: 'Title', world: false, build: (ui) => titleScreen(view(), ui) },
  { name: 'title-unsaved', title: 'Title, nothing saved', world: false, build: (ui) => titleScreen(view(UNSAVED), ui) },
];
