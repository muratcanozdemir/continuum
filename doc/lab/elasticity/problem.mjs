// The cases as problems for problem.mjs.

import { eachGrid } from '../progress.mjs';
import { apply, elementStiffness, gradients, leapfrog, lumpedMass, material, nodes, strains } from './solver.mjs';
import { boxMode, cantilever, manufactured, speeds } from './exact.mjs';

export const DEFAULTS = { initial: 'beam', scheme: 'selective', length: 4, show: 'stress', poisson: 0.3, cells: 16, courant: 0.6 };

export const CASES = {
  beam: { label: 'A beam with a load on its end', still: true, long: 4, plane: 'stress' },
  known: { label: 'A square with a known answer', still: true, long: 1, plane: 'strain' },
  squeeze: { label: 'A compression mode', long: 1, plane: 'strain' },
  shear: { label: 'A shear mode', long: 1, plane: 'strain' },
  tap: { label: 'A push in the middle', long: 1, plane: 'strain' },
};

export const LOAD = 0.002;

/** Fills a field from f(x, y) -> [u, v]. */
function sample(grid, f) {
  const n = nodes(grid);
  const out = new Float64Array(2 * n);
  for (let c = 0; c < n; c++) {
    [out[c], out[n + c]] = f((c % (grid.nx + 1)) * grid.h, Math.floor(c / (grid.nx + 1)) * grid.h);
  }
  return out;
}

export function problem(config, cells = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, poisson, show } = c;
  const { still, long, plane } = CASES[initial];
  // `cells` is across the depth.
  const grid = { nx: long * cells, ny: cells, h: 1 / cells };
  const { h, nx, ny } = grid;
  const n = nodes(grid);
  const solid = material(1, poisson, plane);
  const K = elementStiffness(solid, h, scheme);
  const speed = speeds(solid);

  // A beam is held at its left end; the known square all round; in the box the
  // walls only stop what would go through them.
  const held = sample(grid, (x, y) => {
    const [left, right] = [x < h / 2, x > long - h / 2];
    const [bottom, top] = [y < h / 2, y > 1 - h / 2];
    if (initial === 'beam') return [left, left];
    if (initial === 'known') return [left || right || bottom || top, left || right || bottom || top];
    return [left || right, bottom || top];
  });

  let start = new Float64Array(2 * n);
  let load = null;
  let reference;
  let dt = 1;
  if (initial === 'beam') {
    // The load is spread over the end face, downwards.
    load = sample(grid, (x, y) => [0, x > long - h / 2 ? -LOAD * h * (y < h / 2 || y > 1 - h / 2 ? 0.5 : 1) : 0]);
    const beam = cantilever({ L: long, P: LOAD, young: 1, poisson });
    const theory = sample(grid, (x, y) => [(y - 0.5) * beam.lean(x), -beam.sag(x)]);
    reference = () => theory;
  } else if (initial === 'known') {
    const exact = manufactured(solid);
    const mass = lumpedMass(grid);
    load = sample(grid, exact.f).map((v, i) => v * mass[i % n]);
    const answer = sample(grid, exact.u);
    reference = () => answer;
  } else if (initial === 'tap') {
    start = sample(grid, (x, y) => [0, 0.04 * Math.exp(-((x - 0.5) ** 2 + (y - 0.5) ** 2) / 0.006)]).map((v, i) => (held[i] ? 0 : v));
    // No formula: the same with a quarter of the step.
    const fine = (c.courant * h) / speed.p / 4;
    const next = leapfrog(grid, K, held, fine);
    let state = start;
    let now = 0;
    reference = (t) => {
      const count = Math.round((t - now) / fine);
      for (let i = 0; i < count; i++) state = next(state);
      now = t;
      return state;
    };
  } else {
    const kind = initial === 'squeeze' ? 'p' : 's';
    const mode = boxMode(kind, [1, 2], speed[kind]);
    const size = 0.04;
    const at = (t) => sample(grid, (x, y) => mode(x, y, t).map((v) => size * v));
    start = at(0);
    reference = at;
  }
  if (!still) dt = (c.courant * h) / speed.p;

  // How far the drawing exaggerates the movement.
  const stretch = initial === 'known' ? 0.08 : 1;
  const view = (field) => {
    const { ux, vy, uy, vx } = strains(grid, field);
    return ux.map((_, i) => {
      if (show === 'volume') return ux[i] + vy[i];
      if (show === 'rotation') return vx[i] - uy[i];
      // Von Mises: the part of the stress that changes shape. A thick body is
      // also stressed across the plane, to keep it from moving that way.
      const zz = plane === 'strain' ? solid.lambda * (ux[i] + vy[i]) : 0;
      const xx = (solid.lambda + 2 * solid.mu) * ux[i] + solid.lambda * vy[i];
      const yy = (solid.lambda + 2 * solid.mu) * vy[i] + solid.lambda * ux[i];
      const xy = solid.mu * (uy[i] + vx[i]);
      return Math.sqrt(((xx - yy) ** 2 + (yy - zz) ** 2 + (zz - xx) ** 2) / 2 + 3 * xy * xy);
    });
  };
  const rest = sample(grid, (x, y) => [x, y]);
  return {
    dx: h,
    dt,
    start,
    stable: still || c.courant <= 0.9,
    stationary: still,
    stepper(k) {
      if (!still) return leapfrog(grid, K, held, k);
      const step = gradients(grid, K, load, held);
      return (u) => {
        const next = Float64Array.from(u);
        step(next);
        return next;
      };
    },
    reference,
    view,
    columns: nx + 1,
    mesh: (field) => ({
      x: rest.subarray(0, n).map((x, i) => x + stretch * field[i]),
      y: rest.subarray(n).map((y, i) => y + stretch * field[n + i]),
      box: initial === 'beam' ? [-0.1, 4.2, -0.9, 1.2] : [-0.1, 1.1, -0.1, 1.1],
    }),
    grid,
    measures(field) {
      // The sag of the middle of the free end.
      const tip = -field[n + (ny / 2) * (nx + 1) + nx];
      const out = { tip };
      if (still) {
        const force = apply(grid, K, field);
        out.residual = force.reduce((a, v, i) => (held[i] ? a : Math.max(a, Math.abs(load[i] - v))), 0) / load.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
      }
      return out;
    },
  };
}

/** The largest error on finer and finer grids, for the square with a known answer. */
export function study(config, grids = [8, 16, 32, 64]) {
  return eachGrid(grids, (n) => {
    const p = problem({ ...config, initial: 'known' }, n);
    const next = p.stepper(1);
    let u = p.start;
    let steps = 0;
    while (p.measures(u).residual > 1e-9) [u, steps] = [next(u), steps + 1];
    const error = p.reference(0).reduce((a, v, i) => Math.max(a, Math.abs(v - u[i])), 0);
    return { n, dx: p.dx, steps, error };
  });
}
