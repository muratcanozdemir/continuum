// The solitons, and two shapes that break into them. A shape f is shown as 2 f.

export const SHAPES = {
  one: { label: 'One soliton', f: () => 0 },
  two: { label: 'Two solitons', f: () => 0 },
  lump: { label: 'A lump', f: (s) => Math.exp(-(((s - 0.35) / 0.06) ** 2)) },
  cosine: { label: 'A long wave', f: (s) => 0.25 * (1 + Math.cos(2 * Math.PI * s)) },
};
