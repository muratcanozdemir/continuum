// Gray-Scott as a problem on a periodic square.

import { eachGrid } from '../progress.mjs';
import { accurate, step } from './solver.mjs';
import { SHAPES } from './initial.mjs';
import { interpolatePlane } from '../plane.mjs';

export const SIDE = 1.28;
export const DEFAULTS = { initial: 'square', scheme: 'euler', length: SIDE, F: 0.035, k: 0.06, Du: 2e-5, Dv: 1e-5, cells: 64, step: 1 };

function starting(config, n) {
  const seed = config.initial === 'drawn' ? interpolatePlane(config.drawn) : SHAPES[config.initial].f;
  const state = new Float64Array(2 * n * n);
  for (let c = 0; c < n * n; c++) {
    const s = seed((c % n) / n, Math.floor(c / n) / n);
    state[c] = 1 - 0.5 * s;
    state[c + n * n] = 0.25 * s;
  }
  return state;
}

/** A state run forward in steps of at most `most` as later times are asked. */
function follow(start, n, h, most, model) {
  let state = start;
  let now = 0;
  return (t) => {
    const count = Math.ceil((t - now) / most - 1e-9);
    for (let i = 0; i < count; i++) state = accurate(state, n, h, (t - now) / count, model);
    now = t;
    return state;
  };
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const h = SIDE / n;
  const start = starting(c, n);
  return {
    dx: h,
    dt: c.step,
    start,
    stable: c.scheme === 'semi-implicit' || c.step <= h ** 2 / (4 * c.Du),
    stepper: (dt) => (state) => step(state, n, h, dt, c, c.scheme),
    // Steps of 2 suit Runge-Kutta on a coarse grid; on a fine one diffusion
    // allows less, as it does the explicit scheme.
    reference: follow(start, n, h, Math.min(2, h ** 2 / (4 * Math.max(c.Du, c.Dv))), c),
    // v is the one to look at.
    view: (state) => state.subarray(n * n),
    measures: (state) => ({ covered: state.subarray(n * n).filter((v) => v > 0.1).length / (n * n) }),
  };
}

/**
 * The same start on finer and finer grids, each compared at its nodes with a
 * grid of 256. The steps are Runge-Kutta, small enough for them all.
 */
export function gridStudy(config, grids = [32, 64, 128], time = 50) {
  const c = { ...DEFAULTS, ...config };
  const at = (n) => follow(starting(c, n), n, SIDE / n, 0.4, c)(time);
  const fine = at(256);
  return eachGrid(grids, (n) => {
    const coarse = at(n);
    const every = 256 / n;
    let error = 0;
    for (let k = 0; k < 2 * n * n; k++) {
      const [field, i, j] = [Math.floor(k / (n * n)), k % n, Math.floor(k / n) % n];
      error = Math.max(error, Math.abs(coarse[k] - fine[field * 65536 + j * every * 256 + i * every]));
    }
    return { n, dx: SIDE / n, steps: Math.ceil(time / 0.4), error };
  });
}
