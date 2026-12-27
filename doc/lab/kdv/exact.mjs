// Solitons, one and two, on the line and round a ring.

// ANCHOR: solitons
/** One soliton of speed c, starting at x0: taller ones are narrower and faster. */
export const soliton = (c, x0) => (x, t) => c / 2 / Math.cosh((Math.sqrt(c) / 2) * (x - x0 - c * t)) ** 2;

/**
 * Two, by Hirota's method: u = 2 (ln F)_xx with
 * F = 1 + e^a + e^b + A e^(a+b), a = k1 (x - x1) - k1^3 t.
 */
export function pair(c1, x1, c2, x2) {
  const [p, q] = [Math.sqrt(c1), Math.sqrt(c2)];
  const logA = 2 * Math.log(Math.abs(p - q) / (p + q));
  const rates = [0, p, q, p + q];
  return (x, t) => {
    const a = p * (x - x1) - p ** 3 * t;
    const b = q * (x - x2) - q ** 3 * t;
    const powers = [0, a, b, logA + a + b];
    // Every term of F over the largest, so that none of them overflows.
    const top = Math.max(...powers);
    let [F, F1, F2] = [0, 0, 0];
    powers.forEach((power, i) => {
      const term = Math.exp(power - top);
      F += term;
      F1 += rates[i] * term;
      F2 += rates[i] ** 2 * term;
    });
    return (2 * (F2 * F - F1 * F1)) / (F * F);
  };
}
// ANCHOR_END: solitons

// ANCHOR: ring
/** The nearest to y of its copies a ring length apart, taken from around 0. */
const nearest = (y, length) => y - length * Math.round(y / length);

/** A lump and the tails of its copies, one ring length to each side. */
const copies = (u, y, t, length) => u(y - length, t) + u(y, t) + u(y + length, t);

/** One soliton going round and round. */
export function solitonOnRing(c, x0, length) {
  const u = soliton(c, 0);
  return (x, t) => copies(u, nearest(x - x0 - c * t, length), 0, length);
}

/**
 * Two going round, the taller first. Every time it laps the shorter they collide,
 * and each comes out moved: the taller ahead by -ln A / k1, the shorter back by
 * -ln A / k2. So each lap is the two on the line again, from places moved by as
 * much. It takes the two to be apart between one collision and the next, which
 * on a ring many widths long they are, all but their tails.
 */
export function pairOnRing(c1, x1, c2, x2, length) {
  const [p, q] = [Math.sqrt(c1), Math.sqrt(c2)];
  const logA = 2 * Math.log((p - q) / (p + q));
  // How far the taller must gain on the shorter for one more collision.
  const lap = length + logA * (1 / p + 1 / q);
  const middle = (logA / 2) * (1 / p - 1 / q);
  return (x, t) => {
    const laps = Math.round((x1 - x2 + (c1 - c2) * t - middle) / lap);
    const a = x1 - laps * (length + logA / p);
    const b = x2 + (laps * logA) / q;
    const between = (a + c1 * t + b + c2 * t) / 2 - (logA / 4) * (1 / p + 1 / q);
    return copies(pair(c1, a, c2, b), between + nearest(x - between, length), t, length);
  };
}
// ANCHOR_END: ring
