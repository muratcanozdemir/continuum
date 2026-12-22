// What the Allen-Cahn lab starts from: values between -1 and 1.

/** A small seeded generator, so that the mixture is the same every time. */
function mixture(seed = 7) {
  const values = Array.from({ length: 41 }, () => ((seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5) / 2);
  return (s) => values[Math.round(s * 40)];
}

export const SHAPES = {
  wall: { label: 'One wall (exact)', f: (s) => -Math.tanh((s - 0.5) / Math.sqrt(0.002)) },
  mixture: { label: 'A random mixture', f: mixture() },
  island: { label: 'An island', f: (s) => (s > 0.35 && s < 0.65 ? 1 : -1) },
  wave: { label: 'A gentle ripple', f: (s) => 0.1 * Math.cos(6 * Math.PI * s) },
};
