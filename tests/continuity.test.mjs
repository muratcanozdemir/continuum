import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, rate, velocity } from '../doc/lab/continuity/solver.mjs';
import { exactSolution } from '../doc/lab/continuity/exact.mjs';
import { problem } from '../doc/lab/continuity/problem.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the exact solution satisfies the equation', () => {
  const v = (x) => velocity(x, 0.6, 1);
  const rho = exactSolution({ initial: INITIAL.gaussian.f, velocity: v, length: 1 });
  const h = 1e-4;
  for (const x of [0.2, 0.5, 0.8]) {
    const t = 0.3;
    const time = (rho(x, t + h) - rho(x, t - h)) / (2 * h);
    const space = (v(x + h) * rho(x + h, t) - v(x - h) * rho(x - h, t)) / (2 * h);
    near(time + space, 0, 2e-2, x);
  }
  // Uniform flow only moves it.
  near(exactSolution({ initial: (x) => x, velocity: () => 1, length: 1 })(0.7, 0.2), 0.5, 1e-9, 'moved');
});

test('a density proportional to 1/v stays put', () => {
  const n = 32;
  const faces = new Float64Array(n).fill(2);
  assert.ok(Math.max(...rate(new Float64Array(n).fill(3), faces, 0.1, 'minmod').map(Math.abs)) < 1e-12);
});

test('each scheme converges and keeps the total', () => {
  // The compressed peak is narrow, so the orders show only on fine grids.
  near(observedOrder(converge(problem, { scheme: 'upwind' }, 1, [1024, 2048])), 1, 0.15, 'upwind');
  assert.ok(observedOrder(converge(problem, {}, 1, [1024, 2048])) > 1.6);
  for (const initial of Object.keys(INITIAL)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const run = simulate(problem, { initial, scheme, cells: 64 });
      const before = run.measure().mass;
      run.advance(100);
      near(run.measure().mass, before, 1e-10, `${initial} ${scheme}`);
      assert.ok(run.stable && run.measure().error < 1.5);
    }
  }
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(1, 1), swing: 0, cells: 8 });
  drawn.advance(3);
  assert.ok(drawn.measure().error < 1e-12);
  const bad = simulate(problem, { courant: 2.5, initial: 'box' });
  bad.advance(2000);
  assert.ok(!bad.stable && bad.blownUp);
});
