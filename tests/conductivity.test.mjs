import test from 'node:test';
import assert from 'node:assert/strict';
import { exactTemperature } from '../doc/lab/conductivity/exact.mjs';
import { adjoint, divide, fit, hearing, jacobian, residual, temperature } from '../doc/lab/conductivity/solver.mjs';
import { DEFAULTS, ELEMENTS, METHODS, SHAPES, againstNoise, measurement, relativeError, solve, study, truthOf } from '../doc/lab/conductivity/problem.mjs';
import { norm } from '../doc/lab/inverse.mjs';

const model = (f, n) => Float64Array.from({ length: n }, (_, e) => Math.log(f((e + 0.5) / n)));

test('a uniform rod has its parabola, from both the reference and the elements', () => {
  const exact = (x, right) => (x * (1 - x)) / 2 + right * x;
  for (const right of [0, 0.25]) {
    const series = exactTemperature(() => 1, right);
    const u = temperature(new Float64Array(20), right);
    u.forEach((value, i) => {
      assert.ok(Math.abs(value - exact(i / 20, right)) < 1e-12);
      assert.ok(Math.abs(series(i / 20) - exact(i / 20, right)) < 1e-7);
    });
  }
});

test('the elements come to the quadrature at second order', () => {
  const f = SHAPES.wave.f;
  const series = exactTemperature(f, 0.25);
  const error = (n) => Math.max(...temperature(model(f, n), 0.25).map((v, i) => Math.abs(v - series(i / n))));
  assert.ok(Math.log2(error(20) / error(40)) > 1.8 && error(40) < 1e-4);
});

test('the adjoint gradient is that of small changes', () => {
  const n = 12;
  const m = model(SHAPES.wave.f, n);
  const r = Float64Array.from({ length: n - 1 }, (_, i) => Math.cos(3 * i));
  const g = adjoint(m, temperature(m, 0.25), r);
  const sum = (model_) => temperature(model_, 0.25).slice(1, -1).reduce((total, v, i) => total + r[i] * v, 0);
  g.forEach((value, e) => {
    const nudged = (by) => m.map((v, i) => (i === e ? v + by : v));
    assert.ok(Math.abs(value - (sum(nudged(1e-6)) - sum(nudged(-1e-6))) / 2e-6) < 1e-8, `element ${e}`);
  });
  const data = [{ right: 0.25, readings: new Float64Array(n - 1) }];
  const rows = jacobian(m, data);
  assert.equal(rows.length, n - 1);
  rows[4].forEach((value, e) => assert.equal(value, adjoint(m, temperature(m, 0.25), r.map((_, i) => (i === 4 ? 1 : 0)))[e]));
});

test('without noise, two experiments give the material back', () => {
  const { data } = measurement({ initial: 'layer', experiment: 'both', noise: 0, seed: 1 });
  const { m } = fit(data, ELEMENTS, { passes: 30 });
  assert.ok(norm(residual(m, data)) < 1e-6);
  assert.ok(relativeError(m.map(Math.exp), truthOf('layer')) < 0.01);
});

test('where the slope vanishes the readings say almost nothing', () => {
  const { data } = measurement({ initial: 'wave', experiment: 'level', noise: 0, seed: 1 });
  const m = truthOf('wave').map(Math.log);
  const heard = hearing(m, data);
  // The flattest element of u.
  const u = temperature(m, 0);
  const slopes = [...m].map((_, e) => Math.abs(u[e + 1] - u[e]));
  const flat = slopes.indexOf(Math.min(...slopes));
  assert.ok(heard[flat] < 0.05);
  // Doubling a there changes the readings by less than 0.1% noise would.
  const doubled = m.map((v, e) => (e === flat ? v + Math.log(2) : v));
  assert.ok(norm(residual(doubled, data)) < 0.001 * norm(data[0].readings));
});

test('dividing works on clean readings and fails on noisy ones', () => {
  const clean = measurement({ initial: 'wave', experiment: 'tilted', noise: 0, seed: 1 }).data[0];
  const a = divide(clean);
  const truth = truthOf('wave');
  // Away from where the slope vanishes.
  for (let e = 0; e < 25; e++) assert.ok(Math.abs(a[e] - truth[e]) < 0.02, `element ${e}`);
  assert.ok(solve({ ...DEFAULTS, initial: 'blind', experiment: 'tilted', method: 'divide' }).error > 1);
});

test('the smoothed methods fit to the noise and beat the bare ones', () => {
  const run = (method) => solve({ ...DEFAULTS, method, experiment: 'tilted' });
  const [newton, marquardt] = [run('newton-smooth'), run('marquardt-smooth')];
  for (const result of [newton, marquardt]) assert.ok(Math.abs(result.misfit / result.size - 1) < 0.02 && result.error < 0.04);
  assert.ok(Math.abs(newton.error - marquardt.error) < 1e-3 && marquardt.passes < newton.passes);
  assert.ok(run('newton').error > 2 * marquardt.error && run('marquardt').error > 2 * marquardt.error);
});

test('a second experiment and less noise both help', () => {
  assert.ok(solve({ ...DEFAULTS, experiment: 'both' }).error < 0.6 * solve(DEFAULTS).error);
  const rows = againstNoise(DEFAULTS, [0.01, 0.001, 0.0001]);
  assert.ok(rows[2].error < rows[1].error && rows[1].error < rows[0].error);
});

test('the study has a row for each method', () => {
  assert.equal(study([['wave', 'both']]).length, Object.keys(METHODS).length);
});
