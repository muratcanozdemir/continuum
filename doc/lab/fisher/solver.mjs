// u_t = D u_xx + r u (1 - u): diffusion with logistic growth.

import { secondDifference, solveImplicit } from '../stencil.mjs';
import { strang } from '../integrators.mjs';

export const SCHEMES = ['split', 'explicit'];
export const BOUNDARIES = ['neumann', 'dirichlet', 'periodic'];

// ANCHOR: reaction
/** The logistic equation u' = r u (1 - u) solved exactly over a time dt. */
export function grow(u, r, dt) {
  const gain = Math.exp(r * dt);
  return u.map((v) => (v * gain) / (1 + v * (gain - 1)));
}
// ANCHOR_END: reaction

// ANCHOR: step
/**
 * A function that advances the state by dt. "split" takes Crank-Nicolson for the
 * diffusion and the exact logistic growth, by Strang's splitting. "explicit" is
 * one forward Euler step of the whole right side.
 */
export function stepper({ scheme, D, r, dx, dt, boundary }) {
  // A held end does not grow either: it keeps the value it had.
  const hold = (next, u) => {
    if (boundary === 'dirichlet') [next[0], next[next.length - 1]] = [u[0], u[u.length - 1]];
    return next;
  };
  if (scheme === 'explicit') {
    return (u) => {
      const next = u.map((v, i) => v + dt * ((D * secondDifference(u, i, boundary)) / dx ** 2 + r * v * (1 - v)));
      if (boundary === 'periodic') next[next.length - 1] = next[0];
      return hold(next, u);
    };
  }
  const diffuse = (u, h) => {
    const k = (D * h) / (2 * dx ** 2);
    return solveImplicit(u.map((v, i) => v + k * secondDifference(u, i, boundary)), k, boundary);
  };
  const both = strang((u, h) => hold(grow(u, r, h), u), diffuse);
  return (u) => both(u, dt);
}
// ANCHOR_END: step
