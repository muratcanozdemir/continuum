// The plate as a problem on an n by n grid.

import { isStable, step, total } from './solver.mjs';
import { modes } from '../modes2d.mjs';
import { PLANE_SHAPES, interpolatePlane, samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'square', scheme: 'explicit', boundary: 'dirichlet', length: 1, alpha: 0.01, cells: 64, r: 0.2 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, boundary, alpha, r } = c;
  const f = initial === 'drawn' ? interpolatePlane(c.drawn) : PLANE_SHAPES[initial].f;
  const dx = 1 / n;
  const start = samplePlane(f, n);
  if (boundary === 'dirichlet') for (let i = 0; i <= n; i++) start[i] = start[n * (n + 1) + i] = start[i * (n + 1)] = start[i * (n + 1) + n] = 0;
  // Sines where the edges are held, cosines where they are insulated.
  const exact = modes(f, { boundary });
  return {
    dx,
    dt: (r * dx * dx) / alpha,
    start,
    stable: isStable(r, scheme),
    stepper: (dt) => (u) => step(u, n, (alpha * dt) / (dx * dx), scheme, boundary),
    // Each mode fades at alpha lambda.
    reference: (t) => exact(n, (lambda) => Math.exp(-alpha * lambda * t)),
    measures: (u) => ({ heat: total(u, n), centre: u[(n / 2) * (n + 1) + n / 2] }),
  };
}
