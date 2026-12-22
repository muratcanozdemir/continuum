// The fast Fourier transform, and derivatives taken with it on a ring.

// ANCHOR: fft
/**
 * Transforms re + i im in place; the length must be a power of two. Forward is
 * X[m] = sum x[j] exp(-2 pi i j m / n); the inverse also divides by n.
 */
export function fft(re, im, inverse = false) {
  const n = re.length;
  if (n & (n - 1)) throw new RangeError(`length ${n} is not a power of two`);
  // Put each value where the bits of its index, reversed, say.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j |= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  // Then join transforms of 1, 2, 4... values into ones twice as long.
  for (let half = 1; half < n; half *= 2) {
    const angle = ((inverse ? 1 : -1) * Math.PI) / half;
    for (let k = 0; k < half; k++) {
      const [c, s] = [Math.cos(angle * k), Math.sin(angle * k)];
      for (let a = k; a < n; a += 2 * half) {
        const b = a + half;
        const x = re[b] * c - im[b] * s;
        const y = re[b] * s + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}
// ANCHOR_END: fft

// ANCHOR: spectral
/** The wavenumber of each entry of a transform over a ring of the given length. */
export function wavenumbers(n, length) {
  return Float64Array.from({ length: n }, (_, m) => (2 * Math.PI * (m <= n / 2 ? m : m - n)) / length);
}

/**
 * The derivative of the given order of samples round a ring: each mode exp(ikx)
 * is multiplied by (ik)^order. The mode of two nodes to a wave has no sign of
 * direction, so an odd derivative drops it.
 */
export function derivative(u, length, order = 1) {
  const n = u.length;
  const re = Float64Array.from(u);
  const im = new Float64Array(n);
  fft(re, im);
  const k = wavenumbers(n, length);
  for (let m = 0; m < n; m++) {
    const size = m === n / 2 && order % 2 ? 0 : k[m] ** order;
    // Multiply by i^order: a quarter turn for each.
    [re[m], im[m]] = [
      [re[m], im[m]],
      [-im[m], re[m]],
      [-re[m], -im[m]],
      [im[m], -re[m]],
    ][order % 4].map((v) => v * size);
  }
  fft(re, im, true);
  return re;
}
// ANCHOR_END: spectral

/** The transform of an n by n field, row after row: every row, then every column. */
export function fft2(re, im, n, inverse = false) {
  for (let j = 0; j < n; j++) fft(re.subarray(j * n, (j + 1) * n), im.subarray(j * n, (j + 1) * n), inverse);
  const a = new Float64Array(n);
  const b = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) [a[j], b[j]] = [re[j * n + i], im[j * n + i]];
    fft(a, b, inverse);
    for (let j = 0; j < n; j++) [re[j * n + i], im[j * n + i]] = [a[j], b[j]];
  }
}
