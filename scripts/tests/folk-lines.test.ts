// What a townsperson says when trade opens (plan F.1 and F.2, text/README.md): the first trade of the crew, the first
// trade after each first kill of the eight, the Deserter's line on the burrower, then what the hour holds. Each line said
// once is said once for the crew: the host sets its flag when trade opens, and the next trade, by anyone, says the next.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText } from '../../src/core/text';
import { NPCS, folkOccasion } from '../../src/data/npcs';
import { talk } from '../../src/sim/actions';
import { crew, put } from './codexlib';

const id = (who: string, flags: string[], ev: string | null = null, night = false): string | null => folkOccasion(who, new Set(flags), ev, night)?.id ?? null;

test('the order of the occasions', () => {
  assert.equal(id('wayfinder', []), 'folk.meet:wayfinder');
  assert.equal(id('wayfinder', ['told:wayfinder.meet']), null);
  assert.equal(id('wayfinder', ['told:wayfinder.meet'], null, true), 'folk.night:wayfinder');
  assert.equal(id('wayfinder', ['told:wayfinder.meet'], 'moon', true), 'folk.dark:wayfinder');
  assert.equal(id('wayfinder', ['told:wayfinder.meet'], 'raid', true), 'folk.attack:wayfinder');
  assert.equal(id('wayfinder', ['told:wayfinder.meet', 'boss:1', 'boss:3'], 'raid'), 'folk.stage:wayfinder.1');
  assert.equal(id('wayfinder', ['told:wayfinder.meet', 'boss:1', 'boss:3', 'told:wayfinder.1']), 'folk.stage:wayfinder.3');
  // a stage with no line for that townsperson is passed over
  assert.equal(id('tinker', ['told:tinker.meet', 'boss:1']), null);
  assert.equal(id('deserter', ['told:deserter.meet', 'boss:2']), 'folk.extra:deserter.burrower');
  assert.equal(id('deserter', ['told:deserter.meet', 'boss:2', 'told:deserter.burrower', 'boss:3']), 'folk.stage:deserter.3');
});

test('every townsperson has a line for every occasion of the hour, and for the turn and the end where they are housed by then', () => {
  for (const n of NPCS) {
    for (const s of ['meet', 'night', 'dark', 'attack', 'buy', 'sell', 'short']) assert.ok(hasText(`folk.${s}:${n.key}`), `folk.${s}:${n.key}`);
    // one who comes on a first kill has no line for that kill: it is their meeting
    const comes = /^boss:(\d)$/.exec(n.need.flag ?? '');
    for (const k of [3, 8]) if (!comes || +comes[1] < k) assert.ok(hasText(`folk.stage:${n.key}.${k}`), `folk.stage:${n.key}.${k}`);
  }
});

test('the host marks a line said once as said, for the crew, when trade opens', () => {
  const r = crew({ flags: ['started', 'boss:1', 'boss:2', 'boss:3', 'npc:wayfinder'] });
  const m = put(r, 'n_wayfinder', 2.5, r.store.top, 2.5);
  const said = (): string | null => id('wayfinder', [...r.sim.flags]);
  assert.equal(said(), 'folk.meet:wayfinder');
  talk(r.sim, r.a, m.id);
  assert.ok(r.sim.flags.has('told:wayfinder.meet'));
  assert.equal(said(), 'folk.stage:wayfinder.1');
  talk(r.sim, r.b, m.id);
  assert.equal(said(), 'folk.stage:wayfinder.2', 'the other player\'s trade said the next');
  talk(r.sim, r.a, m.id); talk(r.sim, r.a, m.id);
  assert.ok(r.sim.flags.has('told:wayfinder.3'));
  assert.equal(said(), null);
});
