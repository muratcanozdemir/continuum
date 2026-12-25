// The Stefan problem on 0 <= x <= 1: u_t = u_xx in water and in ice, u = 0 where
// they meet, and the meeting point moves at s' = stefan (-u_x in water + u_x in ice).

import { solveTridiagonal } from '../tridiagonal.mjs';

export const SCHEMES = ['enthalpy', 'enthalpy-implicit', 'tracking'];

// ANCHOR: enthalpy
/**
 * Enthalpy is heat held: the temperature, plus the latent heat in what has
 * melted. It is one quantity on both sides of the front, H_t = u_xx, and the
 * front needs no mention.
 */
export const temperature = (H, latent) => (H < 0 ? H : H > latent ? H - latent : 0);
// ANCHOR_END: enthalpy

/** Where the front is, taking each node to be as much water as its latent heat says. */
export function frontOf(H, latent) {
  const n = H.length - 1;
  let water = 0;
  for (let i = 0; i <= n; i++) water += Math.min(Math.max(H[i] / latent, 0), 1) * (i === 0 || i === n ? 0.5 : 1);
  return water / n;
}

// ANCHOR: explicit
/** One explicit step. `ends(t)` gives the enthalpy held at the two ends. */
export function explicitStep(n, latent, dt, ends) {
  const r = dt * n * n;
  let t = 0;
  return (H) => {
    t += dt;
    const u = H.map((v) => temperature(v, latent));
    const next = H.map((v, i) => v + r * ((u[i - 1] ?? 0) - 2 * u[i] + (u[i + 1] ?? 0)));
    [next[0], next[n]] = ends(t);
    return next;
  };
}
// ANCHOR_END: explicit

// ANCHOR: implicit
/**
 * One implicit step, by Gauss-Seidel: at each node H + 2r u(H) is known, and it
 * rises with H, so it can be turned round. Over-relaxing would jump the flat
 * stretch where the ice melts, so none is done.
 */
export function implicitStep(n, latent, dt, ends) {
  const r = dt * n * n;
  let t = 0;
  const solve = (b) => (b < 0 ? b / (1 + 2 * r) : b <= latent ? b : latent + (b - latent) / (1 + 2 * r));
  return (old) => {
    t += dt;
    const H = Float64Array.from(old);
    [H[0], H[n]] = ends(t);
    const u = H.map((v) => temperature(v, latent));
    for (let sweep = 0; sweep < 500; sweep++) {
      let change = 0;
      for (let i = 1; i < n; i++) {
        const v = solve(old[i] + r * (u[i - 1] + u[i + 1]));
        change = Math.max(change, Math.abs(v - H[i]));
        H[i] = v;
        u[i] = temperature(v, latent);
      }
      if (change < 1e-10) break;
    }
    return H;
  };
}
// ANCHOR_END: implicit

// ANCHOR: tracking
/*
 * Front tracking. Each side is stretched onto 0..1, so that the front is always
 * at the same node: in water xi = x / s, in ice eta = (x - s) / (1 - s). The
 * price is a term for the stretching. The state is [s, water nodes, ice nodes].
 */

/** Crank-Nicolson for u_t = (speed s' / L) u_xi + u_xixi / L^2 between held ends. */
function side(u, dt, length, drift, first, last) {
  const n = u.length - 1;
  const lower = new Float64Array(n + 1);
  const diag = new Float64Array(n + 1).fill(1);
  const upper = new Float64Array(n + 1);
  const rhs = new Float64Array(n + 1);
  const d = (dt * n * n) / (2 * length * length);
  for (let i = 1; i < n; i++) {
    const a = (dt * n * drift(i / n)) / (4 * length);
    lower[i] = -d + a;
    diag[i] = 1 + 2 * d;
    upper[i] = -d - a;
    rhs[i] = (d - a) * u[i - 1] + (1 - 2 * d) * u[i] + (d + a) * u[i + 1];
  }
  rhs[0] = first;
  rhs[n] = last;
  return solveTridiagonal(lower, diag, upper, rhs);
}

/** s' from the slopes on the two sides of the front, to second order. */
export function frontSpeed(water, ice, s, stefan) {
  const n = water.length - 1;
  const left = ((3 * water[n] - 4 * water[n - 1] + water[n - 2]) * n) / (2 * s);
  const right = ((-3 * ice[0] + 4 * ice[1] - ice[2]) * n) / (2 * (1 - s));
  return stefan * (right - left);
}

/**
 * A predictor for where the front will be, then two correctors. The front and the
 * temperature beside it pull on each other so hard that with one corrector the
 * error in time falls only as dt^1.5.
 */
export function trackingStep(n, stefan, dt, ends) {
  let t = 0;
  return (state) => {
    const s = state[0];
    t += dt;
    const water = state.subarray(1, n + 2);
    const ice = state.subarray(n + 2);
    const [hot, cold] = ends(t);
    const advance = (speed) => {
      const mid = s + (dt / 2) * speed;
      return [
        side(water, dt, mid, (xi) => xi * speed, hot, 0),
        side(ice, dt, 1 - mid, (eta) => (1 - eta) * speed, 0, cold),
      ];
    };
    const before = frontSpeed(water, ice, s, stefan);
    let speed = before;
    for (let pass = 0; pass < 2; pass++) speed = (before + frontSpeed(...advance(speed), s + dt * speed, stefan)) / 2;
    return Float64Array.of(s + dt * speed, ...[...advance(speed)].flatMap((part) => [...part]));
  };
}
// ANCHOR_END: tracking
