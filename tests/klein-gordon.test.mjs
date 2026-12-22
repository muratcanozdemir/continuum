import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, frequency, groupSpeed, schemeFrequency } from '../doc/lab/klein-gordon/solver.mjs';
import { exactSolution } from '../doc/lab/klein-gordon/exact.mjs';
import { problem } from '../doc/lab/klein-gordon/problem.mjs';
import { SHAPES } from '../doc/lab/klein-gordon/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { evolve } from '../doc/lab/spectral.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('a mode multiplied by exp(-ik d) is moved by d', () => {
  const f = (x) => Math.sin(2 * Math.PI * x) + Math.cos(6 * Math.PI * x);
  const xs = Float64Array.of(0.1, 0.55);
  const out = evolve(f, 1, 64)(xs, (k) => [Math.cos(0.2 * k), -Math.sin(0.2 * k)]);
  xs.forEach((x, i) => near(out[i], f(x - 0.2), 1e-12, x));
});

test('a single mode swings at its frequency', () => {
  const [speed, m, k] = [0.7, 3, 2 * Math.PI];
  for (const [boundary, shape] of [['periodic', Math.cos], ['short', Math.sin]]) {
    const u = exactSolution({ initial: (x) => shape(k * x), boundary, length: 1, speed, m });
    near(u(Float64Array.of(0.3), 2)[0], shape(k * 0.3) * Math.cos(frequency(k, speed, m) * 2), 1e-10, boundary);
  }
  assert.equal(groupSpeed(0, 2, 0), 2);
  assert.equal(groupSpeed(0, 2, 1), 0);
});

test('both schemes are second order under every boundary', () => {
  for (const boundary of BOUNDARIES) {
    for (const scheme of Object.keys(SCHEMES)) {
      const rows = converge(problem, { boundary, scheme, initial: 'gaussian', motion: 'released' }, 0.7, [64, 128, 256]);
      near(observedOrder(rows), 2, 0.2, `${scheme} ${boundary}`);
    }
  }
});

test('the frequency the scheme shows is the one a mode turns at', () => {
  const [n, courant, m] = [32, 0.7, 20];
  for (const [scheme, weight] of Object.entries(SCHEMES)) {
    const theta = (2 * Math.PI * 5) / n;
    const config = { boundary: 'periodic', motion: 'released', initial: 'drawn', scheme, m, courant, speed: 1 };
    const drawn = Float64Array.from({ length: n + 1 }, (_, i) => Math.cos(theta * i));
    const p = problem({ ...config, drawn }, n);
    const next = p.stepper(p.dt);
    const a = next(p.start);
    const b = next(a);
    const c = next(b);
    near((c[0] + a[0]) / b[0], 2 * Math.cos(schemeFrequency(theta, { courant, m, dt: p.dt, weight }) * p.dt), 1e-9, scheme);
  }
});

test('the energy is kept, and every choice runs', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const boundary of BOUNDARIES) {
      for (const scheme of Object.keys(SCHEMES)) {
        const run = simulate(problem, { initial, boundary, scheme, cells: 64 });
        const before = run.measure().energy;
        run.advance(30);
        near(run.measure().energy / before, 1, 1e-9, `${initial} ${boundary} ${scheme}`);
      }
    }
  }
  const bad = simulate(problem, { courant: 1.1 });
  assert.equal(bad.stable, false);
  bad.advance(3000);
  assert.equal(bad.blownUp, true);
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 1, 0), motion: 'released', cells: 4 });
  assert.ok(maxError(drawn.start, drawn.reference()) === 0);
});
