// Linear-time solvers for the systems that implicit schemes lead to.

// ANCHOR: thomas
/** Solves a tridiagonal system (Thomas algorithm). lower[0] and upper[n-1] are ignored. */
export function solveTridiagonal(lower, diag, upper, rhs) {
  const n = rhs.length;
  const c = new Float64Array(n);
  const x = new Float64Array(n);
  let pivot = diag[0];
  x[0] = rhs[0] / pivot;
  for (let i = 1; i < n; i++) {
    c[i - 1] = upper[i - 1] / pivot;
    pivot = diag[i] - lower[i] * c[i - 1];
    x[i] = (rhs[i] - lower[i] * x[i - 1]) / pivot;
  }
  for (let i = n - 2; i >= 0; i--) x[i] -= c[i] * x[i + 1];
  return x;
}
// ANCHOR_END: thomas

// ANCHOR: cyclic
/**
 * Solves a tridiagonal system whose two corners are both `corner`, as periodic
 * boundaries give, with the Sherman-Morrison formula.
 */
export function solveCyclic(lower, diag, upper, corner, rhs) {
  const n = rhs.length;
  const gamma = -diag[0];
  const d = Float64Array.from(diag);
  d[0] -= gamma;
  d[n - 1] -= (corner * corner) / gamma;
  const u = new Float64Array(n);
  u[0] = gamma;
  u[n - 1] = corner;
  const y = solveTridiagonal(lower, d, upper, rhs);
  const z = solveTridiagonal(lower, d, upper, u);
  const v = corner / gamma;
  const factor = (y[0] + v * y[n - 1]) / (1 + z[0] + v * z[n - 1]);
  return y.map((value, i) => value - factor * z[i]);
}
// ANCHOR_END: cyclic
