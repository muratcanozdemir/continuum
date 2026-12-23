// An American option is worth at least what exercising it pays, g, at every
// moment. With L the Black-Scholes operator and tau the time left,
//
//   V_tau >= L V,   V >= g,   and one of the two is an equality at each price.
//
// Where V = g the holder should exercise. Where that region ends is not given.

import { solveTridiagonal } from '../tridiagonal.mjs';

export const SCHEMES = {
  'brennan-schwartz': { theta: 0.5, method: 'direct' },
  'brennan-schwartz-implicit': { theta: 1, method: 'direct' },
  psor: { theta: 0.5, method: 'psor' },
  raise: { theta: 0.5, method: 'raise' },
  explicit: { theta: 0, method: 'raise' },
};

export const RELAXATION = 1.4;
const TOLERANCE = 1e-9;
const MAX_SWEEPS = 5000;

/** The system of one theta step: (1 - theta dt L) x = b, with the ends given. */
export function system(v, { lower, diag, upper }, dt, theta, [low, high]) {
  const n = v.length - 1;
  const end = (i) => i === 0 || i === n;
  const b = v.map((value, i) =>
    end(i) ? 0 : value + (1 - theta) * dt * (lower[i] * v[i - 1] + diag[i] * value + upper[i] * v[i + 1]),
  );
  b[0] = low;
  b[n] = high;
  return {
    lower: lower.map((value, i) => (end(i) ? 0 : -theta * dt * value)),
    diag: diag.map((value, i) => (end(i) ? 1 : 1 - theta * dt * value)),
    upper: upper.map((value, i) => (end(i) ? 0 : -theta * dt * value)),
    b,
  };
}

// ANCHOR: brennan-schwartz
/**
 * Brennan and Schwartz: a tridiagonal solve that takes the larger of the value
 * and the payoff as it substitutes. It is exact where exercise is at one end of
 * the prices only, and the substitution starts from that end: the low end for a
 * put, the high end for a call.
 */
export function brennanSchwartz({ lower, diag, upper, b }, g, fromLow) {
  const n = b.length - 1;
  // Read the system backwards to start from the other end.
  const at = fromLow ? (i) => i : (i) => n - i;
  const [before, after] = fromLow ? [lower, upper] : [upper, lower];
  const pivot = new Float64Array(n + 1);
  const rest = new Float64Array(n + 1);
  // Eliminate from the far end towards the exercise end.
  pivot[n] = diag[at(n)];
  rest[n] = b[at(n)];
  for (let i = n - 1; i >= 0; i--) {
    const factor = after[at(i)] / pivot[i + 1];
    pivot[i] = diag[at(i)] - factor * before[at(i + 1)];
    rest[i] = b[at(i)] - factor * rest[i + 1];
  }
  // Substitute back out, never going below the payoff.
  const x = new Float64Array(n + 1);
  let last = 0;
  for (let i = 0; i <= n; i++) {
    last = Math.max((rest[i] - before[at(i)] * last) / pivot[i], g[at(i)]);
    x[at(i)] = last;
  }
  return x;
}
// ANCHOR_END: brennan-schwartz

// ANCHOR: psor
/**
 * Projected successive over-relaxation: sweep by sweep, as for Laplace's
 * equation, raising each value to the payoff as it is made. It needs no
 * knowledge of where the exercise region is.
 */
export function projectedSor({ lower, diag, upper, b }, g, guess, omega = RELAXATION) {
  const n = b.length - 1;
  const x = guess.map((value, i) => Math.max(value, g[i]));
  let sweeps = 0;
  let change = Infinity;
  while (change > TOLERANCE && sweeps < MAX_SWEEPS) {
    change = 0;
    for (let i = 0; i <= n; i++) {
      const left = i > 0 ? lower[i] * x[i - 1] : 0;
      const right = i < n ? upper[i] * x[i + 1] : 0;
      const solved = (b[i] - left - right) / diag[i];
      const next = Math.max(g[i], x[i] + omega * (solved - x[i]));
      change = Math.max(change, Math.abs(next - x[i]));
      x[i] = next;
    }
    sweeps++;
  }
  return { x, sweeps };
}
// ANCHOR_END: psor

// ANCHOR: step
/**
 * One step of dt. `raise` solves as for a European option and only then raises
 * the values to the payoff, which is simple and first order in dt.
 */
export function step(v, A, dt, scheme, ends, g, fromLow) {
  const { theta, method } = SCHEMES[scheme];
  const equations = system(v, A, dt, theta, ends);
  if (method === 'direct') return { x: brennanSchwartz(equations, g, fromLow), sweeps: 0 };
  if (method === 'psor') return projectedSor(equations, g, v);
  const { lower, diag, upper, b } = equations;
  const free = theta === 0 ? b : solveTridiagonal(lower, diag, upper, b);
  return { x: free.map((value, i) => Math.max(value, g[i])), sweeps: 0 };
}
// ANCHOR_END: step

// ANCHOR: boundary
/**
 * Where exercise stops: the price at the edge of the region V = g that starts at
 * the low end of the grid (or the high end). Beyond the edge V - g grows as the
 * square of the distance, so its square root, followed back along a straight
 * line, finds the edge between the nodes. NaN if there is no such region.
 */
export function exerciseBoundary(prices, v, g, fromLow) {
  const n = v.length - 1;
  const at = fromLow ? (i) => i : (i) => n - i;
  const excess = (i) => v[at(i)] - g[at(i)];
  let i = 0;
  while (i <= n && excess(i) < 1e-8 && g[at(i)] > 0) i++;
  // The end node alone is the boundary condition, not a region.
  if (i < 2 || i + 1 > n) return NaN;
  const [near, far] = [Math.sqrt(excess(i)), Math.sqrt(excess(i + 1))];
  const back = far > near ? Math.min(near / (far - near), 2) : 0;
  return prices[at(i)] - back * (prices[at(i + 1)] - prices[at(i)]);
}
// ANCHOR_END: boundary
