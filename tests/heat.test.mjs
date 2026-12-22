import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, applyBoundary, stabilityLimit, step, totalHeat } from '../doc/lab/heat/solver.mjs';
import { solveCyclic, solveTridiagonal } from '../doc/lab/tridiagonal.mjs';
import { maxError } from '../doc/lab/measure.mjs';
import { INITIAL, interpolate, sample } from '../doc/lab/initial.mjs';

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

function run(u, r, theta, boundary, steps) {
  for (let i = 0; i < steps; i++) u = step(u, r, theta, boundary);
  return u;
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

test('boundary conditions are applied to a copy', () => {
  const u = Float64Array.of(1, 2, 3);
  assert.deepEqual([...applyBoundary(u, 'dirichlet', 5, 6)], [5, 2, 6]);
  assert.deepEqual([...applyBoundary(u, 'periodic')], [1, 2, 1]);
  assert.deepEqual([...applyBoundary(u, 'neumann')], [1, 2, 3]);
  assert.deepEqual([...u], [1, 2, 3]);
});

test('a uniform temperature stays put', () => {
  for (const boundary of BOUNDARIES) {
    for (const theta of Object.values(SCHEMES)) {
      const u = run(new Float64Array(21).fill(2), 0.4, theta, boundary, 30);
      assert.ok(maxError(u, new Float64Array(21).fill(2)) < 1e-12, `${boundary} ${theta}`);
    }
  }
});

test('fixed ends settle on the straight line between them', () => {
  const line = sample((s) => 1 - 3 * s, 20);
  for (const theta of Object.values(SCHEMES)) {
    const u = run(applyBoundary(new Float64Array(21), 'dirichlet', 1, -2), 0.5, theta, 'dirichlet', 4000);
    assert.ok(maxError(u, line) < 1e-9);
  }
});

test('insulated and periodic rods keep their heat', () => {
  const next = random(11);
  for (let trial = 0; trial < 50; trial++) {
    for (const boundary of ['neumann', 'periodic']) {
      for (const theta of Object.values(SCHEMES)) {
        const start = applyBoundary(Float64Array.from({ length: 33 }, next), boundary);
        const u = run(start, theta === 0 ? 0.5 : 5, theta, boundary, 20);
        assert.ok(Math.abs(totalHeat(u, 2) - totalHeat(start, 2)) < 1e-10, `${boundary} ${theta}`);
      }
    }
  }
});

test('within the stability limit FTCS and backward Euler make no new extremes', () => {
  const next = random(23);
  for (let trial = 0; trial < 50; trial++) {
    for (const boundary of BOUNDARIES) {
      for (const [theta, r] of [[0, 0.5], [1, 50]]) {
        const start = applyBoundary(Float64Array.from({ length: 33 }, next), boundary);
        const u = run(start, r, theta, boundary, 10);
        assert.ok(Math.max(...u) <= Math.max(...start) + 1e-12);
        assert.ok(Math.min(...u) >= Math.min(...start) - 1e-12);
      }
    }
  }
});

test('FTCS blows up past r = 1/2 and the implicit schemes do not', () => {
  assert.equal(stabilityLimit(0), 0.5);
  assert.equal(stabilityLimit(0.5), Infinity);
  assert.equal(stabilityLimit(1), Infinity);
  const start = sample(INITIAL.box.f, 50);
  assert.ok(Math.max(...run(start, 0.5, 0, 'dirichlet', 500).map(Math.abs)) <= 1);
  assert.ok(Math.max(...run(start, 0.55, 0, 'dirichlet', 500).map(Math.abs)) > 1e6);
  for (const theta of [0.5, 1]) {
    assert.ok(Math.max(...run(start, 20, theta, 'dirichlet', 500).map(Math.abs)) <= 1);
  }
});

test('initial conditions and drawn profiles', () => {
  for (const { label, f } of Object.values(INITIAL)) {
    assert.ok(label);
    assert.ok([...sample(f, 40)].every((v) => v >= 0 && v <= 1.01), label);
  }
  const drawn = interpolate([0, 1, 0]);
  assert.deepEqual([drawn(-1), drawn(0.25), drawn(0.5), drawn(1), drawn(2)], [0, 0.5, 1, 0, 0]);
});
