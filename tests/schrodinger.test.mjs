import test from 'node:test';
import assert from 'node:assert/strict';
import { freePacket, packetTransmission, transmission, wellPacket } from '../doc/lab/schrodinger/exact.mjs';
import { CASES, problem } from '../doc/lab/schrodinger/problem.mjs';
import { SCHEMES } from '../doc/lab/schrodinger/solver.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('both packets satisfy the equation', () => {
  const h = 1e-4;
  for (const [f, V] of [[freePacket(-1, 2, 0.8), () => 0], [wellPacket(1, 0.7, 1.3), (x) => (1.3 * x) ** 2 / 2]]) {
    for (const [x, t] of [[0.2, 0.5], [-0.6, 1.7]]) {
      const time = [0, 1].map((p) => (f(x, t + h)[p] - f(x, t - h)[p]) / (2 * h));
      const space = [0, 1].map((p) => (f(x + h, t)[p] - 2 * f(x, t)[p] + f(x - h, t)[p]) / h ** 2);
      // i (re + i im)_t = -(re + i im)_xx / 2 + V (re + i im)
      near(-time[1], -space[0] / 2 + V(x) * f(x, t)[0], 1e-6, 'real');
      near(time[0], -space[1] / 2 + V(x) * f(x, t)[1], 1e-6, 'imaginary');
    }
  }
});

test('transmission: all of it with no barrier, some through a high one', () => {
  assert.equal(transmission(1, 0, 1), 1);
  near(transmission(2, 2, 0.5), transmission(2 + 1e-6, 2, 0.5), 1e-5, 'continuous at the top');
  assert.ok(transmission(1, 2, 0.5) < transmission(3, 2, 0.5));
  assert.ok(packetTransmission(2, 2, 4, 0.5) > 0.3);
});

test('split-step is exact when free, Crank-Nicolson second order', () => {
  assert.ok(converge(problem, { initial: 'free' }, 5, [256])[0].error < 1e-12);
  near(observedOrder(converge(problem, { initial: 'free', scheme: 'crank-nicolson', step: 0.005 }, 5, [256, 512, 1024])), 2, 0.1, 'CN');
});

test('the unitary schemes keep the probability in every case', () => {
  for (const initial of Object.keys(CASES)) {
    for (const scheme of ['split-step', 'crank-nicolson']) {
      const run = simulate(problem, { initial, scheme });
      run.advance(100);
      const { norm, error, mean } = run.measure();
      near(norm, 1, 1e-10, `${initial} ${scheme}`);
      assert.ok(run.stable && error < 0.05 && Number.isFinite(mean), `${initial} ${scheme} ${error}`);
    }
  }
});

test('what gets past the barrier matches the theory', () => {
  for (const height of [2, 4]) {
    const run = simulate(problem, { height });
    run.advance(750);
    near(run.measure().beyond, run.problem.theory, 2e-3, height);
  }
});

test('explicit Euler never is stable', () => {
  assert.ok(SCHEMES.includes('explicit'));
  const run = simulate(problem, { scheme: 'explicit', cells: 512, step: 0.01 });
  assert.equal(run.stable, false);
  run.advance(3000);
  assert.ok(run.blownUp || run.measure().norm > 2);
});
