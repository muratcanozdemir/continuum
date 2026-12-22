import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, hotTop } from '../doc/lab/laplace/exact.mjs';
import { problem } from '../doc/lab/laplace/problem.mjs';
import { METHODS } from '../doc/lab/stationary.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('each case is harmonic', () => {
  const h = 1e-3;
  for (const [name, { f }] of Object.entries(CASES)) {
    for (const [x, y] of [[0.3, 0.4], [0.7, 0.8]]) {
      near((f(x + h, y) + f(x - h, y) + f(x, y + h) + f(x, y - h) - 4 * f(x, y)) / h ** 2, 0, 2e-2, name);
    }
  }
  // By symmetry, four such problems add up to the constant 1.
  near(hotTop(0.5, 0.5), 0.25, 1e-9, 'centre');
  assert.deepEqual([hotTop(0, 1), hotTop(0, 0.5), hotTop(0.5, 1)], [0.5, 0, 1]);
});

test('every method reaches the same answer on every case', () => {
  for (const initial of Object.keys(CASES)) {
    for (const scheme of Object.keys(METHODS)) {
      const run = simulate(problem, { initial, scheme, cells: 16 });
      assert.ok(run.measure().error > 0.3, 'starts wrong');
      run.advance(1500);
      const { residual, error } = run.measure();
      assert.ok(residual < 1e-6 && error < 0.05, `${initial} ${scheme} ${residual} ${error}`);
    }
  }
});

test('the grid error is second order, and nil for a quadratic', () => {
  near(observedOrder(converge(problem, { initial: 'sine', scheme: 'multigrid' }, 30, [16, 32, 64])), 2, 0.1, 'sine');
  assert.ok(converge(problem, { initial: 'saddle', scheme: 'multigrid' }, 30, [32])[0].error < 1e-9);
});
