// What is known exactly.

// ANCHOR: free
/** A Gaussian packet of width sigma, moving at k, with nothing in its way. */
export function freePacket(x0, k, sigma) {
  const wave = (x, t) => {
    // The width grows by the complex factor 1 + i t / (2 sigma^2).
    const b = t / (2 * sigma * sigma);
    const size = 1 + b * b;
    const d = x - x0 - k * t;
    const amplitude = (2 * Math.PI * sigma * sigma) ** -0.25 * size ** -0.25 * Math.exp(-(d * d) / (4 * sigma * sigma * size));
    const phase = (d * d * b) / (4 * sigma * sigma * size) + k * (x - x0) - (k * k * t) / 2 - Math.atan(b) / 2;
    return [amplitude * Math.cos(phase), amplitude * Math.sin(phase)];
  };
  // Where the packet is at time t, and how far from there it is worth adding.
  wave.extent = (t) => [x0 + k * t, 12 * sigma * Math.hypot(1, t / (2 * sigma * sigma))];
  return wave;
}
// ANCHOR_END: free

// ANCHOR: images
/** On a ring of this length: the packet on the line, with every turn added up. */
export const onRing = (wave, length) => (x, t) => added(wave, t, [[x, 1]], length);

/** Between walls at -length/2 and length/2: each wall turns an image over. */
export const inWalls = (wave, length) => (x, t) => added(wave, t, [[x, 1], [-length - x, -1]], 2 * length);

/**
 * The sum of the images, which repeat every `period`: as many as the packet has
 * reached by now, since it goes on round and spreads for as long as it is run.
 */
function added(wave, t, places, period) {
  const [centre, reach] = wave.extent(t);
  let [re, im] = [0, 0];
  for (const [place, sign] of places) {
    const last = Math.floor((centre + reach - place) / period);
    for (let m = Math.ceil((centre - reach - place) / period); m <= last; m++) {
      const [a, b] = wave(place + m * period, t);
      re += sign * a;
      im += sign * b;
    }
  }
  return [re, im];
}
// ANCHOR_END: images

// ANCHOR: well
/**
 * In V = w^2 x^2 / 2 a packet of the ground state's width swings to and fro
 * without changing shape, as the classical particle does.
 */
export function wellPacket(x0, k, w) {
  return (x, t) => {
    const [c, s] = [Math.cos(w * t), Math.sin(w * t)];
    const at = x0 * c + (k / w) * s;
    const p = k * c - w * x0 * s;
    const amplitude = (w / Math.PI) ** 0.25 * Math.exp((-w * (x - at) ** 2) / 2);
    const phase = p * x - (p * at) / 2 - (w * t) / 2 - (k * x0) / 2;
    return [amplitude * Math.cos(phase), amplitude * Math.sin(phase)];
  };
}
// ANCHOR_END: well

// ANCHOR: barrier
/** The part of a wave of wavenumber k that gets through a square barrier. */
export function transmission(k, height, width) {
  const over = (k * k) / 2 - height;
  if (height === 0) return 1;
  if (Math.abs(over) < 1e-9) return 1 / (1 + (height * width * width) / 2);
  const q = Math.sqrt(2 * Math.abs(over));
  const s = over > 0 ? Math.sin(q * width) : Math.sinh(q * width);
  return 1 / (1 + (height * height * s * s) / (4 * ((k * k) / 2) * Math.abs(over)));
}

/** The same for a packet: each wavenumber in it weighted by how likely it is. */
export function packetTransmission(k0, sigma, height, width) {
  const spread = 1 / (2 * sigma);
  let [through, total] = [0, 0];
  for (let j = -600; j <= 600; j++) {
    const k = k0 + (j / 100) * spread;
    const weight = Math.exp(-(((k - k0) / spread) ** 2) / 2);
    total += weight;
    if (k > 0) through += weight * transmission(k, height, width);
  }
  return through / total;
}
// ANCHOR_END: barrier
