import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, energy, stepper } from '../doc/lab/cahn-hilliard/solver.mjs';
import { gridStudy, problem } from '../doc/lab/cahn-hilliard/problem.mjs';
import { SHAPES } from '../doc/lab/cahn-hilliard/initial.mjs';
import { fft2 } from '../doc/lab/fft.mjs';
import { brush, samplePlane } from '../doc/lab/plane.mjs';
import { simulate } from '../doc/lab/problem.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the two-dimensional transform goes there and back', () => {
  const re = Float64Array.from({ length: 64 }, (_, i) => Math.sin(i * i));
  const im = new Float64Array(64);
  const copy = Float64Array.from(re);
  fft2(re, im, 8);
  near(re[0], copy.reduce((a, b) => a + b), 1e-12, 'mean');
  fft2(re, im, 8, true);
  assert.ok(re.every((v, i) => Math.abs(v - copy[i]) < 1e-12));
});

test('a small ripple grows at its rate', () => {
  const [n, eps, dt] = [32, 0.02, 1e-6];
  const k = 4 * Math.PI;
  for (const scheme of SCHEMES) {
    let c = Float64Array.from({ length: n * n }, (_, i) => 1e-6 * Math.cos((k * (i % n)) / n));
    const next = stepper(n, eps, dt, scheme);
    for (let i = 0; i < 2000; i++) c = next(c);
    near(c[0] / 1e-6, Math.exp((k ** 2 - eps ** 2 * k ** 4) * 0.002), 3e-3, scheme);
  }
});

test('the total is kept and the energy falls, from every start', () => {
  const drawn = brush(samplePlane(() => 0, 64), 0.5, 0.5, 0.1);
  for (const initial of [...Object.keys(SHAPES), 'drawn']) {
    const run = simulate(problem, { initial, drawn, cells: 32 });
    const { mass } = run.measure();
    let last = run.measure().energy;
    for (let i = 0; i < 5; i++) {
      run.advance(20);
      const now = run.measure();
      near(now.mass, mass, 1e-12, initial);
      assert.ok(now.energy <= last + 1e-12, `${initial} ${now.energy} ${last}`);
      assert.ok(now.error < 0.3, `${initial} ${now.error}`);
      last = now.energy;
    }
  }
  near(energy(new Float64Array(16).fill(1), 4, 0.1), 0, 1e-15, 'a single phase');
});

test('the grid error falls very fast', () => {
  const [a, , c] = gridStudy({});
  assert.ok(c.error < a.error / 100, `${a.error} ${c.error}`);
});

test('an explicit step must be tiny', () => {
  const bad = simulate(problem, { scheme: 'explicit', cells: 32 });
  assert.equal(bad.stable, false);
  bad.advance(100);
  assert.equal(bad.blownUp, true);
  assert.equal(simulate(problem, { scheme: 'explicit', step: 1e-6, cells: 32 }).stable, true);
});
