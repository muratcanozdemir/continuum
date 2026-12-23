// Neumann's solution of the Stefan problem. A wall held at temperature 1 melts
// ice that starts at -cold, melting point 0. Heat capacity and diffusivity are 1
// and the same in water and ice; the latent heat is 1 / stefan.

// ANCHOR: erf
/** The error function, by its series near 0 and a continued fraction far out. */
export function erf(x) {
  if (x < 0) return -erf(-x);
  if (x < 2.5) {
    let term = x;
    let sum = x;
    for (let n = 1; n < 60; n++) {
      term *= (-x * x) / n;
      sum += term / (2 * n + 1);
    }
    return (2 / Math.sqrt(Math.PI)) * sum;
  }
  let tail = 0;
  for (let n = 80; n > 0; n--) tail = n / 2 / (x + tail);
  return 1 - Math.exp(-x * x) / (Math.sqrt(Math.PI) * (x + tail));
}
// ANCHOR_END: erf

// ANCHOR: neumann
/** The number in s(t) = 2 lambda sqrt(t), by bisection. */
export function lambda(stefan, cold) {
  const excess = (l) => stefan * Math.exp(-l * l) * (1 / erf(l) - cold / (1 - erf(l))) - l * Math.sqrt(Math.PI);
  let [low, high] = [1e-9, 5];
  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2;
    if (excess(mid) > 0) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** Where the front is at time t, and the temperature anywhere. */
export function neumann({ stefan, cold }) {
  const l = lambda(stefan, cold);
  const front = (t) => 2 * l * Math.sqrt(t);
  const temperature = (x, t) => {
    const eta = x / (2 * Math.sqrt(t));
    return eta <= l ? 1 - erf(eta) / erf(l) : -cold * (1 - (1 - erf(eta)) / (1 - erf(l)));
  };
  return { lambda: l, front, temperature };
}
// ANCHOR_END: neumann
