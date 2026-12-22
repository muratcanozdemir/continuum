// Hamilton-Jacobi as a problem on a ring.

import { HAMILTONIANS, step } from './solver.mjs';
import { hopfLax } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'cosine', scheme: 'godunov', hamiltonian: 'quadratic', length: 1, cells: 100, courant: 0.8 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, length, courant } = c;
  const { H, speed, L } = HAMILTONIANS[c.hamiltonian];
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial].f;
  // Positions wrap round the ring.
  const u0 = (x) => profile(x / length - Math.floor(x / length));
  const dx = length / n;
  const xs = Float64Array.from({ length: n }, (_, i) => i * dx);
  const start = xs.map(u0);
  // The steepest slope never grows.
  let steepest = 0;
  for (let i = 0; i < 2000; i++) steepest = Math.max(steepest, Math.abs(u0(((i + 1) * length) / 2000) - u0((i * length) / 2000)) / (length / 2000));
  const alpha = Math.abs(speed(steepest)) || 1;
  const dt = (courant * dx) / alpha;
  const exact = hopfLax(u0, L, c.hamiltonian === 'quadratic' ? alpha * 1.01 : 1);
  return {
    dx,
    dt,
    start,
    stable: courant <= 1 && scheme !== 'central',
    stepper: (h) => (u) => step(u, dx, h, scheme, H, alpha),
    reference: (t) => xs.map((x) => exact(x, t)),
  };
}
