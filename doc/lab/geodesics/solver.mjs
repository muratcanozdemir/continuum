// Free fall around a non-rotating mass, in its equatorial plane, with G = c = 1
// and the mass M = 1. A state is [r, dr/ds, phi, t], where s is the time on the
// falling clock (for light, an affine parameter) and t the time far away.

export const HORIZON = 2;

// ANCHOR: force
/**
 * d2r/ds2 for angular momentum L. A massive body has Newton's pull, the
 * centrifugal push and one more term; light has only the last two.
 */
export const radial = (L, massive) => (r) => (massive ? -1 / r ** 2 : 0) + (L * L) / r ** 3 - (3 * L * L) / r ** 4;

/** E^2, which stays the same along a path. */
export const energy = (L, massive) => ([r, v]) => v * v + (1 - HORIZON / r) * ((massive ? 1 : 0) + (L * L) / (r * r));
// ANCHOR_END: force

// ANCHOR: schemes
export const SCHEMES = {
  /** Fourth-order Runge-Kutta. */
  rk4(rate, u, h) {
    const at = (k, a) => u.map((v, i) => v + a * k[i]);
    const k1 = rate(u);
    const k2 = rate(at(k1, h / 2));
    const k3 = rate(at(k2, h / 2));
    const k4 = rate(at(k3, h));
    return u.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  },
  /** Stormer-Verlet: half a kick, a drift, half a kick. It keeps areas in (r, dr/ds). */
  leapfrog(rate, u, h) {
    const before = rate(u);
    const v = u[1] + (h / 2) * before[1];
    const r = u[0] + h * v;
    const after = rate([r, v, u[2], u[3]]);
    return Float64Array.of(r, v + (h / 2) * after[1], u[2] + (h / 2) * (before[2] + after[2]), u[3] + (h / 2) * (before[3] + after[3]));
  },
  /** Forward Euler: each step leaves the orbit on the outside. */
  euler(rate, u, h) {
    const k = rate(u);
    return u.map((v, i) => v + h * k[i]);
  },
};
// ANCHOR_END: schemes

/** One step of a path with angular momentum L and energy E. It stops at the horizon. */
export function stepper(scheme, { L, E, massive }, h) {
  const force = radial(L, massive);
  const rate = ([r, v]) => Float64Array.of(v, force(r), L / (r * r), E / (1 - HORIZON / r));
  return (u) => (u[0] < HORIZON + 0.05 ? u : SCHEMES[scheme](rate, u, h));
}
