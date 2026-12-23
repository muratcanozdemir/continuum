import test from 'node:test';
import assert from 'node:assert/strict';
import { EULER, SCHEMES, hllc, pressure } from '../doc/lab/gas-dynamics/solver.mjs';
import { middle, riemann } from '../doc/lab/gas-dynamics/exact.mjs';
import { CASES } from '../doc/lab/gas-dynamics/initial.mjs';
import { densityError, problem, study } from '../doc/lab/gas-dynamics/problem.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test("the exact solution has Toro's values between the waves", () => {
  // Toro, Riemann Solvers, table 4.3.
  for (const [left, right, p, u] of [
    [[1, 0, 1], [0.125, 0, 0.1], 0.30313, 0.92745],
    [[1, -2, 0.4], [1, 2, 0.4], 0.00189, 0],
    [[1, 0, 1000], [1, 0, 0.01], 460.894, 19.5975],
  ]) {
    const [pm, um] = middle(left, right);
    near(pm, p, 5e-6 + p * 1e-5, 'pressure');
    near(um, u, 1e-4, 'velocity');
    const solution = riemann(left, right);
    assert.deepEqual([solution(-100), solution(100)], [left, right]);
    near(solution(um - 1e-9)[2], solution(um + 1e-9)[2], 1e-6, 'contact');
  }
});

test('HLLC is the flux itself where both sides are alike, and keeps a contact', () => {
  for (const state of [[1, 0.5, 1], [1, 3, 1], [1, -3, 1]]) {
    const cell = EULER.conserved(state);
    hllc(EULER, cell, cell).forEach((v, k) => near(v, EULER.flux(cell)[k], 1e-12, `${state} ${k}`));
  }
  // Waves all one way: the flux of the side they come from.
  const [a, b] = [EULER.conserved([1, 5, 1]), EULER.conserved([0.5, 5, 0.5])];
  assert.deepEqual(hllc(EULER, a, b), EULER.flux(a));
  const [c, d] = [EULER.conserved([1, -5, 1]), EULER.conserved([0.5, -5, 0.5])];
  assert.deepEqual(hllc(EULER, c, d), EULER.flux(d));
});

test('second order on the ripple, under first at jumps', () => {
  near(observedOrder(study({ initial: 'wave' })), 2, 0.1, 'ripple');
  const sod = observedOrder(study({}));
  assert.ok(sod > 0.6 && sod < 1.1, `${sod}`);
});

test('every case under every scheme stays a gas and nears the reference', () => {
  for (const [initial, { time }] of Object.entries(CASES)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const run = simulate(problem, { initial, scheme, cells: 100 });
      run.advance(Math.ceil(time / run.dt));
      const { density, pressure: p } = run.problem.fields(run.u);
      assert.ok(!run.blownUp && density.every((v) => v > 0) && p.every((v) => v > 0), `${initial} ${scheme}`);
      const span = Math.max(...density) - Math.min(...density);
      assert.ok(densityError(run.u, run.reference()) < 0.1 * span, `${initial} ${scheme}`);
    }
  }
  near(pressure([1, 0, 2.5]), 1, 1e-12, 'pressure');
});

test('totals are kept on a ring, and too long a step is not', () => {
  const run = simulate(problem, { initial: 'wave' });
  const before = run.measure();
  run.advance(100);
  near(run.measure().mass, before.mass, 1e-12, 'mass');
  near(run.measure().energy, before.energy, 1e-12, 'energy');
  const bad = simulate(problem, { courant: 3 });
  assert.equal(bad.stable, false);
  bad.advance(300);
  assert.ok(bad.blownUp || densityError(bad.u, bad.reference()) > 0.1);
});
