// The exact solution: each starting point spreads into a Gaussian.

// ANCHOR: kernel
/** Where a particle that started at y is after t: its mean and variance. */
export function spread(y, t, { pull, centre, D }) {
  const fade = Math.exp(-pull * t);
  return { mean: centre + (y - centre) * fade, variance: pull === 0 ? 2 * D * t : (D / pull) * (1 - fade * fade) };
}

/**
 * Returns evaluate(xs, t): the initial density, carried point by point into
 * those Gaussians (Ornstein and Uhlenbeck), by quadrature over [from, to].
 */
export function exactSolution({ initial, from, to, samples = 2000, ...constants }) {
  const h = (to - from) / samples;
  const sources = Array.from({ length: samples }, (_, j) => from + (j + 0.5) * h).map((y) => [y, initial(y) * h]);
  return (xs, t) => {
    if (t <= 0) return Float64Array.from(xs, initial);
    const out = new Float64Array(xs.length);
    for (const [y, weight] of sources) {
      if (weight === 0) continue;
      const { mean, variance } = spread(y, t, constants);
      // A Gaussian narrower than the quadrature is taken as that wide.
      const v = Math.max(variance, h * h);
      const scale = weight / Math.sqrt(2 * Math.PI * v);
      for (let i = 0; i < xs.length; i++) out[i] += scale * Math.exp(-((xs[i] - mean) ** 2) / (2 * v));
    }
    return out;
  };
}
// ANCHOR_END: kernel
