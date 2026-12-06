// Settings (section 6, Settings): a clay slab with four tabs, rows of controls that scroll on the slab, and Done.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { SETTINGS } from '../sample/settings';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { CHAT } from './play/hud';
import { settingsScreen } from './menus/settings';

// The sample keeps what was changed for as long as the page is open, across its tabs.
const tabs = SETTINGS.map((t) => ({ ...t, rows: t.rows.map((r) => ({ ...r })) }));

function sample(name: string, title: string, start: number, over: 'ground' | 'world'): NamedScreen {
  let tab = start;
  return {
    name, title, world: over === 'world',
    build: (ui) => settingsScreen({
      tabs, tab, over, done: 'Done',
      onTab: (i) => { tab = i; ui.cue('tab'); ui.invalidate(); },
      onChange: (t, r, s) => { tabs[t].rows[r] = s; },
      onDone: () => go(over === 'ground' ? 'title' : 'pause'),
    }, ui),
  };
}

export const SCREENS: NamedScreen[] = [
  sample('settings', 'Settings, from the title', 0, 'ground'),
  sample('settings-play', 'Settings: play, from the pause', 1, 'world'),
  sample('settings-sound', 'Settings: sound', 2, 'world'),
  sample('settings-interface', 'Settings: interface', 3, 'ground'),
];
