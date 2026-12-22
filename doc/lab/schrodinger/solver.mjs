// i psi_t = -psi_xx / 2 + V psi, on n points of a ring. A state is the real
// parts and then the imaginary parts.

import { fft, wavenumbers } from '../fft.mjs';

export const SCHEMES = ['split-step', 'crank-nicolson', 'explicit'];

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

/** H psi by second differences, psi = 0 past the ends. */
function hamiltonian(V, dx, a) {
  const n = a.length;
  return a.map((v, i) => V[i] * v - ((i > 0 ? a[i - 1] : 0) - 2 * v + (i < n - 1 ? a[i + 1] : 0)) / (2 * dx * dx));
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

// ANCHOR: crank-nicolson
/** (1 + i dt H / 2) next = (1 - i dt H / 2) now: unitary, at any step. */
export function crankNicolson(V, dx, dt) {
  const n = V.length;
  const half = dt / 2;
  const diagIm = V.map((v) => half * (v + 1 / (dx * dx)));
  const diagRe = new Float64Array(n).fill(1);
  const off = -half / (2 * dx * dx);
  return (state) => {
    const re = state.subarray(0, n);
    const im = state.subarray(n);
    const hr = hamiltonian(V, dx, re);
    const hi = hamiltonian(V, dx, im);
    const [a, b] = solveComplex(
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
export function explicit(V, dx, dt) {
  const n = V.length;
  return (state) => {
    const hr = hamiltonian(V, dx, state.subarray(0, n));
    const hi = hamiltonian(V, dx, state.subarray(n));
    return state.map((v, i) => (i < n ? v + dt * hi[i] : v - dt * hr[i - n]));
  };
}
// ANCHOR_END: explicit

export function stepper(scheme, V, length, dt) {
  if (scheme === 'split-step') return splitStep(V, length, dt);
  return (scheme === 'explicit' ? explicit : crankNicolson)(V, length / V.length, dt);
}

