// Equations without time, -(u_xx + u_yy) = f on the unit square with u given on
// its edges, solved by iteration: one step of a run is one sweep over the grid.

import { field } from './grid2d.mjs';
import { multigrid, relax, bestOmega, residual } from './iterative.mjs';

// ANCHOR: jacobi
/** Every node at once takes the value that fits its old neighbours. */
export function jacobi(u, f, h) {
  const w = u.nx + 1;
  const old = Float64Array.from(u.data);
  for (let j = 1; j < u.ny; j++) {
    for (let i = 1; i < u.nx; i++) {
      const c = j * w + i;
      u.data[c] = (old[c - 1] + old[c + 1] + old[c - w] + old[c + w] + h * h * f.data[c]) / 4;
    }
  }
}
// ANCHOR_END: jacobi

/** Conjugate gradients one iteration at a time: it remembers its direction. */
function conjugate(f, h) {
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const zero = field(f.nx, f.ny);
  const p = field(f.nx, f.ny);
  let r = null;
  let size = 0;
  return (u) => {
    if (r === null) {
      r = residual(u, f, h).data;
      p.data.set(r);
      size = dot(r, r);
    }
    if (size < 1e-24) return;
    const q = residual(p, zero, h).data.map((v) => -v);
    const step = size / dot(p.data, q);
    for (let i = 0; i < r.length; i++) {
      u.data[i] += step * p.data[i];
      r[i] -= step * q[i];
    }
    const next = dot(r, r);
    for (let i = 0; i < r.length; i++) p.data[i] = r[i] + (next / size) * p.data[i];
    size = next;
  };
}

/** For each method, a function of (f, h) giving a sweep that changes u in place. */
export const METHODS = {
  jacobi: (f, h) => (u) => jacobi(u, f, h),
  'gauss-seidel': (f, h) => (u) => relax(u, f, h),
  sor: (f, h) => (u) => relax(u, f, h, bestOmega(f.nx)),
  cg: conjugate,
  multigrid: (f, h) => (u) => multigrid(u, f, h),
};

/**
 * A problem for problem.mjs. `values` has at its edge nodes what u is held at,
 * `source` is f at the nodes, and `exact` the answer at the nodes.
 */
export function stationary({ n, method, values, source, exact }) {
  const h = 1 / n;
  const f = { nx: n, ny: n, data: source };
  const start = values.map((v, k) => {
    const [i, j] = [k % (n + 1), Math.floor(k / (n + 1))];
    return i === 0 || j === 0 || i === n || j === n ? v : 0;
  });
  return {
    dx: h,
    dt: 1,
    start,
    stable: true,
    stationary: true,
    stepper() {
      const sweep = METHODS[method](f, h);
      return (data) => {
        const u = { nx: n, ny: n, data: Float64Array.from(data) };
        sweep(u);
        return u.data;
      };
    },
    reference: () => exact,
    measures: (data) => ({ residual: residual({ nx: n, ny: n, data }, f, h).data.reduce((a, v) => Math.max(a, Math.abs(v)), 0) }),
  };
}

export const METHOD_CHOICES = [
  ['gauss-seidel', 'Gauss-Seidel'],
  ['jacobi', 'Jacobi'],
  ['sor', 'Over-relaxation (SOR)'],
  ['cg', 'Conjugate gradients'],
  ['multigrid', 'Multigrid'],
];
