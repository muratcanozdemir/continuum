// KdV as a problem on a ring of n nodes over [-length/2, length/2).

import { spectral, zabuskyKruskal } from './solver.mjs';
import { pair, soliton } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'two', scheme: 'spectral', length: 40, c: 2, cells: 256, step: 1 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, length, scheme } = c;
  const speed = c.c;
  const dx = length / n;
  const xs = Float64Array.from({ length: n }, (_, i) => i * dx - length / 2);
  const formula = { one: soliton(speed, -8), two: pair(speed, -10, speed / 4, -2) }[initial];
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial]?.f;
  // A soliton that leaves one end comes in at the other.
  const exact = formula && ((x, t) => formula(x, t) + formula(x + length, t) + formula(x - length, t));
  const start = exact ? xs.map((x) => exact(x, 0)) : xs.map((x) => 2 * profile(x / length + 0.5));
  // "step" is in units of what each scheme takes with ease.
  const dt = c.step * (scheme === 'spectral' ? 0.02 * dx : 0.1 * dx ** 3);

  // Without a formula: the spectral scheme on a grid twice as fine, stepped finely.
  // It starts from the shape itself: the mean of two nodes is not on it.
  const numerical = () => {
    let fine = Float64Array.from({ length: 2 * n }, (_, i) => 2 * profile(i / (2 * n)));
    let now = 0;
    return (t) => {
      const steps = Math.ceil((t - now) / (0.005 * dx) - 1e-9);
      if (steps > 0) {
        const next = spectral(2 * n, length, (t - now) / steps);
        for (let i = 0; i < steps; i++) fine = next(fine);
      }
      now = t;
      return Float64Array.from({ length: n }, (_, i) => fine[2 * i]);
    };
  };

  return {
    origin: -length / 2,
    dx,
    dt,
    start,
    // The differences' limit, for u up to about the soliton's height.
    stable: scheme === 'spectral' ? c.step <= 4 : dt * (4 / dx ** 3 + 6 / dx) <= 0.8,
    stepper: (h) => (scheme === 'spectral' ? spectral(n, length, h) : zabuskyKruskal(dx, h)),
    reference: exact ? (t) => xs.map((x) => exact(x, t)) : numerical(),
    measures: (u) => ({
      mass: u.reduce((a, b) => a + b, 0) * dx,
      momentum: u.reduce((a, b) => a + b * b, 0) * dx,
    }),
  };
}
