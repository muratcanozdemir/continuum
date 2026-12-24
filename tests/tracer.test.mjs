import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, isStable } from '../doc/lab/tracer/solver.mjs';
import { FIELDS, RETURN } from '../doc/lab/tracer/fields.mjs';
import { origin } from '../doc/lab/tracer/exact.mjs';
import { problem } from '../doc/lab/tracer/problem.mjs';
import study from '../doc/lab/tracer/study.mjs';
import { PLANE_SHAPES, brush, samplePlane } from '../doc/lab/plane.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('every flow squeezes nothing', () => {
  const h = 1e-5;
  for (const { velocity } of Object.values(FIELDS)) {
    const v = velocity(0.7);
    for (const [x, y] of [[0.2, 0.3], [0.6, 0.8]]) {
      near((v(x + h, y, 0.4)[0] - v(x - h, y, 0.4)[0] + v(x, y + h, 0.4)[1] - v(x, y - h, 0.4)[1]) / (2 * h), 0, 1e-6, 'divergence');
    }
  }
});

test('the paths of the exact solution are paths of the flow', () => {
  const h = 1e-4;
  for (const [name, { velocity }] of Object.entries(FIELDS)) {
    const v = velocity(0.5);
    const back = origin(name, v, 0.5);
    // Riding the flow from (x, y, t) a moment on leads back to the same start.
    const [x, y, t] = [0.4, 0.55, 0.7];
    const [a, b] = v(x, y, t);
    const here = back(x, y, t);
    const later = back(x + h * a, y + h * b, t + h);
    near(later[0], here[0], 1e-6, name);
    near(later[1], here[1], 1e-6, name);
  }
});

test('a corner carried round from outside the square comes back clean', () => {
  const back = origin('rotation', FIELDS.rotation.velocity(0.5), 0.5);
  assert.equal(back(0.02, 0.02, 1), null);
  assert.ok(back(0.6, 0.5, 1));
});

test('upwind is first order and following paths better, in every flow', () => {
  for (const flow of Object.keys(FIELDS)) {
    const order = (scheme) => observedOrder(converge(problem, { flow, scheme }, 0.25, [32, 64, 128]));
    near(order('upwind'), 1, 0.3, `${flow} upwind`);
    assert.ok(order('cubic') > 1.7, `${flow} cubic ${order('cubic')}`);
    assert.ok(order('linear') > 0.7, `${flow} linear ${order('linear')}`);
  }
});

test('the swirl brings everything back, and upwind makes no new high or low', () => {
  const run = simulate(problem, { flow: 'swirl', cells: 64 });
  run.advance(Math.round(RETURN / run.dt));
  near(run.time, RETURN, run.dt, 'time');
  assert.ok(run.measure().error < 0.25, `${run.measure().error}`);
  for (const flow of Object.keys(FIELDS)) {
    const smeared = simulate(problem, { flow, scheme: 'upwind', initial: 'square', courant: 1, cells: 32 });
    smeared.advance(80);
    assert.ok(Math.min(...smeared.u) > -1e-12 && Math.max(...smeared.u) < 1 + 1e-12, flow);
  }
});

test('upwind is unstable past 1, and following paths never', () => {
  assert.equal(isStable(1, 'upwind'), true);
  const bad = simulate(problem, { scheme: 'upwind', flow: 'uniform', initial: 'square', courant: 1.8, cells: 32 });
  assert.equal(bad.stable, false);
  bad.advance(400);
  assert.equal(bad.blownUp, true);
  for (const scheme of SCHEMES.slice(1)) {
    const good = simulate(problem, { scheme, courant: 4, cells: 32 });
    good.advance(100);
    assert.ok(!good.blownUp);
  }
});

test('every start runs in every flow, a drawn one too', () => {
  const drawn = brush(samplePlane(() => 0, 64), 0.4, 0.6, 0.1);
  for (const flow of Object.keys(FIELDS)) {
    for (const initial of [...Object.keys(PLANE_SHAPES), 'drawn']) {
      const run = simulate(problem, { flow, initial, drawn, cells: 32 });
      run.advance(10);
      const { error, peak, total } = run.measure();
      assert.ok(error < 0.8 && Number.isFinite(peak + total), `${flow} ${initial} ${error}`);
    }
  }
  // An unstable setting is studied at the default step.
  assert.ok(observedOrder(study({ scheme: 'upwind', courant: 3 })) > 0.6);
});
