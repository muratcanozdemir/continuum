// u_tt = c^2 (u_xx + u_yy) on the unit square, edges held at zero (dirichlet)
// or free to move, with no slope (neumann).

import { solveImplicit } from '../stencil.mjs';
import { alongX, alongY, laplacian } from '../grid2d.mjs';

export const SCHEMES = ['leapfrog', 'implicit'];
export const BOUNDARIES = ['dirichlet', 'neumann'];

/** Leapfrog needs C = c dt / dx at most 1 / sqrt 2. */
export const isStable = (courant, scheme) => scheme === 'implicit' || courant <= Math.SQRT1_2 + 1e-9;

// ANCHOR: step
/**
 * The change d = next - 2u + previous. Leapfrog has d = C^2 D2 u. The implicit
 * scheme takes a quarter of the curvature from each side in time, factored into
 * one direction after the other so that only tridiagonal systems remain:
 *
 *   (1 - C^2 Dx / 4) (1 - C^2 Dy / 4) d = C^2 (Dx + Dy) u
 */
export function change(u, n, courant, scheme, boundary = 'dirichlet') {
  const k = courant * courant;
  let d = laplacian({ nx: n, ny: n, data: u }, 1, 1, boundary).data.map((v) => k * v);
  // Held edges do not move.
  if (boundary === 'dirichlet') for (let i = 0; i <= n; i++) d[i] = d[n * (n + 1) + i] = d[i * (n + 1)] = d[i * (n + 1) + n] = 0;
  if (scheme === 'implicit') {
    const solve = (line) => solveImplicit(line, k / 4, boundary);
    d = alongY(alongX({ nx: n, ny: n, data: d }, solve), solve).data;
  }
  return d;
}
// ANCHOR_END: step

export function stepper(start, n, courant, scheme, boundary) {
  let previous = null;
  return (u) => {
    const d = change(u, n, courant, scheme, boundary);
    // At rest at the start, the first step is half the change.
    const next = previous === null ? u.map((v, i) => v + d[i] / 2) : u.map((v, i) => 2 * v - previous[i] + d[i]);
    previous = u;
    return next;
  };
}

