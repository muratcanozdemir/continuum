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

// ANCHOR: step
/**
 * One step: at every node relax towards equilibrium over the time tau, then send
 * each density one node along its velocity. With walls, half a spacing below the
 * first row and above the last, what would leave comes back the way it went.
 * `force` pushes the fluid along x.
 */
export function stepper({ nx, ny, tau, walls = false, force = 0 }) {
  const n = nx * ny;
  return (f) => {
    const next = new Float64Array(9 * n);
    const near = new Float64Array(9);
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const at = y * nx + x;
        let [rho, mx, my] = [0, 0, 0];
        for (let i = 0; i < 9; i++) {
          near[i] = f[i * n + at];
          rho += near[i];
          mx += near[i] * C[i][0];
          my += near[i] * C[i][1];
        }
        const [u, v] = [(mx + force / 2) / rho, my / rho];
        for (let i = 0; i < 9; i++) {
          const [cx, cy] = C[i];
          const cu = cx * u + cy * v;
          const push = (1 - 0.5 / tau) * W[i] * (3 * (cx - u) + 9 * cu * cx) * force;
          const after = near[i] - (near[i] - equilibrium(i, rho, u, v)) / tau + push;
          if (walls && (y + cy < 0 || y + cy >= ny)) next[OPPOSITE[i] * n + at] = after;
          else next[i * n + ((y + cy + ny) % ny) * nx + ((x + cx + nx) % nx)] = after;
        }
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
