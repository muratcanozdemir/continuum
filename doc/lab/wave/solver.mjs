// Finite differences for u_tt = c^2 u_xx on 0 <= x <= length.
//
// The grid has n intervals and n+1 nodes. The equation is second order in time,
// so a step needs the two states before it. With periodic boundaries the last
// node is a copy of the first.

import { solveCyclic, solveTridiagonal } from '../tridiagonal.mjs';

export const SCHEMES = { leapfrog: 0, 'average-acceleration': 0.25, implicit: 0.5 };
export const BOUNDARIES = ['fixed', 'free', 'periodic'];

// ANCHOR: stability
/** The largest Courant number C = c dt / dx at which the scheme cannot blow up. */
export function stabilityLimit(theta) {
  return theta < 0.25 ? 1 / Math.sqrt(1 - 4 * theta) : Infinity;
}
// ANCHOR_END: stability

/** The second difference at node i. A free end mirrors its neighbour; a fixed end never moves. */
function secondDifference(u, i, boundary) {
  const n = u.length - 1;
  if (i > 0 && i < n) return u[i - 1] - 2 * u[i] + u[i + 1];
  if (boundary === 'free') return 2 * (u[i === 0 ? 1 : n - 1] - u[i]);
  if (boundary === 'periodic') return u[n - 1] - 2 * u[0] + u[1];
  return 0;
}

const curvature = (u, boundary, k) => Float64Array.from(u, (_, i) => k * secondDifference(u, i, boundary));

/** Solves (1 - k D2) x = rhs, where x is zero at fixed ends. */
function solve(rhs, k, boundary) {
  const n = rhs.length - 1;
  if (k === 0) {
    const x = Float64Array.from(rhs);
    if (boundary === 'periodic') x[n] = x[0];
    return x;
  }
  const size = boundary === 'periodic' ? n : n + 1;
  const lower = new Float64Array(size).fill(-k);
  const upper = new Float64Array(size).fill(-k);
  const diag = new Float64Array(size).fill(1 + 2 * k);
  if (boundary === 'periodic') {
    const x = new Float64Array(n + 1);
    x.set(solveCyclic(lower, diag, upper, -k, rhs.subarray(0, n)));
    x[n] = x[0];
    return x;
  }
  if (boundary === 'free') {
    upper[0] *= 2;
    lower[n] *= 2;
  } else {
    diag[0] = diag[n] = 1;
    upper[0] = lower[n] = 0;
  }
  return solveTridiagonal(lower, diag, upper, rhs);
}

// ANCHOR: step
/**
 * Advances from the states at t - dt and t to the state at t + dt:
 *
 *   u' - 2u + u_ = C^2 D2 (theta u' + (1 - 2 theta) u + theta u_)
 *
 * The bracket is u + theta times the left side, so the left side d solves
 * (1 - theta C^2 D2) d = C^2 D2 u.
 */
export function step(previous, u, courant, theta, boundary) {
  const k = courant * courant;
  const d = solve(curvature(u, boundary, k), theta * k, boundary);
  return d.map((value, i) => 2 * u[i] - previous[i] + value);
}

/**
 * The first step has no state before it. It has the displacement u and dt times
 * the velocity, and is second order like the steps that follow.
 */
export function firstStep(u, move, courant, theta, boundary) {
  const k = courant * courant;
  const d = solve(curvature(u, boundary, k / 2), theta * k, boundary);
  return d.map((value, i) => u[i] + move[i] + value);
}
// ANCHOR_END: step

// ANCHOR: energy
/**
 * The energy between two successive states. The theta schemes keep it exactly:
 * kinetic, plus stretching taken across the two times, plus a part that the
 * implicit schemes add.
 */
export function energy(previous, u, { speed, dt, dx, theta }) {
  const n = u.length - 1;
  let kinetic = 0;
  for (let i = 0; i <= n; i++) kinetic += (i === 0 || i === n ? 0.5 : 1) * ((u[i] - previous[i]) / dt) ** 2;
  let stretch = 0;
  for (let i = 0; i < n; i++) {
    const before = (previous[i + 1] - previous[i]) / dx;
    const after = (u[i + 1] - u[i]) / dx;
    stretch += before * after + theta * (after - before) ** 2;
  }
  return ((kinetic + speed * speed * stretch) * dx) / 2;
}
// ANCHOR_END: energy

// ANCHOR: dispersion
/**
 * The speed at which the scheme carries a wave of kdx radians per node, as a
 * fraction of the true speed:
 *
 *   sin^2(w dt / 2) = C^2 s / (1 + 4 theta C^2 s),   s = sin^2(kdx / 2)
 */
export function phaseSpeed(kdx, courant, theta) {
  const k = courant * courant * Math.sin(kdx / 2) ** 2;
  return (2 * Math.asin(Math.sqrt(k / (1 + 4 * theta * k)))) / (courant * kdx);
}
// ANCHOR_END: dispersion
