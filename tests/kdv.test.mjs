import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, differences } from '../doc/lab/kdv/solver.mjs';
import { pair, pairOnRing, soliton, solitonOnRing } from '../doc/lab/kdv/exact.mjs';
import { problem } from '../doc/lab/kdv/problem.mjs';
import { SHAPES } from '../doc/lab/kdv/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the formulas satisfy the equation', () => {
  const h = 1e-3;
  for (const u of [soliton(2, -1), pair(2, -3, 0.5, 1)]) {
    for (const [x, t] of [[-2, 0.1], [0, 1], [1.5, 2]]) {
      const ut = (u(x, t + h) - u(x, t - h)) / (2 * h);
      const ux = (u(x + h, t) - u(x - h, t)) / (2 * h);
      const uxxx = (u(x + 2 * h, t) - 2 * u(x + h, t) + 2 * u(x - h, t) - u(x - 2 * h, t)) / (2 * h ** 3);
      near(ut + 6 * u(x, t) * ux + uxxx, 0, 1e-4, `${x} ${t}`);
    }
  }
});

test('the differences keep the total', () => {
  const u = Float64Array.from({ length: 32 }, (_, i) => Math.sin(i) + Math.cos(3 * i));
  near(differences(u, 0.3).reduce((a, b) => a + b, 0), 0, 1e-10, 'sum');
});

test('differences are second order and the spectral scheme far faster', () => {
  near(observedOrder(converge(problem, { scheme: 'zabusky-kruskal', initial: 'one' }, 1, [128, 256, 512])), 2, 0.2, 'ZK');
  assert.ok(observedOrder(converge(problem, {}, 1, [64, 128])) > 3.5);
});

test('a start with no formula is followed as closely as one with', () => {
  // The reference has to start on the shape itself for this to be seen.
  const [row] = converge(problem, { initial: 'cosine' }, 1, [128]);
  assert.ok(row.error < 1e-8, `${row.error}`);
});

test('every start runs under both schemes and keeps its total', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const scheme of SCHEMES) {
      const run = simulate(problem, { initial, scheme, cells: 128 });
      const before = run.measure().mass;
      run.advance(50);
      near(run.measure().mass, before, 1e-9, `${initial} ${scheme}`);
      assert.ok(run.stable && run.measure().error < 0.2, `${initial} ${scheme} ${run.measure().error}`);
    }
  }
  const bad = simulate(problem, { scheme: 'zabusky-kruskal', step: 6, cells: 128 });
  assert.equal(bad.stable, false);
  bad.advance(5000);
  assert.equal(bad.blownUp, true);
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 4 });
  assert.deepEqual([...drawn.start], [0, 1, 2, 1]);
  assert.equal(drawn.measure().error, 0);
});

test('two on a ring still solve the equation after they have lapped', () => {
  const h = 1e-3;
  const length = 40;
  for (const u of [solitonOnRing(2, -8, length), pairOnRing(2, -10, 0.5, -2, length)]) {
    // The taller laps the shorter about every 24 time units.
    for (const t of [5, 40, 150]) {
      for (const x of [-18, -5, 0, 7, 19]) {
        const ut = (u(x, t + h) - u(x, t - h)) / (2 * h);
        const ux = (u(x + h, t) - u(x - h, t)) / (2 * h);
        const uxxx = (u(x + 2 * h, t) - 2 * u(x + h, t) + 2 * u(x - h, t) - u(x - 2 * h, t)) / (2 * h ** 3);
        near(ut + 6 * u(x, t) * ux + uxxx, 0, 1e-4, `${x} ${t}`);
        near(u(x + length, t), u(x, t), 1e-5, `round ${x} ${t}`);
      }
    }
  }
});

test('the reference goes on round the ring, and a long ring does not overflow it', () => {
  for (const initial of ['one', 'two']) {
    const p = problem({ initial });
    const next = p.stepper(p.dt);
    let u = p.start;
    let t = 0;
    for (; t < 60; t += p.dt) u = next(u);
    const reference = p.reference(t);
    const worst = Math.max(...u.map((v, i) => Math.abs(v - reference[i])));
    assert.ok(worst < 1e-4, `${initial}: ${worst}`);
  }
  assert.ok(problem({ initial: 'two', c: 4, length: 80 }, 512).start.every(Number.isFinite));
});
