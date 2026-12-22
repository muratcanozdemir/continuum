// u_t + H(u_x) = 0 on a ring of n nodes, for a convex H that is least at p = 0.

import { LIMITERS } from '../finitevolume.mjs';
import { INTEGRATORS } from '../integrators.mjs';

/** H, the most |H'| can be for slopes up to p, and its Legendre transform L. */
export const HAMILTONIANS = {
  quadratic: { H: (p) => (p * p) / 2, speed: (p) => p, L: (v) => (v * v) / 2 },
  absolute: { H: Math.abs, speed: () => 1, L: () => 0 },
  front: { H: (p) => Math.sqrt(1 + p * p), speed: (p) => p / Math.sqrt(1 + p * p), L: (v) => -Math.sqrt(Math.max(1 - v * v, 0)) },
};

export const SCHEMES = ['godunov', 'lax-friedrichs', 'eno2', 'central'];

// ANCHOR: rate
/**
 * du/dt = -H at each node, from the slopes on its left and right. `alpha` is the
 * largest |H'|, which Lax-Friedrichs adds as smoothing.
 */
export function rate(u, dx, scheme, H, alpha) {
  const n = u.length;
  const at = (i) => u[(i + n) % n];
  const curve = (i) => (at(i + 1) - 2 * at(i) + at(i - 1)) / (dx * dx);
  return u.map((v, i) => {
    let left = (v - at(i - 1)) / dx;
    let right = (at(i + 1) - v) / dx;
    if (scheme === 'eno2') {
      // Second order: correct each slope by the gentler of two curvatures.
      left += (dx / 2) * LIMITERS.minmod(curve(i - 1), curve(i));
      right -= (dx / 2) * LIMITERS.minmod(curve(i), curve(i + 1));
    }
    if (scheme === 'central') return -H((left + right) / 2);
    if (scheme === 'lax-friedrichs') return -(H((left + right) / 2) - (alpha * (right - left)) / 2);
    // Godunov: at a valley (left < 0 < right) the slope is 0, at a ridge the steeper side.
    return -H(Math.max(left, -right, 0));
  });
}
// ANCHOR_END: rate

export function step(u, dx, dt, scheme, H, alpha) {
  const f = (v) => rate(v, dx, scheme, H, alpha);
  return INTEGRATORS[scheme === 'eno2' ? 'heun' : 'euler'](f, u, dt);
}
