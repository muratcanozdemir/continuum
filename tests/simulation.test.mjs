import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../doc/lab/heat/simulation.mjs';
import { BOUNDARIES, SCHEMES } from '../doc/lab/heat/solver.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';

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
