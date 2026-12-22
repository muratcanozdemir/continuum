// Stepping du/dt = f(u) in time, for a state that is an array of numbers.

/** u + s v, as a new array. */
const add = (u, s, v) => u.map((value, i) => value + s * v[i]);

// ANCHOR: steps
/** Each takes the right side f, the state and the time step, and returns the next state. */
export const INTEGRATORS = {
  euler: (f, u, dt) => add(u, dt, f(u)),
  // Heun: the average of the slope here and the slope where Euler would land.
  heun(f, u, dt) {
    const a = f(u);
    const b = f(add(u, dt, a));
    return u.map((value, i) => value + (dt / 2) * (a[i] + b[i]));
  },
  // The classical fourth-order Runge-Kutta method.
  rk4(f, u, dt) {
    const a = f(u);
    const b = f(add(u, dt / 2, a));
    const c = f(add(u, dt / 2, b));
    const d = f(add(u, dt, c));
    return u.map((value, i) => value + (dt / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
  },
};
// ANCHOR_END: steps

// ANCHOR: strang
/**
 * Strang splitting for du/dt = A(u) + B(u), where each part can be stepped by
 * itself: half a step of A, a whole step of B, half a step of A. Second order,
 * if the two parts are.
 */
export const strang = (stepA, stepB) => (u, dt) => stepA(stepB(stepA(u, dt / 2), dt), dt / 2);
// ANCHOR_END: strang

// ANCHOR: growth
/**
 * For du/dt = z u with a complex z = [real, imaginary] and dt = 1, the factor
 * [real, imaginary] that one step multiplies u by: the Taylor series of exp(z)
 * cut off at the method's order. A step is stable where its size is at most 1.
 */
export function growth(name, [x, y]) {
  const order = { euler: 1, heun: 2, rk4: 4 }[name];
  let [real, imaginary, a, b] = [1, 0, 1, 0];
  for (let k = 1; k <= order; k++) {
    [a, b] = [(a * x - b * y) / k, (a * y + b * x) / k];
    real += a;
    imaginary += b;
  }
  return [real, imaginary];
}
// ANCHOR_END: growth
