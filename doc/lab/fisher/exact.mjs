// What the schemes are compared with.
//
// The fine reference is not wholly independent of the solver: both take the
// second difference from stencil.mjs and their time integrators, though different
// ones, from integrators.mjs.
// The front formula below shares nothing.

import { secondDifference } from '../stencil.mjs';
import { INTEGRATORS } from '../integrators.mjs';

// ANCHOR: front
/**
 * Ablowitz and Zeppetella's front, exact on the whole line: it moves right at
 * 5 sqrt(r D / 6) without changing shape.
 */
export function front({ D, r, at = 0.25 }) {
  const steep = Math.sqrt(r / (6 * D));
  const speed = 5 * Math.sqrt((r * D) / 6);
  return (x, t) => (1 + Math.exp(steep * (x - at - speed * t))) ** -2;
}
// ANCHOR_END: front

/** The speed that any front from a start that is zero far ahead tends to. */
export const minimumSpeed = (D, r) => 2 * Math.sqrt(r * D);

// ANCHOR: reference
/**
 * Where there is no formula: Runge-Kutta by the method of lines on a grid
 * `finer` times as fine, a different method from the ones it checks. Returns
 * evaluate(t) giving the values at the coarse nodes, for t never decreasing.
 *
 * `shape`, of a place from 0 to 1, is the start between the coarse nodes. Without
 * it they are joined by straight lines, which is not the same start.
 */
export function fineReference({ start, D, r, length, boundary, shape, finer = 4 }) {
  const n = start.length - 1;
  const fine = n * finer;
  const dx = length / fine;
  const limit = (0.5 * dx * dx) / D;
  let u = Float64Array.from({ length: fine + 1 }, (_, i) => {
    if (shape) return shape(i / fine);
    const j = Math.min(Math.floor(i / finer), n - 1);
    return start[j] + (start[j + 1] - start[j]) * (i / finer - j);
  });
  if (boundary === 'periodic') u[fine] = u[0];
  const f = (v) => {
    const out = v.map((value, i) => (D * secondDifference(v, i, boundary)) / dx ** 2 + r * value * (1 - value));
    if (boundary === 'dirichlet') out[0] = out[fine] = 0;
    if (boundary === 'periodic') out[fine] = out[0];
    return out;
  };
  let now = 0;
  return (t) => {
    const steps = Math.ceil((t - now) / limit - 1e-9);
    for (let i = 0; i < steps; i++) u = INTEGRATORS.rk4(f, u, (t - now) / steps);
    now = t;
    return Float64Array.from({ length: n + 1 }, (_, i) => u[i * finer]);
  };
}
// ANCHOR_END: reference
