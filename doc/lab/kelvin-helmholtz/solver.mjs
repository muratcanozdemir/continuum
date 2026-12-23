// The compressible Euler equations on a periodic square of n by n cells, with a
// dye carried along. The state is five fields, one after another: density,
// momentum along x and along y, energy, and density times dye.

import { LIMITERS } from '../finitevolume.mjs';
import { INTEGRATORS } from '../integrators.mjs';

export const GAMMA = 1.4;
export const SCHEMES = {
  hllc: { contact: true, limiter: 'monotonized-central' },
  hll: { contact: false, limiter: 'monotonized-central' },
  'first-order': { contact: false, limiter: 'none' },
};

/** Density, the two velocities, pressure and dye from the five conserved fields. */
export function primitives(state, n) {
  const N = n * n;
  const out = new Float64Array(5 * N);
  for (let c = 0; c < N; c++) {
    const rho = state[c];
    const u = state[N + c] / rho;
    const v = state[2 * N + c] / rho;
    out[c] = rho;
    out[N + c] = u;
    out[2 * N + c] = v;
    out[3 * N + c] = (GAMMA - 1) * (state[3 * N + c] - (rho * (u * u + v * v)) / 2);
    out[4 * N + c] = state[4 * N + c] / rho;
  }
  return out;
}

// ANCHOR: flux
// Room for the two sides of a face, made once: a step has many faces.
const [fl, fr, ql, qr, star] = Array.from({ length: 5 }, () => new Float64Array(5));

/** Fills the conserved values and the flux of one side of a face. */
function side(values, q, f) {
  const r = values[0];
  const u = values[1];
  const v = values[2];
  const p = values[3];
  const s = values[4];
  const e = p / (GAMMA - 1) + (r * (u * u + v * v)) / 2;
  q[0] = r;
  q[1] = r * u;
  q[2] = r * v;
  q[3] = e;
  q[4] = r * s;
  f[0] = r * u;
  f[1] = r * u * u + p;
  f[2] = r * u * v;
  f[3] = (e + p) * u;
  f[4] = r * u * s;
}

/**
 * The flux through a face, from [density, velocity through it, velocity along
 * it, pressure, dye] on each side: HLL, or with `contact` HLLC, which also
 * keeps apart what differs only in what it carries.
 */
export function faceFlux(left, right, contact, out) {
  const rl = left[0];
  const ul = left[1];
  const pl = left[3];
  const rr = right[0];
  const ur = right[1];
  const pr = right[3];
  const cl = Math.sqrt((GAMMA * pl) / rl);
  const cr = Math.sqrt((GAMMA * pr) / rr);
  const slow = Math.min(ul - cl, ur - cr);
  const fast = Math.max(ul + cl, ur + cr);
  side(left, ql, fl);
  side(right, qr, fr);
  // With every wave going the same way, the flux is that of one side.
  if (slow >= 0) return copy(fl, out);
  if (fast <= 0) return copy(fr, out);
  if (!contact) {
    for (let k = 0; k < 5; k++) out[k] = (fast * fl[k] - slow * fr[k] + slow * fast * (qr[k] - ql[k])) / (fast - slow);
    return out;
  }
  const a = rl * (slow - ul);
  const b = rr * (fast - ur);
  const middle = (pr - pl + ul * a - ur * b) / (a - b);
  const behind = middle >= 0;
  const state = behind ? left : right;
  const q = behind ? ql : qr;
  const f = behind ? fl : fr;
  const wave = behind ? slow : fast;
  const r = state[0];
  const u = state[1];
  const v = state[2];
  const p = state[3];
  const s = state[4];
  const rho = (r * (wave - u)) / (wave - middle);
  star[0] = rho;
  star[1] = rho * middle;
  star[2] = rho * v;
  star[3] = rho * (q[3] / r + (middle - u) * (middle + p / (r * (wave - u))));
  star[4] = rho * s;
  for (let k = 0; k < 5; k++) out[k] = f[k] + wave * (star[k] - q[k]);
  return out;
}

function copy(from, to) {
  for (let k = 0; k < 5; k++) to[k] = from[k];
  return to;
}
// ANCHOR_END: flux

const tables = new Map();

/** For each cell, the cells one before and one and two after it, along x and along y. */
function neighbours(n) {
  if (!tables.has(n)) {
    tables.set(
      n,
      [false, true].map((vertical) =>
        [-1, 1, 2].map((by) =>
          Int32Array.from({ length: n * n }, (_, c) => {
            const [i, j] = [c % n, Math.floor(c / n)];
            return vertical ? ((j + by + n) % n) * n + i : j * n + ((i + by + n) % n);
          }),
        ),
      ),
    );
  }
  return tables.get(n);
}

// ANCHOR: rate
/** d(state)/dt: in each direction, what flows in less what flows out. */
export function rate(state, n, scheme) {
  const N = n * n;
  const { contact, limiter } = SCHEMES[scheme];
  const slope = LIMITERS[limiter];
  const w = primitives(state, n);
  const out = new Float64Array(5 * N);
  const left = new Float64Array(5);
  const right = new Float64Array(5);
  const flux = new Float64Array(5);
  // Along x, the velocity through a face is u; along y it is v.
  const orders = [[0, 1, 2, 3, 4], [0, 2, 1, 3, 4]];
  neighbours(n).forEach(([back, next, after], direction) => {
    const order = orders[direction];
    for (let c = 0; c < N; c++) {
      for (let k = 0; k < 5; k++) {
        const at = order[k] * N;
        const a = w[at + back[c]];
        const b = w[at + c];
        const d = w[at + next[c]];
        const e = w[at + after[c]];
        left[k] = b + slope(b - a, d - b) / 2;
        right[k] = d - slope(d - b, e - d) / 2;
      }
      faceFlux(left, right, contact, flux);
      for (let k = 0; k < 5; k++) {
        const at = order[k] * N;
        out[at + c] -= flux[k] * n;
        out[at + next[c]] += flux[k] * n;
      }
    }
  });
  return out;
}
// ANCHOR_END: rate

/** One step of Heun's method, from the time integrators. */
export const step = (state, n, dt, scheme) => INTEGRATORS.heun((u) => rate(u, n, scheme), state, dt);
