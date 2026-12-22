// The Fokker-Planck equation p_t = (B p)_x + D p_xx with drift B = pull (x - centre),
// no flux through the ends, in the finite-volume form of Chang and Cooper.

import { solveTridiagonal } from '../tridiagonal.mjs';

export const SCHEMES = { explicit: 0, 'crank-nicolson': 0.5, 'backward-euler': 1 };

// ANCHOR: operator
/**
 * The matrix A of dp/dt = A p, as three diagonals. The flux through a face is
 * B times a mean of its two sides plus D times their difference, with the mean
 * weighted so that the steady state of the grid is exact:
 *
 *   delta = 1/w - 1/(e^w - 1),   w = B dx / D
 */
export function operator(xs, { pull, centre, D }) {
  const n = xs.length - 1;
  const dx = xs[1] - xs[0];
  const lower = new Float64Array(n + 1);
  const diag = new Float64Array(n + 1);
  const upper = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const B = pull * ((xs[i] + xs[i + 1]) / 2 - centre);
    const w = (B * dx) / D;
    const delta = Math.abs(w) < 1e-8 ? 0.5 : 1 / w - 1 / Math.expm1(w);
    // flux = mine p[i] + theirs p[i+1]; it leaves cell i+1 and enters cell i.
    const mine = B * delta - D / dx;
    const theirs = B * (1 - delta) + D / dx;
    // The end cells are half as wide.
    const [left, right] = [dx / (i === 0 ? 2 : 1), dx / (i + 1 === n ? 2 : 1)];
    diag[i] += mine / left;
    upper[i] += theirs / left;
    lower[i + 1] -= mine / right;
    diag[i + 1] -= theirs / right;
  }
  return { lower, diag, upper };
}
// ANCHOR_END: operator

// ANCHOR: step
/** One theta step: (1 - theta dt A) p' = (1 + (1 - theta) dt A) p. */
export function step(p, { lower, diag, upper }, dt, theta) {
  const n = p.length - 1;
  const rhs = p.map((v, i) => v + (1 - theta) * dt * (diag[i] * v + (i > 0 ? lower[i] * p[i - 1] : 0) + (i < n ? upper[i] * p[i + 1] : 0)));
  if (theta === 0) return rhs;
  const scale = (a) => a.map((v) => -theta * dt * v);
  return solveTridiagonal(scale(lower), diag.map((v) => 1 - theta * dt * v), scale(upper), rhs);
}
// ANCHOR_END: step
