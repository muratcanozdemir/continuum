// u does not change along a path, so the exact solution is the start at the
// place each path came from. Where that is has a formula for three of the flows.
// For the swirl it is found by Runge-Kutta in small steps, which shares no code
// with the schemes: only the velocity itself, the problem being solved.

/** The longest step the swirl's paths are traced with. */
const STEP = 0.02;

// ANCHOR: foot
/** Where what is at (x, y) at time t was at time 0, or null if outside. */
export function origin(name, velocity, s) {
  if (name === 'uniform') return (x, y, t) => [x - s * t, y - (s / 2) * t];
  if (name === 'shear') return (x, y, t) => [x - s * t * Math.sin(2 * Math.PI * y), y];
  if (name === 'rotation') {
    return (x, y, t) => {
      const [p, q] = [x - 0.5, y - 0.5];
      const [radius, angle] = [Math.hypot(p, q), Math.atan2(q, p)];
      const turned = 2 * Math.PI * s * t;
      const back = (by) => [0.5 + radius * Math.cos(angle - by), 0.5 + radius * Math.sin(angle - by)];
      // Outside the inscribed circle a path may have left the square.
      if (radius > 0.5) {
        for (let by = 0; by < Math.min(turned, 2 * Math.PI); by += 0.01) {
          if (back(by).some((v) => v < 0 || v > 1)) return null;
        }
      }
      return back(turned);
    };
  }
  return (x, y, t) => {
    const count = Math.ceil(t / STEP);
    const h = count === 0 ? 0 : -t / count;
    let [p, q] = [x, y];
    for (let k = 0; k < count; k++) {
      const now = t + k * h;
      const [a1, b1] = velocity(p, q, now);
      const [a2, b2] = velocity(p + (h / 2) * a1, q + (h / 2) * b1, now + h / 2);
      const [a3, b3] = velocity(p + (h / 2) * a2, q + (h / 2) * b2, now + h / 2);
      const [a4, b4] = velocity(p + h * a3, q + h * b3, now + h);
      p += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
      q += (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
    }
    return [p, q];
  };
}
// ANCHOR_END: foot
