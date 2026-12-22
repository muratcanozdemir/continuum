// The continuity equation as a problem on a ring of cells.

import { SCHEMES, step, velocity } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { INITIAL, interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'gaussian', scheme: 'monotonized-central', length: 1, swing: 0.3, cells: 128, courant: 0.5 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, length, swing, courant } = c;
  const limiter = SCHEMES[c.scheme];
  const profile = initial === 'drawn' ? interpolate(c.drawn) : INITIAL[initial].f;
  const speed = (x) => velocity(x, swing, length);
  const exact = exactSolution({ initial: (x) => profile(x / length), velocity: speed, length });
  const dx = length / n;
  const centres = Float64Array.from({ length: n }, (_, i) => (i + 0.5) * dx);
  const faces = Float64Array.from({ length: n }, (_, i) => speed(i * dx));
  // Cell averages, by three points in each.
  const average = (f) => centres.map((x) => (f(x - 0.3873 * dx) * 5 + f(x) * 8 + f(x + 0.3873 * dx) * 5) / 18);
  const start = average((x) => profile(x / length));
  const dt = (courant * dx) / (1 + Math.abs(swing));
  return {
    origin: dx / 2,
    dx,
    dt,
    start,
    stable: courant <= 1,
    stepper: (h) => (rho) => step(rho, faces, dx, h, limiter),
    reference: (t) => average((x) => exact(x, t)),
    measures: (rho) => ({ mass: rho.reduce((a, b) => a + b, 0) * dx }),
  };
}
