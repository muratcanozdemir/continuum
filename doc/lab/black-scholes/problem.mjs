// Black-Scholes as a problem on a grid of prices from 0 to `length`.

import { SCHEMES, operator, step } from './solver.mjs';
import { PAYOFFS, expectation } from './exact.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'call', scheme: 'crank-nicolson', length: 4, sigma: 0.3, rate: 0.05, cells: 160, step: 0.01 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, length, sigma, rate } = c;
  const market = { sigma, rate };
  const theta = SCHEMES[c.scheme];
  const h = length / n;
  const xs = Float64Array.from({ length: n + 1 }, (_, i) => i * h);
  const drawn = initial === 'drawn' ? interpolate(c.drawn) : null;
  const value = drawn
    ? (S, tau) => expectation((s) => drawn(s / length), S, tau, market)
    : (S, tau) => PAYOFFS[initial](S, tau, market);
  const start = xs.map((S) => value(S, 0));
  const A = operator(n, h, market);
  const dt = c.step * (160 / n);
  return {
    dx: h,
    dt,
    start,
    stable: theta > 0 || A.diag.every((a) => 1 + dt * a >= 0),
    stepper(k) {
      let tau = 0;
      return (v) => {
        tau += k;
        return step(v, A, k, theta, [value(0, tau), value(length, tau)]);
      };
    },
    reference: (tau) => xs.map((S) => value(S, tau)),
    measures: (v) => {
      const at = 1 / h;
      const i = Math.floor(at);
      return { atStrike: v[i] + (v[i + 1] - v[i]) * (at - i), delta: (v[i + 1] - v[Math.max(i - 1, 0)]) / (2 * h) };
    },
  };
}
