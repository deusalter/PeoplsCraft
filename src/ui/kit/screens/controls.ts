// Controls (section 6, Controls): a clay slab that shows every key as a drawn cap in two columns. A row is a button:
// pressed, it waits for the key (or mouse button) that is to do its work, cap by cap. Done is the menus' stone button.
// The screen itself is in menus/, which the game imports; this file holds its sample and names it.
import { go } from './books-common';
import type { KeyEv } from '../node';
import type { NamedScreen } from './index';
import { type Binding, type ControlsWords, type Listen, controlsScreen } from './menus/controls';

/** The cap a key press makes, in the face's own words; null for a key that cannot be bound. */
export function capOf(e: KeyEv): string | null {
  const k = e.key;
  if (k === ' ' || e.code === 'Space') return 'Space';
  const named: Record<string, string> = {
    Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', Meta: 'Cmd', Tab: 'Tab', Enter: 'Enter', Backspace: 'Back', CapsLock: 'Caps',
    Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
    ArrowUp: '{up}', ArrowDown: '{down}', ArrowLeft: '{left}', ArrowRight: '{right}',
  };
  if (named[k]) return named[k];
  if (/^F\d{1,2}$/.test(k)) return k;
  if ([...k].length === 1) return k.toUpperCase();
  return null;
}

// The body and the hands on the left, the windows and the rest on the right, as the game binds them.
export const LEFT: Binding[] = [
  { caps: ['W', 'A', 'S', 'D'], does: 'Move' },
  { caps: ['Space'], does: 'Jump, swim' },
  { caps: ['Shift'], does: 'Sneak' },
  { caps: ['Ctrl'], does: 'Sprint' },
  { caps: [{ mouse: 'left' }], does: 'Mine, strike' },
  { caps: [{ mouse: 'right' }], does: 'Use, place' },
  { caps: [{ mouse: 'middle' }], does: 'Pick block' },
  { caps: ['1-9'], does: 'Hotbar', fixed: true },
  { caps: ['Q'], does: 'Drop' },
];

export const RIGHT: Binding[] = [
  { caps: ['E'], does: 'Pack' },
  { caps: ['G'], does: 'Journal' },
  { caps: ['M'], does: 'Map' },
  { caps: ['T'], does: 'Chat' },
  { caps: ['Tab'], does: 'Roster' },
  { caps: ['V'], does: 'Ping' },
  { caps: ['H'], does: 'Salve' },
  { caps: ['F1'], does: 'Hide panels' },
  { caps: ['Esc'], does: 'Pause', fixed: true },
];

const SAMPLE_WORDS: ControlsWords = {
  title: 'Controls', done: 'Done', mouse: { left: 'Left', right: 'Right', middle: 'Wheel' },
  hint: 'Press a row to change its key', waitFor: (d) => `Press a key for ${d}`, fixed: 'This key cannot be changed',
  shares: (d) => `Shares a key with ${d}`, change: 'Press to change its key',
};

// The sample keeps what was rebound for as long as the page is open.
const bound: [Binding[], Binding[]] = [LEFT.map((b) => ({ ...b, caps: [...b.caps] })), RIGHT.map((b) => ({ ...b, caps: [...b.caps] }))];
let listen: Listen | null = null;

const sample = (name: string, title: string, over: 'ground' | 'world'): NamedScreen => ({
  name, title, world: over === 'world',
  build: (ui) => controlsScreen({
    left: bound[0], right: bound[1], over, listen, words: SAMPLE_WORDS, capOf,
    onListen: (l) => { listen = l; },
    onSet: (l, cap) => { bound[l.side][l.row].caps[l.cap] = cap; },
    onDone: () => go(over === 'ground' ? 'title' : 'pause'),
  }, ui),
});

export const SCREENS: NamedScreen[] = [
  sample('controls', 'Controls, from the title', 'ground'),
  sample('controls-play', 'Controls, from the pause', 'world'),
];
