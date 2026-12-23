# Black-Scholes equation

**[Open the lab](lab/black-scholes/index.html)**

```text
V_τ = σ²S² V_SS / 2 + r S V_S - r V
```

`V(S, τ)` is the value of an option on a share of price `S` with time `τ` left
before it expires. `σ` is the share's volatility and `r` the rate of interest.

## Where it comes from

Hold the option and sell `V_S` shares against it. To first order the portfolio no
longer depends on which way the price moves, so it must earn what money in the
bank earns. That sentence, with the price taken to move as a geometric Brownian
motion, gives the equation. It assumes constant `σ` and `r`, no dividends, no
costs, trading at every instant, and exercise only at expiry. An option that may
be exercised earlier is an [American option](american-options.md). The code below
also takes a dividend yield, which that page uses and this one leaves at zero.

It is a [heat equation](heat.md) in disguise: in `log S`, with the drift and the
discounting taken out. Time runs from expiry backwards, so the payoff is the
initial condition.

## The exact solution

```js
{{#include lab/black-scholes/exact.mjs:formula}}
```

For a payoff that has no formula, its discounted mean:

```js
{{#include lab/black-scholes/exact.mjs:expectation}}
```

## The numerical methods

```js
{{#include lab/black-scholes/solver.mjs:operator}}
```

```js
{{#include lab/black-scholes/solver.mjs:step}}
```

At `S = 0` and at the top of the grid the exact values are given.

The explicit scheme's limit is set by the largest price on the grid, about
`Δτ ≤ 1/(σ² n²)`. Crank-Nicolson is stable at any step but rings at a jump:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/black-scholes/problem.mjs';

const after = (scheme) => {
  const run = simulate(problem, { initial: 'digital', scheme, step: 0.1 });
  run.advance(2);
  return run.measure().error;
};
assert.ok(after('crank-nicolson') > 2 * after('implicit'));
```

## Convergence

The maximum error at `τ = 1` for a call, `σ = 0.3`, `r = 0.05`:

<!-- convergence table -->
| Cells | Crank-Nicolson | Implicit |
|---|---|---|
| 40 | 1.62e-3 | 2.30e-3 |
| 80 | 4.03e-4 | 7.26e-4 |
| 160 | 1.00e-4 | 2.62e-4 |
| 320 | 2.51e-5 | 1.06e-4 |
<!-- end convergence table -->

A kink or a jump in the payoff that falls between nodes spoils the order; here the
strike is on a node on every grid.

## Things to try

1. Step a **call** and watch the corner round off into the familiar curve.
2. Price a **digital** with Crank-Nicolson and a long step.
3. Raise `σ` and see the value near the strike rise.
4. Draw a payoff of your own.
