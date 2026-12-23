import test from 'node:test';
import assert from 'node:assert/strict';
import { adam, forward, initial, size } from '../doc/lab/neural-network/network.mjs';
import { ALPHA, temperature } from '../doc/lab/neural-network/exact.mjs';
import { CASES } from '../doc/lab/neural-network/initial.mjs';
import { builtIn, classical, grounds, loss, points, predict, problem, simulation, study, trained } from '../doc/lab/neural-network/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const WIDTH = 5;

test('the derivatives the network carries are those of its value', () => {
  const weights = initial(WIDTH, 3);
  assert.equal(weights.length, size(WIDTH));
  const value = (x, t) => forward(weights, WIDTH, x, t).value[0];
  const [x, t, h] = [0.3, 0.7, 1e-4];
  const [, vx, vxx, vt] = forward(weights, WIDTH, x, t).value;
  near(vx, (value(x + h, t) - value(x - h, t)) / (2 * h), 1e-7, 'x');
  near(vxx, (value(x + h, t) - 2 * value(x, t) + value(x - h, t)) / h ** 2, 1e-5, 'xx');
  near(vt, (value(x, t + h) - value(x, t - h)) / (2 * h), 1e-7, 't');
});

test('the slope of the loss in each weight matches a small nudge of it', () => {
  const weights = initial(WIDTH, 5);
  for (const scheme of ['built-in', 'penalty']) {
    const net = { width: WIDTH, modes: CASES.two.modes, scheme, at: points(8) };
    const { slope } = loss(weights, net);
    for (let i = 0; i < weights.length; i += 3) {
      const nudged = (by) => loss(weights.map((w, k) => (k === i ? w + by : w)), net).loss;
      const measured = (nudged(1e-6) - nudged(-1e-6)) / 2e-6;
      near(slope[i], measured, 1e-5 * Math.max(1, Math.abs(measured)), `${scheme} ${i}`);
    }
  }
});

test('built-in conditions hold whatever the network says, and the residual is the equation', () => {
  const modes = CASES.two.modes;
  const net = { width: WIDTH, modes, scheme: 'built-in' };
  const weights = initial(WIDTH, 11);
  near(predict(weights, net, 0.3, 0), temperature(modes, 0.3, 0), 1e-12, 'start');
  near(predict(weights, net, 0, 0.6), 0, 1e-12, 'left');
  near(predict(weights, net, 1, 0.6), 0, 1e-12, 'right');
  const [x, t, h] = [0.3, 0.6, 1e-4];
  const u = (a, b) => predict(weights, net, a, b);
  const measured = (u(x, t + h) - u(x, t - h)) / (2 * h) - (ALPHA * (u(x + h, t) - 2 * u(x, t) + u(x - h, t))) / h ** 2;
  near(builtIn(modes, x, t, forward(weights, WIDTH, x, t).value).residual, measured, 1e-5, 'residual');
});

test('Adam goes down a bowl', () => {
  const down = adam(0.1);
  let w = Float64Array.of(3, -2);
  for (let i = 0; i < 300; i++) w = down(w, w.map((v) => 2 * v));
  assert.ok(Math.max(...w.map(Math.abs)) < 0.01);
});

test('Crank-Nicolson is second order, and training lowers the error', () => {
  near(observedOrder(study({ initial: 'smooth' })), 2, 0.1, 'CN');
  assert.equal(classical(CASES.smooth.modes, 8, 0.5).length, 9);
  const [early, late] = trained({ initial: 'smooth' }, [50, 800]);
  assert.ok(late.error < early.error / 10 && late.error < 0.01, `${early.error} ${late.error}`);
  assert.equal(late.unknowns, size(16));
});

test('a run shows its weights as the line they stand for', () => {
  const run = simulation({ width: 8 });
  assert.equal(run.view(run.u).length, 101);
  const line = run.reference();
  assert.equal(run.view(line), line);
  near(line[50], temperature(CASES.two.modes, 0.5, 0.5), 1e-12, 'middle');
  run.advance(3);
  assert.equal(run.steps, 3);
  assert.ok(grounds({}).error < 0.01);
  assert.equal(problem({}).start.length, size(16));
});
