// The exact solution, from the initial condition alone, before and after shocks
// form. It shares no code with the finite differences it is compared with.

const SAMPLES = 4096; // per length of the channel

// ANCHOR: potential
/**
 * U(j h), the integral of the initial condition from 0, for any whole j:
 * periodic data repeat, and open ends go on at their own value.
 */
function integral(initial, boundary, length) {
  const h = length / SAMPLES;
  const table = new Float64Array(SAMPLES + 1);
  for (let j = 0; j < SAMPLES; j++) table[j + 1] = table[j] + initial((j + 0.5) * h) * h;
  if (boundary === 'periodic') {
    return (j) => {
      const turns = Math.floor(j / SAMPLES);
      return turns * table[SAMPLES] + table[j - turns * SAMPLES];
    };
  }
  const [left, right] = [initial(0.5 * h), initial(length - 0.5 * h)];
  return (j) => {
    if (j < 0) return left * j * h;
    if (j > SAMPLES) return table[SAMPLES] + right * (j - SAMPLES) * h;
    return table[j];
  };
}
// ANCHOR_END: potential

// ANCHOR: hopf
/**
 * Returns evaluate(x, t) for u_t + u u_x = viscosity u_xx. Both cases weigh
 *
 *   F(y) = U(y) + (x - y)^2 / 2t
 *
 * over the starting points y. Without viscosity u = (x - y)/t at the y where F
 * is least (Lax and Hopf). With it, u is the average of (x - y)/t with weight
 * exp(-F / 2 viscosity) (Cole and Hopf).
 */
export function exactSolution({ initial, boundary, length, viscosity = 0 }) {
  const h = length / SAMPLES;
  const U = integral(initial, boundary, length);
  let low = Infinity;
  let high = -Infinity;
  for (let j = 0; j <= SAMPLES; j++) {
    low = Math.min(low, initial(j * h));
    high = Math.max(high, initial(j * h));
  }
  const mean = U(SAMPLES) / length;
  return (x, t) => {
    if (t <= 0) return initial(x);
    // No starting point outside this can matter: y = x - u t, and the weight
    // of a viscous solution has a width of sqrt(2 viscosity t).
    const margin = 8 * Math.sqrt(2 * viscosity * t) + 2 * h;
    let [first, final] = [x - high * t - margin, x - low * t + margin];
    if (boundary === 'periodic') {
      // On a ring F is a periodic part plus a parabola about x - mean t, so the
      // least of it is within half a length of there, however late it is.
      const centre = x - mean * t;
      first = Math.max(first, centre - length / 2 - margin);
      final = Math.min(final, centre + length / 2 + margin);
    }
    const from = Math.floor(first / h);
    const to = Math.ceil(final / h);
    const F = new Float64Array(to - from + 1);
    let best = 0;
    for (let k = 0; k < F.length; k++) {
      F[k] = U(from + k) + (x - (from + k) * h) ** 2 / (2 * t);
      if (F[k] < F[best]) best = k;
    }
    let u;
    if (viscosity === 0) {
      // A parabola through the least value and its neighbours places y.
      const [a, b, c] = [F[best - 1], F[best], F[best + 1]];
      const bend = a - 2 * b + c;
      const shift = bend > 0 ? (a - c) / (2 * bend) : 0;
      u = (x - (from + best + shift) * h) / t;
    } else {
      let weight = 0;
      let sum = 0;
      for (let k = 0; k < F.length; k++) {
        const w = Math.exp(-(F[k] - F[best]) / (2 * viscosity));
        weight += w;
        sum += (w * (x - (from + k) * h)) / t;
      }
      u = sum / weight;
    }
    return Math.min(Math.max(u, low), high);
  };
}
// ANCHOR_END: hopf

// ANCHOR: breaking
/**
 * When characteristics first cross and a shock forms: -1 over the steepest
 * downward slope. A downward jump breaks at once, and a shape that only rises
 * never does.
 */
export function breakingTime(initial, boundary, length) {
  const h = length / SAMPLES;
  let steepest = 0;
  let jump = false;
  const last = boundary === 'periodic' ? SAMPLES : SAMPLES - 1;
  for (let j = 0; j < last; j++) {
    const fall = initial(j * h) - initial(((j + 1) % SAMPLES) * h);
    // A fall this large between neighbouring samples is a jump.
    if (fall > 0.2) jump = true;
    steepest = Math.max(steepest, fall / h);
  }
  if (jump) return 0;
  return steepest > 0 ? 1 / steepest : Infinity;
}
// ANCHOR_END: breaking
