import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, rate, step, uniformStates } from '../doc/lab/gray-scott/solver.mjs';
import { gridStudy, problem } from '../doc/lab/gray-scott/problem.mjs';
import { SHAPES } from '../doc/lab/gray-scott/initial.mjs';
import { brush, samplePlane } from '../doc/lab/plane.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const model = { F: 0.05, k: 0.06, Du: 2e-5, Dv: 1e-5 };

test('uniform states stand still', () => {
  assert.equal(uniformStates(model).length, 3);
  assert.equal(uniformStates({ F: 0.01, k: 0.065 }).length, 1);
  for (const [u, v] of uniformStates(model)) {
    const state = Float64Array.from({ length: 50 }, (_, i) => (i < 25 ? u : v));
    assert.ok(rate(state, 5, 0.02, model).every((r) => Math.abs(r) < 1e-15));
    for (const scheme of SCHEMES) assert.ok(step(state, 5, 0.02, 1, model, scheme).every((x, i) => Math.abs(x - state[i]) < 1e-12));
  }
});

test('a small ripple in u decays at the rate F + Du lambda', () => {
  const [n, h] = [16, 0.02];
  const ripple = Float64Array.from({ length: 2 * n * n }, (_, c) => (c < n * n ? 1 + 1e-6 * Math.cos((2 * Math.PI * (c % n)) / n) : 0));
  const lambda = (4 / h ** 2) * Math.sin(Math.PI / n) ** 2;
  for (const scheme of SCHEMES) {
    let state = ripple;
    for (let i = 0; i < 1000; i++) state = step(state, n, h, 0.01, model, scheme);
    near((state[0] - 1) / 1e-6, Math.exp(-(model.F + model.Du * lambda) * 10), 2e-3, scheme);
  }
});

test('second order in space', () => {
  near(observedOrder(gridStudy({}, [32, 64], 20)), 2, 0.3, 'grid');
});

test('every start runs under both schemes and follows the reference', () => {
  const drawn = brush(samplePlane(() => 0, 64), 0.5, 0.5, 0.08);
  for (const initial of [...Object.keys(SHAPES), 'drawn']) {
    for (const scheme of SCHEMES) {
      const run = simulate(problem, { initial, scheme, drawn, cells: 32 });
      run.advance(100);
      const { error, covered } = run.measure();
      assert.ok(run.stable && error < 0.1 && covered >= 0 && covered <= 1, `${initial} ${scheme} ${error}`);
    }
  }
});

test('only the semi-implicit scheme takes a long step', () => {
  const bad = simulate(problem, { step: 8 });
  assert.equal(bad.stable, false);
  bad.advance(500);
  assert.equal(bad.blownUp, true);
  const good = simulate(problem, { step: 8, scheme: 'semi-implicit' });
  good.advance(100);
  assert.ok(good.stable && !good.blownUp);
});

test('the reference stays finite on every grid the lab offers', () => {
  for (const n of [32, 64, 128]) {
    const values = problem({}, n).reference(100);
    assert.ok(values.every((v) => Math.abs(v) < 2), `${n} cells`);
  }
});
