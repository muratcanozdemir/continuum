// The Monge-Ampere equation as a problem for problem.mjs.

import { poissonStep, residual, sweep } from './solver.mjs';
import { CASES } from './exact.mjs';
import { samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'exponential', scheme: 'poisson', length: 1, branch: 'convex', cells: 32 };

export const METHODS = { poisson: poissonStep, 'gauss-seidel': sweep };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const sign = c.branch === 'concave' ? -1 : 1;
  const exact = samplePlane(CASES[c.initial].u, n);
  const f = samplePlane(CASES[c.initial].f, n);
  // The right side is only used inside.
  const w = n + 1;
  const inside = f.map((v, k) => (k % w === 0 || k % w === n || k < w || k >= n * w ? 0 : v));
  const scale = inside.reduce((a, v) => Math.max(a, v), 0);
  const start = exact.map((v, k) => (k % w === 0 || k % w === n || k < w || k >= n * w ? v : 0));
  // One Poisson step from zero inside. Away from the edges that is
  // Lap u = sqrt(2 f), which already bends the right way.
  poissonStep(start, inside, n, sign);
  return {
    dx: 1 / n,
    dt: 1,
    start,
    stable: true,
    stationary: true,
    stepper: () => (u) => {
      const next = Float64Array.from(u);
      METHODS[c.scheme](next, inside, n, sign);
      return next;
    },
    reference: () => exact,
    measures: (u) => ({ residual: residual(u, inside, n).reduce((a, v) => Math.max(a, Math.abs(v)), 0) / scale }),
  };
}
