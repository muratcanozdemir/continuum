// The Hopf-Lax formula.

// ANCHOR: hopf-lax
/**
 * u(x, t) = min over v of u0(x - v t) + t L(v): the cheapest way to arrive at x,
 * starting anywhere and travelling at speed v. No v beyond `reach` can win.
 */
export function hopfLax(u0, L, reach, samples = 4000) {
  const speeds = Array.from({ length: samples + 1 }, (_, j) => reach * ((2 * j) / samples - 1));
  const costs = speeds.map(L);
  return (x, t) => {
    if (t <= 0) return u0(x);
    let best = Infinity;
    for (let j = 0; j <= samples; j++) {
      const value = u0(x - speeds[j] * t) + t * costs[j];
      if (value < best) best = value;
    }
    return best;
  };
}
// ANCHOR_END: hopf-lax
