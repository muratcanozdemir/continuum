import test from 'node:test';
import assert from 'node:assert/strict';
import { PULSE, atGlass, cavityMode } from '../doc/lab/maxwell/exact.mjs';
import { CASES, electricError, problem, study } from '../doc/lab/maxwell/problem.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { problem as membrane } from '../doc/lab/membrane/problem.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the exact solutions are what they say', () => {
  near(cavityMode(1, 1)(0.5, 0.5, 1 / Math.SQRT2), -1, 1e-12, 'half a period');
  const wave = atGlass(2);
  // E and its slope are continuous at the face.
  near(wave(0.5 - 1e-9, 0.3), wave(0.5 + 1e-9, 0.3), 1e-6, 'value');
  const slope = (x) => (wave(x + 1e-6, 0.3) - wave(x - 1e-6, 0.3)) / 2e-6;
  near(slope(0.5 - 2e-6), slope(0.5 + 2e-6), 1e-2, 'slope');
  near(wave(0.2, 0.55), -1 / 3, 1e-3, 'the echo is inverted, a third');
  near(wave(0.3, 0), PULSE(0.3), 1e-9, 'start');
});

test('the energy is constant and H divergence-free in every case', () => {
  for (const initial of Object.keys(CASES)) {
    const run = simulate(problem, { initial, cells: 32 });
    const { energy } = run.measure();
    run.advance(100);
    const after = run.measure();
    near(after.energy / energy, 1, 1e-12, initial);
    assert.ok(after.divergence < 1e-11, `${initial} ${after.divergence}`);
  }
});

test("Yee's E is the leapfrog membrane", () => {
  const a = simulate(problem, { initial: 'mode', cells: 16, courant: 0.5 });
  const b = simulate(membrane, { initial: 'mode', cells: 16, courant: 0.5, speed: 1 });
  a.advance(30);
  b.advance(30);
  assert.ok(maxError(a.u.subarray(0, 289), b.u) < 1e-12);
});

test('every case converges', () => {
  near(observedOrder(study({ initial: 'mode' })), 2, 0.1, 'mode');
  near(observedOrder(study({ initial: 'pulse' })), 2, 0.2, 'pulse');
  assert.ok(observedOrder(study({ initial: 'glass' }, 0.5, [64, 128, 256])) > 1.5);
  for (const initial of ['slits', 'lens']) {
    const [a, b] = study({ initial }, 0.5, [32, 64]);
    assert.ok(b.error < a.error, `${initial} ${a.error} ${b.error}`);
  }
});

test('the run compares with its reference, past the echo too', () => {
  for (const initial of Object.keys(CASES)) {
    const run = simulate(problem, { initial, cells: 32 });
    run.advance(20);
    assert.ok(electricError(32, run.u, run.reference()) < 0.5, initial);
    run.advance(20);
    assert.ok(electricError(32, run.u, run.reference()) < 0.6, initial);
  }
  const lit = simulate(problem, { initial: 'slits', cells: 32 });
  assert.ok(Number.isNaN(lit.view(lit.u)[16]));
  const glass = simulate(problem, { cells: 32 });
  assert.ok(Number.isNaN(glass.view(glass.u)[5 * 33 + 16]) && !Number.isNaN(glass.view(glass.u)[5 * 33 + 20]));
});

test('too long a step blows up', () => {
  const bad = simulate(problem, { courant: 0.8, initial: 'pulse', cells: 32 });
  assert.equal(bad.stable, false);
  bad.advance(500);
  assert.equal(bad.blownUp, true);
});
