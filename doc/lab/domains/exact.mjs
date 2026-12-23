// What is known on each domain, found without any mesh.

/** The radius of the holes. */
export const HOLE = 0.4;

// ANCHOR: corner
/**
 * On the L: r^(2/3) sin(2 theta / 3) solves Laplace's equation and is 0 on the
 * two sides that meet at the corner, where its slope is infinite.
 */
export function corner(x, y) {
  const angle = Math.atan2(y, x);
  return Math.hypot(x, y) ** (2 / 3) * Math.sin((2 / 3) * (angle < -1e-9 ? angle + 2 * Math.PI : angle));
}
// ANCHOR_END: corner

// ANCHOR: ring
/** On the ring from HOLE to 1, with a source of 4 and both circles at 0. */
export function ring(x, y) {
  const r = Math.hypot(x, y);
  return 1 - r * r - ((1 - HOLE * HOLE) / Math.log(HOLE)) * Math.log(r);
}
// ANCHOR_END: ring

/** The x that makes the columns, combined, closest to b: by Gram and Schmidt. */
export function leastSquares(columns, b) {
  const dot = (p, q) => p.reduce((sum, value, i) => sum + value * q[i], 0);
  const q = columns.map((c) => Float64Array.from(c));
  const r = columns.map(() => new Float64Array(columns.length));
  const rest = Float64Array.from(b);
  const along = new Float64Array(columns.length);
  for (let k = 0; k < q.length; k++) {
    r[k][k] = Math.sqrt(dot(q[k], q[k]));
    q[k].forEach((v, i) => (q[k][i] = v / r[k][k]));
    for (let j = k + 1; j < q.length; j++) {
      r[k][j] = dot(q[k], q[j]);
      q[j].forEach((v, i) => (q[j][i] = v - r[k][j] * q[k][i]));
    }
    along[k] = dot(q[k], rest);
    rest.forEach((v, i) => (rest[i] = v - along[k] * q[k][i]));
  }
  const x = new Float64Array(columns.length);
  for (let k = columns.length - 1; k >= 0; k--) {
    let sum = along[k];
    for (let j = k + 1; j < columns.length; j++) sum -= r[k][j] * x[j];
    x[k] = sum / r[k][k];
  }
  return x;
}

// ANCHOR: hole
/**
 * The square from -1 to 1 with its sides at 0 and a round hole at 1. Each term
 * solves Laplace's equation, vanishes on the circle and has the square's
 * symmetry, so only the outer side is left to fit, by least squares.
 */
export function hotHole(terms = 12, points = 200) {
  const term = (k, r, angle) =>
    k === 0 ? Math.log(r / HOLE) : ((r ** (4 * k) - HOLE ** (8 * k) / r ** (4 * k)) / 4 ** k) * Math.cos(4 * k * angle);
  // By symmetry, half of one side stands for all four.
  const side = Array.from({ length: points }, (_, i) => (i + 0.5) / points);
  const columns = Array.from({ length: terms }, (_, k) => side.map((y) => term(k, Math.hypot(1, y), Math.atan(y))));
  const c = leastSquares(columns, side.map(() => -1));
  return (x, y) => {
    const [r, angle] = [Math.hypot(x, y), Math.atan2(y, x)];
    return c.reduce((sum, value, k) => sum + value * term(k, r, angle), 1);
  };
}
// ANCHOR_END: hole
