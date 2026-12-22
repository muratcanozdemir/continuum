// Incompressible flow, u_t + (u . grad) u = -grad p + nu Lap u with div u = 0,
// on a staggered grid of nx by ny square cells of side h: u on the upright faces,
// v on the level ones, p in the middles.
//
// A flow is { nx, ny, h, nu, sides, lid, inflow, solid } where each of
// sides.left, right, bottom, top is 'periodic', 'wall', 'slip', 'inflow' or
// 'outflow'; lid is the speed of a top wall; solid marks cells.

import { LIMITERS } from '../finitevolume.mjs';

/** Sizes of the three fields, which lie one after another in a state. */
export function layout({ nx, ny }) {
  const u = (nx + 1) * ny;
  const v = nx * (ny + 1);
  return { u, v, length: u + v + nx * ny };
}

export function split(flow, state) {
  const size = layout(flow);
  return [state.subarray(0, size.u), state.subarray(size.u, size.u + size.v), state.subarray(size.u + size.v)];
}

const wrap = (i, n) => ((i % n) + n) % n;

/** u and v anywhere, taking what is beyond a side from what the side is. */
function reader(flow, u, v) {
  const { nx, ny, sides, lid = 0, inflow = 0 } = flow;
  const U = (i, j) => {
    if (sides.left === 'periodic') i = wrap(i, nx);
    else if (i < 0) return sides.left === 'inflow' ? inflow : -u[wrap(j, ny) * (nx + 1) - i];
    else if (i > nx) return sides.right === 'outflow' ? U(nx, j) : -U(2 * nx - i, j);
    if (sides.bottom === 'periodic') j = wrap(j, ny);
    else if (j < 0) return sides.bottom === 'wall' ? -U(i, -1 - j) : U(i, -1 - j);
    else if (j >= ny) {
      const mirrored = U(i, 2 * ny - 1 - j);
      return sides.top === 'wall' ? 2 * lid - mirrored : mirrored;
    }
    return u[j * (nx + 1) + i];
  };
  const V = (i, j) => {
    if (sides.bottom === 'periodic') j = wrap(j, ny);
    else if (j < 0) return -V(i, -j);
    else if (j > ny) return -V(i, 2 * ny - j);
    if (sides.left === 'periodic') i = wrap(i, nx);
    else if (i < 0) return sides.left === 'slip' ? V(-1 - i, j) : -V(-1 - i, j);
    else if (i >= nx) return sides.right === 'outflow' ? V(nx - 1, j) : sides.right === 'slip' ? V(2 * nx - 1 - i, j) : -V(2 * nx - 1 - i, j);
    return v[j * nx + i];
  };
  return [U, V];
}

// ANCHOR: carried
/**
 * The value carried across a face between q1 and q2 by the speed `by`: taken from
 * upstream, along the limited slope there.
 */
export function carried(q0, q1, q2, q3, by) {
  const slope = LIMITERS['monotonized-central'];
  return by >= 0 ? q1 + slope(q1 - q0, q2 - q1) / 2 : q2 - slope(q2 - q1, q3 - q2) / 2;
}
// ANCHOR_END: carried

/** Which faces are held, and at what: sides and the faces of solid cells. */
export function hold(flow, u, v) {
  const { nx, ny, sides, solid, inflow = 0 } = flow;
  for (let j = 0; j < ny; j++) {
    if (sides.left === 'inflow') u[j * (nx + 1)] = inflow;
    else if (sides.left !== 'periodic') u[j * (nx + 1)] = 0;
    if (sides.right === 'periodic') u[j * (nx + 1) + nx] = u[j * (nx + 1)];
    else if (sides.right !== 'outflow') u[j * (nx + 1) + nx] = 0;
  }
  for (let i = 0; i < nx; i++) {
    if (sides.bottom === 'periodic') v[ny * nx + i] = v[i];
    else v[i] = v[ny * nx + i] = 0;
  }
  if (!solid) return;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!solid[j * nx + i]) continue;
      u[j * (nx + 1) + i] = u[j * (nx + 1) + i + 1] = 0;
      v[j * nx + i] = v[(j + 1) * nx + i] = 0;
    }
  }
}

// ANCHOR: momentum
/** du/dt and dv/dt without the pressure: what is carried in, and viscosity. */
export function momentum(flow, u, v) {
  const { nx, ny, h, nu } = flow;
  const [U, V] = reader(flow, u, v);
  const du = new Float64Array(u.length);
  const dv = new Float64Array(v.length);
  const viscous = (Q, i, j) => (nu * (Q(i - 1, j) + Q(i + 1, j) + Q(i, j - 1) + Q(i, j + 1) - 4 * Q(i, j))) / (h * h);
  // Flux of q in x through the point half a cell past (i, j), and in y.
  const alongX = (Q, i, j, by) => by * carried(Q(i - 1, j), Q(i, j), Q(i + 1, j), Q(i + 2, j), by);
  const alongY = (Q, i, j, by) => by * carried(Q(i, j - 1), Q(i, j), Q(i, j + 1), Q(i, j + 2), by);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const east = alongX(U, i, j, (U(i, j) + U(i + 1, j)) / 2);
      const west = alongX(U, i - 1, j, (U(i - 1, j) + U(i, j)) / 2);
      const north = alongY(U, i, j, (V(i - 1, j + 1) + V(i, j + 1)) / 2);
      const south = alongY(U, i, j - 1, (V(i - 1, j) + V(i, j)) / 2);
      du[j * (nx + 1) + i] = -(east - west + north - south) / h + viscous(U, i, j);
    }
  }
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i < nx; i++) {
      const east = alongX(V, i, j, (U(i + 1, j - 1) + U(i + 1, j)) / 2);
      const west = alongX(V, i - 1, j, (U(i, j - 1) + U(i, j)) / 2);
      const north = alongY(V, i, j, (V(i, j) + V(i, j + 1)) / 2);
      const south = alongY(V, i, j - 1, (V(i, j - 1) + V(i, j)) / 2);
      dv[j * nx + i] = -(east - west + north - south) / h + viscous(V, i, j);
    }
  }
  return [du, dv];
}
// ANCHOR_END: momentum

/** The largest net outflow from any fluid cell, per unit area. */
export function divergence(flow, u, v) {
  const { nx, ny, h, solid } = flow;
  let worst = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (solid?.[j * nx + i]) continue;
      const out = (u[j * (nx + 1) + i + 1] - u[j * (nx + 1) + i] + v[(j + 1) * nx + i] - v[j * nx + i]) / h;
      worst = Math.max(worst, Math.abs(out));
    }
  }
  return worst;
}

const stencils = new WeakMap();

/**
 * For each fluid cell, the neighbours the pressure can push against, worked out
 * once. A neighbour that there is none of points at a slot that stays zero.
 */
function stencil(flow) {
  if (stencils.has(flow)) return stencils.get(flow);
  const { nx, ny, sides, solid } = flow;
  const periodicX = sides.left === 'periodic';
  const periodicY = sides.bottom === 'periodic';
  const open = sides.right === 'outflow';
  const fluid = (i, j) => !solid?.[j * nx + i];
  const cells = [];
  const near = [];
  const count = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!fluid(i, j)) continue;
      let total = 0;
      for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        let [a, b] = [i + di, j + dj];
        if (periodicX) a = wrap(a, nx);
        if (periodicY) b = wrap(b, ny);
        const inside = a >= 0 && a < nx && b >= 0 && b < ny && fluid(a, b);
        near.push(inside ? b * nx + a : nx * ny);
        // Where the flow leaves, p = 0 on the face itself.
        total += inside ? 1 : open && a === nx ? 2 : 0;
      }
      cells.push(j * nx + i);
      count.push(total);
    }
  }
  const made = { cells: Int32Array.from(cells), near: Int32Array.from(near), count: Float64Array.from(count), fluid };
  stencils.set(flow, made);
  return made;
}

// ANCHOR: project
/**
 * Takes the gradient of a pressure away from (u, v) so that nothing piles up:
 * Lap p = div(u, v) / dt, by over-relaxation from the last p, with no gradient
 * through walls and p = 0 where the flow leaves.
 */
export function project(flow, u, v, p, dt, tolerance, limit = 4000) {
  const { nx, ny, h, sides } = flow;
  const periodicX = sides.left === 'periodic';
  const periodicY = sides.bottom === 'periodic';
  const open = sides.right === 'outflow';
  const { cells, near, count, fluid } = stencil(flow);
  const source = new Float64Array(cells.length);
  cells.forEach((c, m) => {
    const [i, j] = [c % nx, Math.floor(c / nx)];
    source[m] = (h * (u[j * (nx + 1) + i + 1] - u[j * (nx + 1) + i] + v[c + nx] - v[c])) / dt;
  });
  const q = new Float64Array(nx * ny + 1);
  q.set(p);
  const omega = 2 / (1 + Math.sin(Math.PI / Math.max(nx, ny)));
  for (let pass = 0; pass < limit; pass++) {
    let worst = 0;
    for (let m = 0; m < cells.length; m++) {
      const c = cells[m];
      const k = 4 * m;
      const change = q[near[k]] + q[near[k + 1]] + q[near[k + 2]] + q[near[k + 3]] - source[m] - count[m] * q[c];
      worst = Math.max(worst, Math.abs(change));
      q[c] += (omega * change) / count[m];
    }
    // What is left of the divergence after this pass is about worst dt / h^2.
    if ((worst * dt) / (h * h) < tolerance) break;
  }
  p.set(q.subarray(0, nx * ny));
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const c = j * nx + i;
      if (periodicX) u[j * (nx + 1) + i] -= (dt * (p[j * nx + wrap(i, nx)] - p[j * nx + wrap(i - 1, nx)])) / h;
      else if (i > 0 && i < nx && fluid(i, j) && fluid(i - 1, j)) u[j * (nx + 1) + i] -= (dt * (p[c] - p[c - 1])) / h;
      else if (i === nx && open) u[j * (nx + 1) + i] += (dt * 2 * p[c - 1]) / h;
    }
  }
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i < nx; i++) {
      const [above, below] = [periodicY ? wrap(j, ny) : j, periodicY ? wrap(j - 1, ny) : j - 1];
      if (below < 0 || above >= ny || !fluid(i, above) || !fluid(i, below)) continue;
      v[j * nx + i] -= (dt * (p[above * nx + i] - p[below * nx + i])) / h;
    }
  }
}
// ANCHOR_END: project

// ANCHOR: step
/** Heun's method, each of its two stages made divergence-free. */
export function step(flow, state, dt, tolerance = 1e-2) {
  const next = Float64Array.from(state);
  const [u, v, p] = split(flow, next);
  const stage = (du, dv, scale) => {
    const [u0, v0] = split(flow, state);
    for (let i = 0; i < u.length; i++) u[i] = u0[i] + scale * du[i];
    for (let i = 0; i < v.length; i++) v[i] = v0[i] + scale * dv[i];
    hold(flow, u, v);
    project(flow, u, v, p, dt, tolerance);
  };
  const first = momentum(flow, ...split(flow, state).slice(0, 2));
  stage(first[0], first[1], dt);
  const second = momentum(flow, u, v);
  stage(first[0].map((d, i) => (d + second[0][i]) / 2), first[1].map((d, i) => (d + second[1][i]) / 2), dt);
  return next;
}
// ANCHOR_END: step

/** dv/dx - du/dy at the middle of each cell, from its neighbours' velocities. */
export function vorticity(flow, u, v) {
  const { nx, ny, h } = flow;
  const [U, V] = reader(flow, u, v);
  const uc = (i, j) => (U(i, j) + U(i + 1, j)) / 2;
  const vc = (i, j) => (V(i, j) + V(i, j + 1)) / 2;
  return Float64Array.from({ length: nx * ny }, (_, c) => {
    const [i, j] = [c % nx, Math.floor(c / nx)];
    return (vc(i + 1, j) - vc(i - 1, j) - uc(i, j + 1) + uc(i, j - 1)) / (2 * h);
  });
}

/** The speed at the middle of each cell. */
export function speed({ nx, ny }, u, v) {
  return Float64Array.from({ length: nx * ny }, (_, c) => {
    const [i, j] = [c % nx, Math.floor(c / nx)];
    return Math.hypot((u[j * (nx + 1) + i] + u[j * (nx + 1) + i + 1]) / 2, (v[c] + v[c + nx]) / 2);
  });
}
