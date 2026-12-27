// The plate as a problem for problem.mjs.

import { gradients, residual, sweep } from './solver.mjs';
import { modes } from '../modes2d.mjs';
import { PLANE_SHAPES, interpolatePlane, samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'uniform', scheme: 'preconditioned', length: 1, edges: 'clamped', cells: 32 };

export const METHODS = {
  preconditioned: (f, n, edges) => gradients(f, n, edges, true),
  cg: (f, n, edges) => gradients(f, n, edges, false),
  'gauss-seidel': (f, n, edges) => (u) => sweep(u, f, n, edges),
};

// ANCHOR: manufactured
const wave = (t) => Math.cos(2 * Math.PI * t);

/** u = sin^2(pi x) sin^2(pi y) is clamped, and this is the load that bends it so. */
export const MANUFACTURED = {
  u: (x, y) => (Math.sin(Math.PI * x) * Math.sin(Math.PI * y)) ** 2,
  f: (x, y) => 4 * Math.PI ** 4 * (4 * wave(x) * wave(y) - wave(x) - wave(y)),
};
// ANCHOR_END: manufactured

/** The loads, each about as strong as bends the plate by 1. */
export const LOADS = {
  uniform: { label: 'Its own weight', f: () => 700 },
  wave: { label: 'The load with a known answer', f: MANUFACTURED.f },
  gaussian: { label: 'A weight in one place', f: (x, y) => 12000 * PLANE_SHAPES.gaussian.f(x, y) },
  two: { label: 'Push and pull', f: (x, y) => 12000 * PLANE_SHAPES.two.f(x, y) },
};

/**
 * The same equations on a grid twice as fine, taken at the coarse nodes. It is
 * the solver's own method, so a mistake in that would not show against it.
 */
function finer(f, n, edges) {
  const u = new Float64Array((2 * n + 1) ** 2);
  const step = gradients(samplePlane(f, 2 * n), 2 * n, edges, true);
  for (let i = 0; i < 80; i++) step(u);
  return Float64Array.from({ length: (n + 1) ** 2 }, (_, k) => u[2 * Math.floor(k / (n + 1)) * (2 * n + 1) + 2 * (k % (n + 1))]);
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { edges, initial } = c;
  const drawn = initial === 'drawn' ? interpolatePlane(c.drawn) : null;
  const f = drawn ? (x, y) => 12000 * drawn(x, y) : LOADS[initial].f;
  const load = samplePlane(f, n);
  const scale = load.reduce((a, v) => Math.max(a, Math.abs(v)), 0) || 1;
  let cached = null;
  const reference = () => {
    // Simply supported, each sine mode is divided by lambda^2.
    cached ??=
      edges === 'supported' ? modes(f)(n, (lambda) => 1 / lambda ** 2)
      : initial === 'wave' ? samplePlane(MANUFACTURED.u, n)
      : finer(f, n, edges);
    return cached;
  };
  return {
    dx: 1 / n,
    dt: 1,
    start: new Float64Array(load.length),
    stable: true,
    stationary: true,
    stepper() {
      const step = METHODS[c.scheme](load, n, edges);
      return (u) => {
        const next = Float64Array.from(u);
        step(next);
        return next;
      };
    },
    reference,
    // Relative to the load.
    measures: (u) => ({ residual: residual(u, load, n, edges).reduce((a, v) => Math.max(a, Math.abs(v)), 0) / scale }),
  };
}
