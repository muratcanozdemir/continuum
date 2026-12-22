const bump = (s, at, width) => Math.exp(-(((s - at) / width) ** 2) / 2);

export const SHAPES = {
  left: { label: 'Probably on the left', f: (s) => bump(s, 0.25, 0.05) },
  two: { label: 'Either of two places', f: (s) => bump(s, 0.2, 0.04) + 0.6 * bump(s, 0.75, 0.06) },
  box: { label: 'Anywhere in an interval', f: (s) => (s > 0.55 && s < 0.85 ? 1 : 0) },
};
