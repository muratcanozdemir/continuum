// The Dirac equation on a line, i psi_t = (-i sigma_x d/dx + m sigma_z + V) psi,
// with psi = (a, b). A state is Re a, Im a, Re b, Im b on n points of a ring.

import { fft, wavenumbers } from '../fft.mjs';

// ANCHOR: symbols
/**
 * What each scheme makes of d/dx and of the mass for the wave exp(ikx) on a grid
 * of spacing h. Central differences see sin(kh)/h, which falls back to zero at
 * the finest wave; Wilson's extra mass keeps that wave from passing for a slow one.
 */
export const SCHEMES = {
  'split-step': (k, h, m) => [k, m],
  central: (k, h, m) => [Math.sin(k * h) / h, m],
  wilson: (k, h, m) => [Math.sin(k * h) / h, m + (1 - Math.cos(k * h)) / h],
};
// ANCHOR_END: symbols

// ANCHOR: step
/**
 * Half a turn of the phase by V, then for every k the exact motion under
 * H = p sigma_x + M sigma_z, which is cos(Et) - i sin(Et) H / E, then half again.
 */
export function stepper(scheme, V, length, mass, dt) {
  const n = V.length;
  const modes = Array.from(wavenumbers(n, length), (k) => {
    const [p, M] = SCHEMES[scheme](k, length / n, mass);
    const E = Math.hypot(p, M);
    const s = E === 0 ? 0 : Math.sin(E * dt) / E;
    return [Math.cos(E * dt), p * s, M * s];
  });
  const phase = (state) => {
    for (let i = 0; i < n; i++) {
      const [c, s] = [Math.cos((V[i] * dt) / 2), Math.sin((V[i] * dt) / 2)];
      for (const at of [i, 2 * n + i]) {
        const [re, im] = [state[at], state[at + n]];
        state[at] = re * c + im * s;
        state[at + n] = im * c - re * s;
      }
    }
  };
  return (state) => {
    const next = Float64Array.from(state);
    phase(next);
    const [ar, ai, br, bi] = [0, 1, 2, 3].map((q) => next.subarray(q * n, (q + 1) * n));
    fft(ar, ai);
    fft(br, bi);
    for (let j = 0; j < n; j++) {
      const [c, p, M] = modes[j];
      // a' = (c - i M) a - i p b,  b' = -i p a + (c + i M) b
      const [x, y, u, v] = [ar[j], ai[j], br[j], bi[j]];
      ar[j] = c * x + M * y + p * v;
      ai[j] = c * y - M * x - p * u;
      br[j] = c * u - M * v + p * y;
      bi[j] = c * v + M * u - p * x;
    }
    fft(ar, ai, true);
    fft(br, bi, true);
    phase(next);
    return next;
  };
}
// ANCHOR_END: step
