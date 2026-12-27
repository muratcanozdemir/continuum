// The two streams as a problem on n by n cells.

import { eachGrid } from '../progress.mjs';
import { GAMMA, primitives, step } from './solver.mjs';
import { MICHALKE, ripple } from './exact.mjs';
import { CASES } from './initial.mjs';

export const DEFAULTS = { initial: 'one', scheme: 'hllc', cells: 64, speed0: 0.2, courant: 0.8 };

/** The half-width of the layers: the one at which one wave across grows fastest. */
export const WIDTH = MICHALKE.wavenumber / (2 * Math.PI);

/** Averages of the five conserved fields over points of each cell. */
function averages(f, n, parts = 4) {
  const N = n * n;
  const out = new Float64Array(5 * N);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < parts; a++) {
        for (let b = 0; b < parts; b++) {
          const [rho, u, v, p, s] = f((i + (a + 0.5) / parts) / n, (j + (b + 0.5) / parts) / n);
          const cell = [rho, rho * u, rho * v, p / (GAMMA - 1) + (rho * (u * u + v * v)) / 2, rho * s];
          for (let k = 0; k < 5; k++) out[k * N + j * n + i] += cell[k] / parts ** 2;
        }
      }
    }
  }
  return out;
}

/** The size of the wave of m periods across the square, in v, in the lower half. */
export function amplitude(state, n, m = 1) {
  const N = n * n;
  let total = 0;
  for (let j = 0; j < n / 2; j++) {
    let [a, b] = [0, 0];
    for (let i = 0; i < n; i++) {
      const v = state[2 * N + j * n + i] / state[j * n + i];
      const angle = (2 * Math.PI * m * i) / n;
      a += v * Math.cos(angle);
      b += v * Math.sin(angle);
    }
    total += ((2 * a) / n) ** 2 + ((2 * b) / n) ** 2;
  }
  return Math.sqrt(total / n);
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, courant, speed0: U } = c;
  const { f, smooth } = CASES[initial];
  const N = n * n;
  const dx = 1 / n;
  const at = (x, y) => f(x, y, U, WIDTH);
  // The fastest waves along x and along y, added. Sound goes at 1 or less in
  // the streams and at up to 1.33 in the thin parts of the ripple.
  const dt = (courant * dx) / (smooth ? 4.2 : 2.2 + U);
  const start = averages(at, n);
  return {
    dx,
    dt,
    start,
    stable: courant <= 1,
    stepper: (h) => (state) => step(state, n, h, scheme),
    reference: smooth ? (t) => averages((x, y) => [ripple(x, y, t), 1, 0.5, 1, 0], n) : () => start,
    // The dye shows the rolls; the ripple has only its density.
    view: (state) => (smooth ? state.subarray(0, N) : primitives(state, n).subarray(4 * N)),
  };
}

// ANCHOR: study
/** The mean error in the density of the carried ripple on finer and finer grids. */
export function study(config, grids = [16, 32, 64]) {
  return eachGrid(grids, (n) => {
    const p = problem({ ...config, initial: 'ripple' }, n);
    const steps = Math.ceil(0.5 / p.dt - 1e-9);
    const next = p.stepper(0.5 / steps);
    let u = p.start;
    for (let i = 0; i < steps; i++) u = next(u);
    const exact = p.reference(0.5);
    let error = 0;
    for (let c = 0; c < n * n; c++) error += Math.abs(u[c] - exact[c]) / (n * n);
    return { n, dx: p.dx, steps, error };
  });
}

/** The rate at which the first ripple grows, between two times. */
export function growth(config, n = 64, from = 1.5, to = 3.5) {
  const p = problem({ ...config, initial: 'one' }, n);
  let u = p.start;
  let t = 0;
  const run = (until) => {
    const steps = Math.ceil((until - t) / p.dt);
    const next = p.stepper((until - t) / steps);
    for (let i = 0; i < steps; i++) u = next(u);
    t = until;
    return amplitude(u, n);
  };
  const first = run(from);
  return Math.log(run(to) / first) / (to - from);
}
// ANCHOR_END: study
