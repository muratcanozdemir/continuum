// The Navier-Stokes lab's three flows solved on a lattice, beside a reference:
// the exact vortices, or else the projection method of that lab, which shares no
// code with the lattice.

import { eachGrid } from '../progress.mjs';
import { atEquilibrium, moments, stepper } from '../lattice.mjs';
import { createRun } from '../run.mjs';
import { GHIA_CENTRE, taylorGreen } from '../navier-stokes/exact.mjs';
import { CASES, flowFor, problem as projection } from '../navier-stokes/problem.mjs';
import { split } from '../navier-stokes/solver.mjs';

export { CASES };

export const DEFAULTS = { initial: 'cylinder', show: 'speed', collision: 'regularised', reynolds: 150, cells: 32, u0: 0.1 };

export const COLLISIONS = {
  regularised: { label: 'Regularised', options: { regularised: true } },
  bgk: { label: 'One relaxation time (BGK)', options: {} },
  'two-times': { label: 'Two relaxation times', options: { magic: 3 / 16 } },
};

// The diameter, and where the sideways speed is watched: as in flowFor.
const DIAMETER = 0.16;
const PROBE = [0.84, 0.51];

/**
 * The lattice for a flow of the Navier-Stokes lab: its nodes are the middles of
 * that lab's cells. The speed 1 there is u0 spacings a step here.
 */
export function latticeFor({ initial, reynolds, cells, u0, collision }) {
  const flow = flowFor(initial, reynolds, cells);
  const dt = u0 * flow.h;
  // nu dt / h^2 is the viscosity in lattice units.
  const tau = 3 * ((flow.nu * dt) / flow.h ** 2) + 0.5;
  const solid = flow.solid;
  const options = { nx: flow.nx, ny: flow.ny, tau, sides: flow.sides, lid: flow.lid && u0, inflow: flow.inflow && u0, solid, ...COLLISIONS[collision].options };
  return { flow, dt, tau, options };
}

/** The lattice state at the start. */
function begin({ initial, u0 }, { flow }) {
  const { nx, ny, h, nu } = flow;
  if (initial !== 'vortex') return atEquilibrium(nx, ny, () => [1, initial === 'cylinder' ? u0 : 0, 0]);
  const exact = taylorGreen(nu);
  return atEquilibrium(nx, ny, (i, j) => {
    const [x, y] = [(i + 0.5) * h, (j + 0.5) * h];
    // The pressure is a third of the density, in lattice units.
    return [1 + 3 * u0 ** 2 * exact.p(x, y, 0), u0 * exact.u(x, y, 0), u0 * exact.v(x, y, 0)];
  });
}

/** u and v in the middles of the cells, in the units of the flow. */
export function fromLattice(f, u0, solid) {
  const { u, v } = moments(f);
  for (let c = 0; c < u.length; c++) {
    u[c] = solid?.[c] ? 0 : u[c] / u0;
    v[c] = solid?.[c] ? 0 : v[c] / u0;
  }
  return { u, v };
}

/** The same from a state of the projection method, which keeps them on faces. */
export function fromFaces(flow, state) {
  const { nx, ny } = flow;
  const [a, b] = split(flow, state);
  const u = Float64Array.from({ length: nx * ny }, (_, c) => (a[c + Math.floor(c / nx)] + a[c + Math.floor(c / nx) + 1]) / 2);
  const v = Float64Array.from({ length: nx * ny }, (_, c) => (b[c] + b[c + nx]) / 2);
  return { u, v };
}

/** The exact vortices at time t, in the middles of the cells. */
export function exactVortices({ nx, ny, h, nu }, t) {
  const exact = taylorGreen(nu);
  const at = (of) => Float64Array.from({ length: nx * ny }, (_, c) => of(((c % nx) + 0.5) * h, (Math.floor(c / nx) + 0.5) * h, t));
  return { u: at(exact.u), v: at(exact.v) };
}

/** dv/dx - du/dy, one-sided at sides that do not wrap round. */
export function curl({ nx, ny, h, sides }, { u, v }) {
  const wraps = sides.left === 'periodic';
  const next = (i, step, n) => (wraps ? (i + step + n) % n : Math.min(Math.max(i + step, 0), n - 1));
  const apart = (i, n) => (wraps || (i > 0 && i < n - 1) ? 2 : 1) * h;
  return Float64Array.from({ length: nx * ny }, (_, c) => {
    const [i, j] = [c % nx, Math.floor(c / nx)];
    const vx = (v[j * nx + next(i, 1, nx)] - v[j * nx + next(i, -1, nx)]) / apart(i, nx);
    const uy = (u[next(j, 1, ny) * nx + i] - u[next(j, -1, ny) * nx + i]) / apart(j, ny);
    return vx - uy;
  });
}

/** The mean size of the difference in velocity over the cells of fluid. */
export function apart(a, b, solid) {
  let sum = 0;
  let count = 0;
  for (let c = 0; c < a.u.length; c++) {
    if (solid?.[c]) continue;
    sum += Math.hypot(a.u[c] - b.u[c], a.v[c] - b.v[c]);
    count++;
  }
  return sum / count;
}

// ANCHOR: strouhal
/**
 * Watches the sideways speed behind the cylinder. An eddy leaves each time it
 * swings up through 0.1 having been below -0.1; the Strouhal number is that
 * frequency times the diameter over the speed, here over the last three swings.
 */
export function shedding(diameter = DIAMETER) {
  const ups = [];
  let low = false;
  return {
    see(t, v) {
      if (v < -0.1) low = true;
      if (low && v > 0.1) {
        ups.push(t);
        if (ups.length > 4) ups.shift();
        low = false;
      }
    },
    get strouhal() {
      return ups.length < 2 ? undefined : (diameter * (ups.length - 1)) / (ups.at(-1) - ups[0]);
    },
  };
}
// ANCHOR_END: strouhal

/** The projection method, run as far as it is asked. */
function companion(config) {
  const p = projection(config, config.cells);
  const next = p.stepper(p.dt);
  const probe = Math.round(PROBE[1] * config.cells) * p.flow.nx + Math.round(PROBE[0] * config.cells);
  const eddies = shedding();
  let state = p.start;
  let steps = 0;
  return {
    eddies,
    at(t) {
      while ((steps + 0.5) * p.dt < t) {
        state = next(state);
        steps++;
        if (config.initial === 'cylinder') eddies.see(steps * p.dt, split(p.flow, state)[1][probe]);
      }
      return fromFaces(p.flow, state);
    },
  };
}

/** One run: the lattice, with its reference brought to the same time. */
export function race(given) {
  const config = { ...DEFAULTS, ...given };
  const { initial, show, u0, cells } = config;
  const lattice = latticeFor(config);
  const { flow, dt, tau, options } = lattice;
  const { nx } = flow;
  const probe = Math.round(PROBE[1] * cells) * nx + Math.round(PROBE[0] * cells);
  const eddies = shedding();
  const next = stepper(options);
  const start = begin(config, lattice);
  let count = 0;
  const run = createRun(
    start,
    (f) => {
      const out = next(f);
      count++;
      if (initial === 'cylinder') {
        const n = out.length / 9;
        const at = (i) => out[i * n + probe];
        const rho = at(0) + at(1) + at(2) + at(3) + at(4) + at(5) + at(6) + at(7) + at(8);
        eddies.see(count * dt, (at(2) - at(4) + at(5) + at(6) - at(7) - at(8)) / rho / u0);
      }
      return out;
    },
    dt,
  );
  const other = initial === 'vortex' ? null : companion(config);
  let cached = null;
  const reference = () => {
    if (cached?.steps !== run.steps) {
      cached = { steps: run.steps, values: other ? other.at(run.time) : exactVortices(flow, run.time) };
    }
    return cached.values;
  };
  const fields = (state) => (state.u ? state : fromLattice(state, u0, flow.solid));
  const view = (state) => {
    const { u, v } = fields(state);
    const field = show === 'speed' ? u.map((x, c) => Math.hypot(x, v[c])) : curl(flow, { u, v });
    if (flow.solid) flow.solid.forEach((s, c) => s && (field[c] = NaN));
    return field;
  };
  const measure = () => {
    const mine = fields(run.u);
    const theirs = reference();
    const { rho } = moments(run.u);
    const out = {
      // A fluid on a lattice is a little compressible: how far from density 1.
      density: rho.reduce((worst, x, c) => (flow.solid?.[c] ? worst : Math.max(worst, Math.abs(x - 1))), 0),
      difference: apart(mine, theirs, flow.solid),
    };
    if (initial === 'cylinder') {
      out.strouhal = eddies.strouhal;
      out.otherStrouhal = other.eddies.strouhal;
    }
    if (initial === 'cavity') {
      // The four cells round the centre.
      const centre = ({ u }) => [-1, 0].flatMap((j) => [-1, 0].map((i) => u[(cells / 2 + j) * nx + cells / 2 + i])).reduce((a, b) => a + b) / 4;
      out.centre = centre(mine);
      out.otherCentre = centre(theirs);
    }
    return out;
  };
  return Object.assign(run, { config, start, tau, flow, columns: nx, view, reference, measure, ghia: GHIA_CENTRE[config.reynolds] });
}

/**
 * The largest error in velocity for the fading vortices at time `time`. The
 * speed in lattice units falls as the grid is refined, which keeps tau the same
 * and the fluid nearly incompressible.
 */
export function study(given, time = 0.5, grids = [16, 32, 64]) {
  const config = { ...DEFAULTS, ...given, initial: 'vortex' };
  return eachGrid(grids, (n) => {
    const h = (2 * Math.PI) / n;
    const steps = Math.ceil(time / (((config.u0 * 16) / n) * h) - 1e-9);
    const fine = { ...config, cells: n, u0: time / steps / h };
    const lattice = latticeFor(fine);
    const next = stepper(lattice.options);
    let f = begin(fine, lattice);
    for (let i = 0; i < steps; i++) f = next(f);
    const mine = fromLattice(f, fine.u0);
    const exact = exactVortices(lattice.flow, time);
    const error = mine.u.reduce((worst, x, c) => Math.max(worst, Math.abs(x - exact.u[c]), Math.abs(mine.v[c] - exact.v[c])), 0);
    return { n, dx: h, steps, error };
  });
}

