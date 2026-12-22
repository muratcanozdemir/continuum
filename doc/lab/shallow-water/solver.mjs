// h_t + (hu)_x = 0 and (hu)_t + (hu^2 + g h^2 / 2)_x = 0 by finite volumes.

export const G = 1;
export const DRY = 1e-6;
export const THIN = 0.02;

const celerity = (h) => Math.sqrt(G * Math.max(h, 0));

// ANCHOR: laws
/** No velocity where there is next to no water. */
const velocity = (h, m) => (h > DRY ? m / h : 0);

/** Conserving depth and momentum, as the water does. */
export const CONSERVATIVE = {
  flux: ([h, m]) => (h > DRY ? [m, (m * m) / h + (G * h * h) / 2] : [0, 0]),
  speeds: ([h, m]) => [velocity(h, m) - celerity(h), velocity(h, m) + celerity(h)],
  // In a thin film a sloped depth and momentum can imply any velocity at all.
  trusts: ([h]) => h > THIN,
  // Onto a dry bed the front runs at u + 2c, faster than any wave in the water.
  waves: ([hl, ml], [hr, mr]) => {
    if (hr <= DRY && hl > DRY) return [ml / hl - celerity(hl), ml / hl + 2 * celerity(hl)];
    if (hl <= DRY && hr > DRY) return [mr / hr - 2 * celerity(hr), mr / hr + celerity(hr)];
    return null;
  },
};

/**
 * The same for smooth water, written for depth and velocity. It keeps velocity
 * rather than momentum, and so moves a bore at the wrong speed.
 */
export const PRIMITIVE = {
  flux: ([h, u]) => [h * u, (u * u) / 2 + G * h],
  speeds: ([h, u]) => [u - celerity(h), u + celerity(h)],
};
// ANCHOR_END: laws

/** Each scheme as a law and a slope limiter. */
export const SCHEMES = {
  'monotonized-central': { law: CONSERVATIVE, limiter: 'monotonized-central' },
  minmod: { law: CONSERVATIVE, limiter: 'minmod' },
  'first-order': { law: CONSERVATIVE, limiter: 'none' },
  primitive: { law: PRIMITIVE, limiter: 'minmod' },
};
