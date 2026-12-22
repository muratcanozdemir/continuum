// Finite differences for u_t + a u_x = 0 on 0 <= x <= length.
//
// The grid has n intervals and n+1 nodes. The Courant number nu = a dt / dx
// carries the sign of the velocity. With periodic boundaries the last node is a
// copy of the first; otherwise the end the flow comes from is held at a given
// value, and the other end lets it out.

export const SCHEMES = ['upwind', 'lax-friedrichs', 'lax-wendroff', 'ftcs'];
export const BOUNDARIES = ['periodic', 'inflow'];

// ANCHOR: stability
/** The largest |nu| at which the scheme cannot blow up: none for FTCS. */
export function stabilityLimit(scheme) {
  return scheme === 'ftcs' ? 0 : 1;
}
// ANCHOR_END: stability

// ANCHOR: schemes
/** The new value of a node from itself and its left and right neighbours. */
const UPDATE = {
  upwind: (l, u, r, nu) => (nu > 0 ? u - nu * (u - l) : u - nu * (r - u)),
  'lax-friedrichs': (l, u, r, nu) => (l + r) / 2 - (nu / 2) * (r - l),
  'lax-wendroff': (l, u, r, nu) => u - (nu / 2) * (r - l) + ((nu * nu) / 2) * (r - 2 * u + l),
  ftcs: (l, u, r, nu) => u - (nu / 2) * (r - l),
};
// ANCHOR_END: schemes

// ANCHOR: step
/** Advances the state by one time step. */
export function step(u, nu, scheme, boundary, inflow = 0) {
  const update = UPDATE[scheme];
  const n = u.length - 1;
  const next = new Float64Array(n + 1);
  for (let i = 1; i < n; i++) next[i] = update(u[i - 1], u[i], u[i + 1], nu);
  if (boundary === 'periodic') {
    next[0] = next[n] = update(u[n - 1], u[0], u[1], nu);
  } else {
    // Upstream the value is given. Downstream there is no node beyond the end,
    // so every scheme takes the upwind step, which needs none.
    const [from, to, beside] = nu > 0 ? [0, n, n - 1] : [n, 0, 1];
    next[from] = inflow;
    next[to] = u[to] - Math.abs(nu) * (u[to] - u[beside]);
  }
  return next;
}
// ANCHOR_END: step

// ANCHOR: amplification
/**
 * What one step does to the mode exp(i theta j), theta radians per node: it is
 * multiplied by the complex number [real, imaginary].
 */
export function amplification(theta, nu, scheme) {
  const c = Math.cos(theta);
  const real = {
    upwind: 1 - Math.abs(nu) * (1 - c),
    'lax-friedrichs': c,
    'lax-wendroff': 1 - nu * nu * (1 - c),
    ftcs: 1,
  }[scheme];
  return [real, -nu * Math.sin(theta)];
}

/**
 * How much of a mode survives a step, and how fast the scheme carries it as a
 * fraction of the true velocity.
 */
export function modes(theta, nu, scheme) {
  const [real, imaginary] = amplification(theta, nu, scheme);
  return { gain: Math.hypot(real, imaginary), speed: -Math.atan2(imaginary, real) / (nu * theta) };
}
// ANCHOR_END: amplification
