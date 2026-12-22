// The plate equation Lap Lap u = f on an n by n grid with u = 0 on the edges and
// either the slope (clamped) or the curvature (simply supported) zero there too.

import { apply as minusLaplacian, direct } from '../helmholtz/solver.mjs';

// ANCHOR: operator
/**
 * The 13-point operator. Past an edge the grid is mirrored: u(-h) = -u(h) when
 * simply supported, which makes it the five-point Laplacian applied twice, and
 * u(-h) = u(h) when clamped, which adds 2 / h^4 beside each edge.
 */
export function apply(u, n, edges) {
  const out = minusLaplacian(minusLaplacian(u, n, 0), n, 0);
  if (edges === 'clamped') {
    const w = n + 1;
    for (let j = 1; j < n; j++) {
      for (let i = 1; i < n; i++) {
        const beside = (i === 1) + (i === n - 1) + (j === 1) + (j === n - 1);
        out[j * w + i] += 2 * beside * n ** 4 * u[j * w + i];
      }
    }
  }
  return out;
}
// ANCHOR_END: operator

export function residual(u, f, n, edges) {
  const out = apply(u, n, edges).map((v, i) => f[i] - v);
  for (let i = 0; i <= n; i++) out[i] = out[n * (n + 1) + i] = out[i * (n + 1)] = out[i * (n + 1) + n] = 0;
  return out;
}

/** The diagonal of the operator at node (i, j). */
const diagonal = (i, j, n, edges) => {
  const beside = (i === 1) + (i === n - 1) + (j === 1) + (j === n - 1);
  return (20 + (edges === 'clamped' ? beside : -beside)) * n ** 4;
};

/** A Gauss-Seidel sweep over the 13 points. */
export function sweep(u, f, n, edges) {
  const w = n + 1;
  const inside = (i, j) => (i > 0 && i < n && j > 0 && j < n ? u[j * w + i] : 0);
  // The value two steps from (i, j), mirrored if it falls outside.
  const far = (i, j) => (i < 0 || i > n || j < 0 || j > n ? (edges === 'clamped' ? 1 : -1) * inside(i < 0 ? 1 : i > n ? n - 1 : i, j < 0 ? 1 : j > n ? n - 1 : j) : inside(i, j));
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const near = inside(i - 1, j) + inside(i + 1, j) + inside(i, j - 1) + inside(i, j + 1);
      const corner = inside(i - 1, j - 1) + inside(i + 1, j - 1) + inside(i - 1, j + 1) + inside(i + 1, j + 1);
      const two = far(i - 2, j) + far(i + 2, j) + far(i, j - 2) + far(i, j + 2);
      // Mirrored values of the node itself are already in the diagonal.
      const own = ((i === 1) + (i === n - 1) + (j === 1) + (j === n - 1)) * (edges === 'clamped' ? 1 : -1) * u[j * w + i];
      const rest = (-8 * near + 2 * corner + two - own) * n ** 4;
      u[j * w + i] = (f[j * w + i] - rest) / diagonal(i, j, n, edges);
    }
  }
}

// ANCHOR: cg
/**
 * Conjugate gradients. With `precondition` each residual is first solved as if
 * the plate were simply supported: two Poisson problems, done directly.
 */
export function gradients(f, n, edges, precondition) {
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const solve = precondition ? (r) => direct(direct(r, n, 0), n, 0) : (r) => r;
  const small = 1e-20 * dot(f, f);
  let r = null;
  let p;
  let size;
  return (u) => {
    if (r === null) {
      r = residual(u, f, n, edges);
      // A copy: unpreconditioned, solve(r) is r itself.
      p = Float64Array.from(solve(r));
      size = dot(r, p);
    }
    if (dot(r, r) <= small) return;
    const q = apply(p, n, edges);
    const step = size / dot(p, q);
    for (let i = 0; i < r.length; i++) {
      u[i] += step * p[i];
      r[i] -= step * q[i];
    }
    const z = solve(r);
    const next = dot(r, z);
    for (let i = 0; i < r.length; i++) p[i] = z[i] + (next / size) * p[i];
    size = next;
  };
}
// ANCHOR_END: cg
