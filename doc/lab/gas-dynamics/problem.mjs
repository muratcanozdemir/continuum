// A gas tube as a problem for problem.mjs. The state is the density in every
// cell, then the momentum, then the energy.

import { eachGrid } from '../progress.mjs';
import { EULER, SCHEMES, pressure, velocity } from './solver.mjs';
import { riemann } from './exact.mjs';
import { CASES } from './initial.mjs';
import { advance } from '../finitevolume.mjs';

export const DEFAULTS = { initial: 'sod', scheme: 'hllc', length: 1, cells: 200, courant: 0.8 };

/** Averages of the conserved quantities over `parts` points of each cell. */
function averages(f, n, parts) {
  const out = new Float64Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < parts; j++) {
      EULER.conserved(f((i + (j + 0.5) / parts) / n)).forEach((v, k) => (out[k * n + i] += v / parts));
    }
  }
  return out;
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, courant } = c;
  const { f, sides, boundary, fastest } = CASES[initial];
  const { flux, limiter } = SCHEMES[scheme];
  const dx = 1 / n;
  const dt = (courant * dx) / fastest;
  const options = { dx, boundary, limiter, flux };
  const split = (u) => [u.subarray(0, n), u.subarray(n, 2 * n), u.subarray(2 * n)];
  const stepper = (h) => (state) => {
    const parts = advance(EULER, split(state), h, options);
    const out = new Float64Array(3 * n);
    parts.forEach((part, k) => out.set(part, k * n));
    return out;
  };

  // A Riemann problem has its exact solution. In the ripple, pressure and
  // velocity are even, so the density only moves.
  const solution = sides && riemann(...sides);
  const reference = sides
    ? (t) => averages((x) => solution((x - 0.5) / t), n, 16)
    : (t) => averages((x) => f((((x - t) % 1) + 1) % 1), n, 16);

  /** Density, velocity and pressure in every cell. */
  const fields = (state) => {
    const [rho, m, E] = split(state);
    const cells = Array.from(rho, (_, i) => [rho[i], m[i], E[i]]);
    return { density: rho, velocity: Float64Array.from(cells, velocity), pressure: Float64Array.from(cells, pressure) };
  };

  return {
    dx,
    dt,
    start: averages(f, n, 16),
    stable: courant <= 1,
    stepper,
    reference,
    view: (state) => state.subarray(0, n),
    fields,
    measures(state) {
      const total = (k) => split(state)[k].reduce((a, b) => a + b, 0) * dx;
      return { mass: total(0), energy: total(2) };
    },
  };
}

/** The mean error in density. */
export function densityError(a, b) {
  const n = a.length / 3;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum / n;
}

// ANCHOR: study
/** The mean error in density on finer and finer grids, at the case's own time. */
export function study(config, grids = [50, 100, 200, 400]) {
  const { time } = CASES[{ ...DEFAULTS, ...config }.initial];
  return eachGrid(grids, (n) => {
    const p = problem(config, n);
    const steps = Math.ceil(time / p.dt - 1e-9);
    const next = p.stepper(time / steps);
    let u = p.start;
    for (let i = 0; i < steps; i++) u = next(u);
    return { n, dx: p.dx, steps, error: densityError(u, p.reference(time)) };
  });
}
// ANCHOR_END: study
