// The flows to choose from: what the equation is given, not how it is solved.

/** The time after which the swirl has brought everything back. */
export const RETURN = 2;

// ANCHOR: fields
/** Each gives the velocity [a, b] at (x, y, t) for a flow of strength s. */
export const FIELDS = {
  rotation: { label: 'Turning', periodic: false, velocity: (s) => (x, y) => [-2 * Math.PI * s * (y - 0.5), 2 * Math.PI * s * (x - 0.5)] },
  uniform: { label: 'Uniform, wrapping round', periodic: true, velocity: (s) => () => [s, s / 2] },
  shear: { label: 'Shear, wrapping round', periodic: true, velocity: (s) => (x, y) => [s * Math.sin(2 * Math.PI * y), 0] },
  swirl: {
    label: 'Swirl and back',
    periodic: false,
    velocity: (s) => (x, y, t) => {
      const turn = s * Math.cos((Math.PI * t) / RETURN);
      return [
        turn * Math.sin(Math.PI * x) ** 2 * Math.sin(2 * Math.PI * y),
        -turn * Math.sin(Math.PI * y) ** 2 * Math.sin(2 * Math.PI * x),
      ];
    },
  },
};
// ANCHOR_END: fields
