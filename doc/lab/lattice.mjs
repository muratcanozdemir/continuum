// The lattice Boltzmann method on the D2Q9 lattice: particles at each node with
// nine velocities, which collide and move on. A state holds the nine densities,
// one field of nx * ny after another. The spacing, time step and speed are 1.

// ANCHOR: lattice
/** The nine velocities and their weights. */
export const C = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
export const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
const OPPOSITE = [0, 3, 4, 1, 2, 7, 8, 5, 6];

/** What collisions drive the densities towards, for a density and a velocity. */
export function equilibrium(i, rho, u, v) {
  const cu = 3 * (C[i][0] * u + C[i][1] * v);
  return W[i] * rho * (1 + cu + (cu * cu) / 2 - 1.5 * (u * u + v * v));
}
// ANCHOR_END: lattice

/** The viscosity that a relaxation time gives. */
export const viscosity = (tau) => (tau - 0.5) / 3;

// Each velocity with its x or its y turned round.
const MIRROR_X = [0, 3, 2, 1, 4, 6, 5, 8, 7];
const MIRROR_Y = [0, 1, 4, 3, 2, 8, 7, 6, 5];

// ANCHOR: links
/**
 * Where each density goes in a step, worked out once. `to` is the place in the
 * next state; `gain` is what a moving lid adds to what bounces off it. What
 * meets the side the flow comes in by is replaced by the densities of the far
 * stream (`fed`), and `open` marks what meets the side it leaves by.
 */
export function links({ nx, ny, sides, lid = 0, inflow = 0, solid }) {
  const n = nx * ny;
  const to = new Int32Array(9 * n);
  const gain = new Float64Array(9 * n);
  const open = new Uint8Array(9 * n);
  const fed = new Uint8Array(9 * n);
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const at = y * nx + x;
      for (let i = 0; i < 9; i++) {
        const [cx, cy] = C[i];
        let [a, b, j] = [x + cx, y + cy, i];
        let back = false;
        const beyondX = a < 0 ? sides.left : a >= nx ? sides.right : null;
        const beyondY = b < 0 ? sides.bottom : b >= ny ? sides.top : null;
        if (beyondX === 'periodic') a = (a + nx) % nx;
        else if (beyondX === 'wall') back = true;
        else if (beyondX === 'inflow') {
          back = true;
          fed[i * n + at] = 1;
          gain[i * n + at] = equilibrium(OPPOSITE[i], 1, inflow, 0);
        } else if (beyondX === 'outflow') {
          back = true;
          open[i * n + at] = 1;
        }
        if (beyondY === 'periodic') b = (b + ny) % ny;
        else if (beyondY === 'wall') {
          back = true;
          if (cy > 0) gain[i * n + at] = -6 * W[i] * cx * lid;
        } else if (beyondY === 'slip' && !back) {
          // Thrown back as by a mirror: it goes on along the side.
          [b, j] = [y, MIRROR_Y[i]];
          if (a < 0 || a >= nx) [a, j] = [x, MIRROR_X[j]];
        }
        if (!back && solid?.[b * nx + a]) back = true;
        to[i * n + at] = back ? OPPOSITE[i] * n + at : j * n + b * nx + a;
      }
    }
  }
  return { to, gain, open, fed };
}
// ANCHOR_END: links

// ANCHOR: regularised
/**
 * What is left of the departure from equilibrium when only its stress is kept:
 * the three sums xx, xy and yy of c c times it, spread back over the velocities.
 * The rest is noise that the fluid does not need and that can grow.
 */
export const stressPart = (i, xx, xy, yy) =>
  4.5 * W[i] * ((C[i][0] * C[i][0] - 1 / 3) * xx + 2 * C[i][0] * C[i][1] * xy + (C[i][1] * C[i][1] - 1 / 3) * yy);
// ANCHOR_END: regularised

// ANCHOR: step
/**
 * One step: at every node relax towards equilibrium, then send each density
 * along its velocity. The part of a density that is the same both ways relaxes
 * over the time tau, which sets the viscosity. The part that differs relaxes
 * over tau too, unless `magic` is given: then over the time that makes
 * (tau - 1/2)(other - 1/2) equal to it (two relaxation times). With
 * `regularised`, only the stress of the departure from equilibrium is kept.
 *
 * `walls` puts walls half a spacing below the first row and above the last;
 * `sides` says what each side is: periodic, wall, slip, inflow or outflow.
 * `force` pushes the fluid along x.
 */
export function stepper({ nx, ny, tau, walls = false, force = 0, magic, regularised = false, sides, lid, inflow, solid }) {
  const n = nx * ny;
  const around = sides ?? { left: 'periodic', right: 'periodic', bottom: walls ? 'wall' : 'periodic', top: walls ? 'wall' : 'periodic' };
  const { to, gain, open, fed } = links({ nx, ny, sides: around, lid, inflow, solid });
  const other = magic === undefined ? tau : 0.5 + magic / (tau - 0.5);
  return (f) => {
    const next = new Float64Array(9 * n);
    const near = new Float64Array(9);
    const rest = new Float64Array(9);
    for (let at = 0; at < n; at++) {
      if (solid?.[at]) {
        for (let i = 0; i < 9; i++) next[i * n + at] = f[i * n + at];
        continue;
      }
      for (let i = 0; i < 9; i++) near[i] = f[i * n + at];
      const rho = near[0] + near[1] + near[2] + near[3] + near[4] + near[5] + near[6] + near[7] + near[8];
      const u = (near[1] - near[3] + near[5] - near[6] - near[7] + near[8] + force / 2) / rho;
      const v = (near[2] - near[4] + near[5] + near[6] - near[7] - near[8]) / rho;
      const square = 1.5 * (u * u + v * v);
      for (let i = 0; i < 9; i++) {
        const cu = 3 * (C[i][0] * u + C[i][1] * v);
        rest[i] = W[i] * rho * (1 + cu + (cu * cu) / 2 - square);
      }
      let xx = 0;
      let xy = 0;
      let yy = 0;
      if (regularised) {
        const d5 = near[5] - rest[5];
        const d6 = near[6] - rest[6];
        const d7 = near[7] - rest[7];
        const d8 = near[8] - rest[8];
        xx = near[1] - rest[1] + near[3] - rest[3] + d5 + d6 + d7 + d8;
        yy = near[2] - rest[2] + near[4] - rest[4] + d5 + d6 + d7 + d8;
        xy = d5 - d6 + d7 - d8;
      }
      for (let i = 0; i < 9; i++) {
        let after;
        if (regularised) after = rest[i] + (1 - 1 / tau) * stressPart(i, xx, xy, yy);
        else {
          const o = OPPOSITE[i];
          const even = (near[i] + near[o] - rest[i] - rest[o]) / 2;
          const odd = (near[i] - near[o] - rest[i] + rest[o]) / 2;
          after = near[i] - even / tau - odd / other;
        }
        if (force) {
          const [cx, cy] = C[i];
          const cu = cx * u + cy * v;
          after += W[i] * force * ((1 - 0.5 / tau) * (9 * cu * cx - 3 * u) + (1 - 0.5 / other) * 3 * cx);
        }
        const k = i * n + at;
        if (fed[k]) next[to[k]] = gain[k];
        else if (open[k]) {
          // Where the flow leaves, the density (and so the pressure) is held at 1.
          const cu = C[i][0] * u + C[i][1] * v;
          next[to[k]] = 2 * W[i] * (1 + 4.5 * cu * cu - square) - after;
        } else next[to[k]] = after + gain[k];
      }
    }
    return next;
  };
}
// ANCHOR_END: step

/** The density and velocity at every node. */
export function moments(f, force = 0) {
  const n = f.length / 9;
  const [rho, u, v] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < 9; i++) {
    for (let at = 0; at < n; at++) {
      rho[at] += f[i * n + at];
      u[at] += f[i * n + at] * C[i][0];
      v[at] += f[i * n + at] * C[i][1];
    }
  }
  for (let at = 0; at < n; at++) {
    u[at] = (u[at] + force / 2) / rho[at];
    v[at] /= rho[at];
  }
  return { rho, u, v };
}

/** A state at equilibrium with flow(x, y) -> [rho, u, v]. */
export function atEquilibrium(nx, ny, flow) {
  const f = new Float64Array(9 * nx * ny);
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const [rho, u, v] = flow(x, y);
      for (let i = 0; i < 9; i++) f[i * nx * ny + y * nx + x] = equilibrium(i, rho, u, v);
    }
  }
  return f;
}

// ANCHOR: taylor-green
/** Vortices in a periodic square of n nodes, which only fade: exact for Navier-Stokes. */
export function taylorGreen(n, speed, nu) {
  const k = (2 * Math.PI) / n;
  return (x, y, t) => {
    const fade = Math.exp(-2 * nu * k * k * t);
    const rho = 1 - 0.75 * speed ** 2 * (Math.cos(2 * k * x) + Math.cos(2 * k * y)) * fade ** 2;
    return [rho, -speed * Math.cos(k * x) * Math.sin(k * y) * fade, speed * Math.sin(k * x) * Math.cos(k * y) * fade];
  };
}
// ANCHOR_END: taylor-green

/** The steady flow between the walls under a force: a parabola. */
export const poiseuille = (ny, force, nu) => (y) => (force / (2 * nu)) * (y + 0.5) * (ny - 0.5 - y);

/**
 * The error in the velocity of the vortices, relative to their speed, when they
 * have faded to 1/e. The speed in lattice units falls as the grid is refined,
 * which keeps the flow the same and the fluid nearly incompressible.
 */
export function study(tau, grids = [16, 32, 64, 128]) {
  const nu = viscosity(tau);
  return grids.map((n) => {
    const speed = 0.64 / n;
    const exact = taylorGreen(n, speed, nu);
    const steps = Math.round(n * n / (8 * Math.PI ** 2 * nu));
    const next = stepper({ nx: n, ny: n, tau });
    let f = atEquilibrium(n, n, (x, y) => exact(x, y, 0));
    for (let i = 0; i < steps; i++) f = next(f);
    const { u } = moments(f);
    const error = u.reduce((worst, value, at) => Math.max(worst, Math.abs(value - exact(at % n, Math.floor(at / n), steps)[1])), 0);
    return { n, dx: 1 / n, steps, error: error / speed };
  });
}
