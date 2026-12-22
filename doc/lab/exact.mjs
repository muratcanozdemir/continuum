// The exact solution as a Fourier series, built from the initial condition
// alone. It shares no code with the finite differences it is compared with.

const MODES = 400;
const SAMPLES = 4096;

// ANCHOR: series
/**
 * Returns evaluate(x, t) for u_t = alpha u_xx with u(x, 0) = initial(x).
 * Fixed ends are the straight line between them plus a sine series, insulated
 * ends a cosine series, and periodic ends a full Fourier series. Every mode of
 * wavenumber k decays as exp(-alpha k^2 t).
 */
export function exactSolution({ initial, boundary, length, alpha, left = 0, right = 0 }) {
  const steady = boundary === 'dirichlet' ? (x) => left + ((right - left) * x) / length : () => 0;
  const unit = (boundary === 'periodic' ? 2 * Math.PI : Math.PI) / length;
  const k = Float64Array.from({ length: MODES + 1 }, (_, m) => m * unit);
  const cos = new Float64Array(MODES + 1);
  const sin = new Float64Array(MODES + 1);
  const dx = length / SAMPLES;
  for (let j = 0; j < SAMPLES; j++) {
    const x = (j + 0.5) * dx;
    const value = initial(x) - steady(x);
    for (let m = 0; m <= MODES; m++) {
      if (boundary !== 'dirichlet') cos[m] += value * Math.cos(k[m] * x);
      if (boundary !== 'neumann') sin[m] += value * Math.sin(k[m] * x);
    }
  }
  for (let m = 0; m <= MODES; m++) {
    cos[m] *= (2 / SAMPLES) * (m === 0 ? 0.5 : 1);
    sin[m] *= 2 / SAMPLES;
  }
  return (x, t) => {
    let sum = steady(x);
    for (let m = 0; m <= MODES; m++) {
      const decay = Math.exp(-alpha * k[m] * k[m] * t);
      if (decay < 1e-17) break;
      sum += decay * (cos[m] * Math.cos(k[m] * x) + sin[m] * Math.sin(k[m] * x));
    }
    return sum;
  };
}
// ANCHOR_END: series
