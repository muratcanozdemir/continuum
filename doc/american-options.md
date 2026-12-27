# American options

**[Open the lab](lab/american-options/index.html)**

```text
V_τ ≥ σ²S² V_SS / 2 + (r - q) S V_S - r V
V ≥ g(S)
and at every price one of the two is an equality
```

`V(S, τ)` is the value of an option on a share of price `S` with time `τ` left.
It may be exercised at any time, and then pays `g(S)`: `max(1 - S, 0)` for a put
and `max(S - 1, 0)` for a call, with the strike at 1. `q` is the share's dividend
yield.

## Where it comes from

A [European option](black-scholes.md) is exercised at expiry or not at all, and
its value solves the Black-Scholes equation. The right to exercise early adds a
floor: an option worth less than what it pays would be bought and exercised at
once. Where the value is above the floor the holder waits, and the equation
holds as before. Where it is on the floor the holder should exercise, and the
value is held above what the equation alone would give, hence the inequality.

The price `S*(τ)` that separates the two regions is not given. It is part of the
answer, as the front is in the [Stefan problem](stefan.md), and the value meets
the payoff there with the same slope. A put is exercised below `S*`, a call
above. A call on a share that pays no dividend is never exercised early, nor is
a put when money earns no interest.

```js
import assert from 'node:assert/strict';
import { european, reference, OPTIONS } from './lab/american-options/exact.mjs';

const market = { sigma: 0.3, rate: 0.05 };
const prices = Float64Array.of(0.8, 0.9, 1);
const call = reference(OPTIONS.call, prices, 1, market);
const put = reference(OPTIONS.put, prices, 1, market);
prices.forEach((S, i) => {
  assert.ok(Math.abs(call[i] - european('call', S, 1, market)) < 2e-5);
  assert.ok(put[i] > european('put', S, 1, market) + 1e-3);
});
```

## What is known exactly

There is no formula for the value with a finite time left. Three things are
known, and the tests use each.

An option that never expires does not change with time, so the equation is an
ordinary one, solved by a power of `S`:

```js
{{#include lab/american-options/exact.mjs:perpetual}}
```

Just before expiry the exercise price of a put is `min(1, r/q)`, and that of a
call `max(1, r/q)`. And a call is a put with the share and the money changing
places: `C(S, 1; r, q) = S · P(1/S, 1; q, r)`.

## The reference

A tree of prices, which shares no code with the solver: it works in `log S`,
and compares exercising with waiting at every node.

```js
{{#include lab/american-options/exact.mjs:tree}}
```

```js
{{#include lab/american-options/exact.mjs:reference}}
```

## The numerical methods

Space is discretised as for the [European option](black-scholes.md), with the
dividend taken from the drift, and time by Crank-Nicolson or the implicit
scheme. Each step is then a system with a floor: find `x ≥ g` with `Ax ≥ b`, one
of the two an equality in each row.

### Brennan-Schwartz

```js
{{#include lab/american-options/solver.mjs:brennan-schwartz}}
```

One pass each way, the cost of a European step.

### Projected SOR

```js
{{#include lab/american-options/solver.mjs:psor}}
```

It takes several sweeps where Brennan-Schwartz takes one pass, and it works for
any payoff. A **butterfly**, `max(0, 0.4 - |S - 1|)`, is exercised at its peak,
in the middle of the prices. Brennan-Schwartz assumes the exercise region is at
an end and gets it wrong:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/american-options/problem.mjs';

const after = (scheme) => {
  const run = simulate(problem, { initial: 'butterfly', scheme });
  run.advance(100);
  return run.measure().error;
};
assert.ok(after('brennan-schwartz') > 20 * after('psor'));
```

### Solve, then raise

The simplest way: take a European step, then raise every value that fell below
the payoff.

```js
{{#include lab/american-options/solver.mjs:step}}
```

The floor is felt only after the solve, not within it, which costs an error in
proportion to the step. With an explicit step there is no system to solve, and
this is the whole method. It is stable for `Δτ` up to about `1/(σ² n²)`, as the
European one is.

## The exercise price

On a grid the edge of the exercise region falls between two nodes. Since the
value leaves the payoff with the same slope, the difference grows as the square
of the distance, and its square root can be followed back to zero:

```js
{{#include lab/american-options/solver.mjs:boundary}}
```

The lab draws it against the time left, beside the same from the tree. The
small bumps in the line from the grid are where the edge passes a node.

## The ends of the grid

At `S = 0` and at the top, the value given is the better of exercising now and
holding to expiry. The true value is at least that, and close to it where the
price is far from the strike. With a volatile share the top of the grid is not
far: at `σ = 0.8` a butterfly on prices up to 4 is too low at that end by about
0.05, however fine the grid.

## Convergence

The maximum error at `τ = 1` for a put, `σ = 0.3`, `r = 0.05`:

<!-- convergence table -->
| Cells | Brennan-Schwartz | Implicit | Solve, then raise |
|---|---|---|---|
| 40 | 1.84e-3 | 2.62e-3 | 2.10e-3 |
| 80 | 4.87e-4 | 8.67e-4 | 6.19e-4 |
| 160 | 1.25e-4 | 3.29e-4 | 1.99e-4 |
| 320 | 4.34e-5 | 1.39e-4 | 8.09e-5 |
<!-- end convergence table -->

Projected SOR solves the same system as Brennan-Schwartz and gives the same
numbers. Crank-Nicolson is not quite second order here: the exercise price moves
infinitely fast at expiry, and equal time steps do not follow it.

## Things to try

1. Play a **put** and watch the exercise price fall from 1.
2. Choose a **call** with no dividend, then give it one.
3. Price a **butterfly** with Brennan-Schwartz, then with projected SOR.
4. Set `q` above `r` for a put: the exercise price starts below the strike.
