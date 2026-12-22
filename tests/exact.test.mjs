import test from 'node:test';
import assert from 'node:assert/strict';
import { exactSolution } from '../doc/lab/heat/exact.mjs';
import { convergence } from '../doc/lab/heat/convergence.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('single modes decay at their own rate', () => {
  const [length, alpha, t] = [2, 0.03, 1.5];
  for (const [boundary, k, shape] of [
    ['dirichlet', Math.PI / length, Math.sin],
    ['neumann', (2 * Math.PI) / length, Math.cos],
    ['periodic', (2 * Math.PI) / length, Math.sin],
    ['periodic', (4 * Math.PI) / length, Math.cos],
  ]) {
    const u = exactSolution({ initial: (x) => shape(k * x), boundary, length, alpha });
    for (const x of [0, 0.3, 1.1, 2]) near(u(x, t), shape(k * x) * Math.exp(-alpha * k * k * t), 1e-6, `${boundary} at ${x}`);
  }
});

test('fixed end temperatures give the steady line in the end', () => {
  const u = exactSolution({ initial: () => 0, boundary: 'dirichlet', length: 1, alpha: 0.1, left: 1, right: 3 });
  near(u(0.25, 1000), 1.5, 1e-9, 'steady state');
});

const orders = [
  ['ftcs', 2],
  ['crank-nicolson', 2],
  ['backward-euler', 1],
];

test('each scheme converges at its own order under each boundary', () => {
  for (const boundary of ['dirichlet', 'neumann', 'periodic']) {
    for (const [scheme, order] of orders) {
      const rows = convergence({ scheme, initial: INITIAL.gaussian.f, boundary, length: 1, alpha: 0.01, time: 1 });
      near(observedOrder(rows), order, 0.25, `${scheme} ${boundary}`);
    }
  }
});

test('convergence with unequal fixed ends', () => {
  const rows = convergence({ scheme: 'crank-nicolson', initial: (s) => 1 + s, boundary: 'dirichlet', length: 1, alpha: 0.05, time: 1, left: 1, right: 2 });
  assert.ok(rows.every((row) => row.error < 1e-3), JSON.stringify(rows));
});
