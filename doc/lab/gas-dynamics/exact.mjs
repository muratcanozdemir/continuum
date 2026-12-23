// The Riemann problem of an ideal gas: two states [density, velocity, pressure]
// side by side. The method is Toro's.

const G = 1.4;

// ANCHOR: middle
/** How much the velocity changes across a wave from state k to pressure p. */
function jump(p, [rho, , pk]) {
  if (p > pk) return (p - pk) * Math.sqrt(2 / ((G + 1) * rho) / (p + ((G - 1) / (G + 1)) * pk));
  const c = Math.sqrt((G * pk) / rho);
  return ((2 * c) / (G - 1)) * ((p / pk) ** ((G - 1) / (2 * G)) - 1);
}

/** The pressure and velocity between the two outer waves. */
export function middle(left, right) {
  const excess = (p) => jump(p, left) + jump(p, right) + right[1] - left[1];
  let [low, high] = [0, Math.max(left[2], right[2])];
  while (excess(high) < 0) high *= 2;
  for (let i = 0; i < 100; i++) {
    const p = (low + high) / 2;
    if (excess(p) < 0) low = p;
    else high = p;
  }
  const p = (low + high) / 2;
  return [p, (left[1] + right[1]) / 2 + (jump(p, right) - jump(p, left)) / 2];
}
// ANCHOR_END: middle

/** The side left of the contact at speed s = x / t; the right is its mirror image. */
function leftSide([rho, u, p], [pm, um], s) {
  const c = Math.sqrt((G * p) / rho);
  const ratio = pm / p;
  const k = (G - 1) / (G + 1);
  if (pm > p) {
    // A shock.
    const speed = u - c * Math.sqrt(((G + 1) / (2 * G)) * ratio + (G - 1) / (2 * G));
    return s <= speed ? [rho, u, p] : [(rho * (ratio + k)) / (k * ratio + 1), um, pm];
  }
  // A fan.
  const inner = c * ratio ** ((G - 1) / (2 * G));
  if (s <= u - c) return [rho, u, p];
  if (s >= um - inner) return [rho * ratio ** (1 / G), um, pm];
  const local = (2 / (G + 1)) * (c + ((G - 1) / 2) * (u - s));
  return [rho * (local / c) ** (2 / (G - 1)), (2 / (G + 1)) * (c + ((G - 1) / 2) * u + s), p * (local / c) ** ((2 * G) / (G - 1))];
}

// ANCHOR: riemann
/** Returns s -> [density, velocity, pressure] at x = s t. */
export function riemann(left, right) {
  const between = middle(left, right);
  const mirror = ([rho, u, p]) => [rho, -u, p];
  return (s) => (s <= between[1] ? leftSide(left, between, s) : mirror(leftSide(mirror(right), [between[0], -between[1]], -s)));
}
// ANCHOR_END: riemann
