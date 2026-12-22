// The exact solution along the paths of the flow.

const SAMPLES = 4096;

// ANCHOR: paths
/**
 * Returns evaluate(x, t). A particle takes T(x) = integral of dx / v to reach x.
 * What is at x now was at x0, with T(x0) = T(x) - t, and the flux v rho is
 * carried with it: rho(x, t) = rho0(x0) v(x0) / v(x).
 */
export function exactSolution({ initial, velocity, length }) {
  const h = length / SAMPLES;
  const T = new Float64Array(SAMPLES + 1);
  for (let j = 0; j < SAMPLES; j++) {
    // Simpson's rule.
    T[j + 1] = T[j] + (h / 6) * (1 / velocity(j * h) + 4 / velocity((j + 0.5) * h) + 1 / velocity((j + 1) * h));
  }
  const lap = T[SAMPLES];
  const timeTo = (x) => {
    const j = Math.min(Math.floor(x / h), SAMPLES - 1);
    return T[j] + (x / h - j) * (T[j + 1] - T[j]);
  };
  const whereAt = (time) => {
    let [low, high] = [0, SAMPLES];
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (T[mid] <= time) low = mid;
      else high = mid;
    }
    return h * (low + (time - T[low]) / (T[high] - T[low]));
  };
  return (x, t) => {
    const before = timeTo(x) - t;
    const x0 = whereAt(before - lap * Math.floor(before / lap));
    return (initial(x0) * velocity(x0)) / velocity(x);
  };
}
// ANCHOR_END: paths
