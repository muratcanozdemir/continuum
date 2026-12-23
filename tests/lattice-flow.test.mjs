import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, COLLISIONS, curl, latticeFor, race, shedding, study, DEFAULTS } from '../doc/lab/lattice-flow/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const until = (run, time) => {
  while (run.time < time && !run.blownUp) run.advance(32);
  return run;
};

test('the collision time gives the viscosity asked for', () => {
  const { flow, dt, tau } = latticeFor(DEFAULTS);
  near(((tau - 0.5) / 3) * (flow.h ** 2 / dt), flow.nu, 1e-15, 'viscosity');
  near(tau, 0.51, 5e-3, 'what the page quotes');
});

test('the Strouhal number is read off the swings', () => {
  const eddies = shedding(0.16);
  assert.equal(eddies.strouhal, undefined);
  for (let i = 0; i < 1000; i++) eddies.see(i / 100, Math.sin(2 * Math.PI * 1.25 * (i / 100)));
  near(eddies.strouhal, 0.2, 2e-3, 'frequency times diameter');
});

test('the vortices converge at second order with every collision', () => {
  for (const collision of Object.keys(COLLISIONS)) near(observedOrder(study({ collision })), 2.4, 0.5, collision);
});

test('the vorticity of the vortices, on sides that wrap round or not', () => {
  const n = 32;
  const flow = { nx: n, ny: n, h: (2 * Math.PI) / n, sides: { left: 'periodic' } };
  const u = Float64Array.from({ length: n * n }, (_, c) => -Math.sin((Math.floor(c / n) + 0.5) * flow.h));
  const v = Float64Array.from({ length: n * n }, (_, c) => Math.sin(((c % n) + 0.5) * flow.h));
  near(curl(flow, { u, v })[0], 2, 0.05, 'periodic');
  // A rigid turn has the same vorticity everywhere, sides included.
  const turn = curl({ ...flow, h: 1, sides: { left: 'wall' } }, {
    u: Float64Array.from({ length: n * n }, (_, c) => -Math.floor(c / n)),
    v: Float64Array.from({ length: n * n }, (_, c) => c % n),
  });
  turn.forEach((w) => near(w, 2, 1e-12, 'bounded'));
});

test('the box agrees with the published value and with projection', () => {
  const { centre, otherCentre, difference, strouhal } = until(race({ initial: 'cavity', reynolds: 100 }), 16).measure();
  near(centre, -0.20581, 0.012, 'Ghia');
  near(centre, otherCentre, 0.012, 'projection');
  assert.ok(difference < 0.012 && strouhal === undefined);
});

test('both methods shed eddies at the same rate', () => {
  const run = until(race({ reynolds: 100 }), 14);
  const { strouhal, otherStrouhal, density } = run.measure();
  near(strouhal, otherStrouhal, 5e-3, 'Strouhal');
  assert.ok(density < 0.05 && !run.blownUp);
});

test('on a coarse grid only the regularised collision sheds', () => {
  for (const collision of ['bgk', 'two-times']) assert.ok(until(race({ collision }), 5).blownUp, collision);
  assert.ok(!until(race({}), 5).blownUp);
});

test('every flow can be drawn, by either measure', () => {
  for (const initial of Object.keys(CASES)) {
    for (const show of ['speed', 'vorticity']) {
      const run = race({ initial, show });
      run.advance(3);
      for (const state of [run.u, run.start, run.reference()]) assert.equal(run.view(state).length, run.columns * run.flow.ny);
      assert.ok(run.measure().difference < 0.2, initial);
    }
  }
});
