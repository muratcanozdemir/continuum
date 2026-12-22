// The modules that the equations share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, secondDifference, solveImplicit } from '../doc/lab/stencil.mjs';
import { solveCyclic, solveTridiagonal } from '../doc/lab/tridiagonal.mjs';
import { l1Error, maxError, observedOrder } from '../doc/lab/measure.mjs';
import { createRun } from '../doc/lab/run.mjs';
import { INTEGRATORS, growth, strang } from '../doc/lab/integrators.mjs';

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

test('tridiagonal solvers satisfy their systems', () => {
  const next = random(7);
  for (const n of [3, 4, 17, 64]) {
    const lower = Float64Array.from({ length: n }, () => -next());
    const upper = Float64Array.from({ length: n }, () => -next());
    const diag = Float64Array.from({ length: n }, () => 3 + next());
    const rhs = Float64Array.from({ length: n }, () => next() - 0.5);
    for (const corner of [0, -0.7]) {
      const x = corner ? solveCyclic(lower, diag, upper, corner, rhs) : solveTridiagonal(lower, diag, upper, rhs);
      for (let i = 0; i < n; i++) {
        let sum = diag[i] * x[i];
        if (i > 0) sum += lower[i] * x[i - 1];
        if (i < n - 1) sum += upper[i] * x[i + 1];
        if (i === 0) sum += corner * x[n - 1];
        if (i === n - 1) sum += corner * x[0];
        assert.ok(Math.abs(sum - rhs[i]) < 1e-12, `row ${i} of ${n}`);
      }
    }
  }
});

test('the implicit solve undoes 1 - k D2 under every boundary', () => {
  const next = random(29);
  for (const kind of KINDS) {
    for (const k of [0.1, 1, 40]) {
      const rhs = Float64Array.from({ length: 21 }, () => next() - 0.5);
      if (kind === 'periodic') rhs[20] = rhs[0];
      const x = solveImplicit(rhs, k, kind);
      for (let i = 0; i <= 20; i++) {
        assert.ok(Math.abs(x[i] - k * secondDifference(x, i, kind) - rhs[i]) < 1e-10, `${kind} ${k} at ${i}`);
      }
    }
  }
});

test('the second difference is second order', () => {
  const error = (n) => {
    const dx = 1 / n;
    const u = Float64Array.from({ length: n + 1 }, (_, i) => Math.cos(Math.PI * i * dx));
    // cos(pi x) has no slope at either end, so the Neumann mirror is right there.
    return Math.max(...u.map((v, i) => Math.abs(secondDifference(u, i, 'neumann') / dx ** 2 + Math.PI ** 2 * v)));
  };
  const rows = [32, 64].map((n) => ({ dx: 1 / n, error: error(n) }));
  assert.ok(Math.abs(observedOrder(rows) - 2) < 0.01);
});

test('the norms of a difference', () => {
  const [a, b] = [Float64Array.of(1, -3, 1), Float64Array.of(0, 0, 0)];
  assert.equal(maxError(a, b), 3);
  assert.equal(l1Error(a, b, 2), 4);
});

test('a run counts its steps and stops once it has blown up', () => {
  const run = createRun(Float64Array.of(1), (u) => u.map((v) => v * 1000), 0.5);
  run.advance(10);
  assert.deepEqual([run.steps, run.time, run.blownUp], [2, 1, true]);
});

const ORDERS = { euler: 1, heun: 2, rk4: 4 };

// du/dt = (v, -u) from (1, 0): a turn round the circle.
const turn = (u) => Float64Array.of(u[1], -u[0]);

function orderOf(step) {
  const rows = [40, 80].map((n) => {
    let u = Float64Array.of(1, 0);
    for (let i = 0; i < n; i++) u = step(u, 2 / n);
    return { dx: 2 / n, error: maxError(u, Float64Array.of(Math.cos(2), -Math.sin(2))) };
  });
  return observedOrder(rows);
}

test('each integrator has its order', () => {
  for (const [name, order] of Object.entries(ORDERS)) {
    const found = orderOf((u, dt) => INTEGRATORS[name](turn, u, dt));
    assert.ok(Math.abs(found - order) < 0.1, `${name}: ${found}`);
  }
});

test('the growth factor is what a step does', () => {
  const [x, y] = [-0.7, 1.3];
  const f = ([a, b]) => Float64Array.of(x * a - y * b, x * b + y * a);
  for (const name of Object.keys(ORDERS)) {
    const u = INTEGRATORS[name](f, Float64Array.of(1, 0), 1);
    assert.ok(maxError(u, Float64Array.from(growth(name, [x, y]))) < 1e-14, name);
  }
});

test('Strang splitting is second order for parts that do not commute', () => {
  // The two halves of the turn, each solved exactly.
  const first = (u, dt) => Float64Array.of(u[0] + dt * u[1], u[1]);
  const second = (u, dt) => Float64Array.of(u[0], u[1] - dt * u[0]);
  assert.ok(Math.abs(orderOf(strang(first, second)) - 2) < 0.1);
});
