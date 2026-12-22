// What is known exactly. A packet is a Gaussian of width sigma about x0 with mean
// wavenumber k0; its wavenumbers are spread as a Gaussian of width 1 / (2 sigma).

/** The mean of f over the wavenumbers in a packet. */
export function overWavenumbers(k0, sigma, f) {
  const spread = 1 / (2 * sigma);
  let [sum, total] = [0, 0];
  for (let j = -800; j <= 800; j++) {
    const k = k0 + (j / 100) * spread;
    const weight = Math.exp(-(((k - k0) / spread) ** 2) / 2);
    sum += weight * f(k);
    total += weight;
  }
  return sum / total;
}

// ANCHOR: zitter
/**
 * The mean position of a packet that starts with a = b. It does not move
 * steadily: it trembles at twice the energy (Zitterbewegung).
 */
export const trembling = (x0, sigma, m) => (t) =>
  x0 +
  overWavenumbers(0, sigma, (k) => {
    const E = Math.hypot(k, m);
    return E === 0 ? t : (k * k * t) / (E * E) + (m * m * Math.sin(2 * E * t)) / (2 * E ** 3);
  });
// ANCHOR_END: zitter

// ANCHOR: klein
/**
 * The part of a wave of wavenumber k > 0 that gets past a step of height V. A
 * step taller than E + m lets waves through again (Klein's paradox).
 */
export function transmission(k, m, V) {
  const E = Math.hypot(k, m);
  const beyond = E - V;
  if (Math.abs(beyond) <= m) return 0;
  const ratio = Math.sqrt((beyond - m) / (beyond + m)) / Math.sqrt((E - m) / (E + m));
  return (4 * ratio) / (1 + ratio) ** 2;
}
// ANCHOR_END: klein

/**
 * With no mass the two combinations (a + b) and (a - b) only travel, right and
 * left, turning their phase by the potential they pass.
 */
export const massless = (start) => (x, t) => {
  const [ar, ai, br, bi] = start(x - t);
  const [cr, ci, dr, di] = start(x + t);
  const right = [(ar + br) / 2, (ai + bi) / 2];
  const left = [(cr - dr) / 2, (ci - di) / 2];
  return [right[0] + left[0], right[1] + left[1], right[0] - left[0], right[1] - left[1]];
};
