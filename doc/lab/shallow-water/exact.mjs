// The Riemann problem: still or moving water of two depths, side by side.

import { G } from './solver.mjs';

// ANCHOR: middle
/** How much the velocity changes across a wave from depth hs to depth h. */
const jump = (h, hs) =>
  h <= hs ? 2 * (Math.sqrt(G * h) - Math.sqrt(G * hs)) : (h - hs) * Math.sqrt((G * (h + hs)) / (2 * h * hs));

/**
 * The depth and velocity between the two waves: the depth at which the changes
 * across both add up to the difference of the velocities.
 */
export function middle([hl, ul], [hr, ur]) {
  let [low, high] = [0, Math.max(hl, hr)];
  const excess = (h) => jump(h, hl) + jump(h, hr) + ur - ul;
  while (excess(high) < 0) high *= 2;
  for (let i = 0; i < 60; i++) {
    const h = (low + high) / 2;
    if (excess(h) < 0) low = h;
    else high = h;
  }
  const h = (low + high) / 2;
  return [h, (ul + ur) / 2 + (jump(h, hr) - jump(h, hl)) / 2];
}
// ANCHOR_END: middle

/**
 * One side of the solution at speed s = x / t, written for the left side; the
 * right is its mirror image. A bore if the middle is deeper, a fan if not.
 */
function leftSide([h0, u0], [h, u], s) {
  const c0 = Math.sqrt(G * h0);
  if (h > h0) {
    const speed = u0 - c0 * Math.sqrt((h * (h + h0)) / (2 * h0 * h0));
    return s <= speed ? [h0, u0] : [h, u];
  }
  if (s <= u0 - c0) return [h0, u0];
  if (s >= u - Math.sqrt(G * h)) return [h, u];
  const c = (u0 + 2 * c0 - s) / 3;
  return [(c * c) / G, (u0 + 2 * c0 + 2 * s) / 3];
}

// ANCHOR: riemann
/** Returns s -> [h, u] at x = s t, given the states [h, u] on each side of 0. */
export function riemann(left, right) {
  const [hl, ul] = left;
  const [hr, ur] = right;
  const [cl, cr] = [Math.sqrt(G * hl), Math.sqrt(G * hr)];
  const mirror = ([h, u]) => [h, -u];
  // A dry side, or water pulling apart so fast that the bed shows between.
  if (hl === 0 || hr === 0 || ur - ul >= 2 * (cl + cr)) {
    return (s) => {
      if (hl > 0 && s < ul + 2 * cl) return leftSide(left, [0, ul + 2 * cl], s);
      if (hr > 0 && s > ur - 2 * cr) return mirror(leftSide(mirror(right), [0, -(ur - 2 * cr)], -s));
      return [0, 0];
    };
  }
  const between = middle(left, right);
  return (s) => (s < between[1] ? leftSide(left, between, s) : mirror(leftSide(mirror(right), mirror(between), -s)));
}
// ANCHOR_END: riemann
