// The journal (plan E): the Guide keeps every key of the order of work, its order and its test; seven chapters by the
// names of names.json; three lines to a task, the telling from `house` on and only while a householder is housed; and
// the second list, for what householders ask of a crew, there and empty.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hasText, tx } from '../../src/core/text';
import { CHAPTERS, QUESTS } from '../../src/data/quests';
import { journalModel } from '../../src/ui/models/journal';

// E.2: key, chapter, and the test of "done when"
const E2: [string, number, string][] = [
  ['wood', 1, 'have #log 4'], ['bench', 1, 'craft:workbench'], ['woodpick', 1, 'craft:wood_pickaxe'], ['stonepick', 1, 'craft:stone_pickaxe'],
  ['torch', 1, 'craft:torch'], ['furnace', 1, 'craft:furnace'], ['iron', 2, 'have iron_bar 3'], ['anvil', 2, 'craft:anvil'],
  ['ironpick', 2, 'craft:iron_pickaxe'], ['house', 2, 'npc:wayfinder'], ['idol', 2, 'have verdant_idol 1'], ['boss1', 2, 'boss:1'],
  ['tinker', 3, 'craft:tinker_bench'], ['lumenite', 3, 'have lumenite 3'], ['lumpick', 3, 'craft:lumenite_pickaxe'], ['lure', 3, 'have sunken_lure 1'],
  ['boss2', 3, 'boss:2'], ['emberforge', 3, 'craft:emberforge'], ['cinder', 3, 'have cinder_bar 5'], ['bell', 3, 'have warden_bell 1'],
  ['boss3', 3, 'boss:3'], ['gate1', 4, 'craft:hollow_gate_kit'], ['dim1', 4, 'dim:1'], ['umbrite', 4, 'have umbrite_bar 5'],
  ['censer', 4, 'have spore_censer 1'], ['boss4', 4, 'boss:4'], ['voidkiln', 4, 'craft:voidkiln'], ['noctrium', 4, 'have noctrium_bar 5'],
  ['kite', 5, 'have storm_kite 1'], ['boss5', 5, 'boss:5'], ['gate2', 5, 'craft:rift_gate_kit'], ['dim2', 5, 'dim:2'],
  ['aether', 5, 'have aether_bar 5'], ['lens', 5, 'have prism_lens 1'], ['boss6', 5, 'boss:6'], ['crucible', 6, 'craft:prism_crucible'],
  ['prism', 6, 'have prism_bar 5'], ['slivers', 6, 'have moon_sliver 3'], ['mask', 6, 'have eclipse_mask 1'], ['boss7', 6, 'boss:7'],
  ['eclforge', 6, 'craft:eclipse_forge'], ['eclipse', 6, 'have eclipse_bar 3'], ['key', 6, 'have cairn_key 1'], ['boss8', 6, 'boss:8'],
  ['end', 7, 'never'],
];
const NAMES = JSON.parse(readFileSync('docs/world/names.json', 'utf8')) as { names: { key: string; name: string }[] };

test('every task of E.2, in its order, in its chapter, with its test', () => {
  assert.deepEqual(QUESTS.map((q) => q.key), E2.map((e) => e[0]));
  QUESTS.forEach((q, i) => {
    const [, ch, done] = E2[i];
    assert.equal(q.chapter, CHAPTERS[ch - 1], q.key);
    assert.equal(q.have ? `have ${q.have[0]} ${q.have[1]}` : q.flag, done, q.key);
  });
});

test('seven chapters by the names of names.json, numeral and name joined by a full stop', () => {
  assert.equal(CHAPTERS.length, 7);
  CHAPTERS.forEach((c, i) => {
    const n = NAMES.names.find((e) => e.key === 'chapter:' + (i + 1))!.name;
    assert.match(c, new RegExp('^[IV]+\\. ' + n + '$'));
    assert.ok(!c.includes('·'));
  });
});

test('three lines to a task: the title and the how for each, the telling from house on and only while a householder is housed', () => {
  const house = QUESTS.findIndex((q) => q.key === 'house');
  for (const q of QUESTS) {
    assert.ok(hasText('task.title:' + q.key) && hasText('task.how:' + q.key), q.key);
    assert.equal(hasText('task.said:' + q.key), QUESTS.indexOf(q) >= house, 'a telling from house on, none before: ' + q.key);
  }
  const tasks = (flags: string[]): ReturnType<typeof journalModel>['chapters'][number]['tasks'] => journalModel(12, new Set(flags)).chapters.flatMap((c) => c.tasks);
  assert.ok(tasks([]).every((t) => t.said === null), 'nobody housed: no telling');
  assert.ok(tasks(['npc:deserter']).every((t) => t.said === null), 'the Deserter is no householder');
  const told = tasks(['npc:wayfinder']);
  told.forEach((t, i) => assert.equal(t.said, i >= house ? tx('task.said:' + t.key) : null, t.key));
  assert.deepEqual(told.slice(10, 14).map((t) => t.state), ['done', 'done', 'cur', 'todo']);
  assert.equal(told[0].title, tx('task.title:wood'));
  assert.equal(told[0].how, tx('task.how:wood'));
});

test('the list of what householders ask of a crew is there and empty in step 4, and the last task is never met', () => {
  const m = journalModel(QUESTS.length - 1, new Set(['npc:wayfinder', 'boss:8']));
  assert.deepEqual(m.asked, []);
  assert.equal(QUESTS[QUESTS.length - 1].flag, 'never');
  assert.equal(m.chapters[6].tasks.length, 1);
  assert.equal(m.chapters[6].tasks[0].state, 'cur');
});
