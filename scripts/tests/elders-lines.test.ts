// What the kill page of an older animal says it left (docs/rpg/DESIGN.md 8.2): only what the fight and its site show.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';

test('the Paroha are not said to fall with the Mahakantak: its adds stand on after it dies', () => {
  assert.doesNotMatch(tx('beast.kill:elder_thorn'), /fell over|fell (down )?with it|fell when/i);
});

test('the Mahajat roost is not said to hold bones: the site places no blocks', () => {
  assert.doesNotMatch(tx('beast.kill:elder_bat'), /\bbones?\b/i);
});
