import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, isStable } from '../doc/lab/membrane/solver.mjs';
import { problem } from '../doc/lab/membrane/problem.mjs';
import { PLANE_SHAPES, brush, interpolatePlane, samplePlane } from '../doc/lab/plane.mjs';
import { modes } from '../doc/lab/modes2d.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('a sum of modes is recovered, and each is scaled by its own factor', () => {
  for (const [boundary, shape] of [['dirichlet', Math.sin], ['neumann', Math.cos]]) {
    const f = (x, y) => shape(2 * Math.PI * x) * shape(3 * Math.PI * y);
    const at = modes(f, { boundary, count: 8, samples: 32 });
    assert.ok(maxError(at(12), samplePlane(f, 12)) < 1e-10, boundary);
    near(at(12, (lambda) => lambda)[3 * 13 + 2] / samplePlane(f, 12)[3 * 13 + 2], 13 * Math.PI ** 2, 1e-7, boundary);
  }
});

test('both schemes are second order', () => {
  for (const scheme of SCHEMES) {
    near(observedOrder(converge(problem, { scheme }, 0.5, [32, 64, 128])), 2, 0.2, scheme);
  }
});

test('free edges: both schemes still agree with the cosine modes, and the edges move', () => {
  for (const scheme of SCHEMES) {
    const config = { scheme, boundary: 'neumann' };
    near(observedOrder(converge(problem, config, 1, [32, 64, 128])), 2, 0.25, scheme);
    const run = simulate(problem, { ...config, cells: 32 });
    run.advance(60);
    assert.ok(Math.abs(run.u[16]) > 1e-3 && run.measure().error < 0.2, `${scheme} ${run.u[16]} ${run.measure().error}`);
  }
});

test('leapfrog is unstable past 1 over root 2, and the implicit scheme never', () => {
  assert.equal(isStable(Math.SQRT1_2, 'leapfrog'), true);
  const bad = simulate(problem, { courant: 0.8, cells: 32 });
  assert.equal(bad.stable, false);
  bad.advance(500);
  assert.equal(bad.blownUp, true);
  const good = simulate(problem, { scheme: 'implicit', courant: 3, cells: 32 });
  good.advance(200);
  assert.ok(!good.blownUp);
});

test('every start runs, and a brush draws one', () => {
  for (const initial of Object.keys(PLANE_SHAPES)) {
    const run = simulate(problem, { initial, cells: 32 });
    run.advance(20);
    const { error, centre } = run.measure();
    // A square's jumps cannot be followed node by node.
    assert.ok(error < (initial === 'square' ? 0.6 : 0.3) && Number.isFinite(centre), `${initial} ${error}`);
  }
  const drawn = brush(samplePlane(() => 0, 8), 0.5, 0.5, 0.1);
  assert.equal(drawn[4 * 9 + 4], 1);
  assert.equal(brush(drawn, 0, 0)[0], 0);
  near(interpolatePlane(drawn)(0.5, 0.5), 1, 1e-12, 'at the node');
  near(interpolatePlane(drawn)(0.5625, 0.5), (1 + drawn[4 * 9 + 5]) / 2, 1e-12, 'between');
  const run = simulate(problem, { initial: 'drawn', drawn, cells: 16 });
  run.advance(1);
  assert.ok(run.measure().error < 0.2);
});

test('the cut of the sum loses nothing of a bump and much of a square', () => {
  const swung = (lambda) => Math.cos(0.5 * Math.sqrt(lambda));
  const apart = (f) => maxError(modes(f)(64, swung), modes(f, { count: 128, samples: 640 })(64, swung));
  assert.ok(apart(PLANE_SHAPES.gaussian.f) < 1e-4);
  assert.ok(apart(PLANE_SHAPES.square.f) > 0.1);
});
