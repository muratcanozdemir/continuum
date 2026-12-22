import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, amplification, modes, stabilityLimit, step } from '../doc/lab/advection/solver.mjs';
import { exactSolution } from '../doc/lab/advection/exact.mjs';
import { convergence } from '../doc/lab/advection/convergence.mjs';
import { createSimulation, mass } from '../doc/lab/advection/simulation.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const STABLE = SCHEMES.filter((s) => s !== 'ftcs');
const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

function ring(next, n) {
  const u = Float64Array.from({ length: n + 1 }, next);
  u[n] = u[0];
  return u;
}

test('a ring keeps its total under every scheme', () => {
  const next = random(3);
  for (const scheme of SCHEMES) {
    for (const nu of [0.7, -0.7]) {
      let u = ring(next, 32);
      const before = mass(u, 1);
      for (let i = 0; i < 30; i++) u = step(u, nu, scheme, 'periodic');
      near(mass(u, 1), before, 1e-9, `${scheme} ${nu}`);
    }
  }
});

test('at |nu| = 1 each stable scheme moves every value one node', () => {
  const next = random(5);
  const u = ring(next, 16);
  for (const scheme of STABLE) {
    const right = step(u, 1, scheme, 'periodic');
    const left = step(u, -1, scheme, 'periodic');
    for (let i = 1; i < 16; i++) {
      near(right[i], u[i - 1], 1e-15, scheme);
      near(left[i], u[i + 1], 1e-15, scheme);
    }
  }
});

test('upwind and Lax-Friedrichs make no new extremes within the limit', () => {
  const next = random(7);
  for (let trial = 0; trial < 50; trial++) {
    for (const scheme of ['upwind', 'lax-friedrichs']) {
      const start = ring(next, 32);
      let u = start;
      for (let i = 0; i < 10; i++) u = step(u, trial % 2 ? 0.9 : -0.9, scheme, 'periodic');
      assert.ok(Math.max(...u) <= Math.max(...start) + 1e-12 && Math.min(...u) >= Math.min(...start) - 1e-12, scheme);
    }
  }
});

test('the schemes blow up past C = 1, FTCS at any C, and only then', () => {
  assert.equal(stabilityLimit('ftcs'), 0);
  for (const scheme of STABLE) {
    assert.equal(stabilityLimit(scheme), 1);
    const run = createSimulation({ scheme, initial: 'box', courant: 1.2 });
    run.advance(10000);
    assert.ok(run.blownUp && !run.stable, scheme);
    const good = createSimulation({ scheme, initial: 'box', courant: 1 });
    good.advance(1000);
    assert.ok(!good.blownUp && good.stable, scheme);
  }
  const centred = createSimulation({ scheme: 'ftcs', courant: 0.5 });
  centred.advance(10000);
  assert.equal(centred.blownUp, true);
});

test('the amplification factor is what a step does to a mode', () => {
  const n = 24;
  for (const scheme of SCHEMES) {
    for (const nu of [0.6, -0.6]) {
      for (const k of [1, 5, 12]) {
        const theta = (2 * Math.PI * k) / n;
        const wave = (f) => Float64Array.from({ length: n + 1 }, (_, j) => f(theta * j));
        const c = step(wave(Math.cos), nu, scheme, 'periodic');
        const s = step(wave(Math.sin), nu, scheme, 'periodic');
        const [real, imaginary] = amplification(theta, nu, scheme);
        for (let j = 0; j <= n; j++) {
          near(c[j], real * Math.cos(theta * j) - imaginary * Math.sin(theta * j), 1e-12, `${scheme} cos`);
          near(s[j], real * Math.sin(theta * j) + imaginary * Math.cos(theta * j), 1e-12, `${scheme} sin`);
        }
      }
    }
  }
});

test('gain is above 1 exactly when a scheme is unstable, and C = 1 has no error', () => {
  const thetas = Array.from({ length: 50 }, (_, i) => (Math.PI * (i + 1)) / 50);
  for (const scheme of STABLE) {
    assert.ok(thetas.every((t) => modes(t, 0.8, scheme).gain <= 1 + 1e-12), scheme);
    assert.ok(thetas.some((t) => modes(t, 1.1, scheme).gain > 1), scheme);
    for (const t of thetas.slice(0, -1)) {
      near(modes(t, 1, scheme).gain, 1, 1e-12, scheme);
      near(modes(t, 1, scheme).speed, 1, 1e-12, scheme);
    }
  }
  assert.ok(thetas.slice(0, -1).every((t) => modes(t, 0.1, 'ftcs').gain > 1));
});

test('the exact solution moves the shape, round a ring or in from the end', () => {
  const initial = (x) => x;
  const ringed = exactSolution({ initial, boundary: 'periodic', length: 2, velocity: -1 });
  near(ringed(1.5, 1), 0.5, 1e-15, 'wrapped');
  const right = exactSolution({ initial, boundary: 'inflow', length: 1, velocity: 0.5, inflow: -1 });
  assert.deepEqual([right(0.2, 1), right(0.8, 1), right(0, 0)], [-1, 0.30000000000000004, 0]);
  const left = exactSolution({ initial, boundary: 'inflow', length: 1, velocity: -0.5, inflow: -1 });
  assert.deepEqual([left(0.8, 1), left(0.2, 1), left(1, 0)], [-1, 0.7, 1]);
});

test('each scheme converges at its own order, whichever way the flow goes', () => {
  for (const boundary of BOUNDARIES) {
    for (const [scheme, order] of [['upwind', 1], ['lax-friedrichs', 1], ['lax-wendroff', 2], ['ftcs', 2]]) {
      for (const velocity of [0.5, -0.5]) {
        const rows = convergence({ scheme, profile: INITIAL.gaussian.f, boundary, length: 1, velocity, time: 1 });
        near(observedOrder(rows), order, 0.1, `${scheme} ${boundary} ${velocity}`);
      }
    }
  }
});

test('every choice on the page runs, and the inflow comes in', () => {
  for (const initial of Object.keys(INITIAL)) {
    for (const boundary of BOUNDARIES) {
      for (const scheme of STABLE) {
        const run = createSimulation({ initial, boundary, scheme });
        run.advance(100);
        const { mass: amount, peak, error } = run.measure();
        assert.ok([amount, peak, error].every(Number.isFinite), `${initial} ${boundary} ${scheme}`);
      }
    }
  }
  const run = createSimulation({ boundary: 'inflow', inflow: 1, scheme: 'upwind', courant: 1, velocity: -1, cells: 16 });
  run.advance(16);
  assert.ok(maxError(run.u, new Float64Array(17).fill(1)) < 1e-12);
  assert.equal(maxError(run.u, run.reference()), 0);
  const drawn = createSimulation({ initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 4 });
  assert.deepEqual([...drawn.u], [0, 0.5, 1, 0.5, 0]);
  assert.equal(drawn.measure().error, 0);
});
