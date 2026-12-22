// The Helmholtz equation as a problem for problem.mjs.

import { direct, normalEquations, residual, sweep } from './solver.mjs';
import { modes } from '../modes2d.mjs';
import { PLANE_SHAPES, interpolatePlane, samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'gaussian', scheme: 'direct', length: 1, k: 12, cells: 32 };

export const STRENGTH = 100;

export const METHODS = {
  direct: (f, n, k) => (u) => u.set(direct(f, n, k)),
  cgnr: normalEquations,
  'gauss-seidel': (f, n, k) => (u) => sweep(u, f, n, k),
};

/** The k at which the square rings on its own: pi sqrt(p^2 + q^2). */
export function nearestResonance(k) {
  let best = Infinity;
  for (let p = 1; p <= 20; p++) {
    for (let q = 1; q <= 20; q++) {
      const at = Math.PI * Math.hypot(p, q);
      if (Math.abs(at - k) < Math.abs(best - k)) best = at;
    }
  }
  return best;
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { k } = c;
  const shape = c.initial === 'drawn' ? interpolatePlane(c.drawn) : PLANE_SHAPES[c.initial].f;
  const f = (x, y) => STRENGTH * shape(x, y);
  const source = samplePlane(f, n);
  const exact = modes(f)(n, (lambda) => 1 / (lambda - k * k));
  return {
    dx: 1 / n,
    dt: 1,
    start: new Float64Array(exact.length),
    stable: true,
    stationary: true,
    stepper() {
      const step = METHODS[c.scheme](source, n, k);
      return (u) => {
        const next = Float64Array.from(u);
        step(next);
        return next;
      };
    },
    reference: () => exact,
    measures: (u) => ({ residual: residual(u, source, n, k).reduce((a, v) => Math.max(a, Math.abs(v)), 0) }),
  };
}
