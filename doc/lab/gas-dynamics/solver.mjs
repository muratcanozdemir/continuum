// The Euler equations of a gas in a tube, by finite volumes. A cell holds its
// density, momentum and energy.

import { hll } from '../finitevolume.mjs';

export const GAMMA = 1.4;

// ANCHOR: law
export const velocity = ([rho, m]) => m / rho;
export const pressure = ([rho, m, E]) => (GAMMA - 1) * (E - (m * m) / (2 * rho));
const sound = (cell) => Math.sqrt((GAMMA * Math.max(pressure(cell), 0)) / cell[0]);

export const EULER = {
  flux(cell) {
    const [, m, E] = cell;
    const [u, p] = [velocity(cell), pressure(cell)];
    return [m, m * u + p, (E + p) * u];
  },
  speeds: (cell) => [velocity(cell) - sound(cell), velocity(cell) + sound(cell)],
  // Slopes are taken of density, velocity and pressure, so that a face between
  // two gases is a gas as well.
  primitive: (cell) => [cell[0], velocity(cell), pressure(cell)],
  conserved: ([rho, u, p]) => [rho, rho * u, p / (GAMMA - 1) + (rho * u * u) / 2],
};
// ANCHOR_END: law

// ANCHOR: hllc
/**
 * HLL with the middle wave put back (Toro, Spruce and Speares): the contact,
 * across which the density jumps while pressure and velocity do not.
 */
export function hllc(law, left, right) {
  const [a, b] = [law.speeds(left), law.speeds(right)];
  const [slow, fast] = [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
  if (slow >= 0) return law.flux(left);
  if (fast <= 0) return law.flux(right);
  const [ul, ur, pl, pr] = [velocity(left), velocity(right), pressure(left), pressure(right)];
  const [ml, mr] = [left[0] * (slow - ul), right[0] * (fast - ur)];
  const contact = (pr - pl + left[1] * (slow - ul) - right[1] * (fast - ur)) / (ml - mr);
  const [state, u, p, wave] = contact >= 0 ? [left, ul, pl, slow] : [right, ur, pr, fast];
  const rho = (state[0] * (wave - u)) / (wave - contact);
  const star = [rho, rho * contact, rho * (state[2] / state[0] + (contact - u) * (contact + p / (state[0] * (wave - u))))];
  return law.flux(state).map((f, k) => f + wave * (star[k] - state[k]));
}
// ANCHOR_END: hllc

/** Each scheme as a flux at the faces and a slope limiter. */
export const SCHEMES = {
  hllc: { flux: hllc, limiter: 'monotonized-central' },
  hll: { flux: hll, limiter: 'monotonized-central' },
  'first-order': { flux: hll, limiter: 'none' },
};
