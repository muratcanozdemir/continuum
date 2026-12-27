// Fields on a rectangle of nodes. A field is { nx, ny, data }: nx by ny cells,
// so (nx+1) by (ny+1) nodes, row after row.

import { secondDifference, solveImplicit } from './stencil.mjs';

// ANCHOR: field
export function field(nx, ny, f = () => 0) {
  const data = new Float64Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) data[j * (nx + 1) + i] = f(i / nx, j / ny);
  return { nx, ny, data };
}
// ANCHOR_END: field

/** Views of one row or one column as a line that can be read and written. */
function line(values, start, stride, length) {
  return Float64Array.from({ length }, (_, i) => values[start + i * stride]);
}

// ANCHOR: lines
/** Replaces every line of nodes along x (or y) by what f makes of it. */
export function alongX({ nx, ny, data }, f) {
  const out = new Float64Array(data.length);
  for (let j = 0; j <= ny; j++) out.set(f(line(data, j * (nx + 1), 1, nx + 1), j), j * (nx + 1));
  return { nx, ny, data: out };
}

export function alongY({ nx, ny, data }, f) {
  const out = new Float64Array(data.length);
  for (let i = 0; i <= nx; i++) {
    f(line(data, i, nx + 1, ny + 1), i).forEach((value, j) => (out[j * (nx + 1) + i] = value));
  }
  return { nx, ny, data: out };
}
// ANCHOR_END: lines

// ANCHOR: laplacian2d
/**
 * The five-point Laplacian, u_xx + u_yy, for cells dx by dy. `kind` is the
 * boundary on all four sides, as for a line.
 */
export function laplacian(u, dx, dy, kind) {
  const second = (spacing) => (values) => values.map((_, i) => secondDifference(values, i, kind) / spacing ** 2);
  const x = alongX(u, second(dx));
  const y = alongY(u, second(dy));
  return { nx: u.nx, ny: u.ny, data: x.data.map((value, i) => value + y.data[i]) };
}
// ANCHOR_END: laplacian2d

// ANCHOR: adi
/**
 * One step of the heat equation u_t = u_xx + u_yy (diffusivity in rx and ry =
 * alpha dt / dx^2) by alternating directions (Peaceman and Rachford): implicit
 * along x and explicit along y for half a step, then the other way round. Every
 * system to solve is tridiagonal, and no step size makes it unstable.
 */
export function adiStep(u, rx, ry, kind) {
  const explicit = (r) => (values) => values.map((v, i) => v + (r / 2) * secondDifference(values, i, kind));
  const implicit = (r) => (values) => solveImplicit(values, r / 2, kind);
  // Fixed sides are not stepped: each sweep's result, half-way ones included,
  // gets back what was there, or sides that vary along their length leak in.
  const sides = (v) => {
    if (kind !== 'dirichlet') return v;
    const { nx, ny } = u;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) if (i === 0 || j === 0 || i === nx || j === ny) v.data[j * (nx + 1) + i] = u.data[j * (nx + 1) + i];
    }
    return v;
  };
  const half = alongX(sides(alongY(u, explicit(ry))), implicit(rx));
  return sides(alongY(sides(alongX(half, explicit(rx))), implicit(ry)));
}
// ANCHOR_END: adi
