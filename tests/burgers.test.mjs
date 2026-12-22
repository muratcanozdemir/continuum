import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, FLUXES, SCHEMES, step, timeStep } from '../doc/lab/burgers/solver.mjs';
import { breakingTime, exactSolution } from '../doc/lab/burgers/exact.mjs';
import { SHAPES } from '../doc/lab/burgers/initial.mjs';
import { convergence } from '../doc/lab/burgers/convergence.mjs';
import { createSimulation, fastest } from '../doc/lab/burgers/simulation.mjs';
import { l1Error, maxError, observedOrder } from '../doc/lab/measure.mjs';

const CONSERVATIVE = ['godunov', 'rusanov', 'maccormack'];
const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

function ring(next, n) {
  const u = Float64Array.from({ length: n + 1 }, () => 2 * next() - 1);
  u[n] = u[0];
  return u;
}

const total = (u) => u.slice(1).reduce((a, b) => a + b, 0);

test('the conservative schemes keep the total on a ring, and the other does not', () => {
  const next = random(13);
  for (const scheme of SCHEMES) {
    let u = ring(next, 32);
    const before = total(u);
    for (let i = 0; i < 10; i++) u = step(u, 0.5, 0.1, scheme, 'periodic');
    if (CONSERVATIVE.includes(scheme)) near(total(u), before, 1e-10, scheme);
    else assert.ok(Math.abs(total(u) - before) > 1e-3, scheme);
  }
});

test('the Godunov flux is the flux of the exact solution of a jump', () => {
  assert.equal(FLUXES.godunov(-1, 1), 0); // a fan through zero
  assert.equal(FLUXES.godunov(1, 2), 0.5); // a fan moving right
  assert.equal(FLUXES.godunov(-2, -1), 0.5); // a fan moving left
  assert.equal(FLUXES.godunov(2, -1), 2); // a shock moving right
  assert.equal(FLUXES.godunov(1, -2), 2); // a shock moving left
  for (const flux of Object.values(FLUXES)) assert.equal(flux(3, 3), 4.5);
});

test('Godunov and Rusanov make no new extremes while S <= 1', () => {
  const next = random(17);
  for (let trial = 0; trial < 60; trial++) {
    for (const scheme of ['godunov', 'rusanov']) {
      const start = ring(next, 32);
      const [speed, viscosity, dx] = [Math.max(...start.map(Math.abs)), (trial % 3) * 0.02, 1 / 32];
      const dt = timeStep(1, speed, viscosity, dx);
      let u = start;
      for (let i = 0; i < 20; i++) u = step(u, dt / dx, (viscosity * dt) / (dx * dx), scheme, 'periodic');
      assert.ok(Math.max(...u) <= Math.max(...start) + 1e-12 && Math.min(...u) >= Math.min(...start) - 1e-12, `${scheme} ${trial}`);
    }
  }
});

test('a run past S = 1 blows up', () => {
  for (const scheme of CONSERVATIVE) {
    const run = createSimulation({ scheme, initial: 'gaussian', courant: 2 });
    run.advance(5000);
    assert.ok(run.blownUp && !run.stable, scheme);
  }
});

test('a shock moves at the mean of its sides, unless the scheme is not conservative', () => {
  for (const scheme of SCHEMES) {
    const run = createSimulation({ scheme, initial: 'shock', boundary: 'open', cells: 100 });
    run.advance(Math.round(0.5 / run.dt));
    // Where the profile passes a half, having started at 0.3.
    const front = run.u.findIndex((v) => v < 0.5) * run.dx;
    near(front, scheme === 'advective' ? 0.3 : 0.3 + run.time / 2, 0.03, scheme);
  }
});

test('MacCormack holds a rarefaction as a jump, which Godunov spreads', () => {
  const error = (scheme) => {
    const rows = convergence({ scheme, profile: SHAPES.fan.f, boundary: 'open', length: 1, time: 0.5 });
    return rows.at(-1).error;
  };
  assert.ok(error('maccormack') > 0.1);
  assert.ok(error('godunov') < 0.005);
});

test('the exact solution: a shock, a fan, and characteristics before they cross', () => {
  const shock = exactSolution({ initial: SHAPES.shock.f, boundary: 'open', length: 1 });
  near(shock(0.54, 0.5), 1, 1e-3, 'behind the shock');
  near(shock(0.56, 0.5), 0, 1e-3, 'ahead of it');
  const fan = exactSolution({ initial: SHAPES.fan.f, boundary: 'open', length: 1 });
  for (const x of [0.35, 0.5, 0.75]) near(fan(x, 0.5), (x - 0.3) / 0.5, 2e-3, `fan at ${x}`);
  const wave = exactSolution({ initial: SHAPES.wave.f, boundary: 'periodic', length: 1 });
  for (const x of [0.1, 0.45, 0.8]) {
    const u = wave(x, 0.1);
    near(u, SHAPES.wave.f(x - u * 0.1), 1e-5, `u = u0(x - u t) at ${x}`);
  }
  assert.equal(wave(0.25, 0), 1);
});

test('the viscous exact solution matches the travelling shock', () => {
  const [left, right, viscosity] = [1, 0.2, 0.01];
  const [speed, half] = [(left + right) / 2, (left - right) / 2];
  const front = (x, t) => speed - half * Math.tanh((half * (x - 0.3 - speed * t)) / (2 * viscosity));
  const u = exactSolution({ initial: (x) => front(x, 0), boundary: 'open', length: 1, viscosity });
  for (const t of [0.2, 0.6]) for (const x of [0.1, 0.4, 0.55, 0.8, 1]) near(u(x, t), front(x, t), 1e-5, `${x} at ${t}`);
});

test('on a ring a late solution has settled to the mean', () => {
  for (const viscosity of [0, 0.01]) {
    const u = exactSolution({ initial: SHAPES.box.f, boundary: 'periodic', length: 1, viscosity });
    near(u(0.2, 1000), 0.3, 2e-3, `viscosity ${viscosity}`);
  }
});

test('when a shock forms', () => {
  near(breakingTime(SHAPES.wave.f, 'periodic', 1), 1 / (2 * Math.PI), 1e-5, 'sine');
  near(breakingTime((x) => SHAPES.wave.f(x / 2), 'periodic', 2), 1 / Math.PI, 1e-5, 'a longer sine');
  assert.equal(breakingTime(SHAPES.shock.f, 'open', 1), 0);
  assert.equal(breakingTime(SHAPES.fan.f, 'open', 1), Infinity);
  assert.equal(breakingTime(SHAPES.fan.f, 'periodic', 1), 0); // the ring closes on a step down
});

test('smooth solutions converge at each scheme its order, with and without viscosity', () => {
  for (const [time, viscosity] of [[0.06, 0], [0.5, 0.01]]) {
    for (const [scheme, order] of [['godunov', 1], ['rusanov', 1], ['maccormack', 2], ['advective', 1]]) {
      const rows = convergence({ scheme, profile: SHAPES.gaussian.f, boundary: 'periodic', length: 1, viscosity, time });
      near(observedOrder(rows), order, 0.15, `${scheme} ν=${viscosity}`);
    }
  }
});

test('after a shock the conservative schemes converge to it, and the other does not', () => {
  const order = (scheme) => observedOrder(convergence({ scheme, profile: SHAPES.shock.f, boundary: 'open', length: 1, time: 0.5 }));
  for (const scheme of CONSERVATIVE) near(order(scheme), 1, 0.1, scheme);
  near(order('advective'), 0, 0.1, 'advective');
});

test('every choice on the page runs', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const boundary of BOUNDARIES) {
      for (const scheme of SCHEMES) {
        const run = createSimulation({ initial, boundary, scheme, viscosity: scheme === 'rusanov' ? 0.005 : 0 });
        run.advance(60);
        const { momentum, error, worst } = run.measure();
        assert.ok([momentum, error, worst].every(Number.isFinite), `${initial} ${boundary} ${scheme}`);
        assert.equal(run.reference(), run.reference(), 'worked out once');
      }
    }
  }
  const run = createSimulation({ initial: 'drawn', drawn: Float64Array.of(0, -2, 0), cells: 4 });
  assert.deepEqual([...run.u], [0, -1, -2, -1, 0]);
  assert.equal(run.measure().error, 0);
  assert.equal(fastest(() => 0), 0.1);
  assert.equal(maxError(run.u, run.start), 0);
  assert.equal(l1Error(Float64Array.of(1, 1), Float64Array.of(0, 0), 2), 2);
});
