import test from 'node:test';
import assert from 'node:assert/strict';
import { STRENGTH, problem } from '../doc/lab/poisson/problem.mjs';
import { METHODS } from '../doc/lab/stationary.mjs';
import { PLANE_SHAPES, brush, samplePlane } from '../doc/lab/plane.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('one mode of source is divided by its number', () => {
  const p = problem({ initial: 'mode' }, 20);
  const k = 5 * 21 + 3;
  const source = STRENGTH * PLANE_SHAPES.mode.f(3 / 20, 5 / 20);
  near(p.reference(0)[k], source / (13 * Math.PI ** 2), 1e-9, 'mode');
});

test('every method solves every source', () => {
  for (const initial of Object.keys(PLANE_SHAPES)) {
    for (const scheme of Object.keys(METHODS)) {
      const run = simulate(problem, { initial, scheme, cells: 16 });
      run.advance(1500);
      const { residual, error } = run.measure();
      // A square of source has jumps, which a coarse grid places only roughly.
      assert.ok(residual < 1e-6 && error < 0.1, `${initial} ${scheme} ${residual} ${error}`);
    }
  }
});

test('the error is second order', () => {
  near(observedOrder(converge(problem, { initial: 'gaussian', scheme: 'multigrid' }, 30, [16, 32, 64])), 2, 0.2, 'bump');
});

test('a painted source is solved', () => {
  const drawn = brush(samplePlane(() => 0, 64), 0.5, 0.5);
  const run = simulate(problem, { initial: 'drawn', drawn, scheme: 'multigrid' });
  run.advance(30);
  assert.ok(run.measure().error < 0.05 && Math.max(...run.u) > 0.1);
});
