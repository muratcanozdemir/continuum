// Cahn-Hilliard as a problem.

import { eachGrid } from '../progress.mjs';
import { energy, stepper } from './solver.mjs';
import { SHAPES } from './initial.mjs';
import { interpolatePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'noise', scheme: 'semi-implicit', length: 1, mean: 0, eps: 0.02, cells: 64, step: 1e-4 };

function starting({ initial, drawn, mean }, n) {
  const painted = initial === 'drawn' ? interpolatePlane(drawn) : null;
  const f = painted ? (x, y) => 1.6 * painted(x, y) - 0.8 : SHAPES[initial].f;
  return Float64Array.from({ length: n * n }, (_, c) => mean + f((c % n) / n, Math.floor(c / n) / n));
}

/** A state run forward in steps of at most `most` as later times are asked. */
function follow(start, n, eps, most) {
  let state = start;
  let now = 0;
  return (t) => {
    const count = Math.ceil((t - now) / most - 1e-9);
    if (count > 0) {
      const next = stepper(n, eps, (t - now) / count, 'semi-implicit');
      for (let i = 0; i < count; i++) state = next(state);
    }
    now = t;
    return state;
  };
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const start = starting(c, n);
  // Minus the Laplacian of the finest wave the grid holds.
  const finest = 2 * (Math.PI * n) ** 2;
  return {
    dx: 1 / n,
    dt: c.step,
    start,
    // Explicit: the finest wave must not be overshot. Where c is near -1 or 1,
    // c^3 - c rises twice as fast as c, which adds to the stiff term.
    stable: c.scheme !== 'explicit' || c.step * ((c.eps * finest) ** 2 + 2 * finest) <= 2,
    stepper: (dt) => stepper(n, c.eps, dt, c.scheme),
    reference: follow(start, n, c.eps, c.step / 4),
    measures: (state) => ({ mass: state.reduce((a, b) => a + b, 0) / (n * n), energy: energy(state, n, c.eps) }),
  };
}

/** The same start on finer grids, each against a grid of 128 with the same steps. */
export function gridStudy(config, grids = [16, 32, 64], time = 0.005) {
  const c = { ...DEFAULTS, ...config };
  const at = (n) => follow(starting(c, n), n, c.eps, 5e-5)(time);
  const fine = at(128);
  return eachGrid(grids, (n) => {
    const coarse = at(n);
    const every = 128 / n;
    let error = 0;
    for (let k = 0; k < n * n; k++) error = Math.max(error, Math.abs(coarse[k] - fine[Math.floor(k / n) * every * 128 + (k % n) * every]));
    return { n, dx: 1 / n, steps: Math.round(time / 5e-5), error };
  });
}
