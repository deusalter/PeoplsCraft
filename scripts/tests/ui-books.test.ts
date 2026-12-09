// Unit tests for Journal Crew selection stability across roster changes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { type Member, Social } from '../../src/client/social';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import { journalView } from '../../src/ui/play/books';
import type { PlayGame } from '../../src/ui/play/game';

function fakeMember(slot: number, name: string, self = false): Member {
  return { slot, name, dim: 0, level: 5, armor: ['', '', ''], held: '', bed: null, sk: '', self, x: 0, z: 0, placed: true, flags: 0, lost: false };
}

function fakeGame(members: Member[]): PlayGame {
  const social = new Social();
  social.slot = members.find((m) => m.self)?.slot ?? 1;
  for (const m of members) social.members.set(m.slot, m);
  return {
    inv: new Inventory(),
    stats: new PlayerStats(),
    rpg: new RpgMirror(),
    social,
    flags: new Set<string>(),
    dim: 0,
    clock: 0.25,
    player: { x: 0, y: 64, z: 0 },
    quests: { index: 0, target: null, tracker: () => ({ key: '', title: '', have: 0, need: 0, where: '' }) },
  } as unknown as PlayGame;
}

test('Journal Crew selection follows the chosen player across joins and leaves', () => {
  const g = fakeGame([
    fakeMember(1, 'Ada', true),
    fakeMember(2, 'Bea'),
    fakeMember(3, 'Cy'),
    fakeMember(4, 'Eva'),
  ]);
  const v0 = journalView(g, () => {});
  v0.onSection('crew');
  // Choose Cy (index 2, slot 3)
  v0.onChoose(2);
  const v1 = journalView(g, () => {});
  assert.equal(v1.crew[v1.member].name, 'Cy');

  // Bea (slot 2) leaves -> Cy moves to index 1, must stay selected (not jump to Eva at index 2)
  g.social.members.delete(2);
  const v2 = journalView(g, () => {});
  assert.equal(v2.crew[v2.member].name, 'Cy', 'Cy stays selected when Bea leaves');

  // Dee (slot 2) joins before Cy -> Cy moves back to index 2, must stay selected
  g.social.members.set(2, fakeMember(2, 'Dee'));
  const v3 = journalView(g, () => {});
  assert.equal(v3.crew[v3.member].name, 'Cy', 'Cy stays selected when Dee joins before them');
});
