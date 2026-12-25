import test from 'node:test';
import assert from 'node:assert/strict';
import { grow, stepper, BOUNDARIES, SCHEMES } from '../doc/lab/fisher/solver.mjs';
import { fineReference, front, minimumSpeed } from '../doc/lab/fisher/exact.mjs';
import { problem } from '../doc/lab/fisher/problem.mjs';
import { SHAPES } from '../doc/lab/fisher/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the growth step is the logistic solution', () => {
  const [u] = grow(Float64Array.of(0.1), 2, 3);
  near(u, 1 / (1 + 9 * Math.exp(-6)), 1e-15, 'logistic');
  assert.deepEqual([...grow(Float64Array.of(0, 1), 5, 1)], [0, 1]);
});

test('the front satisfies the equation', () => {
  const [D, r, h] = [0.001, 3, 1e-4];
  const u = front({ D, r });
  for (const x of [0.2, 0.25, 0.32]) {
    const t = 0.5;
    const ut = (u(x, t + h) - u(x, t - h)) / (2 * h);
    const uxx = (u(x + h, t) - 2 * u(x, t) + u(x - h, t)) / h ** 2;
    near(ut, D * uxx + r * u(x, t) * (1 - u(x, t)), 1e-4, x);
  }
});

test('a front from a seed moves at about the minimum speed', () => {
  const run = simulate(problem, { initial: 'seed', cells: 200, step: 0.05 });
  const edge = () => run.u.findLastIndex((v) => v > 0.5) * run.dx;
  while (run.time < 1.5) run.advance(1);
  const [a, t] = [edge(), run.time];
  while (run.time < 3) run.advance(1);
  near((edge() - a) / (run.time - t), minimumSpeed(0.0005, 5), 0.02, 'speed');
});

test('the split scheme is second order, the explicit one first in time', () => {
  near(observedOrder(converge(problem, {}, 1, [100, 200, 400])), 2, 0.15, 'split');
  near(observedOrder(converge(problem, { scheme: 'explicit', step: 0.01 }, 0.5, [100, 200, 400])), 1, 0.2, 'explicit');
});

test('the split scheme agrees with a finer Runge-Kutta under every boundary', () => {
  for (const boundary of BOUNDARIES) {
    const rows = converge(problem, { initial: 'gaussian', boundary, D: 0.002 }, 0.4, [50, 100]);
    assert.ok(rows[1].error < rows[0].error && rows[1].error < 0.01, `${boundary} ${rows[1].error}`);
  }
});

test('the reference goes forward from where it was', () => {
  const start = Float64Array.from({ length: 21 }, () => 0.5);
  const reference = fineReference({ start, D: 0.001, r: 1, length: 1, boundary: 'neumann' });
  reference(0.5);
  near(reference(1)[7], grow(Float64Array.of(0.5), 1, 1)[0], 1e-7, 'uniform');
});

test('every choice runs, and the explicit scheme blows up past its limit', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const boundary of BOUNDARIES) {
      for (const scheme of SCHEMES) {
        const run = simulate(problem, { initial, boundary, scheme, cells: 40 });
        run.advance(5);
        const { error, population } = run.measure();
        assert.ok(Number.isFinite(error) && Number.isFinite(population), `${initial} ${boundary} ${scheme}`);
      }
    }
  }
  const bad = simulate(problem, { scheme: 'explicit', initial: 'box', cells: 400, step: 0.2 });
  assert.equal(bad.stable, false);
  bad.advance(2000);
  assert.equal(bad.blownUp, true);
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 1, 0), boundary: 'periodic', cells: 4 });
  assert.deepEqual([...drawn.start], [0, 0.5, 1, 0.5, 0]);
  assert.equal(stepper({ scheme: 'split', D: 0, r: 0, dx: 0.25, dt: 1, boundary: 'neumann' })(drawn.start)[2], 1);
});

test('a smooth start of its own is followed to second order', () => {
  // The reference has to start on the shape itself for this to be seen.
  const [row] = converge(problem, { initial: 'gaussian' }, 1, [200]);
  assert.ok(row.error < 2e-4, `${row.error}`);
});

test('a held end keeps its value under both schemes', () => {
  for (const scheme of SCHEMES) {
    const run = simulate(problem, { initial: 'peaks', boundary: 'dirichlet', scheme });
    const ends = [run.u[0], run.u.at(-1)];
    run.advance(100);
    assert.deepEqual([run.u[0], run.u.at(-1)], ends, scheme);
    assert.ok(run.measure().error < (scheme === 'split' ? 2e-3 : 5e-2), `${scheme} ${run.measure().error}`);
  }
});
