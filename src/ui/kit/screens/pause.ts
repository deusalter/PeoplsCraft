// Pause (section 6, Pause): no window. Over the dimmed world, "Paused" in salt at the head of the menus' column, the
// world and whether it is saved under it, bare with their shadow, and a column of stone buttons, as the tradition's game menu stands.
// A clay slab behind stone buttons set two materials against each other and boxed a column that needed no box.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { HERE, SERVER } from '../sample/crew';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { type PauseView, type PauseWords, pauseScreen } from './menus/pause';

const WORDS: PauseWords = {
  title: 'Paused', back: 'Back to the game', settings: 'Settings', controls: 'Controls', crew: 'Crew',
  leave: 'Save and leave', leaveServer: 'Leave', retry: 'Try to save again', leaveUnsaved: 'Leave without saving',
};

const view = (o: Pick<PauseView, 'world' | 'server' | 'saved' | 'crew'>): PauseView => ({
  ...o, words: WORDS,
  onBack: () => go('hud'), onSettings: () => go('settings'), onControls: () => go('controls-play'), onCrew: () => go('roster'), onLeave: () => go('title'), onRetry: () => go('pause'),
});

export const SCREENS: NamedScreen[] = [
  { name: 'pause', title: 'Pause', world: true, build: (ui) => pauseScreen(view({ world: 'Hearth on the Yavas', server: false, saved: { text: 'Saved 0:42 ago', ok: true } }), ui) },
  { name: 'pause-server', title: 'Pause, on a server', world: true, build: (ui) => pauseScreen(view({ world: SERVER, server: true, crew: { place: `${SERVER}  spark.local:8420`, here: `${HERE} of 8 here, the world runs on` } }), ui) },
  { name: 'pause-unsaved', title: 'Pause, not saved', world: true, build: (ui) => pauseScreen(view({ world: 'Tusāravan pines under Sānu', server: false, saved: { text: 'Not saved: the browser is out of room', ok: false } }), ui) },
];
