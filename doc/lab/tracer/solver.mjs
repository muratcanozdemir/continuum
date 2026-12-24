// u_t + a u_x + b u_y = 0 on the nodes of an n by n grid over the unit square,
// with a and b given. Where the flow does not wrap round, what comes in from
// outside is clean: zero.

import { INTERPOLATE } from '../characteristics.mjs';

export const SCHEMES = ['upwind', 'linear', 'cubic'];

/** Upwind needs (|a| + |b|) dt / dx at most 1; following paths needs nothing. */
export const isStable = (courant, scheme) => scheme !== 'upwind' || courant <= 1 + 1e-9;

/** u at node (i, j), wherever that is. */
function reader(u, n, periodic) {
  const wrap = (i) => ((i % n) + n) % n;
  if (periodic) return (i, j) => u[wrap(j) * (n + 1) + wrap(i)];
  return (i, j) => (i < 0 || j < 0 || i > n || j > n ? 0 : u[j * (n + 1) + i]);
}

// ANCHOR: upwind
/** Each difference is taken on the side that the flow comes from. */
export function upwind(u, n, velocity, t, dt, periodic) {
  const at = reader(u, n, periodic);
  return u.map((value, k) => {
    const [i, j] = [k % (n + 1), Math.floor(k / (n + 1))];
    const [a, b] = velocity(i / n, j / n, t);
    const alongX = a > 0 ? value - at(i - 1, j) : at(i + 1, j) - value;
    const alongY = b > 0 ? value - at(i, j - 1) : at(i, j + 1) - value;
    return value - dt * n * (a * alongX + b * alongY);
  });
}
// ANCHOR_END: upwind

// ANCHOR: paths
/**
 * Semi-Lagrangian: follow the path through each node back by the midpoint rule
 * and take what was there, between the nodes by the rule for a line, first
 * along x and then along y.
 */
export function alongPaths(u, n, velocity, t, dt, periodic, order) {
  const at = reader(u, n, periodic);
  const rule = INTERPOLATE[order];
  const row = new Float64Array(4);
  const column = new Float64Array(4);
  return u.map((_, k) => {
    const [x, y] = [(k % (n + 1)) / n, Math.floor(k / (n + 1)) / n];
    const [a, b] = velocity(x, y, t + dt);
    const [c, d] = velocity(x - (dt / 2) * a, y - (dt / 2) * b, t + dt / 2);
    const [p, q] = [(x - dt * c) * n, (y - dt * d) * n];
    const [i, j] = [Math.floor(p), Math.floor(q)];
    for (let s = 0; s < 4; s++) {
      for (let r = 0; r < 4; r++) row[r] = at(i + r - 1, j + s - 1);
      column[s] = rule(row, 1 + p - i);
    }
    return rule(column, 1 + q - j);
  });
}
// ANCHOR_END: paths

/** A state to the state dt later, keeping count of the time. */
export function stepper(n, velocity, dt, scheme, periodic) {
  let t = 0;
  return (u) => {
    const next = scheme === 'upwind' ? upwind(u, n, velocity, t, dt, periodic) : alongPaths(u, n, velocity, t, dt, periodic, scheme);
    t += dt;
    return next;
  };
}
