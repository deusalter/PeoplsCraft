import assert from 'node:assert/strict';
import test from 'node:test';
import { BossMotion } from '../../src/render/bossMotion';

test('banking follows the short arc across north and eases with gait at different frame rates', () => {
  for (const hz of [30, 60, 120]) {
    const motion = new BossMotion();
    motion.sample(0, Math.PI - 0.01, 0, 0, 0);
    for (let i = 1; i <= hz / 2; i++) motion.sample(1 / hz, -Math.PI - 0.01 + i / hz, 0.7, 0, 0);
    assert.ok(Math.abs(motion.turn - 0.19 * (1 - Math.exp(-5))) < 1e-6);
    assert.ok(motion.walk > 0.69);
    motion.sample(1 / hz, -Math.PI + 0.49, 0, 1, 0);
    assert.ok(motion.walk > 0.5 && motion.walk < 0.7);
    assert.ok(motion.stagger > 0 && motion.stagger < 1);
    for (let i = 0; i < hz; i++) motion.sample(1 / hz, -Math.PI + 0.49, 0, 0, 0);
    assert.ok(motion.walk < 0.001 && motion.turn < 0.001 && motion.stagger === 0);
  }
});

test('a posture break slows the current rotation without rewinding or jumping on recovery', () => {
  const motion = new BossMotion();
  motion.sample(0, 0, 0, 0, 10000);
  for (let i = 1; i <= 60; i++) {
    const previous = motion.spin;
    motion.sample(1 / 60, 0, 0, i < 30 ? 1 : 0, 10000 + i * 0.07);
    const delta = motion.spin - previous;
    assert.ok(delta > 0 && delta <= 0.070001);
    if (i === 29) assert.ok(delta < 0.021);
    if (i === 60) assert.ok(delta > 0.069);
  }
});

test('a second downstroke starts at the displayed wing angle and body pose', () => {
  const motion = new BossMotion();
  motion.release(0, 1, 0);
  for (const left of [1, 0.9, 0.8, 0.7, 0.5]) motion.release(left, 0, left);
  const pose = () => [motion.stroke, motion.strokeMix, motion.wind, motion.strike];
  const last = pose();
  assert.ok(motion.stroke > 0.95);
  motion.release(1, 0, 1);
  pose().forEach((component, i) => assert.ok(Math.abs(component - last[i]) < 1e-12));
  motion.release(0.83, 0, 1);
  assert.ok(motion.stroke < 0.7, 'the wing lifts for another beat');
  motion.release(0.6, 0, 1);
  assert.ok(motion.stroke > 0.99);
  motion.release(0, 0, 0);
  assert.deepEqual(pose(), [0, 0, 0, 0]);
});
