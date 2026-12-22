// Finite differences for the telegraph equation on a line of length L:
//
//   V_tt + (a + b) V_t + a b V = c^2 V_xx,   a = R/L, b = G/C, c^2 = 1/(LC)
//
// It is a damped wave, stepped like the wave equation.

import { secondDifference, solveImplicit } from '../stencil.mjs';

export const SCHEMES = { leapfrog: 0, 'average-acceleration': 0.25 };

// A shorted end holds V at zero; at an open end no current flows, so V_x = 0.
export const BOUNDARIES = ['short', 'open', 'periodic'];
export const KIND = { short: 'dirichlet', open: 'neumann', periodic: 'periodic' };

/** The speed and the two decay rates of a line with these constants per length. */
export function constants({ R, L, G, C }) {
  return { speed: 1 / Math.sqrt(L * C), a: R / L, b: G / C };
}

// ANCHOR: stability
/** Leapfrog needs C^2 + a b dt^2 / 4 <= 1; the implicit scheme has no limit. */
export function isStable(courant, abdt2, theta) {
  return theta >= 0.25 || courant * courant + abdt2 / 4 <= 1;
}
// ANCHOR_END: stability

// ANCHOR: step
/**
 * Solves for d = next - 2u + previous. With p = (a + b) dt / 2 and q = a b dt^2,
 *
 *   (1 + p + theta q - theta C^2 D2) d = C^2 D2 u - q u - 2p (u - previous)
 */
export function step(previous, u, { courant, p, q, theta, boundary }) {
  const kind = KIND[boundary];
  const k = courant * courant;
  const A = 1 + p + theta * q;
  const rhs = u.map((value, i) => (k * secondDifference(u, i, kind) - q * value - 2 * p * (value - previous[i])) / A);
  return finish(rhs, (theta * k) / A, kind).map((d, i) => 2 * u[i] - previous[i] + d);
}

/** The first step, from the state u and dt times its rate of change. */
export function firstStep(u, move, { courant, p, q, theta, boundary }) {
  const kind = KIND[boundary];
  const k = courant * courant;
  const A = 1 + theta * q;
  const rhs = u.map((value, i) => (k * secondDifference(u, i, kind) - q * value - 2 * p * move[i]) / A);
  return finish(rhs, (theta * k) / A, kind).map((d, i) => u[i] + move[i] + d / 2);
}
// ANCHOR_END: step

/** Solves (1 - k D2) d = rhs, where d is zero at a shorted end. */
function finish(rhs, k, kind) {
  const n = rhs.length - 1;
  if (kind === 'dirichlet') rhs[0] = rhs[n] = 0;
  if (k !== 0) return solveImplicit(rhs, k, kind);
  if (kind === 'periodic') rhs[n] = rhs[0];
  return rhs;
}

// ANCHOR: energy
/**
 * The energy between two successive states. Every step takes from it exactly
 * (a + b) dt times the square of the rate of change, so it never rises.
 */
export function energy(previous, u, { speed, dt, dx, a, b, theta }) {
  const n = u.length - 1;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const rate = (u[i] - previous[i]) / dt;
    sum += (i === 0 || i === n ? 0.5 : 1) * (rate * rate + a * b * (previous[i] * u[i] + theta * (u[i] - previous[i]) ** 2));
  }
  for (let i = 0; i < n; i++) {
    const before = (previous[i + 1] - previous[i]) / dx;
    const after = (u[i + 1] - u[i]) / dx;
    sum += speed * speed * (before * after + theta * (after - before) ** 2);
  }
  return (sum * dx) / 2;
}
// ANCHOR_END: energy
