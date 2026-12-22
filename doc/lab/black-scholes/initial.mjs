// The payoffs at expiry, as functions of the price over the top of the grid,
// which is 4 times the strike.

export const SHAPES = {
  call: { label: 'Call', f: (s) => Math.max(4 * s - 1, 0) },
  put: { label: 'Put', f: (s) => Math.max(1 - 4 * s, 0) },
  digital: { label: 'Digital: 1 above the strike', f: (s) => (4 * s > 1 ? 1 : 0) },
  butterfly: { label: 'Butterfly', f: (s) => Math.max(0, 0.4 - Math.abs(4 * s - 1)) },
};
