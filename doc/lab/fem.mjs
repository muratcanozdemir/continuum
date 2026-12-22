// Finite elements in one dimension: -(a u')' = f on [0, length] with u given at
// both ends, using hat functions on any nodes.

import { solveTridiagonal } from './tridiagonal.mjs';

// The two points of Gauss on [0, 1], exact for cubics.
const GAUSS = [0.5 - Math.sqrt(3) / 6, 0.5 + Math.sqrt(3) / 6];

// ANCHOR: assemble
/**
 * Solves for u at the nodes. Each element adds its stiffness, the integral of a
 * times the product of the slopes of its two hats, and its load, the integral
 * of f times each hat.
 */
export function solve(nodes, { a = () => 1, f = () => 0, left = 0, right = 0 }) {
  const n = nodes.length - 1;
  const lower = new Float64Array(n + 1);
  const diag = new Float64Array(n + 1);
  const upper = new Float64Array(n + 1);
  const load = new Float64Array(n + 1);
  for (let e = 0; e < n; e++) {
    const [x0, h] = [nodes[e], nodes[e + 1] - nodes[e]];
    let stiffness = 0;
    for (const s of GAUSS) {
      const x = x0 + s * h;
      stiffness += a(x) / (2 * h);
      load[e] += (f(x) * (1 - s) * h) / 2;
      load[e + 1] += (f(x) * s * h) / 2;
    }
    diag[e] += stiffness;
    diag[e + 1] += stiffness;
    upper[e] = lower[e + 1] = -stiffness;
  }
  diag[0] = diag[n] = 1;
  upper[0] = lower[n] = 0;
  load[0] = left;
  load[n] = right;
  return solveTridiagonal(lower, diag, upper, load);
}
// ANCHOR_END: assemble
