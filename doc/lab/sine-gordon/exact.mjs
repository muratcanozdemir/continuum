// Exact solutions of u_tt = u_xx - sin u on the whole line.

// ANCHOR: solitons
/**
 * Each is (x, t) -> u. A kink is a twist by 2 pi that travels at any speed v
 * below 1, narrowed by 1 / gamma = sqrt(1 - v^2). A breather swings at a
 * frequency w below 1. Two kinks pass through each other, or bounce.
 */
export const SOLUTIONS = {
  kink: (v) => {
    const g = 1 / Math.sqrt(1 - v * v);
    return (x, t) => 4 * Math.atan(Math.exp(g * (x + 4 - v * t)));
  },
  breather: (w) => {
    const q = Math.sqrt(1 - w * w);
    return (x, t) => 4 * Math.atan((q * Math.sin(w * t)) / (w * Math.cosh(q * x)));
  },
  // A kink and an antikink that meet at x = 0 when t = 5 / v.
  collision: (v) => {
    const g = 1 / Math.sqrt(1 - v * v);
    return (x, t) => 4 * Math.atan(Math.sinh(g * (v * t - 5)) / (v * Math.cosh(g * x)));
  },
  // Two kinks, which repel.
  repulsion: (v) => {
    const g = 1 / Math.sqrt(1 - v * v);
    return (x, t) => 4 * Math.atan((v * Math.sinh(g * x)) / Math.cosh(g * (v * t - 5)));
  },
};
// ANCHOR_END: solitons
