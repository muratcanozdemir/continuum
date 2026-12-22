// Solitons, one and two.

// ANCHOR: solitons
/** One soliton of speed c, starting at x0: taller ones are narrower and faster. */
export const soliton = (c, x0) => (x, t) => c / 2 / Math.cosh((Math.sqrt(c) / 2) * (x - x0 - c * t)) ** 2;

/**
 * Two, by Hirota's method: u = 2 (ln F)_xx with
 * F = 1 + e^a + e^b + A e^(a+b), a = k1 (x - x1) - k1^3 t.
 */
export function pair(c1, x1, c2, x2) {
  const [p, q] = [Math.sqrt(c1), Math.sqrt(c2)];
  const A = ((p - q) / (p + q)) ** 2;
  return (x, t) => {
    const a = Math.exp(p * (x - x1) - p ** 3 * t);
    const b = Math.exp(q * (x - x2) - q ** 3 * t);
    const F = 1 + a + b + A * a * b;
    const F1 = p * a + q * b + A * (p + q) * a * b;
    const F2 = p * p * a + q * q * b + A * (p + q) ** 2 * a * b;
    return (2 * (F2 * F - F1 * F1)) / (F * F);
  };
}
// ANCHOR_END: solitons
