// Where the second chemical is put to begin with, over the square.

const bump = (x, y, a, b, width) => Math.exp(-((((x - a) ** 2 + (y - b) ** 2) / width ** 2) ** 2));

export const SHAPES = {
  square: { label: 'One patch', f: (x, y) => bump(x, y, 0.5, 0.5, 0.12) },
  seeds: {
    label: 'A few seeds',
    f: (x, y) => Math.min(1, bump(x, y, 0.3, 0.35, 0.08) + bump(x, y, 0.72, 0.6, 0.08) + bump(x, y, 0.35, 0.78, 0.06)),
  },
  stripe: { label: 'A bar', f: (x, y) => bump(x, 0.5, 0.45, 0.5, 0.06) * bump(0.5, y, 0.5, 0.5, 0.3) },
};
