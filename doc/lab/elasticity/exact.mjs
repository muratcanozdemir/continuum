// What is known exactly, or nearly.

// ANCHOR: beam
/**
 * A cantilever of length L and depth 1 with a load P on its end, by Timoshenko's
 * beam theory: the sag of its middle line at x, and the lean of its sections.
 */
export function cantilever({ L, P, young, poisson }) {
  const I = 1 / 12;
  const G = young / (2 * (1 + poisson));
  const shear = (10 * (1 + poisson)) / (12 + 11 * poisson);
  return {
    sag: (x) => (P * x * x * (3 * L - x)) / (6 * young * I) + (P * x) / (shear * G),
    lean: (x) => (P * x * (2 * L - x)) / (2 * young * I),
  };
}
// ANCHOR_END: beam

// ANCHOR: waves
/** Compression waves outrun shear waves. Density 1. */
export const speeds = ({ mu, lambda }) => ({ p: Math.sqrt(lambda + 2 * mu), s: Math.sqrt(mu) });

/**
 * Standing waves in a box whose walls let the material slide: one that only
 * squeezes and one that only shears, each at its own speed.
 */
export function boxMode(kind, m, speed) {
  const [p, q] = [m[0] * Math.PI, m[1] * Math.PI];
  const w = speed * Math.hypot(p, q);
  const [a, b] = kind === 'p' ? [-p, -q] : [q, -p];
  const size = Math.hypot(p, q);
  return (x, y, t) => [
    ((a * Math.sin(p * x) * Math.cos(q * y)) / size) * Math.cos(w * t),
    ((b * Math.cos(p * x) * Math.sin(q * y)) / size) * Math.cos(w * t),
  ];
}
// ANCHOR_END: waves

// ANCHOR: manufactured
/** A displacement chosen in advance, and the body force that produces it. */
export function manufactured({ mu, lambda }) {
  const s = (x, y) => Math.sin(Math.PI * x) * Math.sin(Math.PI * y);
  const c = (x, y) => Math.cos(Math.PI * x) * Math.cos(Math.PI * y);
  const f = (x, y) => Math.PI ** 2 * (2 * mu * s(x, y) - (lambda + mu) * (c(x, y) - s(x, y)));
  return { u: (x, y) => [s(x, y), s(x, y)], f: (x, y) => [f(x, y), f(x, y)] };
}
// ANCHOR_END: manufactured
