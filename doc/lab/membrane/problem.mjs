// The membrane as a problem on an n by n grid.

import { isStable, stepper } from './solver.mjs';
import { modes } from '../modes2d.mjs';
import { PLANE_SHAPES, interpolatePlane, samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'gaussian', scheme: 'leapfrog', boundary: 'dirichlet', length: 1, speed: 0.5, cells: 64, courant: 0.6 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, boundary, speed, courant } = c;
  const f = initial === 'drawn' ? interpolatePlane(c.drawn) : PLANE_SHAPES[initial].f;
  const dx = 1 / n;
  const start = samplePlane(f, n);
  if (boundary === 'dirichlet') for (let i = 0; i <= n; i++) start[i] = start[n * (n + 1) + i] = start[i * (n + 1)] = start[i * (n + 1) + n] = 0;
  // Sines where the edges are held, cosines where they are free.
  const exact = modes(f, { boundary });
  return {
    dx,
    dt: (courant * dx) / speed,
    start,
    stable: isStable(courant, scheme),
    stepper: (h) => stepper(start, n, (speed * h) / dx, scheme, boundary),
    // A mode released from rest swings at c sqrt(lambda).
    reference: (t) => exact(n, (lambda) => Math.cos(speed * Math.sqrt(lambda) * t)),
    measures: (u) => ({ centre: u[(n / 2) * (n + 1) + n / 2] }),
  };
}
