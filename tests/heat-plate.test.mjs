import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, isStable, total } from '../doc/lab/heat-plate/solver.mjs';
import { problem } from '../doc/lab/heat-plate/problem.mjs';
import study from '../doc/lab/heat-plate/study.mjs';
import { PLANE_SHAPES, brush, samplePlane } from '../doc/lab/plane.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

test('both schemes are second order, with either kind of edge', () => {
  for (const scheme of SCHEMES) {
    for (const boundary of BOUNDARIES) {
      const order = observedOrder(converge(problem, { scheme, boundary, initial: 'gaussian' }, 0.5, [16, 32, 64]));
      assert.ok(Math.abs(order - 2) < 0.25, `${scheme} ${boundary} ${order}`);
    }
  }
});

test('insulated edges keep the heat, and held ones let it out', () => {
  for (const scheme of SCHEMES) {
    for (const [boundary, kept] of [['neumann', true], ['dirichlet', false]]) {
      const run = simulate(problem, { scheme, boundary, cells: 32 });
      const before = total(run.u, 32);
      run.advance(600);
      const lost = before - total(run.u, 32);
      assert.ok(kept ? Math.abs(lost) < 1e-10 : lost > 1e-3, `${scheme} ${boundary} ${lost}`);
    }
  }
});

test('heat only spreads: no new hottest or coldest place', () => {
  const run = simulate(problem, { cells: 32, r: 0.25 });
  run.advance(100);
  assert.ok(Math.min(...run.u) >= 0 && Math.max(...run.u) < 1);
});

test('the explicit scheme is unstable past a quarter, and ADI never', () => {
  assert.equal(isStable(0.25, 'explicit'), true);
  const bad = simulate(problem, { r: 0.3, cells: 32 });
  assert.equal(bad.stable, false);
  bad.advance(500);
  assert.equal(bad.blownUp, true);
  const good = simulate(problem, { scheme: 'adi', r: 10, cells: 32 });
  good.advance(100);
  assert.ok(!good.blownUp);
});

test('every start runs, a drawn one too, and the study takes a step it can', () => {
  for (const initial of Object.keys(PLANE_SHAPES)) {
    const run = simulate(problem, { initial, cells: 32 });
    run.advance(100);
    assert.ok(run.measure().error < 0.05 && Number.isFinite(run.measure().centre), `${initial} ${run.measure().error}`);
  }
  const drawn = brush(samplePlane(() => 0, 64), 0.4, 0.6, 0.1);
  const run = simulate(problem, { initial: 'drawn', drawn, cells: 32 });
  run.advance(50);
  assert.ok(run.measure().error < 0.05);
  // An unstable setting is studied at the default step.
  assert.ok(observedOrder(study({ initial: 'gaussian', r: 5 })) > 1.7);
});
