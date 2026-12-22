import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES } from '../doc/lab/black-scholes/solver.mjs';
import { PAYOFFS, call, expectation, normal } from '../doc/lab/black-scholes/exact.mjs';
import { problem } from '../doc/lab/black-scholes/problem.mjs';
import { SHAPES } from '../doc/lab/black-scholes/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const market = { sigma: 0.3, rate: 0.05 };

test('the normal distribution and a known price', () => {
  near(normal(0), 0.5, 1e-7, 'half');
  near(normal(1.96), 0.9750021, 1e-6, 'tail');
  near(normal(-1.96), 0.0249979, 1e-6, 'other tail');
  near(call(1, 1, market), 0.142313, 1e-5, 'at the money');
});

test('every formula agrees with the expectation of its payoff', () => {
  for (const [name, value] of Object.entries(PAYOFFS)) {
    for (const S of [0.5, 1, 1.7]) {
      near(value(S, 0.8, market), expectation((s) => SHAPES[name].f(s / 4), S, 0.8, market), 2e-3, `${name} ${S}`);
      near(value(S, 0, market), SHAPES[name].f(S / 4), name === 'digital' && S === 1 ? 0.6 : 1e-12, `${name} at expiry`);
    }
  }
});

test('Crank-Nicolson is second order and the implicit scheme first in time', () => {
  near(observedOrder(converge(problem, {}, 1, [80, 160, 320])), 2, 0.2, 'Crank-Nicolson');
  near(observedOrder(converge(problem, { scheme: 'implicit', step: 0.1 }, 1, [80, 160, 320])), 1, 0.3, 'implicit');
});

test('every payoff runs, and the explicit scheme needs small steps', () => {
  for (const initial of Object.keys(SHAPES)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const run = simulate(problem, { initial, scheme, cells: 80, step: scheme === 'explicit' ? 0.0003 : 0.005 });
      run.advance(20);
      const { error, atStrike, delta } = run.measure();
      assert.ok(run.stable && error < 0.06 && Number.isFinite(atStrike + delta), `${initial} ${scheme} ${error}`);
    }
  }
  const bad = simulate(problem, { scheme: 'explicit' });
  assert.equal(bad.stable, false);
  bad.advance(2000);
  assert.equal(bad.blownUp, true);
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 16 });
  drawn.advance(5);
  assert.ok(drawn.measure().error < 0.05);
});
