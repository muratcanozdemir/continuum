// Elasticity in the plane with square bilinear finite elements. A grid is
// { nx, ny, h }; a field of displacements is every u and then every v at the
// (nx+1)(ny+1) nodes.

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

// ANCHOR: materials
/** Stress from strain (e_xx, e_yy, 2 e_xy), thick (plane strain) or thin. */
export function material(young, poisson, plane) {
  const mu = young / (2 * (1 + poisson));
  const lambda =
    plane === 'stress' ? (young * poisson) / (1 - poisson * poisson) : (young * poisson) / ((1 + poisson) * (1 - 2 * poisson));
  return { mu, lambda };
}
// ANCHOR_END: materials

/** e_xx, e_yy and 2 e_xy at (s, t) in [-1, 1]^2 from the eight corner values. */
function strainRows(s, t, h) {
  const rows = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
  CORNERS.forEach(([a, b], k) => {
    const dx = (a * (1 + b * t)) / (2 * h);
    const dy = (b * (1 + a * s)) / (2 * h);
    rows[0][2 * k] = dx;
    rows[1][2 * k + 1] = dy;
    rows[2][2 * k] = dy;
    rows[2][2 * k + 1] = dx;
  });
  return rows;
}

// ANCHOR: element
/**
 * The 8 by 8 stiffness of one square element, the integral of strain times
 * stress. Full integration takes four points for everything. Selective takes the
 * shear at the centre only, which stops a thin beam from locking.
 */
export function elementStiffness({ mu, lambda }, h, integration) {
  const K = Array.from({ length: 8 }, () => new Float64Array(8));
  const g = 1 / Math.sqrt(3);
  const add = (s, t, weight, D) => {
    const B = strainRows(s, t, h);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) K[i][j] += weight * B[p][i] * D[p][q] * B[q][j];
      }
    }
  };
  const normal = [[lambda + 2 * mu, lambda, 0], [lambda, lambda + 2 * mu, 0], [0, 0, 0]];
  const shear = [[0, 0, 0], [0, 0, 0], [0, 0, mu]];
  for (const [a, b] of CORNERS) {
    add(a * g, b * g, (h * h) / 4, normal);
    if (integration === 'full') add(a * g, b * g, (h * h) / 4, shear);
  }
  if (integration !== 'full') add(0, 0, h * h, shear);
  return K;
}
// ANCHOR_END: element

export const nodes = ({ nx, ny }) => (nx + 1) * (ny + 1);

/** The force K u that the elements exert, without ever building the matrix. */
export function apply(grid, K, field) {
  const { nx, ny } = grid;
  const n = nodes(grid);
  const out = new Float64Array(2 * n);
  const flat = Float64Array.from({ length: 64 }, (_, i) => K[i >> 3][i & 7]);
  const local = new Float64Array(8);
  const at = new Int32Array(8);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const c = j * (nx + 1) + i;
      const corners = [c, c + 1, c + nx + 2, c + nx + 1];
      for (let k = 0; k < 4; k++) {
        at[2 * k] = corners[k];
        at[2 * k + 1] = n + corners[k];
      }
      for (let k = 0; k < 8; k++) local[k] = field[at[k]];
      for (let p = 0; p < 8; p++) {
        let sum = 0;
        for (let q = 0; q < 8; q++) sum += flat[8 * p + q] * local[q];
        out[at[p]] += sum;
      }
    }
  }
  return out;
}

/** The diagonal of K, for preconditioning. */
function diagonal(grid, K) {
  const { nx, ny } = grid;
  const n = nodes(grid);
  const out = new Float64Array(2 * n);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const c = j * (nx + 1) + i;
      [c, c + 1, c + nx + 2, c + nx + 1].forEach((node, k) => {
        out[node] += K[2 * k][2 * k];
        out[n + node] += K[2 * k + 1][2 * k + 1];
      });
    }
  }
  return out;
}

// ANCHOR: cg
/**
 * Conjugate gradients for K u = load, one iteration a call, scaled by the
 * diagonal. `held` marks the values that stay what they are.
 */
export function gradients(grid, K, load, held) {
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const free = (v) => v.map((x, i) => (held[i] ? 0 : x));
  const D = diagonal(grid, K);
  const small = 1e-24 * dot(load, load);
  let r = null;
  let p;
  let size;
  return (u) => {
    if (r === null) {
      r = free(apply(grid, K, u).map((v, i) => load[i] - v));
      p = r.map((v, i) => v / D[i]);
      size = dot(r, p);
    }
    if (dot(r, r) <= small) return;
    const q = free(apply(grid, K, p));
    const step = size / dot(p, q);
    for (let i = 0; i < r.length; i++) {
      u[i] += step * p[i];
      r[i] -= step * q[i];
    }
    const z = r.map((v, i) => v / D[i]);
    const next = dot(r, z);
    for (let i = 0; i < r.length; i++) p[i] = z[i] + (next / size) * p[i];
    size = next;
  };
}
// ANCHOR_END: cg

/** Each node's share of the area: the mass it carries at density 1. */
export function lumpedMass({ nx, ny, h }) {
  return Float64Array.from({ length: (nx + 1) * (ny + 1) }, (_, c) => {
    const [i, j] = [c % (nx + 1), Math.floor(c / (nx + 1))];
    return h * h * (i === 0 || i === nx ? 0.5 : 1) * (j === 0 || j === ny ? 0.5 : 1);
  });
}

// ANCHOR: leapfrog
/** M u_tt = -K u, from rest: the masses at the nodes make each step explicit. */
export function leapfrog(grid, K, held, dt) {
  const mass = lumpedMass(grid);
  const n = nodes(grid);
  let previous = null;
  return (u) => {
    const force = apply(grid, K, u);
    const next = u.map((v, i) => {
      if (held[i]) return v;
      const change = (-dt * dt * force[i]) / mass[i % n];
      return previous === null ? v + change / 2 : 2 * v - previous[i] + change;
    });
    previous = u;
    return next;
  };
}
// ANCHOR_END: leapfrog

/** Strains at the nodes, by differences: the mean of the elements around each. */
export function strains(grid, field) {
  const { nx, ny, h } = grid;
  const n = nodes(grid);
  const sums = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  const count = new Float64Array(n);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const c = j * (nx + 1) + i;
      const [a, b, d, e] = [c, c + 1, c + nx + 2, c + nx + 1];
      const along = (offset) => (field[offset + b] - field[offset + a] + field[offset + d] - field[offset + e]) / (2 * h);
      const up = (offset) => (field[offset + e] - field[offset + a] + field[offset + d] - field[offset + b]) / (2 * h);
      // u_x, v_y, u_y, v_x at the middle of the element.
      const values = [along(0), up(n), up(0), along(n)];
      for (const node of [a, b, d, e]) {
        values.forEach((v, q) => (sums[q][node] += v));
        count[node]++;
      }
    }
  }
  const [ux, vy, uy, vx] = sums.map((s) => s.map((v, i) => v / count[i]));
  return { ux, vy, uy, vx };
}
