// What is known: a decaying vortex, the inviscid flow past a cylinder, and a
// published table for the lid-driven cavity.

// ANCHOR: taylor-green
/** Taylor and Green: an array of vortices that only fades. */
export const taylorGreen = (nu) => ({
  u: (x, y, t) => -Math.cos(x) * Math.sin(y) * Math.exp(-2 * nu * t),
  v: (x, y, t) => Math.sin(x) * Math.cos(y) * Math.exp(-2 * nu * t),
  p: (x, y, t) => (-(Math.cos(2 * x) + Math.cos(2 * y)) / 4) * Math.exp(-4 * nu * t),
});
// ANCHOR_END: taylor-green

// ANCHOR: potential
/** Euler's flow past a circle of radius a, with no spin: speed U far away. */
export function potentialFlow(U, a, cx, cy) {
  return (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const r2 = dx * dx + dy * dy;
    if (r2 < a * a) return [0, 0];
    const k = (a * a) / (r2 * r2);
    return [U * (1 - k * (dx * dx - dy * dy)), -2 * U * k * dx * dy];
  };
}
// ANCHOR_END: potential

/** u at the centre of the lid-driven cavity (Ghia, Ghia and Shin, 1982). */
export const GHIA_CENTRE = { 100: -0.20581, 400: -0.11477, 1000: -0.0608 };
