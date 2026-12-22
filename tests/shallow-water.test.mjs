import test from 'node:test';
import assert from 'node:assert/strict';
import { CONSERVATIVE, SCHEMES } from '../doc/lab/shallow-water/solver.mjs';
import { middle, riemann } from '../doc/lab/shallow-water/exact.mjs';
import { depthError, problem, study } from '../doc/lab/shallow-water/problem.mjs';
import { SHAPES } from '../doc/lab/shallow-water/initial.mjs';
import { simulate } from '../doc/lab/problem.mjs';
import { hll } from '../doc/lab/finitevolume.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('a bore keeps both mass and momentum across it', () => {
  const [left, right] = [[1, 0], [0.4, 0]];
  const [h, u] = middle(left, right);
  const solution = riemann(left, right);
  // Find the bore's speed, then compare the jumps in q and in f(q).
  let [a, b] = [0, 3];
  for (let i = 0; i < 60; i++) [a, b] = solution((a + b) / 2)[0] > 0.4 ? [(a + b) / 2, b] : [a, (a + b) / 2];
  const flux = (d, v) => [d * v, d * v * v + (d * d) / 2];
  near(a * (h - 0.4), flux(h, u)[0], 1e-9, 'mass');
  near(a * h * u, flux(h, u)[1] - flux(0.4, 0)[1], 1e-9, 'momentum');
});

test('Ritter: onto a dry bed the depth is a parabola', () => {
  const solution = riemann([1, 0], [0, 0]);
  for (const s of [-0.5, 0, 1.5]) near(solution(s)[0], (2 - s) ** 2 / 9, 1e-12, s);
  assert.deepEqual(solution(2.5), [0, 0]);
  assert.deepEqual(solution(-2), [1, 0]);
  // And the same seen in a mirror.
  near(riemann([0, 0], [1, 0])(-1.5)[0], (2 - 1.5) ** 2 / 9, 1e-12, 'mirror');
});

test('streams pulled apart fast enough leave the bed bare', () => {
  const solution = riemann([0.25, -2], [0.25, 2]);
  assert.deepEqual(solution(0), [0, 0]);
  near(solution(-3)[0], 0.25, 1e-12, 'far left');
  near(solution(3)[0], 0.25, 1e-12, 'far right');
});

test('the wet front sets the wave speed next to a dry cell', () => {
  assert.deepEqual(CONSERVATIVE.waves([1, 0], [0, 0]), [-1, 2]);
  assert.deepEqual(CONSERVATIVE.waves([0, 0], [1, 0]), [-2, 1]);
  assert.equal(CONSERVATIVE.waves([1, 0], [1, 0]), null);
  assert.ok(hll(CONSERVATIVE, [1, 0], [0, 0])[0] > 0);
});

test('every case converges with every conservative scheme', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const scheme of ['monotonized-central', 'minmod', 'first-order']) {
      const [coarse, fine] = study({ initial, scheme }, 2, [100, 400]);
      assert.ok(fine.error < coarse.error / 1.8, `${initial} ${scheme} ${coarse.error} ${fine.error}`);
    }
  }
});

test('the other form gets bores wrong however fine the grid', () => {
  const [coarse, fine] = study({ initial: 'meeting', scheme: 'primitive' }, 2, [200, 800]);
  assert.ok(fine.error > coarse.error / 1.2 && fine.error > 0.02);
});

test('a closed tank keeps its water, and depth stays positive', () => {
  for (const scheme of Object.keys(SCHEMES)) {
    const run = simulate(problem, { initial: 'hump', scheme });
    const { volume } = run.measure();
    run.advance(600);
    near(run.measure().volume, volume, 1e-10, scheme);
    assert.ok(run.stable && depthError(run.u, run.reference()) < 0.02, `${scheme}`);
  }
  const dry = simulate(problem, { initial: 'dry' });
  dry.advance(200);
  assert.ok(Math.min(...dry.view(dry.u)) >= 0 && !dry.blownUp);
});

test('a drawn start runs, and too long a step does not', () => {
  const run = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(1, 0.5, 1) });
  run.advance(40);
  assert.ok(depthError(run.u, run.reference()) < 0.02);
  const bad = simulate(problem, { courant: 3 });
  assert.equal(bad.stable, false);
  bad.advance(2000);
  assert.ok(bad.blownUp || depthError(bad.u, bad.reference()) > 0.05);
});
