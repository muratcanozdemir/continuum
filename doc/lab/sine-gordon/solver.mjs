// Finite differences for u_tt = u_xx - sin u.

import { secondDifference, solveImplicit } from '../stencil.mjs';

export const SCHEMES = { leapfrog: 0, 'semi-implicit': 0.25 };

/** Leapfrog needs C^2 + dt^2 / 4 <= 1. */
export const isStable = (courant, dt, theta) => theta >= 0.25 || courant ** 2 + dt ** 2 / 4 <= 1;

// ANCHOR: step
/**
 * The states at t - dt and t give that at t + dt. The curvature is shared
 * between the three times as for the wave equation; the sine is taken at t, so
 * nothing nonlinear has to be solved. `ends` are the two end values at t + dt,
 * or nothing for free ends.
 */
export function step(previous, u, { courant, dt, theta, ends }) {
  const k = courant * courant;
  const kind = ends ? 'dirichlet' : 'neumann';
  const d = u.map((v, i) => k * secondDifference(u, i, kind) - dt * dt * Math.sin(v));
  const n = u.length - 1;
  // At a held end the change of the change is what the given values make it.
  if (ends) [d[0], d[n]] = [ends[0] - 2 * u[0] + previous[0], ends[1] - 2 * u[n] + previous[n]];
  const change = theta === 0 ? d : solveImplicit(d, theta * k, kind);
  return change.map((c, i) => 2 * u[i] - previous[i] + c);
}
// ANCHOR_END: step

// ANCHOR: energy
/** Kinetic, stretching, and the pendulum's 1 - cos u, between two states. */
export function energy(previous, u, { dt, dx }) {
  const n = u.length - 1;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const rate = (u[i] - previous[i]) / dt;
    sum += (i === 0 || i === n ? 0.5 : 1) * (rate * rate / 2 + 1 - (Math.cos(u[i]) + Math.cos(previous[i])) / 2);
  }
  for (let i = 0; i < n; i++) sum += ((previous[i + 1] - previous[i]) * (u[i + 1] - u[i])) / (2 * dx * dx);
  return sum * dx;
}
// ANCHOR_END: energy
