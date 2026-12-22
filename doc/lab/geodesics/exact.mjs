// What follows from the conserved quantities, as integrals of u = 1/r that can be
// taken to any accuracy.

const POINTS = 4000;

function integral(f, from, to) {
  const h = (to - from) / POINTS;
  let sum = 0;
  for (let i = 0; i < POINTS; i++) sum += f(from + (i + 0.5) * h);
  return sum * h;
}

// ANCHOR: orbit
/**
 * The bound orbit between rp and ra: its constants, the angle and the own time
 * from one closest approach to the next. With u = 1/r,
 * (du/dphi)^2 = 2 (u - 1/ra)(u - 1/rp)(u - u3), and u = mean - half cos(a)
 * takes away the zeros at both ends.
 */
export function orbit(rp, ra) {
  const [u1, u2] = [1 / ra, 1 / rp];
  const u3 = 0.5 - u1 - u2;
  const L = 1 / Math.sqrt(u1 * u2 + u3 * (u1 + u2));
  const E = Math.sqrt(1 - 2 * u1 * u2 * u3 * L * L);
  const u = (a) => (u1 + u2) / 2 - ((u2 - u1) / 2) * Math.cos(a);
  const dphi = (a) => 2 / Math.sqrt(2 * (u3 - u(a)));
  return {
    L,
    E,
    angle: integral(dphi, 0, Math.PI),
    period: integral((a) => dphi(a) / (L * u(a) ** 2), 0, Math.PI),
  };
}
// ANCHOR_END: orbit

/** The smallest impact parameter at which light escapes. */
export const CRITICAL = 3 * Math.sqrt(3);

// ANCHOR: light
/**
 * Light passing with impact parameter b > 3 sqrt(3). Returns the closest
 * approach, the whole bending, and tail(r): the angle still to be swept between
 * radius r and infinity.
 */
export function ray(b) {
  // du/dphi = 0 where 2u^3 - u^2 + 1/b^2 = 0; the root below the photon sphere.
  let [low, high] = [0, 1 / 3];
  for (let i = 0; i < 60; i++) {
    const u = (low + high) / 2;
    if (2 * u ** 3 - u ** 2 + 1 / b ** 2 > 0) low = u;
    else high = u;
  }
  const u0 = low;
  const root = Math.sqrt((u0 - 0.5) ** 2 - 4 * (u0 * u0 - u0 / 2));
  const [u1, u3] = [(0.5 - u0 - root) / 2, (0.5 - u0 + root) / 2];
  const angleAt = (u) => Math.acos((u1 + u0 - 2 * u) / (u0 - u1));
  const sweep = (from, to) =>
    integral((a) => 1 / Math.sqrt(2 * (u3 - (u1 + u0) / 2 + ((u0 - u1) / 2) * Math.cos(a))), from, to);
  return {
    closest: 1 / u0,
    bending: 2 * sweep(angleAt(0), Math.PI) - Math.PI,
    tail: (r) => sweep(angleAt(0), angleAt(1 / r)),
  };
}
// ANCHOR_END: light
