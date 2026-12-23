// u_t = alpha u_xx on 0 <= x <= 1 with both ends at 0, started from a sum of
// sines: each only decays.

export const ALPHA = 0.02;

// ANCHOR: modes
/** `modes` lists [waves, height] pairs of the start. */
export const temperature = (modes, x, t) =>
  modes.reduce((sum, [m, a]) => sum + a * Math.exp(-ALPHA * (m * Math.PI) ** 2 * t) * Math.sin(m * Math.PI * x), 0);
// ANCHOR_END: modes
