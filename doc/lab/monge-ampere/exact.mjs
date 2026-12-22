// Convex functions and their Hessian determinants.

// ANCHOR: cases
export const CASES = {
  exponential: {
    label: 'exp((x² + y²) / 2)',
    u: (x, y) => Math.exp((x * x + y * y) / 2),
    f: (x, y) => (1 + x * x + y * y) * Math.exp(x * x + y * y),
  },
  bowl: {
    label: 'A tilted bowl',
    u: (x, y) => 2 * (x - 0.5) ** 2 + (x - 0.5) * (y - 0.5) + (y - 0.5) ** 2,
    f: () => 7,
  },
  // Its slope is infinite at the corner (1, 1).
  sphere: {
    label: 'A piece of a sphere',
    u: (x, y) => -Math.sqrt(Math.max(2 - x * x - y * y, 0)),
    f: (x, y) => 2 / Math.max(2 - x * x - y * y, 1e-12) ** 2,
  },
};
// ANCHOR_END: cases
