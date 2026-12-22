// The continuity equation rho_t + (v rho)_x = 0 on a ring of n cells, with a
// velocity that depends on the place and never turns back.

import { LIMITERS } from '../finitevolume.mjs';
import { INTEGRATORS } from '../integrators.mjs';

export const SCHEMES = { upwind: 'none', minmod: 'minmod', 'monotonized-central': 'monotonized-central' };

/** v(x) = 1 + swing sin(2 pi x / length), positive while |swing| < 1. */
export const velocity = (x, swing, length) => 1 + swing * Math.sin((2 * Math.PI * x) / length);

// ANCHOR: rate
/**
 * d rho / dt: the flux through each face is its velocity there times the value
 * of the cell upstream, taken up to the face along the limited slope.
 */
export function rate(rho, faces, dx, limiter) {
  const n = rho.length;
  const at = (i) => rho[(i + n) % n];
  const slope = LIMITERS[limiter];
  // faces[i] is the velocity at the left face of cell i.
  const flux = Float64Array.from({ length: n }, (_, i) => {
    const up = at(i - 1);
    return faces[i] * (up + slope(up - at(i - 2), at(i) - up) / 2);
  });
  return Float64Array.from({ length: n }, (_, i) => (flux[i] - flux[(i + 1) % n]) / dx);
}
// ANCHOR_END: rate

/** A step of dt with Heun's method. */
export const step = (rho, faces, dx, dt, limiter) => INTEGRATORS.heun((r) => rate(r, faces, dx, limiter), rho, dt);
