// How far apart two states are, and how fast that falls with the grid.

// ANCHOR: norms
/** The largest absolute difference between two states. */
export function maxError(a, b) {
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
  return worst;
}

/** The integral of the absolute difference between two states (trapezoidal rule). */
export function l1Error(a, b, length) {
  const n = a.length - 1;
  let sum = (Math.abs(a[0] - b[0]) + Math.abs(a[n] - b[n])) / 2;
  for (let i = 1; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return (sum * length) / n;
}
// ANCHOR_END: norms

/** The grids that convergence is measured on. */
export const GRIDS = [16, 32, 64, 128, 256];

// ANCHOR: order
/**
 * The observed order, from the two finest grids. Coarse grids are left out
 * because there the space and time errors have not yet separated.
 */
export function observedOrder(rows) {
  const [coarse, fine] = rows.slice(-2);
  return Math.log(coarse.error / fine.error) / Math.log(coarse.dx / fine.dx);
}
// ANCHOR_END: order
