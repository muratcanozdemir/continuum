// Poisson's equation -(u_xx + u_yy) = f on an n by n grid, u = 0 on the edges.

import { stationary } from '../stationary.mjs';
import { modes } from '../modes2d.mjs';
import { PLANE_SHAPES, interpolatePlane, samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'two', scheme: 'gauss-seidel', length: 1, cells: 32 };

// The shapes rise to 1; this much source gives a u of about that size.
export const STRENGTH = 40;

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const shape = c.initial === 'drawn' ? interpolatePlane(c.drawn) : PLANE_SHAPES[c.initial].f;
  const f = (x, y) => STRENGTH * shape(x, y);
  // ANCHOR: modes
  // In each sine mode, minus the Laplacian is multiplication by lambda.
  const exact = modes(f)(n, (lambda) => 1 / lambda);
  // ANCHOR_END: modes
  return stationary({ n, method: c.scheme, values: new Float64Array(exact.length), source: samplePlane(f, n), exact });
}
