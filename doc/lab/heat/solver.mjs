// Finite differences for u_t = alpha u_xx on 0 <= x <= length.
//
// The grid has n intervals and n+1 nodes. A state is a Float64Array of n+1
// values. With periodic boundaries the last node is a copy of the first.

import { secondDifference, solveImplicit } from '../stencil.mjs';

export const SCHEMES = { ftcs: 0, 'crank-nicolson': 0.5, 'backward-euler': 1 };
export const BOUNDARIES = ['dirichlet', 'neumann', 'periodic'];

// ANCHOR: stability
/** The largest r = alpha dt / dx^2 at which the scheme cannot blow up. */
export function stabilityLimit(theta) {
  return theta < 0.5 ? 1 / (2 * (1 - 2 * theta)) : Infinity;
}
// ANCHOR_END: stability

/** Returns a copy of the state with the boundary condition applied. */
export function applyBoundary(state, boundary, left = 0, right = 0) {
  const u = Float64Array.from(state);
  const n = u.length - 1;
  if (boundary === 'dirichlet') {
    u[0] = left;
    u[n] = right;
  } else if (boundary === 'periodic') {
    u[n] = u[0];
  }
  return u;
}

// ANCHOR: step
/**
 * Advances the state by one time step of the theta method:
 *
 *   u' - theta r D2 u' = u + (1 - theta) r D2 u
 *
 * theta 0 is explicit (FTCS), 1/2 is Crank-Nicolson, 1 is backward Euler.
 */
export function step(u, r, theta, boundary) {
  const n = u.length - 1;
  const rhs = Float64Array.from(u, (value, i) => value + (1 - theta) * r * secondDifference(u, i, boundary));
  if (theta === 0) {
    if (boundary === 'periodic') rhs[n] = rhs[0];
    return rhs;
  }
  return solveImplicit(rhs, theta * r, boundary);
}
// ANCHOR_END: step

/** The integral of u over the rod (trapezoidal rule): the heat it holds. */
export function totalHeat(u, length) {
  const n = u.length - 1;
  let sum = (u[0] + u[n]) / 2;
  for (let i = 1; i < n; i++) sum += u[i];
  return (sum * length) / n;
}
