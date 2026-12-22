// Starts, as functions on the square that meet themselves across it, between -1
// and 1 and added to the mean.

/** Repeatable roughness: a sum of waves with scattered phases. */
function rough(x, y) {
  let sum = 0;
  for (let p = 0; p <= 6; p++) {
    for (let q = -6; q <= 6; q++) {
      if (p > 0 || q > 0) sum += Math.cos(2 * Math.PI * (p * x + q * y) + 12.9898 * p + 78.233 * q + 3.7 * p * q * q);
    }
  }
  return sum / 40;
}

export const SHAPES = {
  noise: { label: 'Nearly uniform', f: rough },
  drops: { label: 'Two drops', f: (x, y) => 1.6 * (Math.exp(-(((x - 0.35) ** 2 + (y - 0.5) ** 2) / 0.02)) + Math.exp(-(((x - 0.7) ** 2 + (y - 0.5) ** 2) / 0.008))) - 0.6 },
  bands: { label: 'Uneven bands', f: (x, y) => 0.6 * Math.sin(4 * Math.PI * x) + 0.15 * Math.sin(2 * Math.PI * y) },
};
