// A small network N(x, t) with two hidden layers, carried through with the
// derivatives the heat equation asks for, N_x, N_xx and N_t, and the slope of a
// loss in all of them taken back to the weights. No library.

/** Numbers in [0, 1) that are the same every time. */
export function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

/** The number of weights and offsets of a network with two layers of `width`. */
export const size = (width) => 3 * width + (width * width + width) + (width + 1);

/** Starting weights, scaled so that signals neither die nor swell (Glorot). */
export function initial(width, seed = 7) {
  const next = random(seed);
  const out = new Float64Array(size(width));
  let at = 0;
  for (const [from, to] of [[2, width], [width, width], [width, 1]]) {
    const spread = Math.sqrt(6 / (from + to));
    for (let i = 0; i < from * to; i++) out[at++] = spread * (2 * next() - 1);
    at += to;
  }
  return out;
}

// ANCHOR: forward
/**
 * At one point. Each unit carries four numbers: its value, its first and second
 * derivative in x, and its derivative in t. A weighted sum treats the four
 * alike; tanh mixes them by the chain rule. The inputs are 2x - 1 and 2t - 1.
 */
export function forward(weights, width, x, t) {
  let a = [[2 * x - 1, 2, 0, 0], [2 * t - 1, 0, 0, 2]];
  const layers = [];
  let at = 0;
  for (const to of [width, width, 1]) {
    const from = a.length;
    const w = at;
    const b = at + from * to;
    at = b + to;
    const z = [];
    const out = [];
    for (let j = 0; j < to; j++) {
      let [v, vx, vxx, vt] = [weights[b + j], 0, 0, 0];
      for (let i = 0; i < from; i++) {
        const k = weights[w + j * from + i];
        v += k * a[i][0];
        vx += k * a[i][1];
        vxx += k * a[i][2];
        vt += k * a[i][3];
      }
      z.push([v, vx, vxx, vt]);
      if (to === 1) {
        out.push([v, vx, vxx, vt]);
        continue;
      }
      const s = Math.tanh(v);
      const d = 1 - s * s;
      out.push([s, d * vx, -2 * s * d * vx * vx + d * vxx, d * vt]);
    }
    layers.push({ a, z, out, w, b });
    a = out;
  }
  return { value: a[0], layers };
}
// ANCHOR_END: forward

// ANCHOR: backward
/**
 * Adds to `slope` the derivative in every weight of a loss whose derivative in
 * the output's four numbers is `seed`: the chain rule, walked backwards.
 */
export function backward(weights, pass, seed, slope) {
  let g = [seed];
  for (let l = pass.layers.length - 1; l >= 0; l--) {
    const { a, z, out, w, b } = pass.layers[l];
    const from = a.length;
    const before = a.map(() => [0, 0, 0, 0]);
    g.forEach((given, j) => {
      let [v, vx, vxx, vt] = given;
      if (l < pass.layers.length - 1) {
        // Through tanh: s' = 1 - s^2, s'' = -2 s s', s''' = -2 s'^2 - 2 s s''.
        const s = out[j][0];
        const d = 1 - s * s;
        const dd = -2 * s * d;
        const ddd = -2 * d * d - 2 * s * dd;
        const [, zx, zxx, zt] = z[j];
        [v, vx, vxx, vt] = [
          given[0] * d + given[1] * dd * zx + given[2] * (ddd * zx * zx + dd * zxx) + given[3] * dd * zt,
          given[1] * d + given[2] * 2 * dd * zx,
          given[2] * d,
          given[3] * d,
        ];
      }
      slope[b + j] += v;
      for (let i = 0; i < from; i++) {
        const k = w + j * from + i;
        slope[k] += v * a[i][0] + vx * a[i][1] + vxx * a[i][2] + vt * a[i][3];
        before[i][0] += weights[k] * v;
        before[i][1] += weights[k] * vx;
        before[i][2] += weights[k] * vxx;
        before[i][3] += weights[k] * vt;
      }
    });
    g = before;
  }
}
// ANCHOR_END: backward

// ANCHOR: adam
/** Downhill, each weight by a step set by how its own slope has been behaving. */
export function adam(rate) {
  let mean = null;
  let square = null;
  let count = 0;
  return (weights, slope) => {
    mean ??= new Float64Array(weights.length);
    square ??= new Float64Array(weights.length);
    count++;
    const [a, b] = [1 - 0.9 ** count, 1 - 0.999 ** count];
    return weights.map((w, i) => {
      mean[i] = 0.9 * mean[i] + 0.1 * slope[i];
      square[i] = 0.999 * square[i] + 0.001 * slope[i] ** 2;
      return w - (rate * (mean[i] / a)) / (Math.sqrt(square[i] / b) + 1e-8);
    });
  };
}
// ANCHOR_END: adam
