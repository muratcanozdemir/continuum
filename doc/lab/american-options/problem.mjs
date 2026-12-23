// American options as a problem on a grid of prices from 0 to `length`.

import { SCHEMES, exerciseBoundary, step } from './solver.mjs';
import { OPTIONS, boundaryAtExpiry, reference, tree } from './exact.mjs';
import { operator } from '../black-scholes/solver.mjs';

export const DEFAULTS = { initial: 'put', scheme: 'brennan-schwartz', length: 4, sigma: 0.3, rate: 0.05, dividend: 0, cells: 160, step: 0.01 };

export const CASES = {
  put: { label: 'Put', fromLow: true },
  call: { label: 'Call', fromLow: false },
  butterfly: { label: 'Butterfly', fromLow: true },
};

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, length, sigma, rate, dividend } = c;
  const market = { sigma, rate, dividend };
  const option = OPTIONS[initial];
  const { fromLow } = CASES[initial];
  const h = length / n;
  const xs = Float64Array.from({ length: n + 1 }, (_, i) => i * h);
  const g = xs.map(option.pays);
  const A = operator(n, h, market);
  const dt = c.step * (160 / n);
  // At the ends: the better of exercising now and holding to expiry.
  const end = (S, tau) => Math.max(option.pays(S), option.held(S, tau, market));
  let sweeps = 0;
  return {
    dx: h,
    dt,
    start: g,
    stable: SCHEMES[scheme].theta > 0 || A.diag.every((a) => 1 + dt * a >= 0),
    stepper(k) {
      let tau = 0;
      return (v) => {
        tau += k;
        const next = step(v, A, k, scheme, [end(0, tau), end(length, tau)], g, fromLow);
        sweeps = next.sweeps;
        return next.x;
      };
    },
    reference: (tau) => reference(option, xs, tau, market),
    boundary: (v) => (initial === 'butterfly' ? NaN : exerciseBoundary(xs, v, g, fromLow)),
    measures: (v) => {
      const i = Math.floor(1 / h);
      const atStrike = v[i] + (v[i + 1] - v[i]) * (1 / h - i);
      return { atStrike, sweeps };
    },
  };
}

/**
 * The exercise price against the time left, up to `last`, at 101 equally spaced
 * times, by the chosen scheme and by the tree. Null where there is none.
 */
export function boundaryHistory(config, last, samples = 100) {
  const c = { ...DEFAULTS, ...config };
  const { initial, rate, dividend } = c;
  const never = (initial === 'put' && rate === 0) || (initial === 'call' && dividend === 0);
  if (initial === 'butterfly' || never) return null;
  const { fromLow } = CASES[initial];
  const expiry = boundaryAtExpiry(initial, c);
  // A scheme that would blow up is stood in for by one that cannot.
  const p = problem(c).stable ? problem(c) : problem({ ...c, scheme: 'brennan-schwartz' });
  const each = Math.ceil(last / samples / p.dt);
  const next = p.stepper(last / samples / each);
  const grid = [expiry];
  let u = p.start;
  for (let i = 1; i <= samples; i++) {
    for (let j = 0; j < each; j++) u = next(u);
    grid.push(p.boundary(u));
  }
  const found = [expiry];
  const steps = 10 * samples;
  let j = 0;
  tree(OPTIONS[initial], last, c, steps, (prices, v, g) => {
    // The first call is after one step.
    if (++j % 10 === 0) found.push(exerciseBoundary(prices, v, g, fromLow));
  });
  return { grid, tree: found };
}
