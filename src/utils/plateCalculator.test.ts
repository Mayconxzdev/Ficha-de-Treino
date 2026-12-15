import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePlatesPerSide } from './plateCalculator';

test('calculatePlatesPerSide breaks down standard kg barbell loads accurately', () => {
  const res = calculatePlatesPerSide(100, 20, 'kg');
  assert.equal(res.perSideWeight, 40);
  assert.equal(res.achievedTotal, 100);
  assert.equal(res.remainderPerSide, 0);
  assert.deepEqual(res.platesPerSide, [
    { plate: 25, count: 1 },
    { plate: 15, count: 1 },
  ]);
});

test('calculatePlatesPerSide handles fractional kg loads and remainder warnings cleanly', () => {
  const exact = calculatePlatesPerSide(67.5, 20, 'kg');
  assert.equal(exact.achievedTotal, 67.5);
  assert.equal(exact.remainderPerSide, 0);
  assert.deepEqual(exact.platesPerSide, [
    { plate: 20, count: 1 },
    { plate: 2.5, count: 1 },
    { plate: 1.25, count: 1 },
  ]);

  const odd = calculatePlatesPerSide(61, 20, 'kg');
  assert.equal(odd.achievedTotal, 60);
  assert.equal(odd.remainderPerSide, 0.5);
});

test('calculatePlatesPerSide supports lb plates and zero-bar machines', () => {
  const lb = calculatePlatesPerSide(225, 45, 'lb');
  assert.equal(lb.achievedTotal, 225);
  assert.deepEqual(lb.platesPerSide, [{ plate: 45, count: 2 }]);

  const machine = calculatePlatesPerSide(80, 0, 'kg');
  assert.equal(machine.achievedTotal, 80);
  assert.deepEqual(machine.platesPerSide, [
    { plate: 25, count: 1 },
    { plate: 15, count: 1 },
  ]);
});
