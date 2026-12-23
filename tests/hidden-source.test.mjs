import test from 'node:test';
import assert from 'node:assert/strict';
import { field } from '../doc/lab/grid2d.mjs';
import { conjugateGradient } from '../doc/lab/iterative.mjs';
import { misfit, multiply, norm, svd, tikhonov } from '../doc/lab/inverse.mjs';
import { exactTemperature, WIDTH } from '../doc/lab/hidden-source/exact.mjs';
import { findSources, inner, largest, normalised, sensorMatrix, smallest, sparsest, wide } from '../doc/lab/hidden-source/solver.mjs';
import { COUNTS, DEFAULTS, LAYOUTS, SHAPES, againstSensors, instrument, missed, placeSensors, solve, study } from '../doc/lab/hidden-source/problem.mjs';

/** The five-point solution for hot spots, on a grid of n cells. */
function discrete(sources, n) {
  const f = field(n, n, (x, y) =>
    sources.reduce((sum, s) => sum + (s.strength / (2 * Math.PI * WIDTH ** 2)) * Math.exp(-((x - s.x) ** 2 + (y - s.y) ** 2) / (2 * WIDTH ** 2)), 0),
  );
  const u = field(n, n);
  conjugateGradient(u, f, 1 / n, 1e-10);
  return u;
}

test('the five-point solution comes to the series at second order', () => {
  const sources = SHAPES.two.sources;
  const series = exactTemperature(sources);
  const error = (n) => Math.abs(discrete(sources, n).data[(n / 2) * (n + 1) + n / 2] - series(0.5, 0.5));
  assert.ok(error(128) < 1e-4);
  assert.ok(Math.log2(error(64) / error(128)) > 1.8);
});

test('a row of the sensor matrix is the reading for each source', () => {
  const n = 16;
  const sensors = [[3, 4], [8, 8], [12, 5]];
  const A = sensorMatrix(sensors, n);
  // A source of strength 2 at node (6, 9): 2 n^2 on its cell.
  const f = field(n, n);
  f.data[9 * (n + 1) + 6] = 2 * n * n;
  const u = field(n, n);
  conjugateGradient(u, f, 1 / n, 1e-12);
  const x = inner(f.data, n).map((v) => v / (n * n));
  multiply(A, x).forEach((reading, k) => assert.ok(Math.abs(reading - u.data[sensors[k][1] * (n + 1) + sensors[k][0]]) < 1e-9, `sensor ${k}`));
});

test('the factors of a wide matrix come from its transpose', () => {
  const A = [Float64Array.of(1, 2, 0, 1), Float64Array.of(0, 1, 3, -1)];
  const { s, u, v } = wide(A);
  s.forEach((value, k) => multiply(A, v[k]).forEach((a, i) => assert.ok(Math.abs(a - value * u[k][i]) < 1e-12)));
  // Tikhonov with almost no penalty is the smallest exact answer, which lies among the rows.
  const b = Float64Array.of(1, 2);
  const x = tikhonov({ s, u, v }, b, 1e-9);
  assert.ok(misfit(A, x, b) < 1e-9);
  const gram = svd(A.map((row) => Float64Array.from(A, (other) => row.reduce((sum, value, j) => sum + value * other[j], 0))));
  const weights = tikhonov(gram, b, 0);
  x.forEach((value, j) => assert.ok(Math.abs(value - weights[0] * A[0][j] - weights[1] * A[1][j]) < 1e-8));
});

test('both fit to the noise, and only sparsity gathers the sources', () => {
  const result = solve(DEFAULTS);
  const { A } = instrument(DEFAULTS);
  for (const method of ['tikhonov', 'sparse']) assert.ok(misfit(A, result[method].x, result.b) <= result.size * 1.0001, method);
  const nonzero = (x) => x.filter((v) => Math.abs(v) > 1e-9).length;
  assert.ok(nonzero(result.sparse.x) < 30 && nonzero(result.tikhonov.x) > 900);
  assert.equal(result.sparse.found.length, 2);
  assert.ok(result.sparse.missed < 0.005 && result.tikhonov.missed > 5 * result.sparse.missed);
  assert.ok(norm(smallest(A, result.b, result.size).x) < norm(result.sparse.x));
  assert.ok(sparsest(A, result.b, result.size).strength > 0);
});

test('weights keep every column within a factor five', () => {
  const { columns, weights } = normalised(instrument(DEFAULTS).A);
  const sizes = weights.map((_, j) => norm(columns.map((row) => row[j])));
  assert.ok(Math.max(...sizes) < 1 + 1e-12);
  assert.ok(Math.max(...weights) / Math.min(...weights) <= 5 + 1e-12);
});

test('touching nodes make one source, with its strength and its middle', () => {
  const n = 8;
  const x = new Float64Array((n - 1) ** 2);
  const at = (i, j) => (j - 1) * (n - 1) + i - 1;
  x[at(2, 2)] = x[at(3, 3)] = 0.5;
  x[at(6, 5)] = 0.4;
  x[at(6, 1)] = 0.05; // too faint to count
  const rounded = findSources(x, 0.02, n).map((s) => [s.x * n, s.y * n, s.strength].map((v) => Number(v.toFixed(9))));
  assert.deepEqual(rounded, [[2.5, 2.5, 1], [6, 5, 0.4]]);
  assert.equal(missed([{ x: 0, y: 0 }], []), 1);
});

test('every placing gives the number of sensors asked for, at different nodes', () => {
  for (const layout of Object.keys(LAYOUTS)) {
    for (const count of COUNTS) {
      const places = placeSensors(layout, count, 3);
      assert.equal(places.length, count);
      assert.equal(new Set(places.map(String)).size, count, `${layout} ${count}`);
      assert.ok(places.every((p) => p.every((v) => v >= 1 && v <= 31)));
    }
  }
  assert.ok(placeSensors('half', 25).every(([i]) => i <= 16));
});

test('where the sensors are matters, and the study has a row for each placing', () => {
  const rows = againstSensors(DEFAULTS, [9, 64]);
  assert.ok(rows.every((row) => row.sparse < 0.005) && rows[1].tikhonov < rows[0].tikhonov);
  assert.ok(solve({ ...DEFAULTS, layout: 'rim' }).tikhonov.missed > 0.1);
  assert.ok(solve({ ...DEFAULTS, initial: 'three', layout: 'half' }).sparse.missed > 0.05);
  assert.equal(study(['one'], ['spread', 'rim']).length, 2);
});

test('the largest singular value is that of the decomposition', () => {
  const { A } = instrument(DEFAULTS);
  assert.ok(Math.abs(largest(A) / wide(A).s[0] - 1) < 1e-6);
});
