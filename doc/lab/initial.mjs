// Initial conditions, as functions of the position s = x / length in [0, 1].

export const INITIAL = {
  gaussian: { label: 'Gaussian', f: (s) => Math.exp(-((s - 0.5) ** 2) / (2 * 0.08 ** 2)) },
  box: { label: 'Hot block', f: (s) => (s > 0.3 && s < 0.6 ? 1 : 0) },
  peaks: {
    label: 'Two peaks',
    f: (s) => Math.exp(-((s - 0.25) ** 2) / (2 * 0.05 ** 2)) + 0.6 * Math.exp(-((s - 0.7) ** 2) / (2 * 0.07 ** 2)),
  },
  sine: { label: 'Single sine mode', f: (s) => Math.sin(Math.PI * s) },
};

/** Linear interpolation through equally spaced values over [0, 1]: a drawn profile. */
export function interpolate(values) {
  const n = values.length - 1;
  return (s) => {
    const at = Math.min(Math.max(s, 0), 1) * n;
    const i = Math.min(Math.floor(at), n - 1);
    return values[i] + (values[i + 1] - values[i]) * (at - i);
  };
}

/** The values of f at the n+1 nodes of a grid. */
export function sample(f, n) {
  return Float64Array.from({ length: n + 1 }, (_, i) => f(i / n));
}

/** The start a config names, as a function: one of the shapes or the drawing. */
export const profileOf = ({ initial, drawn }, shapes) => (initial === 'drawn' ? interpolate(drawn) : shapes[initial].f);
