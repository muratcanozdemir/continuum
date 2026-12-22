import test from 'node:test';
import assert from 'node:assert/strict';
import { HAMILTONIANS, SCHEMES, rate } from '../doc/lab/hamilton-jacobi/solver.mjs';
import { hopfLax } from '../doc/lab/hamilton-jacobi/exact.mjs';
import { problem } from '../doc/lab/hamilton-jacobi/problem.mjs';
import { SHAPES } from '../doc/lab/hamilton-jacobi/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('Hopf-Lax: a parabola keeps its shape', () => {
  const u = hopfLax((x) => x * x, HAMILTONIANS.quadratic.L, 8);
  near(u(1, 0.5), 1 / (1 + 2 * 0.5), 1e-5, 'x^2 / (1 + 2 t)');
  assert.equal(u(3, 0), 9);
});

test('a straight slope moves down at H of it, under every scheme', () => {
  const u = Float64Array.from({ length: 16 }, (_, i) => 0.5 * i);
  for (const scheme of SCHEMES) {
    for (const { H } of Object.values(HAMILTONIANS)) near(rate(u, 1, scheme, H, 1)[5], -H(0.5), 1e-12, scheme);
  }
});

test('the monotone schemes are first order, ENO second while smooth', () => {
  for (const scheme of ['godunov', 'lax-friedrichs']) {
    near(observedOrder(converge(problem, { scheme }, 0.5, [100, 200, 400])), 1, 0.3, scheme);
  }
  assert.ok(observedOrder(converge(problem, { scheme: 'eno2' }, 0.2, [100, 200, 400])) > 1.6);
});

test('every Hamiltonian and start runs', () => {
  for (const hamiltonian of Object.keys(HAMILTONIANS)) {
    for (const initial of Object.keys(SHAPES)) {
      for (const scheme of ['godunov', 'lax-friedrichs', 'eno2']) {
        const run = simulate(problem, { hamiltonian, initial, scheme });
        run.advance(30);
        assert.ok(run.stable && run.measure().error < 0.03, `${hamiltonian} ${initial} ${scheme} ${run.measure().error}`);
      }
    }
  }
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 0, 0), hamiltonian: 'absolute' });
  drawn.advance(3);
  assert.equal(drawn.measure().error, 0);
  assert.equal(simulate(problem, { scheme: 'central' }).stable, false);
  const bad = simulate(problem, { courant: 3, initial: 'vee' });
  bad.advance(3000);
  assert.ok(!bad.stable);
});
