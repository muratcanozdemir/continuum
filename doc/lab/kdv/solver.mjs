// The Korteweg-de Vries equation u_t + 6 u u_x + u_xxx = 0 on a ring of n nodes.

import { fft, wavenumbers } from '../fft.mjs';

export const SCHEMES = ['spectral', 'zabusky-kruskal'];

// ANCHOR: zk
/** du/dt by Zabusky and Kruskal's differences, which keep the total and nearly the energy. */
export function differences(u, dx) {
  const n = u.length;
  const at = (i) => u[(i + n) % n];
  return u.map(
    (v, i) =>
      -((at(i - 1) + v + at(i + 1)) * (at(i + 1) - at(i - 1))) / dx -
      (at(i + 2) - 2 * at(i + 1) + 2 * at(i - 1) - at(i - 2)) / (2 * dx ** 3),
  );
}

/** Leapfrog in time. The first step is by the midpoint rule. */
export function zabuskyKruskal(dx, dt) {
  let previous = null;
  return (u) => {
    let next;
    if (previous === null) {
      const slope = differences(u, dx);
      const half = differences(u.map((v, i) => v + (dt / 2) * slope[i]), dx);
      next = u.map((v, i) => v + dt * half[i]);
    } else {
      const slope = differences(u, dx);
      next = previous.map((v, i) => v + 2 * dt * slope[i]);
    }
    previous = u;
    return next;
  };
}
// ANCHOR_END: zk

// ANCHOR: spectral
/**
 * Each Fourier mode turns by exp(i k^3 t) from the u_xxx term, which is exact,
 * and Runge-Kutta steps only what the nonlinear term adds. Modes in the top third
 * are dropped from the square, so that it cannot alias onto low ones.
 */
export function spectral(n, length, dt) {
  const k = wavenumbers(n, length);
  const keep = k.map((v) => (Math.abs(v) < ((2 * Math.PI) / length) * (n / 3) ? v : 0));
  const turn = (re, im, t) => {
    const a = new Float64Array(n);
    const b = new Float64Array(n);
    for (let m = 0; m < n; m++) {
      const [c, s] = [Math.cos(k[m] ** 3 * t), Math.sin(k[m] ** 3 * t)];
      a[m] = re[m] * c - im[m] * s;
      b[m] = re[m] * s + im[m] * c;
    }
    return [a, b];
  };
  // -3 i k times the transform of u^2.
  const nonlinear = ([re, im]) => {
    const u = Float64Array.from(re);
    const v = Float64Array.from(im);
    fft(u, v, true);
    const square = u.map((x) => x * x);
    const zero = new Float64Array(n);
    fft(square, zero);
    return [zero.map((x, m) => 3 * keep[m] * x), square.map((x, m) => -3 * keep[m] * x)];
  };
  const add = ([a, b], s, [c, d]) => [a.map((v, i) => v + s * c[i]), b.map((v, i) => v + s * d[i])];
  return (u) => {
    const re = Float64Array.from(u);
    const im = new Float64Array(n);
    fft(re, im);
    const half = dt / 2;
    const k1 = nonlinear([re, im]);
    const k2 = nonlinear(turn(...add([re, im], half, k1), half));
    const k3 = nonlinear(add(turn(re, im, half), half, k2));
    const k4 = nonlinear(add(turn(re, im, dt), dt, turn(...k3, half)));
    let out = turn(...add([re, im], dt / 6, k1), dt);
    out = add(out, dt / 3, turn(...add(k2, 1, k3), half));
    out = add(out, dt / 6, k4);
    fft(out[0], out[1], true);
    return out[0];
  };
}
// ANCHOR_END: spectral
