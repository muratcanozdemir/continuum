import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, energy, separate, stepper } from '../doc/lab/allen-cahn/solver.mjs';
import { problem, wall } from '../doc/lab/allen-cahn/problem.mjs';
import { SHAPES } from '../doc/lab/allen-cahn/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the reaction step is the solution of u_t = u - u^3', () => {
  const [u] = separate(Float64Array.of(0.2), 1.5);
  let v = 0.2;
  for (let i = 0; i < 15000; i++) v += 1e-4 * (v - v ** 3);
  near(u, v, 1e-4, 'by small steps');
  assert.deepEqual([...separate(Float64Array.of(-1, 0, 1), 9)], [-1, 0, 1]);
});

test('the wall satisfies the equation', () => {
  const [D, h, e] = [0.002, 0.4, 1e-4];
  const u = wall({ D, h });
  for (const x of [0.45, 0.5, 0.56]) {
    const ut = (u(x, 1 + e) - u(x, 1 - e)) / (2 * e);
    const uxx = (u(x + e, 1) - 2 * u(x, 1) + u(x - e, 1)) / e ** 2;
    const v = u(x, 1);
    near(ut, D * uxx + (1 - v * v) * (v - h), 1e-4, x);
  }
});

test('each scheme converges to the wall at its order', () => {
  for (const [scheme, order, step] of [['split', 2, 0.1], ['semi-implicit', 1, 0.05], ['explicit', 1.9, 0.01]]) {
    const rows = converge(problem, { scheme, step }, 2, [64, 128, 256]);
    near(observedOrder(rows), order, 0.35, scheme);
  }
});

test('the energy falls under every scheme and boundary', () => {
  for (const boundary of BOUNDARIES) {
    for (const scheme of SCHEMES) {
      const run = simulate(problem, { boundary, scheme, initial: 'mixture', step: 0.02 });
      const before = run.measure().energy;
      run.advance(100);
      assert.ok(run.measure().energy < before, `${scheme} ${boundary}`);
    }
  }
  assert.equal(energy(Float64Array.of(1, 1, 1), { D: 1, h: 0, dx: 0.5 }), 0);
});

test('every start runs, and the explicit scheme blows up past its limit', () => {
  for (const initial of Object.keys(SHAPES)) {
    const run = simulate(problem, { initial, cells: 64 });
    run.advance(20);
    assert.ok(run.measure().error < 0.1, `${initial} ${run.measure().error}`);
  }
  const bad = simulate(problem, { scheme: 'explicit', initial: 'island', cells: 256, step: 1 });
  assert.equal(bad.stable, false);
  bad.advance(2000);
  assert.equal(bad.blownUp, true);
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 1, 0), boundary: 'periodic', cells: 4 });
  assert.deepEqual([...drawn.start], [0, 0.5, 1, 0.5, 0]);
  near(stepper({ scheme: 'split', D: 0.1, h: 0, dx: 0.25, dt: 1, boundary: 'neumann' })(new Float64Array(5).fill(1))[2], 1, 1e-12, 'a phase stays');
});
