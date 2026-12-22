// The method of characteristics, for u_t + a u_x = 0: u does not change along
// the paths dx/dt = a, so to find it here and now, follow the path back.

// ANCHOR: trace
/** Where the path through x at time t + dt was at time t, by the midpoint rule. */
export function foot(a, x, t, dt) {
  const middle = x - (dt / 2) * a(x, t + dt);
  return x - dt * a(middle, t + dt / 2);
}
// ANCHOR_END: trace

// ANCHOR: interpolate
/** A ring of values at x, in grid units, from the 2 or the 4 nearest nodes. */
export const INTERPOLATE = {
  linear(u, x) {
    const i = Math.floor(x);
    const s = x - i;
    const at = (k) => u[(((i + k) % u.length) + u.length) % u.length];
    return (1 - s) * at(0) + s * at(1);
  },
  cubic(u, x) {
    const i = Math.floor(x);
    const s = x - i;
    const at = (k) => u[(((i + k) % u.length) + u.length) % u.length];
    return (
      (-s * (s - 1) * (s - 2) * at(-1)) / 6 +
      ((s + 1) * (s - 1) * (s - 2) * at(0)) / 2 -
      ((s + 1) * s * (s - 2) * at(1)) / 2 +
      ((s + 1) * s * (s - 1) * at(2)) / 6
    );
  },
};
// ANCHOR_END: interpolate

// ANCHOR: semi-lagrangian
/**
 * One step on n nodes around a ring of the given length: each node takes the
 * value at the foot of its path. No step is too long to be stable.
 */
export function semiLagrangian(a, { length, order = 'cubic' }) {
  return (u, t, dt) => {
    const dx = length / u.length;
    return Float64Array.from(u, (_, i) => INTERPOLATE[order](u, foot(a, i * dx, t, dt) / dx));
  };
}
// ANCHOR_END: semi-lagrangian

// ANCHOR: burgers
/**
 * u_t + u u_x = 0, where each path carries its own speed: u = u0(x - u t),
 * solved for u by bisection. It holds until paths first cross.
 */
export function beforeTheShock(u0, x, t, low = -10, high = 10) {
  for (let i = 0; i < 60; i++) {
    const u = (low + high) / 2;
    if (u > u0(x - u * t)) high = u;
    else low = u;
  }
  return (low + high) / 2;
}
// ANCHOR_END: burgers

/**
 * The largest error on finer and finer rings for u_t + sin(x) u_x = 0, whose
 * paths are known: tan(x0 / 2) = tan(x / 2) exp(-t).
 */
export function study(order, grids = [32, 64, 128, 256, 512]) {
  const length = 2 * Math.PI;
  const start = (x) => Math.exp(Math.cos(x - 2));
  const time = 1;
  const step = semiLagrangian(Math.sin, { length, order });
  return grids.map((n) => {
    const dx = length / n;
    const steps = Math.ceil(time / (2 * dx));
    let u = Float64Array.from({ length: n }, (_, i) => start(i * dx));
    for (let k = 0; k < steps; k++) u = step(u, (k * time) / steps, time / steps);
    const error = u.reduce((worst, v, i) => {
      const x0 = 2 * Math.atan(Math.tan((i * dx) / 2) * Math.exp(-time));
      return Math.max(worst, Math.abs(v - start(x0)));
    }, 0);
    return { n, dx, steps, error };
  });
}
