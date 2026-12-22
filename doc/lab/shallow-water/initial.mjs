// Starts on [0, 1]. A case with `sides` is a Riemann problem at the middle.

const step = (left, right) => (s) => (s < 0.5 ? left : right);

export const SHAPES = {
  dam: { label: 'A dam breaks', sides: [[1, 0], [0.4, 0]] },
  dry: { label: 'A dam breaks on a dry bed', sides: [[1, 0], [0, 0]] },
  parting: { label: 'Two streams part', sides: [[1, -0.6], [1, 0.6]] },
  meeting: { label: 'Two streams meet', sides: [[0.6, 0.8], [0.6, -0.8]] },
  hump: { label: 'A raised patch of water', f: (s) => 0.6 + 0.4 * Math.exp(-(((s - 0.3) / 0.05) ** 2)) },
};

for (const shape of Object.values(SHAPES)) if (shape.sides) shape.f = step(shape.sides[0][0], shape.sides[1][0]);
