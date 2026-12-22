import test from 'node:test';
import assert from 'node:assert/strict';
import { massless, overWavenumbers, transmission, trembling } from '../doc/lab/dirac/exact.mjs';
import { SCHEMES } from '../doc/lab/dirac/solver.mjs';
import { CASES, packet, problem } from '../doc/lab/dirac/problem.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('with no mass the two combinations only travel', () => {
  const run = simulate(problem, { initial: 'packet', mass: 0, cells: 512 });
  run.advance(100);
  const start = packet({ x0: -10, sigma: 2, k: 2, mass: 0 });
  const exact = massless(start);
  const n = 512;
  const values = new Float64Array(4 * n);
  for (let i = 0; i < n; i++) exact((i * 80) / n - 40, 5).forEach((v, q) => (values[q * n + i] = v));
  assert.ok(maxError(run.u, values) < 1e-9);
});

test('the trembling is as the integral says', () => {
  const run = simulate(problem, { initial: 'zitter' });
  const meanAt = trembling(0, 1, 1);
  for (let i = 0; i < 4; i++) {
    run.advance(20);
    near(run.measure().mean, meanAt(run.time), 1e-8, run.time);
  }
  // Without mass it is just motion at the speed of light.
  near(trembling(3, 1, 0)(2), 5, 1e-9, 'massless');
});

test('transmission: total when massless, none in the gap, some past it', () => {
  assert.equal(transmission(2, 0, 7), 1);
  assert.equal(transmission(1, 1, 0), 1);
  assert.equal(transmission(1, 1, 1.5), 0);
  assert.ok(transmission(2, 1, 8) > 0.8);
  near(overWavenumbers(3, 1, (k) => k), 3, 1e-12, 'mean wavenumber');
});

test('what gets past the step matches the theory, paradox included', () => {
  for (const [mass, height] of [[1, 4], [1, 8], [1, 2], [0, 4]]) {
    const run = simulate(problem, { mass, height, cells: 1024 });
    run.advance(500);
    near(run.measure().beyond, run.problem.theory, 6e-3, `${mass} ${height}`);
    near(run.measure().norm, 1, 1e-10, 'norm');
  }
});

test('central differences are second order and Wilson first', () => {
  near(observedOrder(converge(problem, { initial: 'packet', scheme: 'central' }, 5, [512, 1024, 2048])), 2, 0.1, 'central');
  near(observedOrder(converge(problem, { initial: 'packet', scheme: 'wilson' }, 5, [1024, 2048, 4096])), 1, 0.15, 'wilson');
});

test('the finest waves run backwards under central differences', () => {
  const mean = (scheme) => {
    const run = simulate(problem, { initial: 'fine', scheme });
    run.advance(100);
    return run.measure().mean;
  };
  near(mean('split-step'), -5, 0.1, 'forwards');
  assert.ok(mean('central') < -13);
});

test('every case runs under every scheme', () => {
  for (const initial of Object.keys(CASES)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const run = simulate(problem, { initial, scheme, cells: 256 });
      run.advance(10);
      near(run.measure().norm, 1, 1e-10, `${initial} ${scheme}`);
      assert.equal(run.view(run.u).length, 256);
    }
  }
  const still = simulate(problem, { initial: 'packet', mass: 0, k: 0 });
  still.advance(2);
  near(still.measure().norm, 1, 1e-10, 'no energy at all');
});
