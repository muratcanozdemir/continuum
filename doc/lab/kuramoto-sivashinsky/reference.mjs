// The reference: the same equation solved another way. No transform is taken;
// the Fourier modes 1..M are stepped as they are, the quadratic term summed pair
// by pair, by Runge-Kutta 4 with the linear terms taken exactly.

// ANCHOR: galerkin
/**
 * run(values) takes u at equally spaced points round the ring and returns
 * advance(dt), which steps the modes, and at(x), which adds them up.
 */
export function galerkin(values, length, M) {
  const size = values.length;
  const k = Array.from({ length: M + 1 }, (_, m) => (2 * Math.PI * m) / length);
  const re = new Float64Array(M + 1);
  const im = new Float64Array(M + 1);
  for (let m = 0; m <= M; m++) {
    for (let j = 0; j < size; j++) {
      const angle = (2 * Math.PI * m * j) / size;
      re[m] += (values[j] * Math.cos(angle)) / size;
      im[m] -= (values[j] * Math.sin(angle)) / size;
    }
  }
  // -(i k / 2) times the sum over p + q = m, where mode -p is the conjugate of p.
  const rate = ([a, b]) => {
    const outA = new Float64Array(M + 1);
    const outB = new Float64Array(M + 1);
    for (let m = 1; m <= M; m++) {
      let x = 0;
      let y = 0;
      for (let p = m - M; p <= M; p++) {
        const q = m - p;
        const [ar, ai] = [a[Math.abs(p)], p < 0 ? -b[-p] : b[p]];
        const [br, bi] = [a[Math.abs(q)], q < 0 ? -b[-q] : b[q]];
        x += ar * br - ai * bi;
        y += ar * bi + ai * br;
      }
      outA[m] = (k[m] / 2) * y;
      outB[m] = -(k[m] / 2) * x;
    }
    return [outA, outB];
  };
  let state = [re, im];
  return {
    advance(dt) {
      const half = k.map((v) => Math.exp(((v ** 2 - v ** 4) * dt) / 2));
      const add = (u, s, d) => u.map((part, p) => part.map((v, m) => v + s * d[p][m]));
      const decay = (u) => u.map((part) => part.map((v, m) => v * half[m]));
      const k1 = rate(state);
      const k2 = rate(decay(add(state, dt / 2, k1)));
      const k3 = rate(add(decay(state), dt / 2, k2));
      const k4 = rate(add(decay(decay(state)), dt, decay(k3)));
      let out = decay(decay(add(state, dt / 6, k1)));
      out = add(out, dt / 3, decay(add(k2, 1, k3)));
      state = add(out, dt / 6, k4);
    },
    at(x) {
      const [a, b] = state;
      let sum = a[0];
      for (let m = 1; m <= M; m++) sum += 2 * (a[m] * Math.cos(k[m] * x) - b[m] * Math.sin(k[m] * x));
      return sum;
    },
  };
}
// ANCHOR_END: galerkin
