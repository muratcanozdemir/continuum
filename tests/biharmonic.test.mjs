import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, residual, sweep } from '../doc/lab/biharmonic/solver.mjs';
import { LOADS, MANUFACTURED, METHODS, problem } from '../doc/lab/biharmonic/problem.mjs';
import { brush, samplePlane } from '../doc/lab/plane.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the manufactured load fits its answer', () => {
  const { u, f } = MANUFACTURED;
  const h = 1e-2;
  const lap = (g) => (x, y) => (g(x + h, y) + g(x - h, y) + g(x, y + h) + g(x, y - h) - 4 * g(x, y)) / h ** 2;
  near(lap(lap(u))(0.3, 0.6) / f(0.3, 0.6), 1, 1e-2, 'load');
});

test('the sweep solves the same equations as the operator', () => {
  const n = 8;
  const f = samplePlane((x, y) => 1 + x * y, n);
  for (const edges of ['clamped', 'supported']) {
    const u = new Float64Array(f.length);
    for (let i = 0; i < 3000; i++) sweep(u, f, n, edges);
    assert.ok(Math.max(...residual(u, f, n, edges).map(Math.abs)) < 1e-6, edges);
    assert.equal(apply(u, n, edges)[0], 0);
  }
});

test('the textbook deflections of a square plate', () => {
  for (const [edges, at] of [['clamped', 0.00126532], ['supported', 0.00406235]]) {
    const run = simulate(problem, { edges, cells: 64 });
    run.advance(60);
    near(run.u[32 * 65 + 32] / 700, at, 3e-6, edges);
  }
});

test('second order, against each kind of reference', () => {
  for (const config of [{ initial: 'wave' }, { edges: 'supported', initial: 'gaussian' }, { initial: 'gaussian' }]) {
    const rows = converge(problem, config, 80, [16, 32, 64]);
    near(observedOrder(rows), 2, 0.3, JSON.stringify(config));
  }
});

test('every load is solved by every method', () => {
  const drawn = brush(samplePlane(() => 0, 64), 0.5, 0.5);
  for (const initial of [...Object.keys(LOADS), 'drawn']) {
    for (const scheme of Object.keys(METHODS)) {
      const run = simulate(problem, { initial, scheme, drawn, cells: 8 });
      run.advance(600);
      const { residual, error } = run.measure();
      assert.ok(residual < 1e-6 && Number.isFinite(error), `${initial} ${scheme} ${residual}`);
    }
  }
});
