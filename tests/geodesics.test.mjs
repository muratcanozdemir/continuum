import test from 'node:test';
import assert from 'node:assert/strict';
import { CRITICAL, orbit, ray } from '../doc/lab/geodesics/exact.mjs';
import { energy, radial } from '../doc/lab/geodesics/solver.mjs';
import { CASES, problem, study } from '../doc/lab/geodesics/problem.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const after = (config, steps) => {
  const run = simulate(problem, config);
  run.advance(steps);
  return run;
};

test('the force is the one that keeps the energy', () => {
  // d/ds (v^2 + V(r)) = 0 needs a = -V'(r) / 2.
  for (const massive of [true, false]) {
    const E2 = energy(4, massive);
    const h = 1e-5;
    for (const r of [3, 7, 20]) near(radial(4, massive)(r), -(E2([r + h, 0]) - E2([r - h, 0])) / (4 * h), 1e-8, r);
  }
});

test('the exact angles go to the weak-field formulas far away', () => {
  near(orbit(1000, 1000.001).angle - 2 * Math.PI, (6 * Math.PI) / 1000, 1e-4, 'precession');
  near(ray(1000).bending, 4 / 1000 + (15 * Math.PI) / (4 * 1000 ** 2), 1e-7, 'bending');
  assert.ok(ray(CRITICAL + 1e-4).bending > 2 * Math.PI);
  assert.ok(ray(6).closest > 3 && ray(6).closest < 6);
});

test('each scheme reaches the exact angle at its own order', () => {
  for (const [scheme, order] of [['rk4', 4], ['leapfrog', 2], ['euler', 1]]) {
    near(observedOrder(study({ scheme })), order, 0.2, scheme);
  }
});

test('a computed orbit advances as the integral says', () => {
  const run = after({ scheme: 'rk4' }, 8000);
  const { advance, drift, error } = run.measure();
  near(advance, run.problem.known.angle - 2 * Math.PI, 1e-3, 'advance');
  assert.ok(Math.abs(drift) < 1e-8 && error < 1e-4);
  const euler = after({ scheme: 'euler' }, 8000).measure();
  assert.ok(euler.error > 1 && Math.abs(euler.drift) > 1e-4);
});

test('light bends by the exact amount, or is caught', () => {
  const run = after({ initial: 'light' }, 800);
  near(run.measure().bending, run.problem.known.bending, 2e-3, 'b = 6');
  assert.equal(after({ initial: 'light', impact: 4 }, 800).measure().captured, true);
});

test('a circle is stable at 7 and not at 5', () => {
  near(after({ initial: 'circle', radius: 7 }, 8000).measure().r, 7, 0.2, 'stable');
  const fallen = after({ initial: 'circle', radius: 5 }, 8000);
  assert.equal(fallen.measure().captured, true);
  // Once through, it stays put.
  const where = fallen.u[0];
  fallen.advance(5);
  assert.equal(fallen.u[0], where);
});

test('every case can be drawn', () => {
  for (const initial of Object.keys(CASES)) {
    const run = simulate(problem, { initial });
    assert.ok(run.picture(run.u).paths.every((path) => path.points.every((p) => p.every(Number.isFinite))));
    run.advance(100);
    run.reference();
    const { paths, dot, box } = run.picture(run.u);
    assert.ok(paths[1].points.length > 1 && paths[2].points.length > 1);
    assert.ok(dot.every(Number.isFinite) && box[1] > 0);
  }
});
