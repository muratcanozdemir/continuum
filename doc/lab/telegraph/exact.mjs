// The exact solution by separating variables, from the initial condition alone.
// It shares no code with the finite differences it is compared with.

const MODES = 400;
const SAMPLES = 4096;

export const MOTIONS = ['released', 'right', 'left'];

// ANCHOR: mode
/**
 * One mode: v'' + (a + b) v' + (a b + w^2) v = 0 with w = ck. Its envelope
 * decays at the mean s of the two rates, and it swings at sqrt(w^2 - d^2), d
 * their half difference. Below that it does not swing at all.
 */
export function mode(v0, rate0, w, a, b, t) {
  const s = (a + b) / 2;
  const d = (a - b) / 2;
  const square = w * w - d * d;
  const push = rate0 + s * v0;
  let value;
  if (square > 1e-12) {
    const q = Math.sqrt(square);
    value = v0 * Math.cos(q * t) + (push * Math.sin(q * t)) / q;
  } else if (square < -1e-12) {
    const q = Math.sqrt(-square);
    value = v0 * Math.cosh(q * t) + (push * Math.sinh(q * t)) / q;
  } else value = v0 + push * t;
  return value * Math.exp(-s * t);
}
// ANCHOR_END: mode

/**
 * The rate of change at the start. No current: -b V. A wave travelling one way
 * carries the current V / sqrt(L/C), which gives -b V -+ c V'.
 */
export function initialRate(motion) {
  return { released: 0, right: -1, left: 1 }[motion];
}

// ANCHOR: series
/** Returns evaluate(x, t) for the voltage that starts as `initial`. */
export function exactSolution({ initial, motion = 'released', boundary, length, speed, a = 0, b = 0 }) {
  const unit = (boundary === 'periodic' ? 2 * Math.PI : Math.PI) / length;
  const k = Float64Array.from({ length: MODES + 1 }, (_, m) => m * unit);
  const terms = [Math.cos, Math.sin].map(() => ({ value: new Float64Array(MODES + 1), slope: new Float64Array(MODES + 1) }));
  const dx = length / SAMPLES;
  for (let j = 0; j < SAMPLES; j++) {
    const x = (j + 0.5) * dx;
    const f = initial(x);
    for (let m = 0; m <= MODES; m++) {
      const [c, s] = [Math.cos(k[m] * x), Math.sin(k[m] * x)];
      terms[0].value[m] += f * c;
      terms[1].value[m] += f * s;
      // The coefficient of f' by parts, without differencing f.
      terms[0].slope[m] += f * k[m] * s;
      terms[1].slope[m] -= f * k[m] * c;
    }
  }
  const ends = [initial(0), initial(length)];
  const sign = initialRate(motion);
  const used = { short: [1], open: [0], periodic: [0, 1] }[boundary];
  const parts = used.map((which) => {
    const { value, slope } = terms[which];
    const v0 = value.map((v, m) => (v * 2) / SAMPLES / (which === 0 && m === 0 ? 2 : 1));
    const rate0 = v0.map((v, m) => {
      let derivative = (slope[m] * 2) / SAMPLES;
      // For cosines the integration by parts leaves the values at the ends.
      if (which === 0) derivative += (2 / length) * (ends[1] * Math.cos(k[m] * length) - ends[0]);
      if (which === 0 && m === 0) derivative /= 2;
      return -b * v + sign * speed * derivative;
    });
    return { shape: which === 0 ? Math.cos : Math.sin, v0, rate0 };
  });
  return (x, t) => {
    let sum = 0;
    for (const { shape, v0, rate0 } of parts) {
      for (let m = 0; m <= MODES; m++) sum += mode(v0[m], rate0[m], speed * k[m], a, b, t) * shape(k[m] * x);
    }
    return sum;
  };
}
// ANCHOR_END: series
