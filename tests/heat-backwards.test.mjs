import test from 'node:test';
import assert from 'node:assert/strict';
import { forward, forwardMatrix, marchBack, quasiReversible, recover, slopes, curvatures, totalVariation, waveBack, METHODS } from '../doc/lab/heat-backwards/solver.mjs';
import { CELLS, DEFAULTS, againstNoise, measurement, modesAboveNoise, relativeError, solve, study, waveContrast } from '../doc/lab/heat-backwards/problem.mjs';
import { multiply, norm } from '../doc/lab/inverse.mjs';

const N = 32;
const mode = (k, n = N) => Float64Array.from({ length: n - 1 }, (_, i) => Math.sin((k * Math.PI * (i + 1)) / n));
const close = (a, b, within, what) => a.forEach((value, i) => assert.ok(Math.abs(value - b[i]) < within, `${what} at ${i}: ${value} ${b[i]}`));
/** The eigenvalue of minus the second difference for wave k. */
const stiffness = (k, n = N) => (2 * n * Math.sin((k * Math.PI) / (2 * n))) ** 2;

test('the forward problem damps each wave as the heat equation does', () => {
  const A = forwardMatrix(N, 0.01);
  for (const k of [1, 2, 3]) {
    const decay = Math.exp(-0.01 * (k * Math.PI) ** 2);
    close(multiply(A, mode(k)), mode(k).map((v) => decay * v), 4e-3, `wave ${k}`);
    close(multiply(A, mode(k)), forward(mode(k), 0.01), 1e-12, 'matrix');
  }
});

test('marching back multiplies each wave as the explicit scheme says, and ruins noise', () => {
  // Few steps: over many, rounding in the finest wave grows past any tolerance.
  const r = (0.01 / 10) * N * N;
  for (const k of [1, 5]) {
    const gain = (1 + r * (stiffness(k) / N / N)) ** 10;
    close(marchBack(mode(k), 0.01, 10), mode(k).map((v) => gain * v), 1e-6, `wave ${k}`);
  }
  assert.ok(norm(marchBack(mode(31), 0.01)) > 1e12);
});

test('quasi-reversibility multiplies each wave within its bound', () => {
  const [spread, e] = [0.01, 0.004];
  for (const k of [1, 4, 9]) {
    const exact = Math.exp((spread * stiffness(k)) / (1 + e * stiffness(k)));
    close(quasiReversible(mode(k), spread, e, 4000), mode(k).map((v) => exact * v), 2e-3 * exact, `wave ${k}`);
  }
  assert.ok(norm(quasiReversible(mode(31), spread, e)) < Math.exp(spread / e) * norm(mode(31)));
});

test('the penalties measure jumps and bends with the ends at zero', () => {
  const x = Float64Array.from({ length: 7 }, (_, i) => i + 1);
  assert.deepEqual([...multiply(slopes(8), x)], [1, 1, 1, 1, 1, 1, 1, -7]);
  assert.deepEqual([...multiply(curvatures(8), x)], [0, 0, 0, 0, 0, 0, -8]);
});

test('total variation gives back a box that smoothing penalties round off', () => {
  const settings = { ...DEFAULTS, initial: 'box' };
  const [variation, smooth] = ['variation', 'smooth'].map((method) => solve({ ...settings, method }));
  assert.ok(variation.error < 0.7 * smooth.error);
  // Its penalty is what it says: more of it, less variation.
  const { b } = measurement(settings);
  const A = forwardMatrix(CELLS, settings.spread);
  const total = (lambda) => multiply(slopes(CELLS), totalVariation(A, b, lambda)).reduce((sum, v) => sum + Math.abs(v), 0);
  assert.ok(total(0.05) < total(0.002));
});

test('every regularised method holds, and fits no closer than the noise', () => {
  const settings = { ...DEFAULTS, initial: 'gaussian' };
  for (const method of Object.keys(METHODS)) {
    const result = solve({ ...settings, method });
    if (method === 'march' || method === 'plain') {
      assert.ok(result.error > 1e10, method);
      continue;
    }
    assert.ok(result.error < 0.4, `${method}: ${result.error}`);
    const misfit = relativeError(result.fit, result.b) * norm(result.b);
    if (method !== 'quasi' && method !== 'variation') assert.ok(misfit < 1.2 * result.size, `${method}: ${misfit} ${result.size}`);
  }
});

test('the factor makes each method stronger', () => {
  const data = measurement(DEFAULTS);
  const A = forwardMatrix(CELLS, DEFAULTS.spread);
  const run = (method, factor) => recover({ method, A, b: data.b, spread: DEFAULTS.spread, size: data.size, factor }).strength;
  for (const method of ['truncated', 'cg', 'landweber']) assert.ok(run(method, 3) < run(method, 1), method);
  for (const method of ['tikhonov', 'quasi']) assert.ok(run(method, 3) > run(method, 1), method);
});

test('less noise, less error, slowly; and about six waves stand above 1%', () => {
  assert.equal(modesAboveNoise(0.01, 0.01), 6);
  assert.equal(solve({ ...DEFAULTS, method: 'truncated' }).strength, 6);
  const rows = againstNoise({ ...DEFAULTS, initial: 'gaussian' });
  rows.slice(1).forEach((row, i) => assert.ok(row.error < rows[i].error));
  assert.ok(rows.at(-1).error > rows[0].error / 20);
});

test('the wave runs backwards exactly, and lets noise through at about its size', () => {
  for (const initial of ['box', 'gaussian', 'peaks', 'sine']) {
    assert.ok(waveContrast({ ...DEFAULTS, initial, noise: 0 }).error < 1e-12, initial);
    for (const noise of [0.001, 0.01]) {
      const ratio = waveContrast({ ...DEFAULTS, initial, noise }).error / noise;
      assert.ok(ratio > 1 && ratio < 3.5, `${initial}: ${ratio}`);
    }
  }
  assert.equal(waveBack(mode(1), mode(1), 1).length, N - 1);
});

test('the study has a row for each method', () => {
  assert.equal(study([['sine', 0.01]]).length, Object.keys(METHODS).length);
});
