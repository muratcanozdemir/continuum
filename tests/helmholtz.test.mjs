import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, direct, residual } from '../doc/lab/helmholtz/solver.mjs';
import { METHODS, nearestResonance, problem } from '../doc/lab/helmholtz/problem.mjs';
import { PLANE_SHAPES, brush, samplePlane } from '../doc/lab/plane.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the direct solve satisfies the grid equations', () => {
  const n = 16;
  const f = samplePlane((x, y) => x * x - y, n);
  const u = direct(f, n, 11);
  assert.ok(Math.max(...residual(u, f, n, 11).map(Math.abs)) < 1e-9);
  assert.equal(apply(u, n, 11)[0], 0);
});

test('every method solves a positive problem, only two an indefinite one', () => {
  for (const scheme of Object.keys(METHODS)) {
    const run = simulate(problem, { scheme, k: 3, cells: 16 });
    run.advance(scheme === 'direct' ? 1 : 800);
    assert.ok(run.measure().residual < 1e-6, `${scheme} ${run.measure().residual}`);
    const hard = simulate(problem, { scheme, k: 12, cells: 16 });
    hard.advance(scheme === 'direct' ? 1 : 2000);
    assert.equal(hard.blownUp, scheme === 'gauss-seidel', scheme);
    if (!hard.blownUp) assert.ok(hard.measure().residual < 1e-6, `${scheme} ${hard.measure().residual}`);
  }
});

test('the error is second order, for every source', () => {
  near(observedOrder(converge(problem, {}, 1, [32, 64, 128])), 2, 0.1, 'bump');
  for (const initial of Object.keys(PLANE_SHAPES)) {
    const size = Math.max(...problem({ initial, k: 3 }, 32).reference().map(Math.abs));
    assert.ok(converge(problem, { initial, k: 3 }, 1, [32])[0].error < 0.1 * size, initial);
  }
  const drawn = brush(samplePlane(() => 0, 64), 0.5, 0.5);
  assert.ok(converge(problem, { initial: 'drawn', drawn }, 1, [32])[0].error < 0.05);
});

test('resonances are found', () => {
  near(nearestResonance(4), Math.PI * Math.SQRT2, 1e-12, 'first');
  near(nearestResonance(9), Math.PI * Math.sqrt(8), 1e-12, 'two two');
});
