// Starts, as functions of the position s = x / length round the ring.

const wave = (m, s) => Math.cos(2 * Math.PI * m * s);

export const SHAPES = {
  cosine: { label: 'One long wave', f: (s) => wave(1, s) * (1 + Math.sin(2 * Math.PI * s)) },
  ripple: { label: 'A small ripple', f: (s) => 0.01 * wave(3, s) },
  bump: { label: 'A bump', f: (s) => Math.exp(-(((s - 0.5) / 0.08) ** 2)) },
  noise: { label: 'Faint noise', f: (s) => 0.01 * (wave(2, s) + wave(5, s + 0.3) + wave(7, s + 0.7) + wave(11, s + 0.1)) },
};
