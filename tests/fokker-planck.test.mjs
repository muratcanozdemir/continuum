import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, operator, step } from '../doc/lab/fokker-planck/solver.mjs';
import { exactSolution, spread } from '../doc/lab/fokker-planck/exact.mjs';
import { problem } from '../doc/lab/fokker-planck/problem.mjs';
import { SHAPES } from '../doc/lab/fokker-planck/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the steady Gaussian is left alone by the grid operator', () => {
  const xs = Float64Array.from({ length: 41 }, (_, i) => i * 0.15 - 3);
  const [pull, centre, D] = [2, 0.3, 0.4];
  const steady = xs.map((x) => Math.exp((-pull * (x - centre) ** 2) / (2 * D)));
  const A = operator(xs, { pull, centre, D });
  for (const theta of Object.values(SCHEMES)) assert.ok(maxError(step(steady, A, 0.01, theta), steady) < 1e-13, `${theta}`);
  // Without a pull it is the second difference.
  assert.equal(operator(xs, { pull: 0, centre, D }).diag[5].toFixed(6), ((-2 * D) / 0.15 ** 2).toFixed(6));
});

test('the exact solution of a Gaussian is a Gaussian', () => {
  const g = (x, mean, v) => Math.exp(-((x - mean) ** 2) / (2 * v)) / Math.sqrt(2 * Math.PI * v);
  const constants = { pull: 1.5, centre: 0.5, D: 0.2 };
  const u = exactSolution({ initial: (x) => g(x, -1, 0.04), from: -3, to: 3, ...constants });
  const fade = Math.exp(-1.5);
  const v = 0.04 * fade ** 2 + spread(0, 1, constants).variance;
  near(u(Float64Array.of(0.1), 1)[0], g(0.1, 0.5 - 1.5 * fade, v), 1e-9, 'convolution');
  assert.equal(spread(1, 2, { pull: 0, centre: 0, D: 1 }).variance, 4);
});

test('the implicit schemes keep probability and converge at their orders', () => {
  for (const [scheme, order, step] of [['crank-nicolson', 2, 0.02], ['backward-euler', 1, 0.05]]) {
    near(observedOrder(converge(problem, { scheme, step }, 1, [60, 120, 240])), order, 0.2, scheme);
  }
});

test('every start runs and keeps its probability', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const run = simulate(problem, { initial, scheme, step: scheme === 'explicit' ? 0.002 : 0.02 });
      // Sampling a jump at the nodes is good to a cell.
      near(run.measure().mass, 1, 0.03, 'starts at 1');
      const before = run.measure().mass;
      run.advance(50);
      near(run.measure().mass, before, 1e-10, `${initial} ${scheme}`);
      assert.ok(run.stable && run.measure().error < 0.06, `${initial} ${scheme} ${run.measure().error}`);
    }
  }
  const bad = simulate(problem, { scheme: 'explicit', step: 0.2 });
  assert.equal(bad.stable, false);
  bad.advance(2000);
  assert.equal(bad.blownUp, true);
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 0, 0), cells: 4 });
  assert.equal(drawn.measure().error, 0);
});
