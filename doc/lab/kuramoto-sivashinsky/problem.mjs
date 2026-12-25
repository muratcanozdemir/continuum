// Kuramoto-Sivashinsky as a problem on a ring of n nodes.

import { eachGrid } from '../progress.mjs';
import { stepper } from './solver.mjs';
import { galerkin } from './reference.mjs';
import { SHAPES } from './initial.mjs';
import { interpolate } from '../initial.mjs';
import { maxError } from '../measure.mjs';

export const DEFAULTS = { initial: 'cosine', scheme: 'etdrk4', length: 36, cells: 128, step: 0.25 };

/**
 * The wavenumbers the reference keeps and its own time step, which stiff modes
 * make short. What is left out shows only past five figures, so the lab, which
 * runs the reference beside the scheme, takes the cheaper pair.
 */
const LIVE = { cutoff: 5, step: 0.01 };
/** For the measurements, whose smallest errors are under a millionth. */
const MEASURED = { cutoff: 8, step: 0.0025 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, length, step: dt, accuracy = LIVE } = c;
  const dx = length / n;
  const xs = Float64Array.from({ length: n }, (_, i) => i * dx);
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial].f;
  const start = xs.map((x) => profile(x / length));
  const M = Math.ceil((accuracy.cutoff * length) / (2 * Math.PI));
  const fine = Array.from({ length: 4 * M }, (_, j) => profile(j / (4 * M)));
  let other = galerkin(fine, length, M);
  let now = 0;
  const reference = (t) => {
    if (t < now) [other, now] = [galerkin(fine, length, M), 0];
    const count = Math.ceil((t - now) / accuracy.step - 1e-9);
    for (let i = 0; i < count; i++) other.advance((t - now) / count);
    now = t;
    return xs.map((x) => other.at(x));
  };
  // Explicit Euler must damp the shortest wave kept, not flip and grow it.
  const top = (2 * Math.PI * Math.floor((n - 1) / 3)) / length;
  return {
    dx,
    dt,
    start,
    stable: scheme !== 'euler' || dt * (top ** 4 - top ** 2) <= 2,
    stepper: (h) => stepper(scheme, n, length, h),
    reference,
    measures: (u) => ({
      mean: u.reduce((a, b) => a + b, 0) / n,
      energy: u.reduce((a, b) => a + b * b, 0) * dx,
    }),
  };
}

const STEPS = { etdrk4: [1, 0.5, 0.25], cnab2: [0.25, 0.125, 0.0625], euler: [0.0005, 0.00025, 0.000125] };

// ANCHOR: study
/**
 * The error at a given time against the reference, for shorter and shorter
 * steps. Explicit Euler is stable only for far shorter ones.
 */
export function study(config, time = 5, steps = STEPS[config.scheme ?? DEFAULTS.scheme]) {
  return eachGrid(steps, (step) => {
    const p = problem({ ...config, step, accuracy: MEASURED }, 128);
    const count = Math.round(time / step);
    const next = p.stepper(step);
    let u = p.start;
    for (let i = 0; i < count; i++) u = next(u);
    return { n: count, dx: step, steps: count, error: maxError(u, p.reference(time)) };
  });
}
// ANCHOR_END: study
