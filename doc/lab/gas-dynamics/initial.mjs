// Starts on [0, 1], as functions giving [density, velocity, pressure]. A case
// with `sides` is a Riemann problem at the middle. `fastest` bounds every wave
// speed of the whole run, and `time` is when convergence is measured.

const tube = (label, left, right, fastest, time) => ({
  label,
  sides: [left, right],
  f: (x) => (x < 0.5 ? left : right),
  boundary: 'open',
  fastest,
  time,
});

export const CASES = {
  sod: tube('Sod’s shock tube', [1, 0, 1], [0.125, 0, 0.1], 2.2, 0.2),
  parting: tube('Two streams part', [1, -2, 0.4], [1, 2, 0.4], 3, 0.15),
  strong: tube('A very strong shock', [1, 0, 1000], [1, 0, 0.01], 55, 0.012),
  wave: {
    label: 'A ripple carried along',
    f: (x) => [1 + 0.2 * Math.sin(2 * Math.PI * x), 1, 1],
    boundary: 'periodic',
    fastest: 2.4,
    time: 0.5,
  },
};
