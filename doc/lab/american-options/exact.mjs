// References for American options, sharing nothing with the solver: a trinomial
// tree in the logarithm of the price, and what is known in closed form.

import { normal } from '../black-scholes/exact.mjs';

/** The European call and put with a dividend yield, for the ends of the tree and for comparison. */
export function european(kind, S, tau, { sigma, rate, dividend = 0, strike = 1 }) {
  const paid = kind === 'call' ? Math.max(S - strike, 0) : Math.max(strike - S, 0);
  if (tau <= 0) return paid;
  const share = S * Math.exp(-dividend * tau);
  const cash = strike * Math.exp(-rate * tau);
  if (S <= 0) return kind === 'call' ? 0 : cash;
  const root = sigma * Math.sqrt(tau);
  const d = (Math.log(S / strike) + (rate - dividend + (sigma * sigma) / 2) * tau) / root;
  const call = share * normal(d) - cash * normal(d - root);
  return kind === 'call' ? call : call - share + cash;
}

/** What each option pays when exercised, and what it is worth if held to expiry. The strike is 1. */
export const OPTIONS = {
  put: { pays: (S) => Math.max(1 - S, 0), held: (S, tau, m) => european('put', S, tau, m) },
  call: { pays: (S) => Math.max(S - 1, 0), held: (S, tau, m) => european('call', S, tau, m) },
  butterfly: {
    pays: (S) => Math.max(0, 0.4 - Math.abs(S - 1)),
    held: (S, tau, m) =>
      [0.6, 1, 1.4].reduce((sum, strike, i) => sum + [1, -2, 1][i] * european('call', S, tau, { ...m, strike }), 0),
  },
};

// ANCHOR: tree
/**
 * A trinomial tree over x = ln S: from each price the next is up, the same or
 * down, and at every node the holder takes the better of exercising and waiting.
 * The first step back from expiry uses the European formula, which smooths the
 * kink in the payoff. `visit` sees the values after each step.
 */
export function tree({ pays, held }, tau, market, steps, visit = () => {}) {
  const { sigma, rate, dividend = 0 } = market;
  const k = tau / steps;
  const h = sigma * Math.sqrt(3 * k);
  const first = Math.floor(Math.log(0.02) / h);
  const prices = Float64Array.from({ length: Math.ceil(Math.log(16) / h) - first + 1 }, (_, i) => Math.exp((first + i) * h));
  const g = prices.map(pays);
  const tilt = (rate - dividend - (sigma * sigma) / 2) * Math.sqrt(k / (12 * sigma * sigma));
  const [up, stay, down] = [1 / 6 + tilt, 2 / 3, 1 / 6 - tilt];
  const discount = Math.exp(-rate * k);
  let v = prices.map((S, i) => Math.max(g[i], held(S, k, market)));
  let next = new Float64Array(v.length);
  const last = v.length - 1;
  visit(prices, v, g, k);
  for (let j = 2; j <= steps; j++) {
    for (let i = 1; i < last; i++) next[i] = Math.max(g[i], discount * (up * v[i + 1] + stay * v[i] + down * v[i - 1]));
    for (const i of [0, last]) next[i] = Math.max(g[i], held(prices[i], j * k, market));
    [v, next] = [next, v];
    visit(prices, v, g, j * k);
  }
  return { prices, v, g, h };
}
// ANCHOR_END: tree

/**
 * A tree's value at any price inside it, by a cubic through four nodes near it.
 * The butterfly's value has a corner at the strike, where it is exercised, so
 * the four are taken from one side of the strike.
 */
function read({ prices, v, h }, S) {
  const p = Math.log(S / prices[0]) / h;
  const strike = Math.round(-Math.log(prices[0]) / h);
  let i = Math.min(Math.max(Math.floor(p), 1), v.length - 3);
  if (i - 1 < strike && strike < i + 2) i = p < strike ? strike - 2 : strike + 1;
  const t = p - i;
  return (
    (-t * (t - 1) * (t - 2) * v[i - 1]) / 6 +
    ((t + 1) * (t - 1) * (t - 2) * v[i]) / 2 -
    ((t + 1) * t * (t - 2) * v[i + 1]) / 2 +
    ((t + 1) * t * (t - 1) * v[i + 2]) / 6
  );
}

// ANCHOR: reference
/**
 * The values at the given prices, tau before expiry. The tree's error falls in
 * proportion to its time step, so two trees, one with twice the steps of the
 * other, cancel most of it.
 */
export function reference(option, prices, tau, market, steps = 1000) {
  const { pays, held } = option;
  if (tau <= 0) return prices.map(pays);
  const coarse = tree(option, tau, market, steps / 2);
  const fine = tree(option, tau, market, steps);
  return prices.map((S) => {
    if (S < 0.05 || S > 12) return Math.max(pays(S), held(S, tau, market));
    return Math.max(pays(S), 2 * read(fine, S) - read(coarse, S));
  });
}
// ANCHOR_END: reference

// ANCHOR: perpetual
/**
 * The put or call that never expires. Its value is a power of the price where it
 * is held, and the power and the exercise price follow from the equation and
 * from the value meeting the payoff with the same slope.
 */
export function perpetual(kind, { sigma, rate, dividend = 0 }) {
  const half = (sigma * sigma) / 2;
  const b = rate - dividend - half;
  const power = (-b + (kind === 'call' ? 1 : -1) * Math.sqrt(b * b + 4 * half * rate)) / (2 * half);
  const boundary = power / (power - 1);
  const paid = kind === 'call' ? boundary - 1 : 1 - boundary;
  const value = (S) => {
    if (kind === 'call' ? S >= boundary : S <= boundary) return kind === 'call' ? S - 1 : 1 - S;
    return paid * (S / boundary) ** power;
  };
  return { boundary, value };
}
// ANCHOR_END: perpetual

/** Where the exercise boundary starts, just before expiry. */
export function boundaryAtExpiry(kind, { rate, dividend = 0 }) {
  if (kind === 'put') return dividend > rate ? rate / dividend : 1;
  return dividend === 0 ? Infinity : Math.max(1, rate / dividend);
}
