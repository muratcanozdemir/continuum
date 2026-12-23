import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../doc/lab/heat/simulation.mjs';
import { BOUNDARIES, SCHEMES } from '../doc/lab/heat/solver.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';

import { converge, stableConfig } from '../doc/lab/problem.mjs';

test('every choice on the page runs and stays close to the exact solution', () => {
  for (const initial of Object.keys(INITIAL)) {
    for (const boundary of BOUNDARIES) {
      for (const scheme of Object.keys(SCHEMES)) {
        const run = createSimulation({ initial, boundary, scheme });
        run.advance(400);
        const { heat, error } = run.measure();
        const what = `${initial} ${boundary} ${scheme}: ${error}`;
        assert.ok(Number.isFinite(heat), what);
        // A hot block has jumps, which no grid resolves exactly.
        assert.ok(error < (initial === 'box' ? 0.05 : 0.01), what);
        assert.equal(run.steps, 400);
        assert.ok(Math.abs(run.time - 400 * run.dt) < 1e-12);
      }
    }
  }
});

test('a new run has not moved', () => {
  const run = createSimulation();
  assert.equal(run.time, 0);
  assert.equal(run.measure().error, 0);
  assert.equal(run.stable, true);
});

test('a drawn profile is the initial condition', () => {
  const run = createSimulation({ initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 4 });
  assert.deepEqual([...run.u], [0, 0.5, 1, 0.5, 0]);
});

test('an unstable run stops when it blows up', () => {
  const run = createSimulation({ initial: 'box', r: 0.8 });
  assert.equal(run.stable, false);
  run.advance(10000);
  assert.equal(run.blownUp, true);
  assert.ok(run.steps < 100);
});

// What a study of convergence does with settings its scheme cannot take.
const STUDIES = [
  ['black-scholes', { scheme: 'explicit' }, 'step', 320],
  ['fokker-planck', { scheme: 'explicit' }, 'step', 240],
  ['allen-cahn', { scheme: 'explicit' }, 'step', 256],
  ['fisher', { scheme: 'explicit', D: 0.005 }, 'step', 400],
  ['membrane', { courant: 2 }, 'courant', 128],
  ['klein-gordon', { courant: 2 }, 'courant', 512],
  ['sine-gordon', { courant: 1.3 }, 'courant', 800],
  ['continuity', { courant: 2.5 }, 'courant', 2048],
  ['hamilton-jacobi', { courant: 3 }, 'courant', 400],
  ['shallow-water', { courant: 3 }, 'courant', 800],
  ['gas-dynamics', { courant: 3 }, 'courant', 400],
  ['kelvin-helmholtz', { courant: 3 }, 'courant', 64],
];

test('a study of convergence takes a stable step whatever the controls say', async () => {
  for (const [lab, config, key, n] of STUDIES) {
    const { DEFAULTS, problem } = await import(`../doc/lab/${lab}/problem.mjs`);
    assert.ok(!problem({ ...DEFAULTS, ...config }, n).stable, `${lab} is stable as set`);
    const chosen = stableConfig(problem, { ...DEFAULTS, ...config }, n, key, DEFAULTS[key]);
    assert.ok(problem(chosen, n).stable, lab);
    // Only the step changes.
    assert.deepEqual({ ...chosen, [key]: 0 }, { ...DEFAULTS, ...config, [key]: 0 }, lab);
  }
});

test('settings that are stable, or never can be, are left alone', async () => {
  const { DEFAULTS, problem } = await import('../doc/lab/hamilton-jacobi/problem.mjs');
  for (const config of [DEFAULTS, { ...DEFAULTS, scheme: 'central' }]) {
    assert.equal(stableConfig(problem, config, 100, 'courant', DEFAULTS.courant), config);
  }
});

test('on a ring the fronts are not compared with the formula for a line', async () => {
  for (const [lab, initial] of [['fisher', 'front'], ['allen-cahn', 'wall']]) {
    const { problem } = await import(`../doc/lab/${lab}/problem.mjs`);
    const rows = converge(problem, { initial, boundary: 'periodic' }, 1, [64, 128, 256]);
    // Against the formula the error stays near the size of the front itself.
    assert.ok(rows.at(-1).error < 0.1 && rows.at(-1).error < rows[0].error / 2, `${lab} ${rows.map((r) => r.error)}`);
  }
});

test('the reference tank stays stable when the run does not', async () => {
  const { problem } = await import('../doc/lab/shallow-water/problem.mjs');
  const reference = problem({ initial: 'hump', courant: 3 }).reference(1);
  assert.ok(reference.every(Number.isFinite));
});
