// The temperature for a given conductivity, by quadrature alone. It shares no
// code with the finite elements that are inverted.

const SAMPLES = 20000;

// ANCHOR: series
/**
 * Returns u(x) for -(a u')' = 1, u(0) = 0 and u(1) = right. Once integrated,
 * a u' = c - x, so u(x) = c P(x) - Q(x) with P the integral of 1 / a and Q that
 * of x / a; c is what makes u(1) right.
 */
export function exactTemperature(a, right) {
  const P = new Float64Array(SAMPLES + 1);
  const Q = new Float64Array(SAMPLES + 1);
  for (let j = 0; j < SAMPLES; j++) {
    const x = (j + 0.5) / SAMPLES;
    P[j + 1] = P[j] + 1 / (a(x) * SAMPLES);
    Q[j + 1] = Q[j] + x / (a(x) * SAMPLES);
  }
  const c = (right + Q[SAMPLES]) / P[SAMPLES];
  return (x) => {
    const at = Math.min(Math.max(x * SAMPLES, 0), SAMPLES);
    const j = Math.min(Math.floor(at), SAMPLES - 1);
    const between = (s) => s[j] + (s[j + 1] - s[j]) * (at - j);
    return c * between(P) - between(Q);
  };
}
// ANCHOR_END: series
