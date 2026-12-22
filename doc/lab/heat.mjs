// Finite differences for u_t = alpha u_xx on 0 <= x <= length.
//
// The grid has n intervals and n+1 nodes. A state is a Float64Array of n+1
// values. With periodic boundaries the last node is a copy of the first.

export const SCHEMES = { ftcs: 0, 'crank-nicolson': 0.5, 'backward-euler': 1 };
export const BOUNDARIES = ['dirichlet', 'neumann', 'periodic'];

// ANCHOR: stability
/** The largest r = alpha dt / dx^2 at which the scheme cannot blow up. */
export function stabilityLimit(theta) {
  return theta < 0.5 ? 1 / (2 * (1 - 2 * theta)) : Infinity;
}
// ANCHOR_END: stability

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

/** Returns a copy of the state with the boundary condition applied. */
export function applyBoundary(state, boundary, left = 0, right = 0) {
  const u = Float64Array.from(state);
  const n = u.length - 1;
  if (boundary === 'dirichlet') {
    u[0] = left;
    u[n] = right;
  } else if (boundary === 'periodic') {
    u[n] = u[0];
  }
  return u;
}

// ANCHOR: laplacian
/**
 * The second difference u[i-1] - 2u[i] + u[i+1] at node i. An insulated end
 * mirrors its neighbour (no flux); a periodic end wraps round; a fixed end
 * never changes.
 */
function secondDifference(u, i, boundary) {
  const n = u.length - 1;
  if (i > 0 && i < n) return u[i - 1] - 2 * u[i] + u[i + 1];
  if (boundary === 'neumann') return 2 * (u[i === 0 ? 1 : n - 1] - u[i]);
  if (boundary === 'periodic') return u[n - 1] - 2 * u[0] + u[1];
  return 0;
}
// ANCHOR_END: laplacian

// ANCHOR: step
/**
 * Advances the state by one time step of the theta method:
 *
 *   u' - theta r D2 u' = u + (1 - theta) r D2 u
 *
 * theta 0 is explicit (FTCS), 1/2 is Crank-Nicolson, 1 is backward Euler.
 */
export function step(u, r, theta, boundary) {
  const n = u.length - 1;
  const rhs = Float64Array.from(u, (value, i) => value + (1 - theta) * r * secondDifference(u, i, boundary));
  if (theta === 0) {
    if (boundary === 'periodic') rhs[n] = rhs[0];
    return rhs;
  }
  const size = boundary === 'periodic' ? n : n + 1;
  const lower = new Float64Array(size).fill(-theta * r);
  const upper = new Float64Array(size).fill(-theta * r);
  const diag = new Float64Array(size).fill(1 + 2 * theta * r);
  if (boundary === 'periodic') {
    const x = solveCyclic(lower, diag, upper, -theta * r, rhs.subarray(0, n));
    const next = new Float64Array(n + 1);
    next.set(x);
    next[n] = x[0];
    return next;
  }
  if (boundary === 'neumann') {
    upper[0] *= 2;
    lower[n] *= 2;
  } else {
    diag[0] = diag[n] = 1;
    upper[0] = lower[n] = 0;
  }
  return solveTridiagonal(lower, diag, upper, rhs);
}
// ANCHOR_END: step

/** The integral of u over the rod (trapezoidal rule): the heat it holds. */
export function totalHeat(u, length) {
  const n = u.length - 1;
  let sum = (u[0] + u[n]) / 2;
  for (let i = 1; i < n; i++) sum += u[i];
  return (sum * length) / n;
}

/** The largest absolute difference between two states. */
export function maxError(a, b) {
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
  return worst;
}
