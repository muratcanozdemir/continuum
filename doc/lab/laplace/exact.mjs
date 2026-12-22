// Harmonic functions on the unit square: each gives the values held on the edges
// and is the answer inside.

// ANCHOR: series
/** e^(k pi (y - 1)) (1 - e^(-2 k pi y)) / (1 - e^(-2 k pi)) = sinh(k pi y) / sinh(k pi). */
const rise = (k, y) => (Math.exp(k * Math.PI * (y - 1)) * (1 - Math.exp(-2 * k * Math.PI * y))) / (1 - Math.exp(-2 * k * Math.PI));

/** The top side at 1 and the others at 0, by separating the variables. */
export function hotTop(x, y) {
  if (x <= 0 || x >= 1) return y >= 1 ? 0.5 : 0;
  if (y >= 1) return 1;
  let sum = 0;
  for (let k = 1; k < 1000; k += 2) sum += (4 / (k * Math.PI)) * Math.sin(k * Math.PI * x) * rise(k, y);
  return sum;
}
// ANCHOR_END: series

export const CASES = {
  sine: { label: 'A half wave on the top', f: (x, y) => Math.sin(Math.PI * x) * rise(1, y) },
  top: { label: 'Top side hot', f: hotTop },
  waves: { label: 'Two waves on the sides', f: (x, y) => Math.sin(2 * Math.PI * y) * (rise(2, x) - rise(2, 1 - x)) },
  saddle: { label: 'A saddle, x² − y²', f: (x, y) => (x - 0.5) ** 2 * 4 - (y - 0.5) ** 2 * 4 },
};
