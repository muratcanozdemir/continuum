// The Fisher-KPP equation as a problem on a grid.

import { stepper } from './solver.mjs';
import { fineReference, front } from './exact.mjs';
import { interpolate, sample } from '../initial.mjs';
import { SHAPES } from './initial.mjs';

export const DEFAULTS = {
  initial: 'front',
  boundary: 'neumann',
  scheme: 'split',
  length: 1,
  D: 0.0005,
  r: 5,
  cells: 200,
  step: 0.05,
};

export function problem(config, n = DEFAULTS.cells) {
  const { initial, scheme, length, D, r } = { ...DEFAULTS, ...config };
  const isFront = initial === 'front';
  // The front's own values are held at fixed ends; a shape of one's own has 0.
  const boundary = { ...DEFAULTS, ...config }.boundary;
  // The formula is for the whole line. On a ring the front meets itself.
  const exactFront = isFront && boundary !== 'periodic';
  const profile = initial === 'drawn' ? interpolate(config.drawn) : SHAPES[initial]?.f;
  const exact = front({ D, r });
  const dx = length / n;
  const start = isFront ? Float64Array.from({ length: n + 1 }, (_, i) => exact(i * dx, 0)) : sample(profile, n);
  if (boundary === 'periodic') start[n] = start[0];
  // The time step shrinks with dx; "step" is its size in units of 1/r at 200 cells.
  const dt = ((config.step ?? DEFAULTS.step) / r) * (200 / n);
  const reference = exactFront
    ? (t) => Float64Array.from({ length: n + 1 }, (_, i) => exact(i * dx, t))
    : fineReference({ start, D, r, length, boundary, shape: isFront || initial === 'box' ? undefined : profile });
  return {
    dx,
    dt,
    start,
    // Explicit: diffusion needs D dt / dx^2 <= 1/2, growth r dt <= 2.
    stable: scheme !== 'explicit' || (D * dt) / dx ** 2 + (r * dt) / 4 <= 0.5,
    stepper: (h) => stepper({ scheme, D, r, dx, dt: h, boundary }),
    reference,
    measures(u) {
      let population = (u[0] + u[n]) / 2;
      for (let i = 1; i < n; i++) population += u[i];
      return { population: population * dx };
    },
  };
}
