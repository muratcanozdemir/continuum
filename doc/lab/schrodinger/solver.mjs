// i psi_t = -psi_xx / 2 + V psi, on n points of a line whose ends are joined in
// a ring, or between walls, where psi is zero. Between walls the first point is
// on one wall and the point after the last on the other. A state is the real
// parts and then the imaginary parts.

import { fft, wavenumbers } from '../fft.mjs';

export const SCHEMES = ['split-step', 'crank-nicolson', 'explicit'];
export const BOUNDARIES = ['ring', 'walls'];

// ANCHOR: split
/**
 * Half a turn of the phase by V, the free motion exactly in Fourier space, and
 * the other half. Every factor has size 1, so probability is kept.
 */
export function splitStep(V, length, dt) {
  const n = V.length;
  const k = wavenumbers(n, length);
  const turn = (re, im, angle) => {
    for (let i = 0; i < n; i++) {
      const [c, s] = [Math.cos(angle(i)), Math.sin(angle(i))];
      [re[i], im[i]] = [re[i] * c + im[i] * s, im[i] * c - re[i] * s];
    }
  };
  return (state) => {
    const next = Float64Array.from(state);
    const re = next.subarray(0, n);
    const im = next.subarray(n);
    const potential = (i) => (V[i] * dt) / 2;
    turn(re, im, potential);
    fft(re, im);
    turn(re, im, (m) => (k[m] ** 2 * dt) / 2);
    fft(re, im, true);
    turn(re, im, potential);
    return next;
  };
}
// ANCHOR_END: split

/** H psi by second differences; past the ends, round the ring or zero. */
function hamiltonian(V, dx, a, ring) {
  const n = a.length;
  const left = ring ? a[n - 1] : 0;
  const right = ring ? a[0] : 0;
  return a.map((v, i) => V[i] * v - ((i > 0 ? a[i - 1] : left) - 2 * v + (i < n - 1 ? a[i + 1] : right)) / (2 * dx * dx));
}

/** A tridiagonal system with complex diagonal and constant imaginary off-diagonals. */
function solveComplex(diagRe, diagIm, off, re, im) {
  const n = re.length;
  const cr = new Float64Array(n);
  const ci = new Float64Array(n);
  const xr = new Float64Array(n);
  const xi = new Float64Array(n);
  let [pr, pi] = [diagRe[0], diagIm[0]];
  let [br, bi] = [re[0], im[0]];
  for (let i = 0; ; i++) {
    const size = pr * pr + pi * pi;
    xr[i] = (br * pr + bi * pi) / size;
    xi[i] = (bi * pr - br * pi) / size;
    if (i === n - 1) break;
    // c = i off / pivot
    cr[i] = (off * pi) / size;
    ci[i] = (off * pr) / size;
    // The next pivot and right side, having taken away i off times this row.
    pr = diagRe[i + 1] + off * ci[i];
    pi = diagIm[i + 1] - off * cr[i];
    br = re[i + 1] + off * xi[i];
    bi = im[i + 1] - off * xr[i];
  }
  for (let i = n - 2; i >= 0; i--) {
    xr[i] -= cr[i] * xr[i + 1] - ci[i] * xi[i + 1];
    xi[i] -= cr[i] * xi[i + 1] + ci[i] * xr[i + 1];
  }
  return [xr, xi];
}

/**
 * The same with the two corners filled by i off, which join the ends. By
 * Sherman and Morrison: the matrix is a tridiagonal one plus u v^T, so two
 * tridiagonal solves do it.
 */
function solveComplexCyclic(diagRe, diagIm, off, re, im) {
  const n = re.length;
  // u = (g, 0, ..., i off), v = (1, 0, ..., i off / g), with g = -diag[0].
  const [gr, gi] = [-diagRe[0], -diagIm[0]];
  const size = gr * gr + gi * gi;
  const dr = Float64Array.from(diagRe);
  const di = Float64Array.from(diagIm);
  dr[0] -= gr;
  di[0] -= gi;
  dr[n - 1] += (off * off * gr) / size;
  di[n - 1] -= (off * off * gi) / size;
  const ur = new Float64Array(n);
  const ui = new Float64Array(n);
  ur[0] = gr;
  ui[0] = gi;
  ui[n - 1] = off;
  const [yr, yi] = solveComplex(dr, di, off, re, im);
  const [zr, zi] = solveComplex(dr, di, off, ur, ui);
  const [vr, vi] = [(off * gi) / size, (off * gr) / size];
  const dot = (xr, xi) => [xr[0] + vr * xr[n - 1] - vi * xi[n - 1], xi[0] + vr * xi[n - 1] + vi * xr[n - 1]];
  const [ar, ai] = dot(yr, yi);
  let [br, bi] = dot(zr, zi);
  br += 1;
  const under = br * br + bi * bi;
  const [fr, fi] = [(ar * br + ai * bi) / under, (ai * br - ar * bi) / under];
  return [yr.map((v, i) => v - (zr[i] * fr - zi[i] * fi)), yi.map((v, i) => v - (zr[i] * fi + zi[i] * fr))];
}

// ANCHOR: crank-nicolson
/** (1 + i dt H / 2) next = (1 - i dt H / 2) now: unitary, at any step. */
export function crankNicolson(V, dx, dt, ring) {
  const n = V.length;
  const half = dt / 2;
  const diagIm = V.map((v) => half * (v + 1 / (dx * dx)));
  const diagRe = new Float64Array(n).fill(1);
  const off = -half / (2 * dx * dx);
  const solve = ring ? solveComplexCyclic : solveComplex;
  return (state) => {
    const re = state.subarray(0, n);
    const im = state.subarray(n);
    const hr = hamiltonian(V, dx, re, ring);
    const hi = hamiltonian(V, dx, im, ring);
    const [a, b] = solve(
      diagRe,
      diagIm,
      off,
      re.map((v, i) => v + half * hi[i]),
      im.map((v, i) => v - half * hr[i]),
    );
    const next = new Float64Array(2 * n);
    next.set(a);
    next.set(b, n);
    return next;
  };
}
// ANCHOR_END: crank-nicolson

// ANCHOR: explicit
/** Forward Euler: every mode grows, however short the step. */
export function explicit(V, dx, dt, ring) {
  const n = V.length;
  return (state) => {
    const hr = hamiltonian(V, dx, state.subarray(0, n), ring);
    const hi = hamiltonian(V, dx, state.subarray(n), ring);
    return state.map((v, i) => (i < n ? v + dt * hi[i] : v - dt * hr[i - n]));
  };
}
// ANCHOR_END: explicit

// ANCHOR: walls
/**
 * Split-step between walls: carry psi on past the far wall upside down, and V
 * as in a mirror. That is a ring twice as long on which psi stays odd, so it is
 * zero at both walls.
 */
function splitStepWalls(V, length, dt) {
  const n = V.length;
  const mirrored = Float64Array.from({ length: 2 * n }, (_, i) => V[i <= n ? i % n : 2 * n - i]);
  const step = splitStep(mirrored, 2 * length, dt);
  return (state) => {
    const wide = new Float64Array(4 * n);
    for (const [part, to] of [[0, 0], [n, 2 * n]]) {
      for (let i = 1; i < n; i++) {
        wide[to + i] = state[part + i];
        wide[to + 2 * n - i] = -state[part + i];
      }
    }
    const next = step(wide);
    const out = new Float64Array(2 * n);
    out.set(next.subarray(0, n));
    out.set(next.subarray(2 * n, 3 * n), n);
    out[0] = out[n] = 0;
    return out;
  };
}
// ANCHOR_END: walls

/** The differences between walls: the point on the wall stays at zero. */
function betweenWalls(method, V, dx, dt) {
  const n = V.length;
  const inside = method(V.subarray(1), dx, dt, false);
  return (state) => {
    const next = inside(Float64Array.from([...state.subarray(1, n), ...state.subarray(n + 1)]));
    const out = new Float64Array(2 * n);
    out.set(next.subarray(0, n - 1), 1);
    out.set(next.subarray(n - 1), n + 1);
    return out;
  };
}

export function stepper(scheme, V, length, dt, boundary = 'ring') {
  const walls = boundary === 'walls';
  if (scheme === 'split-step') return (walls ? splitStepWalls : splitStep)(V, length, dt);
  const method = scheme === 'explicit' ? explicit : crankNicolson;
  const dx = length / V.length;
  return walls ? betweenWalls(method, V, dx, dt) : method(V, dx, dt, true);
}
