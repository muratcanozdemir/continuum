// Finite volumes and differences for u_t + (u^2/2)_x = viscosity u_xx.
//
// The grid has n intervals and n+1 nodes. With periodic boundaries the last
// node is a copy of the first. An open end has a neighbour equal to itself, so
// that what reaches it leaves.

export const SCHEMES = ['godunov', 'rusanov', 'maccormack', 'advective'];
export const BOUNDARIES = ['periodic', 'open'];

const flux = (u) => (u * u) / 2;

// ANCHOR: fluxes
/**
 * The flux between two neighbouring cells. Godunov takes it from the exact
 * solution of the jump between them: the least of u^2/2 over the values a
 * rarefaction passes through, or the greater side of a shock. Rusanov (local
 * Lax-Friedrichs) averages the two and adds diffusion in proportion to the
 * faster speed.
 */
export const FLUXES = {
  godunov(l, r) {
    if (l <= r) return l < 0 && r > 0 ? 0 : Math.min(flux(l), flux(r));
    return Math.max(flux(l), flux(r));
  },
  rusanov: (l, r) => (flux(l) + flux(r)) / 2 - (Math.max(Math.abs(l), Math.abs(r)) / 2) * (r - l),
};
// ANCHOR_END: fluxes

/** Reads a state as if it went on past its ends. */
function extended(u, boundary) {
  const n = u.length - 1;
  if (boundary === 'periodic') return (i) => u[(i + n) % n];
  return (i) => u[Math.min(Math.max(i, 0), n)];
}

// ANCHOR: step
/**
 * Advances the state by one time step. lambda is dt/dx and d is
 * viscosity dt/dx^2.
 */
export function step(u, lambda, d, scheme, boundary) {
  const at = extended(u, boundary);
  const spread = (read, i) => d * (read(i - 1) - 2 * read(i) + read(i + 1));
  let next;
  if (scheme === 'maccormack') {
    // Predict with a forward difference of the flux, correct with a backward.
    const predicted = Float64Array.from(u, (_, i) => at(i) - lambda * (flux(at(i + 1)) - flux(at(i))) + spread(at, i));
    const p = extended(predicted, boundary);
    next = Float64Array.from(u, (_, i) => (at(i) + p(i) - lambda * (flux(p(i)) - flux(p(i - 1))) + spread(p, i)) / 2);
  } else if (scheme === 'advective') {
    // Upwind on u u_x, not on the flux: not conservative, and wrong at shocks.
    next = Float64Array.from(u, (_, i) => {
      const slope = at(i) > 0 ? at(i) - at(i - 1) : at(i + 1) - at(i);
      return at(i) - lambda * at(i) * slope + spread(at, i);
    });
  } else {
    const between = FLUXES[scheme];
    next = Float64Array.from(u, (_, i) => at(i) - lambda * (between(at(i), at(i + 1)) - between(at(i - 1), at(i))) + spread(at, i));
  }
  if (boundary === 'periodic') next[next.length - 1] = next[0];
  return next;
}
// ANCHOR_END: step

// ANCHOR: timestep
/**
 * The time step for a given stability number S = speed dt/dx + 2 viscosity
 * dt/dx^2, with speed the largest |u| at the start. Godunov and Rusanov make no
 * new extremes, and so stay stable, while S <= 1.
 */
export function timeStep(S, speed, viscosity, dx) {
  return S / (speed / dx + (2 * viscosity) / (dx * dx));
}
// ANCHOR_END: timestep
