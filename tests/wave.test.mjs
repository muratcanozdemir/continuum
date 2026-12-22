import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARIES, SCHEMES, energy, firstStep, phaseSpeed, stabilityLimit, step } from '../doc/lab/wave/solver.mjs';
import { MOTIONS, exactSolution } from '../doc/lab/wave/exact.mjs';
import { startState } from '../doc/lab/wave/start.mjs';
import { convergence } from '../doc/lab/wave/convergence.mjs';
import { createSimulation } from '../doc/lab/wave/simulation.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

/** A random state that satisfies the boundary condition. */
function noise(next, n, boundary) {
  const u = Float64Array.from({ length: n + 1 }, () => next() - 0.5);
  if (boundary === 'fixed') u[0] = u[n] = 0;
  if (boundary === 'periodic') u[n] = u[0];
  return u;
}

const allowed = (theta) => (theta === 0 ? [0.3, 1] : [0.3, 1, 7]);

test('the schemes keep their discrete energy', () => {
  const next = random(5);
  for (const boundary of BOUNDARIES) {
    for (const theta of Object.values(SCHEMES)) {
      for (const courant of allowed(theta)) {
        const grid = { speed: 2, dx: 1 / 24, dt: courant / 48, theta };
        let [previous, u] = [noise(next, 24, boundary), noise(next, 24, boundary)];
        const before = energy(previous, u, grid);
        for (let i = 0; i < 200; i++) [previous, u] = [u, step(previous, u, courant, theta, boundary)];
        near(energy(previous, u, grid) / before, 1, 1e-9, `${boundary} θ=${theta} C=${courant}`);
      }
    }
  }
});

test('the schemes run backwards as well as forwards', () => {
  const next = random(9);
  for (const boundary of BOUNDARIES) {
    for (const theta of Object.values(SCHEMES)) {
      const [a, b] = [noise(next, 16, boundary), noise(next, 16, boundary)];
      const c = step(a, b, 0.9, theta, boundary);
      assert.ok(maxError(step(c, b, 0.9, theta, boundary), a) < 1e-12, `${boundary} ${theta}`);
    }
  }
});

test('leapfrog blows up past C = 1 and the implicit schemes do not', () => {
  assert.equal(stabilityLimit(0), 1);
  assert.equal(stabilityLimit(0.25), Infinity);
  assert.equal(stabilityLimit(0.5), Infinity);
  const unstable = createSimulation({ courant: 1.05 });
  assert.equal(unstable.stable, false);
  unstable.advance(10000);
  assert.equal(unstable.blownUp, true);
  for (const scheme of ['average-acceleration', 'implicit']) {
    const run = createSimulation({ scheme, courant: 10 });
    run.advance(500);
    assert.ok(Math.max(...run.u.map(Math.abs)) < 2, scheme);
  }
});

test('leapfrog at C = 1 is exact for a string released from rest', () => {
  for (const boundary of BOUNDARIES) {
    for (const initial of Object.keys(INITIAL).filter((key) => key !== 'box')) {
      const run = createSimulation({ initial, boundary, courant: 1, cells: 64 });
      run.advance(150);
      // To the size of the shape at the ends, where a fixed string is held.
      const ends = boundary === 'fixed' ? INITIAL[initial].f(0) + INITIAL[initial].f(1) : 0;
      // A sine does not satisfy the free condition: it has a corner there.
      if (boundary === 'free' && initial === 'sine') continue;
      assert.ok(run.measure().error < 1e-12 + ends, `${boundary} ${initial}: ${run.measure().error}`);
    }
  }
});

test('a standing mode oscillates at its own frequency', () => {
  const [length, speed, k] = [2, 0.7, Math.PI];
  const u = exactSolution({ shape: (x) => Math.sin(k * x), boundary: 'fixed', length, speed });
  for (const x of [0, 0.4, 1.3, 2]) near(u(x, 3.1), Math.sin(k * x) * Math.cos(k * speed * 3.1), 1e-12, x);
});

test('a travelling pulse moves at speed c, and each kind of end reflects it its own way', () => {
  const pulse = (x) => Math.exp(-((x - 0.5) ** 2) / 0.002);
  const at = (boundary, motion, x, t) => exactSolution({ shape: pulse, motion, boundary, length: 1, speed: 1 })(x, t);
  near(at('periodic', 'right', 0.75, 0.25), 1, 1e-9, 'moved right');
  near(at('periodic', 'left', 0.25, 0.25), 1, 1e-9, 'moved left');
  near(at('periodic', 'right', 0.5, 7), 1, 1e-9, 'round the ring seven times');
  near(at('fixed', 'right', 0.5, 1), -1, 1e-9, 'back upside down');
  near(at('free', 'right', 0.5, 1), 1, 1e-9, 'back upright');
  near(at('fixed', 'right', 0.5, 2), 1, 1e-9, 'twice reflected');
  near(at('free', 'left', 0.5, 2), 1, 1e-9, 'twice reflected');
});

test('a struck string keeps its momentum between free ends and on a ring', () => {
  const shape = (x) => INITIAL.gaussian.f(x);
  for (const boundary of ['free', 'periodic']) {
    const u = exactSolution({ shape, motion: 'struck', boundary, length: 1, speed: 1 });
    const mean = (t) => {
      let sum = 0;
      for (let j = 0; j < 400; j++) sum += u((j + 0.5) / 400, t) / 400;
      return sum;
    };
    const velocity = 5 * 0.08 * Math.sqrt(2 * Math.PI);
    for (const t of [0.3, 1.7, 4.2]) near(mean(t), velocity * t, 1e-4, `${boundary} at ${t}`);
  }
});

test('every scheme is at least second order under every boundary and motion', () => {
  for (const boundary of BOUNDARIES) {
    for (const motion of MOTIONS) {
      for (const scheme of Object.keys(SCHEMES)) {
        const rows = convergence({ scheme, profile: INITIAL.gaussian.f, motion, boundary, length: 1, speed: 0.5, time: 0.8 });
        const order = observedOrder(rows);
        assert.ok(order > 1.8 && order < 2.2, `${scheme} ${motion} ${boundary}: ${order}`);
      }
    }
  }
});

test('the phase speed is what a single mode shows', () => {
  const n = 32;
  for (const theta of Object.values(SCHEMES)) {
    for (const [mode, courant] of [[1, 0.8], [8, 0.8], [16, 0.5]]) {
      const kdx = (2 * Math.PI * mode) / n;
      const shape = Float64Array.from({ length: n + 1 }, (_, i) => Math.cos(kdx * i));
      // Released from rest, a mode is multiplied by cos(m w dt) after m steps.
      let [previous, u] = [shape, firstStep(shape, new Float64Array(n + 1), courant, theta, 'periodic')];
      for (let m = 1; m < 7; m++) [previous, u] = [u, step(previous, u, courant, theta, 'periodic')];
      // The first step only approximates that for the implicit schemes, so
      // compare the recurrence of three successive states instead.
      const after = step(previous, u, courant, theta, 'periodic');
      const twiceCos = (after[0] + previous[0]) / u[0];
      near(twiceCos, 2 * Math.cos(phaseSpeed(kdx, courant, theta) * courant * kdx), 1e-9, `θ=${theta} mode ${mode}`);
    }
  }
  near(phaseSpeed(2, 1, 0), 1, 1e-12, 'no dispersion at C = 1');
});

test('the start of a travelling wave obeys the boundary', () => {
  const profile = (s) => 1 + s;
  const fixed = startState({ profile, motion: 'right', boundary: 'fixed', cells: 8, courant: 0.5 });
  assert.deepEqual([fixed.u[0], fixed.u[8], fixed.move[0], fixed.move[8]], [0, 0, 0, 0]);
  const free = startState({ profile, motion: 'left', boundary: 'free', cells: 8, courant: 0.5 });
  near(free.move[0], 0.5 / 8, 1e-15, 'one-sided slope');
  const ring = startState({ profile, motion: 'struck', boundary: 'periodic', cells: 8, courant: 0.5 });
  assert.equal(ring.move[8], ring.move[0]);
});

test('every choice on the page runs and stays close to the exact solution', () => {
  for (const initial of ['gaussian', 'peaks', 'sine']) {
    for (const motion of MOTIONS) {
      for (const boundary of BOUNDARIES) {
        for (const scheme of Object.keys(SCHEMES)) {
          const run = createSimulation({ initial, motion, boundary, scheme });
          run.advance(100);
          const { energy: e, error } = run.measure();
          // A shape that does not meet the boundary has a corner or a jump there.
          assert.ok(Number.isFinite(e) && error < (initial === 'sine' ? 0.2 : 0.12), `${initial} ${motion} ${boundary} ${scheme}: ${error}`);
        }
      }
    }
  }
  const run = createSimulation({ initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 4 });
  assert.deepEqual([...run.u], [0, 0.5, 1, 0.5, 0]);
  assert.equal(run.measure().error, 0);
  assert.ok(run.measure().energy > 0);
});
