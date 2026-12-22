// The exact solution: the initial shape, moved. It shares no code with the
// finite differences it is compared with.

// ANCHOR: exact
/**
 * Returns evaluate(x, t) for u_t + a u_x = 0: whatever was at x - at. On a ring
 * that wraps round. Otherwise what was not yet on the rod at time 0 has the
 * inflow value.
 */
export function exactSolution({ initial, boundary, length, velocity, inflow = 0 }) {
  return (x, t) => {
    const from = x - velocity * t;
    if (boundary === 'periodic') return initial(from - length * Math.floor(from / length));
    if (t > 0 && (velocity > 0 ? from <= 0 : from >= length)) return inflow;
    return initial(from);
  };
}
// ANCHOR_END: exact
