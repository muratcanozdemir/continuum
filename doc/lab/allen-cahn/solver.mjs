// u_t = D u_xx + (1 - u^2)(u - h): two phases, u = -1 and u = 1, and the wall
// between them. h tips the balance towards one.

import { secondDifference, solveImplicit } from '../stencil.mjs';
import { strang } from '../integrators.mjs';

export const SCHEMES = ['split', 'semi-implicit', 'explicit'];
export const BOUNDARIES = ['neumann', 'periodic'];

export const reaction = (v, h) => (1 - v * v) * (v - h);

// ANCHOR: reaction
/** u' = u - u^3, the reaction with h = 0, solved exactly over dt. */
export function separate(u, dt) {
  const fade = Math.exp(-2 * dt);
  return u.map((v) => v / Math.sqrt(v * v + (1 - v * v) * fade));
}
// ANCHOR_END: reaction

// ANCHOR: step
/** A function that advances the state by dt. */
export function stepper({ scheme, D, h, dx, dt, boundary }) {
  const curve = (u, i) => secondDifference(u, i, boundary);
  const close = (next) => {
    if (boundary === 'periodic') next[next.length - 1] = next[0];
    return next;
  };
  if (scheme === 'explicit') {
    return (u) => close(u.map((v, i) => v + dt * ((D * curve(u, i)) / dx ** 2 + reaction(v, h))));
  }
  if (scheme === 'semi-implicit') {
    // Diffusion at the new time, reaction at the old: first order.
    const k = (D * dt) / dx ** 2;
    return (u) => solveImplicit(u.map((v) => v + dt * reaction(v, h)), k, boundary);
  }
  // Split: Heun for the reaction, Crank-Nicolson for the diffusion.
  const react = (u, s) => {
    const guess = u.map((v) => v + s * reaction(v, h));
    return u.map((v, i) => v + (s / 2) * (reaction(v, h) + reaction(guess[i], h)));
  };
  const diffuse = (u, s) => {
    const k = (D * s) / (2 * dx ** 2);
    return solveImplicit(u.map((v, i) => v + k * curve(u, i)), k, boundary);
  };
  const both = strang(react, diffuse);
  return (u) => both(u, dt);
}
// ANCHOR_END: step

// ANCHOR: energy
/**
 * The free energy that the flow runs down: walls cost D u_x^2 / 2, being between
 * the phases costs (1 - u^2)^2 / 4, and h favours one phase.
 */
export function energy(u, { D, h, dx }) {
  const n = u.length - 1;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const v = u[i];
    sum += (i === 0 || i === n ? 0.5 : 1) * ((1 - v * v) ** 2 / 4 + h * (v - v ** 3 / 3));
  }
  for (let i = 0; i < n; i++) sum += (D / 2) * ((u[i + 1] - u[i]) / dx) ** 2;
  return sum * dx;
}
// ANCHOR_END: energy
