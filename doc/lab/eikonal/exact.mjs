// Arrival times known exactly.

const from = (a, b) => (x, y) => Math.hypot(x - a, y - b);

// ANCHOR: gradient
/** Speed 1 + g y: the rays are arcs of circles. */
export function inGradient(a, b, g) {
  return (x, y) => Math.acosh(1 + (g * g * ((x - a) ** 2 + (y - b) ** 2)) / (2 * (1 + g * y) * (1 + g * b))) / g;
}
// ANCHOR_END: gradient

// ANCHOR: gap
/**
 * A source at (0.2, 0.5) behind a thin wall along x = 0.5 that stops at y = 0.75.
 * What can be seen is reached in a straight line, the rest round the end.
 */
export function pastWall(x, y) {
  const straight = Math.hypot(x - 0.2, y - 0.5);
  // The height at which the straight line crosses the wall.
  if (x <= 0.5 || 0.5 + ((y - 0.5) * 0.3) / (x - 0.2) >= 0.75) return straight;
  return Math.hypot(0.3, 0.25) + Math.hypot(x - 0.5, y - 0.75);
}
// ANCHOR_END: gap

export const CASES = {
  point: { label: 'One source', time: from(0.5, 0.5) },
  two: { label: 'Two sources', time: (x, y) => Math.min(from(0.2, 0.3)(x, y), from(0.8, 0.7)(x, y)) },
  gradient: { label: 'Faster towards the top', time: inGradient(0.2, 0.25, 3), speed: (x, y) => 1 + 3 * y },
  wall: { label: 'A wall with a gap', time: pastWall, wall: (x, y) => Math.abs(x - 0.5) < 1e-9 && y < 0.75 - 1e-9 },
};
