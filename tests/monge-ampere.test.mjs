import test from 'node:test';
import assert from 'node:assert/strict';
import { residual } from '../doc/lab/monge-ampere/solver.mjs';
import { CASES } from '../doc/lab/monge-ampere/exact.mjs';
import { METHODS, problem } from '../doc/lab/monge-ampere/problem.mjs';
import { samplePlane } from '../doc/lab/plane.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('each case has the determinant it says', () => {
  const h = 1e-4;
  for (const [name, { u, f }] of Object.entries(CASES)) {
    const [x, y] = [0.4, 0.7];
    const xx = (u(x + h, y) - 2 * u(x, y) + u(x - h, y)) / h ** 2;
    const yy = (u(x, y + h) - 2 * u(x, y) + u(x, y - h)) / h ** 2;
    const xy = (u(x + h, y + h) - u(x + h, y - h) - u(x - h, y + h) + u(x - h, y - h)) / (4 * h * h);
    near((xx * yy - xy * xy) / f(x, y), 1, 1e-5, name);
  }
});

test('a quadratic solves the grid equations exactly', () => {
  const u = samplePlane(CASES.bowl.u, 8);
  assert.ok(Math.max(...residual(u, samplePlane(CASES.bowl.f, 8), 8).map(Math.abs)) < 1e-10);
});

test('both methods find the convex solution, and the other sign the concave one', () => {
  for (const scheme of Object.keys(METHODS)) {
    for (const branch of ['convex', 'concave']) {
      const run = simulate(problem, { scheme, branch, cells: 16 });
      run.advance(1000);
      const { residual, error } = run.measure();
      assert.ok(residual < 1e-6, `${scheme} ${branch} ${residual}`);
      const centre = 8 * 17 + 8;
      if (branch === 'convex') assert.ok(error < 1e-3);
      else assert.ok(run.u[centre] > run.reference()[centre] + 0.5);
    }
  }
});

test('second order where smooth, slower at the singular corner', () => {
  near(observedOrder(converge(problem, {}, 800, [8, 16, 32])), 2, 0.1, 'exponential');
  assert.ok(observedOrder(converge(problem, { initial: 'sphere' }, 800, [8, 16, 32])) < 1);
});
