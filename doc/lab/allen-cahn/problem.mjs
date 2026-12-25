// The Allen-Cahn equation as a problem on a grid.

import { energy, reaction, stepper } from './solver.mjs';
import { SHAPES } from './initial.mjs';
import { INTEGRATORS } from '../integrators.mjs';
import { secondDifference } from '../stencil.mjs';
import { interpolate, sample } from '../initial.mjs';

export const DEFAULTS = {
  initial: 'wall',
  boundary: 'neumann',
  scheme: 'split',
  length: 1,
  D: 0.001,
  h: 0.3,
  cells: 128,
  step: 0.1,
};

// ANCHOR: wall
/**
 * A single wall from 1 on the left to -1 on the right keeps its shape and moves
 * at c = -h sqrt(2 D), exact on the whole line.
 */
export function wall({ D, h, at = 0.5 }) {
  const width = Math.sqrt(2 * D);
  return (x, t) => -Math.tanh((x - at + h * width * t) / width);
}
// ANCHOR_END: wall

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, boundary, scheme, length, D, h } = c;
  const dx = length / n;
  const exact = wall({ D, h });
  const isWall = initial === 'wall';
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial].f;
  const start = isWall ? Float64Array.from({ length: n + 1 }, (_, i) => exact(i * dx, 0)) : sample(profile, n);
  if (boundary === 'periodic') start[n] = start[0];
  const dt = c.step * (128 / n);

  // Without a formula: Runge-Kutta on a grid twice as fine, from the shape itself:
  // the mean of two nodes is not on it.
  let fine = sample(isWall ? (s) => exact(s * length, 0) : profile, 2 * n);
  if (boundary === 'periodic') fine[2 * n] = fine[0];
  let now = 0;
  const limit = Math.min((dx / 2) ** 2 / (2 * D), 0.2);
  const f = (v) => v.map((u, i) => (D * secondDifference(v, i, boundary)) / (dx / 2) ** 2 + reaction(u, h));
  const numerical = (t) => {
    const steps = Math.ceil((t - now) / limit - 1e-9);
    for (let i = 0; i < steps; i++) fine = INTEGRATORS.rk4(f, fine, (t - now) / steps);
    now = t;
    return Float64Array.from({ length: n + 1 }, (_, i) => fine[2 * i]);
  };

  return {
    dx,
    dt,
    start,
    stable: scheme !== 'explicit' || (D * dt) / dx ** 2 + dt <= 0.5,
    stepper: (s) => stepper({ scheme, D, h, dx, dt: s, boundary }),
    // The formula is for the whole line. On a ring the wall meets another.
    reference: isWall && boundary !== 'periodic' ? (t) => Float64Array.from({ length: n + 1 }, (_, i) => exact(i * dx, t)) : numerical,
    measures: (u) => ({ energy: energy(u, { D, h, dx }) }),
  };
}
