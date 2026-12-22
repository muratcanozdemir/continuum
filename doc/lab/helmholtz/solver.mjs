// -(u_xx + u_yy) - k^2 u = f on an n by n grid with u = 0 on the edges.

/** A u = -(discrete Laplacian of u) - k^2 u, zero on the edges. */
export function apply(u, n, k) {
  const out = new Float64Array(u.length);
  const w = n + 1;
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const c = j * w + i;
      out[c] = (4 * u[c] - u[c - 1] - u[c + 1] - u[c - w] - u[c + w]) * n * n - k * k * u[c];
    }
  }
  return out;
}

export function residual(u, f, n, k) {
  const out = apply(u, n, k).map((v, i) => f[i] - v);
  for (let i = 0; i <= n; i++) out[i] = out[n * (n + 1) + i] = out[i * (n + 1)] = out[i * (n + 1) + n] = 0;
  return out;
}

// ANCHOR: sweep
/** A Gauss-Seidel sweep. It converges only while the matrix is positive. */
export function sweep(u, f, n, k) {
  const w = n + 1;
  const diagonal = 4 * n * n - k * k;
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) {
      const c = j * w + i;
      u[c] = (f[c] + (u[c - 1] + u[c + 1] + u[c - w] + u[c + w]) * n * n) / diagonal;
    }
  }
}
// ANCHOR_END: sweep

// ANCHOR: cgnr
/**
 * Conjugate gradients on A A u = A f. A is symmetric, so A A is positive
 * whatever k is, at the price of a worse conditioned system.
 */
export function normalEquations(f, n, k) {
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  let r = null;
  let p;
  let size;
  return (u) => {
    if (r === null) {
      r = residual(u, f, n, k);
      p = apply(r, n, k);
      size = dot(p, p);
    }
    if (size < 1e-20) return;
    const q = apply(p, n, k);
    const step = size / dot(q, q);
    for (let i = 0; i < r.length; i++) {
      u[i] += step * p[i];
      r[i] -= step * q[i];
    }
    const z = apply(r, n, k);
    const next = dot(z, z);
    for (let i = 0; i < r.length; i++) p[i] = z[i] + (next / size) * p[i];
    size = next;
  };
}
// ANCHOR_END: cgnr

// ANCHOR: direct
/**
 * The grid's own sine modes: transform f, divide each mode by
 * 4 n^2 (sin^2(p pi / 2n) + sin^2(q pi / 2n)) - k^2, and transform back.
 */
export function direct(f, n, k) {
  const sine = Array.from({ length: n }, (_, p) => Float64Array.from({ length: n }, (__, i) => Math.sin((p * i * Math.PI) / n)));
  const at = (i, j) => j * (n + 1) + i;
  // Applies the sine transform along both directions.
  const transform = (values) => {
    const half = new Float64Array(values.length);
    const out = new Float64Array(values.length);
    for (let j = 1; j < n; j++) {
      for (let p = 1; p < n; p++) for (let i = 1; i < n; i++) half[at(p, j)] += sine[p][i] * values[at(i, j)];
    }
    for (let p = 1; p < n; p++) {
      for (let q = 1; q < n; q++) for (let j = 1; j < n; j++) out[at(p, q)] += sine[q][j] * half[at(p, j)];
    }
    return out;
  };
  const modes = transform(f);
  for (let q = 1; q < n; q++) {
    for (let p = 1; p < n; p++) {
      const eigen = 4 * n * n * (Math.sin((p * Math.PI) / (2 * n)) ** 2 + Math.sin((q * Math.PI) / (2 * n)) ** 2);
      modes[at(p, q)] /= eigen - k * k;
    }
  }
  return transform(modes).map((v) => (v * 4) / (n * n));
}
// ANCHOR_END: direct
