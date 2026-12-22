import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, pastWall } from '../doc/lab/eikonal/exact.mjs';
import { METHODS, problem } from '../doc/lab/eikonal/problem.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('each time has the gradient its speed asks', () => {
  const h = 1e-5;
  for (const [name, { time, speed = () => 1 }] of Object.entries(CASES)) {
    for (const [x, y] of [[0.3, 0.6], [0.9, 0.2]]) {
      const tx = (time(x + h, y) - time(x - h, y)) / (2 * h);
      const ty = (time(x, y + h) - time(x, y - h)) / (2 * h);
      near(Math.hypot(tx, ty) * speed(x, y), 1, 1e-6, name);
    }
  }
  // Continuous across the edge of the shadow.
  near(pastWall(0.8, 1 - 1e-9), pastWall(0.8, 1 + 1e-9), 1e-6, 'shadow edge');
});

test('the three orderings agree once done', () => {
  for (const initial of Object.keys(CASES)) {
    const results = Object.keys(METHODS).map((scheme) => {
      const run = simulate(problem, { initial, scheme, cells: 32 });
      assert.ok(run.measure().unreached > 0);
      run.advance(200);
      assert.equal(run.measure().unreached, 0, `${initial} ${scheme}`);
      assert.ok(run.measure().error < 0.15, `${initial} ${run.measure().error}`);
      return run.u;
    });
    for (const other of results.slice(1)) assert.ok(other.every((t, k) => Math.abs(t - results[0][k]) < 1e-9), initial);
  }
});

test('close to first order', () => {
  for (const initial of Object.keys(CASES)) {
    const order = observedOrder(converge(problem, { initial }, 129, [32, 64, 128]));
    assert.ok(order > 0.55 && order < 1.2, `${initial} ${order}`);
  }
});

test('the picture marks the wall', () => {
  const p = problem({}, 8);
  const view = p.view(p.start);
  assert.ok(Number.isNaN(view[4]) && !Number.isNaN(view[8 * 9 + 4]));
});
