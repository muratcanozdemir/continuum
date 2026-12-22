// The Fokker-Planck equation as a problem on a grid over [-length/2, length/2].

import { SCHEMES, operator, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'left', scheme: 'crank-nicolson', length: 6, pull: 1, centre: 0, D: 0.3, cells: 120, step: 0.02 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, length, pull, centre, D } = c;
  const theta = SCHEMES[c.scheme];
  const dx = length / n;
  const xs = Float64Array.from({ length: n + 1 }, (_, i) => i * dx - length / 2);
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial].f;
  const raw = (x) => Math.max(0, profile(x / length + 0.5));
  // Make it a probability: its integral is 1.
  let total = 0;
  for (let j = 0; j < 2000; j++) total += raw(((j + 0.5) / 2000 - 0.5) * length) * (length / 2000);
  const density = (x) => raw(x) / (total || 1);
  const start = xs.map(density);
  const A = operator(xs, { pull, centre, D });
  const exact = exactSolution({ initial: density, from: -length / 2, to: length / 2, pull, centre, D });
  const dt = c.step * (120 / n);
  return {
    origin: -length / 2,
    dx,
    dt,
    start,
    // Explicit: no node may give away more than it holds.
    stable: theta > 0 || A.diag.every((a) => 1 + dt * a >= 0),
    stepper: (h) => (p) => step(p, A, h, theta),
    reference: (t) => exact(xs, t),
    measures(p) {
      let [mass, first, second] = [0, 0, 0];
      for (let i = 0; i <= n; i++) {
        const w = (i === 0 || i === n ? 0.5 : 1) * p[i] * dx;
        mass += w;
        first += w * xs[i];
        second += w * xs[i] ** 2;
      }
      return { mass, mean: first / mass, deviation: Math.sqrt(Math.max(0, second / mass - (first / mass) ** 2)) };
    },
  };
}
