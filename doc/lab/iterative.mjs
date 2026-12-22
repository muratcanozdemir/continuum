// Solving -(u_xx + u_yy) = f on a square grid of spacing h with the sides held
// at what u has there. u and f are fields of grid2d; u is changed in place.

import { field } from './grid2d.mjs';

/** f + (u_xx + u_yy): what the equation still lacks at each inner node. */
export function residual(u, f, h) {
  const out = field(u.nx, u.ny);
  const w = u.nx + 1;
  for (let j = 1; j < u.ny; j++) {
    for (let i = 1; i < u.nx; i++) {
      const c = j * w + i;
      out.data[c] = f.data[c] + (u.data[c - 1] + u.data[c + 1] + u.data[c - w] + u.data[c + w] - 4 * u.data[c]) / (h * h);
    }
  }
  return out;
}

// ANCHOR: relax
/** One sweep of successive over-relaxation, the two colours of a chequerboard in turn. */
export function relax(u, f, h, omega = 1) {
  const w = u.nx + 1;
  const d = u.data;
  for (const colour of [0, 1]) {
    for (let j = 1; j < u.ny; j++) {
      for (let i = 1 + ((j + 1 + colour) % 2); i < u.nx; i += 2) {
        const c = j * w + i;
        const fitted = (d[c - 1] + d[c + 1] + d[c - w] + d[c + w] + h * h * f.data[c]) / 4;
        d[c] += omega * (fitted - d[c]);
      }
    }
  }
}

/** The omega that converges fastest on a square of n cells a side. */
export const bestOmega = (n) => 2 / (1 + Math.sin(Math.PI / n));
// ANCHOR_END: relax

// ANCHOR: cg
/** Conjugate gradients, until the residual is below tolerance. Returns the iterations taken. */
export function conjugateGradient(u, f, h, tolerance = 1e-10, limit = u.data.length) {
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const zero = field(u.nx, u.ny);
  const r = residual(u, f, h).data;
  const p = field(u.nx, u.ny);
  p.data.set(r);
  let size = dot(r, r);
  let k = 0;
  for (; k < limit && Math.sqrt(size) > tolerance; k++) {
    // The matrix times p: minus the Laplacian of p.
    const q = residual(p, zero, h).data.map((v) => -v);
    const step = size / dot(p.data, q);
    for (let i = 0; i < r.length; i++) {
      u.data[i] += step * p.data[i];
      r[i] -= step * q[i];
    }
    const next = dot(r, r);
    for (let i = 0; i < r.length; i++) p.data[i] = r[i] + (next / size) * p.data[i];
    size = next;
  }
  return k;
}
// ANCHOR_END: cg

/** Each coarse node takes a weighted mean of the nine fine nodes about it. */
function restrict(fine) {
  const out = field(fine.nx / 2, fine.ny / 2);
  const w = fine.nx + 1;
  for (let j = 1; j < out.ny; j++) {
    for (let i = 1; i < out.nx; i++) {
      const c = 2 * j * w + 2 * i;
      const d = fine.data;
      out.data[j * (out.nx + 1) + i] =
        (4 * d[c] + 2 * (d[c - 1] + d[c + 1] + d[c - w] + d[c + w]) + d[c - w - 1] + d[c - w + 1] + d[c + w - 1] + d[c + w + 1]) / 16;
    }
  }
  return out;
}

/** Adds the coarse correction, interpolated, to the fine field. */
function prolong(coarse, fine) {
  const w = coarse.nx + 1;
  for (let j = 1; j < fine.ny; j++) {
    for (let i = 1; i < fine.nx; i++) {
      const [a, b] = [Math.floor(i / 2), Math.floor(j / 2)];
      const [x, y] = [i % 2, j % 2];
      const at = (p, q) => coarse.data[q * w + p];
      fine.data[j * (fine.nx + 1) + i] += (at(a, b) + at(a + x, b) + at(a, b + y) + at(a + x, b + y)) / 4;
    }
  }
}

// ANCHOR: multigrid
/** One V-cycle. The number of cells a side must be a power of two. */
export function multigrid(u, f, h) {
  if (u.nx <= 2) {
    relax(u, f, h);
    return;
  }
  relax(u, f, h);
  relax(u, f, h);
  const coarse = field(u.nx / 2, u.ny / 2);
  multigrid(coarse, restrict(residual(u, f, h)), 2 * h);
  prolong(coarse, u);
  relax(u, f, h);
  relax(u, f, h);
}
// ANCHOR_END: multigrid
