// Laplace's equation on an n by n grid.

import { CASES } from './exact.mjs';
import { stationary } from '../stationary.mjs';
import { samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'top', scheme: 'gauss-seidel', length: 1, cells: 32 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const exact = samplePlane(CASES[c.initial].f, n);
  return stationary({ n, method: c.scheme, values: exact, source: new Float64Array(exact.length), exact });
}
