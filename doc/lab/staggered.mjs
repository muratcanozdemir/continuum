// Staggered grids: two quantities that drive each other, kept half a cell and
// half a step apart.

// ANCHOR: leapfrog
/**
 * One step of u_t = -c v_x, v_t = -c u_x on a ring of n cells. u lives on the
 * nodes and v between them: v[i] is at i + 1/2. courant is c dt / dx. v is half
 * a step behind u going in, and half a step ahead coming out.
 */
export function step(u, v, courant) {
  const n = u.length;
  const nextV = v.map((value, i) => value - courant * (u[(i + 1) % n] - u[i]));
  const nextU = u.map((value, i) => value - courant * (nextV[i] - nextV[(i + n - 1) % n]));
  return [nextU, nextV];
}
// ANCHOR_END: leapfrog

/** What the scheme keeps exactly: u^2 plus v now times v a step before. */
export function energy(u, v, courant) {
  const n = u.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += u[i] * u[i] + v[i] * (v[i] - courant * (u[(i + 1) % n] - u[i]));
  return sum / 2;
}
