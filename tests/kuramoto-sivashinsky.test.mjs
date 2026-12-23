import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, growthRate, stepper, weights } from '../doc/lab/kuramoto-sivashinsky/solver.mjs';
import { galerkin } from '../doc/lab/kuramoto-sivashinsky/reference.mjs';
import { problem, study } from '../doc/lab/kuramoto-sivashinsky/problem.mjs';
import { SHAPES } from '../doc/lab/kuramoto-sivashinsky/initial.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the weights of the exponential scheme match their formulas where those can be trusted', () => {
  for (const z of [-3, -0.7, 0.4]) {
    const [e, h] = [Math.exp(z), Math.exp(z / 2)];
    const plain = [
      (h - 1) / z,
      (-4 - z + e * (4 - 3 * z + z * z)) / z ** 3,
      (2 + z + e * (z - 2)) / z ** 3,
      (-4 - 3 * z - z * z + e * (4 - z)) / z ** 3,
    ];
    weights(z).forEach((w, i) => near(w, plain[i], 1e-10, `${z} ${i}`));
  }
  // At z = 0 they are the weights of Runge-Kutta 4.
  weights(0).forEach((w, i) => near(w, [1 / 2, 1 / 6, 1 / 6, 1 / 6][i], 1e-12, `0 ${i}`));
});

test('small waves grow and die at the rates of the linear equation, in both solvers', () => {
  const [n, L, t] = [64, 36, 2];
  for (const m of [3, 8]) {
    const k = (2 * Math.PI * m) / L;
    const start = Float64Array.from({ length: n }, (_, i) => 1e-6 * Math.cos((k * i * L) / n));
    const expected = 1e-6 * Math.exp(growthRate(k) * t);
    for (const [scheme, dt] of [['etdrk4', 0.1], ['cnab2', 0.01], ['euler', 0.0005]]) {
      const next = stepper(scheme, n, L, dt);
      let u = start;
      for (let i = 0; i < t / dt; i++) u = next(u);
      near(u[0] / expected, 1, 0.01, `${scheme} ${m}`);
    }
    const other = galerkin(start, L, 12);
    for (let i = 0; i < 40; i++) other.advance(t / 40);
    near(other.at(0) / expected, 1, 1e-5, `galerkin ${m}`);
  }
});

test('each scheme shows its order against the reference', () => {
  near(observedOrder(study({ scheme: 'etdrk4' })), 4, 0.5, 'etdrk4');
  near(observedOrder(study({ scheme: 'cnab2' })), 2, 0.2, 'cnab2');
  near(observedOrder(study({ scheme: 'euler' })), 1, 0.2, 'euler');
});

test('every start runs, keeps its mean and stays near the reference for a while', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const scheme of SCHEMES.filter((s) => s !== 'euler')) {
      const run = simulate(problem, { initial, scheme, cells: 64 });
      const before = run.measure().mean;
      run.advance(20);
      near(run.measure().mean, before, 1e-12, `${initial} ${scheme}`);
      assert.ok(run.stable && run.measure().error < 0.1, `${initial} ${scheme} ${run.measure().error}`);
    }
  }
});

test('chaos: two starts that barely differ part company', () => {
  const run = (nudge) => {
    const p = problem({}, 64);
    const next = p.stepper(0.25);
    let u = p.start.map((v, i) => v + (i === 0 ? nudge : 0));
    for (let i = 0; i < 1200; i++) u = next(u);
    return u;
  };
  const [a, b] = [run(0), run(1e-8)];
  assert.ok(Math.max(...a.map((v, i) => Math.abs(v - b[i]))) > 0.1);
  assert.ok(Math.max(...a.map(Math.abs)) < 5);
});

test('explicit Euler needs a far shorter step', () => {
  const bad = simulate(problem, { scheme: 'euler', cells: 64 });
  assert.equal(bad.stable, false);
  bad.advance(100);
  assert.equal(bad.blownUp, true);
  assert.equal(simulate(problem, { scheme: 'euler', cells: 64, step: 0.001 }).stable, true);
});

test('a drawn start is taken as it is, and the reference can go back', () => {
  const p = problem({ initial: 'drawn', drawn: Float64Array.of(0, 1, 0) }, 16);
  assert.equal(p.start[8], 1);
  const late = p.reference(1);
  p.reference(0.2);
  p.reference(1).forEach((v, i) => near(v, late[i], 1e-9, `${i}`));
});
