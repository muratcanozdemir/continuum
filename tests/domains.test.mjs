import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, holed, lShape, problem, study } from '../doc/lab/domains/problem.mjs';
import { HOLE, corner, hotHole, leastSquares, ring } from '../doc/lab/domains/exact.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const area = ({ x, y, triangles: t }) => {
  let sum = 0;
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k], t[k + 1], t[k + 2]];
    const twice = (x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a]);
    assert.ok(twice > 0, 'anticlockwise');
    sum += twice / 2;
  }
  return sum;
};
const laplacian = (u, x, y, h = 1e-3) => (u(x + h, y) + u(x - h, y) + u(x, y + h) + u(x, y - h) - 4 * u(x, y)) / h ** 2;

test('the meshes cover their domains, graded or not', () => {
  near(area(lShape(4)), 3, 1e-12, 'L');
  near(area(lShape(4, 3)), 3, 1e-12, 'graded L');
  near(area(holed(16, () => 1)), Math.PI * (1 - HOLE ** 2), 1e-2, 'ring');
  near(area(holed(16, (c, s) => 1 / Math.max(Math.abs(c), Math.abs(s)))), 4 - Math.PI * HOLE ** 2, 1e-3, 'hole');
});

test('the references solve the equation and meet their boundaries', () => {
  near(laplacian(corner, -0.4, 0.3), 0, 1e-4, 'corner');
  near(corner(0.5, 0), 0, 1e-12, 'one side');
  near(corner(0, -0.5), 0, 1e-12, 'the other');
  near(-laplacian(ring, 0.5, 0.4), 4, 1e-4, 'ring');
  near(ring(1, 0), 0, 1e-12, 'outside');
  near(ring(0, HOLE), 0, 1e-12, 'inside');
  const u = hotHole();
  near(laplacian(u, 0.7, 0.2), 0, 1e-4, 'hole');
  near(u(0.3, 1), 0, 1e-10, 'side');
  near(u(HOLE * Math.cos(1), HOLE * Math.sin(1)), 1, 1e-12, 'circle');
});

test('least squares finds the line through points on it', () => {
  const t = [0, 1, 2, 3];
  const [a, b] = leastSquares([t.map(() => 1), t], t.map((v) => 3 - 2 * v));
  near(a, 3, 1e-12, 'a');
  near(b, -2, 1e-12, 'b');
});

test('second order, but for the inward corner until the mesh is graded', () => {
  const order = (config) => observedOrder(study(config));
  near(order({ initial: 'corner' }), 2 / 3, 0.05, 'uniform');
  near(order({ initial: 'corner', mesh: 'graded' }), 2, 0.2, 'graded');
  near(order({ initial: 'ring' }), 2, 0.05, 'ring');
  near(order({ initial: 'hole' }), 2, 0.1, 'hole');
});

test('both methods reach the same answer, conjugate gradients sooner', () => {
  for (const initial of Object.keys(CASES)) {
    const run = (scheme) => {
      const p = problem({ initial, scheme });
      const next = p.stepper(p.dt);
      let u = p.start;
      let steps = 0;
      while (p.measures(u).residual > 1e-9) [u, steps] = [next(u), steps + 1];
      return { u, steps, p };
    };
    const [fast, slow] = [run('cg'), run('gauss-seidel')];
    fast.u.forEach((v, k) => near(v, slow.u[k], 1e-6, initial));
    assert.ok(fast.steps < slow.steps / 3, initial);
    // Nothing more is done once solved.
    assert.equal(fast.p.view(fast.u).length, fast.p.measures(fast.u).nodes);
  }
});

test('the error view is the distance from the answer', () => {
  const p = problem({ show: 'error' });
  assert.ok(p.view(p.reference()).every((v) => v === 0));
  assert.ok(Math.max(...p.view(p.start)) > 0.5);
});
