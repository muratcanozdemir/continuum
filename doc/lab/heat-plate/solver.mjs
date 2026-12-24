// u_t = alpha (u_xx + u_yy) on a square, edges held (dirichlet) or insulated
// (neumann). r = alpha dt / dx^2 is all that the schemes need to know.

import { adiStep, laplacian } from '../grid2d.mjs';

export const SCHEMES = ['explicit', 'adi'];
export const BOUNDARIES = ['dirichlet', 'neumann'];

/** The explicit scheme needs r at most 1/4: half the limit on a line. */
export const isStable = (r, scheme) => scheme === 'adi' || r <= 0.25 + 1e-9;

// ANCHOR: step
/** One step of the n by n grid of temperatures u. */
export function step(u, n, r, scheme, boundary) {
  const grid = { nx: n, ny: n, data: u };
  if (scheme === 'adi') return adiStep(grid, r, r, boundary).data;
  const d = laplacian(grid, 1, 1, boundary).data;
  return u.map((v, k) => {
    const [i, j] = [k % (n + 1), Math.floor(k / (n + 1))];
    const held = boundary === 'dirichlet' && (i === 0 || j === 0 || i === n || j === n);
    return held ? v : v + r * d[k];
  });
}
// ANCHOR_END: step

/** The heat in the plate: the trapezoidal rule, which insulated edges keep. */
export function total(u, n) {
  const weight = (i) => (i === 0 || i === n ? 0.5 : 1);
  return u.reduce((sum, v, k) => sum + v * weight(k % (n + 1)) * weight(Math.floor(k / (n + 1))), 0) / (n * n);
}
