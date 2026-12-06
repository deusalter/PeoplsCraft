// Loading (section 6, Loading): the mark, the HUD's thin strip about 20 under it filling in ember, and its lines 4
// under that, bare on the tile. With no strip it is the screen of a wait that has no measure (a join under way, a world
// held by another tab, a connection lost for good): the mark and what is the matter, and the one door out of it.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { LOADING_STEPS } from '../sample/menus';
import { HERE } from '../sample/crew';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { type LoadingView, loadingScreen } from './menus/loading';

// The sample stands a third of the way for its first three seconds, so that a shot taken as the page opens is the
// frame the grid check models, then fills to full in ten.
const sampleDone = (t: number) => Math.min(1, 0.34 + Math.max(0, t - 3) * 0.066);
const stepAt = (t: number) => Math.min(LOADING_STEPS.length - 1, Math.floor(sampleDone(t) * LOADING_STEPS.length));
const view = (here?: string): LoadingView => ({
  done: sampleDone,
  doing: (t) => LOADING_STEPS[stepAt(t)],
  stage: (t) => `${stepAt(t) + 1} of ${LOADING_STEPS.length}`,
  here,
  onGiveUp: () => go('title'),
});

export const SCREENS: NamedScreen[] = [
  { name: 'loading', title: 'Loading', world: false, build: (ui) => loadingScreen(view(), ui) },
  { name: 'loading-server', title: 'Loading, joining a server', world: false, build: (ui) => loadingScreen(view(`${HERE} of 8 here`), ui) },
  {
    name: 'loading-join', title: 'A join under way', world: false,
    build: (ui) => loadingScreen({ doing: () => 'Connecting to the server', door: { id: 'btn:cancel', label: 'Cancel', onPress: () => go('join') }, onGiveUp: () => go('join') }, ui),
  },
];
