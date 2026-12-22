// Starts, as functions on [0, 1] that meet themselves at the ends.

export const SHAPES = {
  cosine: { label: 'A wave', f: (s) => Math.cos(2 * Math.PI * s) / (4 * Math.PI) },
  bumps: { label: 'Two hills', f: (s) => 0.12 * Math.exp(-(((s - 0.3) / 0.08) ** 2)) + 0.07 * Math.exp(-(((s - 0.7) / 0.1) ** 2)) },
  vee: { label: 'A valley with a corner', f: (s) => Math.abs(s - 0.5) / 2 - 0.12 },
  hill: { label: 'A hill', f: (s) => 0.15 * Math.exp(-(((s - 0.5) / 0.12) ** 2)) },
};
