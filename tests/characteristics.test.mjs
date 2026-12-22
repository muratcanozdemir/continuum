import test from 'node:test';
import assert from 'node:assert/strict';
import { INTERPOLATE, beforeTheShock, foot, semiLagrangian, study } from '../doc/lab/characteristics.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the foot of a path is third order in one step', () => {
  // dx/dt = x has x0 = x exp(-dt).
  const error = (dt) => Math.abs(foot((x) => x, 1, 0, dt) - Math.exp(-dt));
  near(Math.log2(error(0.1) / error(0.05)), 3, 0.1, 'order');
});

test('interpolation is exact for the polynomials it should be, around the ring', () => {
  const u = [0, 1, 8, 27, 64, 125];
  near(INTERPOLATE.cubic(u, 2.5), 2.5 ** 3, 1e-12, 'cubic');
  near(INTERPOLATE.linear(u, 2.5), 17.5, 1e-12, 'linear');
  for (const f of Object.values(INTERPOLATE)) {
    near(f(u, -1), 125, 1e-12, 'before the start');
    near(f(u, 6), 0, 1e-12, 'past the end');
  }
});

test('a whole number of cells a step is exact, and long steps are stable', () => {
  const step = semiLagrangian(() => 3, { length: 16 });
  const u = Float64Array.from({ length: 16 }, (_, i) => (i === 2 ? 1 : 0));
  assert.equal(step(u, 0, 4).indexOf(1), 14);
});

test('linear interpolation gives first order and cubic second', () => {
  near(observedOrder(study('linear')), 1, 0.15, 'linear');
  near(observedOrder(study('cubic')), 2, 0.2, 'cubic');
});

test('the implicit solution satisfies Burgers before the shock', () => {
  const u0 = (x) => Math.sin(x);
  const u = (x, t) => beforeTheShock(u0, x, t);
  const h = 1e-5;
  for (const [x, t] of [[1, 0.5], [3, 0.8]]) {
    const residual = (u(x, t + h) - u(x, t - h)) / (2 * h) + (u(x, t) * (u(x + h, t) - u(x - h, t))) / (2 * h);
    near(residual, 0, 1e-5, `${x} ${t}`);
  }
});
