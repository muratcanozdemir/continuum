// The second difference on a line of nodes, under three kinds of boundary, and
// the solver for the systems that implicit schemes make with it.

import { solveCyclic, solveTridiagonal } from './tridiagonal.mjs';

export const KINDS = ['dirichlet', 'neumann', 'periodic'];

// ANCHOR: laplacian
/**
 * The second difference u[i-1] - 2u[i] + u[i+1] at node i. A Neumann end
 * mirrors its neighbour (no slope); a periodic end wraps round; a Dirichlet end
 * never changes.
 */
export function secondDifference(u, i, kind) {
  const n = u.length - 1;
  if (i > 0 && i < n) return u[i - 1] - 2 * u[i] + u[i + 1];
  if (kind === 'neumann') return 2 * (u[i === 0 ? 1 : n - 1] - u[i]);
  if (kind === 'periodic') return u[n - 1] - 2 * u[0] + u[1];
  return 0;
}
// ANCHOR_END: laplacian

// ANCHOR: implicit
/**
 * Solves (1 - k D2) x = rhs, with D2 the second difference above. At a
 * Dirichlet end x is what rhs is there; on a ring the last node copies the first.
 */
export function solveImplicit(rhs, k, kind) {
  const n = rhs.length - 1;
  const size = kind === 'periodic' ? n : n + 1;
  const lower = new Float64Array(size).fill(-k);
  const upper = new Float64Array(size).fill(-k);
  const diag = new Float64Array(size).fill(1 + 2 * k);
  if (kind === 'periodic') {
    const x = new Float64Array(n + 1);
    x.set(solveCyclic(lower, diag, upper, -k, rhs.subarray(0, n)));
    x[n] = x[0];
    return x;
  }
  if (kind === 'neumann') {
    upper[0] *= 2;
    lower[n] *= 2;
  } else {
    diag[0] = diag[n] = 1;
    upper[0] = lower[n] = 0;
  }
  return solveTridiagonal(lower, diag, upper, rhs);
}
// ANCHOR_END: implicit
