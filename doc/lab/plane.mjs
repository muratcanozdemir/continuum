// Shapes over the unit square, and a drawing of one: a field of DRAWN cells a side.

export const DRAWN = 64;

const bump = (x, y, a, b, width) => Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * width * width));

export const PLANE_SHAPES = {
  gaussian: { label: 'A bump', f: (x, y) => bump(x, y, 0.35, 0.4, 0.08) },
  two: { label: 'Two bumps', f: (x, y) => bump(x, y, 0.3, 0.3, 0.07) - bump(x, y, 0.7, 0.65, 0.07) },
  square: { label: 'A square', f: (x, y) => (x > 0.3 && x < 0.6 && y > 0.3 && y < 0.6 ? 1 : 0) },
  mode: { label: 'One mode (2, 3)', f: (x, y) => Math.sin(2 * Math.PI * x) * Math.sin(3 * Math.PI * y) },
};

/** The values of a shape at the nodes of an n by n grid, row after row. */
export const samplePlane = (f, n) => Float64Array.from({ length: (n + 1) * (n + 1) }, (_, k) => f((k % (n + 1)) / n, Math.floor(k / (n + 1)) / n));

/** A drawn field as a function, bilinear between its nodes. */
export function interpolatePlane(values) {
  const n = Math.round(Math.sqrt(values.length)) - 1;
  return (x, y) => {
    const [a, b] = [Math.min(Math.max(x, 0), 1) * n, Math.min(Math.max(y, 0), 1) * n];
    const [i, j] = [Math.min(Math.floor(a), n - 1), Math.min(Math.floor(b), n - 1)];
    const at = (p, q) => values[q * (n + 1) + p];
    const low = at(i, j) + (at(i + 1, j) - at(i, j)) * (a - i);
    const high = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * (a - i);
    return low + (high - low) * (b - j);
  };
}

/** Dips the brush at (x, y): raises the drawn field towards 1 there. */
export function brush(values, x, y, radius = 0.05) {
  const n = Math.round(Math.sqrt(values.length)) - 1;
  for (let k = 0; k < values.length; k++) {
    const [i, j] = [k % (n + 1), Math.floor(k / (n + 1))];
    // The edges stay at zero.
    if (i === 0 || j === 0 || i === n || j === n) continue;
    values[k] = Math.max(values[k], bump(i / n, j / n, x, y, radius));
  }
  return values;
}
