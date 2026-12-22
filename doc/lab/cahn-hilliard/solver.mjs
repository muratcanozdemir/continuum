// c_t = Lap(c^3 - c - eps^2 Lap c) on the unit square wrapped round, n by n.

import { fft2, wavenumbers } from '../fft.mjs';

export const SCHEMES = ['semi-implicit', 'explicit'];

/** What the Laplacian multiplies each Fourier mode by, with its sign changed. */
export function eigenvalues(n) {
  const k = wavenumbers(n, 1);
  return Float64Array.from({ length: n * n }, (_, c) => k[c % n] ** 2 + k[Math.floor(c / n)] ** 2);
}

function transform(values, n) {
  const re = Float64Array.from(values);
  const im = new Float64Array(n * n);
  fft2(re, im, n);
  return [re, im];
}

// ANCHOR: step
/**
 * One step in Fourier space. The stiff term eps^2 k^4 is taken at the new time,
 * and so is S k^2 c, added and taken away again: with S = 2 that keeps long
 * steps stable (Eyre). `theta` = 0 takes everything at the old time.
 */
export function stepper(n, eps, dt, scheme) {
  const L = eigenvalues(n);
  const S = scheme === 'explicit' ? 0 : 2;
  const implicit = scheme === 'explicit' ? 0 : 1;
  return (c) => {
    const [re, im] = transform(c, n);
    const [gr, gi] = transform(c.map((v) => v * v * v - (1 + S) * v), n);
    for (let m = 0; m < n * n; m++) {
      const stiff = dt * (eps * eps * L[m] ** 2 + S * L[m]);
      const top = 1 - (1 - implicit) * stiff;
      re[m] = (top * re[m] - dt * L[m] * gr[m]) / (1 + implicit * stiff);
      im[m] = (top * im[m] - dt * L[m] * gi[m]) / (1 + implicit * stiff);
    }
    fft2(re, im, n, true);
    return re;
  };
}
// ANCHOR_END: step

// ANCHOR: energy
/** The integral of (c^2 - 1)^2 / 4 + eps^2 |grad c|^2 / 2, which only falls. */
export function energy(c, n, eps) {
  const L = eigenvalues(n);
  const [re, im] = transform(c, n);
  let gradient = 0;
  for (let m = 0; m < n * n; m++) gradient += L[m] * (re[m] ** 2 + im[m] ** 2);
  const bulk = c.reduce((sum, v) => sum + (v * v - 1) ** 2 / 4, 0);
  // Parseval: the sum over modes is n^2 times the sum over nodes.
  return bulk / (n * n) + (eps * eps * gradient) / (2 * n ** 4);
}
// ANCHOR_END: energy
