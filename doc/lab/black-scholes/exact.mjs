// The Black-Scholes formula, and for any other payoff the expectation it comes from.

/** The chance that a standard normal is below x (error below 1e-7). */
export function normal(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail =
    (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - tail : tail;
}

// ANCHOR: formula
/** The value of a call, and of an option paying 1 above the strike, tau before expiry. */
export function call(S, tau, { strike = 1, sigma, rate }) {
  if (tau <= 0 || S <= 0) return Math.max(S - strike, 0);
  const root = sigma * Math.sqrt(tau);
  const d = (Math.log(S / strike) + (rate + (sigma * sigma) / 2) * tau) / root;
  return S * normal(d) - strike * Math.exp(-rate * tau) * normal(d - root);
}

export function digital(S, tau, { strike = 1, sigma, rate }) {
  if (tau <= 0) return S > strike ? 1 : S < strike ? 0 : 0.5;
  if (S <= 0) return 0;
  const root = sigma * Math.sqrt(tau);
  return Math.exp(-rate * tau) * normal((Math.log(S / strike) + (rate - (sigma * sigma) / 2) * tau) / root);
}
// ANCHOR_END: formula

export const PAYOFFS = {
  call: (S, tau, m) => call(S, tau, m),
  // Put-call parity.
  put: (S, tau, m) => call(S, tau, m) - S + Math.exp(-m.rate * Math.max(tau, 0)),
  digital: (S, tau, m) => digital(S, tau, m),
  butterfly: (S, tau, m) => call(S, tau, { ...m, strike: 0.6 }) - 2 * call(S, tau, m) + call(S, tau, { ...m, strike: 1.4 }),
};

// ANCHOR: expectation
/**
 * Any payoff: its mean over the lognormal price at expiry, discounted. The
 * integral is over the standard normal z that drives the price.
 */
export function expectation(payoff, S, tau, { sigma, rate }, points = 2000) {
  if (tau <= 0) return payoff(S);
  const h = 16 / points;
  let sum = 0;
  for (let j = 0; j < points; j++) {
    const z = -8 + (j + 0.5) * h;
    sum += payoff(S * Math.exp((rate - (sigma * sigma) / 2) * tau + sigma * Math.sqrt(tau) * z)) * Math.exp((-z * z) / 2);
  }
  return (Math.exp(-rate * tau) * sum * h) / Math.sqrt(2 * Math.PI);
}
// ANCHOR_END: expectation
