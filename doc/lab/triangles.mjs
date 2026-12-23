// Linear finite elements on triangles: -(u_xx + u_yy) = f with u given round the
// boundary. A mesh is { x, y, triangles }, three node numbers to a triangle,
// going round anticlockwise.

// ANCHOR: mesh
/**
 * A mesh from a lattice of nx by ny four-sided cells, each cut into two
 * triangles. `point(i, j)` places a node and `keep(i, j)` says which cells
 * there are. With `closes`, the last row of nodes is the first one again.
 */
export function latticeMesh(nx, ny, point, { keep = () => true, closes = false } = {}) {
  const x = [];
  const y = [];
  const numbers = new Map();
  const node = (i, j) => {
    const key = (closes ? j % ny : j) * (nx + 1) + i;
    if (!numbers.has(key)) {
      numbers.set(key, x.length);
      const [a, b] = point(i, j);
      x.push(a);
      y.push(b);
    }
    return numbers.get(key);
  };
  const triangles = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!keep(i, j)) continue;
      const [a, b, c, d] = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)];
      triangles.push(a, b, c, a, c, d);
    }
  }
  return { x: Float64Array.from(x), y: Float64Array.from(y), triangles: Int32Array.from(triangles) };
}

/** The nodes on the boundary: those on an edge that only one triangle has. */
export function boundary({ x, triangles }) {
  const count = new Map();
  for (let t = 0; t < triangles.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [triangles[t + k], triangles[t + ((k + 1) % 3)]];
      const edge = Math.min(a, b) * x.length + Math.max(a, b);
      count.set(edge, (count.get(edge) ?? 0) + 1);
    }
  }
  const held = new Uint8Array(x.length);
  for (const [edge, times] of count) {
    if (times === 1) held[Math.floor(edge / x.length)] = held[edge % x.length] = 1;
  }
  return held;
}
// ANCHOR_END: mesh

// ANCHOR: assemble
/**
 * The stiffness matrix and the load. Each node has a hat, 1 there and 0 at every
 * other node, flat over each triangle. A triangle adds, for each pair of its
 * corners, its area times the dot product of the slopes of their hats; and to
 * each corner the integral of f times its hat, taken at the middles of the sides.
 * The matrix is kept row by row: row i has `values[k]` in column `columns[k]`
 * for k from `starts[i]` up to `starts[i + 1]`.
 */
export function assemble({ x, y, triangles }, f = () => 0) {
  const rows = Array.from(x, () => new Map());
  const load = new Float64Array(x.length);
  for (let t = 0; t < triangles.length; t += 3) {
    const p = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const area = ((x[p[1]] - x[p[0]]) * (y[p[2]] - y[p[0]]) - (x[p[2]] - x[p[0]]) * (y[p[1]] - y[p[0]])) / 2;
    const slope = p.map((_, k) => {
      const [a, b] = [p[(k + 1) % 3], p[(k + 2) % 3]];
      return [(y[a] - y[b]) / (2 * area), (x[b] - x[a]) / (2 * area)];
    });
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const add = area * (slope[i][0] * slope[j][0] + slope[i][1] * slope[j][1]);
        rows[p[i]].set(p[j], (rows[p[i]].get(p[j]) ?? 0) + add);
      }
    }
    for (let k = 0; k < 3; k++) {
      const [a, b] = [p[k], p[(k + 1) % 3]];
      // The hats of both ends of a side are one half at its middle.
      const share = (area * f((x[a] + x[b]) / 2, (y[a] + y[b]) / 2)) / 6;
      load[a] += share;
      load[b] += share;
    }
  }
  const starts = new Int32Array(x.length + 1);
  rows.forEach((row, i) => (starts[i + 1] = starts[i] + row.size));
  const columns = new Int32Array(starts[x.length]);
  const values = new Float64Array(starts[x.length]);
  rows.forEach((row, i) => {
    let k = starts[i];
    for (const [column, value] of row) {
      columns[k] = column;
      values[k++] = value;
    }
  });
  return { starts, columns, values, load };
}
// ANCHOR_END: assemble

/** load - K u at the nodes that are free, and 0 at those held. */
export function residual({ starts, columns, values, load }, u, held) {
  return load.map((b, i) => {
    if (held[i]) return 0;
    let sum = b;
    for (let k = starts[i]; k < starts[i + 1]; k++) sum -= values[k] * u[columns[k]];
    return sum;
  });
}

// ANCHOR: solvers
/** One Gauss-Seidel sweep: each free node in turn takes the value that fits. */
export function sweep({ starts, columns, values, load }, u, held) {
  for (let i = 0; i < load.length; i++) {
    if (held[i]) continue;
    let sum = load[i];
    let own = 0;
    for (let k = starts[i]; k < starts[i + 1]; k++) {
      if (columns[k] === i) own = values[k];
      else sum -= values[k] * u[columns[k]];
    }
    u[i] = sum / own;
  }
}

/** Conjugate gradients scaled by the diagonal, one iteration a call. */
export function gradients(system, held) {
  const { starts, columns, values, load } = system;
  const n = load.length;
  const D = load.map((_, i) => {
    for (let k = starts[i]; k < starts[i + 1]; k++) if (columns[k] === i) return values[k];
    return 1;
  });
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const zero = { ...system, load: new Float64Array(n) };
  let r = null;
  let p;
  let size;
  return (u) => {
    if (r === null) {
      r = residual(system, u, held);
      p = r.map((v, i) => v / D[i]);
      size = dot(r, p);
    }
    if (size < 1e-28) return;
    const q = residual(zero, p, held).map((v) => -v);
    const step = size / dot(p, q);
    for (let i = 0; i < n; i++) {
      u[i] += step * p[i];
      r[i] -= step * q[i];
    }
    const z = r.map((v, i) => v / D[i]);
    const next = dot(r, z);
    for (let i = 0; i < n; i++) p[i] = z[i] + (next / size) * p[i];
    size = next;
  };
}
// ANCHOR_END: solvers
