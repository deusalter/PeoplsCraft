// One key, one thing. The interface takes its keys before the game sees them (src/ui/play/keys.ts stops the event), so
// a key in its table that the body or the game also reads is a thing that can never be done: that is how the parry
// on G and the dash on V were lost. And a key read by two files of the game does two things at one press: that is how
// holding R to sprint let the burst go. This reads the sources, so a new binding is checked the day it is written.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { DoubleTap } from '../../src/client/taps';
import { combatReadyModel } from '../../src/ui/models/combatReady';
import type { PlayHost } from '../../src/ui/play/host';
import { KEYS, routeKey, type KeyGame } from '../../src/ui/play/keys';

const ROOT = process.cwd();
/** The files whose reads of the keyboard are the game's own: the body, the game's tick, and the client's parts. */
const GAME_FILES = ['src/sim/body.ts', 'src/game.ts', ...readdirSync(join(ROOT, 'src/client')).filter((f) => f.endsWith('.ts')).map((f) => 'src/client/' + f)];
const READ = /\.(?:hit|down)\('([A-Za-z0-9]+)'\)/g;
/** Every key code each file reads through Input. */
function reads(): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const f of GAME_FILES) for (const m of readFileSync(join(ROOT, f), 'utf8').matchAll(READ)) {
    if (!out.has(m[1])) out.set(m[1], new Set());
    out.get(m[1])!.add(f);
  }
  return out;
}

/** Keys the interface's table holds that the game may read all the same, each with why it is no clash. */
const TAKEN_AND_READ: Record<string, string> = {};
/** Keys two files of the game read, each with why one press does not do two things. */
const SHARED: Record<string, string> = {
  KeyR: 'held it sprints (body.ts); tapped twice it lets the burst go (game.ts): a hold is never two taps',
  ControlLeft: 'held it sprints (body.ts); with Q it drops the whole stack (game.ts): a modifier there, never an act',
  ControlRight: 'as ControlLeft',
  Space: 'jump, swim and wings in the body; skipping a cutscene in the game, while the body does not move',
};

test('no key of the interface\'s table is read by the body or the game', () => {
  const r = reads();
  const lost = Object.keys(KEYS).filter((k) => r.has(k) && !TAKEN_AND_READ[k]).map((k) => `${k} (${KEYS[k]}) is also read in ${[...r.get(k)!].join(', ')}`);
  assert.deepEqual(lost, [], 'the interface stops these keys before the game sees them');
  for (const k of Object.keys(TAKEN_AND_READ)) assert.ok(KEYS[k] && r.has(k), `${k} is excused but is no longer both in the table and read: take it out of TAKEN_AND_READ`);
});

test('no key is read by two files of the game unless it is listed with its reason', () => {
  const r = reads();
  const twice = [...r].filter(([k, files]) => files.size > 1 && !SHARED[k]).map(([k, files]) => `${k} in ${[...files].join(' and ')}`);
  assert.deepEqual(twice, []);
  for (const k of Object.keys(SHARED)) assert.ok((r.get(k)?.size ?? 0) > 1, `${k} is listed as shared but one file reads it now: take it out of SHARED`);
});

test('a double tap: two presses within the gap, never a hold, never three for two', () => {
  const t = new DoubleTap(0.3);
  assert.equal(t.press(1.0), false, 'the first press');
  assert.equal(t.press(1.2), true, 'the second within the gap');
  assert.equal(t.press(1.3), false, 'a third press starts again: it is not a second double');
  assert.equal(t.press(1.5), true);
  assert.equal(t.press(3.0), false);
  assert.equal(t.press(3.31), false, 'too late: this press is a first press');
  assert.equal(t.press(3.5), true);
});

test('Escape skips a cutscene that is playing, and pauses when none is', () => {
  const did: string[] = [];
  let playing = true;
  const g = {
    ready: true, menu: { open: false, dead: false, pause: () => { did.push('pause'); }, escape: () => { did.push('escape'); } },
    stats: { dead: false }, input: { locked: true }, win: {}, chatOpen: () => false,
    skipCutscene: () => { if (!playing) return false; playing = false; did.push('skip'); return true; },
  } as unknown as KeyGame;
  const esc = { code: 'Escape', repeat: false, target: null } as unknown as KeyboardEvent;
  const host = { modal: false } as unknown as PlayHost;
  assert.equal(routeKey(esc, host, g), true);
  assert.equal(routeKey(esc, host, g), true);
  assert.deepEqual(did, ['skip', 'pause'], 'the first Escape ends the cutscene, the next one pauses');
});

test('a key the HUD names for a combat tool is a key the game reads, and not one the interface takes', () => {
  const r = reads();
  for (const pip of combatReadyModel(null).pips) {
    if (!pip.keyHint) continue;
    const code = 'Key' + pip.keyHint;
    assert.ok(r.has(code), `the HUD shows ${pip.keyHint} for ${pip.key}, and nothing in the game reads ${code}`);
    assert.equal(KEYS[code], undefined, `the HUD shows ${pip.keyHint} for ${pip.key}, and the interface takes that key for ${KEYS[code]}`);
  }
});
