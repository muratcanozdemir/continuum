// The named solutions, and a lump to let go of. A shape f is shown as 4 f, so
// that a drawing can twist by as much as a kink does.

export const SHAPES = {
  kink: { label: 'A kink', f: () => 0 },
  breather: { label: 'A breather', f: () => 0 },
  collision: { label: 'Kink meets antikink', f: () => 0 },
  repulsion: { label: 'Kink meets kink', f: () => 0 },
  lump: { label: 'A lump, released', f: (s) => Math.exp(-(((s - 0.5) / 0.08) ** 2)) },
};
