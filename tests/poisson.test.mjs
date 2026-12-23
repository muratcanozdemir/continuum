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
      // A square of source has jumps, which a coarse grid places only roughly:
      // on 16 cells its nodes cover a twelfth more than the square does.
      assert.ok(residual < 1e-6 && error < 0.12, `${initial} ${scheme} ${residual} ${error}`);
    }
  }
});

test('the error is second order', () => {
  near(observedOrder(converge(problem, { initial: 'gaussian', scheme: 'multigrid' }, 30, [16, 32, 64])), 2, 0.2, 'bump');
});

test('held edges add the Laplace solution, and the grid reaches it', () => {
  for (const boundary of ['sine', 'top', 'waves', 'saddle']) {
    const run = simulate(problem, { boundary, scheme: 'multigrid' });
    run.advance(30);
    assert.ok(run.measure().residual < 1e-6 && run.measure().error < 0.05, `${boundary} ${run.measure().error}`);
  }
  near(observedOrder(converge(problem, { initial: 'gaussian', boundary: 'sine', scheme: 'multigrid' }, 30, [16, 32, 64])), 2, 0.2, 'hot side');
});

test('a painted source is solved', () => {
  const drawn = brush(samplePlane(() => 0, 64), 0.5, 0.5);
  const run = simulate(problem, { initial: 'drawn', drawn, scheme: 'multigrid' });
  run.advance(30);
  assert.ok(run.measure().error < 0.05 && Math.max(...run.u) > 0.1);
});

test('the sine modes of a square source are those of the square itself', () => {
  // The same series, with each coefficient integrated by hand.
  const c = (m) => (2 * (Math.cos(0.3 * m * Math.PI) - Math.cos(0.6 * m * Math.PI))) / (m * Math.PI);
  let middle = 0;
  for (let p = 1; p < 400; p += 2) {
    for (let q = 1; q < 400; q += 2) {
      middle += (STRENGTH * c(p) * c(q) * Math.sin((p * Math.PI) / 2) * Math.sin((q * Math.PI) / 2)) / (Math.PI ** 2 * (p * p + q * q));
    }
  }
  near(problem({ initial: 'square' }, 2).reference(0)[4], middle, 0.001, 'middle');
});
