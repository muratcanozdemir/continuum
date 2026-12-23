// Exact solutions on the unit square as sums of its modes: sines when the edges
// are held at zero, cosines when they are free.

// ANCHOR: modes
// 160 samples put the edges of the square source, at 0.3 and 0.6, between two.
/**
 * Projects f(x, y) on the modes and returns evaluate(n, factor): the values at
 * the nodes of an n by n grid of the sum with each mode multiplied by
 * factor(lambda), where -lambda is what the Laplacian multiplies that mode by.
 */
export function modes(f, { boundary = 'dirichlet', count = 48, samples = 160 } = {}) {
  const free = boundary === 'neumann';
  const shape = (m, x) => (free ? Math.cos(m * Math.PI * x) : Math.sin(m * Math.PI * x));
  const first = free ? 0 : 1;
  const size = count - first;
  // table[m][i] at the midpoints of the samples.
  const table = Array.from({ length: size }, (_, m) => Float64Array.from({ length: samples }, (__, i) => shape(m + first, (i + 0.5) / samples)));
  const values = Array.from({ length: samples }, (_, j) => Float64Array.from({ length: samples }, (__, i) => f((i + 0.5) / samples, (j + 0.5) / samples)));
  const alongX = values.map((row) => Float64Array.from(table, (t) => t.reduce((sum, v, i) => sum + v * row[i], 0)));
  const weight = (m) => (free && m + first === 0 ? 1 : 2) / samples;
  const coefficient = Array.from({ length: size }, (_, q) =>
    Float64Array.from({ length: size }, (__, p) => {
      let sum = 0;
      for (let j = 0; j < samples; j++) sum += table[q][j] * alongX[j][p];
      return sum * weight(p) * weight(q);
    }),
  );
  return (n, factor = () => 1) => {
    const basis = Array.from({ length: size }, (_, m) => Float64Array.from({ length: n + 1 }, (__, i) => shape(m + first, i / n)));
    const out = new Float64Array((n + 1) * (n + 1));
    const line = new Float64Array(n + 1);
    for (let q = 0; q < size; q++) {
      line.fill(0);
      for (let p = 0; p < size; p++) {
        const c = coefficient[q][p];
        if (Math.abs(c) < 1e-13) continue;
        const scaled = c * factor(Math.PI ** 2 * ((p + first) ** 2 + (q + first) ** 2));
        for (let i = 0; i <= n; i++) line[i] += scaled * basis[p][i];
      }
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) out[j * (n + 1) + i] += basis[q][j] * line[i];
    }
    return out;
  };
}
// ANCHOR_END: modes
