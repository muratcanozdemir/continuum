// Gray and Scott's two chemicals on a periodic n by n grid of spacing h:
//
//   u_t = Du Lap u - u v^2 + F (1 - u)
//   v_t = Dv Lap v + u v^2 - (F + k) v
//
// A state holds the n^2 values of u and then those of v.

import { alongX, alongY } from '../grid2d.mjs';
import { solveImplicit } from '../stencil.mjs';
import { INTEGRATORS } from '../integrators.mjs';

export const SCHEMES = ['euler', 'semi-implicit'];

function addLaplacian(out, values, offset, n, factor) {
  for (let j = 0; j < n; j++) {
    const row = offset + j * n;
    const below = offset + ((j + n - 1) % n) * n;
    const above = offset + ((j + 1) % n) * n;
    for (let i = 0; i < n; i++) {
      const near = values[row + ((i + n - 1) % n)] + values[row + ((i + 1) % n)] + values[below + i] + values[above + i];
      out[row + i] += factor * (near - 4 * values[row + i]);
    }
  }
}

// ANCHOR: reaction
/** u + 2v -> 3v, with u fed at rate F and v removed at rate F + k. */
export function reaction(state, { F, k }) {
  const half = state.length / 2;
  const out = new Float64Array(state.length);
  for (let c = 0; c < half; c++) {
    const [u, v] = [state[c], state[c + half]];
    const made = u * v * v;
    out[c] = -made + F * (1 - u);
    out[c + half] = made - (F + k) * v;
  }
  return out;
}
// ANCHOR_END: reaction

/** The whole right side. */
export function rate(state, n, h, model) {
  const out = reaction(state, model);
  addLaplacian(out, state, 0, n, model.Du / h ** 2);
  addLaplacian(out, state, n * n, n, model.Dv / h ** 2);
  return out;
}

// ANCHOR: semi-implicit
/**
 * Reaction explicit, diffusion implicit, one direction after the other: every
 * system is a ring of n unknowns, and diffusion limits the step no longer.
 */
export function semiImplicit(state, n, h, dt, model) {
  const change = reaction(state, model);
  const next = state.map((v, c) => v + dt * change[c]);
  [model.Du, model.Dv].forEach((D, which) => {
    // The solver's ring repeats its first node at the end.
    const solve = (line) => {
      const ring = new Float64Array(n + 1);
      ring.set(line);
      ring[n] = line[0];
      return solveImplicit(ring, (D * dt) / h ** 2, 'periodic').subarray(0, n);
    };
    const part = next.subarray(which * n * n, (which + 1) * n * n);
    part.set(alongY(alongX({ nx: n - 1, ny: n - 1, data: part }, solve), solve).data);
  });
  return next;
}
// ANCHOR_END: semi-implicit

export function step(state, n, h, dt, model, scheme) {
  if (scheme === 'semi-implicit') return semiImplicit(state, n, h, dt, model);
  const change = rate(state, n, h, model);
  return state.map((v, c) => v + dt * change[c]);
}

/** A Runge-Kutta step, for the reference. */
export const accurate = (state, n, h, dt, model) => INTEGRATORS.rk4((s) => rate(s, n, h, model), state, dt);

// ANCHOR: uniform
/** The states that are the same everywhere and do not change. */
export function uniformStates({ F, k }) {
  const states = [[1, 0]];
  const inside = F * F - 4 * F * (F + k) ** 2;
  if (inside >= 0) {
    for (const sign of [1, -1]) {
      const v = (F + sign * Math.sqrt(inside)) / (2 * (F + k));
      states.push([(F + k) / v, v]);
    }
  }
  return states;
}
// ANCHOR_END: uniform
