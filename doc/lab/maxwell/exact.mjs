// What is known exactly.

// ANCHOR: mode
/** The (p, q) mode of a square metal box. */
export function cavityMode(p, q) {
  const w = Math.PI * Math.hypot(p, q);
  const shape = (x, y) => Math.sin(p * Math.PI * x) * Math.sin(q * Math.PI * y);
  return (x, y, t) => shape(x, y) * Math.cos(w * t);
}
// ANCHOR_END: mode

// ANCHOR: fresnel
export const PULSE = (s) => Math.exp(-(((s - 0.25) / 0.05) ** 2));

/**
 * A flat pulse going right meets glass at x = 0.5, where the speed drops from 1
 * to 1 / index. Fresnel: a part (1 - index) / (1 + index) comes back, and a part
 * 2 / (1 + index) goes on. Good until the echo reaches the wall at t = 0.6.
 */
export function atGlass(index) {
  const back = (1 - index) / (1 + index);
  return (x, t) => (x <= 0.5 ? PULSE(x - t) + back * PULSE(1 - x - t) : (1 + back) * PULSE(0.5 + index * (x - 0.5) - t));
}
// ANCHOR_END: fresnel
