import test from 'node:test';
import assert from 'node:assert/strict';
import { RELAXATION, SCHEMES, brennanSchwartz, exerciseBoundary, projectedSor, system } from '../doc/lab/american-options/solver.mjs';
import { OPTIONS, boundaryAtExpiry, european, perpetual, reference, tree } from '../doc/lab/american-options/exact.mjs';
import { CASES, boundaryHistory, problem } from '../doc/lab/american-options/problem.mjs';
import { operator } from '../doc/lab/black-scholes/solver.mjs';
import { call as blackScholes } from '../doc/lab/black-scholes/exact.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { maxError, observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const market = { sigma: 0.3, rate: 0.05 };
const prices = Float64Array.of(0.5, 0.8, 1, 1.2, 2);

const after = (config, tau) => {
  const run = simulate(problem, config);
  run.advance(Math.round(tau / run.dt));
  return run;
};

test('the European formula agrees with the one without dividends', () => {
  near(european('call', 1.3, 0.7, market), blackScholes(1.3, 0.7, market), 1e-12, 'call');
  near(european('put', 1.3, 0.7, market), blackScholes(1.3, 0.7, market) - 1.3 + Math.exp(-0.035), 1e-12, 'parity');
  assert.equal(european('put', 0.6, 0, market), 0.4);
  assert.equal(european('call', 0, 1, market), 0);
});

test('the tree has converged to well within what the grids are measured to', () => {
  for (const [name, option] of Object.entries(OPTIONS)) {
    const m = { ...market, dividend: name === 'call' ? 0.05 : 0 };
    assert.ok(maxError(reference(option, prices, 1, m), reference(option, prices, 1, m, 8000)) < 1e-5, name);
  }
});

test('a call on a share with no dividend is the European call', () => {
  const values = reference(OPTIONS.call, prices, 1, market);
  prices.forEach((S, i) => near(values[i], european('call', S, 1, market), 2e-5, `at ${S}`));
});

test('a call is a put with the share and the money changing places', () => {
  const m = { sigma: 0.3, rate: 0.08, dividend: 0.05 };
  const swapped = { sigma: 0.3, rate: 0.05, dividend: 0.08 };
  for (const S of [0.8, 1, 1.25]) {
    const [call] = reference(OPTIONS.call, Float64Array.of(S), 1, m);
    const [put] = reference(OPTIONS.put, Float64Array.of(1 / S), 1, swapped);
    near(call, S * put, 2e-5, `at ${S}`);
  }
});

test('a long-lived option is the perpetual one', () => {
  for (const [kind, m] of [['put', { sigma: 0.3, rate: 0.1 }], ['call', { sigma: 0.3, rate: 0.05, dividend: 0.1 }]]) {
    const { value, boundary } = perpetual(kind, m);
    const run = after({ initial: kind, ...m, scheme: 'brennan-schwartz-implicit', step: 0.2, length: 8, cells: 320 }, 80);
    for (const i of [20, 40, 60]) near(run.u[i], value(i / 40), 2e-3, `${kind} at ${i / 40}`);
    near(run.problem.boundary(run.u), boundary, 0.01, `${kind} boundary`);
  }
});

test('Brennan-Schwartz and projected SOR solve the same system', () => {
  for (const [initial, m] of [['put', market], ['call', { ...market, dividend: 0.08 }]]) {
    const n = 80;
    const g = Float64Array.from({ length: n + 1 }, (_, i) => OPTIONS[initial].pays((4 * i) / n));
    const equations = system(g, operator(n, 4 / n, m), 0.05, 0.5, [g[0], g[n]]);
    const direct = brennanSchwartz(equations, g, CASES[initial].fromLow);
    const swept = projectedSor(equations, g, g);
    assert.ok(maxError(direct, swept.x) < 1e-7, initial);
    assert.ok(swept.sweeps > 1 && RELAXATION > 1);
    // Each row is at its equation or at the floor, and never below either.
    const { lower, diag, upper, b } = equations;
    for (let i = 1; i < n; i++) {
      const slack = lower[i] * direct[i - 1] + diag[i] * direct[i] + upper[i] * direct[i + 1] - b[i];
      assert.ok(slack > -1e-12 && direct[i] >= g[i] && Math.min(slack, direct[i] - g[i]) < 1e-12, `${initial} row ${i}`);
    }
  }
});

test('the orders of the schemes', () => {
  const order = (config) => observedOrder(converge(problem, config, 1, [80, 160, 320]));
  near(order({}), 1.6, 0.25, 'Crank-Nicolson put');
  near(order({ scheme: 'brennan-schwartz-implicit', step: 0.1 }), 1, 0.3, 'implicit');
  near(order({ initial: 'call', dividend: 0.05 }), 2, 0.2, 'Crank-Nicolson call');
  near(order({ initial: 'butterfly', scheme: 'psor' }), 2, 0.3, 'butterfly');
});

test('every option runs under every scheme, and only the known ones are wrong', () => {
  for (const initial of Object.keys(CASES)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const run = simulate(problem, { initial, scheme, dividend: 0.02, cells: 80, step: scheme === 'explicit' ? 0.0003 : 0.005 });
      run.advance(40);
      const { error } = run.measure();
      const poor = initial === 'butterfly' && (scheme.startsWith('brennan') || scheme === 'raise');
      assert.ok(run.stable && error < (poor ? 0.05 : 5e-3), `${initial} ${scheme} ${error}`);
      assert.ok(run.u.every((v, i) => v >= run.start[i] - 1e-12), `${initial} ${scheme} is below its payoff`);
    }
  }
  const bad = simulate(problem, { scheme: 'explicit' });
  assert.equal(bad.stable, false);
});

test('the exercise price on the grid, in the tree and at its limits', () => {
  for (const [initial, m] of [['put', market], ['call', { ...market, dividend: 0.05 }]]) {
    const run = after({ initial, ...m, step: 0.005 }, 1);
    const t = tree(OPTIONS[initial], 1, m, 4000);
    near(run.problem.boundary(run.u), exerciseBoundary(t.prices, t.v, t.g, CASES[initial].fromLow), 0.01, initial);
    const history = boundaryHistory({ initial, ...m }, 2);
    assert.equal(history.grid.length, 101);
    assert.equal(history.tree.length, 101);
    history.grid.forEach((at, i) => near(at, history.tree[i], i < 5 ? 0.06 : 0.03, `${initial} sample ${i}`));
    // It starts at the limit at expiry and moves towards the perpetual one.
    const limit = perpetual(initial, m).boundary;
    assert.ok(Math.abs(history.tree[100] - limit) < Math.abs(history.tree[10] - limit), initial);
  }
  assert.equal(boundaryAtExpiry('put', { rate: 0.05, dividend: 0.1 }), 0.5);
  assert.equal(boundaryAtExpiry('call', { rate: 0.1, dividend: 0.05 }), 2);
  assert.equal(boundaryAtExpiry('call', market), Infinity);
  assert.equal(boundaryHistory({ initial: 'call' }, 2), null);
  assert.equal(boundaryHistory({ initial: 'put', rate: 0 }, 2), null);
  assert.equal(boundaryHistory({ initial: 'butterfly' }, 2), null);
  assert.ok(boundaryHistory({ scheme: 'explicit' }, 2).grid.every(Number.isFinite));
});

test('at high volatility the value at the top of a short grid is too low, as the page says', () => {
  const run = after({ initial: 'butterfly', scheme: 'psor', sigma: 0.8, rate: 0, dividend: 0.2 }, 1);
  const [top] = reference(OPTIONS.butterfly, Float64Array.of(4), 1, { sigma: 0.8, rate: 0, dividend: 0.2 });
  near(top - run.u[run.u.length - 1], 0.05, 0.01, 'at the top');
});
