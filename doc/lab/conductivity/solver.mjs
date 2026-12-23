// Finding the conductivity a(x) in -(a u')' = 1 on 0 <= x <= 1 from the
// temperature u, with u(0) = 0 and u(1) given. a is constant on each of n equal
// elements and u is read at the n - 1 nodes between them. The unknown is
// m = ln a, which keeps a positive. Each experiment is one value of u(1).

import { solveTridiagonal } from '../tridiagonal.mjs';
import { differences, leastSquares, multiply, norm } from '../inverse.mjs';

// ANCHOR: forward
/** The finite element equations at the inner nodes, for a right hand side. */
function solveStiffness(a, rhs) {
  const n = a.length;
  const diag = Float64Array.from(rhs, (_, i) => (a[i] + a[i + 1]) * n);
  const off = (shift) => Float64Array.from(rhs, (_, i) => -a[i + shift] * n);
  return solveTridiagonal(off(0), diag, off(1), rhs);
}

/** u at all the nodes, for the conductivity exp(m) and u(1) = right. */
export function temperature(m, right) {
  const n = m.length;
  const a = m.map(Math.exp);
  const load = new Float64Array(n - 1).fill(1 / n);
  load[n - 2] += a[n - 1] * n * right;
  const u = new Float64Array(n + 1);
  u.set(solveStiffness(a, load), 1);
  u[n] = right;
  return u;
}
// ANCHOR_END: forward

// ANCHOR: adjoint
/**
 * How sum of r[i] u[i] over the inner nodes changes with each m[e]. Solve the
 * same equations once with r on the right, giving w; then the change is
 * -a[e] n (w[e+1] - w[e]) (u[e+1] - u[e]). One solve serves every element.
 */
export function adjoint(m, u, r) {
  const n = m.length;
  const a = m.map(Math.exp);
  const w = new Float64Array(n + 1);
  w.set(solveStiffness(a, r), 1);
  return Float64Array.from(m, (_, e) => -a[e] * n * (w[e + 1] - w[e]) * (u[e + 1] - u[e]));
}

/** What the model gets wrong, over all experiments: u(m) minus the readings. */
export function residual(m, data) {
  return Float64Array.from(data.flatMap(({ right, readings }) => [...temperature(m, right).slice(1, -1)].map((v, i) => v - readings[i])));
}

/** How each reading changes with each m[e]: an adjoint solve for each reading. */
export function jacobian(m, data) {
  return data.flatMap(({ right, readings }) => {
    const u = temperature(m, right);
    return Array.from(readings, (_, k) => adjoint(m, u, Float64Array.from(readings, (__, i) => (i === k ? 1 : 0))));
  });
}
// ANCHOR_END: adjoint

const BARE = 1e-12;

// ANCHOR: newton
/**
 * Gauss-Newton and Levenberg-Marquardt, for the m least in
 * |u(m) - readings|^2 + lambda^2 |D m|^2, D taking the differences of
 * neighbours. Each pass treats u as linear in m and solves that least squares
 * problem for the step. Gauss-Newton takes the whole step. Marquardt adds
 * mu |step|^2, takes the step only if it helps, and eases or tightens mu
 * accordingly. Stops once the misfit is down to `target`.
 */
export function fit(data, n, { lambda = 0, damped = true, target = 0, passes = 30 } = {}) {
  const D = differences(n, 1);
  const penalty = (m) => multiply(D, m).map((v) => lambda * v);
  const cost = (m) => norm(residual(m, data)) ** 2 + norm(penalty(m)) ** 2;
  let m = new Float64Array(n);
  let mu = 1e-4;
  let taken = 0;
  for (; taken < passes && norm(residual(m, data)) > target; taken++) {
    const r = residual(m, data);
    const rows = jacobian(m, data);
    const rhs = [...r].map((v) => -v);
    if (lambda > 0) {
      rows.push(...D.map((row) => row.map((v) => lambda * v)));
      rhs.push(...penalty(m).map((v) => -v));
    }
    // There are fewer readings than unknowns in one experiment, so Gauss-Newton
    // needs a trace of damping for its step to be determined at all.
    const damping = Math.sqrt(damped ? mu : BARE);
    rows.push(...Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (__, j) => (i === j ? damping : 0))));
    rhs.push(...new Array(n).fill(0));
    const step = leastSquares(rows, rhs);
    const next = m.map((v, i) => v + step[i]);
    if (!damped) {
      // Once a has overflowed there is nothing to go on from.
      if (!Number.isFinite(cost(next))) break;
      m = next;
    }
    else if (cost(next) < cost(m)) {
      const gain = 1 - cost(next) / cost(m);
      m = next;
      mu /= 3;
      // Settled: further passes would change nothing that shows.
      if (gain < 1e-4 && lambda > 0) break;
    } else mu *= 8;
  }
  return { m, passes: taken };
}
// ANCHOR_END: newton

// ANCHOR: divide
/**
 * The way that needs no iteration. Integrating the equation once, a u' = c - x,
 * so a = (c - x) / u', with u' from differences of the readings. At x = c the
 * slope is zero: that is where u is greatest, found from a parabola through the
 * highest node and its neighbours.
 */
export function divide({ right, readings }) {
  const u = Float64Array.of(0, ...readings, right);
  const n = u.length - 1;
  let top = 1;
  for (let i = 2; i < n; i++) if (u[i] > u[top]) top = i;
  const [before, at, after] = [u[top - 1], u[top], u[top + 1]];
  const c = (top + (before - after) / (2 * (before - 2 * at + after))) / n;
  return Float64Array.from({ length: n }, (_, e) => (c - (e + 0.5) / n) / ((u[e + 1] - u[e]) * n));
}
// ANCHOR_END: divide

// ANCHOR: hearing
/**
 * How much the readings of all the experiments hear of each element: the size
 * of each column of the Jacobian, as a fraction of the largest.
 */
export function hearing(m, data) {
  const rows = jacobian(m, data);
  const sizes = Float64Array.from(m, (_, e) => norm(rows.map((row) => row[e])));
  const most = Math.max(...sizes);
  return sizes.map((size) => size / most);
}
// ANCHOR_END: hearing
