// Maxwell's equations for waves with E upright out of the plane, on Yee's grid:
//
//   Hx_t = -Ez_y     Hy_t = Ez_x     eps Ez_t = Hy_x - Hx_y
//
// A grid is { n, eps, metal, periodic } over the unit square: eps and metal at
// the (n+1)^2 nodes. Ez sits on nodes, Hx half a cell above them and Hy half a
// cell to the right. The sides are metal, or top and bottom wrap round.

/** A state is Ez, then Hx, then Hy. */
export function split(n, state) {
  const e = (n + 1) ** 2;
  const h = (n + 1) * n;
  return [state.subarray(0, e), state.subarray(e, e + h), state.subarray(e + h)];
}

export const size = (n) => (n + 1) ** 2 + 2 * n * (n + 1);

// ANCHOR: magnetic
/** Faraday: H changes by the curl of E, C = dt / h. */
export function magnetic(n, ez, hx, hy, C) {
  const w = n + 1;
  for (let j = 0; j < n; j++) for (let i = 0; i <= n; i++) hx[j * w + i] -= C * (ez[(j + 1) * w + i] - ez[j * w + i]);
  for (let j = 0; j <= n; j++) for (let i = 0; i < n; i++) hy[j * n + i] += C * (ez[j * w + i + 1] - ez[j * w + i]);
}
// ANCHOR_END: magnetic

// ANCHOR: electric
/** Ampere: E changes by the curl of H, slower where eps is large. Zero in metal. */
export function electric({ n, eps, metal, periodic }, ez, hx, hy, C) {
  const w = n + 1;
  for (let j = 0; j <= n; j++) {
    // With the top and bottom joined, row n is row 0 again.
    const edge = j === 0 || j === n;
    if (edge && !periodic) continue;
    const here = j % n;
    const below = (j + n - 1) % n;
    for (let i = 1; i < n; i++) {
      const c = j * w + i;
      if (metal[c]) continue;
      const curl = hy[here * n + i] - hy[here * n + i - 1] - (hx[here * w + i] - hx[below * w + i]);
      ez[c] += (C / eps[c]) * curl;
    }
  }
}
// ANCHOR_END: electric

/** One time step: H from half a step behind to half a step ahead, then E. */
export function step(grid, state, C) {
  const next = Float64Array.from(state);
  const [ez, hx, hy] = split(grid.n, next);
  magnetic(grid.n, ez, hx, hy, C);
  electric(grid, ez, hx, hy, C);
  return next;
}

/** The largest div H at the middles of the cells around the inner nodes. */
export function divergence(n, state) {
  const [, hx, hy] = split(n, state);
  let worst = 0;
  // div H lives between the nodes, at (i + 1/2, j + 1/2).
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const out = hx[j * (n + 1) + i + 1] - hx[j * (n + 1) + i] + hy[(j + 1) * n + i] - hy[j * n + i];
      worst = Math.max(worst, Math.abs(out) * n);
    }
  }
  return worst;
}

// ANCHOR: energy
/**
 * eps E^2 + H^2, halved and summed. H is known half a step either side of E, and
 * taking one of each makes the sum exactly constant.
 */
export function energy(grid, state, C) {
  const { n, eps, periodic } = grid;
  const [ez, hx, hy] = split(n, state);
  const ahead = Float64Array.from(state);
  magnetic(n, ...split(n, ahead), C);
  const [, gx, gy] = split(n, ahead);
  let sum = 0;
  // Joined rows are counted once.
  const rows = periodic ? n : n + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i <= n; i++) sum += eps[j * (n + 1) + i] * ez[j * (n + 1) + i] ** 2;
  for (let c = 0; c < hx.length; c++) sum += hx[c] * gx[c];
  for (let c = 0; c < rows * n; c++) sum += hy[c] * gy[c];
  return sum / (2 * n * n);
}
// ANCHOR_END: energy
