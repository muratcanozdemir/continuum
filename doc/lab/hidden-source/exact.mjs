// The temperature that small hot spots make, from the sine series of the square.
// It shares no code with the five-point differences that are inverted.

const MODES = 60;
export const WIDTH = 0.03;

// ANCHOR: series
/**
 * Returns u(x, y) for sources { x, y, strength }, each a Gaussian of the given
 * width. Its part in the mode sin(m pi x) sin(n pi y) is 4 strength
 * exp(-pi^2 (m^2 + n^2) width^2 / 2) times the mode at its middle, and -(u_xx +
 * u_yy) = f divides that by pi^2 (m^2 + n^2).
 */
export function exactTemperature(sources, width = WIDTH) {
  const coefficient = Array.from({ length: MODES }, (_, p) =>
    Float64Array.from({ length: MODES }, (__, q) => {
      const [m, n] = [p + 1, q + 1];
      const lambda = Math.PI ** 2 * (m * m + n * n);
      const at = sources.reduce((sum, s) => sum + s.strength * Math.sin(m * Math.PI * s.x) * Math.sin(n * Math.PI * s.y), 0);
      return (4 * at * Math.exp((-lambda * width * width) / 2)) / lambda;
    }),
  );
  return (x, y) => {
    const along = Float64Array.from({ length: MODES }, (_, q) => Math.sin((q + 1) * Math.PI * y));
    let sum = 0;
    for (let p = 0; p < MODES; p++) {
      let line = 0;
      for (let q = 0; q < MODES; q++) line += coefficient[p][q] * along[q];
      sum += line * Math.sin((p + 1) * Math.PI * x);
    }
    return sum;
  };
}
// ANCHOR_END: series
