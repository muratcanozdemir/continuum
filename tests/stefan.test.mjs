import test from 'node:test';
import assert from 'node:assert/strict';
import { erf, lambda, neumann } from '../doc/lab/stefan/exact.mjs';
import { SCHEMES, explicitStep, frontOf, implicitStep } from '../doc/lab/stefan/solver.mjs';
import { CASES, problem, simulation, study } from '../doc/lab/stefan/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the error function against known values, on both sides of the change of method', () => {
  near(erf(0.5), 0.5204998778130465, 1e-14, '0.5');
  near(erf(2.4999), erf(2.5001), 1e-6, 'join');
  near(erf(3), 0.9999779095030014, 1e-14, '3');
  near(erf(-1), -0.8427007929497149, 1e-14, '-1');
});

test("Neumann's solution satisfies the equation and the condition at the front", () => {
  for (const [stefan, cold] of [[1, 0], [0.2, 0.5], [5, 0.25]]) {
    const { front, temperature } = neumann({ stefan, cold });
    const [t, h] = [0.3, 1e-4];
    const s = front(t);
    for (const x of [s / 2, s + 0.2]) {
      const ut = (temperature(x, t + h) - temperature(x, t - h)) / (2 * h);
      const uxx = (temperature(x + h, t) - 2 * temperature(x, t) + temperature(x - h, t)) / h ** 2;
      near(ut, uxx, 1e-5, `heat at ${x}`);
    }
    near(temperature(s, t), 0, 1e-12, 'melting point');
    const jump = -(temperature(s, t) - temperature(s - h, t)) / h + (temperature(s + h, t) - temperature(s, t)) / h;
    near((front(t + h) - front(t - h)) / (2 * h), stefan * jump, 1e-3 * stefan, 'front');
  }
  // With little latent heat to pay the front runs ahead.
  assert.ok(lambda(5, 0) > lambda(1, 0) && lambda(1, 0) > lambda(1, 0.5));
});

test('the enthalpy steps keep the heat held, and agree for a short step', () => {
  const latent = 1;
  const start = Float64Array.from({ length: 41 }, (_, i) => (i > 15 && i < 25 ? 2 : -0.1));
  const run = (make, dt, count) => {
    const next = make(40, latent, dt, () => [-0.1, -0.1]);
    let H = start;
    for (let i = 0; i < count; i++) H = next(H);
    return H;
  };
  const [a, b] = [run(explicitStep, 1e-5, 200), run(implicitStep, 1e-5, 200)];
  a.forEach((v, i) => near(v, b[i], 0.01, `${i}`));
  assert.ok(frontOf(a, latent) > 0.1);
});

test('the front converges: tracking near second order, enthalpy near first', () => {
  near(observedOrder(study({ scheme: 'tracking' })), 1.7, 0.4, 'tracking');
  for (const scheme of ['enthalpy', 'enthalpy-implicit']) {
    const rows = study({ scheme }, [16, 128]);
    assert.ok(observedOrder(rows) > 0.8, `${scheme} ${observedOrder(rows)}`);
  }
});

test('every case under every scheme stays near the exact solution to the end', () => {
  for (const initial of Object.keys(CASES)) {
    for (const scheme of SCHEMES) {
      const run = simulation({ initial, scheme, cells: 32 });
      while (!run.over()) run.advance(50);
      const { error, front, exact } = run.measure();
      assert.ok(error < 0.02 && Math.abs(front - exact) < 0.02, `${initial} ${scheme} ${error} ${front} ${exact}`);
      near(exact, 0.95, 1e-9, 'end');
      const held = run.u;
      run.advance(5);
      assert.equal(run.u, held);
      assert.deepEqual(run.band, [0, front]);
    }
  }
  assert.ok(Math.min(...problem({ initial: 'freezing' }, 16).view(problem({ initial: 'freezing' }, 16).start)) < -0.5);
});

test('the explicit enthalpy step has a limit', () => {
  const bad = simulation({ scheme: 'enthalpy', step: 4, cells: 32 });
  assert.equal(bad.stable, false);
  while (!bad.over() && !bad.blownUp) bad.advance(50);
  assert.ok(bad.blownUp || bad.measure().error > 1);
});
