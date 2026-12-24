// Poisson's equation on three domains that no square grid fits, as problems for
// problem.mjs: one step of a run is one iteration of a solver.

import { eachGrid } from '../progress.mjs';
import { maxError } from '../measure.mjs';
import { assemble, boundary, gradients, latticeMesh, residual, sweep } from '../triangles.mjs';
import { HOLE, corner, hotHole, ring } from './exact.mjs';

export const DEFAULTS = { initial: 'corner', mesh: 'uniform', show: 'solution', scheme: 'cg', length: 1, cells: 8 };

// ANCHOR: domains
/** The square from -1 to 1 without its lower right quarter, n cells to a unit. */
export function lShape(n, grading = 1) {
  return latticeMesh(
    2 * n,
    2 * n,
    (i, j) => {
      const [x, y] = [i / n - 1, j / n - 1];
      // Draws nodes towards the corner, along the rays from it.
      const pull = Math.max(Math.abs(x), Math.abs(y)) ** (grading - 1);
      return [x * pull, y * pull];
    },
    { keep: (i, j) => i < n || j >= n },
  );
}

/**
 * Between the circle of radius HOLE and an outer side, n cells outwards along
 * 8n rays. `outer(c, s)` is how far along the ray (c, s) the outer side is.
 */
export function holed(n, outer) {
  return latticeMesh(
    n,
    8 * n,
    (i, j) => {
      const angle = (2 * Math.PI * (j % (8 * n))) / (8 * n);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const r = HOLE + ((outer(c, s) - HOLE) * i) / n;
      return [r * c, r * s];
    },
    { closes: true },
  );
}
// ANCHOR_END: domains

export const CASES = {
  corner: {
    label: 'An L with an inward corner',
    mesh: (n, graded) => lShape(n, graded ? 3 : 1),
    exact: () => corner,
    range: [0, 1.3],
  },
  ring: {
    label: 'A ring, with a source',
    mesh: (n) => holed(n, () => 1),
    exact: () => ring,
    f: () => 4,
    range: [0, 0.2],
  },
  hole: {
    label: 'A square with a hot hole',
    mesh: (n) => holed(n, (c, s) => 1 / Math.max(Math.abs(c), Math.abs(s))),
    exact: () => hotHole(),
    range: [0, 1],
  },
};

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, mesh: grading, scheme, show } = c;
  const domain = CASES[initial];
  const mesh = domain.mesh(n, grading === 'graded');
  const held = boundary(mesh);
  const system = assemble(mesh, domain.f);
  const u = domain.exact();
  const exact = mesh.x.map((x, i) => u(x, mesh.y[i]));
  // The ring and the hole: their answers are 0 or 1 on the boundary, to rounding.
  const start = exact.map((v, i) => (held[i] ? v : 0));
  return {
    dx: 1 / n,
    dt: 1,
    start,
    stable: true,
    stationary: true,
    stepper() {
      const solve = scheme === 'cg' ? gradients(system, held) : (next) => sweep(system, next, held);
      return (before) => {
        const next = Float64Array.from(before);
        solve(next);
        return next;
      };
    },
    reference: () => exact,
    view: (state) => (show === 'error' ? state.map((v, i) => Math.abs(v - exact[i])) : state),
    triangles: mesh,
    held,
    measures: (state) => ({
      residual: residual(system, state, held).reduce((a, v) => Math.max(a, Math.abs(v)), 0),
      nodes: mesh.x.length,
    }),
  };
}

/** The largest error at the nodes on finer and finer meshes, each solved to the end. */
export function study(config, grids = [4, 8, 16, 32]) {
  return eachGrid(grids, (n) => {
    const p = problem({ ...config, scheme: 'cg' }, n);
    const next = p.stepper(p.dt);
    let u = p.start;
    let steps = 0;
    while (p.measures(u).residual > 1e-10) [u, steps] = [next(u), steps + 1];
    return { n, dx: p.dx, steps, error: maxError(u, p.reference()) };
  });
}
