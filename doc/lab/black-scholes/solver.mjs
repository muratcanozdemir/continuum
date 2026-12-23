// Black-Scholes, run backwards from expiry: with tau the time left,
//
//   V_tau = sigma^2 S^2 V_SS / 2 + (r - q) S V_S - r V     on 0 <= S <= top
//
// where q is the share's dividend yield, 0 unless given.

import { solveTridiagonal } from '../tridiagonal.mjs';

export const SCHEMES = { explicit: 0, 'crank-nicolson': 0.5, implicit: 1 };

// ANCHOR: operator
/** The right side as three diagonals, by centred differences on nodes S = i h. */
export function operator(n, h, { sigma, rate, dividend = 0 }) {
  const lower = new Float64Array(n + 1);
  const diag = new Float64Array(n + 1);
  const upper = new Float64Array(n + 1);
  for (let i = 1; i < n; i++) {
    const spread = (sigma * sigma * i * i) / 2;
    const drift = ((rate - dividend) * i) / 2;
    lower[i] = spread - drift;
    diag[i] = -2 * spread - rate;
    upper[i] = spread + drift;
  }
  return { lower, diag, upper };
}
// ANCHOR_END: operator

// ANCHOR: step
/** One theta step of dt, with the two end values at the new time given. */
export function step(v, { lower, diag, upper }, dt, theta, [low, high]) {
  const n = v.length - 1;
  const rhs = v.map((value, i) =>
    i === 0 || i === n ? 0 : value + (1 - theta) * dt * (lower[i] * v[i - 1] + diag[i] * value + upper[i] * v[i + 1]),
  );
  rhs[0] = low;
  rhs[n] = high;
  if (theta === 0) return rhs;
  const inside = (a, one) => a.map((value, i) => (i === 0 || i === n ? one : -theta * dt * value));
  return solveTridiagonal(inside(lower, 0), diag.map((a, i) => (i === 0 || i === n ? 1 : 1 - theta * dt * a)), inside(upper, 0), rhs);
}
// ANCHOR_END: step
