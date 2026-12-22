// The exact solution by d'Alembert's formula, from the initial condition alone.
// It shares no code with the finite differences it is compared with.

const SAMPLES = 4096;

export const MOTIONS = ['released', 'right', 'left', 'struck'];

// How hard a struck string is struck: its velocity is STRIKE c / length times the shape.
export const STRIKE = 5;

/** The remainder that is never negative. */
const wrap = (x, period) => x - period * Math.floor(x / period);

// ANCHOR: extend
/**
 * A function on [0, length] continued over the whole line so that the boundary
 * condition holds by itself: odd about a fixed end, even about a free one,
 * repeating on a ring.
 */
function extend(f, boundary, length) {
  if (boundary === 'periodic') return (x) => f(wrap(x, length));
  const sign = boundary === 'fixed' ? -1 : 1;
  return (x) => {
    const s = wrap(x, 2 * length);
    return s <= length ? f(s) : sign * f(2 * length - s);
  };
}

/** The integral from 0 of the continued velocity, given its integral f over [0, length]. */
function extendIntegral(f, boundary, length) {
  if (boundary === 'periodic') return (x) => f(wrap(x, length)) + Math.floor(x / length) * f(length);
  return (x) => {
    const s = wrap(x, 2 * length);
    // The integral of an odd function is even and repeats.
    if (boundary === 'fixed') return f(s <= length ? s : 2 * length - s);
    // That of an even function is odd, and gains as much in every period.
    const gained = Math.floor(x / (2 * length)) * 2 * f(length);
    return gained + (s <= length ? f(s) : 2 * f(length) - f(2 * length - s));
  };
}
// ANCHOR_END: extend

/** The integral of f from 0 to x, for x in [0, length]: a table and interpolation. */
function integral(f, length) {
  const dx = length / SAMPLES;
  const sums = new Float64Array(SAMPLES + 1);
  for (let j = 0; j < SAMPLES; j++) sums[j + 1] = sums[j] + f((j + 0.5) * dx) * dx;
  return (x) => {
    const at = Math.min(Math.max(x / dx, 0), SAMPLES);
    const i = Math.min(Math.floor(at), SAMPLES - 1);
    return sums[i] + (sums[i + 1] - sums[i]) * (at - i);
  };
}

// ANCHOR: dalembert
/**
 * Returns evaluate(x, t) for u_tt = c^2 u_xx. `shape` is the initial
 * displacement, or for a struck string the pattern of its initial velocity.
 * A travelling shape starts with the velocity -c shape' or +c shape'.
 */
export function exactSolution({ shape, motion = 'released', boundary, length, speed }) {
  const none = () => 0;
  const displacement = extend(motion === 'struck' ? none : shape, boundary, length);
  const velocityIntegral = {
    released: () => none,
    right: () => (x) => -speed * (shape(x) - shape(0)),
    left: () => (x) => speed * (shape(x) - shape(0)),
    struck: () => integral((x) => ((STRIKE * speed) / length) * shape(x), length),
  }[motion]();
  const h = extendIntegral(velocityIntegral, boundary, length);
  return (x, t) => {
    const back = x - speed * t;
    const ahead = x + speed * t;
    return (displacement(back) + displacement(ahead)) / 2 + (h(ahead) - h(back)) / (2 * speed);
  };
}
// ANCHOR_END: dalembert
