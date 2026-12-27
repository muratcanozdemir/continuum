// Solving A x = b when the answer hardly shows in b, and b is noisy.
//
// A matrix is an array of rows, each a Float64Array. Vectors are Float64Arrays.

const dot = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

export const norm = (a) => Math.sqrt(dot(a, a));

/** A x. */
export const multiply = (A, x) => Float64Array.from(A, (row) => dot(row, x));

/** The transpose of A, times y. */
export function transposeMultiply(A, y) {
  const x = new Float64Array(A[0].length);
  for (let i = 0; i < A.length; i++) for (let j = 0; j < x.length; j++) x[j] += A[i][j] * y[i];
  return x;
}

/** How far A x is from b. */
export const misfit = (A, x, b) => norm(multiply(A, x).map((value, i) => value - b[i]));

// ANCHOR: svd
/**
 * The singular value decomposition of A, by one-sided Jacobi rotations: the
 * columns are turned in pairs until they are all at right angles. Returns the
 * singular values s, largest first, and for each its vector u[k] among the data
 * and v[k] among the unknowns, so that A v[k] = s[k] u[k]. A must have at least
 * as many rows as columns.
 */
export function svd(A) {
  const n = A[0].length;
  const columns = Array.from({ length: n }, (_, j) => Float64Array.from(A, (row) => row[j]));
  const v = Array.from({ length: n }, (_, j) => Float64Array.from({ length: n }, (__, i) => (i === j ? 1 : 0)));
  const turn = (a, b, c, s) => {
    for (let i = 0; i < a.length; i++) [a[i], b[i]] = [c * a[i] - s * b[i], s * a[i] + c * b[i]];
  };
  for (let sweep = 0, turned = true; turned && sweep < 60; sweep++) {
    turned = false;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const [app, aqq, apq] = [dot(columns[p], columns[p]), dot(columns[q], columns[q]), dot(columns[p], columns[q])];
        if (Math.abs(apq) <= 1e-15 * Math.sqrt(app * aqq)) continue;
        turned = true;
        const zeta = (aqq - app) / (2 * apq);
        const t = (Math.sign(zeta) || 1) / (Math.abs(zeta) + Math.hypot(1, zeta));
        const c = 1 / Math.hypot(1, t);
        turn(columns[p], columns[q], c, c * t);
        turn(v[p], v[q], c, c * t);
      }
    }
  }
  const sizes = columns.map(norm);
  const order = sizes.map((_, k) => k).sort((a, b) => sizes[b] - sizes[a]);
  return {
    s: Float64Array.from(order, (k) => sizes[k]),
    u: order.map((k) => columns[k].map((value) => (sizes[k] > 0 ? value / sizes[k] : 0))),
    v: order.map((k) => v[k]),
  };
}
// ANCHOR_END: svd

// ANCHOR: filters
/**
 * The plain solution, truncation and Tikhonov add up the same terms, (u.b / s) v,
 * and differ only in the weight they give each: its filter factor.
 */
export function filtered({ s, u, v }, b, factor) {
  const x = new Float64Array(v[0].length);
  for (let k = 0; k < s.length; k++) {
    const weight = factor(s[k], k);
    if (weight === 0 || s[k] === 0) continue;
    const size = (weight * dot(u[k], b)) / s[k];
    for (let i = 0; i < x.length; i++) x[i] += size * v[k][i];
  }
  return x;
}

/** The plain solution: every term in full, noise and all. */
export const naive = (parts, b) => filtered(parts, b, () => 1);

/** Truncated: the first `kept` terms and nothing of the rest. */
export const truncated = (parts, b, kept) => filtered(parts, b, (s, k) => (k < kept ? 1 : 0));

/** Tikhonov: the x least in |A x - b|^2 + lambda^2 |x|^2. */
export const tikhonov = (parts, b, lambda) => filtered(parts, b, (s) => (s * s) / (s * s + lambda * lambda));
// ANCHOR_END: filters

/** The x least in |A x - b|, by Householder reflections. A has full rank. */
export function leastSquares(A, b) {
  const [m, n] = [A.length, A[0].length];
  const R = A.map((row) => Float64Array.from(row));
  const y = Float64Array.from(b);
  for (let k = 0; k < n; k++) {
    let size = 0;
    for (let i = k; i < m; i++) size = Math.hypot(size, R[i][k]);
    const head = R[k][k] > 0 ? -size : size;
    const h = new Float64Array(m);
    for (let i = k; i < m; i++) h[i] = R[i][k];
    h[k] -= head;
    const length = dot(h, h);
    if (length === 0) continue;
    const reflect = (get, set) => {
      let sum = 0;
      for (let i = k; i < m; i++) sum += h[i] * get(i);
      for (let i = k; i < m; i++) set(i, get(i) - (2 * sum * h[i]) / length);
    };
    for (let j = k; j < n; j++) reflect((i) => R[i][j], (i, value) => (R[i][j] = value));
    reflect((i) => y[i], (i, value) => (y[i] = value));
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let sum = y[i];
    for (let j = i + 1; j < n; j++) sum -= R[i][j] * x[j];
    x[i] = sum / R[i][i];
  }
  return x;
}

// ANCHOR: penalty
/** The differences of the given order of n values, as a matrix. Order 0 is the identity. */
export function differences(n, order) {
  let rows = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)));
  for (let k = 0; k < order; k++) rows = rows.slice(1).map((row, i) => row.map((value, j) => value - rows[i][j]));
  return rows;
}

/** Tikhonov with a penalty of one's choosing: least in |A x - b|^2 + lambda^2 |L x|^2. */
export function penalised(A, b, lambda, L) {
  const rows = [...A, ...L.map((row) => row.map((value) => lambda * value))];
  const data = new Float64Array(rows.length);
  data.set(b);
  return leastSquares(rows, data);
}
// ANCHOR_END: penalty

// ANCHOR: landweber
/**
 * Landweber's iteration, x += w A'(b - A x): steepest descent with a fixed step,
 * which must be below 2 / s[0]^2. It takes in the large singular values first,
 * so stopping early leaves the small ones, and the noise in them, out. Stops
 * once the misfit is down to `target`.
 */
export function landweber(A, b, { step, target = 0, limit = 10000 }) {
  let x = new Float64Array(A[0].length);
  let iterations = 0;
  for (; iterations < limit; iterations++) {
    const r = multiply(A, x).map((value, i) => b[i] - value);
    if (norm(r) <= target) break;
    const g = transposeMultiply(A, r);
    x = x.map((value, i) => value + step * g[i]);
  }
  return { x, iterations };
}
// ANCHOR_END: landweber

// ANCHOR: cgls
/**
 * Conjugate gradients on A'A x = A'b without forming A'A. It too takes in the
 * large singular values first, and in far fewer steps.
 */
export function cgls(A, b, { target = 0, limit = A[0].length } = {}) {
  const x = new Float64Array(A[0].length);
  const r = Float64Array.from(b);
  let g = transposeMultiply(A, r);
  const p = Float64Array.from(g);
  let size = dot(g, g);
  let iterations = 0;
  for (; iterations < limit && norm(r) > target && size > 0; iterations++) {
    const q = multiply(A, p);
    const step = size / dot(q, q);
    for (let i = 0; i < x.length; i++) x[i] += step * p[i];
    for (let i = 0; i < r.length; i++) r[i] -= step * q[i];
    g = transposeMultiply(A, r);
    const next = dot(g, g);
    for (let i = 0; i < p.length; i++) p[i] = g[i] + (next / size) * p[i];
    size = next;
  }
  return { x, iterations };
}
// ANCHOR_END: cgls

// ANCHOR: discrepancy
/**
 * Morozov's discrepancy principle: fit the data as closely as its noise allows
 * and no closer. The misfit of a Tikhonov solution grows with lambda, so the
 * lambda at which it equals the size of the noise is found by halving.
 */
export function byDiscrepancy(misfitAt, target, low = 1e-10, high = 1e3, halvings = 60) {
  for (let i = 0; i < halvings; i++) {
    const middle = Math.sqrt(low * high);
    if (misfitAt(middle) > target) high = middle;
    else low = middle;
  }
  return low;
}
// ANCHOR_END: discrepancy

// ANCHOR: lcurve
/**
 * The corner of the L-curve, which needs no knowledge of the noise. Points are
 * { misfit, size } in order of growing lambda. Plotted on logarithmic axes they
 * fall steeply while noise is being smoothed away and then run flat as the
 * answer itself is smoothed; the corner is where they turn most sharply.
 * Returns its index.
 */
export function corner(points) {
  const at = points.map((p) => [Math.log(p.misfit), Math.log(p.size)]);
  let best = 0;
  let sharpest = -Infinity;
  for (let i = 1; i < at.length - 1; i++) {
    const [a, b, c] = [at[i - 1], at[i], at[i + 1]];
    const [p, q] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]];
    // The curvature of the circle through three neighbours, positive for a left turn.
    const bend = (2 * (p[0] * q[1] - p[1] * q[0])) / (Math.hypot(...p) * Math.hypot(...q) * Math.hypot(c[0] - a[0], c[1] - a[1]));
    if (bend > sharpest) [best, sharpest] = [i, bend];
  }
  return best;
}
// ANCHOR_END: lcurve

/** `count` values from low to high, evenly spaced in their logarithms. */
export const logSpaced = (low, high, count) => Array.from({ length: count }, (_, i) => low * (high / low) ** (i / (count - 1)));

/**
 * Normally distributed noise, scaled to be `level` times as large as the values,
 * and repeatable from its seed.
 */
export function noise(values, level, seed = 1) {
  let state = seed;
  const uniform = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const e = Float64Array.from(values, () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform()));
  const scale = (level * norm(values)) / norm(e);
  return e.map((value) => value * scale);
}

// ANCHOR: example
/**
 * The example: recover f on 0 <= x <= 1 from its running integral g, that is,
 * differentiate noisy data. f is unknown at the middles of n cells and g is
 * measured at their right-hand ends. g comes from the formula for the integral,
 * not from the matrix, so that the data owes nothing to the method under test.
 */
export function differentiation(n = 100) {
  const h = 1 / n;
  const A = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (__, j) => (j <= i ? h : 0)));
  const truth = Float64Array.from({ length: n }, (_, j) => 1 + Math.sin(3 * Math.PI * (j + 0.5) * h));
  const exact = Float64Array.from({ length: n }, (_, i) => (i + 1) * h + (1 - Math.cos(3 * Math.PI * (i + 1) * h)) / (3 * Math.PI));
  return { A, truth, exact };
}
// ANCHOR_END: example

/** The error of each method on the example, relative to f, at each noise level. */
export function study(levels = [0.1, 0.01, 0.001], n = 100) {
  const { A, truth, exact } = differentiation(n);
  const parts = svd(A);
  const curvature = differences(n, 2);
  const error = (x) => norm(x.map((value, i) => value - truth[i])) / norm(truth);
  return levels.map((level) => {
    const e = noise(exact, level);
    const b = exact.map((value, i) => value + e[i]);
    const target = norm(e);
    const lambda = byDiscrepancy((l) => misfit(A, tikhonov(parts, b, l), b), target);
    const smooth = byDiscrepancy((l) => misfit(A, penalised(A, b, l, curvature), b), target, 1e-8, 10);
    let kept = 0;
    while (kept < n && misfit(A, truncated(parts, b, kept), b) > target) kept++;
    const curve = logSpaced(parts.s[n - 1], parts.s[0], 60).map((l) => {
      const x = tikhonov(parts, b, l);
      return { x, misfit: misfit(A, x, b), size: norm(x) };
    });
    return {
      level,
      naive: error(naive(parts, b)),
      truncated: error(truncated(parts, b, kept)),
      tikhonov: error(tikhonov(parts, b, lambda)),
      smooth: error(penalised(A, b, smooth, curvature)),
      landweber: error(landweber(A, b, { step: 1 / parts.s[0] ** 2, target }).x),
      cg: error(cgls(A, b, { target }).x),
      lcurve: error(curve[corner(curve)].x),
    };
  });
}
