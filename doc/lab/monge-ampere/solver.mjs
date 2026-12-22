// det D^2 u = u_xx u_yy - u_xy^2 = f on an n by n grid, with u given on the edges.
// `sign` is 1 for the convex solution and -1 for the concave one.

import { apply as minusLaplacian, direct } from '../helmholtz/solver.mjs';

/** The second differences u_xx, u_yy and u_xy at an inner node. */
function hessian(u, c, w, n) {
  const k = n * n;
  return [
    (u[c - 1] - 2 * u[c] + u[c + 1]) * k,
    (u[c - w] - 2 * u[c] + u[c + w]) * k,
    ((u[c + w + 1] - u[c + w - 1] - u[c - w + 1] + u[c - w - 1]) * k) / 4,
  ];
}

export function residual(u, f, n) {
  const out = new Float64Array(u.length);
  const w = n + 1;
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const c = j * w + i;
      const [xx, yy, xy] = hessian(u, c, w, n);
      out[c] = xx * yy - xy * xy - f[c];
    }
  }
  return out;
}

// ANCHOR: sweep
/**
 * The equation at a node is a quadratic in the value there. With a1, a2 the
 * means of the neighbours along x and along y, and a3, a4 those along the two
 * diagonals, its smaller root keeps u convex (Benamou, Froese and Oberman).
 */
export function sweep(u, f, n, sign = 1) {
  const w = n + 1;
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const c = j * w + i;
      const a1 = (u[c - 1] + u[c + 1]) / 2;
      const a2 = (u[c - w] + u[c + w]) / 2;
      const a3 = (u[c - w - 1] + u[c + w + 1]) / 2;
      const a4 = (u[c - w + 1] + u[c + w - 1]) / 2;
      u[c] = (a1 + a2 - sign * Math.sqrt((a1 - a2) ** 2 + (a3 - a4) ** 2 / 4 + f[c] / n ** 4)) / 2;
    }
  }
}
// ANCHOR_END: sweep

// ANCHOR: poisson
/**
 * Lap u = sqrt(u_xx^2 + u_yy^2 + 2 u_xy^2 + 2 f) holds exactly where det D^2 u = f,
 * so take the right side from the last u and solve a Poisson problem for the next.
 */
export function poissonStep(u, f, n, sign = 1) {
  const w = n + 1;
  const edges = u.map((v, k) => (k % w === 0 || k % w === n || k < w || k >= n * w ? v : 0));
  const rhs = minusLaplacian(edges, n, 0).map((v) => -v);
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const c = j * w + i;
      const [xx, yy, xy] = hessian(u, c, w, n);
      rhs[c] -= sign * Math.sqrt(xx * xx + yy * yy + 2 * xy * xy + 2 * f[c]);
    }
  }
  direct(rhs, n, 0).forEach((v, k) => (u[k] = edges[k] + v));
}
// ANCHOR_END: poisson
