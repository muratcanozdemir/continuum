// What is known of the flow: how fast the first small ripple on a shear layer
// grows, and how a ripple of density in a uniform stream moves.

// ANCHOR: michalke
/**
 * A layer u = U tanh(y / d) in a fluid that cannot be squeezed: ripples of
 * wavenumber k grow fastest at k d = 0.4446, at the rate 0.1897 U / d
 * (Michalke, 1964).
 */
export const MICHALKE = { wavenumber: 0.4446, rate: 0.1897 };
// ANCHOR_END: michalke

// ANCHOR: ripple
/** Density [1 + 0.2 sin] carried across the square at velocity (1, 0.5). */
export const ripple = (x, y, t) => 1 + 0.2 * Math.sin(2 * Math.PI * (x - t)) * Math.sin(2 * Math.PI * (y - 0.5 * t));
// ANCHOR_END: ripple
