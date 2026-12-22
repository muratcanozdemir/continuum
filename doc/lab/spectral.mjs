// Exact solutions of linear equations on a ring, mode by mode, with the fast
// Fourier transform.

import { fft, wavenumbers } from './fft.mjs';

// ANCHOR: evolve
/**
 * Samples f round a ring of the given period and returns evaluate(xs, factor):
 * the value at each x after every mode exp(ikx) has been multiplied by the
 * complex number factor(k) = [real, imaginary].
 */
export function evolve(f, period, samples = 1024) {
  const re = Float64Array.from({ length: samples }, (_, j) => f((j * period) / samples));
  const im = new Float64Array(samples);
  fft(re, im);
  const k = wavenumbers(samples, period);
  return (xs, factor) => {
    const out = new Float64Array(xs.length);
    for (let m = 0; m < samples; m++) {
      const [a, b] = factor(k[m]);
      const real = (re[m] * a - im[m] * b) / samples;
      const imaginary = (re[m] * b + im[m] * a) / samples;
      // Data with nothing in a mode cost nothing for it.
      if (Math.abs(real) + Math.abs(imaginary) < 1e-14) continue;
      for (let i = 0; i < xs.length; i++) out[i] += real * Math.cos(k[m] * xs[i]) - imaginary * Math.sin(k[m] * xs[i]);
    }
    return out;
  };
}
// ANCHOR_END: evolve
