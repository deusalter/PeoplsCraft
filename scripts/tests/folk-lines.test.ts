// What a townsperson says when trade opens (plan F.1 and F.2, text/README.md): the first trade of the crew, the first
// trade after each first kill of the eight, the Deserter's line on the burrower, then what the hour holds. Each line said
// once is said once for the crew: the host sets its flag when trade opens, and the next trade, by anyone, says the next.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText, textIds, tx } from '../../src/core/text';
import { MOB_LIST } from '../../src/data/mobs';
import { NPCS, folkHour, folkOccasion } from '../../src/data/npcs';
import { talk } from '../../src/sim/actions';
import { crew, put, toasts } from './codexlib';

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

test('two players who open trade at the same step are each told the line the host marked for them, before the flags reach them', () => {
  const r = crew({ flags: ['started', 'boss:1', 'npc:wayfinder'] });
  const m = put(r, 'n_wayfinder', 2.5, r.store.top, 2.5), opened = new Map<number, { said?: string }>();
  r.sim.sink.send = (slot, msg) => { if (msg.t === 'open') opened.set(slot, msg); };
  talk(r.sim, r.a, m.id); talk(r.sim, r.b, m.id);
  assert.equal(opened.get(r.a.slot)?.said, 'folk.meet:wayfinder');
  assert.equal(opened.get(r.b.slot)?.said, 'folk.stage:wayfinder.1');
  talk(r.sim, r.a, m.id);
  assert.equal(opened.get(r.a.slot)?.said, undefined, 'nothing left to say once');
  // a client told nothing chooses only from the hour, whatever its flags still hold
  assert.equal(folkHour('wayfinder', null, false), null);
  assert.equal(folkHour('wayfinder', 'moon', true), 'folk.dark:wayfinder');
});

const said = (r: ReturnType<typeof crew>, key: string): number => r.ev.filter(([, e]) => e[0] === 'sy' && e[2] === key).length;

test('a townsperson speaks unasked to a player who stands near and does not trade, and not again for a while', () => {
  const r = crew({ flags: ['started', 'npc:wayfinder'] }), top = r.store.top;
  r.sim.shared.homes.push({ x: 20, y: top, z: 20, npc: 'wayfinder' });
  const m = put(r, 'n_wayfinder', 2.5, top, 6.5);
  r.b.body.teleport(40.5, top, 40.5);
  // Ada is 6 off: too far
  for (let i = 0; i < 8; i++) r.sim.npcs.tick(1);
  assert.equal(said(r, 'folk.idle:wayfinder'), 0, 'nothing said to a player 6 strides off');
  r.a.body.teleport(2.5, top, 3.5);
  for (let i = 0; i < 4; i++) r.sim.npcs.tick(1);
  assert.equal(said(r, 'folk.idle:wayfinder'), 0, 'nothing in the first four seconds');
  for (let i = 0; i < 2; i++) r.sim.npcs.tick(1);
  assert.equal(said(r, 'folk.idle:wayfinder'), 1, 'one line after five seconds near');
  const ev = r.ev.find(([, e]) => e[0] === 'sy')!;
  assert.equal(ev[1][1], m.id, 'over the townsperson\'s head');
  assert.ok(hasText('folk.idle:wayfinder'));
  for (let i = 0; i < 20; i++) r.sim.npcs.tick(1);
  assert.equal(said(r, 'folk.idle:wayfinder'), 1, 'nothing more for thirty seconds');
  for (let i = 0; i < 12; i++) r.sim.npcs.tick(1);
  assert.equal(said(r, 'folk.idle:wayfinder'), 2, 'then once more');
  // while Ada trades, nothing unasked
  talk(r.sim, r.a, m.id);
  for (let i = 0; i < 60; i++) r.sim.npcs.tick(1);
  assert.equal(said(r, 'folk.idle:wayfinder'), 2, 'nothing said while trade is open');
});

test('a townsperson whose bed is broken says the leaving line to the crew as they go', () => {
  const r = crew({ flags: ['started', 'npc:smith'] }), top = r.store.top;
  r.sim.shared.homes.push({ x: 20, y: top, z: 20, npc: 'smith' });
  r.sim.npcs.removeBed(20, top, 20);
  const t = toasts(r);
  assert.ok(t.includes(tx('folk.leave:smith')), 'the line of the smith is said to everyone');
  assert.ok(t.indexOf(tx('folk.leave:smith')) > t.indexOf(tx('toast:folk_leaves', { name: NPCS.find((n) => n.key === 'smith')!.name })), 'after the toast that she leaves');
  assert.ok(!r.sim.flags.has('npc:smith'));
  for (const n of NPCS) assert.ok(hasText('folk.leave:' + n.key) && hasText('folk.idle:' + n.key), n.key);
});

test('householder notch 3: each townsperson tells once what each killing let loose, and the eight killed open their born step', () => {
  assert.equal(id('smith', ['told:smith.meet', 'boss:1', 'told:smith.1', 'boss:5', 'told:smith.5']), null, 'nothing loose before the notch');
  const f = ['told:smith.meet', 'boss:1', 'told:smith.1', 'boss:5', 'told:smith.5', 'notch:h.3'];
  assert.equal(id('smith', f), 'folk.loose:smith.1');
  assert.equal(id('smith', [...f, 'told:smith.loose1']), 'folk.loose:smith.5');
  assert.equal(id('smith', [...f, 'told:smith.loose1', 'told:smith.loose5']), null);
  assert.equal(id('deserter', ['told:deserter.meet', 'boss:2', 'told:deserter.burrower', 'notch:h.3']), null, 'the Deserter has none');
  for (const n of NPCS) if (n.key !== 'deserter') for (let k = 1; k <= 8; k++) assert.ok(hasText(`folk.loose:${n.key}.${k}`), `folk.loose:${n.key}.${k}`);

  const r = crew({ flags: ['started', 'boss:1', 'boss:4', 'npc:wayfinder'] });
  r.sim.codex.tick();
  assert.ok(!r.sim.flags.has('cx:b_colossus.born'), 'no born step before the notch');
  r.sim.addFlag('notch:h.3');
  r.sim.codex.tick();
  assert.ok(r.sim.flags.has('cx:b_colossus.born') && r.sim.flags.has('cx:b_sporemother.born'), 'the born step of each one killed');
  assert.ok(!r.sim.flags.has('cx:b_maw.born'), 'not of one alive');
  const m = put(r, 'n_wayfinder', 2.5, r.store.top, 2.5);
  for (let i = 0; i < 5; i++) talk(r.sim, r.a, m.id);
  assert.ok(r.sim.flags.has('told:wayfinder.loose1') && r.sim.flags.has('told:wayfinder.loose4'), 'said at the counter');
});

test('what boss:4 and boss:6 let loose is told as the game has it: their kinds come up near a gate on this side, and none says they stay away', () => {
  const ids = [...NPCS.filter((n) => n.key !== 'deserter').flatMap((n) => [`folk.loose:${n.key}.4`, `folk.loose:${n.key}.6`]), 'eight.born:b_sporemother', 'eight.born:b_luminarch'];
  for (const k of ids) assert.doesNotMatch(tx(k), /nothing new|no new kind|stay far off|went quiet|thinner/, k);
  for (const k of ['eight.born:b_sporemother', 'eight.born:b_luminarch']) assert.match(tx(k), /gate/, k);
});

const told = (): string[] => textIds().filter((k) => /^(folk\.[a-z]+:|eight\.born:)/.test(k));

test('no householder says they went Under: none of them has seen it', () => {
  for (const k of told()) assert.doesNotMatch(tx(k), /\b(I|we) (\w+ ){0,2}(walked|went|go|gone|been)( down)? Under\b/i, k);
  // what Guhamat's death let loose is its host coming up by a gate, not its host going hungry below
  for (const n of NPCS) if (hasText(`folk.loose:${n.key}.4`)) assert.doesNotMatch(tx(`folk.loose:${n.key}.4`), /nothing to eat|hungry|nothing grew/, n.key);
});

test('the smith tells of Antar after Guhamāt as her counter has it: she sells the bars from boss:4', () => {
  const smith = NPCS.find((n) => n.key === 'smith')!;
  assert.ok(smith.goods.some(([k, , , f]) => k === 'umbrite_bar' && f === 'boss:4'), 'Antar Bar on sale from boss:4');
  assert.doesNotMatch(tx('folk.loose:smith.4'), /nobody has found|no more|none of that metal/, 'folk.loose:smith.4');
  assert.match(tx('folk.loose:smith.4'), /Antar/);
});

test('what a march takes is told as the game has it: what draws comes out of a chest, the chest and the worked pieces stay', () => {
  const ids = [...NPCS.map((n) => `folk.loose:${n.key}.2`).filter(hasText), 'eight.born:b_maw'];
  for (const k of ids) assert.doesNotMatch(tx(k), /worked piece[^.]*burn|burn[^.]*worked piece|carry off chests|what (is|was) in (a|the) chests?/, k);
});

test('the hardening after each kill is told as the game has it: hostile kinds only, a step at a time, and nothing else changes', () => {
  for (const k of told()) assert.doesNotMatch(tx(k), /\bevery (animal|beast|kind)\b|\bthe (animals|beasts)\b[^.]*\b(harder|longer|more)\b|two blows where|hide comes off thicker|feed a small one longer|charm does less/i, k);
});

test('what boss:5 let loose is told as the game has it: Jatu out over open ground at night, aimed as any feeder aims', () => {
  for (const k of told()) assert.doesNotMatch(tx(k), /shines?\b[^.]*\bbelt|drying racks?|birds off/i, k);
});

test('the dark night is told as the game has it: the moon\'s kinds come up beside the usual night packs, which are not kept off', () => {
  // the moon raises its own rules threefold (spawn.ts weightOf) and holds none of the others back
  assert.ok(MOB_LIST.some((d) => d.hostile && d.spawn?.some((s) => s.where === 'surface' && s.time === 'night' && !s.event && !s.flag)), 'a night pack with no event');
  for (const k of told()) assert.doesNotMatch(tx(k), /(every|all the) other (pack|kind)s? (stayed|kept) (off|away)|nothing else came/i, k);
});
