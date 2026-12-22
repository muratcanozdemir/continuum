import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, constants, energy, firstStep, isStable, step } from '../doc/lab/telegraph/solver.mjs';
import { MOTIONS, exactSolution, mode } from '../doc/lab/telegraph/exact.mjs';
import { convergence } from '../doc/lab/telegraph/convergence.mjs';
import { createSimulation } from '../doc/lab/telegraph/simulation.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

test('the line constants', () => {
  assert.deepEqual(constants({ R: 4, L: 2, G: 3, C: 8 }), { speed: 0.25, a: 2, b: 0.375 });
});

test('the energy falls at every step by the loss in the wires', () => {
  const next = random(41);
  for (const boundary of BOUNDARIES) {
    for (const theta of Object.values(SCHEMES)) {
      const noise = () => {
        const u = Float64Array.from({ length: 25 }, () => next() - 0.5);
        if (boundary === 'short') u[0] = u[24] = 0;
        if (boundary === 'periodic') u[24] = u[0];
        return u;
      };
      const [dx, speed, a, b, courant] = [1 / 24, 1, 2, 0.5, 0.9];
      const dt = (courant * dx) / speed;
      const options = { courant, p: ((a + b) * dt) / 2, q: a * b * dt * dt, theta, boundary };
      const grid = { speed, dt, dx, a, b, theta };
      let [previous, u] = [noise(), noise()];
      for (let i = 0; i < 50; i++) {
        const after = step(previous, u, options);
        let lost = 0;
        for (let j = 0; j < 25; j++) lost += (j === 0 || j === 24 ? 0.5 : 1) * ((after[j] - previous[j]) / (2 * dt)) ** 2;
        near(energy(u, after, grid) - energy(previous, u, grid), -(a + b) * dt * lost * dx, 1e-9, `${boundary} ${theta}`);
        [previous, u] = [u, after];
      }
    }
  }
});

test('one mode, swinging, critically damped and overdamped', () => {
  // Differentiate numerically and put it back into the equation.
  for (const [w, a, b] of [[5, 1, 0.2], [1, 3, 1], [0, 2, 0.5], [3, 0, 0]]) {
    const v = (t) => mode(1, -0.3, w, a, b, t);
    const h = 1e-4;
    const t = 0.7;
    const second = (v(t + h) - 2 * v(t) + v(t - h)) / h ** 2;
    const first = (v(t + h) - v(t - h)) / (2 * h);
    near(second + (a + b) * first + (a * b + w * w) * v(t), 0, 1e-5, `${w} ${a} ${b}`);
    near(v(0), 1, 1e-15, 'start');
  }
});

test('on a distortionless line a sent signal keeps its shape', () => {
  const shape = (x) => INITIAL.gaussian.f(x);
  for (const [motion, move] of [['right', 0.2], ['left', -0.2]]) {
    const u = exactSolution({ initial: shape, motion, boundary: 'periodic', length: 1, speed: 0.5, a: 0.7, b: 0.7 });
    for (const x of [0.1, 0.4, 0.7]) near(u(x + move, 0.4), Math.exp(-0.7 * 0.4) * shape(x), 1e-7, `${motion} ${x}`);
  }
});

test('both schemes are second order under every boundary and start', () => {
  for (const boundary of BOUNDARIES) {
    for (const motion of MOTIONS) {
      for (const scheme of Object.keys(SCHEMES)) {
        const rows = convergence({ scheme, profile: INITIAL.gaussian.f, motion, boundary, length: 1, speed: 0.5, a: 0.8, b: 0.2, time: 0.8 });
        near(observedOrder(rows), 2, 0.2, `${scheme} ${motion} ${boundary}`);
      }
    }
  }
});

test('leapfrog is unstable past its limit and the implicit scheme is not', () => {
  assert.equal(isStable(1, 0, 0), true);
  assert.equal(isStable(1, 0.1, 0), false);
  assert.equal(isStable(9, 9, 0.25), true);
  const bad = createSimulation({ courant: 1.1 });
  assert.equal(bad.stable, false);
  bad.advance(5000);
  assert.equal(bad.blownUp, true);
  const good = createSimulation({ courant: 2, scheme: 'average-acceleration' });
  good.advance(500);
  assert.ok(!good.blownUp);
});

test('every choice on the page runs', () => {
  for (const initial of Object.keys(INITIAL)) {
    for (const motion of MOTIONS) {
      for (const boundary of BOUNDARIES) {
        const run = createSimulation({ initial, motion, boundary, cells: 32 });
        const before = run.measure().energy;
        run.advance(20);
        const { energy: after, error } = run.measure();
        assert.ok(after <= before + 1e-12 && Number.isFinite(error), `${initial} ${motion} ${boundary}`);
      }
    }
  }
  const run = createSimulation({ initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 4 });
  assert.equal(run.measure().error, 0);
  assert.equal(firstStep(run.u, new Float64Array(5), { courant: 0, p: 0, q: 0, theta: 0, boundary: 'open' })[2], 1);
});
