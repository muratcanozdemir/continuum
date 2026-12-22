// u_tt = c^2 u_xx - m^2 u. It is the telegraph equation with no loss, a + b = 0
// and a b = m^2, and is stepped by the same code.

export { firstStep, isStable, step, energy, SCHEMES } from '../telegraph/solver.mjs';

export const BOUNDARIES = ['periodic', 'short', 'open'];

// ANCHOR: dispersion
/** How fast a wave of wavenumber k swings. */
export const frequency = (k, c, m) => Math.hypot(c * k, m);

/** How fast a packet about wavenumber k travels: the slope of the line above. */
export const groupSpeed = (k, c, m) => (k === 0 && m === 0 ? c : (c * c * k) / frequency(k, c, m));

/**
 * What the scheme makes of the frequency, for theta radians a node:
 *
 *   sin^2(w dt / 2) = z / (4 (1 + theta_s z)),  z = 4 C^2 sin^2(theta / 2) + (m dt)^2
 */
export function schemeFrequency(theta, { courant, m, dt, weight }) {
  const z = 4 * courant ** 2 * Math.sin(theta / 2) ** 2 + (m * dt) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(z / (4 * (1 + weight * z)))))) / dt;
}
// ANCHOR_END: dispersion
