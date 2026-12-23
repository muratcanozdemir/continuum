// The Kuramoto-Sivashinsky equation u_t + u u_x + u_xx + u_xxxx = 0 on a ring of
// n nodes, in Fourier space, where the two linear terms only scale each mode.

import { fft, wavenumbers } from '../fft.mjs';

export const SCHEMES = ['etdrk4', 'cnab2', 'euler'];

// ANCHOR: growth
/** How fast a small wave exp(ikx) grows: long ones do, short ones die. */
export const growthRate = (k) => k ** 2 - k ** 4;
// ANCHOR_END: growth

// ANCHOR: nonlinear
/**
 * The transform of -u u_x = -(u^2)_x / 2. Modes in the top third are left out,
 * so that the square cannot alias onto low ones.
 */
function transport(n, k, keep) {
  return ([re, im]) => {
    const u = Float64Array.from(re);
    const v = Float64Array.from(im);
    fft(u, v, true);
    const square = u.map((x) => x * x);
    const zero = new Float64Array(n);
    fft(square, zero);
    return [zero.map((x, m) => (keep[m] * k[m] * x) / 2), square.map((x, m) => (-keep[m] * k[m] * x) / 2)];
  };
}
// ANCHOR_END: nonlinear

// ANCHOR: coefficients
/**
 * The weights of Cox and Matthews, for one mode with z = (k^2 - k^4) dt. As
 * written they cancel badly near z = 0, so Kassam and Trefethen take their mean
 * round a circle in the complex plane, which for these functions is the value
 * at its centre.
 */
export function weights(z, points = 32) {
  const sum = [0, 0, 0, 0];
  for (let j = 0; j < points; j++) {
    const angle = (Math.PI * (j + 0.5)) / points;
    const w = [z + Math.cos(angle), Math.sin(angle)];
    const times = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
    const over = ([a, b], [c, d]) => [(a * c + b * d) / (c * c + d * d), (b * c - a * d) / (c * c + d * d)];
    const exp = (a, b) => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)];
    const [e, h] = [exp(...w), exp(w[0] / 2, w[1] / 2)];
    const w2 = times(w, w);
    const w3 = times(w2, w);
    const plus = (...terms) => terms.reduce(([a, b], [c, d]) => [a + c, b + d]);
    const scaled = (s, [a, b]) => [s * a, s * b];
    sum[0] += over(plus(h, [-1, 0]), w)[0];
    sum[1] += over(plus([-4, 0], scaled(-1, w), times(e, plus([4, 0], scaled(-3, w), w2))), w3)[0];
    sum[2] += over(plus([2, 0], w, times(e, plus([-2, 0], w))), w3)[0];
    sum[3] += over(plus([-4, 0], scaled(-3, w), scaled(-1, w2), times(e, plus([4, 0], scaled(-1, w)))), w3)[0];
  }
  return sum.map((v) => v / points);
}
// ANCHOR_END: coefficients

/** A function u -> next u on n nodes round a ring of the given length. */
export function stepper(scheme, n, length, dt) {
  const k = wavenumbers(n, length);
  const keep = k.map((v) => (Math.abs(v) < ((2 * Math.PI) / length) * (n / 3) ? 1 : 0));
  const L = k.map(growthRate);
  const N = transport(n, k, keep);
  const each = (f) => [Float64Array.from({ length: n }, (_, m) => f(0, m)), Float64Array.from({ length: n }, (_, m) => f(1, m))];
  let step;
  if (scheme === 'etdrk4') {
    // ANCHOR: etdrk4
    const full = L.map((v) => Math.exp(v * dt));
    const half = L.map((v) => Math.exp((v * dt) / 2));
    const all = Array.from(L, (v) => weights(v * dt));
    const [Q, f1, f2, f3] = [0, 1, 2, 3].map((i) => all.map((w) => dt * w[i]));
    step = (v) => {
      const Nv = N(v);
      const a = each((p, m) => half[m] * v[p][m] + Q[m] * Nv[p][m]);
      const Na = N(a);
      const b = each((p, m) => half[m] * v[p][m] + Q[m] * Na[p][m]);
      const Nb = N(b);
      const c = each((p, m) => half[m] * a[p][m] + Q[m] * (2 * Nb[p][m] - Nv[p][m]));
      const Nc = N(c);
      return each((p, m) => full[m] * v[p][m] + f1[m] * Nv[p][m] + 2 * f2[m] * (Na[p][m] + Nb[p][m]) + f3[m] * Nc[p][m]);
    };
    // ANCHOR_END: etdrk4
  } else if (scheme === 'cnab2') {
    // ANCHOR: cnab2
    let previous = null;
    step = (v) => {
      const Nv = N(v);
      // The first step has no earlier value to lean on.
      const before = previous ?? Nv;
      previous = Nv;
      return each((p, m) => (v[p][m] * (1 + (dt / 2) * L[m]) + dt * (1.5 * Nv[p][m] - 0.5 * before[p][m])) / (1 - (dt / 2) * L[m]));
    };
    // ANCHOR_END: cnab2
  } else {
    step = (v) => {
      const Nv = N(v);
      // The modes left out of the square are dropped: they would only limit dt.
      return each((p, m) => keep[m] * (v[p][m] + dt * (L[m] * v[p][m] + Nv[p][m])));
    };
  }
  return (u) => {
    const re = Float64Array.from(u);
    const im = new Float64Array(n);
    fft(re, im);
    const [a, b] = step([re, im]);
    fft(a, b, true);
    return a;
  };
}
