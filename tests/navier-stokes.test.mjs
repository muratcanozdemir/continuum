import test from 'node:test';
import assert from 'node:assert/strict';
import { carried, divergence, project, speed, split, vorticity } from '../doc/lab/navier-stokes/solver.mjs';
import { GHIA_CENTRE, potentialFlow, taylorGreen } from '../doc/lab/navier-stokes/exact.mjs';
import { CASES, flowFor, problem, study } from '../doc/lab/navier-stokes/problem.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the exact vortices are divergence-free and obey momentum', () => {
  const nu = 0.1;
  const { u, v, p } = taylorGreen(nu);
  const h = 1e-4;
  const [x, y, t] = [0.7, 1.9, 0.3];
  const dx = (f) => (f(x + h, y, t) - f(x - h, y, t)) / (2 * h);
  const dy = (f) => (f(x, y + h, t) - f(x, y - h, t)) / (2 * h);
  const lap = (f) => (f(x + h, y, t) + f(x - h, y, t) + f(x, y + h, t) + f(x, y - h, t) - 4 * f(x, y, t)) / h ** 2;
  near(dx(u) + dy(v), 0, 1e-8, 'divergence');
  const ut = (u(x, y, t + h) - u(x, y, t - h)) / (2 * h);
  near(ut + u(x, y, t) * dx(u) + v(x, y, t) * dy(u), -dx(p) + nu * lap(u), 1e-6, 'momentum');
});

test('potential flow goes round the circle, not through it', () => {
  const flow = potentialFlow(1, 0.5, 0, 0);
  for (const angle of [0.3, 2, 4]) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [u, v] = flow(0.5 * c, 0.5 * s);
    near(u * c + v * s, 0, 1e-12, 'no flow through');
  }
  near(flow(0, 0.5)[0], 2, 1e-12, 'twice the speed at the side');
  assert.deepEqual(flow(0, 0), [0, 0]);
});

test('the carried value comes from upstream', () => {
  assert.equal(carried(1, 2, 3, 4, 1), 2.5);
  assert.equal(carried(1, 2, 3, 4, -1), 2.5);
  assert.equal(carried(0, 1, 0, 0, 1), 1);
});

test('projection removes the divergence', () => {
  for (const initial of Object.keys(CASES)) {
    const flow = flowFor(initial, 100, 16);
    const state = Float64Array.from({ length: problem({ initial }, 16).start.length }, (_, i) => Math.sin(i * i));
    const [u, v, p] = split(flow, state);
    const p0 = problem({ initial }, 16);
    u.set(split(flow, p0.stepper(p0.dt)(p0.start))[0]);
    v.fill(0);
    project(flow, u, v, p, 0.01, 1e-8);
    assert.ok(divergence(flow, u, v) < 1e-6, `${initial} ${divergence(flow, u, v)}`);
  }
});

test('second order or better on the fading vortices', () => {
  assert.ok(observedOrder(study({ reynolds: 10 })) > 1.8);
});

test('the lid-driven box agrees with the published value', () => {
  const run = simulate(problem, { initial: 'cavity', reynolds: 100 });
  run.advance(Math.ceil(16 / run.dt));
  near(run.measure().centre, GHIA_CENTRE[100], 2e-3, 'Ghia');
});

test('eddies leave the cylinder at 150 and not at 20', () => {
  const swing = (reynolds) => {
    const run = simulate(problem, { reynolds, cells: 24 });
    let [low, high] = [0, 0];
    while (run.time < 12) {
      run.advance(8);
      if (run.time > 9) [low, high] = [Math.min(low, run.measure().probe), Math.max(high, run.measure().probe)];
    }
    assert.ok(run.measure().divergence < 0.05 && !run.blownUp);
    return high - low;
  };
  assert.ok(swing(150) > 0.5);
  assert.ok(swing(20) < 0.05);
});

test('both pictures, with and without viscosity', () => {
  for (const initial of Object.keys(CASES)) {
    for (const show of ['speed', 'vorticity']) {
      const run = simulate(problem, { initial, show, reynolds: 0, cells: 16 });
      run.advance(3);
      assert.equal(run.view(run.u).length, run.columns * run.problem.flow.ny);
      assert.equal(run.view(run.reference()).length, run.columns * run.problem.flow.ny);
    }
  }
  const flow = flowFor('vortex', 10, 16);
  const start = problem({ initial: 'vortex' }, 16).start;
  const [u, v] = split(flow, start);
  assert.ok(Math.max(...speed(flow, u, v)) <= 1 && Math.max(...vorticity(flow, u, v)) > 1.5);
});
